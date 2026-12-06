import {
  ChevronLeft,
  ChevronRight,
  GripVertical,
  Pause,
  Pencil,
  Play,
  Trash2,
  Volume2,
  Wind,
} from 'lucide-react';
import type { SectionColor, Track } from '../types';
import { SECTION_THEMES } from '../utils/colors';
import { extractFormatLabel, formatTime } from '../utils/format';

interface TrackTileProps {
  track: Track;
  containerId: string;
  sectionColor: SectionColor;
  isActive: boolean;
  isPlaying: boolean;
  isFadingOut: boolean;
  progress: number;
  editMode: boolean;
  isFirst: boolean;
  isLast: boolean;
  isBeingDragged: boolean;
  isDropTarget: boolean;
  onPlay: () => void;
  onRename: () => void;
  onVolumeChange: (volume: number) => void;
  onMoveLeft: () => void;
  onMoveRight: () => void;
  onDragStart: (e: React.PointerEvent<HTMLButtonElement>) => void;
  onDelete: () => void;
}

export function TrackTile({
  track,
  containerId,
  sectionColor,
  isActive,
  isPlaying,
  isFadingOut,
  progress,
  editMode,
  isFirst,
  isLast,
  isBeingDragged,
  isDropTarget,
  onPlay,
  onRename,
  onVolumeChange,
  onMoveLeft,
  onMoveRight,
  onDragStart,
  onDelete,
}: TrackTileProps) {
  const theme = SECTION_THEMES[sectionColor];
  const formatLabel = extractFormatLabel(track.fileName, track.mimeType);
  const trackVolume = track.volume ?? 1;
  const volumePercent = Math.round(trackVolume * 100);

  const playIcon =
    isActive && isPlaying && !isFadingOut ? (
      <div className="flex h-4 items-end gap-0.5" aria-label="Hraje">
        <span className={`eq-bar-1 h-4 w-1 rounded-full ${theme.accentBar}`} />
        <span className={`eq-bar-2 h-4 w-1 rounded-full ${theme.accentBar}`} />
        <span className={`eq-bar-3 h-4 w-1 rounded-full ${theme.accentBar}`} />
      </div>
    ) : isActive && !isPlaying ? (
      <Pause className="h-4 w-4" />
    ) : (
      <Play className="ml-0.5 h-4 w-4" />
    );

  const badgeClass = isActive
    ? `${theme.badgeBg} ${theme.badgeText}`
    : 'bg-slate-200/80 text-slate-600 group-hover:bg-slate-300/80 group-hover:text-slate-900 dark:bg-slate-800/80 dark:text-slate-400 dark:group-hover:bg-slate-700/80 dark:group-hover:text-slate-200';

  const tileContent = (
    <>
      <div className="flex w-full items-start justify-between gap-2.5">
        <span className="line-clamp-2 text-[15px] font-semibold leading-snug text-slate-900 dark:text-slate-100">
          {track.title}
        </span>

        {editMode ? (
          <button
            type="button"
            onClick={onPlay}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition active:scale-95 ${
              isActive
                ? `${theme.badgeBg} ${theme.badgeText}`
                : 'bg-slate-200 text-slate-700 hover:bg-amber-500 hover:text-slate-950 dark:bg-slate-800 dark:text-slate-300'
            }`}
            title={isActive && isPlaying ? 'Pozastavit náhled' : 'Přehrát rychlý náhled (bez přechodu)'}
            aria-label={isActive && isPlaying ? 'Pozastavit náhled' : 'Přehrát náhled'}
          >
            {playIcon}
          </button>
        ) : (
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${badgeClass}`}
          >
            {playIcon}
          </div>
        )}
      </div>

      <div className="mt-2.5 flex w-full items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-1.5">
          {track.duration > 0 && (
            <span className="tabular-nums text-slate-500 dark:text-slate-400">
              {formatTime(track.duration)}
            </span>
          )}
          {volumePercent < 100 && (
            <span
              className="flex items-center gap-0.5 rounded-md bg-slate-200/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700 dark:bg-slate-800/80 dark:text-slate-300"
              title={`Vyrovnání hlasitosti: ${volumePercent} %`}
            >
              <Volume2 className="h-3 w-3 text-amber-600 dark:text-amber-400/80" />
              {volumePercent}%
            </span>
          )}
          {isActive && isFadingOut && (
            <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
              <Wind className="h-3 w-3" />
              <span>Ztišuji…</span>
            </span>
          )}
        </div>

        <span className="shrink-0 rounded-md bg-slate-200/90 px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-slate-700 dark:bg-slate-800/90 dark:text-slate-300">
          {formatLabel}
        </span>
      </div>
    </>
  );

  return (
    <div
      data-track-id={track.id}
      data-container-id={containerId}
      className={`group relative overflow-hidden rounded-2xl border transition-all duration-150 ${
        isBeingDragged
          ? 'scale-[0.97] border-amber-500/60 bg-slate-50 opacity-40 dark:bg-[#141a26]'
          : isDropTarget
            ? 'border-amber-400 bg-amber-50 ring-2 ring-amber-400/70 dark:bg-amber-950/30'
            : isActive
              ? `${theme.tileActiveBorder} ${theme.tileActiveBg} ${theme.tileActiveGlow}`
              : 'border-slate-200 bg-slate-50/90 hover:border-slate-300 hover:bg-white dark:border-slate-800/90 dark:bg-[#141a26] dark:hover:border-slate-700 dark:hover:bg-[#192130]'
      }`}
    >
      {editMode ? (
        <div className="flex min-h-[88px] w-full flex-col justify-between p-3.5 text-left">
          {tileContent}
        </div>
      ) : (
        <button
          type="button"
          onClick={onPlay}
          className="flex min-h-[88px] w-full flex-col justify-between p-3.5 text-left active:scale-[0.99]"
        >
          {tileContent}
        </button>
      )}

      {/* Edit mode controls bar */}
      {editMode && (
        <div className="border-t border-slate-200 bg-slate-100/80 dark:border-slate-800/80 dark:bg-[#0d111a]/80">
          <div className="flex items-center gap-2 border-b border-slate-200/80 px-3 py-2 dark:border-slate-800/60">
            <Volume2 className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400/90" />
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={trackVolume}
              onChange={(e) => onVolumeChange(Number(e.target.value))}
              className="dj-slider h-1.5 flex-1"
              aria-label={`Hlasitost skladby ${track.title}`}
            />
            <span className="w-9 text-right font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-300">
              {volumePercent}%
            </span>
          </div>

          <div className="flex items-center justify-between px-2 py-1.5">
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onPointerDown={onDragStart}
                className="flex touch-none cursor-grab items-center justify-center rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-200 hover:text-amber-700 active:cursor-grabbing dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-amber-300"
                title="Přetáhni pro přesun skladby (i do jiné sekce)"
                aria-label="Přetáhnout skladbu"
              >
                <GripVertical className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onMoveLeft}
                disabled={isFirst}
                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-200 hover:text-slate-900 disabled:opacity-25 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                title="Posunout dříve"
                aria-label="Posunout dříve"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onMoveRight}
                disabled={isLast}
                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-200 hover:text-slate-900 disabled:opacity-25 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                title="Posunout později"
                aria-label="Posunout později"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onRename}
                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-200 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                title="Přejmenovat skladbu"
                aria-label="Přejmenovat skladbu"
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onDelete}
                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-red-100 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/80 dark:hover:text-red-400"
                title="Smazat skladbu"
                aria-label="Smazat skladbu"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Active playback progress bar at the bottom edge */}
      {isActive && (
        <div className="h-1 w-full bg-slate-200 dark:bg-slate-900/90">
          <div
            className={`h-full transition-[width] duration-200 ${theme.progressFill}`}
            style={{ width: `${Math.min(100, Math.max(0, progress * 100))}%` }}
          />
        </div>
      )}
    </div>
  );
}
