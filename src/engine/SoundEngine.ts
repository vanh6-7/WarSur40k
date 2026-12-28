import { SkillNodeTier } from '../types/game';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private lastPlayed: Record<string, number> = {};

  public init(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.44;
      this.masterGain.connect(this.ctx.destination);
      this.createNoiseBuffer();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.44, this.ctx.currentTime, 0.02);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 1.2;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  private canPlay(key: string, cooldownMs: number): boolean {
    if (this.muted || !this.ctx || !this.masterGain) return false;
    const now = performance.now();
    const prev = this.lastPlayed[key] ?? 0;
    if (now - prev < cooldownMs) return false;
    this.lastPlayed[key] = now;
    return true;
  }

  /** Heavy Warhammer 40k Bolter: 3-stage "THUMP-CLACK-CRACK" signature */
  public playBolterShot(heavy = false, siege = false): void {
    if (!this.canPlay('bolter', heavy ? 42 : 64) || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.12;

    // 1. Deep heavy THUMP (sub-bass propellant ignition)
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = siege ? 'sawtooth' : 'triangle';
    sub.frequency.setValueAtTime((siege ? 125 : 162) * jitter, t);
    sub.frequency.exponentialRampToValueAtTime(siege ? 26 : 36, t + (siege ? 0.22 : 0.12));
    subGain.gain.setValueAtTime(siege ? 0.62 : 0.45, t);
    subGain.gain.exponentialRampToValueAtTime(0.001, t + (siege ? 0.24 : 0.13));
    sub.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(t);
    sub.stop(t + (siege ? 0.25 : 0.14));

    // 2. Crisp mechanical bolt-carrier metallic CLACK
    const clack = this.ctx.createOscillator();
    const clackGain = this.ctx.createGain();
    clack.type = 'square';
    clack.frequency.setValueAtTime(2150 * jitter, t);
    clack.frequency.exponentialRampToValueAtTime(620, t + 0.025);
    clackGain.gain.setValueAtTime(0.11, t);
    clackGain.gain.exponentialRampToValueAtTime(0.001, t + 0.028);
    clack.connect(clackGain);
    clackGain.connect(this.masterGain);
    clack.start(t);
    clack.stop(t + 0.032);

    // 3. Delayed rocket supersonic CRACK (20ms after initial thump)
    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime((siege ? 920 : 1850) * jitter, t + 0.018);
      filter.Q.value = 1.0;

      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.001, t);
      nGain.gain.setValueAtTime(siege ? 0.46 : 0.32, t + 0.018);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + (siege ? 0.2 : 0.11));

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.masterGain);
      noise.start(t, Math.random() * 0.4, 0.22);
    }
  }

  /** Metallic revving Chainsword roar with dual detuned sawtooth grit & steel scrape */
  public playChainswordSwing(heavy = false, whirlwind = false): void {
    if (!this.canPlay('chainsword', 82) || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const dur = whirlwind ? 0.36 : heavy ? 0.3 : 0.21;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'sawtooth';
    const base = heavy ? 72 : 104;
    osc1.frequency.setValueAtTime(base, t);
    osc1.frequency.exponentialRampToValueAtTime(whirlwind ? 225 : heavy ? 150 : 185, t + dur * 0.45);
    osc1.frequency.exponentialRampToValueAtTime(58, t + dur);

    osc2.frequency.setValueAtTime(base * 1.49, t);
    osc2.frequency.exponentialRampToValueAtTime((whirlwind ? 225 : 185) * 1.5, t + dur * 0.45);
    osc2.frequency.exponentialRampToValueAtTime(88, t + dur);

    // High-speed chain teeth rattle
    lfo.type = 'square';
    lfo.frequency.setValueAtTime(heavy ? 36 : 52, t);
    lfoGain.gain.value = 42;
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(whirlwind ? 1100 : 820, t);
    filter.Q.value = 1.6;

    gain.gain.setValueAtTime(0.01, t);
    gain.gain.linearRampToValueAtTime(whirlwind ? 0.36 : 0.26, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc1.start(t);
    osc2.start(t);
    lfo.start(t);
    osc1.stop(t + dur + 0.02);
    osc2.stop(t + dur + 0.02);
    lfo.stop(t + dur + 0.02);

    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const nFilter = this.ctx.createBiquadFilter();
      nFilter.type = 'highpass';
      nFilter.frequency.setValueAtTime(1650, t);
      nFilter.frequency.exponentialRampToValueAtTime(620, t + dur);

      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.2, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + dur);

      noise.connect(nFilter);
      nFilter.connect(nGain);
      nGain.connect(this.masterGain);
      noise.start(t, Math.random() * 0.4, dur);
    }
  }

  public playExplosion(scale = 1): void {
    const cooldown = scale > 1.3 ? 52 : 68;
    if (!this.canPlay('explosion', cooldown) || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const dur = Math.min(0.68, 0.22 + scale * 0.17);

    const osc = this.ctx.createOscillator();
    const oGain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118 / Math.sqrt(scale), t);
    osc.frequency.exponentialRampToValueAtTime(20, t + dur);
    oGain.gain.setValueAtTime(Math.min(0.65, 0.36 * scale), t);
    oGain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(oGain);
    oGain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);

    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1450 * scale, t);
      filter.frequency.exponentialRampToValueAtTime(150, t + dur);

      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(Math.min(0.55, 0.32 * scale), t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + dur);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.masterGain);
      noise.start(t, Math.random() * 0.3, dur);
    }
  }

  public playEnemyHit(crit = false): void {
    if (!this.canPlay('hit', 38) || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = crit ? 'square' : 'triangle';
    const base = crit ? 720 : 280;
    osc.frequency.setValueAtTime(base * (0.92 + Math.random() * 0.16), t);
    osc.frequency.exponentialRampToValueAtTime(crit ? 280 : 92, t + 0.06);
    gain.gain.setValueAtTime(crit ? 0.19 : 0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.07);
  }

  public playEnemyDeath(isBoss = false): void {
    if (!this.canPlay(isBoss ? 'bossDeath' : 'death', isBoss ? 0 : 58) || !this.ctx || !this.masterGain)
      return;
    const t = this.ctx.currentTime;
    if (isBoss) {
      this.playExplosion(2.3);
    }
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(isBoss ? 190 : 440 + Math.random() * 140, t);
    osc.frequency.exponentialRampToValueAtTime(isBoss ? 34 : 105, t + (isBoss ? 0.8 : 0.13));
    gain.gain.setValueAtTime(isBoss ? 0.44 : 0.13, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + (isBoss ? 0.82 : 0.14));
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + (isBoss ? 0.85 : 0.15));
  }

  public playXpPickup(combo = 0): void {
    if (!this.canPlay('xp', 32) || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const notes = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
    const freq = notes[Math.min(notes.length - 1, combo % notes.length)];
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.12, t + 0.07);
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  public playHeal(): void {
    if (!this.canPlay('heal', 120) || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    [440, 659.25].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + idx * 0.06);
      gain.gain.setValueAtTime(0.18, t + idx * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.06 + 0.18);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t + idx * 0.06);
      osc.stop(t + idx * 0.06 + 0.2);
    });
  }

  /** Heavy Ceramite Armor Impact Clang (metallic partial clank + low thud) */
  public playPlayerHit(): void {
    if (!this.canPlay('playerHit', 140) || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;

    // Low chest thud
    const thud = this.ctx.createOscillator();
    const tGain = this.ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(140, t);
    thud.frequency.exponentialRampToValueAtTime(42, t + 0.16);
    tGain.gain.setValueAtTime(0.36, t);
    tGain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    thud.connect(tGain);
    tGain.connect(this.masterGain);
    thud.start(t);
    thud.stop(t + 0.19);

    // Inharmonic metallic armor clank
    [435, 692, 1140].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const m = this.ctx.createOscillator();
      const mGain = this.ctx.createGain();
      m.type = 'square';
      m.frequency.setValueAtTime(freq, t);
      m.frequency.exponentialRampToValueAtTime(freq * 0.88, t + 0.11);
      mGain.gain.setValueAtTime(0.12 / (idx + 1), t);
      mGain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      m.connect(mGain);
      mGain.connect(this.masterGain);
      m.start(t);
      m.stop(t + 0.13);
    });
  }

  /** Solemn Gothic Cathedral Bell Toll on Level Up (true bell overtone ratios) */
  public playLevelUp(): void {
    if (!this.canPlay('levelup', 260) || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const fundamental = 220; // Deep cathedral A3
    const partials: Array<[number, number, number]> = [
      [0.5, 0.22, 1.35], // Hum sub-octave
      [1.0, 0.28, 1.15], // Prime strike
      [1.2, 0.16, 0.9], // Minor third Gothic tierce!
      [2.0, 0.18, 0.8], // Nominal octave
      [2.76, 0.11, 0.55], // Metallic bell shimmer
    ];

    partials.forEach(([ratio, vol, decay]) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(fundamental * ratio, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + decay);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + decay + 0.05);
    });
  }

  /** Crisp forged-iron UI latch click when selecting a skill node */
  public playUiClick(): void {
    if (!this.canPlay('uiClick', 40) || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(980, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.035);
    gain.gain.setValueAtTime(0.11, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.045);
  }

  /** Tactile wax-seal latch + resonant brass chord when allocating a skill node */
  public playSkillUnlock(tier: SkillNodeTier): void {
    if (!this.canPlay('skill', 75) || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;

    // Tactile iron lock click
    const click = this.ctx.createOscillator();
    const cGain = this.ctx.createGain();
    click.type = 'square';
    click.frequency.setValueAtTime(1450, t);
    click.frequency.exponentialRampToValueAtTime(260, t + 0.04);
    cGain.gain.setValueAtTime(0.14, t);
    cGain.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
    click.connect(cGain);
    cGain.connect(this.masterGain);
    click.start(t);
    click.stop(t + 0.05);

    const chord =
      tier === 'keystone'
        ? [146.83, 220, 293.66, 440, 587.33]
        : tier === 'notable'
          ? [293.66, 440, 587.33]
          : [392, 523.25];

    chord.forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = tier === 'keystone' ? 'sawtooth' : 'triangle';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = tier === 'keystone' ? 1600 : 2400;

      osc.frequency.setValueAtTime(f, t + i * 0.035);
      gain.gain.setValueAtTime(tier === 'keystone' ? 0.16 : 0.16, t + i * 0.035);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        t + i * 0.035 + (tier === 'keystone' ? 0.9 : 0.4)
      );

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t + i * 0.035);
      osc.stop(t + i * 0.035 + 0.95);
    });
  }

  public playBossHorn(subtle = false): void {
    if (!this.canPlay(subtle ? 'mutationHorn' : 'bossHorn', subtle ? 900 : 1500) || !this.ctx || !this.masterGain)
      return;
    const t = this.ctx.currentTime;
    const freqs = subtle ? [61.74, 92.5, 123.47] : [73.42, 110.0, 146.83];
    const peakGain = subtle ? 0.14 : 0.24;
    const dur = subtle ? 1.1 : 1.4;
    freqs.forEach((f) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.linearRampToValueAtTime(f * 0.94, t + dur - 0.05);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(subtle ? 360 : 520, t);
      gain.gain.setValueAtTime(0.01, t);
      gain.gain.linearRampToValueAtTime(peakGain, t + 0.18);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    });
  }

  public playLaserZap(): void {
    if (!this.canPlay('laser', 70) || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1180 + Math.random() * 180, t);
    osc.frequency.exponentialRampToValueAtTime(240, t + 0.09);
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  public playLightningArc(): void {
    if (!this.canPlay('lightning', 75) || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1600, t);
    osc.frequency.exponentialRampToValueAtTime(320, t + 0.07);
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.085);
  }

  public playOrbitalStrike(): void {
    if (!this.canPlay('orbital', 250) || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    this.playExplosion(2.1);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.55);
    gain.gain.setValueAtTime(0.32, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.58);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.6);
  }

  public playShieldAbsorb(): void {
    if (!this.canPlay('shield', 110) || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(740, t);
    osc.frequency.exponentialRampToValueAtTime(1120, t + 0.14);
    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.17);
  }

  public playVictory(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const notes = [293.66, 369.99, 440, 587.33];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + idx * 0.11);
      gain.gain.setValueAtTime(0.22, t + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.11 + 0.85);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t + idx * 0.11);
      osc.stop(t + idx * 0.11 + 0.9);
    });
  }

  public playDefeat(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const notes = [220, 196, 164.81, 130.81];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 600;
      osc.frequency.setValueAtTime(f, t + idx * 0.16);
      gain.gain.setValueAtTime(0.18, t + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.16 + 0.6);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t + idx * 0.16);
      osc.stop(t + idx * 0.16 + 0.65);
    });
  }
}

export const soundEngine = new SoundEngine();
