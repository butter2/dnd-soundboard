import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { AppSettings, Profile } from '../types';
import { createId } from '../utils/format';

interface SoundboardDB extends DBSchema {
  profiles: {
    key: string;
    value: Profile;
  };
  audioBlobs: {
    key: string;
    value: Blob;
  };
  meta: {
    key: string;
    value: AppSettings;
  };
}

const DB_NAME = 'dm-dj-pult-db';
const DB_VERSION = 1;
const SETTINGS_KEY = 'app-settings';

let dbPromise: Promise<IDBPDatabase<SoundboardDB>> | null = null;

function getDb(): Promise<IDBPDatabase<SoundboardDB>> {
  if (!dbPromise) {
    dbPromise = openDB<SoundboardDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('profiles')) {
          db.createObjectStore('profiles', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('audioBlobs')) {
          db.createObjectStore('audioBlobs');
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta');
        }
      },
    });
  }
  return dbPromise;
}

export function createStarterProfile(): Profile {
  const now = Date.now();
  return {
    id: createId(),
    name: 'Obecné',
    createdAt: now,
    updatedAt: now,
    sections: [
      {
        id: createId(),
        name: 'Boj',
        color: 'crimson',
        collapsed: false,
        tracks: [],
      },
      {
        id: createId(),
        name: 'Hospoda & Město',
        color: 'amber',
        collapsed: false,
        tracks: [],
      },
      {
        id: createId(),
        name: 'Cesta & Průzkum',
        color: 'emerald',
        collapsed: false,
        tracks: [],
      },
    ],
  };
}

export async function loadAllProfiles(): Promise<Profile[]> {
  const db = await getDb();
  const profiles = await db.getAll('profiles');
  return profiles.sort((a, b) => a.createdAt - b.createdAt);
}

export async function saveProfile(profile: Profile): Promise<void> {
  const db = await getDb();
  await db.put('profiles', { ...profile, updatedAt: Date.now() });
}

export function collectProfileAudioIds(profile: Profile): string[] {
  const ids: string[] = [];
  for (const section of profile.sections) {
    for (const track of section.tracks) {
      ids.push(track.audioId);
    }
    for (const sub of section.subsections ?? []) {
      for (const track of sub.tracks) {
        ids.push(track.audioId);
      }
    }
  }
  return ids;
}

export async function deleteProfileAndAudio(profile: Profile): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(['profiles', 'audioBlobs'], 'readwrite');
  const audioIds = collectProfileAudioIds(profile);
  await Promise.all([
    tx.objectStore('profiles').delete(profile.id),
    ...audioIds.map((id) => tx.objectStore('audioBlobs').delete(id)),
  ]);
  await tx.done;
}

export async function saveAudioBlob(audioId: string, blob: Blob): Promise<void> {
  const db = await getDb();
  await db.put('audioBlobs', blob, audioId);
}

export async function getAudioBlob(audioId: string): Promise<Blob | undefined> {
  const db = await getDb();
  return db.get('audioBlobs', audioId);
}

export async function getProfileAudioBytes(profile: Profile): Promise<number> {
  const db = await getDb();
  const audioIds = collectProfileAudioIds(profile);
  if (audioIds.length === 0) return 0;
  const tx = db.transaction('audioBlobs', 'readonly');
  const blobs = await Promise.all(audioIds.map((id) => tx.store.get(id)));
  return blobs.reduce((sum, blob) => sum + (blob?.size ?? 0), 0);
}

export async function getTotalAudioBytes(): Promise<number> {
  const db = await getDb();
  const blobs = await db.getAll('audioBlobs');
  return blobs.reduce((sum, blob) => sum + (blob?.size ?? 0), 0);
}

export async function deleteAudioBlob(audioId: string): Promise<void> {
  const db = await getDb();
  await db.delete('audioBlobs', audioId);
}

export async function deleteAudioBlobs(audioIds: string[]): Promise<void> {
  if (audioIds.length === 0) return;
  const db = await getDb();
  const tx = db.transaction('audioBlobs', 'readwrite');
  await Promise.all(audioIds.map((id) => tx.store.delete(id)));
  await tx.done;
}

export async function loadSettings(): Promise<AppSettings> {
  const db = await getDb();
  const saved = (await db.get('meta', SETTINGS_KEY)) as
    | (Omit<Partial<AppSettings>, 'crossfadeSec'> & { crossfadeSec?: number })
    | undefined;

  if (!saved) {
    return {
      activeProfileId: null,
      volume: 0.85,
      crossfadeEnabled: true,
      crossfadeSec: 2,
      theme: 'dark',
    };
  }

  // Migrate legacy crossfadeSec === 0 to crossfadeEnabled: false
  const legacyDisabled = saved.crossfadeSec === 0;
  const normalizedSec =
    saved.crossfadeSec === 4 || saved.crossfadeSec === 6 ? saved.crossfadeSec : 2;
  const normalizedTheme =
    saved.theme === 'light' || saved.theme === 'system' || saved.theme === 'dark'
      ? saved.theme
      : 'dark';

  return {
    activeProfileId: saved.activeProfileId ?? null,
    volume: typeof saved.volume === 'number' ? saved.volume : 0.85,
    crossfadeEnabled:
      typeof saved.crossfadeEnabled === 'boolean' ? saved.crossfadeEnabled : !legacyDisabled,
    crossfadeSec: normalizedSec,
    theme: normalizedTheme,
  };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const db = await getDb();
  await db.put('meta', settings, SETTINGS_KEY);
}
