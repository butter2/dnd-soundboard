import JSZip from 'jszip';
import type {
  DmdjManifest,
  DmdjManifestTrack,
  Profile,
  Section,
  SectionPlayMode,
  Subsection,
  Track,
} from '../types';
import { isValidSectionColor } from '../utils/colors';
import { createId, extractExtension, readAudioDuration, slugifyFileName } from '../utils/format';
import { getAudioBlob, saveAudioBlob, saveProfile } from './db';

function normalizePlayMode(value: unknown): SectionPlayMode {
  if (value === 'playlist' || value === 'shuffle' || value === 'once' || value === 'loop-track') {
    return value;
  }
  return 'loop-track';
}

interface FilePickerHandle {
  name: string;
  createWritable: () => Promise<{
    write: (data: Blob) => Promise<void>;
    close: () => Promise<void>;
  }>;
}

interface WindowWithSavePicker extends Window {
  showSaveFilePicker?: (options?: {
    suggestedName?: string;
    types?: Array<{
      description?: string;
      accept: Record<string, string[]>;
    }>;
  }) => Promise<FilePickerHandle>;
}

export type ExportResult =
  | { cancelled: true }
  | { cancelled: false; fileName: string; size: number };

export async function exportProfileToDmdj(
  profile: Profile,
  onProgress?: (percent: number) => void,
): Promise<ExportResult> {
  const suggestedName = `${slugifyFileName(profile.name)}.dmdj`;

  // Ask for destination immediately while the user click gesture is active
  let fileHandle: FilePickerHandle | null = null;
  const win = window as WindowWithSavePicker;
  if (typeof win.showSaveFilePicker === 'function') {
    try {
      fileHandle = await win.showSaveFilePicker({
        suggestedName,
        types: [
          {
            description: 'DM Soundboard balíček (.dmdj)',
            accept: { 'application/octet-stream': ['.dmdj'] },
          },
        ],
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return { cancelled: true };
      }
      // Fall back to standard download if picker fails unexpectedly
      fileHandle = null;
    }
  }

  onProgress?.(0);
  const zip = new JSZip();

  const manifestSections: DmdjManifest['profile']['sections'] = [];

  const packTracks = async (tracks: Track[]): Promise<DmdjManifestTrack[]> => {
    const manifestTracks: DmdjManifestTrack[] = [];
    for (const track of tracks) {
      const blob = await getAudioBlob(track.audioId);
      if (!blob) {
        continue;
      }
      const ext = extractExtension(track.fileName, track.mimeType || blob.type);
      const audioPath = `audio/${track.audioId}.${ext}`;
      zip.file(audioPath, blob, { compression: 'STORE' });

      manifestTracks.push({
        title: track.title,
        fileName: track.fileName,
        mimeType: track.mimeType || blob.type || 'audio/mpeg',
        duration: track.duration,
        loop: track.loop,
        volume: track.volume ?? 1,
        audioPath,
      });
    }
    return manifestTracks;
  };

  for (const section of profile.sections) {
    const manifestTracks = await packTracks(section.tracks);
    const manifestSubsections = [];

    for (const sub of section.subsections ?? []) {
      const subTracks = await packTracks(sub.tracks);
      manifestSubsections.push({
        name: sub.name,
        ...(sub.color ? { color: sub.color } : {}),
        playMode: sub.playMode ?? 'loop-track',
        groupLoop: sub.groupLoop ?? sub.playMode !== 'once',
        groupShuffle: sub.groupShuffle ?? sub.playMode === 'shuffle',
        tracks: subTracks,
      });
    }

    manifestSections.push({
      name: section.name,
      color: section.color,
      playMode: section.playMode ?? 'loop-track',
      groupLoop: section.groupLoop ?? section.playMode !== 'once',
      groupShuffle: section.groupShuffle ?? section.playMode === 'shuffle',
      tracks: manifestTracks,
      ...(manifestSubsections.length > 0 ? { subsections: manifestSubsections } : {}),
    });
  }

  const manifest: DmdjManifest = {
    format: 'dmdj',
    version: 1,
    exportedAt: new Date().toISOString(),
    profile: {
      name: profile.name,
      sections: manifestSections,
    },
  };

  zip.file('manifest.json', JSON.stringify(manifest, null, 2), {
    compression: 'DEFLATE',
  });

  const archiveBlob = await zip.generateAsync(
    {
      type: 'blob',
      compression: 'STORE',
      mimeType: 'application/octet-stream',
    },
    (metadata) => {
      onProgress?.(Math.round(metadata.percent));
    },
  );

  if (fileHandle) {
    const writable = await fileHandle.createWritable();
    await writable.write(archiveBlob);
    await writable.close();
    return { cancelled: false, fileName: fileHandle.name, size: archiveBlob.size };
  }

  // Fallback for browsers without showSaveFilePicker (e.g. Android Chrome, Firefox)
  const url = URL.createObjectURL(archiveBlob);
  const link = document.createElement('a');
  link.href = url;
  link.download = suggestedName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 5000);

  return { cancelled: false, fileName: suggestedName, size: archiveBlob.size };
}

