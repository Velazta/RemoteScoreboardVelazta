export type PreviewSceneId = "main" | "scene-2" | "scene-3";

export type DeleteSceneStrategy = "move-to-main" | "delete-elements";

export interface PreviewScene {
  id: PreviewSceneId;
  slotIndex: 1 | 2 | 3;
  name: string;
  accentColor: string;
  backgroundImageUrl: string | null;
  isVisible: boolean;
  isLockedMain: boolean;
}
