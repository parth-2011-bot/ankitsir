import { GameSettings } from './types';

const AUDIO_URLS = {
  voiceManual: '/assets/aistudio/voice_preview_danish_khan_-_angry___frustrated_uncle_72453c27.mp3',
  voiceBahar: '/assets/aistudio/voice_preview_danish_khan_-_angry___frustrated_uncle__1__4cbb73d2.mp3',
  scream: '/assets/aistudio/frightened-horror-scream-female-tomas-herudek-reverb-delay-3-00-05_0b0b8744.mp3',
  chaseMusic: '/assets/aistudio/freesound_community-thriller-score-horror-scene-6730_06e3d92d.mp3',
} as const;

type AudioKey = keyof typeof AUDIO_URLS;

export class SchoolAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private rawData: Partial<Record<AudioKey, ArrayBuffer>> = {};
  private buffers: Partial<Record<AudioKey, AudioBuffer>> = {};
  private loadingStarted = false;
  private decodingStarted = false;

  private chaseSource: AudioBufferSourceNode | null = null;
  private chaseGain: GainNode | null = null;
  private activeVoiceSource: AudioBufferSourceNode | null = null;
  private activeScreamSource: AudioBufferSourceNode | null = null;
  private lastVoiceAt = 0;

  private isChasing = false;
  private currentMaster = 0.85;
  private currentMusic = 0.65;
  private currentSfx = 0.9;

  constructor() {
    this.prefetchAll();
  }

  private prefetchAll(): void {
    if (this.loadingStarted || typeof fetch === 'undefined') return;
    this.loadingStarted = true;
    (Object.keys(AUDIO_URLS) as AudioKey[]).forEach((key) => {
      fetch(AUDIO_URLS[key])
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((buf) => {
          if (!buf) return;
          this.rawData[key] = buf;
          if (this.ctx) {
            this.decodeKey(key);
          }
        })
        .catch(() => {
          // Ignore network errors silently
        });
    });
  }

  private decodeAllReady(): void {
    if (!this.ctx || this.decodingStarted) return;
    this.decodingStarted = true;
    (Object.keys(AUDIO_URLS) as AudioKey[]).forEach((key) => {
      this.decodeKey(key);
    });
  }

  private decodeKey(key: AudioKey): void {
    if (!this.ctx || this.buffers[key] || !this.rawData[key]) return;
    const copy = this.rawData[key]!.slice(0);
    this.ctx
      .decodeAudioData(copy)
      .then((decoded) => {
        this.buffers[key] = decoded;
        // If chase started before buffer finished decoding, start immediately
        if (key === 'chaseMusic' && this.isChasing) {
          this.startChaseMusic();
        }
      })
      .catch(() => {
        // Ignore decode failures silently
      });
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.masterGain.gain.value = this.currentMaster;
      this.musicGain.gain.value = this.currentMusic;
      this.sfxGain.gain.value = this.currentSfx;

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.decodeAllReady();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public applySettings(settings: GameSettings): void {
    this.currentMaster = settings.masterVolume;
    this.currentMusic = settings.musicVolume;
    this.currentSfx = settings.sfxVolume;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.masterGain?.gain.setTargetAtTime(this.currentMaster, now, 0.05);
    this.musicGain?.gain.setTargetAtTime(this.currentMusic, now, 0.05);
    this.sfxGain?.gain.setTargetAtTime(this.currentSfx, now, 0.05);
  }

  public updateAtmosphere(
    _teacherProximity: number,
    _tubeLightProximity: number,
    chasing: boolean,
    mutedScene: boolean
  ): void {
    if (mutedScene) {
      this.setChaseMode(false);
      return;
    }
    this.setChaseMode(chasing);
  }

  public setChaseMode(active: boolean): void {
    if (this.isChasing === active) return;
    this.isChasing = active;
    if (active) {
      this.startChaseMusic();
    } else {
      this.stopChaseMusic();
    }
  }

  private startChaseMusic(): void {
    if (!this.ctx || !this.musicGain) return;
    const buf = this.buffers.chaseMusic;
    if (!buf) {
      this.decodeKey('chaseMusic');
      return;
    }
    if (this.chaseSource) return;

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const g = this.ctx.createGain();
    const now = this.ctx.currentTime;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.88, now + 0.35);

    src.connect(g);
    g.connect(this.musicGain);
    src.start(now);

    this.chaseSource = src;
    this.chaseGain = g;
  }

  private stopChaseMusic(): void {
    const src = this.chaseSource;
    const g = this.chaseGain;
    this.chaseSource = null;
    this.chaseGain = null;
    if (!src || !g || !this.ctx) return;

    const now = this.ctx.currentTime;
    try {
      g.gain.cancelScheduledValues(now);
      g.gain.setValueAtTime(Math.max(0.001, g.gain.value), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      src.stop(now + 0.6);
    } catch {
      // Already stopped
    }
  }

  public playTeacherVoice(
    line: 'manual' | 'bahar',
    distance: number,
    pan: number,
    sameFloor: boolean,
    force = false
  ): boolean {
    if (!this.ctx || !this.sfxGain) return false;
    const key: AudioKey = line === 'manual' ? 'voiceManual' : 'voiceBahar';
    const buf = this.buffers[key];
    if (!buf) {
      this.decodeKey(key);
      return false;
    }

    const nowMs = performance.now();
    if (!force && nowMs - this.lastVoiceAt < 4500) return false;

    const maxDist = 28;
    const att = Math.pow(1 - Math.min(1, distance / maxDist), 1.05) * (sameFloor ? 1 : 0.62);
    if (!force && att < 0.14) return false;

    // Stop previous voice line cleanly so two lines never clash
    if (this.activeVoiceSource) {
      try {
        this.activeVoiceSource.stop();
      } catch {
        // ignore
      }
      this.activeVoiceSource = null;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const g = this.ctx.createGain();
    g.gain.value = force ? 1.0 : Math.min(1.0, Math.max(0.28, att * 1.15));

    if (this.ctx.createStereoPanner) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.88, Math.min(0.88, pan));
      src.connect(g);
      g.connect(panner);
      panner.connect(this.sfxGain);
    } else {
      src.connect(g);
      g.connect(this.sfxGain);
    }

    src.onended = () => {
      if (this.activeVoiceSource === src) {
        this.activeVoiceSource = null;
      }
    };

    src.start(this.ctx.currentTime);
    this.activeVoiceSource = src;
    this.lastVoiceAt = nowMs;
    return true;
  }

  public playCaptureSting(): void {
    if (!this.ctx || !this.sfxGain) return;
    const buf = this.buffers.scream;
    if (!buf) {
      this.decodeKey('scream');
      return;
    }

    // Cut teacher voice & chase music so scream hits sharply
    if (this.activeVoiceSource) {
      try {
        this.activeVoiceSource.stop();
      } catch {
        // ignore
      }
      this.activeVoiceSource = null;
    }
    if (this.activeScreamSource) {
      try {
        this.activeScreamSource.stop();
      } catch {
        // ignore
      }
      this.activeScreamSource = null;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const g = this.ctx.createGain();
    g.gain.value = 1.0;

    src.connect(g);
    g.connect(this.sfxGain);
    src.onended = () => {
      if (this.activeScreamSource === src) {
        this.activeScreamSource = null;
      }
    };

    src.start(this.ctx.currentTime);
    this.activeScreamSource = src;
  }

  // Removed synthetic sound effects (door creaks, footsteps, locker clanks, etc.)
  public playPlayerFootstep(_kind: 'walk' | 'sprint' | 'crouch'): void {}
  public playTeacherFootstep(_distance: number, _pan: number, _sameFloor: boolean): void {}
  public playNoiseTrapClatter(): void {}
  public playFloorCreak(): void {}
  public playFlashlightClick(_on: boolean): void {}
  public playDoorCreak(_open: boolean): void {}
  public playLockedRattle(): void {}
  public playLockerClank(): void {}
  public playPickup(): void {}
  public playDropClatter(): void {}
  public playCrowbarPry(): void {}
  public playBreakerClunk(): void {}
  public playChalkScrape(): void {}
  public playExamTick(_urgent: boolean): void {}
  public playDistantAmbienceSting(): void {}
  public playEndingChime(_type: 'escape' | 'submitted' | 'fail'): void {}

  public dispose(): void {
    this.stopChaseMusic();
    try {
      this.activeVoiceSource?.stop();
      this.activeScreamSource?.stop();
      this.ctx?.close();
    } catch {
      // ignore
    }
    this.activeVoiceSource = null;
    this.activeScreamSource = null;
    this.ctx = null;
  }
}
