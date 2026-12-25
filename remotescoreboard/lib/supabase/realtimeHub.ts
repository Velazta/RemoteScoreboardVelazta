"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "./client";

type BroadcastHandler = (payload: unknown) => void;
type ReadyHandler = () => void;

interface SharedChannelEntry {
  supabase: ReturnType<typeof createClient>;
  channel: RealtimeChannel;
  refCount: number;
  isSubscribed: boolean;
  listeners: Map<string, Set<BroadcastHandler>>;
  readyListeners: Set<ReadyHandler>;
  pendingSends: Map<string, unknown>;
  teardownTimer: ReturnType<typeof setTimeout> | null;
}

const KNOWN_DASHBOARD_EVENTS = [
  "request-visibility",
  "request-custom-elements",
  "request-timer-state",
  "request-team-state",
  "request-animation-config",
  "request-scene-state",
  "request-ticker-state",
  "request-moment-state",
] as const;

const TEARDOWN_GRACE_MS = 150;
const channelRegistry = new Map<string, SharedChannelEntry>();

function sendOnChannel(entry: SharedChannelEntry, event: string, payload: unknown) {
  if (!entry.isSubscribed) {
    entry.pendingSends.set(event, payload);
    return;
  }
  const sendPromise = entry.channel.send({
    type: "broadcast",
    event,
    payload,
  });
  Promise.resolve(sendPromise)
    .then((result) => {
      if (result && result !== "ok") {
        // Channel wasn't joined yet or timed out — queue latest payload for next ready flush
        entry.pendingSends.set(event, payload);
      }
    })
    .catch(() => {
      entry.pendingSends.set(event, payload);
    });
}

function getOrCreateEntry(obsToken: string): SharedChannelEntry {
  const existing = channelRegistry.get(obsToken);
  if (existing) {
    // Cancel pending teardown (prevents React 19 StrictMode unmount/remount from killing WebSocket)
    if (existing.teardownTimer) {
      clearTimeout(existing.teardownTimer);
      existing.teardownTimer = null;
    }
    existing.refCount += 1;
    return existing;
  }

  const supabase = createClient();
  const listeners = new Map<string, Set<BroadcastHandler>>();
  const readyListeners = new Set<ReadyHandler>();
  const pendingSends = new Map<string, unknown>();
  const channel = supabase.channel(`obs-${obsToken}`, {
    config: { broadcast: { self: false } },
  });

  for (const eventName of KNOWN_DASHBOARD_EVENTS) {
    channel.on("broadcast", { event: eventName }, ({ payload }) => {
      const handlers = listeners.get(eventName);
      if (!handlers) return;
      handlers.forEach((fn) => fn(payload));
    });
  }

  const entry: SharedChannelEntry = {
    supabase,
    channel,
    refCount: 1,
    isSubscribed: false,
    listeners,
    readyListeners,
    pendingSends,
    teardownTimer: null,
  };

  channel.subscribe((status) => {
    if (status === "SUBSCRIBED") {
      entry.isSubscribed = true;
      console.log(`[realtimeHub] ✅ Shared channel ready: obs-${obsToken}`);
      if (entry.pendingSends.size > 0) {
        const queued = Array.from(entry.pendingSends.entries());
        entry.pendingSends.clear();
        for (const [event, payload] of queued) {
          sendOnChannel(entry, event, payload);
        }
      }
      entry.readyListeners.forEach((fn) => fn());
    } else if (status === "CLOSED" || status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
      entry.isSubscribed = false;
    }
  });

  channelRegistry.set(obsToken, entry);
  return entry;
}

export interface SharedObsChannelHandle {
  send: (event: string, payload: unknown) => void;
  on: (event: string, handler: BroadcastHandler) => () => void;
  onReady: (handler: ReadyHandler) => () => void;
  release: () => void;
}

export function acquireObsChannel(obsToken: string): SharedObsChannelHandle {
  const entry = getOrCreateEntry(obsToken);
  const ownedUnsubs: Array<() => void> = [];
  let released = false;

  return {
    send(event: string, payload: unknown) {
      if (released) return;
      sendOnChannel(entry, event, payload);
    },
    on(event: string, handler: BroadcastHandler) {
      let set = entry.listeners.get(event);
      if (!set) {
        set = new Set<BroadcastHandler>();
        entry.listeners.set(event, set);
      }
      set.add(handler);
      const unsub = () => {
        set?.delete(handler);
      };
      ownedUnsubs.push(unsub);
      return unsub;
    },
    onReady(handler: ReadyHandler) {
      if (entry.isSubscribed) {
        handler();
      }
      entry.readyListeners.add(handler);
      const unsub = () => {
        entry.readyListeners.delete(handler);
      };
      ownedUnsubs.push(unsub);
      return unsub;
    },
    release() {
      if (released) return;
      released = true;
      ownedUnsubs.forEach((unsub) => unsub());
      ownedUnsubs.length = 0;

      entry.refCount -= 1;
      if (entry.refCount <= 0) {
        // Defer teardown slightly so React StrictMode remounts reuse the live socket without phx_leave race
        if (entry.teardownTimer) clearTimeout(entry.teardownTimer);
        entry.teardownTimer = setTimeout(() => {
          entry.teardownTimer = null;
          if (entry.refCount <= 0) {
            entry.pendingSends.clear();
            entry.readyListeners.clear();
            channelRegistry.delete(obsToken);
            entry.supabase.removeChannel(entry.channel);
          }
        }, TEARDOWN_GRACE_MS);
      }
    },
  };
}
