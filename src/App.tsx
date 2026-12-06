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
import { SectionCard } from './components/SectionCard';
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
  PlaybackState,
  Profile,
  Section,
  SectionColor,
  SectionPlayMode,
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
  | { type: 'renameTrack'; sectionId: string; track: Track }
  | { type: 'deleteTrack'; sectionId: string; track: Track }
  | { type: 'videoWarning'; files: { name: string; sizeLabel: string }[] }
  | { type: 'settings' };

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
  sourceSectionId: string;
  trackTitle: string;
  x: number;
  y: number;
  overTrackId: string | null;
  overSectionId: string | null;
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
    () => activeProfile?.sections.reduce((sum, s) => sum + s.tracks.length, 0) ?? 0,
    [activeProfile],
  );

  // Helper to play a specific track from any profile/section (used by click, playlist, shuffle, next/prev)
  const playTrackFromSection = useCallback(
    async (
      profile: Profile,
      section: Section,
      track: Track,
      options?: { instant?: boolean; playModeOverride?: SectionPlayMode },
    ) => {
      try {
        const blob = await getAudioBlob(track.audioId);
        if (!blob) {
          pushToast('error', `Audio soubor pro „${track.title}“ nebyl nalezen.`);
          return;
        }
        await audioEngine.playTrack(
          {
            trackId: track.id,
            profileId: profile.id,
            profileName: profile.name,
            sectionId: section.id,
            sectionName: section.name,
            sectionColor: section.color,
            trackTitle: track.title,
            playMode: options?.playModeOverride ?? section.playMode ?? 'loop-track',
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

  const pickNextTrack = (
    section: Section,
    currentTrackId: string | null,
    mode: SectionPlayMode,
  ): Track | null => {
    const { tracks } = section;
    if (tracks.length === 0) return null;
    if (tracks.length === 1) return tracks[0];

    if (mode === 'shuffle') {
      const candidates = tracks.filter((t) => t.id !== currentTrackId);
      return candidates[Math.floor(Math.random() * candidates.length)] ?? tracks[0];
    }

    const idx = tracks.findIndex((t) => t.id === currentTrackId);
    return tracks[(idx + 1) % tracks.length];
  };

  const handleNextTrack = useCallback(() => {
    const state = audioEngine.getState();
    if (!state.profileId || !state.sectionId) return;
    const profile = profilesRef.current.find((p) => p.id === state.profileId);
    const section = profile?.sections.find((s) => s.id === state.sectionId);
    if (!profile || !section || section.tracks.length === 0) return;

    const next = pickNextTrack(section, state.trackId, state.playMode);
    if (next) {
      void playTrackFromSection(profile, section, next, { playModeOverride: state.playMode });
    }
  }, [playTrackFromSection]);

  const handleSmartPrevTrack = useCallback(() => {
    const state = audioEngine.getState();
    if (!state.trackId) return;
    const profile = profilesRef.current.find((p) => p.id === state.profileId);
    const section = profile?.sections.find((s) => s.id === state.sectionId);

    // Smart Prev: > 3s or single-track section restarts to 0:00; otherwise previous track
    if (state.currentTime > 3 || !profile || !section || section.tracks.length <= 1) {
      audioEngine.restart();
      return;
    }

    const idx = section.tracks.findIndex((t) => t.id === state.trackId);
    const prevIdx = idx <= 0 ? section.tracks.length - 1 : idx - 1;
    const prevTrack = section.tracks[prevIdx];
    if (prevTrack) {
      void playTrackFromSection(profile, section, prevTrack, { playModeOverride: state.playMode });
    }
  }, [playTrackFromSection]);

  // Wire auto-advance & OS Media Session prev/next callbacks
  useEffect(() => {
    audioEngine.setNavigationCallbacks({
      onTrackEnded: (endedState) => {
        const profile = profilesRef.current.find((p) => p.id === endedState.profileId);
        const section = profile?.sections.find((s) => s.id === endedState.sectionId);
        if (!profile || !section || section.tracks.length === 0) return;
        const next = pickNextTrack(section, endedState.trackId, endedState.playMode);
        if (next) {
          void playTrackFromSection(profile, section, next, {
            playModeOverride: endedState.playMode,
          });
        }
      },
      onPrev: handleSmartPrevTrack,
      onNext: handleNextTrack,
    });
  }, [handleNextTrack, handleSmartPrevTrack, playTrackFromSection]);

  const playingSectionTrackCount = useMemo(() => {
    if (!playback.profileId || !playback.sectionId) return 0;
    const profile = profiles.find((p) => p.id === playback.profileId);
    const section = profile?.sections.find((s) => s.id === playback.sectionId);
    return section?.tracks.length ?? 0;
  }, [profiles, playback.profileId, playback.sectionId]);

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
        (sum, p) => sum + p.sections.reduce((sSum, s) => sSum + s.tracks.length, 0),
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

  // Touch & mouse Drag-and-Drop for tracks (within or across sections)
  const commitTrackDrop = useCallback(
    (finalDrag: DragState) => {
      const { trackId, sourceSectionId, overTrackId, overSectionId } = finalDrag;
      if (!overSectionId) return;
      if (overTrackId === trackId) return;

      updateActiveProfile((p) => {
        const srcSection = p.sections.find((s) => s.id === sourceSectionId);
        const dstSection = p.sections.find((s) => s.id === overSectionId);
        if (!srcSection || !dstSection) return p;

        const movingTrack = srcSection.tracks.find((t) => t.id === trackId);
        if (!movingTrack) return p;

        if (sourceSectionId === overSectionId) {
          const fromIdx = srcSection.tracks.findIndex((t) => t.id === trackId);
          const toIdx = overTrackId
            ? srcSection.tracks.findIndex((t) => t.id === overTrackId)
            : srcSection.tracks.length - 1;
          if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return p;

          const reordered = [...srcSection.tracks];
          reordered.splice(fromIdx, 1);
          reordered.splice(toIdx, 0, movingTrack);

          return {
            ...p,
            sections: p.sections.map((s) =>
              s.id === sourceSectionId ? { ...s, tracks: reordered } : s,
            ),
          };
        }

        // Cross-section move
        return {
          ...p,
          sections: p.sections.map((s) => {
            if (s.id === sourceSectionId) {
              return { ...s, tracks: s.tracks.filter((t) => t.id !== trackId) };
            }
            if (s.id === overSectionId) {
              const nextTracks = [...s.tracks];
              const insertIdx = overTrackId
                ? nextTracks.findIndex((t) => t.id === overTrackId)
                : -1;
              if (insertIdx === -1) {
                nextTracks.push(movingTrack);
              } else {
                nextTracks.splice(insertIdx, 0, movingTrack);
              }
              return { ...s, collapsed: false, tracks: nextTracks };
            }
            return s;
          }),
        };
      });
    },
    [updateActiveProfile],
  );

  useEffect(() => {
    if (!dragState) return;

    const onPointerMove = (e: PointerEvent) => {
      const elements = document.elementsFromPoint(e.clientX, e.clientY);
      let overTrackId: string | null = null;
      let overSectionId: string | null = null;

      for (const el of elements) {
        if (!overTrackId) {
          const trackEl = (el as HTMLElement).closest?.('[data-track-id]') as HTMLElement | null;
          if (trackEl?.dataset.trackId) {
            overTrackId = trackEl.dataset.trackId;
            overSectionId = trackEl.dataset.sectionId ?? overSectionId;
          }
        }
        if (!overSectionId) {
          const secEl = (el as HTMLElement).closest?.('[data-drop-section-id]') as HTMLElement | null;
          if (secEl?.dataset.dropSectionId) {
            overSectionId = secEl.dataset.dropSectionId;
          }
        }
        if (overTrackId && overSectionId) break;
      }

      const next: DragState = {
        ...(dragStateRef.current ?? dragState),
        x: e.clientX,
        y: e.clientY,
        overTrackId,
        overSectionId,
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
    sectionId: string,
    track: Track,
    e: React.PointerEvent<HTMLButtonElement>,
  ) => {
    e.preventDefault();
    const initial: DragState = {
      trackId: track.id,
      sourceSectionId: sectionId,
      trackTitle: track.title,
      x: e.clientX,
      y: e.clientY,
      overTrackId: track.id,
      overSectionId: sectionId,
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
  const handleCreateSection = (name: string, color: SectionColor, playMode: SectionPlayMode) => {
    const newSection: Section = {
      id: createId(),
      name,
      color,
      playMode,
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
    color: SectionColor,
    playMode: SectionPlayMode,
  ) => {
    updateActiveProfile((p) => ({
      ...p,
      sections: p.sections.map((s) =>
        s.id === section.id ? { ...s, name, color, playMode } : s,
      ),
    }));
    if (playback.sectionId === section.id) {
      audioEngine.setPlayMode(playMode);
    }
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
    for (const track of section.tracks) {
      audioEngine.stopIfTrackMatches(track.id);
    }
    await deleteAudioBlobs(section.tracks.map((t) => t.audioId));
    updateActiveProfile((p) => ({
      ...p,
      sections: p.sections.filter((s) => s.id !== section.id),
    }));
    setModal({ type: 'none' });
    pushToast('info', `Sekce „${section.name}“ byla smazána.`);
  };

  // Track handlers
  const handleAddFilesToSection = async (sectionId: string, fileList: FileList | File[]) => {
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

      updateActiveProfile((p) => ({
        ...p,
        sections: p.sections.map((s) =>
          s.id === sectionId ? { ...s, collapsed: false, tracks: [...s.tracks, ...newTracks] } : s,
        ),
      }));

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

  const handlePlayTrack = async (section: Section, track: Track) => {
    if (!activeProfile) return;
    await playTrackFromSection(activeProfile, section, track, { instant: editMode });
  };

  const handlePlaySection = async (section: Section) => {
    if (!activeProfile || section.tracks.length === 0) return;
    const mode = section.playMode ?? 'playlist';
    const track =
      mode === 'shuffle'
        ? pickNextTrack(section, playback.trackId, 'shuffle')
        : section.tracks[0];
    if (track) {
      await playTrackFromSection(activeProfile, section, track, { playModeOverride: mode });
    }
  };

  const handleRenameTrack = (sectionId: string, track: Track, newTitle: string) => {
    updateActiveProfile((p) => ({
      ...p,
      sections: p.sections.map((s) =>
        s.id === sectionId
          ? {
              ...s,
              tracks: s.tracks.map((t) => (t.id === track.id ? { ...t, title: newTitle } : t)),
            }
          : s,
      ),
    }));
    setModal({ type: 'none' });
  };

  const handleTrackVolumeChange = (sectionId: string, track: Track, volume: number) => {
    const clamped = Math.min(1, Math.max(0.1, volume));
    updateActiveProfile((p) => ({
      ...p,
      sections: p.sections.map((s) =>
        s.id === sectionId
          ? {
              ...s,
              tracks: s.tracks.map((t) => (t.id === track.id ? { ...t, volume: clamped } : t)),
            }
          : s,
      ),
    }));
    audioEngine.setTrackVolume(track.id, clamped);
  };

  const handleMoveTrack = (sectionId: string, trackId: string, direction: -1 | 1) => {
    updateActiveProfile((p) => ({
      ...p,
      sections: p.sections.map((s) => {
        if (s.id !== sectionId) return s;
        const idx = s.tracks.findIndex((t) => t.id === trackId);
        const target = idx + direction;
        if (idx === -1 || target < 0 || target >= s.tracks.length) return s;
        const copy = [...s.tracks];
        const [item] = copy.splice(idx, 1);
        copy.splice(target, 0, item);
        return { ...s, tracks: copy };
      }),
    }));
  };

  const handleDeleteTrack = async (sectionId: string, track: Track) => {
    audioEngine.stopIfTrackMatches(track.id);
    await deleteAudioBlob(track.audioId);
    updateActiveProfile((p) => ({
      ...p,
      sections: p.sections.map((s) =>
        s.id === sectionId ? { ...s, tracks: s.tracks.filter((t) => t.id !== track.id) } : s,
      ),
    }));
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
      return activeProfile.sections.map((section) => ({ section, tracks: section.tracks }));
    }

    const normalize = (s: string) =>
      s
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

    return activeProfile.sections
      .map((section) => {
        if (normalize(section.name).includes(normalizedQuery)) {
          return { section, tracks: section.tracks };
        }
        const matched = section.tracks.filter((t) => normalize(t.title).includes(normalizedQuery));
        return { section, tracks: matched };
      })
      .filter((entry) => entry.tracks.length > 0);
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
                {filteredSections.map(({ section, tracks }, idx) => (
                  <SectionCard
                    key={section.id}
                    section={section}
                    visibleTracks={tracks}
                    forceExpanded={Boolean(normalizedQuery)}
                    editMode={editMode}
                    isFirst={idx === 0}
                    isLast={idx === filteredSections.length - 1}
                    playback={playback}
                    draggingTrackId={dragState?.trackId ?? null}
                    dropTargetTrackId={dragState?.overTrackId ?? null}
                    isSectionDropTarget={
                      dragState !== null &&
                      dragState.overSectionId === section.id &&
                      !dragState.overTrackId
                    }
                    onToggleCollapse={() => handleToggleCollapse(section.id)}
                    onPlaySection={() => void handlePlaySection(section)}
                    onAddFiles={(files) => void handleAddFilesToSection(section.id, files)}
                    onEditSection={() => setModal({ type: 'editSection', section })}
                    onMoveSectionUp={() => handleMoveSection(section.id, -1)}
                    onMoveSectionDown={() => handleMoveSection(section.id, 1)}
                    onDeleteSection={() => setModal({ type: 'deleteSection', section })}
                    onPlayTrack={(track) => void handlePlayTrack(section, track)}
                    onRenameTrack={(track) => setModal({ type: 'renameTrack', sectionId: section.id, track })}
                    onTrackVolumeChange={(track, v) => handleTrackVolumeChange(section.id, track, v)}
                    onMoveTrack={(trackId, dir) => handleMoveTrack(section.id, trackId, dir)}
                    onStartDragTrack={(track, e) => handleStartDragTrack(section.id, track, e)}
                    onDeleteTrack={(track) => setModal({ type: 'deleteTrack', sectionId: section.id, track })}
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
          canSkip={playingSectionTrackCount > 1}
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
        initialPlayMode="loop-track"
        confirmLabel="Vytvořit"
        onConfirm={handleCreateSection}
        onClose={() => setModal({ type: 'none' })}
      />

      <SectionModal
        open={modal.type === 'editSection'}
        title="Upravit sekci"
        initialName={modal.type === 'editSection' ? modal.section.name : ''}
        initialColor={modal.type === 'editSection' ? modal.section.color : 'slate'}
        initialPlayMode={
          modal.type === 'editSection' ? (modal.section.playMode ?? 'loop-track') : 'loop-track'
        }
        confirmLabel="Uložit"
        onConfirm={(name, color, playMode) => {
          if (modal.type === 'editSection') handleEditSection(modal.section, name, color, playMode);
        }}
        onClose={() => setModal({ type: 'none' })}
      />

      <ConfirmModal
        open={modal.type === 'deleteSection'}
        title="Smazat sekci?"
        message={
          modal.type === 'deleteSection'
            ? `Opravdu chceš smazat sekci „${modal.section.name}“ včetně ${modal.section.tracks.length} skladeb?`
            : ''
        }
        onConfirm={() => {
          if (modal.type === 'deleteSection') void handleDeleteSection(modal.section);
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
          if (modal.type === 'renameTrack') handleRenameTrack(modal.sectionId, modal.track, title);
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
          if (modal.type === 'deleteTrack') void handleDeleteTrack(modal.sectionId, modal.track);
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