export async function importProfileFromDmdj(
  file: File,
  existingNames: string[],
  onProgress?: (percent: number) => void,
): Promise<{ profile: Profile; importedTracks: number }> {
  if (!file.name.toLowerCase().endsWith('.dmdj')) {
    throw new Error('Neplatný soubor. Vyber prosím balíček s příponou .dmdj.');
  }

  onProgress?.(5);
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(file);
  } catch {
    throw new Error('Soubor .dmdj je poškozený nebo nemá platný formát balíčku.');
  }

  const manifestEntry = zip.file('manifest.json');
  if (!manifestEntry) {
    throw new Error('Soubor není platný .dmdj balíček (chybí manifest.json).');
  }

  const manifestText = await manifestEntry.async('text');
  let manifest: DmdjManifest;
  try {
    manifest = JSON.parse(manifestText) as DmdjManifest;
  } catch {
    throw new Error('Soubor manifest.json v balíčku je poškozený.');
  }

  if (manifest.format !== 'dmdj' || !manifest.profile || !Array.isArray(manifest.profile.sections)) {
    throw new Error('Nepodporovaný formát balíčku.');
  }

  const totalTracks = manifest.profile.sections.reduce((sum, s) => {
    const rootCount = Array.isArray(s.tracks) ? s.tracks.length : 0;
    const subCount = Array.isArray(s.subsections)
      ? s.subsections.reduce((acc, sub) => acc + (Array.isArray(sub.tracks) ? sub.tracks.length : 0), 0)
      : 0;
    return sum + rootCount + subCount;
  }, 0);
  let processedTracks = 0;

  const unpackTracks = async (rawTracks: DmdjManifestTrack[]): Promise<Track[]> => {
    const tracks: Track[] = [];
    for (const rawTrack of rawTracks) {
      const audioEntry = zip.file(rawTrack.audioPath);
      if (audioEntry) {
        const rawBlob = await audioEntry.async('blob');
        const mimeType = rawTrack.mimeType || 'audio/mpeg';
        const typedBlob = new Blob([rawBlob], { type: mimeType });
        const audioId = createId();
        await saveAudioBlob(audioId, typedBlob);

        const duration =
          rawTrack.duration && rawTrack.duration > 0
            ? rawTrack.duration
            : await readAudioDuration(typedBlob);

        const trackVolume =
          typeof rawTrack.volume === 'number' && Number.isFinite(rawTrack.volume)
            ? Math.min(1, Math.max(0.1, rawTrack.volume))
            : 1;

        tracks.push({
          id: createId(),
          title: rawTrack.title || rawTrack.fileName || 'Skladba',
          fileName: rawTrack.fileName || 'audio.mp3',
          mimeType,
          duration,
          loop: rawTrack.loop ?? true,
          volume: trackVolume,
          audioId,
        });
      }

      processedTracks += 1;
      if (totalTracks > 0) {
        onProgress?.(10 + Math.round((processedTracks / totalTracks) * 85));
      }
    }
    return tracks;
  };

  const sections: Section[] = [];

  for (const rawSection of manifest.profile.sections) {
    const rawTracks = Array.isArray(rawSection.tracks) ? rawSection.tracks : [];
    const tracks = await unpackTracks(rawTracks);

    const subsections: Subsection[] = [];
    if (Array.isArray(rawSection.subsections)) {
      for (const rawSub of rawSection.subsections) {
        const subRawTracks = Array.isArray(rawSub.tracks) ? rawSub.tracks : [];
        const subTracks = await unpackTracks(subRawTracks);
        const subPlayMode = normalizePlayMode(rawSub.playMode);
        subsections.push({
          id: createId(),
          name: rawSub.name || 'Podsekce',
          color: rawSub.color && isValidSectionColor(rawSub.color) ? rawSub.color : undefined,
          playMode: subPlayMode,
          groupLoop:
            typeof rawSub.groupLoop === 'boolean' ? rawSub.groupLoop : subPlayMode !== 'once',
          groupShuffle:
            typeof rawSub.groupShuffle === 'boolean'
              ? rawSub.groupShuffle
              : subPlayMode === 'shuffle',
          collapsed: false,
          tracks: subTracks,
        });
      }
    }

    const secPlayMode = normalizePlayMode(rawSection.playMode);
    sections.push({
      id: createId(),
      name: rawSection.name || 'Sekce',
      color: isValidSectionColor(rawSection.color) ? rawSection.color : 'slate',
      playMode: secPlayMode,
      groupLoop:
        typeof rawSection.groupLoop === 'boolean' ? rawSection.groupLoop : secPlayMode !== 'once',
      groupShuffle:
        typeof rawSection.groupShuffle === 'boolean'
          ? rawSection.groupShuffle
          : secPlayMode === 'shuffle',
      collapsed: false,
      tracks,
      ...(subsections.length > 0 ? { subsections } : {}),
    });
  }

  let profileName = (manifest.profile.name || 'Importovaný balíček').trim();
  if (existingNames.includes(profileName)) {
    let suffix = 2;
    while (existingNames.includes(`${profileName} (${suffix})`)) {
      suffix += 1;
    }
    profileName = `${profileName} (${suffix})`;
  }

  const now = Date.now();
  const profile: Profile = {
    id: createId(),
    name: profileName,
    createdAt: now,
    updatedAt: now,
    sections,
  };

  await saveProfile(profile);
  onProgress?.(100);

  return { profile, importedTracks: processedTracks };
}
