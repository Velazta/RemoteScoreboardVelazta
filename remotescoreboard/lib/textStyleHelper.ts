import { TextStyleConfig, DEFAULT_TEXT_STYLE, ColorStop, DropShadowEffect, GradientConfig } from "@/types/textStyle";

/**
 * Converts a Hex color code and opacity percentage (0-100) to an rgba() CSS string.
 */
export function hexToRgba(hex: string, opacity = 100): string {
  if (!hex) return `rgba(255, 255, 255, ${opacity / 100})`;
  let cleanHex = hex.replace("#", "").trim();

  // If shorthand 3-digit hex (#FFF)
  if (cleanHex.length === 3) {
    cleanHex = cleanHex
      .split("")
      .map((c) => c + c)
      .join("");
  }

  // Fallback if not valid 6-character hex
  if (cleanHex.length < 6) {
    return hex;
  }

  const r = parseInt(cleanHex.substring(0, 2), 16) || 0;
  const g = parseInt(cleanHex.substring(2, 4), 16) || 0;
  const b = parseInt(cleanHex.substring(4, 6), 16) || 0;
  const a = Math.max(0, Math.min(1, (opacity ?? 100) / 100));

  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

/**
 * Parses raw color data from DB/State (which can be a legacy hex string or JSON string)
 * into a strongly typed TextStyleConfig.
 */
export function parseTextStyle(raw: string | TextStyleConfig | null | undefined): TextStyleConfig {
  if (!raw) {
    return { ...DEFAULT_TEXT_STYLE };
  }

  // Already an object
  if (typeof raw === "object") {
    return {
      version: 1,
      type: raw.type ?? "solid",
      solidColor: raw.solidColor ?? "#FFFFFF",
      solidOpacity: raw.solidOpacity ?? 100,
      gradient: {
        angle: raw.gradient?.angle ?? 180,
        stops: Array.isArray(raw.gradient?.stops) && raw.gradient.stops.length > 0
          ? raw.gradient.stops
          : DEFAULT_TEXT_STYLE.gradient.stops,
      },
      shadows: Array.isArray(raw.shadows) ? raw.shadows : [],
    };
  }

  const trimmed = raw.trim();

  // If it's a serialized JSON string
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    try {
      const parsed = JSON.parse(trimmed);
      return {
        version: 1,
        type: parsed.type === "gradient" ? "gradient" : "solid",
        solidColor: parsed.solidColor || "#FFFFFF",
        solidOpacity: typeof parsed.solidOpacity === "number" ? parsed.solidOpacity : 100,
        gradient: {
          angle: typeof parsed.gradient?.angle === "number" ? parsed.gradient.angle : 180,
          stops: Array.isArray(parsed.gradient?.stops) && parsed.gradient.stops.length > 0
            ? parsed.gradient.stops
            : DEFAULT_TEXT_STYLE.gradient.stops,
        },
        shadows: Array.isArray(parsed.shadows) ? parsed.shadows : [],
      };
    } catch {
      // Fallback if JSON parse fails
    }
  }

  // Legacy format: Plain HEX string (e.g. "#b4ffff" or "#ffffff")
  return {
    version: 1,
    type: "solid",
    solidColor: trimmed.startsWith("#") ? trimmed : `#${trimmed}`,
    solidOpacity: 100,
    gradient: { ...DEFAULT_TEXT_STYLE.gradient },
    shadows: [],
  };
}

/**
 * Serializes a TextStyleConfig into a string for database persistence.
 * If it's a plain solid color with 100% opacity and no shadows, preserves plain hex string
 * for maximum backwards compatibility. Otherwise serializes as clean JSON.
 */
export function serializeTextStyle(config: TextStyleConfig): string {
  const hasShadows = config.shadows.some((s) => s.enabled);
  if (config.type === "solid" && !hasShadows && config.solidOpacity === 100) {
    return config.solidColor;
  }
  return JSON.stringify(config);
}

/**
 * Builds the CSS linear-gradient string from GradientConfig.
 */
export function buildLinearGradientCss(gradient: GradientConfig): string {
  const sortedStops = [...gradient.stops].sort((a, b) => a.offset - b.offset);
  const stopStrings = sortedStops.map((stop) => {
    const color = hexToRgba(stop.color, stop.opacity ?? 100);
    return `${color} ${stop.offset}%`;
  });
  return `linear-gradient(${gradient.angle}deg, ${stopStrings.join(", ")})`;
}

/**
 * Builds the CSS filter: drop-shadow(...) string from multiple shadow layers.
 * Supports chaining multiple drop shadows seamlessly.
 */
export function buildDropShadowFilterCss(shadows: DropShadowEffect[]): string {
  const activeShadows = (shadows || []).filter((s) => s.enabled);
  if (activeShadows.length === 0) return "";

  return activeShadows
    .map((s) => {
      const color = hexToRgba(s.color, s.opacity ?? 100);
      return `drop-shadow(${s.x}px ${s.y}px ${s.blur}px ${color})`;
    })
    .join(" ");
}

/**
 * Returns only the text fill styling (gradient with background-clip: text, or solid color).
 * Crucial for child/inner text spans so flexbox or animation wrappers don't break the background-clip.
 */
export function getTextFillStyle(
  raw: string | TextStyleConfig | null | undefined
): React.CSSProperties {
  const config = parseTextStyle(raw);

  if (config.type === "gradient") {
    const gradientCss = buildLinearGradientCss(config.gradient);
    return {
      backgroundImage: gradientCss,
      WebkitBackgroundClip: "text",
      backgroundClip: "text",
      WebkitTextFillColor: "transparent",
      color: "transparent",
      display: "inline-block",
    };
  }

  const solidRgba = hexToRgba(config.solidColor, config.solidOpacity);
  return {
    color: solidRgba,
  };
}

/**
 * Returns only the CSS filter: drop-shadow(...) string.
 * Applied to the outer wrapper container for crisp glow and drop shadows.
 */
export function getDropShadowFilter(
  raw: string | TextStyleConfig | null | undefined
): string {
  const config = parseTextStyle(raw);
  const filterCss = buildDropShadowFilterCss(config.shadows);
  return filterCss || "drop-shadow(0px 2px 10px rgba(0, 0, 0, 0.75))";
}

/**
 * Generates ready-to-use CSS properties for rendering styled text
 * in both Dashboard Preview and OBS Browser Source overlay.
 */
export function getTextStyleCSS(
  raw: string | TextStyleConfig | null | undefined
): React.CSSProperties {
  const fillStyle = getTextFillStyle(raw);
  const filter = getDropShadowFilter(raw);

  return {
    ...fillStyle,
    filter,
  };
}

/**
 * Returns a CSS background string suitable for swatch previews (buttons, thumbnails).
 */
export function getPreviewBackground(raw: string | TextStyleConfig | null | undefined): string {
  const config = parseTextStyle(raw);
  if (config.type === "gradient") {
    return buildLinearGradientCss(config.gradient);
  }
  return hexToRgba(config.solidColor, config.solidOpacity);
}
