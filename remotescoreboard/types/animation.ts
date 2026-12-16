export type TextAnimationPreset =
  | "scramble"
  | "textmorph"
  | "blob-reveal"
  | "scroll-reveal"
  | "flip-3d"
  | "glitch-slice"
  | "typewriter"
  | "none";

export type ScoreAnimationPreset =
  | "slide"
  | "odometer"
  | "pop-bounce"
  | "flip-3d"
  | "textmorph"
  | "scramble"
  | "none";

export type AnimationSpeed = "fast" | "normal" | "dramatic";

export interface AnimationConfig {
  teamName: TextAnimationPreset;
  score: ScoreAnimationPreset;
  customText: TextAnimationPreset;
  speed: AnimationSpeed;
}

export interface AnimationPresetMeta<T extends string> {
  id: T;
  name: string;
  tag: "Classic" | "Originkit" | "Esports" | "Clean";
  description: string;
}
