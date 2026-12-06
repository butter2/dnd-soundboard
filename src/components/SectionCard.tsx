import { useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  FolderPlus,
  Music,
  Pencil,
  Play,
  Plus,
  Repeat,
  Repeat1,
  Shuffle,
  Trash2,
  Upload,
} from 'lucide-react';
import type { PlaybackState, Section, SectionColor, Subsection, Track } from '../types';
import { SECTION_THEMES } from '../utils/colors';
import { TrackTile } from './TrackTile';

export interface VisibleSubsectionEntry {
  subsection: Subsection;
  tracks: Track[];
}

interface SectionCardProps {
  section: Section;
  visibleTracks?: Track[];
  visibleSubsections?: VisibleSubsectionEntry[];
  forceExpanded?: boolean;
  editMode: boolean;
  isFirst: boolean;
  isLast: boolean;
  playback: PlaybackState;
  draggingTrackId: string | null;
  dropTargetTrackId: string | null;
  dropTargetContainerId: string | null;
  onToggleCollapse: () => void;
  onPlaySection: () => void;
  onAddFiles: (subsectionId: string | null, files: FileList | File[]) => void;
  onEditSection: () => void;
  onMoveSectionUp: () => void;
  onMoveSectionDown: () => void;
  onDeleteSection: () => void;
  onCreateSubsection: () => void;
  onToggleSubsectionCollapse: (subsectionId: string) => void;
  onPlaySubsection: (subsection: Subsection) => void;
  onEditSubsection: (subsection: Subsection) => void;
  onMoveSubsection: (subsectionId: string, direction: -1 | 1) => void;
  onDeleteSubsection: (subsection: Subsection) => void;
  onPlayTrack: (subsection: Subsection | null, track: Track) => void;
  onRenameTrack: (subsectionId: string | null, track: Track) => void;
  onTrackVolumeChange: (subsectionId: string | null, track: Track, volume: number) => void;
  onMoveTrack: (subsectionId: string | null, trackId: string, direction: -1 | 1) => void;
  onStartDragTrack: (
    containerId: string,
    track: Track,
    e: React.PointerEvent<HTMLButtonElement>,
  ) => void;
  onDeleteTrack: (subsectionId: string | null, track: Track) => void;
}

interface SubsectionBlockProps {
  sectionId: string;
  parentColor: SectionColor;
  subsection: Subsection;
  tracksToShow: Track[];
  forceExpanded: boolean;
  editMode: boolean;
  isFirst: boolean;
  isLast: boolean;
  playback: PlaybackState;
  draggingTrackId: string | null;
  dropTargetTrackId: string | null;
  isContainerDropTarget: boolean;
  onToggleCollapse: () => void;
  onPlaySubsection: () => void;
  onAddFiles: (files: FileList | File[]) => void;
  onEditSubsection: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDeleteSubsection: () => void;
  onPlayTrack: (track: Track) => void;
  onRenameTrack: (track: Track) => void;
  onTrackVolumeChange: (track: Track, volume: number) => void;
  onMoveTrack: (trackId: string, direction: -1 | 1) => void;
  onStartDragTrack: (track: Track, e: React.PointerEvent<HTMLButtonElement>) => void;
  onDeleteTrack: (track: Track) => void;
}

