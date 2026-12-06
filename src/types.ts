export type SectionColor =
  | 'crimson'
  | 'emerald'
  | 'amber'
  | 'indigo'
  | 'violet'
  | 'cyan'
  | 'rose'
  | 'slate';

export interface Track {
  id: string;
  title: string;
  fileName: string;
  mimeType: string;
  duration: number;
  loop: boolean;
  volume?: number; // 0.1..1.0, default 1.0
  audioId: string;
}

export type SectionPlayMode = 'loop-track' | 'playlist' | 'shuffle' | 'once';
export type PlaybackScope = 'track' | 'group' | 'scene';

export interface Subsection {
  id: string;
  name: string;
  color?: SectionColor; // undefined = inherit parent section color
  playMode?: SectionPlayMode; // legacy compatibility
  groupLoop?: boolean; // default true
  groupShuffle?: boolean; // default false
  collapsed: boolean;
  tracks: Track[];
}

export interface Section {
  id: string;
  name: string;
  color: SectionColor;
  playMode?: SectionPlayMode; // legacy compatibility
  groupLoop?: boolean; // default true
  groupShuffle?: boolean; // default false
  collapsed: boolean;
  tracks: Track[];
  subsections?: Subsection[];
}

export interface Profile {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  sections: Section[];
}

export type CrossfadeDuration = 2 | 4 | 6;
export type ThemeMode = 'dark' | 'light' | 'system';

export interface AppSettings {
  activeProfileId: string | null;
  volume: number;
  crossfadeEnabled: boolean;
  crossfadeSec: CrossfadeDuration;
  theme?: ThemeMode;
}

export interface DmdjManifestTrack {
  title: string;
  fileName: string;
  mimeType: string;
  duration: number;
  loop: boolean;
  volume?: number;
  audioPath: string;
}

export interface DmdjManifestSubsection {
  name: string;
  color?: SectionColor;
  playMode?: SectionPlayMode;
  groupLoop?: boolean;
  groupShuffle?: boolean;
  tracks: DmdjManifestTrack[];
}

export interface DmdjManifestSection {
  name: string;
  color: SectionColor;
  playMode?: SectionPlayMode;
  groupLoop?: boolean;
  groupShuffle?: boolean;
  tracks: DmdjManifestTrack[];
  subsections?: DmdjManifestSubsection[];
}

export interface DmdjManifest {
  format: 'dmdj';
  version: 1;
  exportedAt: string;
  profile: {
    name: string;
    sections: DmdjManifestSection[];
  };
}

export interface PlaybackState {
  trackId: string | null;
  profileId: string | null;
  sectionId: string | null;
  subsectionId: string | null;
  trackTitle: string;
  sectionName: string;
  sectionColor: SectionColor | null;
  isPlaying: boolean;
  isFadingOut: boolean;
  currentTime: number;
  duration: number;
  playMode: SectionPlayMode;
  scope: PlaybackScope;
  groupLoop: boolean;
  groupShuffle: boolean;
  volume: number;
  crossfadeEnabled: boolean;
  crossfadeSec: CrossfadeDuration;
}
