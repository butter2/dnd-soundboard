import { useRef } from 'react';
import {
  Download,
  Lock,
  Pencil,
  Plus,
  Sun,
  Trash2,
  Upload,
  Wrench,
} from 'lucide-react';
import type { Profile } from '../types';

interface TopBarProps {
  profiles: Profile[];
  activeProfileId: string | null;
  editMode: boolean;
  wakeLockSupported: boolean;
  wakeLockEnabled: boolean;
  busyLabel: string | null;
  onSelectProfile: (id: string) => void;
  onCreateProfile: () => void;
  onRenameActiveProfile: () => void;
  onDeleteActiveProfile: () => void;
  onToggleEditMode: () => void;
  onToggleWakeLock: () => void;
  onExportProfile: () => void;
  onImportPackage: (file: File) => void;
}

export function TopBar({
  profiles,
  activeProfileId,
  editMode,
  wakeLockSupported,
  wakeLockEnabled,
  busyLabel,
  onSelectProfile,
  onCreateProfile,
  onRenameActiveProfile,
  onDeleteActiveProfile,
  onToggleEditMode,
  onToggleWakeLock,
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
    <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#0d111a]/95 backdrop-blur-xl">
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
            <img src="./icon.svg" alt="" className="h-8 w-8 rounded-lg" />
            <div>
              <h1 className="text-base font-bold leading-tight tracking-tight text-slate-100">
                DM Soundboard
              </h1>
              {busyLabel && (
                <p className="text-xs font-medium text-amber-400">{busyLabel}</p>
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
                  className="flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/90 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800 disabled:opacity-40 sm:text-sm"
                  title="Importovat balíček .dmdj"
                >
                  <Upload className="h-4 w-4 text-sky-400" />
                  <span className="hidden sm:inline">Import</span>
                  <span className="font-mono text-[11px] text-slate-400">.dmdj</span>
                </button>

                <button
                  type="button"
                  onClick={onExportProfile}
                  disabled={busyLabel !== null || !activeProfileId}
                  className="flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/90 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800 disabled:opacity-40 sm:text-sm"
                  title="Exportovat aktivní profil jako balíček .dmdj"
                >
                  <Download className="h-4 w-4 text-emerald-400" />
                  <span className="hidden sm:inline">Export</span>
                  <span className="font-mono text-[11px] text-slate-400">.dmdj</span>
                </button>
              </>
            )}

            {/* Wake Lock toggle */}
            {wakeLockSupported && (
              <button
                type="button"
                onClick={onToggleWakeLock}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition sm:text-sm ${
                  wakeLockEnabled
                    ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                    : 'border-slate-700/80 bg-slate-900/90 text-slate-400 hover:text-slate-200'
                }`}
                title="Udržet displej zapnutý během hraní"
              >
                <Sun className="h-4 w-4" />
                <span className="hidden md:inline">Displej</span>
              </button>
            )}

            {/* Play / Edit Mode Toggle (hidden when there are no profiles) */}
            {profiles.length > 0 && (
              <button
                type="button"
                onClick={onToggleEditMode}
                className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                  editMode
                    ? 'border-amber-400 bg-amber-500 text-slate-950 shadow-[0_0_16px_rgba(245,158,11,0.3)] hover:bg-amber-400'
                    : 'border-emerald-500/40 bg-emerald-950/50 text-emerald-300 hover:bg-emerald-950/80'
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
                        ? 'bg-slate-100 text-slate-950 shadow-sm'
                        : 'bg-slate-900/90 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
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
                  className="flex shrink-0 items-center gap-1 rounded-xl border border-dashed border-slate-700 px-3 py-2 text-sm font-medium text-slate-400 transition hover:border-amber-500/60 hover:text-amber-300"
                  title="Nový profil / oneshot"
                >
                  <Plus className="h-4 w-4" />
                  <span>Nový profil</span>
                </button>
              )}
            </div>

            {/* Active profile edit actions */}
            {editMode && activeProfileId && (
              <div className="flex shrink-0 items-center gap-1 border-l border-slate-800 pl-2">
                <button
                  type="button"
                  onClick={onRenameActiveProfile}
                  className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-slate-100"
                  title="Přejmenovat aktivní profil"
                  aria-label="Přejmenovat aktivní profil"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onDeleteActiveProfile}
                  className="rounded-lg p-2 text-slate-400 transition hover:bg-red-950/80 hover:text-red-400"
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
