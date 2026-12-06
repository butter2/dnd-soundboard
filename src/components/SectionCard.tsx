import { useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  ChevronUp,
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
import type { PlaybackState, Section, Track } from '../types';
import { SECTION_THEMES } from '../utils/colors';
import { TrackTile } from './TrackTile';

interface SectionCardProps {
  section: Section;
  visibleTracks?: Track[];
  forceExpanded?: boolean;
  editMode: boolean;
  isFirst: boolean;
  isLast: boolean;
  playback: PlaybackState;
  draggingTrackId: string | null;
  dropTargetTrackId: string | null;
  isSectionDropTarget: boolean;
  onToggleCollapse: () => void;
  onPlaySection: () => void;
  onAddFiles: (files: FileList | File[]) => void;
  onEditSection: () => void;
  onMoveSectionUp: () => void;
  onMoveSectionDown: () => void;
  onDeleteSection: () => void;
  onPlayTrack: (track: Track) => void;
  onRenameTrack: (track: Track) => void;
  onTrackVolumeChange: (track: Track, volume: number) => void;
  onMoveTrack: (trackId: string, direction: -1 | 1) => void;
  onStartDragTrack: (track: Track, e: React.PointerEvent<HTMLButtonElement>) => void;
  onDeleteTrack: (track: Track) => void;
}

export function SectionCard({
  section,
  visibleTracks,
  forceExpanded = false,
  editMode,
  isFirst,
  isLast,
  playback,
  draggingTrackId,
  dropTargetTrackId,
  isSectionDropTarget,
  onToggleCollapse,
  onPlaySection,
  onAddFiles,
  onEditSection,
  onMoveSectionUp,
  onMoveSectionDown,
  onDeleteSection,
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
  const isCollapsed = forceExpanded ? false : section.collapsed;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onAddFiles(e.target.files);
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
      onAddFiles(e.dataTransfer.files);
    }
  };

  return (
    <section
      data-drop-section-id={section.id}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`overflow-hidden rounded-2xl border shadow-sm transition dark:shadow-none ${
        isDraggingOver || isSectionDropTarget
          ? 'border-amber-400 bg-amber-50/70 ring-2 ring-amber-400/40 dark:bg-amber-950/20'
          : `${theme.headerBorder} bg-white dark:bg-[#0f141e]`
      }`}
    >
      {/* Hidden multi-file input */}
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
            {tracksToShow.length}
          </span>
        </button>

        {!editMode && section.tracks.length > 0 && (
          <div className="flex items-center gap-1.5">
            {playMode === 'playlist' && (
              <button
                type="button"
                onClick={onPlaySection}
                className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition active:scale-95 ${theme.badgeBg} ${theme.badgeText} hover:brightness-125`}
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
                className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition active:scale-95 ${theme.badgeBg} ${theme.badgeText} hover:brightness-125`}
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
          <div className="flex items-center gap-1">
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

      {/* Tracks Grid */}
      {!isCollapsed && (
        <div className="p-3.5">
          {tracksToShow.length === 0 ? (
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
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {tracksToShow.map((track, idx) => {
                const isActive = playback.trackId === track.id;
                const progress =
                  isActive && playback.duration > 0 ? playback.currentTime / playback.duration : 0;

                return (
                  <TrackTile
                    key={track.id}
                    track={track}
                    sectionId={section.id}
                    sectionColor={section.color}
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
    </section>
  );
}
