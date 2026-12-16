"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "./client";

type BroadcastHandler = (payload: unknown) => void;

interface SharedChannelEntry {
  supabase: ReturnType<typeof createClient>;
  channel: RealtimeChannel;
  refCount: number;
  listeners: Map<string, Set<BroadcastHandler>>;
}

const KNOWN_DASHBOARD_EVENTS = [
  "request-visibility",
  "request-custom-elements",
  "request-timer-state",
  "request-team-state",
  "request-animation-config",
] as const;

const channelRegistry = new Map<string, SharedChannelEntry>();

function getOrCreateEntry(obsToken: string): SharedChannelEntry {
  const existing = channelRegistry.get(obsToken);
  if (existing) {
    existing.refCount += 1;
    return existing;
  }

  const supabase = createClient();
  const listeners = new Map<string, Set<BroadcastHandler>>();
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

  channel.subscribe((status) => {
    if (status === "SUBSCRIBED") {
      console.log(`[realtimeHub] ✅ Shared channel ready: obs-${obsToken}`);
    }
  });

  const entry: SharedChannelEntry = {
    supabase,
    channel,
    refCount: 1,
    listeners,
  };
  channelRegistry.set(obsToken, entry);
  return entry;
}

export interface SharedObsChannelHandle {
  send: (event: string, payload: unknown) => void;
  on: (event: string, handler: BroadcastHandler) => () => void;
  release: () => void;
}

export function acquireObsChannel(obsToken: string): SharedObsChannelHandle {
  const entry = getOrCreateEntry(obsToken);
  const ownedUnsubs: Array<() => void> = [];
  let released = false;

  return {
    send(event: string, payload: unknown) {
      if (released) return;
      entry.channel.send({
        type: "broadcast",
        event,
        payload,
      });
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
    release() {
      if (released) return;
      released = true;
      ownedUnsubs.forEach((unsub) => unsub());
      ownedUnsubs.length = 0;

      entry.refCount -= 1;
      if (entry.refCount <= 0) {
        channelRegistry.delete(obsToken);
        entry.supabase.removeChannel(entry.channel);
      }
    },
  };
}
