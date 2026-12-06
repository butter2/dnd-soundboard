import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FolderPlus,
  GripVertical,
  HardDrive,
  Music2,
  Plus,
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { DjBar } from './components/DjBar';
import {
  ConfirmModal,
  SectionModal,
  SettingsModal,
  TextPromptModal,
  VideoWarningModal,
} from './components/Modals';
import { SectionCard, type VisibleSubsectionEntry } from './components/SectionCard';
import { ToastContainer, type ToastMessage } from './components/Toast';
import { TopBar } from './components/TopBar';
import { useWakeLock } from './hooks/useWakeLock';
import { audioEngine } from './services/audioEngine';
import {
  deleteAudioBlob,
  deleteAudioBlobs,
  deleteProfileAndAudio,
  getAudioBlob,
  getProfileAudioBytes,
  getTotalAudioBytes,
  loadAllProfiles,
  loadSettings,
  saveAudioBlob,
  saveProfile,
  saveSettings,
} from './services/db';
import { exportProfileToDmdj, importProfileFromDmdj } from './services/packager';
import type {
  CrossfadeDuration,
  PlaybackScope,
  PlaybackState,
  Profile,
  Section,
  SectionColor,
  SectionPlayMode,
  Subsection,
  ThemeMode,
  Track,
} from './types';
import {
  createId,
  formatBytes,
  inspectMp4File,
  readAudioDuration,
  titleFromFileName,
} from './utils/format';

type ModalState =
  | { type: 'none' }
  | { type: 'createProfile' }
  | { type: 'renameProfile'; profile: Profile }
  | { type: 'deleteProfile'; profile: Profile }
  | { type: 'createSection' }
  | { type: 'editSection'; section: Section }
  | { type: 'deleteSection'; section: Section }
  | { type: 'createSubsection'; section: Section }
  | { type: 'editSubsection'; section: Section; subsection: Subsection }
  | { type: 'deleteSubsection'; section: Section; subsection: Subsection }
  | { type: 'renameTrack'; sectionId: string; subsectionId: string | null; track: Track }
  | { type: 'deleteTrack'; sectionId: string; subsectionId: string | null; track: Track }
  | { type: 'videoWarning'; files: { name: string; sizeLabel: string }[] }
  | { type: 'settings' };

function resolveGroupFlags(item: {
  playMode?: SectionPlayMode;
  groupLoop?: boolean;
  groupShuffle?: boolean;
}): { groupLoop: boolean; groupShuffle: boolean } {
  return {
    groupLoop: item.groupLoop ?? item.playMode !== 'once',
    groupShuffle: item.groupShuffle ?? item.playMode === 'shuffle',
  };
}

function getOrderedSceneContainers(section: Section): Array<{
  subsection: Subsection | null;
  tracks: Track[];
  groupLoop: boolean;
  groupShuffle: boolean;
}> {
  const list: Array<{
    subsection: Subsection | null;
    tracks: Track[];
    groupLoop: boolean;
    groupShuffle: boolean;
  }> = [];
  if (section.tracks.length > 0) {
    const flags = resolveGroupFlags(section);
    list.push({ subsection: null, tracks: section.tracks, ...flags });
  }
  for (const sub of section.subsections ?? []) {
    if (sub.tracks.length > 0) {
      const flags = resolveGroupFlags(sub);
      list.push({ subsection: sub, tracks: sub.tracks, ...flags });
    }
  }
  return list;
}

function parseContainerId(containerId: string): { sectionId: string; subsectionId: string | null } {
  const sep = containerId.indexOf('::');
  if (sep === -1) return { sectionId: containerId, subsectionId: null };
  return { sectionId: containerId.slice(0, sep), subsectionId: containerId.slice(sep + 2) };
}

function getTracksInContainer(
  profile: Profile,
  sectionId: string,
  subsectionId: string | null,
): Track[] {
  const section = profile.sections.find((s) => s.id === sectionId);
  if (!section) return [];
  if (!subsectionId) return section.tracks;
  return section.subsections?.find((sub) => sub.id === subsectionId)?.tracks ?? [];
}

function mapTracksInContainer(
  profile: Profile,
  sectionId: string,
  subsectionId: string | null,
  updater: (tracks: Track[]) => Track[],
  expand = false,
): Profile {
  return {
    ...profile,
    sections: profile.sections.map((s) => {
      if (s.id !== sectionId) return s;
      if (!subsectionId) {
        return {
          ...s,
          ...(expand ? { collapsed: false } : {}),
          tracks: updater(s.tracks),
        };
      }
      return {
        ...s,
        ...(expand ? { collapsed: false } : {}),
        subsections: (s.subsections ?? []).map((sub) =>
          sub.id === subsectionId
            ? {
                ...sub,
                ...(expand ? { collapsed: false } : {}),
                tracks: updater(sub.tracks),
              }
            : sub,
        ),
      };
    }),
  };
}

const THEME_CACHE_KEY = 'dm-soundboard-theme';

function readCachedTheme(): ThemeMode {
  try {
    const raw = localStorage.getItem(THEME_CACHE_KEY);
    if (raw === 'dark' || raw === 'light' || raw === 'system') return raw;
  } catch {
    // Ignore storage errors
  }
  return 'dark';
}

type DragState = {
  trackId: string;
  sourceContainerId: string;
  trackTitle: string;
  x: number;
  y: number;
  overTrackId: string | null;
  overContainerId: string | null;
};

