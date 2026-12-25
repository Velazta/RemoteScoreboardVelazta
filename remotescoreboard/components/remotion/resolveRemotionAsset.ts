const LEGACY_ASSET_MAP: Record<string, string> = {
  "player.png": "/remotion/player.png",
  "iron-shield.png": "/remotion/iron-shield.png",
  "assets/iron-shield.png": "/remotion/iron-shield.png",
};

/**
 * Resolves asset paths for Next.js client playback inside @remotion/player:
 * - Full external/Supabase URLs (http/https/data/blob) pass through untouched.
 * - Legacy Remotion public filenames map cleanly to /remotion/* or /models/*.
 */
export function resolveRemotionAsset(
  src: string | null | undefined,
  fallback = "/remotion/player.png"
): string {
  const trimmed = (src ?? "").trim();
  if (!trimmed) return fallback;

  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:") ||
    trimmed.startsWith("blob:")
  ) {
    return trimmed;
  }

  const normalized = trimmed.replace(/^\/+/, "");
  if (LEGACY_ASSET_MAP[normalized]) {
    return LEGACY_ASSET_MAP[normalized];
  }

  return trimmed.startsWith("/") ? trimmed : `/${normalized}`;
}
