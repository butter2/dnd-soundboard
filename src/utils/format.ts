export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return '0:00';
  }
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hours > 0) {
    return `${hours}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function extractFormatLabel(fileName: string, mimeType: string): string {
  const dotIdx = fileName.lastIndexOf('.');
  if (dotIdx !== -1 && dotIdx < fileName.length - 1) {
    return fileName.slice(dotIdx + 1).toUpperCase().slice(0, 5);
  }
  if (mimeType.includes('mpeg')) return 'MP3';
  if (mimeType.includes('ogg')) return 'OGG';
  if (mimeType.includes('wav')) return 'WAV';
  if (mimeType.includes('mp4') || mimeType.includes('m4a')) return 'M4A';
  if (mimeType.includes('flac')) return 'FLAC';
  if (mimeType.includes('webm')) return 'WEBM';
  return 'AUDIO';
}

export function extractExtension(fileName: string, mimeType: string): string {
  const dotIdx = fileName.lastIndexOf('.');
  if (dotIdx !== -1 && dotIdx < fileName.length - 1) {
    const ext = fileName.slice(dotIdx + 1).toLowerCase().replace(/[^a-z0-9]/g, '');
    if (ext) return ext;
  }
  if (mimeType.includes('mpeg')) return 'mp3';
  if (mimeType.includes('ogg')) return 'ogg';
  if (mimeType.includes('wav')) return 'wav';
  if (mimeType.includes('mp4') || mimeType.includes('m4a')) return 'm4a';
  if (mimeType.includes('flac')) return 'flac';
  if (mimeType.includes('webm')) return 'webm';
  return 'mp3';
}

export function titleFromFileName(fileName: string): string {
  const withoutExt = fileName.replace(/\.[^/.]+$/, '');
  return withoutExt.replace(/[_]+/g, ' ').trim() || fileName;
}

export function slugifyFileName(name: string): string {
  const normalized = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized || 'balicek';
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function readAudioDuration(blob: Blob): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const audio = new Audio();
    audio.preload = 'metadata';

    const cleanup = (duration: number) => {
      audio.removeEventListener('loadedmetadata', onLoaded);
      audio.removeEventListener('error', onError);
      audio.src = '';
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(duration) && duration > 0 ? duration : 0);
    };

    const onLoaded = () => cleanup(audio.duration);
    const onError = () => cleanup(0);

    audio.addEventListener('loadedmetadata', onLoaded);
    audio.addEventListener('error', onError);
    audio.src = url;
  });
}

export function inspectMp4File(blob: Blob): Promise<{ duration: number; hasVideo: boolean }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;

    const cleanup = (duration: number, hasVideo: boolean) => {
      video.removeEventListener('loadedmetadata', onLoaded);
      video.removeEventListener('error', onError);
      video.src = '';
      URL.revokeObjectURL(url);
      resolve({
        duration: Number.isFinite(duration) && duration > 0 ? duration : 0,
        hasVideo,
      });
    };

    const onLoaded = () => {
      const hasVideo = video.videoWidth > 0 && video.videoHeight > 0;
      cleanup(video.duration, hasVideo);
    };
    const onError = () => cleanup(0, false);

    video.addEventListener('loadedmetadata', onLoaded);
    video.addEventListener('error', onError);
    video.src = url;
  });
}
