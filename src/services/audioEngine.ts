import type { CrossfadeDuration, PlaybackState, SectionColor } from '../types';

export interface PlayTrackMeta {
  trackId: string;
  profileId: string;
  profileName: string;
  sectionId: string;
  sectionName: string;
  sectionColor: SectionColor;
  trackTitle: string;
  loop: boolean;
  trackVolume: number;
  duration: number;
}

interface Deck {
  id: 'A' | 'B';
  audio: HTMLAudioElement;
  objectUrl: string | null;
  trackId: string | null;
  gain: number;
  trackVolume: number;
  fadeTimer: number | null;
}

type Listener = (state: PlaybackState) => void;

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

class DualDeckAudioEngine {
  private decks: [Deck, Deck];
  private activeIdx: 0 | 1 = 0;
  private listeners = new Set<Listener>();
  private progressTimer: number | null = null;

  private state: PlaybackState = {
    trackId: null,
    profileId: null,
    sectionId: null,
    trackTitle: '',
    sectionName: '',
    sectionColor: null,
    isPlaying: false,
    isFadingOut: false,
    currentTime: 0,
    duration: 0,
    loop: true,
    volume: 0.85,
    crossfadeSec: 2,
  };

  constructor() {
    this.decks = [this.createDeck('A'), this.createDeck('B')];
    this.setupMediaSessionHandlers();
  }

  private createDeck(id: 'A' | 'B'): Deck {
    const audio = new Audio();
    audio.preload = 'auto';
    audio.crossOrigin = 'anonymous';

    const deck: Deck = {
      id,
      audio,
      objectUrl: null,
      trackId: null,
      gain: 1,
      trackVolume: 1,
      fadeTimer: null,
    };

    audio.addEventListener('ended', () => {
      if (this.getActiveDeck() === deck && !audio.loop) {
        this.state = {
          ...this.state,
          isPlaying: false,
          isFadingOut: false,
          currentTime: 0,
        };
        this.stopProgressPolling();
        this.updateMediaSessionState('paused');
        this.emit();
      }
    });

    audio.addEventListener('loadedmetadata', () => {
      if (this.getActiveDeck() === deck && Number.isFinite(audio.duration) && audio.duration > 0) {
        this.state = { ...this.state, duration: audio.duration };
        this.emit();
      }
    });

    audio.addEventListener('pause', () => {
      if (this.getActiveDeck() === deck && !this.state.isFadingOut) {
        this.state = { ...this.state, isPlaying: false };
        this.stopProgressPolling();
        this.updateMediaSessionState('paused');
        this.emit();
      }
    });

    audio.addEventListener('play', () => {
      if (this.getActiveDeck() === deck) {
        this.state = { ...this.state, isPlaying: true };
        this.startProgressPolling();
        this.updateMediaSessionState('playing');
        this.emit();
      }
    });

    return deck;
  }

  private getActiveDeck(): Deck {
    return this.decks[this.activeIdx];
  }

  private getInactiveDeck(): Deck {
    return this.decks[this.activeIdx === 0 ? 1 : 0];
  }

  private applyDeckVolume(deck: Deck): void {
    deck.audio.volume = clamp(deck.gain * deck.trackVolume * this.state.volume, 0, 1);
  }

  private cancelFade(deck: Deck): void {
    if (deck.fadeTimer !== null) {
      window.clearInterval(deck.fadeTimer);
      deck.fadeTimer = null;
    }
  }

  private fadeDeck(
    deck: Deck,
    fromGain: number,
    toGain: number,
    durationMs: number,
    curve: 'fadeIn' | 'fadeOut' | 'linear',
    onComplete?: () => void,
  ): void {
    this.cancelFade(deck);
    if (durationMs <= 0) {
      deck.gain = toGain;
      this.applyDeckVolume(deck);
      onComplete?.();
      return;
    }

    const startTime = performance.now();
    deck.gain = fromGain;
    this.applyDeckVolume(deck);

    deck.fadeTimer = window.setInterval(() => {
      const elapsed = performance.now() - startTime;
      const t = clamp(elapsed / durationMs, 0, 1);

      let eased = t;
      if (curve === 'fadeIn') {
        eased = Math.sin((t * Math.PI) / 2);
      } else if (curve === 'fadeOut') {
        eased = 1 - Math.cos((t * Math.PI) / 2);
      }

      deck.gain = fromGain + (toGain - fromGain) * eased;
      this.applyDeckVolume(deck);

      if (t >= 1) {
        this.cancelFade(deck);
        deck.gain = toGain;
        this.applyDeckVolume(deck);
        onComplete?.();
      }
    }, 25);
  }

  private stopDeckImmediately(deck: Deck): void {
    this.cancelFade(deck);
    deck.audio.pause();
    try {
      deck.audio.currentTime = 0;
    } catch {
      // Ignore if media not yet seekable
    }
    deck.gain = 0;
    this.applyDeckVolume(deck);
  }

