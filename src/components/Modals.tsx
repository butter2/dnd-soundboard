import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  HardDrive,
  Monitor,
  Moon,
  Repeat,
  Shuffle,
  Sun,
  X,
} from 'lucide-react';
import type { SectionColor, ThemeMode } from '../types';
import { SECTION_COLORS, SECTION_THEMES } from '../utils/colors';
import { formatBytes } from '../utils/format';

const THEME_OPTIONS: { value: ThemeMode; label: string; Icon: typeof Moon }[] = [
  { value: 'dark', label: 'Tmavý', Icon: Moon },
  { value: 'light', label: 'Světlý', Icon: Sun },
  { value: 'system', label: 'Systém', Icon: Monitor },
];

function useBackdropClose(onClose: () => void) {
  const startedOnBackdropRef = useRef(false);
  return {
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      startedOnBackdropRef.current = e.target === e.currentTarget;
    },
    onClick: (e: React.MouseEvent<HTMLDivElement>) => {
      if (startedOnBackdropRef.current && e.target === e.currentTarget) {
        onClose();
      }
      startedOnBackdropRef.current = false;
    },
  };
}

interface TextPromptModalProps {
  open: boolean;
  title: string;
  label: string;
  initialValue: string;
  placeholder?: string;
  confirmLabel?: string;
  onConfirm: (value: string) => void;
  onClose: () => void;
}

