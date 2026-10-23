export interface ColorStop {
  id: string;
  offset: number; // 0 to 100 (%)
  color: string;  // Hex format (#FFFFFF)
  opacity: number; // 0 to 100 (%)
}

export interface GradientConfig {
  angle: number; // 0 to 360 (degrees)
  stops: ColorStop[];
}

export interface DropShadowEffect {
  id: string;
  x: number;
  y: number;
  blur: number;
  color: string; // Hex format (#FF00FF)
  opacity: number; // 0 to 100 (%)
  enabled: boolean;
}

export interface TextStyleConfig {
  version: 1;
  type: "solid" | "gradient";
  solidColor: string;
  solidOpacity: number; // 0 to 100 (%)
  gradient: GradientConfig;
  shadows: DropShadowEffect[];
}

export const DEFAULT_TEXT_STYLE: TextStyleConfig = {
  version: 1,
  type: "solid",
  solidColor: "#FFFFFF",
  solidOpacity: 100,
  gradient: {
    angle: 180,
    stops: [
      { id: "s1", offset: 0, color: "#FFFFFF", opacity: 100 },
      { id: "s2", offset: 100, color: "#FFACF7", opacity: 100 },
    ],
  },
  shadows: [
    {
      id: "sh1",
      x: 0,
      y: 0,
      blur: 12,
      color: "#FF00E5",
      opacity: 90,
      enabled: true,
    },
    {
      id: "sh2",
      x: 0,
      y: 4,
      blur: 20,
      color: "#9333EA",
      opacity: 70,
      enabled: true,
    },
  ],
};

// Curated Esports / Gaming presets
export interface StylePreset {
  name: string;
  style: TextStyleConfig;
}

export const ESPORTS_STYLE_PRESETS: StylePreset[] = [
  {
    name: "Cyber Magenta (Vellora)",
    style: {
      version: 1,
      type: "gradient",
      solidColor: "#FFFFFF",
      solidOpacity: 100,
      gradient: {
        angle: 180,
        stops: [
          { id: "p1", offset: 0, color: "#FFFFFF", opacity: 100 },
          { id: "p2", offset: 100, color: "#FFACF7", opacity: 100 },
        ],
      },
      shadows: [
        { id: "sh1", x: 0, y: 0, blur: 10, color: "#FF00E5", opacity: 100, enabled: true },
        { id: "sh2", x: 0, y: 4, blur: 22, color: "#9333EA", opacity: 80, enabled: true },
      ],
    },
  },
  {
    name: "Radiant Cyan",
    style: {
      version: 1,
      type: "gradient",
      solidColor: "#FFFFFF",
      solidOpacity: 100,
      gradient: {
        angle: 180,
        stops: [
          { id: "p1", offset: 0, color: "#FFFFFF", opacity: 100 },
          { id: "p2", offset: 100, color: "#67E8F9", opacity: 100 },
        ],
      },
      shadows: [
        { id: "sh1", x: 0, y: 0, blur: 10, color: "#06B6D4", opacity: 100, enabled: true },
        { id: "sh2", x: 0, y: 4, blur: 20, color: "#0284C7", opacity: 75, enabled: true },
      ],
    },
  },
  {
    name: "Champion Gold",
    style: {
      version: 1,
      type: "gradient",
      solidColor: "#FFFFFF",
      solidOpacity: 100,
      gradient: {
        angle: 180,
        stops: [
          { id: "p1", offset: 0, color: "#FFFBEB", opacity: 100 },
          { id: "p2", offset: 100, color: "#FBBF24", opacity: 100 },
        ],
      },
      shadows: [
        { id: "sh1", x: 0, y: 0, blur: 10, color: "#F59E0B", opacity: 100, enabled: true },
        { id: "sh2", x: 0, y: 4, blur: 20, color: "#B45309", opacity: 80, enabled: true },
      ],
    },
  },
  {
    name: "Blood Crimson",
    style: {
      version: 1,
      type: "gradient",
      solidColor: "#FFFFFF",
      solidOpacity: 100,
      gradient: {
        angle: 180,
        stops: [
          { id: "p1", offset: 0, color: "#FFFFFF", opacity: 100 },
          { id: "p2", offset: 100, color: "#FCA5A5", opacity: 100 },
        ],
      },
      shadows: [
        { id: "sh1", x: 0, y: 0, blur: 10, color: "#EF4444", opacity: 100, enabled: true },
        { id: "sh2", x: 0, y: 4, blur: 22, color: "#991B1B", opacity: 85, enabled: true },
      ],
    },
  },
  {
    name: "Clean White",
    style: {
      version: 1,
      type: "solid",
      solidColor: "#FFFFFF",
      solidOpacity: 100,
      gradient: {
        angle: 180,
        stops: [
          { id: "p1", offset: 0, color: "#FFFFFF", opacity: 100 },
          { id: "p2", offset: 100, color: "#E2E8F0", opacity: 100 },
        ],
      },
      shadows: [
        { id: "sh1", x: 0, y: 2, blur: 10, color: "#000000", opacity: 85, enabled: true },
      ],
    },
  },
];
