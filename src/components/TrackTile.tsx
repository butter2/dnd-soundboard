import {
  ChevronLeft,
  ChevronRight,
  GripVertical,
  Pause,
  Pencil,
  Play,
  Repeat,
  Trash2,
  Volume2,
} from 'lucide-react';
import type { SectionColor, Track } from '../types';
import { SECTION_THEMES } from '../utils/colors';
import { extractFormatLabel, formatTime } from '../utils/format';

interface TrackTileProps {
  track: Track;
  sectionId: string;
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
  onToggleLoop: () => void;
  onVolumeChange: (volume: number) => void;
  onMoveLeft: () => void;
  onMoveRight: () => void;
  onDragStart: (e: React.PointerEvent<HTMLButtonElement>) => void;
  onDelete: () => void;
}

export function TrackTile({
  track,
  sectionId,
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
  onToggleLoop,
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
    : 'bg-slate-800/80 text-slate-400 group-hover:bg-slate-700/80 group-hover:text-slate-200';

  const tileContent = (
    <>
      <div className="flex w-full items-start justify-between gap-2.5">
        <span className="line-clamp-2 text-[15px] font-semibold leading-snug text-slate-100">
          {track.title}
        </span>

        {/* In Edit Mode, ONLY this Play button triggers playback (instant preview) */}
        {editMode ? (
          <button
            type="button"
            onClick={onPlay}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition active:scale-95 ${
              isActive
                ? `${theme.badgeBg} ${theme.badgeText}`
                : 'bg-slate-800 text-slate-300 hover:bg-amber-500 hover:text-slate-950'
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

      <div className="mt-2.5 flex w-full items-center justify-between gap-2 text-xs text-slate-400">
        <div className="flex items-center gap-1.5">
          <span className="rounded-md bg-slate-800/90 px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-slate-300">
            {formatLabel}
          </span>
          {track.duration > 0 && (
            <span className="tabular-nums text-slate-400">{formatTime(track.duration)}</span>
          )}
          {volumePercent < 100 && (
            <span
              className="flex items-center gap-0.5 rounded-md bg-slate-800/80 px-1.5 py-0.5 font-mono text-[10px] text-slate-300"
              title={`Vyrovnání hlasitosti: ${volumePercent} %`}
            >
              <Volume2 className="h-3 w-3 text-amber-400/80" />
              {volumePercent}%
            </span>
          )}
          {isActive && isFadingOut && (
            <span className="rounded-md bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
              Ztišuji…
            </span>
          )}
        </div>

        <span
          className={`flex items-center gap-1 text-[11px] ${
            track.loop ? 'text-amber-400/90' : 'text-slate-600'
          }`}
          title={track.loop ? 'Výchozí smyčka zapnuta' : 'Přehrát jednou'}
        >
          <Repeat className="h-3.5 w-3.5" />
        </span>
      </div>
    </>
  );

  return (
    <div
      data-track-id={track.id}
      data-section-id={sectionId}
      className={`group relative overflow-hidden rounded-2xl border transition-all duration-150 ${
        isBeingDragged
          ? 'scale-[0.97] border-amber-500/60 bg-[#141a26] opacity-40'
          : isDropTarget
            ? 'border-amber-400 bg-amber-950/30 ring-2 ring-amber-400/70'
            : isActive
              ? `${theme.tileActiveBorder} ${theme.tileActiveBg} ${theme.tileActiveGlow}`
              : 'border-slate-800/90 bg-[#141a26] hover:border-slate-700 hover:bg-[#192130]'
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
        <div className="border-t border-slate-800/80 bg-[#0d111a]/80">
          {/* Per-track volume balance slider */}
          <div className="flex items-center gap-2 border-b border-slate-800/60 px-3 py-2">
            <Volume2 className="h-3.5 w-3.5 shrink-0 text-amber-400/90" />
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
            <span className="w-9 text-right font-mono text-[11px] tabular-nums text-slate-300">
              {volumePercent}%
            </span>
          </div>

          <div className="flex items-center justify-between px-2 py-1.5">
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onPointerDown={onDragStart}
                className="flex touch-none cursor-grab items-center justify-center rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-amber-300 active:cursor-grabbing"
                title="Přetáhni pro přesun skladby (i do jiné sekce)"
                aria-label="Přetáhnout skladbu"
              >
                <GripVertical className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onMoveLeft}
                disabled={isFirst}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-slate-100 disabled:opacity-25"
                title="Posunout dříve"
                aria-label="Posunout dříve"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onMoveRight}
                disabled={isLast}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-slate-100 disabled:opacity-25"
                title="Posunout později"
                aria-label="Posunout později"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onToggleLoop}
              className={`rounded-lg p-1.5 transition ${
                track.loop
                  ? 'bg-amber-500/15 text-amber-400 hover:bg-amber-500/25'
                  : 'text-slate-500 hover:bg-slate-800 hover:text-slate-200'
              }`}
              title={track.loop ? 'Smyčka zapnuta (klepnutím vypneš)' : 'Smyčka vypnuta (klepnutím zapneš)'}
              aria-label="Přepnout smyčku"
            >
              <Repeat className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onRename}
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-slate-100"
              title="Přejmenovat skladbu"
              aria-label="Přejmenovat skladbu"
            >
              <Pencil className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onDelete}
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-950/80 hover:text-red-400"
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
        <div className="h-1 w-full bg-slate-900/90">
          <div
            className={`h-full transition-[width] duration-200 ${theme.progressFill}`}
            style={{ width: `${Math.min(100, Math.max(0, progress * 100))}%` }}
          />
        </div>
      )}
    </div>
  );
}