export function TextPromptModal({
  open,
  title,
  label,
  initialValue,
  placeholder,
  confirmLabel = 'Uložit',
  onConfirm,
  onClose,
}: TextPromptModalProps) {
  const [value, setValue] = useState(initialValue);
  const backdropProps = useBackdropClose(onClose);

  useEffect(() => {
    if (open) setValue(initialValue);
  }, [open, initialValue]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) return;
    onConfirm(trimmed);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm dark:bg-black/70"
      {...backdropProps}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700/80 dark:bg-[#131926]"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Zavřít"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
          {label}
        </label>
        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={placeholder}
          autoFocus
          className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-base text-slate-900 outline-none transition focus:border-amber-500 dark:border-slate-700 dark:bg-[#0b0e14] dark:text-slate-100"
        />

        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Zrušit
          </button>
          <button
            type="submit"
            disabled={!value.trim()}
            className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 disabled:opacity-40"
          >
            {confirmLabel}
          </button>
        </div>
      </form>
    </div>
  );
}

interface SectionModalProps {
  open: boolean;
  title: string;
  nameLabel?: string;
  namePlaceholder?: string;
  initialName: string;
  initialColor?: SectionColor;
  inheritedColor?: SectionColor;
  allowInheritColor?: boolean;
  initialGroupLoop: boolean;
  initialGroupShuffle: boolean;
  confirmLabel?: string;
  onConfirm: (
    name: string,
    color: SectionColor | undefined,
    groupLoop: boolean,
    groupShuffle: boolean,
  ) => void;
  onClose: () => void;
}

export function SectionModal({
  open,
  title,
  nameLabel = 'Název sekce',
  namePlaceholder = 'např. Kouzelný hvozd, Boj, Hospoda…',
  initialName,
  initialColor,
  inheritedColor = 'emerald',
  allowInheritColor = false,
  initialGroupLoop,
  initialGroupShuffle,
  confirmLabel = 'Uložit',
  onConfirm,
  onClose,
}: SectionModalProps) {
  const [name, setName] = useState(initialName);
  const [color, setColor] = useState<SectionColor | undefined>(initialColor);
  const [groupLoop, setGroupLoop] = useState(initialGroupLoop);
  const [groupShuffle, setGroupShuffle] = useState(initialGroupShuffle);
  const backdropProps = useBackdropClose(onClose);

  useEffect(() => {
    if (open) {
      setName(initialName);
      setColor(initialColor);
      setGroupLoop(initialGroupLoop);
      setGroupShuffle(initialGroupShuffle);
    }
  }, [open, initialName, initialColor, initialGroupLoop, initialGroupShuffle]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onConfirm(trimmed, allowInheritColor ? color : (color ?? 'slate'), groupLoop, groupShuffle);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm dark:bg-black/70"
      {...backdropProps}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700/80 dark:bg-[#131926]"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Zavřít"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
          {nameLabel}
        </label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={namePlaceholder}
          autoFocus={!initialName}
          className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-base text-slate-900 outline-none transition focus:border-amber-500 dark:border-slate-700 dark:bg-[#0b0e14] dark:text-slate-100"
        />

        <div className="mt-4">
          <span className="mb-2.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Barva
          </span>
          <div className="flex flex-wrap items-center gap-3">
            {allowInheritColor && (
              <button
                type="button"
                onClick={() => setColor(undefined)}
                title="Zdědit barvu hlavní sekce"
                className={`flex h-10 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition active:scale-95 ${
                  color === undefined
                    ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-950'
                    : 'border-slate-300 bg-slate-100 text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <span
                  className={`h-3.5 w-3.5 rounded-full ${SECTION_THEMES[inheritedColor].swatch}`}
                />
                <span>Zdědit</span>
              </button>
            )}
            {SECTION_COLORS.map((c) => {
              const theme = SECTION_THEMES[c];
              const selected = color === c;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  aria-label={theme.label}
                  title={theme.label}
                  className={`flex h-10 w-10 items-center justify-center rounded-full transition active:scale-95 ${theme.swatch} ${
                    selected
                      ? 'scale-110 ring-2 ring-slate-900 ring-offset-2 ring-offset-white dark:ring-white dark:ring-offset-[#131926]'
                      : 'opacity-75 hover:opacity-100'
                  }`}
                >
                  {selected && <Check className="h-5 w-5 stroke-[3] text-slate-950" />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4">
          <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Přehrávání skupiny (tlačítko ▶)
          </span>
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-700/80 dark:bg-[#0b0e14]">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                  <Repeat className="h-3.5 w-3.5 text-amber-500" />
                  <span>Smyčka skupiny</span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Při vypnutí po dohrání skončí (ve scéně přejde dál).
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGroupLoop((v) => !v)}
                className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  groupLoop
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-200 text-slate-600 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                {groupLoop ? 'Zapnuto' : 'Vypnuto'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-700/80 dark:bg-[#0b0e14]">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                  <Shuffle className="h-3.5 w-3.5 text-amber-500" />
                  <span>Náhodné pořadí</span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Skladby ve skupině se vybírají náhodně.
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGroupShuffle((v) => !v)}
                className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  groupShuffle
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-200 text-slate-600 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                {groupShuffle ? 'Zapnuto' : 'Vypnuto'}
              </button>
            </div>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Zrušit
          </button>
          <button
            type="submit"
            disabled={!name.trim()}
            className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 disabled:opacity-40"
          >
            {confirmLabel}
          </button>
        </div>
      </form>
    </div>
  );
}

interface ConfirmModalProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = 'Smazat',
  onConfirm,
  onClose,
}: ConfirmModalProps) {
  const backdropProps = useBackdropClose(onClose);
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm dark:bg-black/70"
      {...backdropProps}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700/80 dark:bg-[#131926]"
      >
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{title}</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{message}</p>
        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Zrušit
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-red-500"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

interface VideoWarningModalProps {
  open: boolean;
  files: { name: string; sizeLabel: string }[];
  onClose: () => void;
}

export function VideoWarningModal({ open, files, onClose }: VideoWarningModalProps) {
  const backdropProps = useBackdropClose(onClose);
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm dark:bg-black/70"
      {...backdropProps}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-amber-300 bg-white p-5 shadow-2xl dark:border-amber-500/40 dark:bg-[#131926]"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {files.length === 1 ? 'Soubor MP4 obsahuje video' : 'Soubory MP4 obsahují video'}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Zvuk se normálně přidal a bude fungovat, ale kvůli úspoře místa v tabletu a menší
              velikosti <span className="font-mono text-slate-800 dark:text-slate-200">.dmdj</span>{' '}
              balíčku doporučujeme video kanál odebrat (např. převést do MP3 nebo M4A).
            </p>
          </div>
        </div>

        <ul className="mt-4 max-h-36 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 dark:border-slate-800 dark:bg-[#0b0e14] dark:text-slate-300">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`} className="flex items-center justify-between gap-2">
              <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                {f.name}
              </span>
              <span className="shrink-0 font-mono text-amber-700 dark:text-amber-300/90">
                {f.sizeLabel}
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400"
          >
            Rozumím
          </button>
        </div>
      </div>
    </div>
  );
}

interface SettingsModalProps {
  open: boolean;
  theme: ThemeMode;
  wakeLockSupported: boolean;
  wakeLockEnabled: boolean;
  profileCount: number;
  totalTracks: number;
  totalBytes: number;
  appVersion: string;
  onThemeChange: (theme: ThemeMode) => void;
  onToggleWakeLock: () => void;
  onClose: () => void;
}

export function SettingsModal({
  open,
  theme,
  wakeLockSupported,
  wakeLockEnabled,
  profileCount,
  totalTracks,
  totalBytes,
  appVersion,
  onThemeChange,
  onToggleWakeLock,
  onClose,
}: SettingsModalProps) {
  const backdropProps = useBackdropClose(onClose);
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm dark:bg-black/70"
      {...backdropProps}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700/80 dark:bg-[#131926]"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Nastavení</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Zavřít"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Theme Switcher */}
        <div>
          <span className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Vzhled
          </span>
          <div className="grid grid-cols-3 gap-2">
            {THEME_OPTIONS.map((opt) => {
              const selected = theme === opt.value;
              const Icon = opt.Icon;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onThemeChange(opt.value)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
                    selected
                      ? 'border-amber-500 bg-amber-50 text-amber-900 dark:border-amber-400 dark:bg-amber-500/15 dark:text-amber-300'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-slate-700/80 dark:bg-[#0b0e14] dark:text-slate-400 dark:hover:border-slate-600 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Wake Lock */}
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-[#0b0e14]">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <Sun className="h-4 w-4 text-amber-500" />
                <span>Nezhasínat displej</span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {wakeLockSupported
                  ? 'Udrží obrazovku tabletu zapnutou během hry.'
                  : 'Tento prohlížeč funkci Wake Lock nepodporuje.'}
              </p>
            </div>
            <button
              type="button"
              disabled={!wakeLockSupported}
              onClick={onToggleWakeLock}
              className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition disabled:opacity-35 ${
                wakeLockEnabled
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-200 text-slate-700 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              {wakeLockEnabled ? 'Zapnuto' : 'Vypnuto'}
            </button>
          </div>
        </div>

        {/* Storage Summary */}
        <div className="mt-3 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs dark:border-slate-800 dark:bg-[#0b0e14]">
          <div className="flex items-center gap-2 font-medium text-slate-600 dark:text-slate-300">
            <HardDrive className="h-4 w-4 text-slate-400" />
            <span>Lokální úložiště</span>
          </div>
          <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
            {profileCount} {profileCount === 1 ? 'profil' : profileCount >= 2 && profileCount <= 4 ? 'profily' : 'profilů'} ·{' '}
            {totalTracks} {totalTracks === 1 ? 'skladba' : totalTracks >= 2 && totalTracks <= 4 ? 'skladby' : 'skladeb'} ·{' '}
            {formatBytes(totalBytes)}
          </span>
        </div>

        {/* About App */}
        <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-4 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <img src="./icon.svg" alt="" className="h-10 w-10 rounded-xl shadow-sm" />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  DM Soundboard
                </span>
                <span className="rounded-md bg-amber-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                  v{appVersion}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Offline hudební soundboard pro Dungeon Mastery
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