function SubsectionBlock({
  sectionId,
  parentColor,
  subsection,
  tracksToShow,
  forceExpanded,
  editMode,
  isFirst,
  isLast,
  playback,
  draggingTrackId,
  dropTargetTrackId,
  isContainerDropTarget,
  onToggleCollapse,
  onPlaySubsection,
  onAddFiles,
  onEditSubsection,
  onMoveUp,
  onMoveDown,
  onDeleteSubsection,
  onPlayTrack,
  onRenameTrack,
  onTrackVolumeChange,
  onMoveTrack,
  onStartDragTrack,
  onDeleteTrack,
}: SubsectionBlockProps) {
  const effectiveColor = subsection.color ?? parentColor;
  const theme = SECTION_THEMES[effectiveColor];
  const playMode = subsection.playMode ?? 'loop-track';
  const containerId = `${sectionId}::${subsection.id}`;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const isCollapsed = forceExpanded ? false : subsection.collapsed;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onAddFiles(e.target.files);
      e.target.value = '';
    }
  };

  return (
    <div
      data-drop-container-id={containerId}
      onDragOver={(e) => {
        if (!editMode) return;
        e.preventDefault();
        e.stopPropagation();
        setIsDraggingFiles(true);
      }}
      onDragLeave={(e) => {
        e.stopPropagation();
        setIsDraggingFiles(false);
      }}
      onDrop={(e) => {
        if (!editMode) return;
        e.preventDefault();
        e.stopPropagation();
        setIsDraggingFiles(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          onAddFiles(e.dataTransfer.files);
        }
      }}
      className={`overflow-hidden rounded-xl border transition ${
        isDraggingFiles || isContainerDropTarget
          ? 'border-amber-400 bg-amber-50/70 ring-2 ring-amber-400/40 dark:bg-amber-950/20'
          : 'border-slate-200/90 bg-slate-50/70 dark:border-slate-800/80 dark:bg-[#0b0e14]/55'
      }`}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.ogg,.m4a,.mp4,.wav,.flac,.webm,.aac,video/mp4"
        multiple
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Subsection Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 px-3 py-2 dark:border-slate-800/70">
        <button
          type="button"
          onClick={onToggleCollapse}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <span className={`h-4 w-1 shrink-0 rounded-full ${theme.accentBar}`} />
          {isCollapsed ? (
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
          )}
          <h3 className="truncate text-sm font-bold text-slate-800 dark:text-slate-200">
            {subsection.name}
          </h3>
          <span
            className={`shrink-0 rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${theme.badgeBg} ${theme.badgeText}`}
          >
            {tracksToShow.length}
          </span>
        </button>

        {!editMode && subsection.tracks.length > 0 && (
          <div className="flex items-center gap-1.5">
            {playMode === 'playlist' && (
              <button
                type="button"
                onClick={onPlaySubsection}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition active:scale-95 ${theme.badgeBg} ${theme.badgeText} hover:brightness-110`}
                title="Přehrát podsekci jako playlist"
              >
                <Play className="h-3 w-3 fill-current" />
                <span>Playlist</span>
              </button>
            )}
            {playMode === 'shuffle' && (
              <button
                type="button"
                onClick={onPlaySubsection}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition active:scale-95 ${theme.badgeBg} ${theme.badgeText} hover:brightness-110`}
                title="Přehrát podsekci náhodně"
              >
                <Shuffle className="h-3 w-3" />
                <span>Náhodně</span>
              </button>
            )}
            {playMode === 'once' && (
              <span
                className="flex items-center gap-1 rounded-md bg-slate-200/80 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800/70 dark:text-slate-400"
                title="Režim podsekce: Přehrát jednou"
              >
                <ArrowRight className="h-3 w-3" />
                <span>Jednou</span>
              </span>
            )}
          </div>
        )}

        {editMode && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onEditSubsection}
              className="mr-0.5 hidden items-center gap-1 rounded-lg bg-white/80 px-2 py-1 text-[11px] font-medium text-slate-700 transition hover:bg-white hover:text-slate-950 dark:bg-slate-900/70 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white sm:flex"
              title="Změnit režim přehrávání podsekce"
            >
              {playMode === 'loop-track' && <Repeat1 className="h-3 w-3 text-amber-600 dark:text-amber-400" />}
              {playMode === 'playlist' && <Repeat className="h-3 w-3 text-amber-600 dark:text-amber-400" />}
              {playMode === 'shuffle' && <Shuffle className="h-3 w-3 text-amber-600 dark:text-amber-400" />}
              {playMode === 'once' && <ArrowRight className="h-3 w-3 text-slate-500 dark:text-slate-400" />}
              <span>
                {playMode === 'loop-track'
                  ? 'Smyčka 1'
                  : playMode === 'playlist'
                    ? 'Playlist'
                    : playMode === 'shuffle'
                      ? 'Náhodně'
                      : 'Jednou'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900 transition hover:bg-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Hudba</span>
            </button>

            <button
              type="button"
              onClick={onMoveUp}
              disabled={isFirst}
              className="rounded-lg p-1 text-slate-500 transition hover:bg-black/5 hover:text-slate-900 disabled:opacity-25 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              title="Posunout podsekci nahoru"
              aria-label="Posunout podsekci nahoru"
            >
              <ChevronUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onMoveDown}
              disabled={isLast}
              className="rounded-lg p-1 text-slate-500 transition hover:bg-black/5 hover:text-slate-900 disabled:opacity-25 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              title="Posunout podsekci dolů"
              aria-label="Posunout podsekci dolů"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onEditSubsection}
              className="rounded-lg p-1 text-slate-500 transition hover:bg-black/5 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              title="Upravit podsekci"
              aria-label="Upravit podsekci"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onDeleteSubsection}
              className="rounded-lg p-1 text-slate-500 transition hover:bg-red-100 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/80 dark:hover:text-red-400"
              title="Smazat podsekci"
              aria-label="Smazat podsekci"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {!isCollapsed && (
        <div className="p-2.5">
          {tracksToShow.length === 0 ? (
            editMode ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-white/70 px-3 py-4 text-xs font-medium text-slate-500 transition hover:border-amber-500 hover:text-slate-800 dark:border-slate-700/80 dark:bg-[#0f141e]/60 dark:text-slate-400 dark:hover:border-amber-500/60 dark:hover:text-slate-200"
              >
                <Upload className="h-4 w-4 text-amber-500 dark:text-amber-400/80" />
                <span>Přetáhni sem skladby nebo klepni pro výběr</span>
              </button>
            ) : (
              <div className="px-2 py-2 text-xs text-slate-500">Prázdná podsekce.</div>
            )
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {tracksToShow.map((track, idx) => {
                const isActive = playback.trackId === track.id;
                const progress =
                  isActive && playback.duration > 0 ? playback.currentTime / playback.duration : 0;

                return (
                  <TrackTile
                    key={track.id}
                    track={track}
                    containerId={containerId}
                    sectionColor={effectiveColor}
                    isActive={isActive}
                    isPlaying={isActive && playback.isPlaying}
                    isFadingOut={isActive && playback.isFadingOut}
                    progress={progress}
                    editMode={editMode}
                    isFirst={idx === 0}
                    isLast={idx === tracksToShow.length - 1}
                    isBeingDragged={draggingTrackId === track.id}
                    isDropTarget={dropTargetTrackId === track.id && draggingTrackId !== track.id}
                    onPlay={() => onPlayTrack(track)}
                    onRename={() => onRenameTrack(track)}
                    onVolumeChange={(v) => onTrackVolumeChange(track, v)}
                    onMoveLeft={() => onMoveTrack(track.id, -1)}
                    onMoveRight={() => onMoveTrack(track.id, 1)}
                    onDragStart={(e) => onStartDragTrack(track, e)}
                    onDelete={() => onDeleteTrack(track)}
                  />
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function SectionCard({
  section,
  visibleTracks,
  visibleSubsections,
  forceExpanded = false,
  editMode,
  isFirst,
  isLast,
  playback,
  draggingTrackId,
  dropTargetTrackId,
  dropTargetContainerId,
  onToggleCollapse,
  onPlaySection,
  onAddFiles,
  onEditSection,
  onMoveSectionUp,
  onMoveSectionDown,
  onDeleteSection,
  onCreateSubsection,
  onToggleSubsectionCollapse,
  onPlaySubsection,
  onEditSubsection,
  onMoveSubsection,
  onDeleteSubsection,
  onPlayTrack,
  onRenameTrack,
  onTrackVolumeChange,
  onMoveTrack,
  onStartDragTrack,
  onDeleteTrack,
}: SectionCardProps) {
  const theme = SECTION_THEMES[section.color];
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const playMode = section.playMode ?? 'loop-track';
  const tracksToShow = visibleTracks ?? section.tracks;
  const subsectionsToShow: VisibleSubsectionEntry[] =
    visibleSubsections ??
    (section.subsections ?? []).map((subsection) => ({
      subsection,
      tracks: subsection.tracks,
    }));
  const isCollapsed = forceExpanded ? false : section.collapsed;
  const totalVisibleTracks =
    tracksToShow.length + subsectionsToShow.reduce((sum, s) => sum + s.tracks.length, 0);
  const isRootDropTarget =
    dropTargetContainerId === section.id && !dropTargetTrackId;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onAddFiles(null, e.target.files);
      e.target.value = '';
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    if (!editMode) return;
    e.preventDefault();
    setIsDraggingOver(true);
  };

  const handleDragLeave = () => {
    setIsDraggingOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    if (!editMode) return;
    e.preventDefault();
    setIsDraggingOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onAddFiles(null, e.dataTransfer.files);
    }
  };

  return (
    <section
      data-drop-container-id={section.id}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`overflow-hidden rounded-2xl border shadow-sm transition dark:shadow-none ${
        isDraggingOver || isRootDropTarget
          ? 'border-amber-400 bg-amber-50/70 ring-2 ring-amber-400/40 dark:bg-amber-950/20'
          : `${theme.headerBorder} bg-white dark:bg-[#0f141e]`
      }`}
    >
      {/* Hidden multi-file input for root tracks */}
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.ogg,.m4a,.mp4,.wav,.flac,.webm,.aac,video/mp4"
        multiple
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Section Header */}
      <div className={`flex flex-wrap items-center justify-between gap-2 px-3.5 py-3 ${theme.headerBg}`}>
        <button
          type="button"
          onClick={onToggleCollapse}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
        >
          <span className={`h-6 w-1.5 shrink-0 rounded-full ${theme.accentBar}`} />
          {isCollapsed ? (
            <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" />
          ) : (
            <ChevronDown className="h-5 w-5 shrink-0 text-slate-400" />
          )}
          <h2 className="truncate text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-lg">
            {section.name}
          </h2>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${theme.badgeBg} ${theme.badgeText}`}
          >
            {totalVisibleTracks}
          </span>
        </button>

        {!editMode && section.tracks.length > 0 && (
          <div className="flex items-center gap-1.5">
            {playMode === 'playlist' && (
              <button
                type="button"
                onClick={onPlaySection}
                className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition active:scale-95 ${theme.badgeBg} ${theme.badgeText} hover:brightness-110`}
                title="Přehrát sekci jako playlist"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Playlist</span>
              </button>
            )}
            {playMode === 'shuffle' && (
              <button
                type="button"
                onClick={onPlaySection}
                className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition active:scale-95 ${theme.badgeBg} ${theme.badgeText} hover:brightness-110`}
                title="Přehrát sekci náhodně"
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span>Náhodně</span>
              </button>
            )}
            {playMode === 'once' && (
              <span
                className="flex items-center gap-1 rounded-lg bg-slate-200/80 px-2 py-1 text-[11px] font-medium text-slate-600 dark:bg-slate-800/70 dark:text-slate-400"
                title="Režim sekce: Přehrát jednou"
              >
                <ArrowRight className="h-3 w-3" />
                <span>Jednou</span>
              </span>
            )}
          </div>
        )}

        {editMode && (
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={onEditSection}
              className="mr-1 hidden items-center gap-1 rounded-lg bg-white/80 px-2 py-1 text-[11px] font-medium text-slate-700 transition hover:bg-white hover:text-slate-950 dark:bg-slate-900/70 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white sm:flex"
              title="Změnit režim přehrávání sekce"
            >
              {playMode === 'loop-track' && <Repeat1 className="h-3 w-3 text-amber-600 dark:text-amber-400" />}
              {playMode === 'playlist' && <Repeat className="h-3 w-3 text-amber-600 dark:text-amber-400" />}
              {playMode === 'shuffle' && <Shuffle className="h-3 w-3 text-amber-600 dark:text-amber-400" />}
              {playMode === 'once' && <ArrowRight className="h-3 w-3 text-slate-500 dark:text-slate-400" />}
              <span>
                {playMode === 'loop-track'
                  ? 'Smyčka 1'
                  : playMode === 'playlist'
                    ? 'Playlist'
                    : playMode === 'shuffle'
                      ? 'Náhodně'
                      : 'Jednou'}
              </span>
            </button>

            <button
              type="button"
              onClick={onCreateSubsection}
              className="flex items-center gap-1 rounded-xl border border-slate-300/80 bg-white/70 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-white dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200 dark:hover:bg-slate-800"
              title="Přidat podsekci (např. Intro, Boj, Ambience)"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Podsekce</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 rounded-xl bg-amber-100 px-3 py-1.5 text-xs font-semibold text-amber-900 transition hover:bg-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25"
            >
              <Plus className="h-4 w-4" />
              <span>Přidat hudbu</span>
            </button>

            <button
              type="button"
              onClick={onMoveSectionUp}
              disabled={isFirst}
              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-black/5 hover:text-slate-900 disabled:opacity-25 dark:text-slate-400 dark:hover:bg-slate-800/80 dark:hover:text-slate-100"
              title="Posunout sekci nahoru"
              aria-label="Posunout sekci nahoru"
            >
              <ChevronUp className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onMoveSectionDown}
              disabled={isLast}
              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-black/5 hover:text-slate-900 disabled:opacity-25 dark:text-slate-400 dark:hover:bg-slate-800/80 dark:hover:text-slate-100"
              title="Posunout sekci dolů"
              aria-label="Posunout sekci dolů"
            >
              <ChevronDown className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onEditSection}
              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-black/5 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/80 dark:hover:text-slate-100"
              title="Upravit sekci"
              aria-label="Upravit sekci"
            >
              <Pencil className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onDeleteSection}
              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-red-100 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/80 dark:hover:text-red-400"
              title="Smazat sekci"
              aria-label="Smazat sekci"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* Section Body: Root Tracks + Subsections */}
      {!isCollapsed && (
        <div className="flex flex-col gap-3 p-3.5">
          {tracksToShow.length === 0 && subsectionsToShow.length === 0 ? (
            editMode ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-7 text-center text-slate-500 transition hover:border-amber-500 hover:text-slate-800 dark:border-slate-700/90 dark:bg-[#0b0e14]/60 dark:text-slate-400 dark:hover:border-amber-500/60 dark:hover:text-slate-200"
              >
                <Upload className="h-6 w-6 text-amber-500 dark:text-amber-400/80" />
                <span className="text-sm font-medium">
                  Přetáhni sem audio soubory (MP3, OGG, M4A, MP4, WAV) nebo klepni pro výběr
                </span>
              </button>
            ) : (
              <div className="flex items-center gap-2.5 rounded-xl bg-slate-100/80 px-4 py-4 text-sm text-slate-500 dark:bg-[#0b0e14]/50">
                <Music className="h-4 w-4 shrink-0" />
                <span>Zatím žádné skladby. Přepni nahoře na „Režim úprav“ pro přidání hudby.</span>
              </div>
            )
          ) : (
            <>
              {tracksToShow.length > 0 && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {tracksToShow.map((track, idx) => {
                    const isActive = playback.trackId === track.id;
                    const progress =
                      isActive && playback.duration > 0
                        ? playback.currentTime / playback.duration
                        : 0;

                    return (
                      <TrackTile
                        key={track.id}
                        track={track}
                        containerId={section.id}
                        sectionColor={section.color}
                        isActive={isActive}
                        isPlaying={isActive && playback.isPlaying}
                        isFadingOut={isActive && playback.isFadingOut}
                        progress={progress}
                        editMode={editMode}
                        isFirst={idx === 0}
                        isLast={idx === tracksToShow.length - 1}
                        isBeingDragged={draggingTrackId === track.id}
                        isDropTarget={
                          dropTargetTrackId === track.id && draggingTrackId !== track.id
                        }
                        onPlay={() => onPlayTrack(null, track)}
                        onRename={() => onRenameTrack(null, track)}
                        onVolumeChange={(v) => onTrackVolumeChange(null, track, v)}
                        onMoveLeft={() => onMoveTrack(null, track.id, -1)}
                        onMoveRight={() => onMoveTrack(null, track.id, 1)}
                        onDragStart={(e) => onStartDragTrack(section.id, track, e)}
                        onDelete={() => onDeleteTrack(null, track)}
                      />
                    );
                  })}
                </div>
              )}

              {subsectionsToShow.length > 0 && (
                <div className="flex flex-col gap-2.5">
                  {subsectionsToShow.map(({ subsection, tracks }, subIdx) => {
                    const subContainerId = `${section.id}::${subsection.id}`;
                    return (
                      <SubsectionBlock
                        key={subsection.id}
                        sectionId={section.id}
                        parentColor={section.color}
                        subsection={subsection}
                        tracksToShow={tracks}
                        forceExpanded={forceExpanded}
                        editMode={editMode}
                        isFirst={subIdx === 0}
                        isLast={subIdx === subsectionsToShow.length - 1}
                        playback={playback}
                        draggingTrackId={draggingTrackId}
                        dropTargetTrackId={dropTargetTrackId}
                        isContainerDropTarget={
                          dropTargetContainerId === subContainerId && !dropTargetTrackId
                        }
                        onToggleCollapse={() => onToggleSubsectionCollapse(subsection.id)}
                        onPlaySubsection={() => onPlaySubsection(subsection)}
                        onAddFiles={(files) => onAddFiles(subsection.id, files)}
                        onEditSubsection={() => onEditSubsection(subsection)}
                        onMoveUp={() => onMoveSubsection(subsection.id, -1)}
                        onMoveDown={() => onMoveSubsection(subsection.id, 1)}
                        onDeleteSubsection={() => onDeleteSubsection(subsection)}
                        onPlayTrack={(track) => onPlayTrack(subsection, track)}
                        onRenameTrack={(track) => onRenameTrack(subsection.id, track)}
                        onTrackVolumeChange={(track, v) =>
                          onTrackVolumeChange(subsection.id, track, v)
                        }
                        onMoveTrack={(trackId, dir) => onMoveTrack(subsection.id, trackId, dir)}
                        onStartDragTrack={(track, e) =>
                          onStartDragTrack(subContainerId, track, e)
                        }
                        onDeleteTrack={(track) => onDeleteTrack(subsection.id, track)}
                      />
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
