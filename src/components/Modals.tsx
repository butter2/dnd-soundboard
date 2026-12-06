import { useEffect, useState } from 'react';
import { AlertTriangle, Check, X } from 'lucide-react';
import type { SectionColor } from '../types';
import { SECTION_COLORS, SECTION_THEMES } from '../utils/colors';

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-slate-700/80 bg-[#131926] p-5 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-100">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-slate-200"
            aria-label="Zavřít"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <label className="mb-1.5 block text-sm font-medium text-slate-300">{label}</label>
        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={placeholder}
          autoFocus
          className="w-full rounded-xl border border-slate-700 bg-[#0b0e14] px-3.5 py-2.5 text-base text-slate-100 outline-none transition focus:border-amber-500"
        />

        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-slate-800"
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
  initialName: string;
  initialColor: SectionColor;
  confirmLabel?: string;
  onConfirm: (name: string, color: SectionColor) => void;
  onClose: () => void;
}

export function SectionModal({
  open,
  title,
  initialName,
  initialColor,
  confirmLabel = 'Uložit',
  onConfirm,
  onClose,
}: SectionModalProps) {
  const [name, setName] = useState(initialName);
  const [color, setColor] = useState<SectionColor>(initialColor);

  useEffect(() => {
    if (open) {
      setName(initialName);
      setColor(initialColor);
    }
  }, [open, initialName, initialColor]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onConfirm(trimmed, color);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-slate-700/80 bg-[#131926] p-5 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-100">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-slate-200"
            aria-label="Zavřít"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <label className="mb-1.5 block text-sm font-medium text-slate-300">Název sekce</label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="např. Kouzelný hvozd, Boj, Hospoda…"
          autoFocus
          className="w-full rounded-xl border border-slate-700 bg-[#0b0e14] px-3.5 py-2.5 text-base text-slate-100 outline-none transition focus:border-amber-500"
        />

        <div className="mt-4">
          <span className="mb-2.5 block text-sm font-medium text-slate-300">Barva sekce</span>
          <div className="flex flex-wrap items-center gap-3">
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
                      ? 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#131926]'
                      : 'opacity-75 hover:opacity-100'
                  }`}
                >
                  {selected && <Check className="h-5 w-5 stroke-[3] text-slate-950" />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-slate-800"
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
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-slate-700/80 bg-[#131926] p-5 shadow-2xl"
      >
        <h2 className="text-lg font-semibold text-slate-100">{title}</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-300">{message}</p>
        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-slate-800"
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
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-amber-500/40 bg-[#131926] p-5 shadow-2xl"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-slate-100">
              {files.length === 1 ? 'Soubor MP4 obsahuje video' : 'Soubory MP4 obsahují video'}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
              Zvuk se normálně přidal a bude fungovat, ale kvůli úspoře místa v tabletu a menší
              velikosti <span className="font-mono text-slate-200">.dmdj</span> balíčku doporučujeme
              video kanál odebrat (např. převést do MP3 nebo M4A).
            </p>
          </div>
        </div>

        <ul className="mt-4 max-h-36 space-y-1.5 overflow-y-auto rounded-xl border border-slate-800 bg-[#0b0e14] p-3 text-xs text-slate-300">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`} className="flex items-center justify-between gap-2">
              <span className="truncate font-medium text-slate-200">{f.name}</span>
              <span className="shrink-0 font-mono text-amber-300/90">{f.sizeLabel}</span>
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
