import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Layers,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import type { CrossfadeDuration, PlaybackState } from '../types';
import { SECTION_THEMES } from '../utils/colors';
import { formatTime } from '../utils/format';

interface DjBarProps {
  playback: PlaybackState;
  canSkip: boolean;
  onTogglePlayPause: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleLoop: () => void;
  onToggleShuffle: () => void;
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

type OpenPopover = 'none' | 'volume' | 'settings';

export function DjBar({
  playback,
  canSkip,
  onTogglePlayPause,
  onPrev,
  onNext,
  onToggleLoop,
  onToggleShuffle,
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
  const modeTagLabel = playback.scope === 'track' ? 'Skladba' : 'Skupina';

  return (
    <footer className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_28px_rgba(15,23,42,0.08)] backdrop-blur-xl dark:border-slate-800 dark:bg-[#0d121c]/95 dark:shadow-[0_-8px_32px_rgba(0,0,0,0.6)]">
      <div className="mx-auto max-w-7xl px-3.5 py-2.5 sm:px-5 sm:py-3">
        {/* Progress / Seek Row */}
        <div className="mb-2.5 flex items-center gap-3">
          <span className="w-10 shrink-0 text-right font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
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
          <span className="w-10 shrink-0 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
            {formatTime(duration)}
          </span>
        </div>

        {/* Main 3-Zone Controls Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Zone 1: Now Playing Info */}
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div
              className={`h-10 w-1.5 shrink-0 rounded-full ${
                activeTheme ? activeTheme.accentBar : 'bg-slate-300 dark:bg-slate-700'
              }`}
            />
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-slate-900 dark:text-slate-100 sm:text-base">
                {hasTrack ? playback.trackTitle : 'Ticho — vyber skladbu'}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <span className="truncate">
                  {hasTrack ? playback.sectionName : 'Připraveno k přehrávání'}
                </span>
                {hasTrack && (
                  <>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-slate-800/90 dark:text-slate-300">
                      {playback.scope === 'track' ? (
                        playback.loop ? (
                          <Repeat1 className="h-3 w-3 text-amber-600 dark:text-amber-400" />
                        ) : (
                          <ArrowRight className="h-3 w-3 text-slate-500 dark:text-slate-400" />
                        )
                      ) : (
                        <>
                          {playback.loop ? (
                            <Repeat className="h-3 w-3 text-amber-600 dark:text-amber-400" />
                          ) : (
                            <ArrowRight className="h-3 w-3 text-slate-500 dark:text-slate-400" />
                          )}
                          {playback.shuffle && (
                            <Shuffle className="h-3 w-3 text-amber-600 dark:text-amber-400" />
                          )}
                        </>
                      )}
                      <span>{modeTagLabel}</span>
                    </span>
                    {playback.scope === 'scene' && (
                      <span className="hidden shrink-0 items-center gap-1 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 sm:inline-flex">
                        <Layers className="h-3 w-3" />
                        <span>Scéna</span>
                      </span>
                    )}
                    {playback.isFadingOut && (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                        <Wind className="h-3 w-3" />
                        <span>Ztišuji…</span>
                      </span>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Zone 2 & 3: Transport + Divider + Volume & Settings Gear */}
          <div ref={controlsRef} className="flex items-center gap-2 sm:gap-2.5">
            {/* Transport Group: Smart Prev, Play/Pause, Next */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onPrev}
                disabled={!hasTrack}
                className="flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-300 bg-slate-50 text-slate-700 transition hover:bg-slate-100 hover:text-slate-950 active:scale-95 disabled:opacity-35 dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                title="Na začátek skladby (nebo předchozí při < 3 s)"
                aria-label="Předchozí / na začátek"
              >
                <SkipBack className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={onTogglePlayPause}
                disabled={!hasTrack}
                className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500 text-slate-950 shadow-lg transition hover:bg-amber-400 active:scale-95 disabled:bg-slate-200 disabled:text-slate-400 dark:disabled:bg-slate-800 dark:disabled:text-slate-600"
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
                onClick={onNext}
                disabled={!hasTrack || !canSkip}
                className="flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-300 bg-slate-50 text-slate-700 transition hover:bg-slate-100 hover:text-slate-950 active:scale-95 disabled:opacity-35 dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                title="Další skladba v sekci"
                aria-label="Další skladba"
              >
                <SkipForward className="h-5 w-5" />
              </button>
            </div>

            {/* Visual Divider */}
            <div className="mx-0.5 h-8 w-px bg-slate-200 dark:bg-slate-700/80" aria-hidden="true" />

            {/* Right Group: Volume Popup + Settings Gear Popup */}
            <div className="flex items-center gap-2">
              {/* Volume Button + Vertical Slider Popup */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() =>
                    setOpenPopover((prev) => (prev === 'volume' ? 'none' : 'volume'))
                  }
                  className={`flex h-12 items-center gap-1.5 rounded-2xl border px-3 text-sm font-semibold tabular-nums transition active:scale-95 ${
                    openPopover === 'volume'
                      ? 'border-amber-500 bg-amber-50 text-slate-900 dark:border-amber-500/60 dark:bg-slate-800 dark:text-slate-100'
                      : 'border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                  title="Hlasitost"
                  aria-label={`Hlasitost ${volumePercent} %`}
                  aria-expanded={openPopover === 'volume'}
                >
                  {playback.volume === 0 ? (
                    <VolumeX className="h-5 w-5 text-red-500 dark:text-red-400" />
                  ) : (
                    <Volume2 className="h-5 w-5 text-amber-500 dark:text-amber-400" />
                  )}
                  <span className="w-9 text-right font-mono text-xs">{volumePercent}%</span>
                </button>

                {openPopover === 'volume' && (
                  <div className="absolute bottom-full right-0 mb-2.5 flex w-16 flex-col items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-2.5 py-3 shadow-2xl dark:border-slate-700/90 dark:bg-[#131926]">
                    <span className="font-mono text-xs font-bold tabular-nums text-amber-600 dark:text-amber-300">
                      {volumePercent}%
                    </span>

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
                      <div className="relative h-full w-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                        <div
                          className="absolute inset-x-0 bottom-0 rounded-full bg-amber-500 dark:bg-amber-400"
                          style={{ height: `${volumePercent}%` }}
                        />
                      </div>
                      <div
                        className="pointer-events-none absolute left-1/2 h-5 w-5 -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-white bg-amber-500 shadow-md dark:border-[#0b0e14] dark:bg-amber-400"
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
                      className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600 transition hover:bg-slate-200 hover:text-slate-900 dark:bg-slate-800/90 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
                      title={playback.volume === 0 ? 'Zapnout zvuk' : 'Ztlumit'}
                      aria-label={playback.volume === 0 ? 'Zapnout zvuk' : 'Ztlumit'}
                    >
                      {playback.volume === 0 ? (
                        <VolumeX className="h-4 w-4 text-red-500 dark:text-red-400" />
                      ) : (
                        <Volume2 className="h-4 w-4 text-amber-500 dark:text-amber-400" />
                      )}
                    </button>
                  </div>
                )}
              </div>

              {/* Settings Gear Button + Popover (Přechod + Quick Play Mode) */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() =>
                    setOpenPopover((prev) => (prev === 'settings' ? 'none' : 'settings'))
                  }
                  className={`relative flex h-12 w-12 items-center justify-center rounded-2xl border transition active:scale-95 ${
                    openPopover === 'settings'
                      ? 'border-amber-500 bg-amber-50 text-amber-700 dark:border-amber-500/60 dark:bg-slate-800 dark:text-amber-300'
                      : 'border-slate-300 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                  }`}
                  title="Nastavení přehrávání (Přechod, režim)"
                  aria-label="Nastavení přehrávání"
                  aria-expanded={openPopover === 'settings'}
                >
                  <SlidersHorizontal className="h-5 w-5" />
                  {playback.crossfadeEnabled && (
                    <span
                      className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-amber-500 dark:bg-amber-400"
                      aria-hidden="true"
                    />
                  )}
                </button>

                {openPopover === 'settings' && (
                  <div className="absolute bottom-full right-0 mb-2.5 w-64 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xl dark:border-slate-700/90 dark:bg-[#131926]">
                    {/* Crossfade Toggle + Duration */}
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                          <Wind className="h-4 w-4 text-amber-500 dark:text-amber-400" />
                          <span>Přechod</span>
                        </div>
                        <button
                          type="button"
                          onClick={onToggleCrossfade}
                          className={`rounded-xl px-3 py-1 text-xs font-bold transition ${
                            playback.crossfadeEnabled
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-slate-200 text-slate-600 hover:text-slate-900 dark:bg-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                          }`}
                        >
                          {playback.crossfadeEnabled ? 'Zapnuto' : 'Vypnuto'}
                        </button>
                      </div>

                      <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                        {CROSSFADE_OPTIONS.map((opt) => {
                          const selected = playback.crossfadeSec === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => onCrossfadeChange(opt.value)}
                              className={`rounded-xl py-2 text-xs font-semibold transition ${
                                selected
                                  ? playback.crossfadeEnabled
                                    ? 'bg-amber-100 text-amber-900 ring-1 ring-amber-500/60 dark:bg-amber-500/20 dark:text-amber-300 dark:ring-amber-400/60'
                                    : 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-200'
                                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Active Playback Loop & Shuffle Controls */}
                    <div className="mt-3.5 border-t border-slate-200 pt-3 dark:border-slate-800">
                      <div className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {playback.scope === 'track' ? 'Přehrávání skladby' : 'Přehrávání skupiny'}
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                            {playback.scope === 'track' ? (
                              <Repeat1 className="h-4 w-4 text-amber-500 dark:text-amber-400" />
                            ) : (
                              <Repeat className="h-4 w-4 text-amber-500 dark:text-amber-400" />
                            )}
                            <span>
                              {playback.scope === 'track' ? 'Smyčka skladby' : 'Smyčka skupiny'}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={onToggleLoop}
                            className={`rounded-xl px-3 py-1 text-xs font-bold transition ${
                              playback.loop
                                ? 'bg-amber-500 text-slate-950'
                                : 'bg-slate-200 text-slate-600 hover:text-slate-900 dark:bg-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                            }`}
                          >
                            {playback.loop ? 'Zapnuto' : 'Vypnuto'}
                          </button>
                        </div>

                        {playback.scope !== 'track' && (
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                              <Shuffle className="h-4 w-4 text-amber-500 dark:text-amber-400" />
                              <span>Náhodné pořadí</span>
                            </div>
                            <button
                              type="button"
                              onClick={onToggleShuffle}
                              className={`rounded-xl px-3 py-1 text-xs font-bold transition ${
                                playback.shuffle
                                  ? 'bg-amber-500 text-slate-950'
                                  : 'bg-slate-200 text-slate-600 hover:text-slate-900 dark:bg-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                              }`}
                            >
                              {playback.shuffle ? 'Zapnuto' : 'Vypnuto'}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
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
