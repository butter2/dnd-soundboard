import type {
  CrossfadeDuration,
  PlaybackScope,
  PlaybackState,
  SectionColor,
} from '../types';

export interface PlayTrackMeta {
  trackId: string;
  profileId: string;
  profileName: string;
  sectionId: string;
  subsectionId?: string | null;
  sectionName: string;
  sectionColor: SectionColor;
  trackTitle: string;
  scope: PlaybackScope;
  loop: boolean;
  shuffle: boolean;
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
  private onTrackEndedCallback: ((state: PlaybackState) => boolean) | null = null;
  private onPrevCallback: (() => void) | null = null;
  private onNextCallback: (() => void) | null = null;

  private state: PlaybackState = {
    trackId: null,
    profileId: null,
    sectionId: null,
    subsectionId: null,
    trackTitle: '',
    sectionName: '',
    sectionColor: null,
    isPlaying: false,
    isFadingOut: false,
    currentTime: 0,
    duration: 0,
    scope: 'track',
    loop: true,
    shuffle: false,
    volume: 0.85,
    crossfadeEnabled: true,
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
        const snapshot = { ...this.state };
        const handled = this.onTrackEndedCallback?.(snapshot) ?? false;
        if (handled) {
          return;
        }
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
        void this.resume(false);
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        this.pause(true);
      });
      navigator.mediaSession.setActionHandler('stop', () => {
        this.pause(false);
      });
      navigator.mediaSession.setActionHandler('previoustrack', () => {
        this.onPrevCallback?.();
      });
      navigator.mediaSession.setActionHandler('nexttrack', () => {
        this.onNextCallback?.();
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

  public setNavigationCallbacks(callbacks: {
    onTrackEnded?: (state: PlaybackState) => boolean;
    onPrev?: () => void;
    onNext?: () => void;
  }): void {
    this.onTrackEndedCallback = callbacks.onTrackEnded ?? null;
    this.onPrevCallback = callbacks.onPrev ?? null;
    this.onNextCallback = callbacks.onNext ?? null;
  }

  public setInitialSettings(
    volume: number,
    crossfadeEnabled: boolean,
    crossfadeSec: CrossfadeDuration,
  ): void {
    this.state = {
      ...this.state,
      volume: clamp(volume, 0, 1),
      crossfadeEnabled,
      crossfadeSec,
    };
    this.applyDeckVolume(this.decks[0]);
    this.applyDeckVolume(this.decks[1]);
    this.emit();
  }

  public async playTrack(
    meta: PlayTrackMeta,
    blob: Blob,
    options?: { instant?: boolean; toggleIfSame?: boolean; restartIfSame?: boolean },
  ): Promise<void> {
    const active = this.getActiveDeck();
    const instant = options?.instant ?? false;
    const toggleIfSame = options?.toggleIfSame ?? false;
    const restartIfSame = options?.restartIfSame ?? false;
    const useFade = !instant && this.state.crossfadeEnabled;
    const fadeMs = this.state.crossfadeSec * 1000;

    // Same track already loaded on active deck
    if (active.trackId === meta.trackId && active.objectUrl) {
      if (!toggleIfSame) {
        this.cancelFade(active);
        active.audio.loop = meta.scope === 'track' && meta.loop;
        if (restartIfSame) {
          try {
            active.audio.currentTime = 0;
          } catch {
            // Ignore
          }
        }
        this.state = {
          ...this.state,
          profileId: meta.profileId,
          sectionId: meta.sectionId,
          subsectionId: meta.subsectionId ?? null,
          sectionName: meta.sectionName,
          sectionColor: meta.sectionColor,
          scope: meta.scope,
          loop: meta.loop,
          shuffle: meta.shuffle,
          ...(restartIfSame ? { currentTime: 0 } : {}),
        };
        this.updateMediaSessionMetadata(meta);
        if (restartIfSame) {
          if (useFade) {
            active.gain = 0;
            this.applyDeckVolume(active);
            await active.audio.play();
            this.fadeDeck(active, 0, 1, fadeMs, 'fadeIn');
          } else {
            active.gain = 1;
            this.applyDeckVolume(active);
            await active.audio.play();
          }
          this.state = { ...this.state, isPlaying: true, isFadingOut: false, currentTime: 0 };
          this.startProgressPolling();
          this.updateMediaSessionState('playing');
          this.emit();
        } else if (this.state.isFadingOut || active.audio.paused) {
          await this.resume(instant);
        } else {
          this.emit();
        }
        return;
      }

      if (this.state.isFadingOut) {
        this.cancelFade(active);
        this.state = { ...this.state, isFadingOut: false, isPlaying: true };
        if (useFade) {
          this.fadeDeck(
            active,
            active.gain,
            1,
            Math.max(400, Math.round(fadeMs * (1 - active.gain))),
            'fadeIn',
          );
        } else {
          active.gain = 1;
          this.applyDeckVolume(active);
        }
        if (active.audio.paused) {
          await active.audio.play();
        }
        this.emit();
        return;
      }
      if (!active.audio.paused) {
        this.pause(instant);
      } else {
        await this.resume(instant);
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
    incoming.audio.loop = meta.scope === 'track' && meta.loop;
    incoming.audio.currentTime = 0;

    const outgoingWasPlaying = !outgoing.audio.paused && outgoing.trackId !== null;

    // Switch active deck pointer before playing so events target incoming
    this.activeIdx = this.activeIdx === 0 ? 1 : 0;

    this.state = {
      ...this.state,
      trackId: meta.trackId,
      profileId: meta.profileId,
      sectionId: meta.sectionId,
      subsectionId: meta.subsectionId ?? null,
      trackTitle: meta.trackTitle,
      sectionName: meta.sectionName,
      sectionColor: meta.sectionColor,
      isPlaying: true,
      isFadingOut: false,
      currentTime: 0,
      duration: meta.duration,
      scope: meta.scope,
      loop: meta.loop,
      shuffle: meta.shuffle,
    };

    this.updateMediaSessionMetadata(meta);
    this.emit();

    if (useFade) {
      incoming.gain = 0;
      this.applyDeckVolume(incoming);
      await incoming.audio.play();
      this.fadeDeck(incoming, 0, 1, fadeMs, 'fadeIn');

      if (outgoingWasPlaying) {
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
      }
    } else {
      this.stopDeckImmediately(outgoing);
      incoming.gain = 1;
      this.applyDeckVolume(incoming);
      await incoming.audio.play();
    }

    this.startProgressPolling();
    this.updateMediaSessionState('playing');
  }

  public async resume(instant = false): Promise<void> {
    const active = this.getActiveDeck();
    if (!active.trackId || !active.objectUrl) return;
    this.cancelFade(active);

    const useFade = !instant && this.state.crossfadeEnabled;
    if (useFade) {
      const startGain = active.audio.paused ? 0 : active.gain;
      active.gain = startGain;
      this.applyDeckVolume(active);
      if (active.audio.paused) {
        await active.audio.play();
      }
      this.state = { ...this.state, isPlaying: true, isFadingOut: false };
      this.startProgressPolling();
      this.updateMediaSessionState('playing');
      this.emit();
      this.fadeDeck(active, startGain, 1, this.state.crossfadeSec * 1000, 'fadeIn');
    } else {
      active.gain = 1;
      this.applyDeckVolume(active);
      await active.audio.play();
      this.state = { ...this.state, isPlaying: true, isFadingOut: false };
      this.startProgressPolling();
      this.updateMediaSessionState('playing');
      this.emit();
    }
  }

  public pause(instant = false): void {
    const active = this.getActiveDeck();
    const other = this.getInactiveDeck();

    if (!instant && this.state.crossfadeEnabled) {
      if (other.audio && !other.audio.paused) {
        this.fadeDeck(other, other.gain, 0, 600, 'fadeOut', () => {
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

      this.state = { ...this.state, isFadingOut: true };
      this.emit();

      this.fadeDeck(active, active.gain, 0, this.state.crossfadeSec * 1000, 'fadeOut', () => {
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
      return;
    }

    this.cancelFade(active);
    active.audio.pause();
    active.gain = 1;
    this.applyDeckVolume(active);
    this.state = { ...this.state, isPlaying: false, isFadingOut: false };
    this.stopProgressPolling();
    this.updateMediaSessionState('paused');
    this.emit();
  }

  public togglePlayPause(): void {
    if (!this.state.trackId) return;
    if (this.state.isPlaying && !this.state.isFadingOut) {
      this.pause(false);
    } else {
      void this.resume(false);
    }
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
        subsectionId: null,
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

  public setCrossfadeEnabled(enabled: boolean): void {
    this.state = { ...this.state, crossfadeEnabled: enabled };
    this.emit();
  }

  public setCrossfade(sec: CrossfadeDuration): void {
    this.state = { ...this.state, crossfadeSec: sec };
    this.emit();
  }

  public async replayCurrentTrack(): Promise<void> {
    const active = this.getActiveDeck();
    if (!active.trackId || !active.objectUrl) return;
    this.cancelFade(active);
    try {
      active.audio.currentTime = 0;
    } catch {
      // Ignore
    }
    active.gain = 1;
    this.applyDeckVolume(active);
    await active.audio.play();
    this.state = { ...this.state, isPlaying: true, isFadingOut: false, currentTime: 0 };
    this.startProgressPolling();
    this.updateMediaSessionState('playing');
    this.emit();
  }

  public setLoop(loop: boolean): void {
    const active = this.getActiveDeck();
    active.audio.loop = this.state.scope === 'track' && loop;
    this.state = { ...this.state, loop };
    this.emit();
  }

  public setShuffle(shuffle: boolean): void {
    this.state = { ...this.state, shuffle };
    this.emit();
  }
}

export const audioEngine = new DualDeckAudioEngine();