export default function App() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [editMode, setEditMode] = useState(false);
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalState>({ type: 'none' });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [playback, setPlayback] = useState<PlaybackState>(() => audioEngine.getState());
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [profileBytes, setProfileBytes] = useState<number>(0);
  const [totalBytes, setTotalBytes] = useState<number>(0);
  const [theme, setTheme] = useState<ThemeMode>(readCachedTheme);
  const dragStateRef = useRef<DragState | null>(null);
  const profilesRef = useRef<Profile[]>([]);
  const playedInContainerRef = useRef<Set<string>>(new Set());
  const welcomeImportRef = useRef<HTMLInputElement>(null);

  profilesRef.current = profiles;

  const wakeLock = useWakeLock();

  const pushToast = useCallback((type: ToastMessage['type'], text: string) => {
    const id = createId();
    setToasts((prev) => [...prev, { id, type, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Subscribe to audio engine updates
  useEffect(() => {
    return audioEngine.subscribe(setPlayback);
  }, []);

  // Apply light/dark/system theme class & browser theme-color meta
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const isDark = theme === 'dark' || (theme === 'system' && media.matches);
      document.documentElement.classList.toggle('dark', isDark);
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) {
        meta.setAttribute('content', isDark ? '#0b0e14' : '#ffffff');
      }
    };
    apply();
    try {
      localStorage.setItem(THEME_CACHE_KEY, theme);
    } catch {
      // Ignore
    }
    if (theme === 'system') {
      media.addEventListener('change', apply);
      return () => media.removeEventListener('change', apply);
    }
  }, [theme]);

  // Initial load from IndexedDB
  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const [loadedProfiles, settings] = await Promise.all([
          loadAllProfiles(),
          loadSettings(),
        ]);
        if (cancelled) return;

        audioEngine.setInitialSettings(
          settings.volume,
          settings.crossfadeEnabled,
          settings.crossfadeSec,
        );
        if (settings.theme) {
          setTheme(settings.theme);
        }
        setProfiles(loadedProfiles);

        const initialActive =
          loadedProfiles.find((p) => p.id === settings.activeProfileId) ?? loadedProfiles[0] ?? null;
        setActiveProfileId(initialActive?.id ?? null);
      } catch (err) {
        console.error('Failed to load soundboard data:', err);
        pushToast('error', 'Nepodařilo se načíst lokální databázi prohlížeče.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, [pushToast]);

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeProfileId) ?? null,
    [profiles, activeProfileId],
  );

  // Calculate total stored audio bytes for the active profile
  useEffect(() => {
    let cancelled = false;
    if (!activeProfile) {
      setProfileBytes(0);
      return;
    }
    void getProfileAudioBytes(activeProfile).then((bytes) => {
      if (!cancelled) setProfileBytes(bytes);
    });
    return () => {
      cancelled = true;
    };
  }, [activeProfile]);

  const totalTracksInProfile = useMemo(
    () =>
      activeProfile?.sections.reduce(
        (sum, s) =>
          sum + s.tracks.length + (s.subsections ?? []).reduce((subSum, sub) => subSum + sub.tracks.length, 0),
        0,
      ) ?? 0,
    [activeProfile],
  );

  // Helper to play a specific track from any profile/section/subsection
  const playTrackFromContainer = useCallback(
    async (
      profile: Profile,
      section: Section,
      subsection: Subsection | null,
      track: Track,
      options?: {
        instant?: boolean;
        scope?: PlaybackScope;
        playModeOverride?: SectionPlayMode;
        groupLoop?: boolean;
        groupShuffle?: boolean;
      },
    ) => {
      try {
        const blob = await getAudioBlob(track.audioId);
        if (!blob) {
          pushToast('error', `Audio soubor pro „${track.title}“ nebyl nalezen.`);
          return;
        }
        const effectiveColor = subsection?.color ?? section.color;
        const scope: PlaybackScope = options?.scope ?? 'track';
        const flags = resolveGroupFlags(subsection ?? section);
        const groupLoop = options?.groupLoop ?? flags.groupLoop;
        const groupShuffle = options?.groupShuffle ?? flags.groupShuffle;
        const effectiveMode: SectionPlayMode =
          options?.playModeOverride ??
          (scope === 'track'
            ? 'loop-track'
            : groupLoop
              ? groupShuffle
                ? 'shuffle'
                : 'playlist'
              : 'once');
        const displaySectionName = subsection
          ? `${section.name} › ${subsection.name}`
          : section.name;

        await audioEngine.playTrack(
          {
            trackId: track.id,
            profileId: profile.id,
            profileName: profile.name,
            sectionId: section.id,
            subsectionId: subsection?.id ?? null,
            sectionName: displaySectionName,
            sectionColor: effectiveColor,
            trackTitle: track.title,
            playMode: effectiveMode,
            scope,
            groupLoop,
            groupShuffle,
            trackVolume: track.volume ?? 1,
            duration: track.duration,
          },
          blob,
          { instant: options?.instant ?? false },
        );
      } catch (err) {
        console.error('Playback error:', err);
        pushToast('error', 'Nepodařilo se spustit přehrávání skladby.');
      }
    },
    [pushToast],
  );

  const pickNextTrackFromList = (
    tracks: Track[],
    currentTrackId: string | null,
    shuffle: boolean,
  ): Track | null => {
    if (tracks.length === 0) return null;
    if (tracks.length === 1) return tracks[0];

    if (shuffle) {
      const candidates = tracks.filter((t) => t.id !== currentTrackId);
      return candidates[Math.floor(Math.random() * candidates.length)] ?? tracks[0];
    }

    const idx = tracks.findIndex((t) => t.id === currentTrackId);
    return tracks[(idx + 1) % tracks.length];
  };

  const resolvePlaybackContext = (state: PlaybackState) => {
    if (!state.profileId || !state.sectionId) return null;
    const profile = profilesRef.current.find((p) => p.id === state.profileId);
    const section = profile?.sections.find((s) => s.id === state.sectionId);
    if (!profile || !section) return null;
    const subsection = state.subsectionId
      ? (section.subsections?.find((sub) => sub.id === state.subsectionId) ?? null)
      : null;
    const tracks = subsection ? subsection.tracks : section.tracks;
    return { profile, section, subsection, tracks };
  };

  // Advance to next track or next subsection in scene mode (Varianta B)
  const advancePlayback = useCallback(
    (state: PlaybackState, manualSkip: boolean): boolean => {
      const ctx = resolvePlaybackContext(state);
      if (!ctx || ctx.tracks.length === 0) return false;

      // Single-track mode: stay strictly inside direct section/subsection
      if (state.scope === 'track') {
        if (!manualSkip && state.playMode === 'once') {
          return false;
        }
        const next = pickNextTrackFromList(
          ctx.tracks,
          state.trackId,
          state.playMode === 'shuffle',
        );
        if (!next) return false;
        void playTrackFromContainer(ctx.profile, ctx.section, ctx.subsection, next, {
          scope: 'track',
          playModeOverride: state.playMode,
        });
        return true;
      }

      // Group or Scene mode: looping container stays inside itself forever (Varianta B)
      if (state.groupLoop) {
        const next = pickNextTrackFromList(ctx.tracks, state.trackId, state.groupShuffle);
        if (!next) return false;
        void playTrackFromContainer(ctx.profile, ctx.section, ctx.subsection, next, {
          scope: state.scope,
          groupLoop: state.groupLoop,
          groupShuffle: state.groupShuffle,
        });
        return true;
      }

      // Non-looping container: play remaining unplayed tracks first
      const unplayed = ctx.tracks.filter((t) => !playedInContainerRef.current.has(t.id));
      if (unplayed.length > 0) {
        const next = state.groupShuffle
          ? unplayed[Math.floor(Math.random() * unplayed.length)]
          : unplayed[0];
        if (next) {
          playedInContainerRef.current.add(next.id);
          void playTrackFromContainer(ctx.profile, ctx.section, ctx.subsection, next, {
            scope: state.scope,
            groupLoop: false,
            groupShuffle: state.groupShuffle,
          });
          return true;
        }
      }

      // Container finished: in Scene mode, advance to the next non-empty subsection!
      if (state.scope === 'scene') {
        const containers = getOrderedSceneContainers(ctx.section);
        const currentContainerIdx = containers.findIndex(
          (c) => (c.subsection?.id ?? null) === (ctx.subsection?.id ?? null),
        );
        const nextContainer =
          currentContainerIdx !== -1 ? containers[currentContainerIdx + 1] : undefined;
        if (nextContainer) {
          const nextTrack = nextContainer.groupShuffle
            ? nextContainer.tracks[Math.floor(Math.random() * nextContainer.tracks.length)]
            : nextContainer.tracks[0];
          if (nextTrack) {
            playedInContainerRef.current = new Set([nextTrack.id]);
            void playTrackFromContainer(
              ctx.profile,
              ctx.section,
              nextContainer.subsection,
              nextTrack,
              {
                scope: 'scene',
                groupLoop: nextContainer.groupLoop,
                groupShuffle: nextContainer.groupShuffle,
              },
            );
            return true;
          }
        }
      }

      return false;
    },
    [playTrackFromContainer],
  );

  const handleNextTrack = useCallback(() => {
    const state = audioEngine.getState();
    advancePlayback(state, true);
  }, [advancePlayback]);

  const handleSmartPrevTrack = useCallback(() => {
    const state = audioEngine.getState();
    if (!state.trackId) return;
    const ctx = resolvePlaybackContext(state);

    // Smart Prev: > 3s or single-track container restarts to 0:00; otherwise previous track
    if (state.currentTime > 3 || !ctx || ctx.tracks.length <= 1) {
      audioEngine.restart();
      return;
    }

    const idx = ctx.tracks.findIndex((t) => t.id === state.trackId);
    const prevIdx = idx <= 0 ? ctx.tracks.length - 1 : idx - 1;
    const prevTrack = ctx.tracks[prevIdx];
    if (prevTrack) {
      void playTrackFromContainer(ctx.profile, ctx.section, ctx.subsection, prevTrack, {
        scope: state.scope,
        playModeOverride: state.playMode,
        groupLoop: state.groupLoop,
        groupShuffle: state.groupShuffle,
      });
    }
  }, [playTrackFromContainer]);

  // Wire auto-advance & OS Media Session prev/next callbacks
  useEffect(() => {
    audioEngine.setNavigationCallbacks({
      onTrackEnded: (endedState) => advancePlayback(endedState, false),
      onPrev: handleSmartPrevTrack,
      onNext: handleNextTrack,
    });
  }, [advancePlayback, handleNextTrack, handleSmartPrevTrack]);

  const canSkipPlayback = useMemo(() => {
    if (!playback.profileId || !playback.sectionId) return false;
    const profile = profiles.find((p) => p.id === playback.profileId);
    const section = profile?.sections.find((s) => s.id === playback.sectionId);
    if (!section) return false;
    if (playback.scope === 'scene' && !playback.groupLoop) {
      const containers = getOrderedSceneContainers(section);
      if (containers.length > 1) return true;
    }
    if (playback.subsectionId) {
      return (section.subsections?.find((sub) => sub.id === playback.subsectionId)?.tracks.length ?? 0) > 1;
    }
    return section.tracks.length > 1;
  }, [profiles, playback.profileId, playback.sectionId, playback.subsectionId, playback.scope, playback.groupLoop]);

  // Refresh total storage bytes when opening Settings modal
  useEffect(() => {
    if (modal.type !== 'settings') return;
    let cancelled = false;
    void getTotalAudioBytes().then((bytes) => {
      if (!cancelled) setTotalBytes(bytes);
    });
    return () => {
      cancelled = true;
    };
  }, [modal.type, profiles]);

  const totalTracksAllProfiles = useMemo(
    () =>
      profiles.reduce(
        (sum, p) =>
          sum +
          p.sections.reduce(
            (sSum, s) =>
              sSum +
              s.tracks.length +
              (s.subsections ?? []).reduce((subSum, sub) => subSum + sub.tracks.length, 0),
            0,
          ),
        0,
      ),
    [profiles],
  );

  // Persist active profile & audio settings
  const persistSettings = useCallback(
    (
      nextActiveId: string | null,
      volume: number,
      crossfadeEnabled: boolean,
      crossfadeSec: CrossfadeDuration,
      nextTheme: ThemeMode = theme,
    ) => {
      void saveSettings({
        activeProfileId: nextActiveId,
        volume,
        crossfadeEnabled,
        crossfadeSec,
        theme: nextTheme,
      });
    },
    [theme],
  );

  const handleThemeChange = (nextTheme: ThemeMode) => {
    setTheme(nextTheme);
    persistSettings(
      activeProfileId,
      playback.volume,
      playback.crossfadeEnabled,
      playback.crossfadeSec,
      nextTheme,
    );
  };

  // Helper to update the active profile in state and IndexedDB
  const updateActiveProfile = useCallback(
    (updater: (profile: Profile) => Profile) => {
      if (!activeProfileId) return;
      setProfiles((prev) =>
        prev.map((p) => {
          if (p.id !== activeProfileId) return p;
          const updated = { ...updater(p), updatedAt: Date.now() };
          void saveProfile(updated);
          return updated;
        }),
      );
    },
    [activeProfileId],
  );

  // Disable right-click / long-press context menu outside text inputs
  useEffect(() => {
    const onContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      e.preventDefault();
    };
    window.addEventListener('contextmenu', onContextMenu);
    return () => window.removeEventListener('contextmenu', onContextMenu);
  }, []);

  // Touch & mouse Drag-and-Drop for tracks (within or across sections & subsections)
  const commitTrackDrop = useCallback(
    (finalDrag: DragState) => {
      const { trackId, sourceContainerId, overTrackId, overContainerId } = finalDrag;
      if (!overContainerId) return;
      if (overTrackId === trackId) return;

      const src = parseContainerId(sourceContainerId);
      const dst = parseContainerId(overContainerId);

      updateActiveProfile((p) => {
        const srcTracks = getTracksInContainer(p, src.sectionId, src.subsectionId);
        const movingTrack = srcTracks.find((t) => t.id === trackId);
        if (!movingTrack) return p;

        if (sourceContainerId === overContainerId) {
          const fromIdx = srcTracks.findIndex((t) => t.id === trackId);
          const toIdx = overTrackId
            ? srcTracks.findIndex((t) => t.id === overTrackId)
            : srcTracks.length - 1;
          if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return p;

          return mapTracksInContainer(p, src.sectionId, src.subsectionId, (tracks) => {
            const copy = [...tracks];
            copy.splice(fromIdx, 1);
            copy.splice(toIdx, 0, movingTrack);
            return copy;
          });
        }

        // Move across different sections or subsections
        const withoutSource = mapTracksInContainer(p, src.sectionId, src.subsectionId, (tracks) =>
          tracks.filter((t) => t.id !== trackId),
        );
        return mapTracksInContainer(
          withoutSource,
          dst.sectionId,
          dst.subsectionId,
          (tracks) => {
            const copy = [...tracks];
            const insertIdx = overTrackId ? copy.findIndex((t) => t.id === overTrackId) : -1;
            if (insertIdx === -1) {
              copy.push(movingTrack);
            } else {
              copy.splice(insertIdx, 0, movingTrack);
            }
            return copy;
          },
          true,
        );
      });
    },
    [updateActiveProfile],
  );

  useEffect(() => {
    if (!dragState) return;

    const onPointerMove = (e: PointerEvent) => {
      const elements = document.elementsFromPoint(e.clientX, e.clientY);
      let overTrackId: string | null = null;
      let overContainerId: string | null = null;

      for (const el of elements) {
        if (!overTrackId) {
          const trackEl = (el as HTMLElement).closest?.('[data-track-id]') as HTMLElement | null;
          if (trackEl?.dataset.trackId) {
            overTrackId = trackEl.dataset.trackId;
            overContainerId = trackEl.dataset.containerId ?? overContainerId;
          }
        }
        if (!overContainerId) {
          const containerEl = (el as HTMLElement).closest?.(
            '[data-drop-container-id]',
          ) as HTMLElement | null;
          if (containerEl?.dataset.dropContainerId) {
            overContainerId = containerEl.dataset.dropContainerId;
          }
        }
        if (overTrackId && overContainerId) break;
      }

      const next: DragState = {
        ...(dragStateRef.current ?? dragState),
        x: e.clientX,
        y: e.clientY,
        overTrackId,
        overContainerId,
      };
      dragStateRef.current = next;
      setDragState(next);
    };

    const finishDrag = () => {
      const current = dragStateRef.current;
      dragStateRef.current = null;
      setDragState(null);
      if (current) {
        commitTrackDrop(current);
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
    };
  }, [dragState !== null, commitTrackDrop]);

  const handleStartDragTrack = (
    containerId: string,
    track: Track,
    e: React.PointerEvent<HTMLButtonElement>,
  ) => {
    e.preventDefault();
    const initial: DragState = {
      trackId: track.id,
      sourceContainerId: containerId,
      trackTitle: track.title,
      x: e.clientX,
      y: e.clientY,
      overTrackId: track.id,
      overContainerId: containerId,
    };
    dragStateRef.current = initial;
    setDragState(initial);
  };

  // Keyboard shortcut: Space toggles Play/Pause when not typing in an input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || modal.type !== 'none') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'BUTTON' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (audioEngine.getState().trackId) {
        e.preventDefault();
        audioEngine.togglePlayPause();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modal.type]);

  // Profile handlers
  const handleSelectProfile = (id: string) => {
    setActiveProfileId(id);
    setSearchQuery('');
    persistSettings(id, playback.volume, playback.crossfadeEnabled, playback.crossfadeSec);
  };

  const handleCreateProfile = async (name: string) => {
    const now = Date.now();
    const newProfile: Profile = {
      id: createId(),
      name,
      createdAt: now,
      updatedAt: now,
      sections: [
        {
          id: createId(),
          name: 'Atmosféra',
          color: 'emerald',
          playMode: 'loop-track',
          collapsed: false,
          tracks: [],
        },
      ],
    };
    await saveProfile(newProfile);
    setProfiles((prev) => [...prev, newProfile]);
    setActiveProfileId(newProfile.id);
    persistSettings(newProfile.id, playback.volume, playback.crossfadeEnabled, playback.crossfadeSec);
    setEditMode(true);
    setModal({ type: 'none' });
    pushToast('success', `Profil „${name}“ byl vytvořen.`);
  };

  const handleRenameProfile = (profile: Profile, newName: string) => {
    const updated = { ...profile, name: newName, updatedAt: Date.now() };
    void saveProfile(updated);
    setProfiles((prev) => prev.map((p) => (p.id === profile.id ? updated : p)));
    setModal({ type: 'none' });
  };

  const handleDeleteProfile = async (profile: Profile) => {
    for (const section of profile.sections) {
      for (const track of section.tracks) {
        audioEngine.stopIfTrackMatches(track.id);
      }
      for (const sub of section.subsections ?? []) {
        for (const track of sub.tracks) {
          audioEngine.stopIfTrackMatches(track.id);
        }
      }
    }
    await deleteProfileAndAudio(profile);
    const remaining = profiles.filter((p) => p.id !== profile.id);
    setProfiles(remaining);
    const nextId = remaining[0]?.id ?? null;
    setActiveProfileId(nextId);
    if (remaining.length === 0) {
      setEditMode(false);
    }
    persistSettings(nextId, playback.volume, playback.crossfadeEnabled, playback.crossfadeSec);
    setModal({ type: 'none' });
    pushToast('info', `Profil „${profile.name}“ byl smazán.`);
  };

  // Section handlers
  const handleCreateSection = (
    name: string,
    color: SectionColor | undefined,
    groupLoop: boolean,
    groupShuffle: boolean,
  ) => {
    const newSection: Section = {
      id: createId(),
      name,
      color: color ?? 'emerald',
      groupLoop,
      groupShuffle,
      collapsed: false,
      tracks: [],
    };
    updateActiveProfile((p) => ({
      ...p,
      sections: [...p.sections, newSection],
    }));
    setModal({ type: 'none' });
  };

  const handleEditSection = (
    section: Section,
    name: string,
    color: SectionColor | undefined,
    groupLoop: boolean,
    groupShuffle: boolean,
  ) => {
    updateActiveProfile((p) => ({
      ...p,
      sections: p.sections.map((s) =>
        s.id === section.id
          ? { ...s, name, color: color ?? s.color, groupLoop, groupShuffle }
          : s,
      ),
    }));
    setModal({ type: 'none' });
  };

  const handleToggleCollapse = (sectionId: string) => {
    updateActiveProfile((p) => ({
      ...p,
      sections: p.sections.map((s) => (s.id === sectionId ? { ...s, collapsed: !s.collapsed } : s)),
    }));
  };

  const handleMoveSection = (sectionId: string, direction: -1 | 1) => {
    updateActiveProfile((p) => {
      const idx = p.sections.findIndex((s) => s.id === sectionId);
      const target = idx + direction;
      if (idx === -1 || target < 0 || target >= p.sections.length) return p;
      const copy = [...p.sections];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return { ...p, sections: copy };
    });
  };

  const handleDeleteSection = async (section: Section) => {
    const allTracks = [
      ...section.tracks,
      ...(section.subsections ?? []).flatMap((sub) => sub.tracks),
    ];
    for (const track of allTracks) {
      audioEngine.stopIfTrackMatches(track.id);
    }
    await deleteAudioBlobs(allTracks.map((t) => t.audioId));
    updateActiveProfile((p) => ({
      ...p,
      sections: p.sections.filter((s) => s.id !== section.id),
    }));
    setModal({ type: 'none' });
    pushToast('info', `Sekce „${section.name}“ byla smazána.`);
  };

  // Subsection handlers
  const handleCreateSubsection = (
    sectionId: string,
    name: string,
    color: SectionColor | undefined,
    groupLoop: boolean,
    groupShuffle: boolean,
  ) => {
    const newSub: Subsection = {
      id: createId(),
      name,
      color,
      groupLoop,
      groupShuffle,
      collapsed: false,
      tracks: [],
    };
    updateActiveProfile((p) => ({
      ...p,
      sections: p.sections.map((s) =>
        s.id === sectionId
          ? { ...s, collapsed: false, subsections: [...(s.subsections ?? []), newSub] }
          : s,
      ),
    }));
    setModal({ type: 'none' });
  };

  const handleEditSubsection = (
    sectionId: string,
    subsection: Subsection,
    name: string,
    color: SectionColor | undefined,
    groupLoop: boolean,
    groupShuffle: boolean,
  ) => {
    updateActiveProfile((p) => ({
      ...p,
      sections: p.sections.map((s) =>
        s.id === sectionId
          ? {
              ...s,
              subsections: (s.subsections ?? []).map((sub) =>
                sub.id === subsection.id
                  ? { ...sub, name, color, groupLoop, groupShuffle }
                  : sub,
              ),
            }
          : s,
      ),
    }));
    setModal({ type: 'none' });
  };

  const handleToggleSubsectionCollapse = (sectionId: string, subsectionId: string) => {
    updateActiveProfile((p) => ({
      ...p,
      sections: p.sections.map((s) =>
        s.id === sectionId
          ? {
              ...s,
              subsections: (s.subsections ?? []).map((sub) =>
                sub.id === subsectionId ? { ...sub, collapsed: !sub.collapsed } : sub,
              ),
            }
          : s,
      ),
    }));
  };

  const handleMoveSubsection = (sectionId: string, subsectionId: string, direction: -1 | 1) => {
    updateActiveProfile((p) => ({
      ...p,
      sections: p.sections.map((s) => {
        if (s.id !== sectionId) return s;
        const subs = s.subsections ?? [];
        const idx = subs.findIndex((sub) => sub.id === subsectionId);
        const target = idx + direction;
        if (idx === -1 || target < 0 || target >= subs.length) return s;
        const copy = [...subs];
        const [item] = copy.splice(idx, 1);
        copy.splice(target, 0, item);
        return { ...s, subsections: copy };
      }),
    }));
  };

  const handleDeleteSubsection = async (sectionId: string, subsection: Subsection) => {
    for (const track of subsection.tracks) {
      audioEngine.stopIfTrackMatches(track.id);
    }
    await deleteAudioBlobs(subsection.tracks.map((t) => t.audioId));
    updateActiveProfile((p) => ({
      ...p,
      sections: p.sections.map((s) =>
        s.id === sectionId
          ? {
              ...s,
              subsections: (s.subsections ?? []).filter((sub) => sub.id !== subsection.id),
            }
          : s,
      ),
    }));
    setModal({ type: 'none' });
    pushToast('info', `Podsekce „${subsection.name}“ byla smazána.`);
  };

  // Track handlers
  const handleAddFilesToContainer = async (
    sectionId: string,
    subsectionId: string | null,
    fileList: FileList | File[],
  ) => {
    const files = Array.from(fileList).filter(
      (f) =>
        f.type.startsWith('audio/') ||
        f.type === 'video/mp4' ||
        /\.(mp3|ogg|m4a|mp4|wav|flac|webm|aac|opus)$/i.test(f.name),
    );

    if (files.length === 0) {
      pushToast('error', 'Vyber prosím audio soubory (MP3, OGG, M4A, MP4, WAV…).');
      return;
    }

    setBusyLabel(`Přidávám skladby (${files.length})…`);
    try {
      const newTracks: Track[] = [];
      const filesWithVideo: { name: string; sizeLabel: string }[] = [];

      for (const file of files) {
        const isMp4 = file.type === 'video/mp4' || /\.mp4$/i.test(file.name);
        let duration = 0;

        if (isMp4) {
          const info = await inspectMp4File(file);
          duration = info.duration;
          if (info.hasVideo) {
            filesWithVideo.push({ name: file.name, sizeLabel: formatBytes(file.size) });
          }
        } else {
          duration = await readAudioDuration(file);
        }

        const audioId = createId();
        await saveAudioBlob(audioId, file);
        newTracks.push({
          id: createId(),
          title: titleFromFileName(file.name),
          fileName: file.name,
          mimeType: file.type || (isMp4 ? 'audio/mp4' : 'audio/mpeg'),
          duration,
          loop: true,
          volume: 1,
          audioId,
        });
      }

      updateActiveProfile((p) =>
        mapTracksInContainer(p, sectionId, subsectionId, (tracks) => [...tracks, ...newTracks], true),
      );

      pushToast(
        'success',
        newTracks.length === 1
          ? `Přidána skladba „${newTracks[0].title}“.`
          : `Přidáno ${newTracks.length} skladeb.`,
      );

      if (filesWithVideo.length > 0) {
        setModal({ type: 'videoWarning', files: filesWithVideo });
      }
    } catch (err) {
      console.error('Failed to add audio files:', err);
      pushToast('error', 'Nepodařilo se uložit některé audio soubory.');
    } finally {
      setBusyLabel(null);
    }
  };

  const handlePlayTrack = async (section: Section, subsection: Subsection | null, track: Track) => {
    if (!activeProfile) return;
    playedInContainerRef.current = new Set([track.id]);
    await playTrackFromContainer(activeProfile, section, subsection, track, {
      instant: editMode,
      scope: 'track',
      playModeOverride: 'loop-track',
    });
  };

  const handlePlaySection = async (section: Section) => {
    if (!activeProfile) return;
    const containers = getOrderedSceneContainers(section);
    if (containers.length === 0) return;

    const hasSubsections = (section.subsections ?? []).some((sub) => sub.tracks.length > 0);
    const scope: PlaybackScope = hasSubsections ? 'scene' : 'group';
    const first = containers[0];
    const track = first.groupShuffle
      ? pickNextTrackFromList(first.tracks, playback.trackId, true)
      : first.tracks[0];
    if (track) {
      playedInContainerRef.current = new Set([track.id]);
      await playTrackFromContainer(activeProfile, section, first.subsection, track, {
        scope,
        groupLoop: first.groupLoop,
        groupShuffle: first.groupShuffle,
      });
    }
  };

  const handlePlaySubsection = async (section: Section, subsection: Subsection) => {
    if (!activeProfile || subsection.tracks.length === 0) return;
    const flags = resolveGroupFlags(subsection);
    const track = flags.groupShuffle
      ? pickNextTrackFromList(subsection.tracks, playback.trackId, true)
      : subsection.tracks[0];
    if (track) {
      playedInContainerRef.current = new Set([track.id]);
      await playTrackFromContainer(activeProfile, section, subsection, track, {
        scope: 'group',
        groupLoop: flags.groupLoop,
        groupShuffle: flags.groupShuffle,
      });
    }
  };

  const handleRenameTrack = (
    sectionId: string,
    subsectionId: string | null,
    track: Track,
    newTitle: string,
  ) => {
    updateActiveProfile((p) =>
      mapTracksInContainer(p, sectionId, subsectionId, (tracks) =>
        tracks.map((t) => (t.id === track.id ? { ...t, title: newTitle } : t)),
      ),
    );
    setModal({ type: 'none' });
  };

  const handleTrackVolumeChange = (
    sectionId: string,
    subsectionId: string | null,
    track: Track,
    volume: number,
  ) => {
    const clamped = Math.min(1, Math.max(0.1, volume));
    updateActiveProfile((p) =>
      mapTracksInContainer(p, sectionId, subsectionId, (tracks) =>
        tracks.map((t) => (t.id === track.id ? { ...t, volume: clamped } : t)),
      ),
    );
    audioEngine.setTrackVolume(track.id, clamped);
  };

  const handleMoveTrack = (
    sectionId: string,
    subsectionId: string | null,
    trackId: string,
    direction: -1 | 1,
  ) => {
    updateActiveProfile((p) =>
      mapTracksInContainer(p, sectionId, subsectionId, (tracks) => {
        const idx = tracks.findIndex((t) => t.id === trackId);
        const target = idx + direction;
        if (idx === -1 || target < 0 || target >= tracks.length) return tracks;
        const copy = [...tracks];
        const [item] = copy.splice(idx, 1);
        copy.splice(target, 0, item);
        return copy;
      }),
    );
  };

  const handleDeleteTrack = async (
    sectionId: string,
    subsectionId: string | null,
    track: Track,
  ) => {
    audioEngine.stopIfTrackMatches(track.id);
    await deleteAudioBlob(track.audioId);
    updateActiveProfile((p) =>
      mapTracksInContainer(p, sectionId, subsectionId, (tracks) =>
        tracks.filter((t) => t.id !== track.id),
      ),
    );
    setModal({ type: 'none' });
  };

  // DJ Bar handlers
  const handleVolumeChange = (volume: number) => {
    audioEngine.setVolume(volume);
    persistSettings(activeProfileId, volume, playback.crossfadeEnabled, playback.crossfadeSec);
  };

  const handleToggleCrossfade = () => {
    const next = !playback.crossfadeEnabled;
    audioEngine.setCrossfadeEnabled(next);
    persistSettings(activeProfileId, playback.volume, next, playback.crossfadeSec);
  };

  const handleCrossfadeChange = (sec: CrossfadeDuration) => {
    audioEngine.setCrossfade(sec);
    persistSettings(activeProfileId, playback.volume, playback.crossfadeEnabled, sec);
  };

  // .dmdj Export / Import
  const handleExportProfile = async () => {
    if (!activeProfile) return;
    try {
      const result = await exportProfileToDmdj(activeProfile, (pct) => {
        setBusyLabel(`Balím .dmdj… ${pct}%`);
      });
      if (result.cancelled) return;
      pushToast('success', `Exportováno jako ${result.fileName} (${formatBytes(result.size)}).`);
    } catch (err) {
      console.error('Export failed:', err);
      pushToast('error', 'Export balíčku se nezdařil.');
    } finally {
      setBusyLabel(null);
    }
  };

  const handleImportPackage = async (file: File) => {
    setBusyLabel('Importuji .dmdj… 0%');
    try {
      const existingNames = profiles.map((p) => p.name);
      const { profile, importedTracks } = await importProfileFromDmdj(file, existingNames, (pct) => {
        setBusyLabel(`Importuji .dmdj… ${pct}%`);
      });
      setProfiles((prev) => [...prev, profile]);
      setActiveProfileId(profile.id);
      persistSettings(profile.id, playback.volume, playback.crossfadeEnabled, playback.crossfadeSec);
      setEditMode(false);
      pushToast(
        'success',
        `Balíček „${profile.name}“ importován (${importedTracks} skladeb).`,
      );
    } catch (err) {
      console.error('Import failed:', err);
      const message = err instanceof Error ? err.message : 'Import balíčku se nezdařil.';
      pushToast('error', message);
    } finally {
      setBusyLabel(null);
    }
  };

  const normalizedQuery = searchQuery
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const filteredSections = useMemo(() => {
    if (!activeProfile) return [];
    if (!normalizedQuery) {
      return activeProfile.sections.map((section) => ({
        section,
        tracks: section.tracks,
        subsections: (section.subsections ?? []).map((subsection) => ({
          subsection,
          tracks: subsection.tracks,
        })),
      }));
    }

    const normalize = (s: string) =>
      s
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

    return activeProfile.sections
      .map((section) => {
        if (normalize(section.name).includes(normalizedQuery)) {
          return {
            section,
            tracks: section.tracks,
            subsections: (section.subsections ?? []).map((subsection) => ({
              subsection,
              tracks: subsection.tracks,
            })),
          };
        }
        const matchedRoot = section.tracks.filter((t) =>
          normalize(t.title).includes(normalizedQuery),
        );
        const matchedSubs: VisibleSubsectionEntry[] = (section.subsections ?? [])
          .map((subsection) => {
            if (normalize(subsection.name).includes(normalizedQuery)) {
              return { subsection, tracks: subsection.tracks };
            }
            const subTracks = subsection.tracks.filter((t) =>
              normalize(t.title).includes(normalizedQuery),
            );
            return { subsection, tracks: subTracks };
          })
          .filter((entry) => entry.tracks.length > 0);

        return { section, tracks: matchedRoot, subsections: matchedSubs };
      })
      .filter((entry) => entry.tracks.length > 0 || entry.subsections.length > 0);
  }, [activeProfile, normalizedQuery]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f3f5f8] text-slate-500 dark:bg-[#0b0e14] dark:text-slate-400">
        <div className="flex flex-col items-center gap-3">
          <Music2 className="h-10 w-10 animate-pulse text-amber-500 dark:text-amber-400" />
          <span className="text-sm font-medium">Načítám DM Soundboard…</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f3f5f8] text-slate-900 dark:bg-[#0b0e14] dark:text-slate-100">
      <TopBar
        profiles={profiles}
        activeProfileId={activeProfileId}
        editMode={editMode}
        busyLabel={busyLabel}
        onSelectProfile={handleSelectProfile}
        onCreateProfile={() => setModal({ type: 'createProfile' })}
        onRenameActiveProfile={() => {
          if (activeProfile) setModal({ type: 'renameProfile', profile: activeProfile });
        }}
        onDeleteActiveProfile={() => {
          if (activeProfile) setModal({ type: 'deleteProfile', profile: activeProfile });
        }}
        onToggleEditMode={() => setEditMode((v) => !v)}
        onOpenSettings={() => setModal({ type: 'settings' })}
        onExportProfile={() => void handleExportProfile()}
        onImportPackage={(file) => void handleImportPackage(file)}
      />

      {/* Main Content Area (extra bottom padding only when DJ Bar is visible in Play Mode) */}
      <main
        className={`mx-auto max-w-7xl px-3.5 pt-4 sm:px-5 ${
          editMode || profiles.length === 0 ? 'pb-12' : 'pb-48 lg:pb-36'
        }`}
      >
        {profiles.length === 0 ? (
          <div className="mx-auto mt-10 flex max-w-lg flex-col items-center rounded-3xl border border-slate-200 bg-white px-6 py-12 text-center shadow-xl dark:border-slate-800/90 dark:bg-[#0f141e] dark:shadow-2xl sm:mt-16 sm:px-10 sm:py-14">
            <input
              ref={welcomeImportRef}
              type="file"
              accept=".dmdj,application/octet-stream"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  void handleImportPackage(file);
                  e.target.value = '';
                }
              }}
              className="hidden"
            />
            <img src="./icon.svg" alt="" className="h-20 w-20 rounded-2xl shadow-lg" />
            <h2 className="mt-5 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Vítej v DM Soundboardu
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Zatím tu nemáš žádný profil. Vytvoř si nový pro svůj oneshot nebo kampaň, případně
              rovnou naimportuj hotový balíček{' '}
              <span className="font-mono text-slate-800 dark:text-slate-300">.dmdj</span>.
            </p>
            <div className="mt-7 flex w-full flex-col gap-3 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={() => setModal({ type: 'createProfile' })}
                disabled={busyLabel !== null}
                className="flex items-center justify-center gap-2 rounded-2xl bg-amber-500 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-lg transition hover:bg-amber-400 active:scale-[0.98] disabled:opacity-40"
              >
                <Plus className="h-5 w-5" />
                <span>Vytvořit profil</span>
              </button>
              <button
                type="button"
                onClick={() => welcomeImportRef.current?.click()}
                disabled={busyLabel !== null}
                className="flex items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-slate-50 px-6 py-3.5 text-sm font-semibold text-slate-800 transition hover:border-slate-400 hover:bg-slate-100 active:scale-[0.98] disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-slate-600 dark:hover:bg-slate-800"
              >
                <Upload className="h-5 w-5 text-sky-500 dark:text-sky-400" />
                <span>Importovat .dmdj</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {editMode && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-950 dark:border-amber-500/30 dark:bg-amber-950/20 dark:text-amber-200/90">
                <div className="flex flex-wrap items-center gap-2">
                  <Sparkles className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  <span>
                    <strong>Režim úprav:</strong> Přidávej sekce, nahrávej hudbu a upravuj pořadí.
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white/80 px-2.5 py-0.5 font-mono text-xs text-amber-900 dark:border-amber-500/25 dark:bg-[#0b0e14]/70 dark:text-amber-200">
                    <HardDrive className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                    <span>
                      {totalTracksInProfile}{' '}
                      {totalTracksInProfile === 1
                        ? 'skladba'
                        : totalTracksInProfile >= 2 && totalTracksInProfile <= 4
                          ? 'skladby'
                          : 'skladeb'}{' '}
                      · {formatBytes(profileBytes)}
                    </span>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setModal({ type: 'createSection' })}
                  className="flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-400"
                >
                  <FolderPlus className="h-4 w-4" />
                  <span>Nová sekce</span>
                </button>
              </div>
            )}

            {/* Quick Search Bar (available in both Play Mode and Edit Mode) */}
            {activeProfile && activeProfile.sections.length > 0 && (
              <div className="relative mb-4">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Hledat skladbu nebo sekci…"
                  className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 pl-10 pr-10 text-sm text-slate-900 placeholder-slate-400 shadow-sm outline-none transition focus:border-amber-500 dark:border-slate-800/90 dark:bg-[#0f141e] dark:text-slate-100 dark:placeholder-slate-500 dark:shadow-none dark:focus:border-amber-500/70"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                    aria-label="Vymazat hledání"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            )}

            {activeProfile && activeProfile.sections.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center dark:border-slate-800 dark:bg-[#0f141e]">
                <FolderPlus className="h-10 w-10 text-slate-400 dark:text-slate-500" />
                <h2 className="mt-3 text-lg font-semibold text-slate-800 dark:text-slate-200">
                  Profil „{activeProfile.name}“ zatím nemá žádné sekce
                </h2>
                <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
                  Vytvoř si sekce jako Boj, Hospoda nebo Kouzelný hvozd a nahraj do nich svoje MP3
                  skladby.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEditMode(true);
                    setModal({ type: 'createSection' });
                  }}
                  className="mt-5 flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400"
                >
                  <Plus className="h-4 w-4" />
                  <span>Vytvořit první sekci</span>
                </button>
              </div>
            ) : normalizedQuery && filteredSections.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-[#0f141e]">
                <Search className="h-8 w-8 text-slate-400 dark:text-slate-500" />
                <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                  Pro „<strong className="text-slate-800 dark:text-slate-200">{searchQuery}</strong>“
                  nebyla nalezena žádná skladba.
                </p>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="mt-3 rounded-xl border border-slate-300 px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Zrušit filtr
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {filteredSections.map(({ section, tracks, subsections }, idx) => (
                  <SectionCard
                    key={section.id}
                    section={section}
                    visibleTracks={tracks}
                    visibleSubsections={subsections}
                    forceExpanded={Boolean(normalizedQuery)}
                    editMode={editMode}
                    isFirst={idx === 0}
                    isLast={idx === filteredSections.length - 1}
                    playback={playback}
                    draggingTrackId={dragState?.trackId ?? null}
                    dropTargetTrackId={dragState?.overTrackId ?? null}
                    dropTargetContainerId={dragState?.overContainerId ?? null}
                    onToggleCollapse={() => handleToggleCollapse(section.id)}
                    onPlaySection={() => void handlePlaySection(section)}
                    onAddFiles={(subId, files) =>
                      void handleAddFilesToContainer(section.id, subId, files)
                    }
                    onEditSection={() => setModal({ type: 'editSection', section })}
                    onMoveSectionUp={() => handleMoveSection(section.id, -1)}
                    onMoveSectionDown={() => handleMoveSection(section.id, 1)}
                    onDeleteSection={() => setModal({ type: 'deleteSection', section })}
                    onCreateSubsection={() => setModal({ type: 'createSubsection', section })}
                    onToggleSubsectionCollapse={(subId) =>
                      handleToggleSubsectionCollapse(section.id, subId)
                    }
                    onPlaySubsection={(sub) => void handlePlaySubsection(section, sub)}
                    onEditSubsection={(sub) =>
                      setModal({ type: 'editSubsection', section, subsection: sub })
                    }
                    onMoveSubsection={(subId, dir) => handleMoveSubsection(section.id, subId, dir)}
                    onDeleteSubsection={(sub) =>
                      setModal({ type: 'deleteSubsection', section, subsection: sub })
                    }
                    onPlayTrack={(sub, track) => void handlePlayTrack(section, sub, track)}
                    onRenameTrack={(subId, track) =>
                      setModal({ type: 'renameTrack', sectionId: section.id, subsectionId: subId, track })
                    }
                    onTrackVolumeChange={(subId, track, v) =>
                      handleTrackVolumeChange(section.id, subId, track, v)
                    }
                    onMoveTrack={(subId, trackId, dir) =>
                      handleMoveTrack(section.id, subId, trackId, dir)
                    }
                    onStartDragTrack={(containerId, track, e) =>
                      handleStartDragTrack(containerId, track, e)
                    }
                    onDeleteTrack={(subId, track) =>
                      setModal({ type: 'deleteTrack', sectionId: section.id, subsectionId: subId, track })
                    }
                  />
                ))}
              </div>
            )}
          </>
        )}
      </main>

      {!editMode && profiles.length > 0 && (
        <DjBar
          playback={playback}
          canSkip={canSkipPlayback}
          onTogglePlayPause={() => audioEngine.togglePlayPause()}
          onPrev={handleSmartPrevTrack}
          onNext={handleNextTrack}
          onPlayModeChange={(mode) => audioEngine.setPlayMode(mode)}
          onToggleCrossfade={handleToggleCrossfade}
          onCrossfadeChange={handleCrossfadeChange}
          onVolumeChange={handleVolumeChange}
          onSeek={(sec) => audioEngine.seek(sec)}
        />
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {/* Floating ghost pill while dragging a track */}
      {dragState && (
        <div
          className="pointer-events-none fixed z-50 flex max-w-[240px] -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-2xl border border-amber-400 bg-[#131926]/95 px-3.5 py-2.5 text-sm font-semibold text-amber-100 shadow-2xl backdrop-blur-md"
          style={{ left: dragState.x, top: dragState.y }}
        >
          <GripVertical className="h-4 w-4 shrink-0 text-amber-400" />
          <span className="truncate">{dragState.trackTitle}</span>
        </div>
      )}

      {/* Modals */}
      <TextPromptModal
        open={modal.type === 'createProfile'}
        title="Nový profil / oneshot"
        label="Název profilu"
        initialValue=""
        placeholder="např. Oneshot: Kouzelný hvozd"
        confirmLabel="Vytvořit"
        onConfirm={(name) => void handleCreateProfile(name)}
        onClose={() => setModal({ type: 'none' })}
      />

      <TextPromptModal
        open={modal.type === 'renameProfile'}
        title="Přejmenovat profil"
        label="Nový název profilu"
        initialValue={modal.type === 'renameProfile' ? modal.profile.name : ''}
        confirmLabel="Uložit"
        onConfirm={(name) => {
          if (modal.type === 'renameProfile') handleRenameProfile(modal.profile, name);
        }}
        onClose={() => setModal({ type: 'none' })}
      />

      <ConfirmModal
        open={modal.type === 'deleteProfile'}
        title="Smazat profil?"
        message={
          modal.type === 'deleteProfile'
            ? `Opravdu chceš smazat profil „${modal.profile.name}“ včetně všech jeho sekcí a uložených audio souborů?`
            : ''
        }
        onConfirm={() => {
          if (modal.type === 'deleteProfile') void handleDeleteProfile(modal.profile);
        }}
        onClose={() => setModal({ type: 'none' })}
      />

      <SectionModal
        open={modal.type === 'createSection'}
        title="Nová sekce"
        initialName=""
        initialColor="emerald"
        initialGroupLoop={true}
        initialGroupShuffle={false}
        confirmLabel="Vytvořit"
        onConfirm={handleCreateSection}
        onClose={() => setModal({ type: 'none' })}
      />

      <SectionModal
        open={modal.type === 'editSection'}
        title="Upravit sekci"
        initialName={modal.type === 'editSection' ? modal.section.name : ''}
        initialColor={modal.type === 'editSection' ? modal.section.color : 'slate'}
        initialGroupLoop={
          modal.type === 'editSection' ? resolveGroupFlags(modal.section).groupLoop : true
        }
        initialGroupShuffle={
          modal.type === 'editSection' ? resolveGroupFlags(modal.section).groupShuffle : false
        }
        confirmLabel="Uložit"
        onConfirm={(name, color, groupLoop, groupShuffle) => {
          if (modal.type === 'editSection') {
            handleEditSection(modal.section, name, color, groupLoop, groupShuffle);
          }
        }}
        onClose={() => setModal({ type: 'none' })}
      />

      <ConfirmModal
        open={modal.type === 'deleteSection'}
        title="Smazat sekci?"
        message={
          modal.type === 'deleteSection'
            ? `Opravdu chceš smazat sekci „${modal.section.name}“ včetně všech jejích podsekcí a skladeb?`
            : ''
        }
        onConfirm={() => {
          if (modal.type === 'deleteSection') void handleDeleteSection(modal.section);
        }}
        onClose={() => setModal({ type: 'none' })}
      />

      <SectionModal
        open={modal.type === 'createSubsection'}
        title="Nová podsekce"
        nameLabel="Název podsekce"
        namePlaceholder="např. Intro, Ambience, Boj…"
        initialName=""
        initialColor={undefined}
        inheritedColor={modal.type === 'createSubsection' ? modal.section.color : 'emerald'}
        allowInheritColor
        initialGroupLoop={true}
        initialGroupShuffle={false}
        confirmLabel="Vytvořit"
        onConfirm={(name, color, groupLoop, groupShuffle) => {
          if (modal.type === 'createSubsection') {
            handleCreateSubsection(modal.section.id, name, color, groupLoop, groupShuffle);
          }
        }}
        onClose={() => setModal({ type: 'none' })}
      />

      <SectionModal
        open={modal.type === 'editSubsection'}
        title="Upravit podsekci"
        nameLabel="Název podsekce"
        namePlaceholder="např. Intro, Ambience, Boj…"
        initialName={modal.type === 'editSubsection' ? modal.subsection.name : ''}
        initialColor={modal.type === 'editSubsection' ? modal.subsection.color : undefined}
        inheritedColor={modal.type === 'editSubsection' ? modal.section.color : 'emerald'}
        allowInheritColor
        initialGroupLoop={
          modal.type === 'editSubsection' ? resolveGroupFlags(modal.subsection).groupLoop : true
        }
        initialGroupShuffle={
          modal.type === 'editSubsection' ? resolveGroupFlags(modal.subsection).groupShuffle : false
        }
        confirmLabel="Uložit"
        onConfirm={(name, color, groupLoop, groupShuffle) => {
          if (modal.type === 'editSubsection') {
            handleEditSubsection(
              modal.section.id,
              modal.subsection,
              name,
              color,
              groupLoop,
              groupShuffle,
            );
          }
        }}
        onClose={() => setModal({ type: 'none' })}
      />

      <ConfirmModal
        open={modal.type === 'deleteSubsection'}
        title="Smazat podsekci?"
        message={
          modal.type === 'deleteSubsection'
            ? `Opravdu chceš smazat podsekci „${modal.subsection.name}“ včetně ${modal.subsection.tracks.length} skladeb?`
            : ''
        }
        onConfirm={() => {
          if (modal.type === 'deleteSubsection') {
            void handleDeleteSubsection(modal.section.id, modal.subsection);
          }
        }}
        onClose={() => setModal({ type: 'none' })}
      />

      <TextPromptModal
        open={modal.type === 'renameTrack'}
        title="Přejmenovat skladbu"
        label="Název skladby"
        initialValue={modal.type === 'renameTrack' ? modal.track.title : ''}
        placeholder="např. 1. Elwynn Forest"
        confirmLabel="Uložit"
        onConfirm={(title) => {
          if (modal.type === 'renameTrack') {
            handleRenameTrack(modal.sectionId, modal.subsectionId, modal.track, title);
          }
        }}
        onClose={() => setModal({ type: 'none' })}
      />

      <ConfirmModal
        open={modal.type === 'deleteTrack'}
        title="Smazat skladbu?"
        message={
          modal.type === 'deleteTrack'
            ? `Opravdu chceš smazat skladbu „${modal.track.title}“?`
            : ''
        }
        onConfirm={() => {
          if (modal.type === 'deleteTrack') {
            void handleDeleteTrack(modal.sectionId, modal.subsectionId, modal.track);
          }
        }}
        onClose={() => setModal({ type: 'none' })}
      />

      <VideoWarningModal
        open={modal.type === 'videoWarning'}
        files={modal.type === 'videoWarning' ? modal.files : []}
        onClose={() => setModal({ type: 'none' })}
      />

      <SettingsModal
        open={modal.type === 'settings'}
        theme={theme}
        wakeLockSupported={wakeLock.supported}
        wakeLockEnabled={wakeLock.enabled}
        profileCount={profiles.length}
        totalTracks={totalTracksAllProfiles}
        totalBytes={totalBytes}
        appVersion={__APP_VERSION__}
        onThemeChange={handleThemeChange}
        onToggleWakeLock={() => void wakeLock.toggle()}
        onClose={() => setModal({ type: 'none' })}
      />
    </div>
  );
}
