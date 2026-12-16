import type { CustomElementState } from "@/store/useScoreboardStore";

export function computeDirtyElements(
  prevSnapshots: Map<string, string>,
  nextElements: CustomElementState[]
): CustomElementState[] {
  const dirty: CustomElementState[] = [];
  for (const el of nextElements) {
    const serialized = JSON.stringify(el);
    if (prevSnapshots.get(el.id) !== serialized) {
      dirty.push(el);
    }
  }
  return dirty;
}

export function extractFallbackColorHex(color: string | undefined): string {
  if (!color) return "#ffffff";
  if (color.startsWith("#")) return color.slice(0, 7);
  try {
    const parsed = JSON.parse(color);
    if (parsed.type === "gradient" && parsed.gradient?.stops?.[0]?.color) {
      return String(parsed.gradient.stops[0].color).slice(0, 7);
    }
    if (parsed.solidColor) {
      return String(parsed.solidColor).slice(0, 7);
    }
  } catch {
    // ignore malformed json
  }
  return "#ffffff";
}

export function stripUnsupportedColumns<T extends Record<string, unknown>>(
  data: T,
  mode: "metadata" | "all_optional"
): Partial<T> {
  const clone: Record<string, unknown> = { ...data };
  delete clone.metadata;
  if (mode === "all_optional") {
    delete clone.custom_font_url;
    delete clone.rotation;
  }
  return clone as Partial<T>;
}
