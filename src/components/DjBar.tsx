import {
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
  onFadeOut: () => void;
  onToggleLoop: () => void;
  onVolumeChange: (volume: number) => void;
  onCrossfadeChange: (sec: CrossfadeDuration) => void;
  onSeek: (seconds: number) => void;
}

const CROSSFADE_OPTIONS: { value: CrossfadeDuration; label: string }[] = [
  { value: 0, label: 'Vyp' },
  { value: 2, label: '2 s' },
  { value: 4, label: '4 s' },
  { value: 6, label: '6 s' },
];

export function DjBar({
  playback,
  onTogglePlayPause,
  onRestart,
  onFadeOut,
  onToggleLoop,
  onVolumeChange,
  onCrossfadeChange,
  onSeek,
}: DjBarProps) {
  const hasTrack = playback.trackId !== null;
  const activeTheme = playback.sectionColor ? SECTION_THEMES[playback.sectionColor] : null;
  const duration = playback.duration > 0 ? playback.duration : 0;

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

          {/* Primary Transport: Restart + Play/Pause + Fade Pause + Loop */}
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
              aria-label={playback.isPlaying ? 'Pozastavit' : 'Přehrát'}
            >
              {playback.isPlaying && !playback.isFadingOut ? (
                <Pause className="h-6 w-6 fill-current" />
              ) : (
                <Play className="ml-0.5 h-6 w-6 fill-current" />
              )}
            </button>

            <button
              type="button"
              onClick={onFadeOut}
              disabled={!hasTrack || (!playback.isPlaying && !playback.isFadingOut)}
              className="flex h-12 items-center gap-2 rounded-2xl border border-red-500/40 bg-red-950/60 px-4 text-sm font-bold text-red-200 transition hover:bg-red-900/70 active:scale-95 disabled:border-slate-800 disabled:bg-slate-900 disabled:text-slate-600"
              title="Plynule ztišit a pozastavit hudbu (Fade out)"
            >
              <Wind className="h-4 w-4" />
              <span>{playback.isFadingOut ? 'Ztišuji…' : 'Ztišit'}</span>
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

          {/* Secondary Controls: Crossfade & Volume */}
          <div className="flex w-full flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-2.5 lg:w-auto lg:border-t-0 lg:pt-0">
            {/* Crossfade segmented selector */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-400">Přechod:</span>
              <div className="flex rounded-xl border border-slate-800 bg-[#0b0e14] p-0.5">
                {CROSSFADE_OPTIONS.map((opt) => {
                  const selected = playback.crossfadeSec === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onCrossfadeChange(opt.value)}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                        selected
                          ? 'bg-slate-700 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Volume slider */}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onVolumeChange(playback.volume > 0 ? 0 : 0.85)}
                className="rounded-lg p-1.5 text-slate-300 transition hover:bg-slate-800"
                aria-label={playback.volume === 0 ? 'Zapnout zvuk' : 'Ztlumit'}
              >
                {playback.volume === 0 ? (
                  <VolumeX className="h-5 w-5 text-red-400" />
                ) : (
                  <Volume2 className="h-5 w-5 text-amber-400" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={playback.volume}
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                className="dj-slider w-28 sm:w-32"
                aria-label="Hlasitost"
              />
              <span className="w-9 font-mono text-xs tabular-nums text-slate-400">
                {Math.round(playback.volume * 100)}%
              </span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
