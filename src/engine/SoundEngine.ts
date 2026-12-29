import { SkillNodeTier } from '../types/game';

export type MusicIntensity = 'normal' | 'intense' | 'boss';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private muted = false;
  private lastPlayed: Record<string, number> = {};

  // Procedural Grimdark Music state
  private musicActive = false;
  private musicPaused = false;
  private musicIntensity: MusicIntensity = 'normal';
  private musicInterval: number | null = null;
  private musicStep = 0;
  private droneOscs: OscillatorNode[] = [];
  private droneLfo: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;

  public init(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.46;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.2;
      this.musicGain.connect(this.masterGain);

      this.createNoiseBuffer();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.46, this.ctx.currentTime, 0.025);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  // ============================================================================
  // PROCEDURAL GRIMDARK INDUSTRIAL / GOTHIC WAR-DRUM MUSIC BED
  // ============================================================================

  public startMusic(): void {
    this.init();
    if (!this.ctx || !this.musicGain || this.musicActive) return;
    this.musicActive = true;
    this.musicPaused = false;
    this.musicStep = 0;

    const t = this.ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(t);
    this.musicGain.gain.setValueAtTime(0.001, t);
    this.musicGain.gain.linearRampToValueAtTime(0.22, t + 1.2);

    // Low dark cathedral industrial pedal drone (D1 + A1 + D2 detuned sawtooth through breathing LPF)
    const droneFilter = this.ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.setValueAtTime(165, t);
    droneFilter.Q.value = 2.4;

    const droneGain = this.ctx.createGain();
    droneGain.gain.setValueAtTime(0.22, t);
    droneFilter.connect(droneGain);
    droneGain.connect(this.musicGain);
    this.droneGain = droneGain;

    const lfo = this.ctx.createOscillator();
    const lfoDepth = this.ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.14, t);
    lfoDepth.gain.setValueAtTime(55, t);
    lfo.connect(lfoDepth);
    lfoDepth.connect(droneFilter.frequency);
    lfo.start(t);
    this.droneLfo = lfo;

    const droneFreqs = [36.71, 55.0, 73.42, 73.8]; // D1, A1, D2 slight detune
    this.droneOscs = droneFreqs.map((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(idx === 0 ? 0.45 : 0.16, t);
      osc.connect(g);
      g.connect(droneFilter);
      osc.start(t);
      return osc;
    });

    // Rhythmic grimdark war-drum & cathedral brass pulse sequencer (16th-step grid @ 270ms)
    this.musicInterval = window.setInterval(() => {
      if (!this.musicActive || this.musicPaused || this.muted || !this.ctx || !this.musicGain) {
        return;
      }
      if (this.ctx.state !== 'running') return;
      this.triggerMusicStep(this.musicStep);
      this.musicStep = (this.musicStep + 1) % 32;
    }, 265);
  }

  public setMusicIntensity(intensity: MusicIntensity): void {
    this.musicIntensity = intensity;
  }

  public setMusicPaused(paused: boolean): void {
    this.musicPaused = paused;
    if (!this.ctx || !this.musicGain || !this.musicActive) return;
    const t = this.ctx.currentTime;
    this.musicGain.gain.setTargetAtTime(paused ? 0.045 : 0.22, t, 0.08);
  }

  public stopMusic(): void {
    this.musicActive = false;
    this.musicPaused = false;
    if (this.musicInterval !== null) {
      clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
    for (const osc of this.droneOscs) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // Already stopped
      }
    }
    this.droneOscs = [];
    if (this.droneLfo) {
      try {
        this.droneLfo.stop();
        this.droneLfo.disconnect();
      } catch {
        // Already stopped
      }
      this.droneLfo = null;
    }
    if (this.droneGain) {
      try {
        this.droneGain.disconnect();
      } catch {
        // Already disconnected
      }
      this.droneGain = null;
    }
  }

  private triggerMusicStep(step: number): void {
    if (!this.ctx || !this.musicGain) return;
    const t = this.ctx.currentTime;
    const isBoss = this.musicIntensity === 'boss';
    const isIntense = this.musicIntensity === 'intense' || isBoss;

    // 1. Deep Imperial War-Drum Beat
    const beatInBar = step % 8;
    const playHeavyTom =
      beatInBar === 0 ||
      (beatInBar === 4 && isIntense) ||
      (isBoss && (beatInBar === 3 || beatInBar === 6));
    const playMidTom = beatInBar === 4 && !isIntense;

    if (playHeavyTom || playMidTom) {
      const tom = this.ctx.createOscillator();
      const tGain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      tom.type = 'triangle';
      const startF = playHeavyTom ? (beatInBar === 0 ? 96 : 84) : 112;
      tom.frequency.setValueAtTime(startF, t);
      tom.frequency.exponentialRampToValueAtTime(32, t + 0.22);

      filter.type = 'lowpass';
      filter.frequency.value = isBoss ? 260 : 200;

      const vol = playHeavyTom ? (isBoss ? 0.56 : 0.44) : 0.28;
      tGain.gain.setValueAtTime(0.001, t);
      tGain.gain.linearRampToValueAtTime(vol, t + 0.008);
      tGain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);

      tom.connect(filter);
      filter.connect(tGain);
      tGain.connect(this.musicGain);
      tom.start(t);
      tom.stop(t + 0.27);
    }

    // 2. Industrial Anvil / Metallic Percussion on off-beats during intense waves & bosses
    if (isIntense && (beatInBar === 2 || beatInBar === 6) && this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(isBoss ? 1450 : 1100, t);
      bp.Q.value = 3.2;

      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(isBoss ? 0.14 : 0.08, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);

      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.musicGain);
      noise.start(t, Math.random() * 0.4, 0.11);
    }

    // 3. Ominous Gothic Brass / Organ Chord Swell every 16 steps (D minor -> Bb/Eb tension on Boss!)
    if (step === 0 || step === 16) {
      const chord = isBoss
        ? step === 0
          ? [146.83, 174.61, 220.0] // Dm
          : [138.59, 164.81, 207.65] // C#m / grim semitone shift!
        : step === 0
          ? [146.83, 220.0] // Open Gothic D5 fifth
          : [116.54, 174.61]; // Bb5 somber cadence

      chord.forEach((freq) => {
        if (!this.ctx || !this.musicGain) return;
        const osc = this.ctx.createOscillator();
        const lp = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t);
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(isBoss ? 520 : 380, t);
        lp.frequency.linearRampToValueAtTime(220, t + 1.8);

        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(isBoss ? 0.11 : 0.075, t + 0.35);
        g.gain.exponentialRampToValueAtTime(0.001, t + 2.0);

        osc.connect(lp);
        lp.connect(g);
        g.connect(this.musicGain);
        osc.start(t);
        osc.stop(t + 2.05);
      });
    }
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 1.4;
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

  /** Heavy Warhammer 40k Bolter: 3-stage "THOOM-CLACK-CRACK" signature */
  public playBolterShot(heavy = false, siege = false): void {
    if (!this.canPlay('bolter', heavy ? 40 : 58) || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const jitter = 0.93 + Math.random() * 0.14;

    // 1. Deep heavy THOOM (sub-bass propellant ignition)
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = siege ? 'sawtooth' : 'triangle';
    sub.frequency.setValueAtTime((siege ? 132 : 182) * jitter, t);
    sub.frequency.exponentialRampToValueAtTime(siege ? 24 : 34, t + (siege ? 0.24 : 0.13));
    subGain.gain.setValueAtTime(siege ? 0.66 : 0.5, t);
    subGain.gain.exponentialRampToValueAtTime(0.001, t + (siege ? 0.26 : 0.14));
    sub.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(t);
    sub.stop(t + (siege ? 0.27 : 0.15));

    // 2. Crisp mechanical bolt-carrier metallic CLACK
    const clack = this.ctx.createOscillator();
    const clackGain = this.ctx.createGain();
    clack.type = 'square';
    clack.frequency.setValueAtTime(2250 * jitter, t);
    clack.frequency.exponentialRampToValueAtTime(580, t + 0.028);
    clackGain.gain.setValueAtTime(0.13, t);
    clackGain.gain.exponentialRampToValueAtTime(0.001, t + 0.032);
    clack.connect(clackGain);
    clackGain.connect(this.masterGain);
    clack.start(t);
    clack.stop(t + 0.036);

    // 3. Delayed rocket supersonic CRACK (16ms after initial thump)
    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime((siege ? 960 : 1950) * jitter, t + 0.016);
      filter.Q.value = 0.95;

      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.001, t);
      nGain.gain.setValueAtTime(siege ? 0.5 : 0.36, t + 0.016);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + (siege ? 0.22 : 0.12));

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.masterGain);
      noise.start(t, Math.random() * 0.4, 0.24);
    }
  }

  /** Metallic revving Chainsword roar with dual detuned sawtooth grit & steel scrape */
  public playChainswordSwing(heavy = false, whirlwind = false): void {
    if (!this.canPlay('chainsword', 76) || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const dur = whirlwind ? 0.38 : heavy ? 0.32 : 0.22;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'sawtooth';
    const base = heavy ? 68 : 98;
    osc1.frequency.setValueAtTime(base, t);
    osc1.frequency.exponentialRampToValueAtTime(whirlwind ? 245 : heavy ? 162 : 198, t + dur * 0.42);
    osc1.frequency.exponentialRampToValueAtTime(54, t + dur);

    osc2.frequency.setValueAtTime(base * 1.49, t);
    osc2.frequency.exponentialRampToValueAtTime((whirlwind ? 245 : 198) * 1.5, t + dur * 0.42);
    osc2.frequency.exponentialRampToValueAtTime(84, t + dur);

    // High-speed chain teeth rattle
    lfo.type = 'square';
    lfo.frequency.setValueAtTime(heavy ? 38 : 56, t);
    lfoGain.gain.value = 48;
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(whirlwind ? 1220 : 880, t);
    filter.Q.value = 1.5;

    gain.gain.setValueAtTime(0.01, t);
    gain.gain.linearRampToValueAtTime(whirlwind ? 0.4 : 0.3, t + 0.025);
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
      nFilter.frequency.setValueAtTime(1750, t);
      nFilter.frequency.exponentialRampToValueAtTime(580, t + dur);

      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.24, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + dur);

      noise.connect(nFilter);
      nFilter.connect(nGain);
      nGain.connect(this.masterGain);
      noise.start(t, Math.random() * 0.4, dur);
    }
  }

  /** Mk.VII Jump Pack rocket thruster ignition whoosh */
  public playJumpPackDash(): void {
    if (!this.canPlay('jumppackDash', 180) || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;

    // Thruster ignition bass kick
    const sub = this.ctx.createOscillator();
    const sGain = this.ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(165, t);
    sub.frequency.exponentialRampToValueAtTime(46, t + 0.24);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(480, t);
    sGain.gain.setValueAtTime(0.36, t);
    sGain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    sub.connect(lp);
    lp.connect(sGain);
    sGain.connect(this.masterGain);
    sub.start(t);
    sub.stop(t + 0.27);

    // Jet flame roar sweep
    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420, t);
      bp.frequency.exponentialRampToValueAtTime(2200, t + 0.08);
      bp.frequency.exponentialRampToValueAtTime(520, t + 0.28);
      bp.Q.value = 0.85;

      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.01, t);
      nGain.gain.linearRampToValueAtTime(0.45, t + 0.03);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);

      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.masterGain);
      noise.start(t, Math.random() * 0.3, 0.32);
    }
  }

  /** Heavy Ceramite Power-Armor Landing Slam shockwave */
  public playJumpPackSlam(): void {
    if (!this.canPlay('jumppackSlam', 150) || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;

    const thud = this.ctx.createOscillator();
    const tGain = this.ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(155, t);
    thud.frequency.exponentialRampToValueAtTime(24, t + 0.32);
    tGain.gain.setValueAtTime(0.62, t);
    tGain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    thud.connect(tGain);
    tGain.connect(this.masterGain);
    thud.start(t);
    thud.stop(t + 0.36);

    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1250, t);
      lp.frequency.exponentialRampToValueAtTime(140, t + 0.28);

      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.4, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);

      noise.connect(lp);
      lp.connect(nGain);
      nGain.connect(this.masterGain);
      noise.start(t, Math.random() * 0.2, 0.3);
    }
  }

  /** Class Ultimate Fanfare: Imperial Orbital Barrage vs Sanctified Bladestorm */
  public playUltimateActivate(isMelee: boolean): void {
    if (!this.canPlay('ultimate', 500) || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;

    // Heroic Grimdark Brass Chord (D minor power chord with bright fifth)
    const freqs = isMelee
      ? [146.83, 220.0, 293.66, 349.23, 440.0]
      : [110.0, 164.81, 220.0, 329.63, 440.0];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, t + idx * 0.03);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1800, t + idx * 0.03);
      filter.frequency.exponentialRampToValueAtTime(480, t + 0.95);

      gain.gain.setValueAtTime(0.001, t + idx * 0.03);
      gain.gain.linearRampToValueAtTime(0.16, t + idx * 0.03 + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 1.05);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t + idx * 0.03);
      osc.stop(t + 1.1);
    });

    if (isMelee) {
      this.playChainswordSwing(true, true);
    } else {
      // Orbital targeting lock-on chime
      const lock = this.ctx.createOscillator();
      const lGain = this.ctx.createGain();
      lock.type = 'triangle';
      lock.frequency.setValueAtTime(440, t);
      lock.frequency.exponentialRampToValueAtTime(1320, t + 0.35);
      lGain.gain.setValueAtTime(0.2, t);
      lGain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
      lock.connect(lGain);
      lGain.connect(this.masterGain);
      lock.start(t);
      lock.stop(t + 0.42);
    }
  }

  /** Terrifying Bio-Monstrous Tyranid Boss Roar + Seismic Sub-Bass Horn */
  public playBossRoar(isFinalBoss: boolean): void {
    if (!this.canPlay('bossRoar', 900) || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const dur = isFinalBoss ? 1.55 : 1.15;

    // 1. FM-modulated raspy Xenos Shriek / Growl
    const carrier = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    const shriekFilter = this.ctx.createBiquadFilter();
    const shriekGain = this.ctx.createGain();

    carrier.type = 'sawtooth';
    carrier.frequency.setValueAtTime(isFinalBoss ? 340 : 420, t);
    carrier.frequency.exponentialRampToValueAtTime(isFinalBoss ? 185 : 240, t + dur * 0.35);
    carrier.frequency.exponentialRampToValueAtTime(isFinalBoss ? 78 : 112, t + dur);

    mod.type = 'square';
    mod.frequency.setValueAtTime(isFinalBoss ? 34 : 44, t);
    modGain.gain.setValueAtTime(isFinalBoss ? 135 : 95, t);
    mod.connect(modGain);
    modGain.connect(carrier.frequency);

    shriekFilter.type = 'bandpass';
    shriekFilter.frequency.setValueAtTime(isFinalBoss ? 760 : 940, t);
    shriekFilter.frequency.exponentialRampToValueAtTime(280, t + dur);
    shriekFilter.Q.value = 1.9;

    shriekGain.gain.setValueAtTime(0.001, t);
    shriekGain.gain.linearRampToValueAtTime(isFinalBoss ? 0.38 : 0.28, t + 0.1);
    shriekGain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    carrier.connect(shriekFilter);
    shriekFilter.connect(shriekGain);
    shriekGain.connect(this.masterGain);
    carrier.start(t);
    mod.start(t);
    carrier.stop(t + dur + 0.05);
    mod.stop(t + dur + 0.05);

    // 2. Guttural Chitinous Hiss
    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1400, t);
      bp.frequency.exponentialRampToValueAtTime(420, t + dur);
      bp.Q.value = 1.4;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.001, t);
      nGain.gain.linearRampToValueAtTime(isFinalBoss ? 0.32 : 0.22, t + 0.12);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.masterGain);
      noise.start(t, 0, dur);
    }

    // 3. Seismic Sub-Bass Dread Rumble
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(isFinalBoss ? 68 : 82, t);
    sub.frequency.exponentialRampToValueAtTime(26, t + dur);
    subGain.gain.setValueAtTime(isFinalBoss ? 0.52 : 0.34, t);
    subGain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    sub.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(t);
    sub.stop(t + dur + 0.04);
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
    if (!this.canPlay(crit ? 'critHit' : 'hit', crit ? 42 : 38) || !this.ctx || !this.masterGain)
      return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = crit ? 'square' : 'triangle';
    const base = crit ? 820 : 280;
    osc.frequency.setValueAtTime(base * (0.92 + Math.random() * 0.16), t);
    osc.frequency.exponentialRampToValueAtTime(crit ? 260 : 92, t + (crit ? 0.08 : 0.06));
    gain.gain.setValueAtTime(crit ? 0.24 : 0.13, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + (crit ? 0.085 : 0.065));
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.09);

    // Extra meaty low-crunch thump on Critical Strikes!
    if (crit) {
      const crunch = this.ctx.createOscillator();
      const cGain = this.ctx.createGain();
      crunch.type = 'triangle';
      crunch.frequency.setValueAtTime(190, t);
      crunch.frequency.exponentialRampToValueAtTime(48, t + 0.08);
      cGain.gain.setValueAtTime(0.28, t);
      cGain.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
      crunch.connect(cGain);
      cGain.connect(this.masterGain);
      crunch.start(t);
      crunch.stop(t + 0.09);
    }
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
    const fundamental = 220;
    const partials: Array<[number, number, number]> = [
      [0.5, 0.22, 1.35],
      [1.0, 0.28, 1.15],
      [1.2, 0.16, 0.9],
      [2.0, 0.18, 0.8],
      [2.76, 0.11, 0.55],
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
      gain.gain.setValueAtTime(0.16, t + i * 0.035);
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
    this.stopMusic();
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
    this.stopMusic();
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
