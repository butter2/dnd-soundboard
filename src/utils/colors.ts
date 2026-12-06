import type { SectionColor } from '../types';

export interface SectionTheme {
  id: SectionColor;
  label: string;
  swatch: string;
  headerBg: string;
  headerBorder: string;
  accentBar: string;
  badgeBg: string;
  badgeText: string;
  tileActiveBorder: string;
  tileActiveBg: string;
  tileActiveGlow: string;
  progressFill: string;
}

export const SECTION_COLORS: SectionColor[] = [
  'crimson',
  'amber',
  'emerald',
  'cyan',
  'indigo',
  'violet',
  'rose',
  'slate',
];

export const SECTION_THEMES: Record<SectionColor, SectionTheme> = {
  crimson: {
    id: 'crimson',
    label: 'Červená',
    swatch: 'bg-red-500',
    headerBg: 'bg-red-50 dark:bg-red-950/35',
    headerBorder: 'border-red-200 dark:border-red-500/30',
    accentBar: 'bg-red-500',
    badgeBg: 'bg-red-100 dark:bg-red-500/15',
    badgeText: 'text-red-700 dark:text-red-300',
    tileActiveBorder: 'border-red-500 dark:border-red-400',
    tileActiveBg: 'bg-red-50/90 dark:bg-red-950/50',
    tileActiveGlow: 'shadow-[0_0_20px_rgba(239,68,68,0.18)] dark:shadow-[0_0_24px_rgba(239,68,68,0.28)]',
    progressFill: 'bg-red-500 dark:bg-red-400',
  },
  amber: {
    id: 'amber',
    label: 'Oranžová / Zlatá',
    swatch: 'bg-amber-500',
    headerBg: 'bg-amber-50 dark:bg-amber-950/35',
    headerBorder: 'border-amber-200 dark:border-amber-500/30',
    accentBar: 'bg-amber-500',
    badgeBg: 'bg-amber-100 dark:bg-amber-500/15',
    badgeText: 'text-amber-800 dark:text-amber-300',
    tileActiveBorder: 'border-amber-500 dark:border-amber-400',
    tileActiveBg: 'bg-amber-50/90 dark:bg-amber-950/50',
    tileActiveGlow: 'shadow-[0_0_20px_rgba(245,158,11,0.18)] dark:shadow-[0_0_24px_rgba(245,158,11,0.28)]',
    progressFill: 'bg-amber-500 dark:bg-amber-400',
  },
  emerald: {
    id: 'emerald',
    label: 'Zelená',
    swatch: 'bg-emerald-500',
    headerBg: 'bg-emerald-50 dark:bg-emerald-950/35',
    headerBorder: 'border-emerald-200 dark:border-emerald-500/30',
    accentBar: 'bg-emerald-500',
    badgeBg: 'bg-emerald-100 dark:bg-emerald-500/15',
    badgeText: 'text-emerald-700 dark:text-emerald-300',
    tileActiveBorder: 'border-emerald-500 dark:border-emerald-400',
    tileActiveBg: 'bg-emerald-50/90 dark:bg-emerald-950/50',
    tileActiveGlow: 'shadow-[0_0_20px_rgba(16,185,129,0.18)] dark:shadow-[0_0_24px_rgba(16,185,129,0.28)]',
    progressFill: 'bg-emerald-500 dark:bg-emerald-400',
  },
  cyan: {
    id: 'cyan',
    label: 'Tyrkysová',
    swatch: 'bg-cyan-500',
    headerBg: 'bg-cyan-50 dark:bg-cyan-950/35',
    headerBorder: 'border-cyan-200 dark:border-cyan-500/30',
    accentBar: 'bg-cyan-500',
    badgeBg: 'bg-cyan-100 dark:bg-cyan-500/15',
    badgeText: 'text-cyan-700 dark:text-cyan-300',
    tileActiveBorder: 'border-cyan-500 dark:border-cyan-400',
    tileActiveBg: 'bg-cyan-50/90 dark:bg-cyan-950/50',
    tileActiveGlow: 'shadow-[0_0_20px_rgba(6,182,212,0.18)] dark:shadow-[0_0_24px_rgba(6,182,212,0.28)]',
    progressFill: 'bg-cyan-500 dark:bg-cyan-400',
  },
  indigo: {
    id: 'indigo',
    label: 'Modrá',
    swatch: 'bg-indigo-500',
    headerBg: 'bg-indigo-50 dark:bg-indigo-950/35',
    headerBorder: 'border-indigo-200 dark:border-indigo-500/30',
    accentBar: 'bg-indigo-500',
    badgeBg: 'bg-indigo-100 dark:bg-indigo-500/15',
    badgeText: 'text-indigo-700 dark:text-indigo-300',
    tileActiveBorder: 'border-indigo-500 dark:border-indigo-400',
    tileActiveBg: 'bg-indigo-50/90 dark:bg-indigo-950/50',
    tileActiveGlow: 'shadow-[0_0_20px_rgba(99,102,241,0.18)] dark:shadow-[0_0_24px_rgba(99,102,241,0.28)]',
    progressFill: 'bg-indigo-500 dark:bg-indigo-400',
  },
  violet: {
    id: 'violet',
    label: 'Fialová',
    swatch: 'bg-violet-500',
    headerBg: 'bg-violet-50 dark:bg-violet-950/35',
    headerBorder: 'border-violet-200 dark:border-violet-500/30',
    accentBar: 'bg-violet-500',
    badgeBg: 'bg-violet-100 dark:bg-violet-500/15',
    badgeText: 'text-violet-700 dark:text-violet-300',
    tileActiveBorder: 'border-violet-500 dark:border-violet-400',
    tileActiveBg: 'bg-violet-50/90 dark:bg-violet-950/50',
    tileActiveGlow: 'shadow-[0_0_20px_rgba(139,92,246,0.18)] dark:shadow-[0_0_24px_rgba(139,92,246,0.28)]',
    progressFill: 'bg-violet-500 dark:bg-violet-400',
  },
  rose: {
    id: 'rose',
    label: 'Růžová',
    swatch: 'bg-rose-500',
    headerBg: 'bg-rose-50 dark:bg-rose-950/35',
    headerBorder: 'border-rose-200 dark:border-rose-500/30',
    accentBar: 'bg-rose-500',
    badgeBg: 'bg-rose-100 dark:bg-rose-500/15',
    badgeText: 'text-rose-700 dark:text-rose-300',
    tileActiveBorder: 'border-rose-500 dark:border-rose-400',
    tileActiveBg: 'bg-rose-50/90 dark:bg-rose-950/50',
    tileActiveGlow: 'shadow-[0_0_20px_rgba(244,63,94,0.18)] dark:shadow-[0_0_24px_rgba(244,63,94,0.28)]',
    progressFill: 'bg-rose-500 dark:bg-rose-400',
  },
  slate: {
    id: 'slate',
    label: 'Šedá',
    swatch: 'bg-slate-400',
    headerBg: 'bg-slate-100 dark:bg-slate-800/50',
    headerBorder: 'border-slate-300 dark:border-slate-600/40',
    accentBar: 'bg-slate-500 dark:bg-slate-400',
    badgeBg: 'bg-slate-200 dark:bg-slate-500/20',
    badgeText: 'text-slate-700 dark:text-slate-300',
    tileActiveBorder: 'border-slate-500 dark:border-slate-300',
    tileActiveBg: 'bg-slate-100 dark:bg-slate-800/80',
    tileActiveGlow: 'shadow-[0_0_20px_rgba(100,116,139,0.16)] dark:shadow-[0_0_24px_rgba(148,163,184,0.25)]',
    progressFill: 'bg-slate-600 dark:bg-slate-300',
  },
};

export function isValidSectionColor(value: string): value is SectionColor {
  return SECTION_COLORS.includes(value as SectionColor);
}