  private startProgressPolling(): void {
    if (this.progressTimer !== null) return;
    this.progressTimer = window.setInterval(() => {
      const active = this.getActiveDeck();
      const currentTime = Number.isFinite(active.audio.currentTime) ? active.audio.currentTime : 0;
      const duration =
        Number.isFinite(active.audio.duration) && active.audio.duration > 0
          ? active.audio.duration
          : this.state.duration;
      this.state = {
        ...this.state,
        currentTime,
        duration,
      };
      this.emit();
    }, 250);
  }

  private stopProgressPolling(): void {
    if (this.progressTimer !== null) {
      window.clearInterval(this.progressTimer);
      this.progressTimer = null;
    }
  }

  private emit(): void {
    const snapshot = { ...this.state };
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }

  private setupMediaSessionHandlers(): void {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.setActionHandler('play', () => {
        void this.resume();
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        this.pause();
      });
      navigator.mediaSession.setActionHandler('stop', () => {
        this.fadeOutAndStop();
      });
    } catch {
      // Some browsers don't support all Media Session actions
    }
  }

  private updateMediaSessionMetadata(meta: PlayTrackMeta): void {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') {
      return;
    }
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: meta.trackTitle,
        artist: meta.sectionName,
        album: meta.profileName,
        artwork: [
          { src: './icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: './icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      });
    } catch {
      // Ignore MediaMetadata errors
    }
  }

  private updateMediaSessionState(playbackState: 'none' | 'paused' | 'playing'): void {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState = playbackState;
    } catch {
      // Ignore
    }
  }

  public getState(): PlaybackState {
    return { ...this.state };
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  public setInitialSettings(volume: number, crossfadeSec: CrossfadeDuration): void {
    this.state = {
      ...this.state,
      volume: clamp(volume, 0, 1),
      crossfadeSec,
    };
    this.applyDeckVolume(this.decks[0]);
    this.applyDeckVolume(this.decks[1]);
    this.emit();
  }

  public async playTrack(
    meta: PlayTrackMeta,
    blob: Blob,
    options?: { instant?: boolean },
  ): Promise<void> {
    const active = this.getActiveDeck();
    const instant = options?.instant ?? false;

    // Clicking the currently loaded track toggles play/pause (or cancels fade-out)
    if (active.trackId === meta.trackId && active.objectUrl) {
      if (this.state.isFadingOut) {
        this.cancelFade(active);
        this.state = { ...this.state, isFadingOut: false, isPlaying: true };
        if (instant) {
          active.gain = 1;
          this.applyDeckVolume(active);
        } else {
          this.fadeDeck(active, active.gain, 1, 500, 'fadeIn');
        }
        if (active.audio.paused) {
          await active.audio.play();
        }
        this.emit();
        return;
      }
      if (!active.audio.paused) {
        this.pause();
      } else {
        await this.resume();
      }
      return;
    }

    const incoming = this.getInactiveDeck();
    const outgoing = active;

    // Prepare incoming deck
    this.cancelFade(incoming);
    incoming.audio.pause();
    if (incoming.objectUrl) {
      URL.revokeObjectURL(incoming.objectUrl);
      incoming.objectUrl = null;
    }

    const url = URL.createObjectURL(blob);
    incoming.objectUrl = url;
    incoming.trackId = meta.trackId;
    incoming.trackVolume = clamp(meta.trackVolume, 0.1, 1);
    incoming.audio.src = url;
    incoming.audio.loop = meta.loop;
    incoming.audio.currentTime = 0;

    const shouldCrossfade =
      !instant &&
      this.state.crossfadeSec > 0 &&
      !outgoing.audio.paused &&
      outgoing.trackId !== null;
    const fadeMs = this.state.crossfadeSec * 1000;

    // Switch active deck pointer before playing so events target incoming
    this.activeIdx = this.activeIdx === 0 ? 1 : 0;

    this.state = {
      ...this.state,
      trackId: meta.trackId,
      profileId: meta.profileId,
      sectionId: meta.sectionId,
      trackTitle: meta.trackTitle,
      sectionName: meta.sectionName,
      sectionColor: meta.sectionColor,
      isPlaying: true,
      isFadingOut: false,
      currentTime: 0,
      duration: meta.duration,
      loop: meta.loop,
    };

    this.updateMediaSessionMetadata(meta);
    this.emit();

    if (shouldCrossfade) {
      incoming.gain = 0;
      this.applyDeckVolume(incoming);
      await incoming.audio.play();
      this.fadeDeck(incoming, 0, 1, fadeMs, 'fadeIn');
      this.fadeDeck(outgoing, outgoing.gain, 0, fadeMs, 'fadeOut', () => {
        outgoing.audio.pause();
        try {
          outgoing.audio.currentTime = 0;
        } catch {
          // Ignore
        }
      });
    } else {
      this.stopDeckImmediately(outgoing);
      incoming.gain = 1;
      this.applyDeckVolume(incoming);
      await incoming.audio.play();
    }

    this.startProgressPolling();
    this.updateMediaSessionState('playing');
  }

  public async resume(): Promise<void> {
    const active = this.getActiveDeck();
    if (!active.trackId || !active.objectUrl) return;
    this.cancelFade(active);
    active.gain = 1;
    this.applyDeckVolume(active);
    await active.audio.play();
    this.state = { ...this.state, isPlaying: true, isFadingOut: false };
    this.startProgressPolling();
    this.updateMediaSessionState('playing');
    this.emit();
  }

  public pause(): void {
    const active = this.getActiveDeck();
    this.cancelFade(active);
    active.audio.pause();
    this.state = { ...this.state, isPlaying: false, isFadingOut: false };
    this.stopProgressPolling();
    this.updateMediaSessionState('paused');
    this.emit();
  }

  public togglePlayPause(): void {
    if (!this.state.trackId) return;
    if (this.state.isPlaying && !this.state.isFadingOut) {
      this.pause();
    } else {
      void this.resume();
    }
  }

  public fadeOutAndStop(): void {
    const active = this.getActiveDeck();
    const other = this.getInactiveDeck();

    if (other.audio && !other.audio.paused) {
      this.fadeDeck(other, other.gain, 0, 800, 'fadeOut', () => {
        other.audio.pause();
      });
    }

    if (!active.trackId || active.audio.paused) {
      this.state = { ...this.state, isPlaying: false, isFadingOut: false };
      this.stopProgressPolling();
      this.updateMediaSessionState('paused');
      this.emit();
      return;
    }

    // Use at least 2s for smooth fade-out even when crossfade is set to 0
    const fadeSec = this.state.crossfadeSec > 0 ? this.state.crossfadeSec : 2;
    this.state = { ...this.state, isFadingOut: true };
    this.emit();

    this.fadeDeck(active, active.gain, 0, fadeSec * 1000, 'fadeOut', () => {
      active.audio.pause();
      const pausedAt = Number.isFinite(active.audio.currentTime) ? active.audio.currentTime : 0;
      active.gain = 1;
      this.applyDeckVolume(active);
      this.state = {
        ...this.state,
        isPlaying: false,
        isFadingOut: false,
        currentTime: pausedAt,
      };
      this.stopProgressPolling();
      this.updateMediaSessionState('paused');
      this.emit();
    });
  }

  public restart(): void {
    const active = this.getActiveDeck();
    if (!active.trackId) return;
    try {
      active.audio.currentTime = 0;
      this.state = { ...this.state, currentTime: 0 };
      this.emit();
    } catch {
      // Ignore if media not yet seekable
    }
  }

  public stopIfTrackMatches(trackId: string): void {
    for (const deck of this.decks) {
      if (deck.trackId === trackId) {
        this.stopDeckImmediately(deck);
        if (deck.objectUrl) {
          URL.revokeObjectURL(deck.objectUrl);
          deck.objectUrl = null;
        }
        deck.trackId = null;
      }
    }
    if (this.state.trackId === trackId) {
      this.stopProgressPolling();
      this.state = {
        ...this.state,
        trackId: null,
        profileId: null,
        sectionId: null,
        trackTitle: '',
        sectionName: '',
        sectionColor: null,
        isPlaying: false,
        isFadingOut: false,
        currentTime: 0,
        duration: 0,
      };
      this.updateMediaSessionState('none');
      this.emit();
    }
  }

  public seek(seconds: number): void {
    const active = this.getActiveDeck();
    if (!active.trackId || !Number.isFinite(seconds)) return;
    const duration =
      Number.isFinite(active.audio.duration) && active.audio.duration > 0
        ? active.audio.duration
        : this.state.duration;
    const target = clamp(seconds, 0, duration || 0);
    try {
      active.audio.currentTime = target;
      this.state = { ...this.state, currentTime: target };
      this.emit();
    } catch {
      // Ignore seek errors before metadata is loaded
    }
  }

  public setVolume(volume: number): void {
    this.state = { ...this.state, volume: clamp(volume, 0, 1) };
    this.applyDeckVolume(this.decks[0]);
    this.applyDeckVolume(this.decks[1]);
    this.emit();
  }

  public setTrackVolume(trackId: string, trackVolume: number): void {
    const clamped = clamp(trackVolume, 0.1, 1);
    for (const deck of this.decks) {
      if (deck.trackId === trackId) {
        deck.trackVolume = clamped;
        this.applyDeckVolume(deck);
      }
    }
  }

  public setCrossfade(sec: CrossfadeDuration): void {
    this.state = { ...this.state, crossfadeSec: sec };
    this.emit();
  }

  public setLoop(loop: boolean): void {
    const active = this.getActiveDeck();
    active.audio.loop = loop;
    this.state = { ...this.state, loop };
    this.emit();
  }
}

export const audioEngine = new DualDeckAudioEngine();
