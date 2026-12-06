import { useRef } from 'react';
import {
  Download,
  Lock,
  Pencil,
  Plus,
  Settings,
  Trash2,
  Upload,
  Wrench,
} from 'lucide-react';
import type { Profile } from '../types';

interface TopBarProps {
  profiles: Profile[];
  activeProfileId: string | null;
  editMode: boolean;
  busyLabel: string | null;
  onSelectProfile: (id: string) => void;
  onCreateProfile: () => void;
  onRenameActiveProfile: () => void;
  onDeleteActiveProfile: () => void;
  onToggleEditMode: () => void;
  onOpenSettings: () => void;
  onExportProfile: () => void;
  onImportPackage: (file: File) => void;
}

export function TopBar({
  profiles,
  activeProfileId,
  editMode,
  busyLabel,
  onSelectProfile,
  onCreateProfile,
  onRenameActiveProfile,
  onDeleteActiveProfile,
  onToggleEditMode,
  onOpenSettings,
  onExportProfile,
  onImportPackage,
}: TopBarProps) {
  const importInputRef = useRef<HTMLInputElement>(null);

  const handleImportChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportPackage(file);
      e.target.value = '';
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/90 backdrop-blur-xl dark:border-slate-800/90 dark:bg-[#0d111a]/95">
      <input
        ref={importInputRef}
        type="file"
        accept=".dmdj,application/octet-stream"
        onChange={handleImportChange}
        className="hidden"
      />

      <div className="mx-auto flex max-w-7xl flex-col gap-2.5 px-3.5 py-2.5 sm:px-5">
        {/* Top Row: Brand + Global Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <img src="./icon.svg" alt="" className="h-8 w-8 rounded-lg shadow-sm" />
            <div>
              <h1 className="text-base font-bold leading-tight tracking-tight text-slate-900 dark:text-slate-100">
                DM Soundboard
              </h1>
              {busyLabel && (
                <p className="text-xs font-medium text-amber-600 dark:text-amber-400">
                  {busyLabel}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {/* Import & Export .dmdj (only in Edit Mode) */}
            {editMode && (
              <>
                <button
                  type="button"
                  onClick={() => importInputRef.current?.click()}
                  disabled={busyLabel !== null}
                  className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition hover:border-slate-400 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700/80 dark:bg-slate-900/90 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-800 sm:text-sm"
                  title="Importovat balíček .dmdj"
                >
                  <Upload className="h-4 w-4 text-sky-500 dark:text-sky-400" />
                  <span className="hidden sm:inline">Import</span>
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    .dmdj
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onExportProfile}
                  disabled={busyLabel !== null || !activeProfileId}
                  className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition hover:border-slate-400 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700/80 dark:bg-slate-900/90 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-800 sm:text-sm"
                  title="Exportovat aktivní profil jako balíček .dmdj"
                >
                  <Download className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span className="hidden sm:inline">Export</span>
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    .dmdj
                  </span>
                </button>
              </>
            )}

            {/* Play / Edit Mode Toggle (hidden when there are no profiles) */}
            {profiles.length > 0 && (
              <button
                type="button"
                onClick={onToggleEditMode}
                className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                  editMode
                    ? 'border-amber-500 bg-amber-500 text-slate-950 shadow-[0_0_16px_rgba(245,158,11,0.3)] hover:bg-amber-400 dark:border-amber-400'
                    : 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950/80'
                }`}
              >
                {editMode ? (
                  <>
                    <Wrench className="h-4 w-4" />
                    <span>Režim úprav</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" />
                    <span>Režim hry</span>
                  </>
                )}
              </button>
            )}

            {/* App Settings Button */}
            <button
              type="button"
              onClick={onOpenSettings}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-300 bg-slate-50 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700/80 dark:bg-slate-900/90 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white sm:h-10 sm:w-10"
              title="Nastavení aplikace"
              aria-label="Nastavení aplikace"
            >
              <Settings className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
            </button>
          </div>
        </div>

        {/* Second Row: Profile / Oneshot Tabs (hidden when there are no profiles) */}
        {profiles.length > 0 && (
          <div className="flex items-center gap-2">
            <div className="no-scrollbar flex flex-1 items-center gap-1.5 overflow-x-auto pb-0.5">
              {profiles.map((profile) => {
                const active = profile.id === activeProfileId;
                return (
                  <button
                    key={profile.id}
                    type="button"
                    onClick={() => onSelectProfile(profile.id)}
                    className={`shrink-0 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                      active
                        ? 'bg-slate-900 text-white shadow-sm dark:bg-slate-100 dark:text-slate-950'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900 dark:bg-slate-900/90 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    {profile.name}
                  </button>
                );
              })}

              {editMode && (
                <button
                  type="button"
                  onClick={onCreateProfile}
                  className="flex shrink-0 items-center gap-1 rounded-xl border border-dashed border-slate-300 px-3 py-2 text-sm font-medium text-slate-500 transition hover:border-amber-500 hover:text-amber-700 dark:border-slate-700 dark:text-slate-400 dark:hover:border-amber-500/60 dark:hover:text-amber-300"
                  title="Nový profil / oneshot"
                >
                  <Plus className="h-4 w-4" />
                  <span>Nový profil</span>
                </button>
              )}
            </div>

            {/* Active profile edit actions */}
            {editMode && activeProfileId && (
              <div className="flex shrink-0 items-center gap-1 border-l border-slate-200 pl-2 dark:border-slate-800">
                <button
                  type="button"
                  onClick={onRenameActiveProfile}
                  className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                  title="Přejmenovat aktivní profil"
                  aria-label="Přejmenovat aktivní profil"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onDeleteActiveProfile}
                  className="rounded-lg p-2 text-slate-500 transition hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/80 dark:hover:text-red-400"
                  title="Smazat aktivní profil"
                  aria-label="Smazat aktivní profil"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
