import { useEffect, useRef, useState } from 'react';
import {
  ChevronUp,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import type { CrossfadeDuration, PlaybackState } from '../types';
import { SECTION_THEMES } from '../utils/colors';
import { formatTime } from '../utils/format';

interface DjBarProps {
  playback: PlaybackState;
  onTogglePlayPause: () => void;
  onRestart: () => void;
  onToggleLoop: () => void;
  onToggleCrossfade: () => void;
  onCrossfadeChange: (sec: CrossfadeDuration) => void;
  onVolumeChange: (volume: number) => void;
  onSeek: (seconds: number) => void;
}

const CROSSFADE_OPTIONS: { value: CrossfadeDuration; label: string }[] = [
  { value: 2, label: '2 s' },
  { value: 4, label: '4 s' },
  { value: 6, label: '6 s' },
];

type OpenPopover = 'none' | 'duration' | 'volume';

export function DjBar({
  playback,
  onTogglePlayPause,
  onRestart,
  onToggleLoop,
  onToggleCrossfade,
  onCrossfadeChange,
  onVolumeChange,
  onSeek,
}: DjBarProps) {
  const hasTrack = playback.trackId !== null;
  const activeTheme = playback.sectionColor ? SECTION_THEMES[playback.sectionColor] : null;
  const duration = playback.duration > 0 ? playback.duration : 0;

  const [openPopover, setOpenPopover] = useState<OpenPopover>('none');
  const controlsRef = useRef<HTMLDivElement>(null);
  const volumeTrackRef = useRef<HTMLDivElement>(null);
  const lastNonZeroVolumeRef = useRef(0.85);

  if (playback.volume > 0.01) {
    lastNonZeroVolumeRef.current = playback.volume;
  }

  // Close popovers on outside pointer press
  useEffect(() => {
    if (openPopover === 'none') return;
    const onPointerDown = (e: PointerEvent) => {
      if (controlsRef.current && !controlsRef.current.contains(e.target as Node)) {
        setOpenPopover('none');
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [openPopover]);

  const updateVolumeFromClientY = (clientY: number) => {
    const track = volumeTrackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const ratio = 1 - (clientY - rect.top) / rect.height;
    const clamped = Math.min(1, Math.max(0, ratio));
    onVolumeChange(Math.round(clamped * 100) / 100);
  };

  const handleVolumePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    updateVolumeFromClientY(e.clientY);
  };

  const handleVolumePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    updateVolumeFromClientY(e.clientY);
  };

  const volumePercent = Math.round(playback.volume * 100);

  return (
    <footer className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-800 bg-[#0d121c]/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_32px_rgba(0,0,0,0.6)] backdrop-blur-xl">
      <div className="mx-auto max-w-7xl px-3.5 py-2.5 sm:px-5 sm:py-3">
        {/* Progress / Seek Row */}
        <div className="mb-2.5 flex items-center gap-3">
          <span className="w-10 shrink-0 text-right font-mono text-xs tabular-nums text-slate-400">
            {formatTime(playback.currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={duration || 1}
            step={0.5}
            value={Math.min(playback.currentTime, duration || 1)}
            disabled={!hasTrack || duration <= 0}
            onChange={(e) => onSeek(Number(e.target.value))}
            className="dj-slider h-2 flex-1 disabled:opacity-35"
            aria-label="Pozice přehrávání"
          />
          <span className="w-10 shrink-0 font-mono text-xs tabular-nums text-slate-400">
            {formatTime(duration)}
          </span>
        </div>

        {/* Main Controls Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Now Playing Info */}
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div
              className={`h-10 w-1.5 shrink-0 rounded-full ${
                activeTheme ? activeTheme.accentBar : 'bg-slate-700'
              }`}
            />
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-slate-100 sm:text-base">
                {hasTrack ? playback.trackTitle : 'Ticho — vyber skladbu'}
              </div>
              <div className="truncate text-xs text-slate-400">
                {hasTrack
                  ? playback.isFadingOut
                    ? `${playback.sectionName} · Ztišuji…`
                    : playback.sectionName
                  : 'Připraveno k přehrávání'}
              </div>
            </div>
          </div>

          {/* Transport + Divider + Settings */}
          <div ref={controlsRef} className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            {/* Transport Group: Restart, Play/Pause, Loop */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onRestart}
                disabled={!hasTrack}
                className="flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-700/80 bg-slate-900 text-slate-300 transition hover:bg-slate-800 hover:text-white active:scale-95 disabled:opacity-35"
                title="Vrátit skladbu na začátek"
                aria-label="Vrátit skladbu na začátek"
              >
                <RotateCcw className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={onTogglePlayPause}
                disabled={!hasTrack}
                className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500 text-slate-950 shadow-lg transition hover:bg-amber-400 active:scale-95 disabled:bg-slate-800 disabled:text-slate-600"
                title={
                  playback.isPlaying && !playback.isFadingOut
                    ? playback.crossfadeEnabled
                      ? `Pozastavit s přechodem (${playback.crossfadeSec} s)`
                      : 'Pozastavit'
                    : playback.crossfadeEnabled
                      ? `Přehrát s náběhem (${playback.crossfadeSec} s)`
                      : 'Přehrát'
                }
                aria-label={playback.isPlaying && !playback.isFadingOut ? 'Pozastavit' : 'Přehrát'}
              >
                {playback.isPlaying && !playback.isFadingOut ? (
                  <Pause className="h-6 w-6 fill-current" />
                ) : (
                  <Play className="ml-0.5 h-6 w-6 fill-current" />
                )}
              </button>

              <button
                type="button"
                onClick={onToggleLoop}
                disabled={!hasTrack}
                className={`flex h-12 items-center gap-1.5 rounded-2xl border px-3.5 text-sm font-semibold transition active:scale-95 disabled:opacity-35 ${
                  playback.loop
                    ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                    : 'border-slate-700/80 bg-slate-900 text-slate-400 hover:text-slate-200'
                }`}
                title="Automatická smyčka (Loop)"
                aria-label="Smyčka"
              >
                <Repeat className="h-4 w-4" />
                <span className="hidden md:inline">Smyčka</span>
              </button>
            </div>

            {/* Visual Divider */}
            <div className="mx-0.5 h-8 w-px bg-slate-700/80" aria-hidden="true" />

            {/* Settings Group: Přechod split-button + Volume popup */}
            <div className="flex items-center gap-2">
              {/* Přechod Toggle + Upward Duration Popover */}
              <div className="relative flex h-12 items-stretch">
                <button
                  type="button"
                  onClick={onToggleCrossfade}
                  className={`flex items-center gap-1.5 rounded-l-2xl border px-3.5 text-sm font-semibold transition active:scale-[0.98] ${
                    playback.crossfadeEnabled
                      ? 'border-amber-500/50 bg-amber-500/15 text-amber-300 hover:bg-amber-500/20'
                      : 'border-slate-700/80 bg-slate-900 text-slate-400 hover:text-slate-200'
                  }`}
                  title={
                    playback.crossfadeEnabled
                      ? 'Plynulý přechod a náběh je zapnutý (klepnutím vypneš)'
                      : 'Plynulý přechod je vypnutý (klepnutím zapneš)'
                  }
                >
                  <Wind className="h-4 w-4" />
                  <span>Přechod</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setOpenPopover((prev) => (prev === 'duration' ? 'none' : 'duration'))
                  }
                  className={`flex items-center gap-1 rounded-r-2xl border border-l-0 px-2.5 text-xs font-bold tabular-nums transition ${
                    playback.crossfadeEnabled
                      ? 'border-amber-500/50 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
                      : 'border-slate-700/80 bg-slate-900/80 text-slate-500 hover:text-slate-300'
                  }`}
                  title="Délka přechodu"
                  aria-label="Zvolit délku přechodu"
                  aria-expanded={openPopover === 'duration'}
                >
                  <span>{playback.crossfadeSec} s</span>
                  <ChevronUp
                    className={`h-3.5 w-3.5 transition-transform ${
                      openPopover === 'duration' ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {openPopover === 'duration' && (
                  <div className="absolute bottom-full right-0 mb-2.5 flex w-28 flex-col gap-1 rounded-2xl border border-slate-700/90 bg-[#131926] p-1.5 shadow-2xl">
                    <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Délka
                    </div>
                    {CROSSFADE_OPTIONS.map((opt) => {
                      const selected = playback.crossfadeSec === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            onCrossfadeChange(opt.value);
                            setOpenPopover('none');
                          }}
                          className={`rounded-xl px-3 py-2 text-left text-sm font-semibold transition ${
                            selected
                              ? 'bg-amber-500 text-slate-950'
                              : 'text-slate-200 hover:bg-slate-800'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Compact Volume Button + Vertical Slider Popup */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() =>
                    setOpenPopover((prev) => (prev === 'volume' ? 'none' : 'volume'))
                  }
                  className={`flex h-12 items-center gap-1.5 rounded-2xl border px-3 text-sm font-semibold tabular-nums transition active:scale-95 ${
                    openPopover === 'volume'
                      ? 'border-amber-500/60 bg-slate-800 text-slate-100'
                      : 'border-slate-700/80 bg-slate-900 text-slate-200 hover:bg-slate-800'
                  }`}
                  title="Hlasitost"
                  aria-label={`Hlasitost ${volumePercent} %`}
                  aria-expanded={openPopover === 'volume'}
                >
                  {playback.volume === 0 ? (
                    <VolumeX className="h-5 w-5 text-red-400" />
                  ) : (
                    <Volume2 className="h-5 w-5 text-amber-400" />
                  )}
                  <span className="w-9 text-right font-mono text-xs">{volumePercent}%</span>
                </button>

                {openPopover === 'volume' && (
                  <div className="absolute bottom-full right-0 mb-2.5 flex w-16 flex-col items-center gap-2.5 rounded-2xl border border-slate-700/90 bg-[#131926] px-2.5 py-3 shadow-2xl">
                    <span className="font-mono text-xs font-bold tabular-nums text-amber-300">
                      {volumePercent}%
                    </span>

                    {/* Touch-friendly vertical slider */}
                    <div
                      ref={volumeTrackRef}
                      onPointerDown={handleVolumePointerDown}
                      onPointerMove={handleVolumePointerMove}
                      role="slider"
                      aria-label="Hlasitost"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={volumePercent}
                      tabIndex={0}
                      className="relative flex h-36 w-9 touch-none cursor-pointer items-center justify-center"
                    >
                      {/* Background rail */}
                      <div className="relative h-full w-2.5 overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="absolute inset-x-0 bottom-0 rounded-full bg-amber-400"
                          style={{ height: `${volumePercent}%` }}
                        />
                      </div>
                      {/* Thumb */}
                      <div
                        className="pointer-events-none absolute left-1/2 h-5 w-5 -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-[#0b0e14] bg-amber-400 shadow-md"
                        style={{ bottom: `${volumePercent}%` }}
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        onVolumeChange(
                          playback.volume > 0 ? 0 : lastNonZeroVolumeRef.current || 0.85,
                        )
                      }
                      className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-800/90 text-slate-300 transition hover:bg-slate-700 hover:text-white"
                      title={playback.volume === 0 ? 'Zapnout zvuk' : 'Ztlumit'}
                      aria-label={playback.volume === 0 ? 'Zapnout zvuk' : 'Ztlumit'}
                    >
                      {playback.volume === 0 ? (
                        <VolumeX className="h-4 w-4 text-red-400" />
                      ) : (
                        <Volume2 className="h-4 w-4 text-amber-400" />
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
