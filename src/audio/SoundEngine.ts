import { CHARACTER_VOICE_BLIPS } from '../data/displayMeta';
import type { Faction } from '../engine/types';

export type BgmTheme = 'none' | 'menu' | 'combat' | 'boss';

/**
 * 3-Layer Combat SFX Synthesizer + Built-in Tactical Pulse Sequencer (MusicDirector).
 * Zero external audio dependency in v0.1-M3, with independent SFX and BGM volume + Ultimate ducking.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private bgmGain: GainNode | null = null;
  private muted = false;
  private bgmMuted = false;
  private sfxVolume = 0.65;
  private bgmVolume = 0.36;

  private activeTheme: BgmTheme = 'none';
  private stepTimer: number | null = null;
  private stepIndex = 0;

  // Title Screen ambient Pylon drone + subtle clockwork tick
  private titleDroneOscA: OscillatorNode | null = null;
  private titleDroneOscB: OscillatorNode | null = null;
  private titleDroneGain: GainNode | null = null;
  private titleTickTimer: number | null = null;

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncBgmGain();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setBgmMuted(muted: boolean): void {
    this.bgmMuted = muted;
    this.syncBgmGain();
  }

  public setVolume(volume: number): void {
    this.sfxVolume = Math.min(1, Math.max(0, volume));
  }

  public setBgmVolume(volume: number): void {
    this.bgmVolume = Math.min(1, Math.max(0, volume));
    this.syncBgmGain();
  }

  public getVolume(): number {
    return this.sfxVolume;
  }

  private ensureContext(forBgm = false): AudioContext | null {
    if (this.muted) return null;
    if (forBgm && (this.bgmMuted || this.bgmVolume <= 0)) return null;
    if (!forBgm && this.sfxVolume <= 0) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = this.effectiveBgmGain();
      this.bgmGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private effectiveBgmGain(): number {
    return this.muted || this.bgmMuted ? 0.0001 : Math.max(0.0001, this.bgmVolume * 0.42);
  }

  private syncBgmGain(): void {
    if (!this.ctx || !this.bgmGain) return;
    this.bgmGain.gain.setTargetAtTime(this.effectiveBgmGain(), this.ctx.currentTime, 0.06);
  }

  /**
   * Ducks BGM cleanly during Ultimate Cut-Ins so the sting and impact hit hard.
   */
  public duckBgm(durationMs = 750): void {
    if (!this.ctx || !this.bgmGain) return;
    const now = this.ctx.currentTime;
    const normal = this.effectiveBgmGain();
    this.bgmGain.gain.cancelScheduledValues(now);
    this.bgmGain.gain.setTargetAtTime(normal * 0.18, now, 0.03);
    this.bgmGain.gain.setTargetAtTime(normal, now + durationMs / 1000, 0.15);
  }

  public setMusicTheme(theme: BgmTheme): void {
    if (theme === 'none') {
      this.stopTitleAmbience();
    }
    if (this.activeTheme === theme) return;
    this.activeTheme = theme;
    if (this.stepTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
    if (theme === 'none' || typeof window === 'undefined') return;

    this.stepIndex = 0;
    const bpm = theme === 'menu' ? 92 : theme === 'boss' ? 148 : 134;
    const stepMs = Math.round((60 / bpm / 2) * 1000); // 8th-note tactical pulse

    this.stepTimer = window.setInterval(() => {
      this.playSequencerStep();
    }, stepMs);
  }

  private playSequencerStep(): void {
    if (this.activeTheme === 'none') return;
    const ctx = this.ensureContext(true);
    if (!ctx || !this.bgmGain || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const step = this.stepIndex % 16;
    this.stepIndex += 1;

    if (this.activeTheme === 'menu') {
      // Meridian Dusk: calm atmospheric minor arpeggio + deep sub pad
      const arp = [220, 261.63, 329.63, 392, 329.63, 261.63, 246.94, 293.66];
      if (step % 2 === 0) {
        this.bgmNote(ctx, 'triangle', arp[(step / 2) % arp.length], 0.28, 0.18, now);
      }
      if (step % 8 === 0) {
        this.bgmNote(ctx, 'sine', step === 0 ? 110 : 98, 1.1, 0.25, now);
      }
      return;
    }

    // Combat (134 BPM) & Boss (148 BPM): driving tactical bass ostinato + rhythmic pulse + motif
    const bassPattern =
      this.activeTheme === 'boss'
        ? [73.42, 73.42, 87.31, 73.42, 98.0, 73.42, 110.0, 82.41]
        : [82.41, 82.41, 98.0, 82.41, 110.0, 98.0, 73.42, 82.41];
    const leadPattern =
      this.activeTheme === 'boss'
        ? [293.66, 0, 349.23, 329.63, 440, 0, 392, 349.23]
        : [329.63, 0, 392, 440, 0, 392, 293.66, 0];

    // Tight bass pulse on every 8th note
    this.bgmNote(
      ctx,
      'sawtooth',
      bassPattern[step % bassPattern.length],
      0.14,
      step % 2 === 0 ? 0.22 : 0.12,
      now,
      460,
    );

    // Kick-like sub transient on beats 0, 4, 8, 12
    if (step % 4 === 0) {
      this.bgmNote(ctx, 'sine', 95, 0.11, 0.34, now, undefined, 42);
    }

    // Crisp synth / liturgical bell lead motif
    const leadFreq = leadPattern[step % leadPattern.length];
    if (leadFreq > 0 && step >= 4) {
      this.bgmNote(
        ctx,
        this.activeTheme === 'boss' ? 'triangle' : 'sine',
        leadFreq,
        0.18,
        0.15,
        now,
      );
    }
  }

  private bgmNote(
    ctx: AudioContext,
    type: OscillatorType,
    freq: number,
    duration: number,
    gainLevel: number,
    startTime: number,
    lowpassHz?: number,
    endFreq?: number,
  ): void {
    if (!this.bgmGain) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), startTime + duration);
    }

    amp.gain.setValueAtTime(0.0001, startTime);
    amp.gain.linearRampToValueAtTime(gainLevel, startTime + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    if (lowpassHz) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(lowpassHz, startTime);
      osc.connect(filter);
      filter.connect(amp);
    } else {
      osc.connect(amp);
    }
    amp.connect(this.bgmGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private tone(params: {
    type: OscillatorType;
    startFreq: number;
    endFreq?: number;
    duration: number;
    gain: number;
    delay?: number;
  }): void {
    const ctx = this.ensureContext(false);
    if (!ctx) return;

    const now = ctx.currentTime + (params.delay ?? 0);
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = params.type;
    osc.frequency.setValueAtTime(params.startFreq, now);
    if (params.endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, params.endFreq),
        now + params.duration,
      );
    }

    const peak = params.gain * this.sfxVolume;
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(peak, now + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + params.duration);

    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + params.duration + 0.02);
  }

  private noiseBurst(duration: number, gain: number, highpassHz = 1200, delay = 0): void {
    const ctx = this.ensureContext(false);
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.exp((-i / sampleCount) * 4.2);
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(highpassHz, now);

    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain * this.sfxVolume, now);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(amp);
    amp.connect(ctx.destination);
    src.start(now);
  }

  public playUiClick(): void {
    this.tone({ type: 'triangle', startFreq: 860, endFreq: 560, duration: 0.05, gain: 0.14 });
  }

  public playUiConfirm(): void {
    this.tone({ type: 'triangle', startFreq: 580, endFreq: 960, duration: 0.08, gain: 0.16 });
    this.tone({ type: 'sine', startFreq: 1160, duration: 0.07, gain: 0.09, delay: 0.03 });
  }

  public playUiError(): void {
    this.tone({ type: 'sawtooth', startFreq: 190, endFreq: 115, duration: 0.13, gain: 0.15 });
  }

  // 3-Layer Faction Cast (Sub Weight + Mid Body + High Character)
  public playCast(faction: Faction, isUltimate = false): void {
    if (faction === 'axiom') {
      this.tone({ type: 'sine', startFreq: 90, endFreq: 48, duration: 0.14, gain: 0.2 });
      this.tone({
        type: 'sine',
        startFreq: isUltimate ? 480 : 680,
        endFreq: isUltimate ? 1920 : 1360,
        duration: isUltimate ? 0.28 : 0.14,
        gain: isUltimate ? 0.22 : 0.15,
      });
      this.noiseBurst(0.09, 0.14, 2400, 0.02);
    } else {
      this.tone({ type: 'sine', startFreq: 75, endFreq: 44, duration: 0.22, gain: 0.22 });
      this.tone({
        type: 'sawtooth',
        startFreq: isUltimate ? 220 : 293.66,
        endFreq: isUltimate ? 330 : 261.63,
        duration: isUltimate ? 0.34 : 0.18,
        gain: isUltimate ? 0.16 : 0.11,
      });
      this.tone({
        type: 'sine',
        startFreq: isUltimate ? 880 : 659.25,
        endFreq: 523.25,
        duration: isUltimate ? 0.38 : 0.22,
        gain: 0.14,
        delay: 0.03,
      });
    }
  }

  public playUltimateSting(faction: Faction): void {
    this.duckBgm(820);
    const base = faction === 'axiom' ? 392 : 293.66;
    this.tone({ type: 'sine', startFreq: 110, endFreq: 46, duration: 0.34, gain: 0.3 });
    this.tone({ type: 'triangle', startFreq: base, endFreq: base * 2, duration: 0.36, gain: 0.24 });
    this.tone({
      type: 'sine',
      startFreq: base * 1.5,
      endFreq: base * 3,
      duration: 0.38,
      gain: 0.18,
      delay: 0.05,
    });
    this.noiseBurst(0.24, 0.16, 2000, 0.04);
  }

  public playSubHitTick(stepIndex: number): void {
    this.tone({
      type: 'triangle',
      startFreq: 160 + stepIndex * 35,
      endFreq: 55,
      duration: 0.075,
      gain: 0.18,
    });
    this.noiseBurst(0.05, 0.14, 1500);
  }

  public playImpact(isCrit: boolean, shieldBroken: boolean, isTrueDamage = false): void {
    // Sub weight + punch body + high snap
    this.tone({
      type: 'sine',
      startFreq: isCrit ? 120 : 92,
      endFreq: 36,
      duration: isCrit ? 0.22 : 0.14,
      gain: isCrit ? 0.38 : 0.26,
    });
    this.tone({
      type: 'triangle',
      startFreq: isCrit ? 340 : 210,
      endFreq: 68,
      duration: 0.13,
      gain: isCrit ? 0.24 : 0.16,
    });
    this.noiseBurst(isCrit ? 0.16 : 0.09, isCrit ? 0.28 : 0.17, isTrueDamage ? 2400 : 1000);

    if (shieldBroken) {
      this.tone({ type: 'triangle', startFreq: 1580, endFreq: 720, duration: 0.22, gain: 0.2 });
      this.tone({
        type: 'sine',
        startFreq: 2380,
        endFreq: 1240,
        duration: 0.24,
        gain: 0.16,
        delay: 0.03,
      });
    }
  }

  public playReaction(reaction: 'crossphase_fracture' | 'crossphase_collapse'): void {
    this.tone({ type: 'sine', startFreq: 105, endFreq: 38, duration: 0.28, gain: 0.34 });
    if (reaction === 'crossphase_fracture') {
      this.tone({ type: 'triangle', startFreq: 1720, endFreq: 480, duration: 0.28, gain: 0.24 });
      this.noiseBurst(0.22, 0.24, 2800, 0.02);
    } else {
      this.tone({ type: 'sawtooth', startFreq: 175, endFreq: 82, duration: 0.32, gain: 0.22 });
      this.tone({
        type: 'sine',
        startFreq: 523.25,
        endFreq: 783.99,
        duration: 0.28,
        gain: 0.2,
        delay: 0.04,
      });
    }
  }

  public playHeal(): void {
    this.tone({ type: 'sine', startFreq: 523.25, endFreq: 659.25, duration: 0.16, gain: 0.15 });
    this.tone({
      type: 'sine',
      startFreq: 659.25,
      endFreq: 783.99,
      duration: 0.2,
      gain: 0.14,
      delay: 0.08,
    });
  }

  public playShield(): void {
    this.tone({ type: 'triangle', startFreq: 320, endFreq: 640, duration: 0.18, gain: 0.17 });
    this.tone({
      type: 'sine',
      startFreq: 640,
      endFreq: 960,
      duration: 0.14,
      gain: 0.13,
      delay: 0.06,
    });
  }

  public playStatus(isDebuff: boolean): void {
    if (isDebuff) {
      this.tone({ type: 'sawtooth', startFreq: 280, endFreq: 160, duration: 0.15, gain: 0.14 });
    } else {
      this.tone({ type: 'sine', startFreq: 440, endFreq: 660, duration: 0.14, gain: 0.13 });
    }
  }

  public playDefeatUnit(): void {
    this.tone({ type: 'sawtooth', startFreq: 220, endFreq: 52, duration: 0.34, gain: 0.22 });
    this.noiseBurst(0.22, 0.18, 600);
  }

  public playVictory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      this.tone({ type: 'triangle', startFreq: freq, duration: 0.28, gain: 0.2, delay: i * 0.09 });
    });
  }

  public playDefeat(): void {
    const notes = [392, 349.23, 311.13, 261.63];
    notes.forEach((freq, i) => {
      this.tone({ type: 'sawtooth', startFreq: freq, duration: 0.3, gain: 0.15, delay: i * 0.12 });
    });
  }

  /** Crisp precision mechanical switch for Axiom UI interactions. */
  public playAxiomClick(): void {
    this.tone({ type: 'square', startFreq: 960, endFreq: 680, duration: 0.032, gain: 0.085 });
    this.tone({ type: 'triangle', startFreq: 1480, endFreq: 1180, duration: 0.025, gain: 0.06, delay: 0.01 });
  }

  /** Muted bronze/wood cadence click for Rite UI interactions. */
  public playRiteClick(): void {
    this.tone({ type: 'sine', startFreq: 350, endFreq: 265, duration: 0.068, gain: 0.12 });
    this.tone({ type: 'triangle', startFreq: 680, endFreq: 510, duration: 0.045, gain: 0.055, delay: 0.008 });
  }

  /** Brass bead clack for the 5-bead Abacus-Rosary SP rail. */
  public playSpBeadClack(gain = true): void {
    this.tone({
      type: 'triangle',
      startFreq: gain ? 680 : 490,
      endFreq: gain ? 960 : 350,
      duration: 0.048,
      gain: 0.11,
    });
  }

  /** Lock chime when an Ultimate fills to full charge. */
  public playUltimateReadyChime(faction: Faction = 'axiom'): void {
    if (faction === 'axiom') {
      this.tone({ type: 'triangle', startFreq: 587.3, endFreq: 880, duration: 0.14, gain: 0.13 });
      this.tone({ type: 'sine', startFreq: 1174.7, endFreq: 1318.5, duration: 0.16, gain: 0.09, delay: 0.06 });
    } else {
      this.tone({ type: 'sine', startFreq: 440, endFreq: 659.3, duration: 0.18, gain: 0.14 });
      this.tone({ type: 'triangle', startFreq: 880, endFreq: 987.8, duration: 0.18, gain: 0.09, delay: 0.07 });
    }
  }

  /** Soft pale Crossphase seam sweep between screens. */
  public playSeamWipe(): void {
    this.tone({ type: 'sine', startFreq: 280, endFreq: 560, duration: 0.16, gain: 0.08 });
    this.tone({ type: 'triangle', startFreq: 560, endFreq: 420, duration: 0.14, gain: 0.05, delay: 0.08 });
  }

  /** Subtle character-specific dialogue blip during 3D cutscenes. */
  public playDialogueBlip(characterId: string): void {
    const profile = CHARACTER_VOICE_BLIPS[characterId] ?? CHARACTER_VOICE_BLIPS.comms;
    const jitter = 0.96 + Math.random() * 0.08;
    this.tone({
      type: profile.type,
      startFreq: profile.freq * jitter,
      endFreq: profile.freq * jitter * 0.94,
      duration: profile.duration,
      gain: 0.05,
    });
  }

  /**
   * Eerie synthesized sequence for the <= 4s "Cincin Waktu yang Pecah" Title Intro:
   *  - 0.00s: 6-Pylon low ominous drone awakens
   *  - 1.25s: One harmonic tone (Pylon 3) abruptly cuts out
   *  - 1.65s: Fractured snap + distant hollow Rite bronze bell
   *  - 2.15s: Diagonal Seam fracture shear
   * Returns a cancel function to silence remaining nodes if skipped or unmounted.
   */
  public playTitleIntroSequence(reduceFlash = false): () => void {
    const ctx = this.ensureContext(false);
    if (!ctx) return () => {};

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(Math.max(0.0001, this.sfxVolume * 0.52), now);
    master.connect(ctx.destination);

    const activeOscs: OscillatorNode[] = [];
    const activeTimers: number[] = [];

    const spawnVoice = (
      type: OscillatorType,
      freq: number,
      startOffset: number,
      stopOffset: number,
      peakGain: number,
      endFreq?: number,
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      if (endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(22, endFreq), now + stopOffset);
      }
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.linearRampToValueAtTime(peakGain, now + startOffset + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + stopOffset);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now + startOffset);
      osc.stop(now + stopOffset + 0.04);
      activeOscs.push(osc);
    };

    // 1. Deep 6-Pylon sub-bass + eerie fifth drone
    spawnVoice('sine', 55, 0.0, 3.6, 0.36);
    spawnVoice('triangle', 82.41, 0.04, 3.4, 0.16);
    spawnVoice('sine', 110, 0.08, 3.2, 0.14);
    // 2. The 3rd Pylon harmonic note that drops dead abruptly at 1.25s
    spawnVoice('sine', 277.18, 0.05, 1.25, 0.15, 255);

    // 3. Distant hollow Rite bronze bell & fracture crack around 1.60s - 2.15s
    spawnVoice('sine', 196, 1.62, 3.3, 0.18, 192);
    spawnVoice('triangle', 293.66, 1.64, 2.95, 0.09, 286);

    if (typeof window !== 'undefined') {
      activeTimers.push(
        window.setTimeout(() => {
          this.tone({ type: 'sawtooth', startFreq: 185, endFreq: 48, duration: 0.34, gain: 0.22 });
          this.noiseBurst(0.24, reduceFlash ? 0.1 : 0.2, 1800);
        }, 1620),
      );
      activeTimers.push(
        window.setTimeout(() => {
          this.tone({ type: 'triangle', startFreq: 1320, endFreq: 380, duration: 0.32, gain: reduceFlash ? 0.1 : 0.18 });
          this.noiseBurst(0.2, reduceFlash ? 0.08 : 0.16, 2600);
        }, 2120),
      );
    }

    return () => {
      for (const timerId of activeTimers) {
        window.clearTimeout(timerId);
      }
      try {
        const t = ctx.currentTime;
        master.gain.cancelScheduledValues(t);
        master.gain.setTargetAtTime(0.0001, t, 0.04);
        for (const osc of activeOscs) {
          try {
            osc.stop(t + 0.12);
          } catch {
            // Already stopped
          }
        }
      } catch {
        // Context closed
      }
    };
  }

  /** Resonant pull & fracture pass-through sweep when entering Campaign (~0.8s). */
  public playTitleEnterTransition(): void {
    this.tone({ type: 'sine', startFreq: 68, endFreq: 165, duration: 0.62, gain: 0.28 });
    this.tone({ type: 'triangle', startFreq: 220, endFreq: 440, duration: 0.54, gain: 0.15, delay: 0.08 });
    this.noiseBurst(0.32, 0.14, 1400, 0.18);
  }

  /** Ultra-subtle jammed clock escapement tick for Pylon 3 events. */
  public playTitleTimeStutter(): void {
    this.tone({ type: 'square', startFreq: 720, endFreq: 420, duration: 0.022, gain: 0.026 });
  }

  /** Occasional distant hollow bronze parish bell for the Title Screen Rite skyline. */
  public playTitleDistantBell(): void {
    this.tone({ type: 'sine', startFreq: 196, endFreq: 193, duration: 1.55, gain: 0.055 });
    this.tone({ type: 'triangle', startFreq: 293.66, endFreq: 289, duration: 1.15, gain: 0.024, delay: 0.02 });
  }

  /**
   * Starts soft layered Title Screen ambience (low Pylon hum + subtle clockwork tick).
   * Respects muted, bgmMuted, bgmVolume, and sfxVolume cleanly.
   */
  public startTitleAmbience(): void {
    if (typeof window === 'undefined') return;
    if (this.titleDroneGain || this.titleTickTimer !== null) return;

    const ctx = this.ensureContext(true);
    if (ctx && this.bgmGain) {
      const now = ctx.currentTime;
      const droneGain = ctx.createGain();
      droneGain.gain.setValueAtTime(0.0001, now);
      droneGain.gain.linearRampToValueAtTime(0.18, now + 1.2);
      droneGain.connect(this.bgmGain);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(165, now);
      filter.connect(droneGain);

      const oscA = ctx.createOscillator();
      oscA.type = 'sine';
      oscA.frequency.setValueAtTime(55, now);
      oscA.connect(filter);
      oscA.start(now);

      const oscB = ctx.createOscillator();
      oscB.type = 'triangle';
      oscB.frequency.setValueAtTime(82.41, now);
      const gainB = ctx.createGain();
      gainB.gain.setValueAtTime(0.32, now);
      oscB.connect(gainB);
      gainB.connect(filter);
      oscB.start(now);

      this.titleDroneOscA = oscA;
      this.titleDroneOscB = oscB;
      this.titleDroneGain = droneGain;
    }

    // Subtle soft clockwork tick every ~1.35s (strictly quiet & follows sfxVolume/muted)
    let tickToggle = false;
    this.titleTickTimer = window.setInterval(() => {
      if (this.muted || this.sfxVolume <= 0) return;
      tickToggle = !tickToggle;
      this.tone({
        type: 'triangle',
        startFreq: tickToggle ? 920 : 760,
        endFreq: tickToggle ? 640 : 540,
        duration: 0.018,
        gain: 0.016,
      });
    }, 1350);
  }

  public stopTitleAmbience(): void {
    if (this.titleTickTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.titleTickTimer);
      this.titleTickTimer = null;
    }
    if (this.ctx && this.titleDroneGain) {
      try {
        const now = this.ctx.currentTime;
        this.titleDroneGain.gain.cancelScheduledValues(now);
        this.titleDroneGain.gain.setTargetAtTime(0.0001, now, 0.08);
        this.titleDroneOscA?.stop(now + 0.2);
        this.titleDroneOscB?.stop(now + 0.2);
      } catch {
        // Ignore already stopped nodes
      }
    }
    this.titleDroneOscA = null;
    this.titleDroneOscB = null;
    this.titleDroneGain = null;
  }
}

export const soundEngine = new SoundEngine();
