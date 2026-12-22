import type { PreviewSceneId } from "./scene";

export type ElementKey = "team1_name" | "team1_score" | "team2_name" | "team2_score";
export type TextAlignment = "left" | "center" | "right" | "justify";
export type CustomElementType =
  | "text"
  | "image"
  | "counter"
  | "extra_team_name"
  | "extra_team_score";

export interface CustomElementMetadata {
  label?: string;
  min?: number;
  max?: number | null;
  showLabel?: boolean;
  groupId?: string;
  accentColor?: string;
  sceneId?: PreviewSceneId;
}

export interface DbLayoutElement {
  id?: string;
  element_key: string;
  pos_x: number | string;
  pos_y: number | string;
  width: number | string;
  height: number | string;
  align: TextAlignment;
}

export interface DbLayout {
  id: string;
  user_id?: string;
  name: string;
  background_image_url: string | null;
  name_font_family: string | null;
  name_custom_font_url: string | null;
  score_font_family: string | null;
  score_custom_font_url: string | null;
  name_font_size: number | null;
  score_font_size: number | null;
  is_default?: boolean;
  layout_elements?: DbLayoutElement[];
}

export interface DbTeam {
  id?: string;
  match_id?: string;
  slot: "team1" | "team2";
  name: string;
  score: number;
  name_color: string | null;
  score_color: string | null;
}

export interface DbMatch {
  id: string;
  user_id: string;
  layout_id: string;
  obs_token: string;
  status: "draft" | "live" | "archived" | "finished" | "paused";
  layouts?: DbLayout | DbLayout[];
  teams?: DbTeam[];
  custom_elements?: DbCustomElement[];
  match_timers?: DbMatchTimer[];
}

export interface DbCustomElement {
  id: string;
  match_id: string;
  type: CustomElementType;
  content: string;
  font_family?: string;
  custom_font_url?: string | null;
  font_size?: number;
  color?: string;
  pos_x: number;
  pos_y: number;
  width: number;
  height: number;
  align: TextAlignment;
  rotation?: number;
  is_locked?: boolean;
  metadata?: CustomElementMetadata | null;
}

export interface DbMatchTimer {
  id: string;
  match_id: string;
  timer_token: string;
  duration_seconds: number;
  remaining_seconds: number;
  is_running: boolean;
  font_size: number;
  audio_volume: number;
  font_family?: string;
  custom_font_url?: string | null;
  color?: string;
  updated_at?: string;
}