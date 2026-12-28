import {
  CharacterConfig,
  ComputedPlayerStats,
  DamageGroup,
  EnemyKind,
  HudSnapshot,
  MapConfig,
  MutationBannerInfo,
  PacingMode,
  SkillTreeConfig,
  WeaponConfig,
} from '../types/game';
import { computePlayerStats } from './SkillTreeCalc';
import { EVOLUTION_BALANCE, EvolutionSystem } from './EvolutionSystem';
import { ParticleSystem } from './ParticleSystem';
import { soundEngine } from './SoundEngine';
import {
  drawPickup,
  drawSpaceMarine,
  drawTyranid,
  renderMapTerrain,
} from './SpriteRenderer';

interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  contactDamage: number;
  xpValue: number;
  hitFlash: number;
  bleedStacks: number;
  bleedTimer: number;
  bleedTickAccum: number;
  slowTimer: number;
  stunTimer: number;
  shootCooldown: number;
  // Evolution & Synapse state
  isSynapseChampion: boolean;
  synapseBuffed: boolean;
  timeSinceDamaged: number;
  adrenalTriggered: boolean;
  adrenalTimer: number;
  // Special attack / boss state machine
  attackState: 'idle' | 'windup_charge' | 'charging' | 'windup_cone' | 'windup_slam' | 'windup_barrage';
  attackTimer: number;
  attackCooldown: number;
  attackDirX: number;
  attackDirY: number;
  attackPatternIndex: number;
  comboChainLeft: number;
  bossPhase: 1 | 2;
  escort70Triggered: boolean;
  escort35Triggered: boolean;
  isMiniBoss: boolean;
  isFinalBoss: boolean;
  animOffset: number;
  facingLeft: boolean;
}

interface PlayerProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  damage: number;
  isCrit: boolean;
  life: number;
  maxLife: number;
  pierceLeft: number;
  ricochetLeft: number;
  explosionRadius: number;
  hitIds: Set<number>;
  kind: 'bolt' | 'saw_wave';
  siege: boolean;
  heavy: boolean;
  plasma: boolean;
  canSplit: boolean;
  damageGroup: DamageGroup;
}

interface EnemyProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
  color: string;
}

interface HazardZone {
  x: number;
  y: number;
  radius: number;
  dps: number;
  life: number;
  maxLife: number;
  tickAccum: number;
  kind: 'acid' | 'fire' | 'blood_fire' | 'consecrated';
}

/** Enemy Acidic Hemolymph death pool (telegraphed before arming!) */
interface EnemyAcidPool {
  x: number;
  y: number;
  radius: number;
  life: number;
  armDelay: number;
  maxLife: number;
  damagePerHit: number;
}

/** Telegraphed ground attacks for Mini-Bosses, Bosses, and Mycetic Spore Crashes */
interface GroundTelegraph {
  id: number;
  kind: 'lane' | 'circle' | 'cone';
  x: number;
  y: number;
  angle: number;
  length: number;
  width: number;
  radius: number;
  arc: number;
  timer: number;
  duration: number;
  ownerId?: number;
  color: string;
  onComplete?: () => void;
}

interface SporeCrashEvent {
  x: number;
  y: number;
  radius: number;
  timer: number;
  duration: number;
}

interface OrbitalStrike {
  x: number;
  y: number;
  radius: number;
  damage: number;
  timer: number;
  maxDelay: number;
}

interface TarantulaTurret {
  x: number;
  y: number;
  angle: number;
  life: number;
  maxLife: number;
  fireCooldown: number;
}

interface LobbedGrenade {
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  t: number;
  duration: number;
  damage: number;
  radius: number;
}

interface EchoSlash {
  x: number;
  y: number;
  angle: number;
  arc: number;
  radius: number;
  damage: number;
  delay: number;
  whirlwind: boolean;
  fiery: boolean;
}

interface PickupEntity {
  x: number;
  y: number;
  kind: 'xp_small' | 'xp_relic' | 'med_blood';
  value: number;
  magnetized: boolean;
}

export interface GameEngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onVictory: (snapshot: HudSnapshot) => void;
  onDefeat: (snapshot: HudSnapshot) => void;
  onLevelUp?: (level: number, skillPoints: number) => void;
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private map: MapConfig;
  private character: CharacterConfig;
  private weapon: WeaponConfig;
  private skillTree: SkillTreeConfig;
  private callbacks: GameEngineCallbacks;
  private paceScale: number;

  private allocatedNodes: Set<string>;
  private stats: ComputedPlayerStats;
  private evolution: EvolutionSystem;
  private particles = new ParticleSystem();

  private rafId: number | null = null;
  private lastFrameTime = 0;
  private paused = false;
  private ended = false;
  private animTime = 0;
  private elapsedSec = 0;
  private hudThrottleAccum = 0;

  // Player state
  private px = 0;
  private py = 0;
  private hp = 130;
  private shield = 0;
  private shieldRegenDelay = 0;
  private facingAngle = 0;
  private isMoving = false;
  private hitFlash = 0;
  private invulnTimer = 0;
  private attackCooldown = 0;
  private attackRecoil = 0;
  private shotCounter = 0;
  private swingCounter = 0;
  private thornsCooldown = 0;
  private lifestealKillCounter = 0;
  private isFiringRecently = 0;

  // Dynamic Buffs & Visual Ability Timers
  private bannerBuffTimer = 0;
  private bannerCooldown = 5;
  private orbitalCooldown = 4.5;
  private turretCooldown = 5.5;
  private servoCooldowns: number[] = [];
  private haloPulseAccum = 0;
  private thrusterTrailAccum = 0;
  private dreadnoughtStompTimer = 2.2;
  private meteorSlamTimer = 4;
  private fragGrenadeTimer = 3.2;
  private goldenWardTimer = 3.5;
  private consecratedTimer = 3;
  private orbitBladeHitCooldowns = new Map<number, number>();
  private momentumStacks = 0;
  private momentumTimer = 0;
  private deathCompanySurgeTimer = 0;
  private lockedTarget: EnemyEntity | null = null;

  // Progression
  private level = 1;
  private xp = 0;
  private xpToNext = 14;
  private skillPoints = 2;
  private kills = 0;
  private damageDealt = 0;
  private xpCombo = 0;
  private xpComboTimer = 0;

  // Wave, Evolution, Mini-Boss & Boss
  private currentWaveIdx = 0;
  private spawnTimer = 0;
  private waveBreatherTimer = 0;
  private synapseChampionTimer = 14;
  private spawnedMiniBossWaves = new Set<number>();
  private miniBossEntityId: number | null = null;
  private miniBossName = '';
  private bossSpawned = false;
  private bossEntityId: number | null = null;
  private waveAnnouncement: string | null = null;
  private waveAnnouncementTimer = 0;
  private mutationBanner: MutationBannerInfo | null = null;
  private mutationBannerTimer = 0;

  // Environmental Mechanics (Macragge Spore Crash & Polar Squall + Shadow in the Warp)
  private sporeCrashTimer = 24;
  private polarSquallCooldown = 45;
  private polarSquallActiveTimer = 0;
  private polarSquallIntensity = 0;
  private shadowWarpIntensity = 0;

  // Entities
  private nextEntityId = 1;
  private nextTelegraphId = 1;
  private enemies: EnemyEntity[] = [];
  private projectiles: PlayerProjectile[] = [];
  private enemyProjectiles: EnemyProjectile[] = [];
  private hazards: HazardZone[] = [];
  private enemyAcidPools: EnemyAcidPool[] = [];
  private telegraphs: GroundTelegraph[] = [];
  private sporeCrashes: SporeCrashEvent[] = [];
  private orbitalStrikes: OrbitalStrike[] = [];
  private turrets: TarantulaTurret[] = [];
  private grenades: LobbedGrenade[] = [];
  private echoSlashes: EchoSlash[] = [];
  private pickups: PickupEntity[] = [];

  // Input & Camera
  private keys = new Set<string>();
  private mouseX = 0;
  private mouseY = 0;
  private isManualAim = false;
  private camX = 0;
  private camY = 0;

  constructor(
    canvas: HTMLCanvasElement,
    map: MapConfig,
    character: CharacterConfig,
    weapon: WeaponConfig,
    skillTree: SkillTreeConfig,
    initialAllocated: Set<string>,
    callbacks: GameEngineCallbacks,
    pacingMode: PacingMode = 'standard'
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not acquire 2D canvas context.');
    }
    this.ctx = context;
    this.map = map;
    this.character = character;
    this.weapon = weapon;
    this.skillTree = skillTree;
    this.callbacks = callbacks;
    this.paceScale = pacingMode === 'blitz' ? 0.5 : 1.0;

    this.allocatedNodes = new Set(initialAllocated);
    this.stats = computePlayerStats(character, weapon, skillTree, this.allocatedNodes);
    this.evolution = new EvolutionSystem({
      factionMechanic: map.factionMechanic,
      maxMutations: map.maxMutations,
      mutationIntervalSec: map.mutationIntervalSec,
      firstTriggerSec: 150,
      paceScale: this.paceScale,
    });

    this.hp = this.stats.maxHp;
    this.shield = this.stats.rosariusShieldMax;
    this.sporeCrashTimer = 22 * (pacingMode === 'blitz' ? 0.85 : 1);
    this.polarSquallCooldown = 45 * (pacingMode === 'blitz' ? 0.8 : 1);

    this.bindInput();
    this.handleResize();
    const firstWave = this.map.waves[0];
    this.showAnnouncement(
      `${firstWave?.actTitle ?? 'Act I'} · ${firstWave?.title ?? 'Vanguard Brood'}`
    );
    this.emitHud();
  }

  // === SMOOTH CONTINUOUS SCALING CURVES ===
  private getNormalizedMinutes(): number {
    return this.elapsedSec / this.paceScale / 60;
  }

  private getEnemyHpScale(): number {
    const m = this.getNormalizedMinutes();
    return 1 + 0.22 * m + 0.042 * m * m;
  }

  private getEnemySpeedScale(): number {
    const m = this.getNormalizedMinutes();
    return Math.min(1.28, 1 + 0.025 * m);
  }

  private getEnemyDamageScale(): number {
    const m = this.getNormalizedMinutes();
    return 1 + 0.075 * m;
  }

  /** Strict 92% base player moveSpeed soft cap for normal enemy pursuit */
  private getMaxNormalEnemySpeed(): number {
    return this.character.baseStats.moveSpeed * 0.92;
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      code === 'KeyW' ||
      code === 'KeyA' ||
      code === 'KeyS' ||
      code === 'KeyD' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      this.keys.add(code);
    }
    if (code === 'KeyM') {
      this.toggleManualAim();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleMouseMove = (e: MouseEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    this.mouseX = e.clientX - rect.left;
    this.mouseY = e.clientY - rect.top;
  };

  private handleBlur = (): void => {
    this.keys.clear();
  };

  private handleResize = (): void => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  private bindInput(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('blur', this.handleBlur);
    window.addEventListener('resize', this.handleResize);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('resize', this.handleResize);
  }

  public start(): void {
    if (this.rafId !== null) return;
    this.lastFrameTime = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastFrameTime) / 1000;
      this.lastFrameTime = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      if (!this.paused && !this.ended) {
        this.update(dt);
      }
      this.render();

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.keys.clear();
    } else {
      this.lastFrameTime = performance.now();
    }
  }

  public toggleManualAim(): void {
    this.isManualAim = !this.isManualAim;
    this.emitHud();
  }

  public applySkillAllocation(newAllocated: Set<string>, remainingPoints: number): void {
    const prevMaxHp = this.stats.maxHp;
    const prevShieldMax = this.stats.rosariusShieldMax;
    this.allocatedNodes = new Set(newAllocated);
    this.skillPoints = remainingPoints;
    this.stats = computePlayerStats(
      this.character,
      this.weapon,
      this.skillTree,
      this.allocatedNodes
    );

    const hpDiff = this.stats.maxHp - prevMaxHp;
    if (hpDiff > 0) {
      this.hp = Math.min(this.stats.maxHp, this.hp + hpDiff);
    } else if (this.hp > this.stats.maxHp) {
      this.hp = this.stats.maxHp;
    }

    const shieldDiff = this.stats.rosariusShieldMax - prevShieldMax;
    if (shieldDiff > 0) {
      this.shield = Math.min(this.stats.rosariusShieldMax, this.shield + shieldDiff);
    }
    this.emitHud();
  }

  public getSnapshot(): HudSnapshot {
    const wave = this.map.waves[this.currentWaveIdx] ?? this.map.waves[0];
    const boss =
      this.bossEntityId !== null
        ? this.enemies.find((e) => e.id === this.bossEntityId)
        : undefined;
    const miniBoss =
      this.miniBossEntityId !== null
        ? this.enemies.find((e) => e.id === this.miniBossEntityId)
        : undefined;

    let synapseCount = 0;
    for (const e of this.enemies) {
      if (e.hp > 0 && e.isSynapseChampion) synapseCount++;
    }

    let envAlert: string | null = null;
    if (this.polarSquallActiveTimer > 0) {
      envAlert = 'Polar Squall · Visibility Reduced';
    } else if (wave?.shadowInTheWarp && this.map.hasShadowInTheWarp) {
      envAlert = 'Shadow in the Warp';
    }

    return {
      hp: Math.ceil(this.hp),
      maxHp: this.stats.maxHp,
      shield: Math.ceil(this.shield),
      maxShield: this.stats.rosariusShieldMax,
      armor: this.stats.armor,
      level: this.level,
      xp: this.xp,
      xpToNext: this.xpToNext,
      skillPoints: this.skillPoints,
      allocatedCount: Math.max(0, this.allocatedNodes.size - 1),
      kills: this.kills,
      elapsedSec: this.elapsedSec,
      durationSec: Math.round(this.map.durationSec * this.paceScale),
      actNumber: wave?.actNumber ?? 1,
      actTitle: wave?.actTitle ?? 'Act I · Vanguard Contact',
      waveNumber: wave?.waveNumber ?? 1,
      waveTitle: wave?.title ?? 'Vanguard Brood',
      waveAnnouncement: this.waveAnnouncementTimer > 0 ? this.waveAnnouncement : null,
      activeMutations: this.evolution.getActiveMutations(),
      mutationBanner: this.mutationBannerTimer > 0 ? this.mutationBanner : null,
      environmentAlert: envAlert,
      synapseChampionsAlive: synapseCount,
      miniBossActive: Boolean(miniBoss),
      miniBossName: this.miniBossName,
      miniBossHp: miniBoss ? Math.max(0, Math.ceil(miniBoss.hp)) : 0,
      miniBossMaxHp: miniBoss ? miniBoss.maxHp : 1,
      bossActive: Boolean(boss),
      bossName: this.map.bossName,
      bossHp: boss ? Math.max(0, Math.ceil(boss.hp)) : 0,
      bossMaxHp: boss ? boss.maxHp : 1,
      bossPhase: boss ? boss.bossPhase : 1,
      damageDealt: Math.round(this.damageDealt),
      isManualAim: this.isManualAim,
    };
  }

  private emitHud(): void {
    this.callbacks.onHudUpdate(this.getSnapshot());
  }

  private showAnnouncement(text: string): void {
    this.waveAnnouncement = text;
    this.waveAnnouncementTimer = 3.6;
  }

  private getEffectiveAttackSpeed(): number {
    let mult = 1;
    if (this.bannerBuffTimer > 0) mult += 0.3;
    if (this.stats.momentumFrenzy && this.momentumStacks > 0) {
      mult += this.momentumStacks * 0.05;
    }
    if (this.stats.lastStandFury && this.hp / this.stats.maxHp <= 0.55) {
      mult += 0.45;
    }
    if (this.deathCompanySurgeTimer > 0) {
      mult += 0.45;
    }
    return this.stats.attacksPerSecond * mult;
  }

  private getEffectiveDamage(): number {
    let mult = 1;
    if (this.stats.lastStandFury && this.hp / this.stats.maxHp <= 0.55) {
      mult += 0.3;
    }
    if (this.deathCompanySurgeTimer > 0) {
      mult += 1.2;
    }
    return this.stats.damage * mult;
  }

  private update(dt: number): void {
    this.animTime += dt;
    this.elapsedSec += dt;

    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.attackRecoil > 0) this.attackRecoil = Math.max(0, this.attackRecoil - dt * 5.2);
    if (this.thornsCooldown > 0) this.thornsCooldown = Math.max(0, this.thornsCooldown - dt);
    if (this.isFiringRecently > 0) this.isFiringRecently = Math.max(0, this.isFiringRecently - dt);
    if (this.bannerBuffTimer > 0) this.bannerBuffTimer = Math.max(0, this.bannerBuffTimer - dt);
    if (this.waveBreatherTimer > 0) this.waveBreatherTimer = Math.max(0, this.waveBreatherTimer - dt);
    if (this.deathCompanySurgeTimer > 0) {
      this.deathCompanySurgeTimer = Math.max(0, this.deathCompanySurgeTimer - dt);
    }
    if (this.momentumTimer > 0) {
      this.momentumTimer -= dt;
      if (this.momentumTimer <= 0) this.momentumStacks = 0;
    }
    if (this.waveAnnouncementTimer > 0) {
      this.waveAnnouncementTimer = Math.max(0, this.waveAnnouncementTimer - dt);
    }
    if (this.mutationBannerTimer > 0) {
      this.mutationBannerTimer = Math.max(0, this.mutationBannerTimer - dt);
    }
    if (this.xpComboTimer > 0) {
      this.xpComboTimer -= dt;
      if (this.xpComboTimer <= 0) this.xpCombo = 0;
    }

    // Passive HP Regeneration & Rosarius Shield Recharge
    if (this.stats.hpRegenPerSec > 0 && this.hp < this.stats.maxHp) {
      const cap = this.stats.deathCompanyKeystone ? this.stats.maxHp * 0.6 : this.stats.maxHp;
      if (this.hp < cap) {
        this.hp = Math.min(cap, this.hp + this.stats.hpRegenPerSec * dt);
      }
    }
    if (this.stats.rosariusShieldMax > 0) {
      if (this.shieldRegenDelay > 0) {
        this.shieldRegenDelay -= dt;
      } else if (this.shield < this.stats.rosariusShieldMax) {
        this.shield = Math.min(this.stats.rosariusShieldMax, this.shield + 14 * dt);
      }
    }

    this.updateHiveEvolution();
    this.updateEnvironmentMechanics(dt);
    this.updatePlayerMovement(dt);
    this.updateWavesAndSpawning(dt);
    this.updateWeaponAttack(dt);
    this.updateSpecialAbilities(dt);
    this.updateEchoSlashes(dt);
    this.updateProjectiles(dt);
    this.updateOrbitalStrikes(dt);
    this.updateTurrets(dt);
    this.updateGrenades(dt);
    this.updateHazards(dt);
    this.updateEnemyAcidPools(dt);
    this.updateTelegraphs(dt);
    this.updateSporeCrashes(dt);
    this.updateEnemies(dt);
    this.updateEnemyProjectiles(dt);
    this.updatePickups(dt);
    this.particles.update(dt);

    // Smooth camera tracking
    this.camX += (this.px - this.camX) * Math.min(1, dt * 8.5);
    this.camY += (this.py - this.camY) * Math.min(1, dt * 8.5);

    this.hudThrottleAccum += dt;
    if (this.hudThrottleAccum >= 0.08) {
      this.hudThrottleAccum = 0;
      this.emitHud();
    }
  }

  private updateHiveEvolution(): void {
    const unlocked = this.evolution.update(this.elapsedSec);
    if (!unlocked) return;

    soundEngine.playBossHorn(true);
    this.particles.addShake(4.2);
    this.mutationBanner = {
      title: `HIVE MIND ADAPTATION · ${unlocked.name.toUpperCase()}`,
      subtitle: unlocked.description,
      category: unlocked.category,
      color: unlocked.color,
    };
    this.mutationBannerTimer = 4.6;

    // Immediately spawn a Synapse Champion when Apex Synapse Brood first activates
    if (unlocked.id === 'apex_synapse_brood') {
      this.spawnSynapseChampion();
      this.synapseChampionTimer = 28 * this.paceScale;
    }

    this.emitHud();
  }

  private updateEnvironmentMechanics(dt: number): void {
    const activeWave = this.map.waves[this.currentWaveIdx];
    const targetShadow =
      activeWave?.shadowInTheWarp && this.map.hasShadowInTheWarp ? 1 : 0;
    this.shadowWarpIntensity += (targetShadow - this.shadowWarpIntensity) * Math.min(1, dt * 0.9);

    // Macragge: Polar Squall (~every 45s for 6s)
    if (this.map.hasPolarSquall) {
      if (this.polarSquallActiveTimer > 0) {
        this.polarSquallActiveTimer = Math.max(0, this.polarSquallActiveTimer - dt);
        this.polarSquallIntensity = Math.min(1, this.polarSquallIntensity + dt * 1.4);
      } else {
        this.polarSquallIntensity = Math.max(0, this.polarSquallIntensity - dt * 1.1);
        this.polarSquallCooldown -= dt;
        if (this.polarSquallCooldown <= 0) {
          this.polarSquallActiveTimer = 6.0;
          this.polarSquallCooldown = 45;
        }
      }
    }

    // Macragge: Mycetic Spore Crash (~every 22-30s)
    if (this.map.hasSporeCrash) {
      this.sporeCrashTimer -= dt;
      if (this.sporeCrashTimer <= 0) {
        this.sporeCrashTimer = 22 + Math.random() * 8;
        const count = (activeWave?.actNumber ?? 1) >= 3 ? 2 : 1;
        for (let i = 0; i < count; i++) {
          const ang = Math.random() * Math.PI * 2;
          const dist = 135 + Math.random() * 195;
          this.sporeCrashes.push({
            x: this.px + Math.cos(ang) * dist,
            y: this.py + Math.sin(ang) * dist,
            radius: 86,
            timer: 0,
            duration: 1.2,
          });
        }
      }
    }
  }

  private updateSporeCrashes(dt: number): void {
    for (let i = this.sporeCrashes.length - 1; i >= 0; i--) {
      const sc = this.sporeCrashes[i];
      sc.timer += dt;
      if (sc.timer >= sc.duration) {
        // Detonate Mycetic Spore! Damages BOTH enemies (rewarding kiting!) and player if inside
        this.particles.spawnExplosion(sc.x, sc.y, sc.radius, 'acid');
        this.particles.spawnExplosion(sc.x, sc.y, sc.radius * 0.65, 'fire');
        soundEngine.playExplosion(1.6);
        this.particles.addShake(8.5);

        // Friendly-fire hazard against xenos caught in drop pod blast!
        const podDmgToEnemies = 115 * this.getEnemyHpScale();
        for (const e of this.enemies) {
          if (e.hp <= 0) continue;
          if (Math.hypot(e.x - sc.x, e.y - sc.y) <= sc.radius + e.radius) {
            this.damageEnemy(
              e,
              podDmgToEnemies,
              'explosion',
              Math.atan2(e.y - sc.y, e.x - sc.x),
              180,
              'explosive_fire',
              false
            );
          }
        }

        // Player damage if caught inside landing ring
        if (Math.hypot(this.px - sc.x, this.py - sc.y) <= sc.radius + 12) {
          this.damagePlayer(Math.round(18 * this.getEnemyDamageScale()));
        }

        // Hatch 2 Tyranids from ruptured spore pod
        const act = this.map.waves[this.currentWaveIdx]?.actNumber ?? 1;
        const hatchKinds: EnemyKind[] =
          act >= 3 ? ['hormagaunt', 'genestealer'] : ['hormagaunt', 'hormagaunt'];
        for (let h = 0; h < hatchKinds.length; h++) {
          const ha = h * Math.PI + Math.random();
          const hx = sc.x + Math.cos(ha) * 26;
          const hy = sc.y + Math.sin(ha) * 26;
          this.enemies.push(this.createEnemy(hatchKinds[h], hx, hy));
        }

        this.sporeCrashes.splice(i, 1);
      }
    }
  }

  private updateTelegraphs(dt: number): void {
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const tg = this.telegraphs[i];
      tg.timer += dt;
      if (tg.ownerId !== undefined) {
        const owner = this.enemies.find((e) => e.id === tg.ownerId && e.hp > 0);
        if (!owner) {
          this.telegraphs.splice(i, 1);
          continue;
        }
        if (tg.kind === 'lane' || tg.kind === 'cone') {
          tg.x = owner.x;
          tg.y = owner.y;
        }
      }
      if (tg.timer >= tg.duration) {
        tg.onComplete?.();
        this.telegraphs.splice(i, 1);
      }
    }
  }

  private updateEnemyAcidPools(dt: number): void {
    for (let i = this.enemyAcidPools.length - 1; i >= 0; i--) {
      const pool = this.enemyAcidPools[i];
      pool.life += dt;
      if (pool.life >= pool.maxLife) {
        this.enemyAcidPools.splice(i, 1);
        continue;
      }
      if (pool.life >= pool.armDelay) {
        if (Math.hypot(this.px - pool.x, this.py - pool.y) <= pool.radius + 10) {
          this.damagePlayer(pool.damagePerHit);
        }
      }
    }
  }

  private updatePlayerMovement(dt: number): void {
    let dx = 0;
    let dy = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) dy -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) dy += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) dx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) dx += 1;

    this.isMoving = dx !== 0 || dy !== 0;
    if (this.isMoving) {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
      let moveMult = this.isFiringRecently > 0 ? this.stats.firingMoveSpeedMultiplier : 1;
      if (this.stats.momentumFrenzy && this.momentumStacks > 0) {
        moveMult += this.momentumStacks * 0.05;
      }
      const spd = this.stats.moveSpeed * moveMult;
      this.px += dx * spd * dt;
      this.py += dy * spd * dt;

      if (this.stats.momentumFrenzy && this.momentumStacks >= 2 && Math.random() < 0.45) {
        this.particles.particles.push({
          x: this.px + (Math.random() - 0.5) * 14,
          y: this.py + 8,
          vx: -dx * 50,
          vy: -dy * 50,
          size: 3,
          color: '#fde047',
          alpha: 0.85,
          life: 0,
          maxLife: 0.2,
          drag: 0.9,
          shape: 'spark',
          rotation: Math.atan2(dy, dx),
        });
      }

      if (this.stats.jumpPackThruster || this.stats.jetExhaustFire || this.stats.sanguineTrail) {
        this.thrusterTrailAccum += dt;
        const interval = this.stats.sanguineTrail ? 0.32 : 0.42;
        if (this.thrusterTrailAccum >= interval) {
          this.thrusterTrailAccum = 0;
          const isBlood = this.stats.sanguineTrail && !this.stats.jetExhaustFire;
          this.spawnHazard(
            this.px - dx * 18,
            this.py - dy * 18,
            34,
            this.stats.damage * 0.65 * this.stats.summonDamageMult,
            2.4,
            isBlood ? 'blood_fire' : 'fire'
          );
        }
      }
    }

    const nearest = this.findNearestEnemy(this.px, this.py, this.stats.range * 1.4);
    this.lockedTarget = nearest;
    if (this.isManualAim) {
      const viewW = window.innerWidth;
      const viewH = window.innerHeight;
      const worldMouseX = this.camX - viewW / 2 + this.mouseX;
      const worldMouseY = this.camY - viewH / 2 + this.mouseY;
      this.facingAngle = Math.atan2(worldMouseY - this.py, worldMouseX - this.px);
    } else if (nearest) {
      this.facingAngle = Math.atan2(nearest.y - this.py, nearest.x - this.px);
    } else if (this.isMoving) {
      this.facingAngle = Math.atan2(dy, dx);
    }
  }

  private updateSpecialAbilities(dt: number): void {
    const cdMult = this.stats.summonCooldownMult;
    const dmgMult = this.stats.summonDamageMult;

    // 1. SERVO-SKULLS
    if (this.stats.servoSkullCount > 0) {
      while (this.servoCooldowns.length < this.stats.servoSkullCount) {
        this.servoCooldowns.push(Math.random() * 0.4);
      }
      for (let i = 0; i < this.stats.servoSkullCount; i++) {
        this.servoCooldowns[i] -= dt;
        if (this.servoCooldowns[i] <= 0) {
          const orbitAng = this.animTime * 2.1 + (i * Math.PI * 2) / this.stats.servoSkullCount;
          const sx = this.px + Math.cos(orbitAng) * 52;
          const sy = this.py + Math.sin(orbitAng) * 52 - 10;
          const target = this.findNearestEnemy(sx, sy, 360);
          if (target) {
            this.servoCooldowns[i] = Math.max(0.28, 0.92 * cdMult);
            const skullDmg = Math.max(12, this.stats.damage * 0.72 * dmgMult);
            this.particles.spawnBeam(sx, sy, target.x, target.y, 4.5, '#ef4444', '#fef08a', 0.14);
            soundEngine.playLaserZap();
            this.damageEnemy(
              target,
              skullDmg,
              'normal',
              Math.atan2(target.y - sy, target.x - sx),
              45,
              'summon_orbital'
            );
          } else {
            this.servoCooldowns[i] = 0.25;
          }
        }
      }
    }

    // 2. ORBITAL LANCE STRIKE
    if (this.stats.orbitalStrikeLevel > 0) {
      this.orbitalCooldown -= dt;
      if (this.orbitalCooldown <= 0 && this.enemies.length > 0) {
        const baseCd = Math.max(3.2, (8.6 - (this.stats.orbitalStrikeLevel - 1) * 1.4) * cdMult);
        this.orbitalCooldown = baseCd;
        const target = this.findNearestEnemy(this.px, this.py, 460) ?? this.enemies[0];
        if (target) {
          this.orbitalStrikes.push({
            x: target.x,
            y: target.y,
            radius: 135 + this.stats.orbitalStrikeLevel * 18,
            damage: this.stats.damage * (2.6 + this.stats.orbitalStrikeLevel * 0.85) * dmgMult,
            timer: 0,
            maxDelay: 0.85,
          });
        }
      }
    }

    // 3. TARANTULA SENTRY TURRET
    if (this.stats.tarantulaTurret) {
      this.turretCooldown -= dt;
      if (this.turretCooldown <= 0) {
        this.turretCooldown = Math.max(5.5, 11.5 * cdMult);
        if (this.turrets.length >= 3) this.turrets.shift();
        this.turrets.push({
          x: this.px + (Math.random() - 0.5) * 40,
          y: this.py + (Math.random() - 0.5) * 40,
          angle: this.facingAngle,
          life: 0,
          maxLife: 10.5,
          fireCooldown: 0.2,
        });
        this.particles.shockwaves.push({
          x: this.px,
          y: this.py,
          radius: 10,
          maxRadius: 65,
          color: '#f0c975',
          lineWidth: 3,
          life: 0,
          maxLife: 0.28,
        });
      }
    }

    // 4. IRON HALO AURA
    if (this.stats.ironHaloAura) {
      this.haloPulseAccum += dt;
      if (this.haloPulseAccum >= 0.45) {
        this.haloPulseAccum = 0;
        const haloR = 112;
        for (const e of this.enemies) {
          if (e.hp <= 0) continue;
          if (Math.hypot(e.x - this.px, e.y - this.py) <= haloR + e.radius) {
            e.slowTimer = 0.7;
            this.damageEnemy(
              e,
              this.stats.damage * 0.34 * dmgMult,
              'explosion',
              0,
              0,
              'summon_orbital'
            );
          }
        }
      }
    }

    // 5. BANNER OF MACRAGGE PULSE
    if (this.stats.bannerOfMacragge) {
      this.bannerCooldown -= dt;
      if (this.bannerCooldown <= 0) {
        this.bannerCooldown = Math.max(3.5, 6.2 * cdMult);
        this.bannerBuffTimer = 3.2;
        this.triggerExplosion(
          this.px,
          this.py,
          155,
          this.stats.damage * 0.8 * dmgMult,
          'holy',
          undefined,
          'summon_orbital'
        );
      }
    }

    // 6. DREADNOUGHT SEISMIC STOMP
    if (this.stats.dreadnoughtKeystone) {
      this.dreadnoughtStompTimer -= dt;
      if (this.dreadnoughtStompTimer <= 0) {
        this.dreadnoughtStompTimer = 2.4;
        this.triggerExplosion(this.px, this.py, 140, this.stats.damage * 1.45, 'fire');
      }
    }

    // 7. JUMP-PACK METEOR SLAM
    if (this.stats.meteorSlamLevel > 0) {
      this.meteorSlamTimer -= dt;
      if (this.meteorSlamTimer <= 0) {
        this.meteorSlamTimer = Math.max(2.1, 5.4 * cdMult);
        const slamR = 135 + this.stats.meteorSlamLevel * 22;
        const slamDmg = this.stats.damage * (1.8 + this.stats.meteorSlamLevel * 0.6) * dmgMult;
        this.triggerExplosion(this.px, this.py, slamR, slamDmg, 'fire');
        this.spawnHazard(this.px, this.py, slamR * 0.6, slamDmg * 0.25, 2.8, 'fire');
      }
    }

    // 8. FRAG GRENADES
    if (this.stats.fragGrenadeCount > 0) {
      this.fragGrenadeTimer -= dt;
      if (this.fragGrenadeTimer <= 0 && this.enemies.length > 0) {
        this.fragGrenadeTimer = Math.max(1.8, 4.2 * cdMult);
        for (let g = 0; g < this.stats.fragGrenadeCount; g++) {
          const cand =
            this.enemies[Math.floor(Math.random() * Math.min(this.enemies.length, 15))];
          const tx = cand
            ? cand.x + (Math.random() - 0.5) * 45
            : this.px + (Math.random() - 0.5) * 240;
          const ty = cand
            ? cand.y + (Math.random() - 0.5) * 45
            : this.py + (Math.random() - 0.5) * 240;
          this.grenades.push({
            startX: this.px,
            startY: this.py,
            targetX: tx,
            targetY: ty,
            t: 0,
            duration: 0.52 + g * 0.08,
            damage: this.stats.damage * 1.45 * dmgMult,
            radius: 95,
          });
        }
      }
    }

    // 9. ORBITING SPECTRAL CHAINSWORDS
    if (this.stats.orbitingBladesCount > 0) {
      for (const [eid, cd] of this.orbitBladeHitCooldowns.entries()) {
        if (cd - dt <= 0) this.orbitBladeHitCooldowns.delete(eid);
        else this.orbitBladeHitCooldowns.set(eid, cd - dt);
      }

      const orbitR = 78;
      const bladeSpeed = this.stats.angelOfWrathKeystone ? 5.6 : 4.1;
      for (let b = 0; b < this.stats.orbitingBladesCount; b++) {
        const ang =
          this.animTime * bladeSpeed + (b * Math.PI * 2) / this.stats.orbitingBladesCount;
        const bx = this.px + Math.cos(ang) * orbitR;
        const by = this.py + Math.sin(ang) * orbitR;

        for (const e of this.enemies) {
          if (e.hp <= 0 || this.orbitBladeHitCooldowns.has(e.id)) continue;
          if (Math.hypot(e.x - bx, e.y - by) <= e.radius + 22) {
            this.orbitBladeHitCooldowns.set(e.id, 0.34);
            this.damageEnemy(
              e,
              this.stats.damage * 0.78 * dmgMult,
              'normal',
              Math.atan2(e.y - this.py, e.x - this.px),
              90,
              'melee_bleed'
            );
            e.bleedStacks = Math.min(5, e.bleedStacks + 1);
            e.bleedTimer = 3.2 * this.evolution.getBleedDurationMultiplier();
          }
        }
      }
    }

    // 10. GOLDEN HALO WARD
    if (this.stats.goldenHaloWard) {
      this.goldenWardTimer -= dt;
      if (this.goldenWardTimer <= 0) {
        this.goldenWardTimer = 3.8;
        this.particles.shockwaves.push({
          x: this.px,
          y: this.py,
          radius: 16,
          maxRadius: 175,
          color: '#fde047',
          fillColor: 'rgba(253, 224, 71, 0.14)',
          lineWidth: 4,
          life: 0,
          maxLife: 0.35,
        });
        for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
          const ep = this.enemyProjectiles[i];
          if (Math.hypot(ep.x - this.px, ep.y - this.py) <= 185) {
            this.particles.spawnExplosion(ep.x, ep.y, 24, 'holy');
            this.enemyProjectiles.splice(i, 1);
          }
        }
      }
    }

    // 11. CONSECRATED GROUND
    if (this.stats.consecratedGround) {
      this.consecratedTimer -= dt;
      if (this.consecratedTimer <= 0) {
        this.consecratedTimer = 6.5;
        this.spawnHazard(
          this.px,
          this.py,
          125,
          this.stats.damage * 0.75 * dmgMult,
          5.5,
          'consecrated'
        );
      }
    }
  }

  private updateWavesAndSpawning(dt: number): void {
    const waves = this.map.waves;
    if (!waves.length) return;

    for (let i = waves.length - 1; i >= 0; i--) {
      const scaledStart = waves[i].startTimeSec * this.paceScale;
      if (this.elapsedSec >= scaledStart) {
        if (i !== this.currentWaveIdx) {
          this.currentWaveIdx = i;
          const newWave = waves[i];
          // 4s breather (-20% spawns) so player can read wave & mutation banners
          this.waveBreatherTimer = 4.0;
          this.showAnnouncement(
            `${newWave.actTitle} · Wave ${newWave.waveNumber}: ${newWave.title}`
          );

          if (newWave.miniBossSpawn && !this.spawnedMiniBossWaves.has(newWave.waveNumber)) {
            this.spawnedMiniBossWaves.add(newWave.waveNumber);
            this.spawnMiniBoss(
              newWave.miniBossSpawn,
              newWave.miniBossName ?? 'Alpha Tyranid Prime'
            );
          }
          if (newWave.bossSpawn && !this.bossSpawned) {
            this.spawnBoss(newWave.bossSpawn);
          }
        }
        break;
      }
    }

    // Periodic Synapse Champion spawning once Apex Synapse Brood is active
    if (this.evolution.has('apex_synapse_brood')) {
      this.synapseChampionTimer -= dt;
      if (this.synapseChampionTimer <= 0) {
        const aliveChamps = this.enemies.filter((e) => e.hp > 0 && e.isSynapseChampion).length;
        if (aliveChamps < 2) {
          this.spawnSynapseChampion();
        }
        this.synapseChampionTimer = 28 * this.paceScale;
      }
    }

    const activeWave = waves[this.currentWaveIdx];
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.enemies.length < activeWave.maxEnemies) {
      // Apply 4s breather (-20% spawn rate => 1.25x interval) after Wave change
      const breatherMult = this.waveBreatherTimer > 0 ? 1.25 : 1.0;
      this.spawnTimer = activeWave.spawnIntervalSec * breatherMult;

      const batchSize =
        activeWave.actNumber >= 3 ? 3 : activeWave.actNumber >= 2 ? 2 : 1;
      for (let b = 0; b < batchSize; b++) {
        if (this.enemies.length >= activeWave.maxEnemies) break;
        const kind = this.pickWeightedEnemy(activeWave.weights);
        this.spawnEnemyAtEdge(kind);
      }
    }
  }

  private pickWeightedEnemy(weights: Partial<Record<EnemyKind, number>>): EnemyKind {
    const entries = Object.entries(weights) as [EnemyKind, number][];
    const total = entries.reduce((sum, [, w]) => sum + w, 0);
    let roll = Math.random() * total;
    for (const [kind, w] of entries) {
      roll -= w;
      if (roll <= 0) return kind;
    }
    return 'hormagaunt';
  }

  private spawnEnemyAtEdge(kind: EnemyKind, isSynapseChampion = false): EnemyEntity {
    const viewW = window.innerWidth;
    const viewH = window.innerHeight;
    const pad = 75;
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.hypot(viewW / 2, viewH / 2) + pad + Math.random() * 90;
    const x = this.px + Math.cos(angle) * dist;
    const y = this.py + Math.sin(angle) * dist;
    const enemy = this.createEnemy(kind, x, y, { isSynapseChampion });
    this.enemies.push(enemy);
    return enemy;
  }

  private spawnSynapseChampion(): void {
    const kind: EnemyKind = Math.random() < 0.65 ? 'tyranid_warrior' : 'genestealer';
    this.spawnEnemyAtEdge(kind, true);
    this.particles.addShake(3.2);
  }

  private spawnMiniBoss(kind: EnemyKind, displayName: string): void {
    const ang = Math.random() * Math.PI * 2;
    const dist = Math.max(window.innerWidth, window.innerHeight) * 0.54;
    const mb = this.createEnemy(
      kind,
      this.px + Math.cos(ang) * dist,
      this.py + Math.sin(ang) * dist,
      { isMiniBoss: true }
    );
    this.miniBossEntityId = mb.id;
    this.miniBossName = displayName;
    this.enemies.push(mb);
    soundEngine.playBossHorn(false);
    this.particles.addShake(8.5);
    this.showAnnouncement(`ELITE VANGUARD · ${displayName}`);
  }

  private spawnBoss(kind: EnemyKind): void {
    this.bossSpawned = true;
    const ang = Math.random() * Math.PI * 2;
    const dist = Math.max(window.innerWidth, window.innerHeight) * 0.56;
    const boss = this.createEnemy(
      kind,
      this.px + Math.cos(ang) * dist,
      this.py + Math.sin(ang) * dist,
      { isFinalBoss: true }
    );
    this.bossEntityId = boss.id;
    this.enemies.push(boss);
    soundEngine.playBossHorn(false);
    this.particles.addShake(12);
    this.showAnnouncement(`APEX THREAT · ${this.map.bossName}`);
  }

  private createEnemy(
    kind: EnemyKind,
    x: number,
    y: number,
    opts: { isSynapseChampion?: boolean; isMiniBoss?: boolean; isFinalBoss?: boolean } = {}
  ): EnemyEntity {
    const hpScale = this.getEnemyHpScale() * this.evolution.getSpawnHpMultiplier();
    const speedScale = this.getEnemySpeedScale() * this.evolution.getBaseSpeedMultiplier();
    const dmgScale = this.getEnemyDamageScale();
    const maxNormalSpd = this.getMaxNormalEnemySpeed();
    const isChamp = Boolean(opts.isSynapseChampion);
    const id = this.nextEntityId++;

    const base = {
      id,
      x,
      y,
      vx: 0,
      vy: 0,
      hitFlash: 0,
      bleedStacks: 0,
      bleedTimer: 0,
      bleedTickAccum: 0,
      slowTimer: 0,
      stunTimer: 0,
      isSynapseChampion: isChamp,
      synapseBuffed: false,
      timeSinceDamaged: 0,
      adrenalTriggered: false,
      adrenalTimer: 0,
      attackState: 'idle' as const,
      attackTimer: 0,
      attackCooldown: 3.2,
      attackDirX: 0,
      attackDirY: 0,
      attackPatternIndex: 0,
      comboChainLeft: 0,
      bossPhase: 1 as const,
      escort70Triggered: false,
      escort35Triggered: false,
      isMiniBoss: Boolean(opts.isMiniBoss),
      isFinalBoss: Boolean(opts.isFinalBoss),
      animOffset: Math.random() * 10,
      facingLeft: false,
    };

    const champHpMult = isChamp ? 2.15 : 1;
    const champRadMult = isChamp ? 1.25 : 1;

    switch (kind) {
      case 'termagant': {
        const hp = Math.round(28 * hpScale * champHpMult);
        return {
          ...base,
          kind,
          radius: Math.round(15 * champRadMult),
          hp,
          maxHp: hp,
          speed: Math.min(maxNormalSpd, 96 * speedScale),
          contactDamage: Math.round(10 * dmgScale),
          xpValue: isChamp ? 80 : 11,
          shootCooldown: 1.5 + Math.random() * 1.4,
        };
      }
      case 'genestealer': {
        const hp = Math.round(58 * hpScale * champHpMult);
        return {
          ...base,
          kind,
          radius: Math.round(17 * champRadMult),
          hp,
          maxHp: hp,
          speed: Math.min(maxNormalSpd, 146 * speedScale),
          contactDamage: Math.round(15 * dmgScale),
          xpValue: isChamp ? 90 : 18,
          shootCooldown: 99,
        };
      }
      case 'tyranid_warrior': {
        const hp = Math.round(145 * hpScale * champHpMult);
        return {
          ...base,
          kind,
          radius: Math.round(23 * champRadMult),
          hp,
          maxHp: hp,
          speed: Math.min(maxNormalSpd, 96 * speedScale),
          contactDamage: Math.round(20 * dmgScale),
          xpValue: isChamp ? 95 : 30,
          shootCooldown: 99,
        };
      }
      case 'tyranid_prime': {
        const hp = Math.round(620 * hpScale);
        return {
          ...base,
          kind,
          radius: 28,
          hp,
          maxHp: hp,
          speed: Math.min(maxNormalSpd, 118 * speedScale),
          contactDamage: Math.round(22 * dmgScale),
          xpValue: 135,
          shootCooldown: 99,
          attackCooldown: 2.8,
          isMiniBoss: true,
        };
      }
      case 'carnifex_guard': {
        const hp = Math.round(920 * hpScale);
        return {
          ...base,
          kind,
          radius: 33,
          hp,
          maxHp: hp,
          speed: Math.min(maxNormalSpd, 96 * speedScale),
          contactDamage: Math.round(26 * dmgScale),
          xpValue: 190,
          shootCooldown: 99,
          attackCooldown: 3.1,
          isMiniBoss: true,
        };
      }
      case 'carnifex': {
        const hp = Math.round(1650 * hpScale);
        return {
          ...base,
          kind,
          radius: 39,
          hp,
          maxHp: hp,
          speed: Math.min(maxNormalSpd, 98 * speedScale),
          contactDamage: Math.round(28 * dmgScale),
          xpValue: 300,
          shootCooldown: 99,
          attackCooldown: 3.0,
          isFinalBoss: true,
        };
      }
      case 'hive_tyrant': {
        const hp = Math.round(1820 * hpScale);
        return {
          ...base,
          kind,
          radius: 41,
          hp,
          maxHp: hp,
          speed: Math.min(maxNormalSpd, 108 * speedScale),
          contactDamage: Math.round(28 * dmgScale),
          xpValue: 340,
          shootCooldown: 99,
          attackCooldown: 2.8,
          isFinalBoss: true,
        };
      }
      case 'hormagaunt':
      default: {
        const hp = Math.round(32 * hpScale * champHpMult);
        return {
          ...base,
          kind: 'hormagaunt',
          radius: Math.round(15 * champRadMult),
          hp,
          maxHp: hp,
          speed: Math.min(maxNormalSpd, (124 + Math.random() * 14) * speedScale),
          contactDamage: Math.round(11 * dmgScale),
          xpValue: isChamp ? 80 : 10,
          shootCooldown: 99,
        };
      }
    }
  }

  private findNearestEnemy(
    x: number,
    y: number,
    maxDist: number,
    excludeIds?: Set<number>
  ): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    let bestD2 = maxDist * maxDist;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (excludeIds && excludeIds.has(e.id)) continue;
      const dx = e.x - x;
      const dy = e.y - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = e;
      }
    }
    return best;
  }

  private updateWeaponAttack(dt: number): void {
    this.attackCooldown -= dt;
    if (this.attackCooldown > 0) return;

    const target = this.isManualAim
      ? null
      : this.findNearestEnemy(this.px, this.py, this.stats.range * 1.15);

    if (!this.isManualAim && !target) return;
    if (this.isManualAim && this.enemies.length === 0) return;

    this.attackCooldown = 1 / this.getEffectiveAttackSpeed();
    this.attackRecoil = 1;
    this.isFiringRecently = 0.25;

    if (this.weapon.id === 'bolter') {
      this.fireBolter(target);
    } else {
      this.swingChainsword(target);
    }
  }

  private fireBolter(target: EnemyEntity | null): void {
    const baseAngle = target
      ? Math.atan2(target.y - this.py, target.x - this.px)
      : this.facingAngle;
    this.facingAngle = baseAngle;
    this.shotCounter++;

    const muzzleX = this.px + Math.cos(baseAngle) * 26;
    const muzzleY = this.py + Math.sin(baseAngle) * 26;

    // Melta-Tipped Warheads
    if (this.stats.meltaEvery4 && this.shotCounter % 4 === 0) {
      const beamLen = 360;
      const endX = muzzleX + Math.cos(baseAngle) * beamLen;
      const endY = muzzleY + Math.sin(baseAngle) * beamLen;
      this.particles.spawnBeam(muzzleX, muzzleY, endX, endY, 18, '#f97316', '#fef9c3', 0.24);
      soundEngine.playLaserZap();
      this.particles.addShake(4.8);
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        const tProj = Math.max(
          0,
          Math.min(
            1,
            ((e.x - muzzleX) * (endX - muzzleX) + (e.y - muzzleY) * (endY - muzzleY)) /
              (beamLen * beamLen)
          )
        );
        const cx = muzzleX + tProj * (endX - muzzleX);
        const cy = muzzleY + tProj * (endY - muzzleY);
        if (Math.hypot(e.x - cx, e.y - cy) <= e.radius + 18) {
          this.damageEnemy(
            e,
            this.getEffectiveDamage() * 2.1,
            'explosion',
            baseAngle,
            120,
            'explosive_fire'
          );
        }
      }
    }

    const isOverwatch = this.stats.overwatchSalvo && this.shotCounter % 5 === 0;
    const count = this.stats.projectileCount + (isOverwatch ? 4 : 0);
    const spreadStep = isOverwatch ? 0.14 : count > 1 ? 0.11 : 0;

    this.particles.spawnMuzzleFlash(
      muzzleX,
      muzzleY,
      baseAngle,
      this.stats.heavyBolterKeystone || this.stats.siegeMortarKeystone || isOverwatch,
      this.stats.vengeancePlasma
    );
    soundEngine.playBolterShot(
      this.stats.heavyBolterKeystone || isOverwatch,
      this.stats.siegeMortarKeystone
    );

    if (this.stats.siegeMortarKeystone) {
      this.particles.addShake(4.2);
    }

    const effectiveDmg = this.getEffectiveDamage();
    for (let i = 0; i < count; i++) {
      const offset = (i - (count - 1) / 2) * spreadStep;
      const jitter = (Math.random() - 0.5) * (this.stats.heavyBolterKeystone ? 0.07 : 0.03);
      const angle = baseAngle + offset + jitter;
      const isCrit = Math.random() < this.stats.critChance;
      const dmg = effectiveDmg * (isCrit ? this.stats.critMultiplier : 1);

      this.projectiles.push({
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(angle) * this.stats.projectileSpeed,
        vy: Math.sin(angle) * this.stats.projectileSpeed,
        angle,
        damage: dmg,
        isCrit,
        life: 0,
        maxLife: (this.stats.range * 1.25) / this.stats.projectileSpeed,
        pierceLeft: this.stats.pierce,
        ricochetLeft: this.stats.ricochet,
        explosionRadius: this.stats.explosionRadius,
        hitIds: new Set<number>(),
        kind: 'bolt',
        siege: this.stats.siegeMortarKeystone,
        heavy: this.stats.heavyBolterKeystone,
        plasma: this.stats.vengeancePlasma,
        canSplit: this.stats.splitShot,
        damageGroup: isCrit ? 'crit_lightning' : 'ballistic',
      });
    }
  }

  private swingChainsword(target: EnemyEntity | null): void {
    const baseAngle = target
      ? Math.atan2(target.y - this.py, target.x - this.px)
      : this.facingAngle;
    this.facingAngle = baseAngle;
    this.swingCounter++;

    const isWhirlwind = this.stats.whirlwindEvery3 && this.swingCounter % 3 === 0;
    const isFiery = this.stats.evisceratorKeystone;
    const radius = this.stats.range * (isWhirlwind ? 1.22 : 1);
    const arc = isWhirlwind ? Math.PI * 2 : this.stats.cleaveArcRad;

    soundEngine.playChainswordSwing(isFiery, isWhirlwind);

    if (isWhirlwind && this.stats.cycloneVortex) {
      this.particles.shockwaves.push({
        x: this.px,
        y: this.py,
        radius: radius * 1.45,
        maxRadius: radius * 0.4,
        color: '#38bdf8',
        lineWidth: 3.5,
        life: 0,
        maxLife: 0.22,
      });
      for (const e of this.enemies) {
        if (e.hp <= 0 || e.isFinalBoss || e.isMiniBoss) continue;
        const dx = this.px - e.x;
        const dy = this.py - e.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 30 && dist < radius * 1.55) {
          e.x += (dx / dist) * 48;
          e.y += (dy / dist) * 48;
        }
      }
    }

    const effectiveDmg = this.getEffectiveDamage();
    this.executeCleaveHit(
      this.px,
      this.py,
      baseAngle,
      arc,
      radius,
      effectiveDmg * (isWhirlwind ? 1.25 : 1),
      isWhirlwind,
      isFiery,
      false
    );

    if (this.stats.twinFangEcho) {
      this.echoSlashes.push({
        x: this.px,
        y: this.py,
        angle: baseAngle,
        arc,
        radius: radius * 1.05,
        damage: effectiveDmg * 0.6,
        delay: 0.18,
        whirlwind: isWhirlwind,
        fiery: isFiery,
      });
    }

    if (this.stats.sonicSawWave) {
      const isCrit = Math.random() < this.stats.critChance;
      this.projectiles.push({
        x: this.px + Math.cos(baseAngle) * 28,
        y: this.py + Math.sin(baseAngle) * 28,
        vx: Math.cos(baseAngle) * 480,
        vy: Math.sin(baseAngle) * 480,
        angle: baseAngle,
        damage: effectiveDmg * 0.68 * (isCrit ? this.stats.critMultiplier : 1),
        isCrit,
        life: 0,
        maxLife: 0.65,
        pierceLeft: 6,
        ricochetLeft: 0,
        explosionRadius: 0,
        hitIds: new Set<number>(),
        kind: 'saw_wave',
        siege: false,
        heavy: isFiery,
        plasma: false,
        canSplit: false,
        damageGroup: isCrit ? 'crit_lightning' : 'melee_bleed',
      });
    }
  }

  private executeCleaveHit(
    ox: number,
    oy: number,
    baseAngle: number,
    arc: number,
    radius: number,
    baseDamage: number,
    isWhirlwind: boolean,
    isFiery: boolean,
    isGhost: boolean
  ): void {
    this.particles.spawnSlash(ox, oy, baseAngle, arc, radius, isWhirlwind, isFiery, isGhost);

    if (!isGhost && (isFiery || isWhirlwind)) {
      this.particles.addShake(isFiery ? 5.5 : 4.0);
    }

    let hitCount = 0;
    for (const enemy of this.enemies) {
      if (enemy.hp <= 0) continue;
      const dx = enemy.x - ox;
      const dy = enemy.y - oy;
      const dist = Math.hypot(dx, dy);
      if (dist > radius + enemy.radius) continue;

      if (!isWhirlwind) {
        const enemyAng = Math.atan2(dy, dx);
        let diff = enemyAng - baseAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) > arc / 2 + 0.16) continue;
      }

      hitCount++;
      const isCrit = Math.random() < this.stats.critChance;
      const dmg = baseDamage * (isCrit ? this.stats.critMultiplier : 1);
      const kbAngle = Math.atan2(dy, dx);

      this.damageEnemy(
        enemy,
        dmg,
        isCrit ? 'crit' : 'normal',
        kbAngle,
        this.stats.knockback * (isWhirlwind ? 1.45 : isGhost ? 0.5 : 1),
        isCrit ? 'crit_lightning' : 'melee_bleed'
      );

      // Apply Bleed stacks (duration scaled by Acidic Hemolymph!)
      const bleedApply = this.stats.guaranteedBleed ? 2 : 1;
      enemy.bleedStacks = Math.min(5, enemy.bleedStacks + bleedApply);
      enemy.bleedTimer = 3.8 * this.evolution.getBleedDurationMultiplier();

      // Exsanguinate Finisher (excludes Bosses & Mini-Bosses)
      if (
        this.stats.exsanguinateExecute &&
        enemy.hp > 0 &&
        !enemy.isFinalBoss &&
        !enemy.isMiniBoss &&
        enemy.hp / enemy.maxHp <= 0.22
      ) {
        this.particles.spawnExplosion(enemy.x, enemy.y, 68, 'blood');
        this.particles.spawnDamageNumber(enemy.x, enemy.y - 24, 0, 'exec');
        enemy.hp = 0;
        this.handleEnemyDeath(enemy, kbAngle);
        continue;
      }

      if (!isGhost && this.stats.crimsonTether && Math.random() < 0.55) {
        this.triggerArcChain(enemy, 2, dmg * 0.45, 'crimson');
      }

      if (isCrit && this.stats.chainLightningTeeth) {
        this.triggerArcChain(enemy, 4, dmg * 0.55, 'electric');
      }

      if (isCrit && this.stats.redThirstLifesteal) {
        this.healPlayer(3, true);
      }
    }

    if (!isGhost && hitCount >= 3) {
      this.particles.addShake(Math.min(6.5, 2.4 + hitCount * 0.55));
    }
  }

  private triggerArcChain(
    source: EnemyEntity,
    jumps: number,
    arcDmg: number,
    palette: 'electric' | 'crimson'
  ): void {
    const visited = new Set<number>([source.id]);
    let curr = source;
    soundEngine.playLightningArc();
    for (let j = 0; j < jumps; j++) {
      const next = this.findNearestEnemy(curr.x, curr.y, 210, visited);
      if (!next) break;
      visited.add(next.id);
      this.particles.spawnLightning(curr.x, curr.y, next.x, next.y, palette);
      this.damageEnemy(
        next,
        arcDmg,
        palette === 'crimson' ? 'bleed' : 'explosion',
        0,
        25,
        palette === 'crimson' ? 'melee_bleed' : 'crit_lightning'
      );
      if (palette === 'crimson') {
        next.bleedStacks = Math.min(5, next.bleedStacks + 1);
        next.bleedTimer = 3.5 * this.evolution.getBleedDurationMultiplier();
      }
      curr = next;
    }
  }

  private updateEchoSlashes(dt: number): void {
    for (let i = this.echoSlashes.length - 1; i >= 0; i--) {
      const es = this.echoSlashes[i];
      es.delay -= dt;
      if (es.delay <= 0) {
        this.executeCleaveHit(
          es.x,
          es.y,
          es.angle,
          es.arc,
          es.radius,
          es.damage,
          es.whirlwind,
          es.fiery,
          true
        );
        this.echoSlashes.splice(i, 1);
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.life >= p.maxLife) {
        if (p.kind === 'bolt' && p.siege) {
          this.triggerExplosion(p.x, p.y, p.explosionRadius, p.damage * 0.75, 'fire');
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      let consumed = false;
      const hitRadius = p.kind === 'saw_wave' ? 28 : p.siege ? 13 : 8;

      for (const e of this.enemies) {
        if (e.hp <= 0 || p.hitIds.has(e.id)) continue;
        const dist = Math.hypot(e.x - p.x, e.y - p.y);
        if (dist <= e.radius + hitRadius) {
          p.hitIds.add(e.id);
          this.damageEnemy(
            e,
            p.damage,
            p.isCrit ? 'crit' : 'normal',
            p.angle,
            p.kind === 'saw_wave' ? 85 : this.stats.knockback,
            p.damageGroup
          );

          if (p.kind === 'bolt') {
            if (p.canSplit) {
              p.canSplit = false;
              for (const delta of [-0.36, 0.36]) {
                const sa = p.angle + delta;
                this.projectiles.push({
                  ...p,
                  angle: sa,
                  vx: Math.cos(sa) * this.stats.projectileSpeed * 0.9,
                  vy: Math.sin(sa) * this.stats.projectileSpeed * 0.9,
                  damage: p.damage * 0.55,
                  life: 0,
                  maxLife: 0.36,
                  pierceLeft: 0,
                  ricochetLeft: 0,
                  explosionRadius: p.explosionRadius * 0.65,
                  hitIds: new Set<number>([e.id]),
                  canSplit: false,
                });
              }
            }

            if (p.plasma) {
              this.triggerArcChain(e, 2, p.damage * 0.45, 'electric');
            }

            if (p.explosionRadius > 0) {
              const palette = p.plasma
                ? 'plasma'
                : this.stats.hellfireAcid && !p.siege
                  ? 'acid'
                  : 'fire';
              this.triggerExplosion(
                p.x,
                p.y,
                p.explosionRadius,
                p.damage * (p.siege ? 0.85 : 0.45),
                palette,
                e.id,
                'explosive_fire'
              );
            }

            if (this.stats.dragonfireTrail) {
              this.spawnHazard(
                p.x,
                p.y,
                Math.max(40, p.explosionRadius * 0.78),
                p.damage * 0.55,
                2.8,
                'fire'
              );
            }

            if (this.stats.hellfireAcid) {
              this.spawnHazard(
                p.x,
                p.y,
                Math.max(46, p.explosionRadius * 0.9),
                p.damage * 0.48,
                3.4,
                'acid'
              );
            }

            if (p.ricochetLeft > 0) {
              const nextTarget = this.findNearestEnemy(p.x, p.y, 290, p.hitIds);
              if (nextTarget) {
                p.ricochetLeft--;
                const newAngle = Math.atan2(nextTarget.y - p.y, nextTarget.x - p.x);
                const spd = Math.hypot(p.vx, p.vy);
                p.vx = Math.cos(newAngle) * spd;
                p.vy = Math.sin(newAngle) * spd;
                p.angle = newAngle;
                p.life = Math.max(0, p.life - 0.18);
                continue;
              }
            }
          }

          if (p.pierceLeft > 0) {
            p.pierceLeft--;
          } else {
            consumed = true;
            break;
          }
        }
      }

      if (consumed) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateOrbitalStrikes(dt: number): void {
    for (let i = this.orbitalStrikes.length - 1; i >= 0; i--) {
      const os = this.orbitalStrikes[i];
      os.timer += dt;
      if (os.timer >= os.maxDelay) {
        this.particles.spawnBeam(os.x, os.y - 720, os.x, os.y, 44, '#f97316', '#fffbeb', 0.42);
        this.particles.spawnBeam(os.x, os.y - 720, os.x, os.y, 20, '#fef08a', '#ffffff', 0.35);
        this.triggerExplosion(os.x, os.y, os.radius, os.damage, 'fire', undefined, 'summon_orbital');
        this.spawnHazard(os.x, os.y, os.radius * 0.65, os.damage * 0.22, 3.5, 'fire');
        soundEngine.playOrbitalStrike();
        this.particles.addShake(13);
        this.orbitalStrikes.splice(i, 1);
      }
    }
  }

  private updateTurrets(dt: number): void {
    for (let i = this.turrets.length - 1; i >= 0; i--) {
      const t = this.turrets[i];
      t.life += dt;
      if (t.life >= t.maxLife) {
        this.particles.spawnExplosion(t.x, t.y, 40, 'fire');
        this.turrets.splice(i, 1);
        continue;
      }
      t.fireCooldown -= dt;
      if (t.fireCooldown <= 0) {
        const target = this.findNearestEnemy(t.x, t.y, 380);
        if (target) {
          t.angle = Math.atan2(target.y - t.y, target.x - t.x);
          t.fireCooldown = Math.max(0.14, 0.3 * this.stats.summonCooldownMult);
          soundEngine.playBolterShot(true, false);
          this.particles.spawnMuzzleFlash(
            t.x + Math.cos(t.angle) * 18,
            t.y + Math.sin(t.angle) * 18,
            t.angle,
            false
          );
          this.projectiles.push({
            x: t.x + Math.cos(t.angle) * 18,
            y: t.y + Math.sin(t.angle) * 18,
            vx: Math.cos(t.angle) * 620,
            vy: Math.sin(t.angle) * 620,
            angle: t.angle,
            damage: this.stats.damage * 0.62 * this.stats.summonDamageMult,
            isCrit: Math.random() < this.stats.critChance,
            life: 0,
            maxLife: 0.72,
            pierceLeft: 0,
            ricochetLeft: 0,
            explosionRadius: 28,
            hitIds: new Set<number>(),
            kind: 'bolt',
            siege: false,
            heavy: true,
            plasma: this.stats.vengeancePlasma,
            canSplit: false,
            damageGroup: 'summon_orbital',
          });
        } else {
          t.fireCooldown = 0.2;
        }
      }
    }
  }

  private updateGrenades(dt: number): void {
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.t += dt;
      if (g.t >= g.duration) {
        this.triggerExplosion(g.targetX, g.targetY, g.radius, g.damage, 'fire');
        this.grenades.splice(i, 1);
      }
    }
  }

  private triggerExplosion(
    x: number,
    y: number,
    radius: number,
    splashDamage: number,
    palette: 'fire' | 'acid' | 'blood' | 'plasma' | 'holy',
    directHitId?: number,
    damageGroup: DamageGroup = palette === 'blood' ? 'melee_bleed' : 'explosive_fire'
  ): void {
    this.particles.spawnExplosion(x, y, radius, palette);
    soundEngine.playExplosion(radius / 50);

    for (const e of this.enemies) {
      if (e.hp <= 0 || e.id === directHitId) continue;
      const dx = e.x - x;
      const dy = e.y - y;
      const dist = Math.hypot(dx, dy);
      if (dist <= radius + e.radius) {
        const ang = Math.atan2(dy, dx);
        this.damageEnemy(
          e,
          splashDamage,
          palette === 'blood' ? 'bleed' : 'explosion',
          ang,
          palette === 'fire' || palette === 'holy' ? 130 : 60,
          damageGroup
        );
        if (palette === 'blood') {
          e.bleedStacks = Math.min(5, e.bleedStacks + 2);
          e.bleedTimer = 3.5 * this.evolution.getBleedDurationMultiplier();
        }
      }
    }
  }

  private spawnHazard(
    x: number,
    y: number,
    radius: number,
    dps: number,
    maxLife: number,
    kind: HazardZone['kind']
  ): void {
    if (this.hazards.length > 22) {
      this.hazards.shift();
    }
    this.hazards.push({
      x,
      y,
      radius,
      dps,
      life: 0,
      maxLife,
      tickAccum: 0,
      kind,
    });
  }

  private updateHazards(dt: number): void {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const z = this.hazards[i];
      z.life += dt;
      if (z.life >= z.maxLife) {
        this.hazards.splice(i, 1);
        continue;
      }
      z.tickAccum += dt;
      if (z.tickAccum >= 0.42) {
        z.tickAccum = 0;
        for (const e of this.enemies) {
          if (e.hp <= 0) continue;
          if (Math.hypot(e.x - z.x, e.y - z.y) <= z.radius + e.radius) {
            this.damageEnemy(
              e,
              z.dps * 0.42,
              z.kind === 'blood_fire' ? 'bleed' : 'explosion',
              0,
              0,
              z.kind === 'blood_fire' ? 'melee_bleed' : 'explosive_fire'
            );
            if (z.kind === 'blood_fire') {
              e.bleedStacks = Math.min(5, e.bleedStacks + 1);
              e.bleedTimer = 3 * this.evolution.getBleedDurationMultiplier();
            }
          }
        }
      }
    }
  }

  private damageEnemy(
    enemy: EnemyEntity,
    rawAmount: number,
    kind: 'normal' | 'crit' | 'bleed' | 'explosion',
    knockbackAngle: number,
    knockbackForce: number,
    damageGroup: DamageGroup = 'ballistic',
    recordTelemetry = true
  ): void {
    if (enemy.hp <= 0) return;

    const isCrit = kind === 'crit';
    const mult = this.evolution.getIncomingDamageMultiplier(damageGroup, isCrit);
    const amount = rawAmount * mult;

    if (recordTelemetry) {
      this.evolution.recordDamage(damageGroup, amount);
    }

    enemy.hp -= amount;
    enemy.hitFlash = 0.06;
    enemy.timeSinceDamaged = 0;
    this.damageDealt += amount;

    // Adrenal Glands trigger when non-boss drops under 40% HP
    if (
      this.evolution.has('adrenal_glands') &&
      !enemy.adrenalTriggered &&
      !enemy.isFinalBoss &&
      enemy.hp > 0 &&
      enemy.hp / enemy.maxHp < EVOLUTION_BALANCE.adrenalHpThreshold
    ) {
      enemy.adrenalTriggered = true;
      enemy.adrenalTimer = EVOLUTION_BALANCE.adrenalDurationSec;
    }

    // Final Boss Escort Waves at 70% & 35% HP + Hive Tyrant Phase 2 at 50% HP
    if (enemy.isFinalBoss && enemy.hp > 0) {
      const ratio = enemy.hp / enemy.maxHp;
      if (!enemy.escort70Triggered && ratio <= 0.7) {
        enemy.escort70Triggered = true;
        this.spawnBossEscortWave(enemy, 1);
      }
      if (enemy.kind === 'hive_tyrant' && enemy.bossPhase === 1 && ratio <= 0.5) {
        enemy.bossPhase = 2;
        enemy.attackCooldown = 1.6;
        soundEngine.playBossHorn(false);
        this.particles.addShake(11);
        this.particles.shockwaves.push({
          x: enemy.x,
          y: enemy.y,
          radius: 20,
          maxRadius: 260,
          color: '#38bdf8',
          fillColor: 'rgba(56, 189, 248, 0.16)',
          lineWidth: 5,
          life: 0,
          maxLife: 0.55,
        });
        this.showAnnouncement('HIVE TYRANT · PHASE II · SYNAPSE OVERDRIVE');
      }
      if (!enemy.escort35Triggered && ratio <= 0.35) {
        enemy.escort35Triggered = true;
        this.spawnBossEscortWave(enemy, 2);
      }
    }

    if (knockbackForce > 0) {
      const baseResist = enemy.isFinalBoss
        ? 0.08
        : enemy.isMiniBoss
          ? 0.2
          : enemy.kind === 'tyranid_warrior' || enemy.isSynapseChampion
            ? 0.4
            : 1;
      const kbFinal = knockbackForce * baseResist * this.evolution.getKnockbackMultiplier();
      enemy.vx += Math.cos(knockbackAngle) * kbFinal;
      enemy.vy += Math.sin(knockbackAngle) * kbFinal;
    }

    this.particles.spawnDamageNumber(enemy.x, enemy.y - enemy.radius * 0.7, amount, kind);
    if (kind !== 'bleed') {
      this.particles.spawnIchorSplatter(
        enemy.x,
        enemy.y,
        knockbackAngle,
        false,
        enemy.kind === 'termagant'
      );
      soundEngine.playEnemyHit(isCrit);
    }

    if (enemy.hp <= 0) {
      this.handleEnemyDeath(enemy, knockbackAngle);
    }
  }

  private spawnBossEscortWave(boss: EnemyEntity, tier: 1 | 2): void {
    soundEngine.playBossHorn(true);
    this.showAnnouncement(
      tier === 1
        ? `${this.map.bossName} CALLS VANGUARD ESCORTS`
        : `${this.map.bossName} SUMMONS APEX SYNAPSE GUARD`
    );

    const spawns: Array<{ kind: EnemyKind; champ?: boolean }> =
      tier === 1
        ? boss.kind === 'hive_tyrant'
          ? [
              { kind: 'tyranid_warrior' },
              { kind: 'tyranid_warrior' },
              { kind: 'termagant' },
              { kind: 'termagant' },
              { kind: 'termagant' },
              { kind: 'termagant' },
            ]
          : [
              { kind: 'tyranid_warrior' },
              { kind: 'tyranid_warrior' },
              { kind: 'tyranid_warrior' },
              { kind: 'hormagaunt' },
              { kind: 'hormagaunt' },
              { kind: 'hormagaunt' },
              { kind: 'hormagaunt' },
            ]
        : [
            { kind: 'tyranid_warrior', champ: true },
            { kind: 'genestealer' },
            { kind: 'genestealer' },
            { kind: 'genestealer' },
            { kind: 'genestealer' },
            { kind: 'hormagaunt' },
            { kind: 'hormagaunt' },
            { kind: 'hormagaunt' },
          ];

    spawns.forEach((sp, idx) => {
      const a = (idx / spawns.length) * Math.PI * 2 + this.animTime;
      const ex = boss.x + Math.cos(a) * 110;
      const ey = boss.y + Math.sin(a) * 110;
      this.enemies.push(this.createEnemy(sp.kind, ex, ey, { isSynapseChampion: sp.champ }));
    });
  }

  private handleEnemyDeath(enemy: EnemyEntity, deathAngle: number): void {
    this.kills++;
    const isBoss = enemy.isFinalBoss;
    soundEngine.playEnemyDeath(isBoss || enemy.isMiniBoss);
    this.particles.spawnIchorSplatter(
      enemy.x,
      enemy.y,
      deathAngle,
      true,
      enemy.kind === 'termagant'
    );

    if (this.stats.momentumFrenzy) {
      this.momentumStacks = Math.min(7, this.momentumStacks + 1);
      this.momentumTimer = 3.2;
    }

    // Synapse Sever: Slaying a Synapse Champion stuns nearby xenos for 0.8s + Relic XP!
    if (enemy.isSynapseChampion) {
      this.particles.shockwaves.push({
        x: enemy.x,
        y: enemy.y,
        radius: 14,
        maxRadius: EVOLUTION_BALANCE.synapseKillStunRadius,
        color: '#c084fc',
        fillColor: 'rgba(192, 132, 252, 0.18)',
        lineWidth: 4,
        life: 0,
        maxLife: 0.4,
      });
      this.particles.floatingTexts.push({
        x: enemy.x,
        y: enemy.y - 34,
        vy: -42,
        text: 'SYNAPSE SEVERED!',
        color: '#e879f9',
        size: 16,
        life: 0,
        maxLife: 1.0,
        isCrit: true,
      });
      for (const other of this.enemies) {
        if (other.hp <= 0 || other.id === enemy.id || other.isFinalBoss) continue;
        if (
          Math.hypot(other.x - enemy.x, other.y - enemy.y) <=
          EVOLUTION_BALANCE.synapseKillStunRadius
        ) {
          other.stunTimer = Math.max(other.stunTimer, EVOLUTION_BALANCE.synapseKillStunSec);
        }
      }
    }

    // Acidic Hemolymph: slain enemies burst a small telegraphed acid puddle
    if (
      this.evolution.has('acidic_hemolymph') &&
      !isBoss &&
      (enemy.kind === 'tyranid_warrior' ||
        enemy.kind === 'genestealer' ||
        enemy.isSynapseChampion ||
        Math.random() < 0.35)
    ) {
      if (this.enemyAcidPools.length >= 10) {
        this.enemyAcidPools.shift();
      }
      this.enemyAcidPools.push({
        x: enemy.x,
        y: enemy.y,
        radius: enemy.isSynapseChampion || enemy.kind === 'tyranid_warrior' ? 38 : 28,
        life: 0,
        armDelay: 0.85,
        maxLife: 3.6,
        damagePerHit: Math.round(9 * this.getEnemyDamageScale()),
      });
    }

    if (isBoss) {
      this.particles.spawnExplosion(enemy.x, enemy.y, 165, 'fire');
      this.particles.spawnExplosion(enemy.x + 28, enemy.y - 16, 120, 'blood');
      this.bossEntityId = null;
      this.ended = true;
      soundEngine.playVictory();
      this.emitHud();
      this.callbacks.onVictory(this.getSnapshot());
      return;
    }

    if (enemy.isMiniBoss && this.miniBossEntityId === enemy.id) {
      this.miniBossEntityId = null;
      this.particles.spawnExplosion(enemy.x, enemy.y, 115, 'fire');
      this.showAnnouncement(`${this.miniBossName.toUpperCase()} SLAIN`);
    }

    if (this.stats.clusterDetonation) {
      this.triggerExplosion(enemy.x, enemy.y, 95, this.stats.damage * 0.75, 'fire', enemy.id);
    }

    if (this.stats.arterialRupture && enemy.bleedStacks >= 2) {
      this.triggerExplosion(enemy.x, enemy.y, 110, this.stats.damage * 0.68, 'blood', enemy.id);
    }

    if (this.stats.redThirstLifesteal) {
      this.lifestealKillCounter++;
      if (this.lifestealKillCounter >= 6) {
        this.lifestealKillCounter = 0;
        this.healPlayer(4, true);
      }
    }

    // XP & Relic Drops
    const isRelicDrop =
      enemy.kind === 'tyranid_warrior' || enemy.isSynapseChampion || enemy.isMiniBoss;
    this.pickups.push({
      x: enemy.x,
      y: enemy.y,
      kind: isRelicDrop ? 'xp_relic' : 'xp_small',
      value: enemy.xpValue,
      magnetized: false,
    });
    if (enemy.isMiniBoss) {
      this.pickups.push({
        x: enemy.x + 18,
        y: enemy.y - 12,
        kind: 'xp_relic',
        value: Math.round(enemy.xpValue * 0.65),
        magnetized: false,
      });
    }

    const bloodChance =
      (enemy.isMiniBoss
        ? 1
        : enemy.isSynapseChampion
          ? 0.55
          : enemy.kind === 'tyranid_warrior'
            ? 0.28
            : 0.045) * (this.stats.bloodChaliceDrops ? 2 : 1);
    if (Math.random() < bloodChance) {
      this.pickups.push({
        x: enemy.x + (Math.random() - 0.5) * 20,
        y: enemy.y + (Math.random() - 0.5) * 20,
        kind: 'med_blood',
        value: enemy.isMiniBoss ? 38 : 24,
        magnetized: false,
      });
    }
  }

  private updateEnemies(dt: number): void {
    // 1. Pre-compute Synapse Aura Sources (Synapse Champions + Phase 2 Hive Tyrant)
    const synapseNodes: Array<{ x: number; y: number; radius: number }> = [];
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      e.synapseBuffed = false;
      if (e.isSynapseChampion) {
        synapseNodes.push({
          x: e.x,
          y: e.y,
          radius: EVOLUTION_BALANCE.synapseBuffRadius,
        });
      } else if (e.kind === 'hive_tyrant' && e.bossPhase === 2) {
        synapseNodes.push({ x: e.x, y: e.y, radius: 240 });
      }
    }

    const maxNormalSpd = this.getMaxNormalEnemySpeed();
    const maxAdrenalSpd = this.character.baseStats.moveSpeed * 0.98;
    const regenActive = this.evolution.has('regenerative_sacs');
    const sporeBurstActive = this.evolution.has('spore_burst');

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hp <= 0) {
        this.enemies.splice(i, 1);
        continue;
      }

      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
      if (e.stunTimer > 0) e.stunTimer = Math.max(0, e.stunTimer - dt);
      if (e.adrenalTimer > 0) e.adrenalTimer = Math.max(0, e.adrenalTimer - dt);
      e.timeSinceDamaged += dt;

      // Regenerative Sacs (Elites regen 2% HP/s if undamaged for 2.5s)
      if (
        regenActive &&
        e.hp < e.maxHp &&
        e.timeSinceDamaged >= EVOLUTION_BALANCE.regenIdleThresholdSec &&
        (e.kind === 'tyranid_warrior' ||
          e.kind === 'genestealer' ||
          e.kind === 'tyranid_prime' ||
          e.kind === 'carnifex_guard' ||
          e.isSynapseChampion)
      ) {
        e.hp = Math.min(e.maxHp, e.hp + e.maxHp * EVOLUTION_BALANCE.regenPctPerSec * dt);
      }

      // Check Synapse Aura link
      if (!e.isSynapseChampion && synapseNodes.length > 0) {
        for (const sn of synapseNodes) {
          if (Math.hypot(e.x - sn.x, e.y - sn.y) <= sn.radius) {
            e.synapseBuffed = true;
            break;
          }
        }
      }

      // Bleed DoT ticks
      if (e.bleedStacks > 0 && e.bleedTimer > 0) {
        e.bleedTimer -= dt;
        e.bleedTickAccum += dt;
        if (e.bleedTickAccum >= 0.45) {
          e.bleedTickAccum = 0;
          const bleedDmg = Math.max(2, this.stats.bleedDps * e.bleedStacks * 0.45);
          this.damageEnemy(e, bleedDmg, 'bleed', 0, 0, 'melee_bleed');
          if (e.hp <= 0) {
            this.enemies.splice(i, 1);
            continue;
          }
        }
        if (e.bleedTimer <= 0) e.bleedStacks = 0;
      }

      const dx = this.px - e.x;
      const dy = this.py - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const dirX = dx / dist;
      const dirY = dy / dist;
      e.facingLeft = dx < 0;

      // Stunned by Synapse Sever: frozen briefly
      if (e.stunTimer > 0) {
        e.vx *= Math.pow(0.84, dt * 60);
        e.vy *= Math.pow(0.84, dt * 60);
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        continue;
      }

      const slowFactor = e.slowTimer > 0 ? 0.62 : 1;
      let effSpeed = e.speed;
      if (e.synapseBuffed) {
        effSpeed *= EVOLUTION_BALANCE.synapseSpeedBonus;
      }
      // Enforce 92% base player moveSpeed soft-cap for regular pursuit
      effSpeed = Math.min(maxNormalSpd, effSpeed);

      if (e.adrenalTimer > 0) {
        effSpeed = Math.min(maxAdrenalSpd, effSpeed * EVOLUTION_BALANCE.adrenalSpeedMult);
      }

      let moveX = dirX * effSpeed * slowFactor;
      let moveY = dirY * effSpeed * slowFactor;

      if (e.kind === 'termagant') {
        if (dist < 225) {
          moveX *= 0.15;
          moveY *= 0.15;
        }
        e.shootCooldown -= dt;
        if (e.shootCooldown <= 0 && dist < 460) {
          e.shootCooldown = 2.5 + Math.random() * 1.1;
          const baseAng = Math.atan2(dirY, dirX);
          const dmg = Math.round(11 * this.getEnemyDamageScale());
          if (sporeBurstActive) {
            // Spore Burst: twin diverging acid bolts
            for (const delta of [-0.15, 0.15]) {
              const a = baseAng + delta;
              this.enemyProjectiles.push({
                x: e.x + Math.cos(a) * 16,
                y: e.y + Math.sin(a) * 16,
                vx: Math.cos(a) * 268,
                vy: Math.sin(a) * 268,
                radius: 6,
                damage: dmg,
                life: 2.3,
                color: '#a3e635',
              });
            }
          } else {
            this.enemyProjectiles.push({
              x: e.x + dirX * 16,
              y: e.y + dirY * 16,
              vx: dirX * 265,
              vy: dirY * 265,
              radius: 6,
              damage: dmg,
              life: 2.3,
              color: '#84cc16',
            });
          }
        }
      } else if (
        e.kind === 'tyranid_prime' ||
        e.kind === 'carnifex_guard' ||
        e.kind === 'carnifex' ||
        e.kind === 'hive_tyrant'
      ) {
        const override = this.updateBossBehavior(e, dt, dirX, dirY, dist);
        if (override) {
          moveX = override.vx;
          moveY = override.vy;
        }
      }

      let sepX = 0;
      let sepY = 0;
      for (let j = Math.max(0, i - 14); j < Math.min(this.enemies.length, i + 14); j++) {
        if (i === j) continue;
        const other = this.enemies[j];
        const sdx = e.x - other.x;
        const sdy = e.y - other.y;
        const minD = e.radius + other.radius;
        const d2 = sdx * sdx + sdy * sdy;
        if (d2 > 0.01 && d2 < minD * minD) {
          const d = Math.sqrt(d2);
          const push = (minD - d) * 3.8;
          sepX += (sdx / d) * push;
          sepY += (sdy / d) * push;
        }
      }

      e.vx *= Math.pow(0.84, dt * 60);
      e.vy *= Math.pow(0.84, dt * 60);
      e.x += (moveX + sepX + e.vx) * dt;
      e.y += (moveY + sepY + e.vy) * dt;

      if (!e.isFinalBoss && !e.isMiniBoss && dist > 1250) {
        const ang = Math.random() * Math.PI * 2;
        e.x = this.px + Math.cos(ang) * 650;
        e.y = this.py + Math.sin(ang) * 650;
      }

      if (dist < e.radius + 16) {
        this.damagePlayer(e.contactDamage);
      }
    }
  }

  private updateBossBehavior(
    e: EnemyEntity,
    dt: number,
    dirX: number,
    dirY: number,
    dist: number
  ): { vx: number; vy: number } | null {
    const dmgScale = this.getEnemyDamageScale();

    if (e.attackState === 'idle') {
      e.attackCooldown -= dt;
      if (e.attackCooldown > 0 || dist > 560) return null;

      const angle = Math.atan2(dirY, dirX);
      e.attackDirX = dirX;
      e.attackDirY = dirY;

      if (e.kind === 'tyranid_prime') {
        // Mini-Boss 1: Red telegraph 0.65s -> fast lunge
        e.attackState = 'windup_charge';
        e.attackTimer = 0.65;
        this.telegraphs.push({
          id: this.nextTelegraphId++,
          kind: 'lane',
          x: e.x,
          y: e.y,
          angle,
          length: 280,
          width: 48,
          radius: 0,
          arc: 0,
          timer: 0,
          duration: 0.65,
          ownerId: e.id,
          color: '#ef4444',
        });
        return { vx: 0, vy: 0 };
      }

      if (e.kind === 'carnifex_guard') {
        // Mini-Boss 2: Alternates telegraphed charge & telegraphed seismic slam
        e.attackPatternIndex = (e.attackPatternIndex + 1) % 2;
        if (e.attackPatternIndex === 0) {
          e.attackState = 'windup_charge';
          e.attackTimer = 0.72;
          this.telegraphs.push({
            id: this.nextTelegraphId++,
            kind: 'lane',
            x: e.x,
            y: e.y,
            angle,
            length: 310,
            width: 62,
            radius: 0,
            arc: 0,
            timer: 0,
            duration: 0.72,
            ownerId: e.id,
            color: '#ef4444',
          });
        } else {
          e.attackState = 'windup_slam';
          e.attackTimer = 0.75;
          this.telegraphs.push({
            id: this.nextTelegraphId++,
            kind: 'circle',
            x: e.x,
            y: e.y,
            angle: 0,
            length: 0,
            width: 0,
            radius: 145,
            arc: 0,
            timer: 0,
            duration: 0.75,
            ownerId: e.id,
            color: '#ef4444',
          });
        }
        return { vx: 0, vy: 0 };
      }

      if (e.kind === 'carnifex') {
        // Final Boss (Baal): Old One Eye — Alternates Stampede Charge & Bio-Plasma Barrage Circles
        e.attackPatternIndex = (e.attackPatternIndex + 1) % 2;
        if (e.attackPatternIndex === 0) {
          e.attackState = 'windup_charge';
          e.attackTimer = 0.75;
          soundEngine.playBossHorn(true);
          this.telegraphs.push({
            id: this.nextTelegraphId++,
            kind: 'lane',
            x: e.x,
            y: e.y,
            angle,
            length: 360,
            width: 72,
            radius: 0,
            arc: 0,
            timer: 0,
            duration: 0.75,
            ownerId: e.id,
            color: '#ef4444',
          });
        } else {
          e.attackState = 'windup_barrage';
          e.attackTimer = 0.85;
          // 3 telegraphed red bio-plasma craters around player!
          for (let b = 0; b < 3; b++) {
            const tx = this.px + (b === 0 ? 0 : (Math.random() - 0.5) * 190);
            const ty = this.py + (b === 0 ? 0 : (Math.random() - 0.5) * 190);
            this.telegraphs.push({
              id: this.nextTelegraphId++,
              kind: 'circle',
              x: tx,
              y: ty,
              angle: 0,
              length: 0,
              width: 0,
              radius: 74,
              arc: 0,
              timer: 0,
              duration: 0.85,
              color: '#f97316',
              onComplete: () => {
                this.particles.spawnExplosion(tx, ty, 74, 'fire');
                soundEngine.playExplosion(1.3);
                if (Math.hypot(this.px - tx, this.py - ty) <= 78) {
                  this.damagePlayer(Math.round(22 * dmgScale));
                }
              },
            });
          }
        }
        return { vx: 0, vy: 0 };
      }

      if (e.kind === 'hive_tyrant') {
        // Final Boss (Macragge): Hive Tyrant of Behemoth (2 Phases!)
        if (e.bossPhase === 1) {
          e.attackPatternIndex = (e.attackPatternIndex + 1) % 2;
          if (e.attackPatternIndex === 0) {
            // Phase 1 Attack A: Bone-Sword Shockwave Cone
            e.attackState = 'windup_cone';
            e.attackTimer = 0.75;
            this.telegraphs.push({
              id: this.nextTelegraphId++,
              kind: 'cone',
              x: e.x,
              y: e.y,
              angle,
              length: 290,
              width: 0,
              radius: 290,
              arc: 1.05,
              timer: 0,
              duration: 0.75,
              ownerId: e.id,
              color: '#ef4444',
            });
          } else {
            // Phase 1 Attack B: Brood Call + Bio-Spine Ring
            e.attackState = 'windup_slam';
            e.attackTimer = 0.75;
            this.telegraphs.push({
              id: this.nextTelegraphId++,
              kind: 'circle',
              x: e.x,
              y: e.y,
              angle: 0,
              length: 0,
              width: 0,
              radius: 135,
              arc: 0,
              timer: 0,
              duration: 0.75,
              ownerId: e.id,
              color: '#38bdf8',
            });
          }
        } else {
          // Phase 2 (<50% HP): Alternates Twin Lunge Cleave (2-hit chain!) and Empowered Bone Cone
          e.attackPatternIndex = (e.attackPatternIndex + 1) % 2;
          if (e.attackPatternIndex === 0) {
            e.attackState = 'windup_charge';
            e.attackTimer = 0.65;
            e.comboChainLeft = 1; // Triggers 2nd chained lunge!
            soundEngine.playBossHorn(true);
            this.telegraphs.push({
              id: this.nextTelegraphId++,
              kind: 'lane',
              x: e.x,
              y: e.y,
              angle,
              length: 340,
              width: 68,
              radius: 0,
              arc: 0,
              timer: 0,
              duration: 0.65,
              ownerId: e.id,
              color: '#ef4444',
            });
          } else {
            e.attackState = 'windup_cone';
            e.attackTimer = 0.68;
            this.telegraphs.push({
              id: this.nextTelegraphId++,
              kind: 'cone',
              x: e.x,
              y: e.y,
              angle,
              length: 320,
              width: 0,
              radius: 320,
              arc: 1.25,
              timer: 0,
              duration: 0.68,
              ownerId: e.id,
              color: '#f43f5e',
            });
          }
        }
        return { vx: 0, vy: 0 };
      }
      return null;
    }

    // Active windups & charges
    e.attackTimer -= dt;

    if (e.attackState === 'windup_charge') {
      if (e.attackTimer <= 0) {
        e.attackState = 'charging';
        e.attackTimer = e.kind === 'tyranid_prime' ? 0.52 : 0.78;
        this.particles.addShake(6.5);
      }
      return { vx: dirX * 14, vy: dirY * 14 };
    }

    if (e.attackState === 'charging') {
      const chargeSpeed =
        e.kind === 'hive_tyrant'
          ? 410
          : e.kind === 'tyranid_prime'
            ? 390
            : 365;
      if (e.attackTimer <= 0) {
        // End-of-charge impact burst
        const bolts = e.kind === 'carnifex' || e.kind === 'hive_tyrant' ? 6 : 4;
        for (let s = 0; s < bolts; s++) {
          const a = (Math.PI * 2 * s) / bolts + this.animTime;
          this.enemyProjectiles.push({
            x: e.x,
            y: e.y,
            vx: Math.cos(a) * 245,
            vy: Math.sin(a) * 245,
            radius: 7.5,
            damage: Math.round(15 * dmgScale),
            life: 2.4,
            color: e.kind === 'hive_tyrant' ? '#38bdf8' : '#ef4444',
          });
        }

        // Hive Tyrant Phase 2: Chain 2nd Lunge immediately!
        if (e.kind === 'hive_tyrant' && e.comboChainLeft > 0) {
          e.comboChainLeft--;
          e.attackState = 'windup_charge';
          e.attackTimer = 0.58;
          e.attackDirX = dirX;
          e.attackDirY = dirY;
          this.telegraphs.push({
            id: this.nextTelegraphId++,
            kind: 'lane',
            x: e.x,
            y: e.y,
            angle: Math.atan2(dirY, dirX),
            length: 340,
            width: 68,
            radius: 0,
            arc: 0,
            timer: 0,
            duration: 0.58,
            ownerId: e.id,
            color: '#ef4444',
          });
        } else {
          e.attackState = 'idle';
          e.attackCooldown = e.isFinalBoss ? 3.5 : 3.8;
        }
      }
      return { vx: e.attackDirX * chargeSpeed, vy: e.attackDirY * chargeSpeed };
    }

    if (e.attackState === 'windup_cone') {
      if (e.attackTimer <= 0) {
        // Bone-Sword Shockwave Cone burst!
        const baseAng = Math.atan2(e.attackDirY, e.attackDirX);
        const count = e.bossPhase === 2 ? 7 : 5;
        const spread = e.bossPhase === 2 ? 0.19 : 0.21;
        soundEngine.playChainswordSwing(true, false);
        this.particles.addShake(6);
        for (let k = 0; k < count; k++) {
          const a = baseAng + (k - (count - 1) / 2) * spread;
          this.enemyProjectiles.push({
            x: e.x + Math.cos(a) * 28,
            y: e.y + Math.sin(a) * 28,
            vx: Math.cos(a) * 310,
            vy: Math.sin(a) * 310,
            radius: 8.5,
            damage: Math.round(17 * dmgScale),
            life: 1.9,
            color: e.bossPhase === 2 ? '#f43f5e' : '#facc15',
          });
        }
        e.attackState = 'idle';
        e.attackCooldown = e.bossPhase === 2 ? 3.0 : 3.6;
      }
      return { vx: 0, vy: 0 };
    }

    if (e.attackState === 'windup_slam') {
      if (e.attackTimer <= 0) {
        const slamR = e.kind === 'carnifex_guard' ? 145 : 135;
        this.particles.spawnExplosion(
          e.x,
          e.y,
          slamR,
          e.kind === 'hive_tyrant' ? 'plasma' : 'fire'
        );
        soundEngine.playExplosion(1.6);
        if (Math.hypot(this.px - e.x, this.py - e.y) <= slamR + 12) {
          this.damagePlayer(Math.round(22 * dmgScale));
        }
        for (let s = 0; s < 6; s++) {
          const a = (Math.PI * 2 * s) / 6;
          this.enemyProjectiles.push({
            x: e.x,
            y: e.y,
            vx: Math.cos(a) * 240,
            vy: Math.sin(a) * 240,
            radius: 7,
            damage: Math.round(14 * dmgScale),
            life: 2.2,
            color: e.kind === 'hive_tyrant' ? '#38bdf8' : '#f97316',
          });
        }
        // Hive Tyrant Phase 1 Brood Call summons 2 Termagants
        if (e.kind === 'hive_tyrant' && this.enemies.length < 85) {
          for (let t = 0; t < 2; t++) {
            const ta = this.animTime + t * Math.PI;
            this.enemies.push(
              this.createEnemy('termagant', e.x + Math.cos(ta) * 65, e.y + Math.sin(ta) * 65)
            );
          }
        }
        e.attackState = 'idle';
        e.attackCooldown = 3.8;
      }
      return { vx: 0, vy: 0 };
    }

    if (e.attackState === 'windup_barrage') {
      if (e.attackTimer <= 0) {
        for (let s = 0; s < 8; s++) {
          const a = (Math.PI * 2 * s) / 8 + this.animTime;
          this.enemyProjectiles.push({
            x: e.x,
            y: e.y,
            vx: Math.cos(a) * 235,
            vy: Math.sin(a) * 235,
            radius: 8,
            damage: Math.round(15 * dmgScale),
            life: 2.4,
            color: '#f97316',
          });
        }
        e.attackState = 'idle';
        e.attackCooldown = 3.6;
      }
      return { vx: dirX * 22, vy: dirY * 22 };
    }

    return null;
  }

  private updateEnemyProjectiles(dt: number): void {
    for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
      const ep = this.enemyProjectiles[i];
      ep.life -= dt;
      ep.x += ep.vx * dt;
      ep.y += ep.vy * dt;
      if (ep.life <= 0) {
        this.enemyProjectiles.splice(i, 1);
        continue;
      }
      if (Math.hypot(ep.x - this.px, ep.y - this.py) < ep.radius + 15) {
        this.damagePlayer(ep.damage);
        this.particles.spawnExplosion(ep.x, ep.y, 26, 'acid');
        this.enemyProjectiles.splice(i, 1);
      }
    }
  }

  private damagePlayer(rawAmount: number): void {
    if (this.invulnTimer > 0 || this.ended) return;

    const mitigated = Math.max(2, Math.round(rawAmount - this.stats.armor));
    this.invulnTimer = 0.45;
    this.shieldRegenDelay = 5.5;

    let remaining = mitigated;
    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, remaining);
      this.shield -= absorbed;
      remaining -= absorbed;
      soundEngine.playShieldAbsorb();
      this.particles.shockwaves.push({
        x: this.px,
        y: this.py,
        radius: 18,
        maxRadius: 52,
        color: '#38bdf8',
        lineWidth: 3,
        life: 0,
        maxLife: 0.22,
      });
    }

    if (remaining > 0) {
      this.hp = Math.max(0, this.hp - remaining);
      this.hitFlash = 0.16;
      this.particles.addShake(6.5);
      soundEngine.playPlayerHit();
      this.particles.spawnDamageNumber(this.px, this.py - 26, remaining, 'bleed');
    }

    if ((this.stats.thornsShockwave || this.stats.flashbangPlating) && this.thornsCooldown <= 0) {
      this.thornsCooldown = 2.7;
      this.triggerExplosion(
        this.px,
        this.py,
        145,
        this.stats.damage * 1.1,
        this.stats.flashbangPlating ? 'holy' : 'fire'
      );
    }

    if (this.stats.aegisRetaliation) {
      for (let r = 0; r < 6; r++) {
        const ang = (r * Math.PI * 2) / 6 + this.animTime;
        this.projectiles.push({
          x: this.px,
          y: this.py,
          vx: Math.cos(ang) * 580,
          vy: Math.sin(ang) * 580,
          angle: ang,
          damage: this.stats.damage * 0.9,
          isCrit: false,
          life: 0,
          maxLife: 0.55,
          pierceLeft: 1,
          ricochetLeft: 0,
          explosionRadius: 32,
          hitIds: new Set<number>(),
          kind: 'bolt',
          siege: false,
          heavy: false,
          plasma: this.stats.vengeancePlasma,
          canSplit: false,
          damageGroup: 'ballistic',
        });
      }
    }

    if (this.stats.deathCompanyKeystone) {
      this.deathCompanySurgeTimer = 4.0;
      this.triggerExplosion(this.px, this.py, 175, this.stats.damage * 1.85, 'blood');
    }

    if (this.hp <= 0) {
      this.ended = true;
      soundEngine.playDefeat();
      this.particles.spawnExplosion(this.px, this.py, 95, 'blood');
      this.emitHud();
      this.callbacks.onDefeat(this.getSnapshot());
    }
  }

  private healPlayer(amount: number, isLifesteal = false): void {
    const cap =
      this.stats.deathCompanyKeystone && !isLifesteal
        ? this.stats.maxHp * 0.6
        : this.stats.maxHp;
    if (this.hp >= cap) return;
    const actual = Math.min(cap - this.hp, amount);
    if (actual <= 0) return;
    this.hp += actual;
    soundEngine.playHeal();
    this.particles.spawnDamageNumber(this.px, this.py - 28, actual, 'heal');
  }

  private updatePickups(dt: number): void {
    const magnetR = this.stats.pickupRadius;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      const dx = this.px - p.x;
      const dy = this.py - p.y;
      const dist = Math.hypot(dx, dy);

      if (dist < magnetR) {
        p.magnetized = true;
      }

      if (p.magnetized && dist > 1) {
        const pullSpeed = 520;
        p.x += (dx / dist) * pullSpeed * dt;
        p.y += (dy / dist) * pullSpeed * dt;
      }

      if (dist < 22) {
        if (p.kind === 'med_blood') {
          this.healPlayer(p.value, false);
          if (this.stats.bloodChaliceDrops) {
            this.particles.shockwaves.push({
              x: this.px,
              y: this.py,
              radius: 12,
              maxRadius: 85,
              color: '#ef4444',
              lineWidth: 2.5,
              life: 0,
              maxLife: 0.25,
            });
          }
        } else {
          this.gainXp(p.value * this.stats.xpMultiplier);
          this.xpCombo++;
          this.xpComboTimer = 0.75;
          soundEngine.playXpPickup(this.xpCombo);
        }
        this.pickups.splice(i, 1);
      }
    }

    if (this.pickups.length > 260) {
      this.pickups.splice(0, this.pickups.length - 260);
    }
  }

  private gainXp(amount: number): void {
    this.xp += amount;
    while (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level++;
      this.skillPoints++;
      // Tuned 4-Act XP curve: smooth rapid Lv 8-10 in Act I (0:00-2:30) for early Notable power!
      this.xpToNext = Math.round(14 + (this.level - 1) * 9 + Math.pow(this.level - 1, 1.25) * 2.2);
      this.healPlayer(10, false);
      soundEngine.playLevelUp();
      this.particles.shockwaves.push({
        x: this.px,
        y: this.py,
        radius: 14,
        maxRadius: 120,
        color: '#f0c975',
        fillColor: 'rgba(240, 201, 117, 0.16)',
        lineWidth: 4,
        life: 0,
        maxLife: 0.45,
      });
      this.callbacks.onLevelUp?.(this.level, this.skillPoints);
      this.emitHud();
    }
  }

  private render(): void {
    const ctx = this.ctx;
    const viewW = window.innerWidth;
    const viewH = window.innerHeight;

    ctx.save();
    ctx.clearRect(0, 0, viewW, viewH);

    const shakeX = (Math.random() - 0.5) * this.particles.screenShake * 1.8;
    const shakeY = (Math.random() - 0.5) * this.particles.screenShake * 1.8;
    ctx.translate(
      Math.round(viewW / 2 - this.camX + shakeX),
      Math.round(viewH / 2 - this.camY + shakeY)
    );

    // 1. Dynamic Map Terrain (Baal Desert vs Polar Macragge Fortress)
    renderMapTerrain(ctx, this.camX, this.camY, viewW, viewH, this.map);

    // 2. Ground Scorch & Ichor Decals
    this.particles.renderDecals(ctx);

    // 3. Player Ground Hazard Zones
    for (const z of this.hazards) {
      const fade = z.life > z.maxLife - 0.7 ? (z.maxLife - z.life) / 0.7 : 1;
      ctx.save();
      if (z.kind === 'consecrated') {
        ctx.globalAlpha = 0.6 * fade;
        ctx.translate(z.x, z.y);
        ctx.rotate(this.animTime * 0.45);
        ctx.strokeStyle = '#f0c975';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let p = 0; p < 8; p++) {
          const a = (p * Math.PI) / 4;
          ctx.moveTo(Math.cos(a) * z.radius * 0.4, Math.sin(a) * z.radius * 0.4);
          ctx.lineTo(Math.cos(a) * z.radius, Math.sin(a) * z.radius);
        }
        ctx.stroke();
      } else {
        ctx.globalAlpha = 0.54 * fade;
        const grad = ctx.createRadialGradient(z.x, z.y, 4, z.x, z.y, z.radius);
        if (z.kind === 'acid') {
          grad.addColorStop(0, 'rgba(163, 230, 53, 0.85)');
          grad.addColorStop(0.65, 'rgba(101, 163, 13, 0.5)');
          grad.addColorStop(1, 'rgba(54, 83, 20, 0)');
        } else if (z.kind === 'blood_fire') {
          grad.addColorStop(0, 'rgba(239, 68, 68, 0.85)');
          grad.addColorStop(0.65, 'rgba(153, 27, 27, 0.55)');
          grad.addColorStop(1, 'rgba(69, 10, 10, 0)');
        } else {
          grad.addColorStop(0, 'rgba(251, 191, 36, 0.85)');
          grad.addColorStop(0.55, 'rgba(234, 88, 12, 0.58)');
          grad.addColorStop(1, 'rgba(124, 45, 18, 0)');
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 3b. Enemy Acidic Hemolymph Pools (faint telegraph before arming!)
    for (const pool of this.enemyAcidPools) {
      const armed = pool.life >= pool.armDelay;
      const fade = pool.life > pool.maxLife - 0.6 ? (pool.maxLife - pool.life) / 0.6 : 1;
      ctx.save();
      ctx.globalAlpha = (armed ? 0.58 : 0.34) * fade;
      if (!armed) {
        const p = pool.life / pool.armDelay;
        ctx.strokeStyle = '#a3e635';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(pool.x, pool.y, pool.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(132, 204, 22, 0.22)';
        ctx.beginPath();
        ctx.arc(pool.x, pool.y, pool.radius * p, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const g = ctx.createRadialGradient(pool.x, pool.y, 2, pool.x, pool.y, pool.radius);
        g.addColorStop(0, 'rgba(190, 242, 100, 0.85)');
        g.addColorStop(0.65, 'rgba(101, 163, 13, 0.55)');
        g.addColorStop(1, 'rgba(54, 83, 20, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(pool.x, pool.y, pool.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 3c. Boss / Mini-Boss Ground Warning Telegraphs (Lanes, Circles, Cones!)
    for (const tg of this.telegraphs) {
      const progress = Math.min(1, tg.timer / tg.duration);
      ctx.save();
      if (tg.kind === 'lane') {
        ctx.translate(tg.x, tg.y);
        ctx.rotate(tg.angle);
        ctx.fillStyle = 'rgba(220, 38, 38, 0.16)';
        ctx.fillRect(0, -tg.width / 2, tg.length, tg.width);
        ctx.fillStyle = `rgba(239, 68, 68, ${0.24 + progress * 0.28})`;
        ctx.fillRect(0, -tg.width / 2, tg.length * progress, tg.width);
        ctx.strokeStyle = tg.color;
        ctx.lineWidth = 2.2;
        ctx.strokeRect(0, -tg.width / 2, tg.length, tg.width);
      } else if (tg.kind === 'circle') {
        ctx.translate(tg.x, tg.y);
        ctx.fillStyle = `rgba(239, 68, 68, ${0.14 + progress * 0.22})`;
        ctx.beginPath();
        ctx.arc(0, 0, tg.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = tg.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, tg.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, tg.radius * progress, 0, Math.PI * 2);
        ctx.stroke();
      } else if (tg.kind === 'cone') {
        ctx.translate(tg.x, tg.y);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, tg.radius, tg.angle - tg.arc / 2, tg.angle + tg.arc / 2);
        ctx.closePath();
        ctx.fillStyle = `rgba(239, 68, 68, ${0.16 + progress * 0.24})`;
        ctx.fill();
        ctx.strokeStyle = tg.color;
        ctx.lineWidth = 2.4;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, tg.radius * progress, tg.angle - tg.arc / 2, tg.angle + tg.arc / 2);
        ctx.closePath();
        ctx.fillStyle = 'rgba(248, 113, 113, 0.26)';
        ctx.fill();
      }
      ctx.restore();
    }

    // 3d. Macragge Mycetic Spore Crash Telegraphs + Descending Bio-Pod
    for (const sc of this.sporeCrashes) {
      const progress = Math.min(1, sc.timer / sc.duration);
      ctx.save();
      ctx.translate(sc.x, sc.y);
      ctx.fillStyle = `rgba(220, 38, 38, ${0.14 + progress * 0.24})`;
      ctx.beginPath();
      ctx.arc(0, 0, sc.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([8, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, sc.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      // Converging drop ring
      ctx.strokeStyle = '#fca5a5';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, sc.radius * (1 - progress * 0.85), 0, Math.PI * 2);
      ctx.stroke();

      // Descending Mycetic Spore Pod silhouette streaking down
      if (progress > 0.35) {
        const podAlt = (1 - progress) * 520;
        ctx.fillStyle = '#0f1c3d';
        ctx.strokeStyle = '#b83743';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(0, -podAlt, 16, 24, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Atmospheric re-entry flame wake
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.72)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, -podAlt - 22);
        ctx.lineTo(0, -podAlt - 75);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4. Orbital Strike Warning Reticles
    for (const os of this.orbitalStrikes) {
      const progress = os.timer / os.maxDelay;
      ctx.save();
      ctx.translate(os.x, os.y);
      ctx.strokeStyle = `rgba(239, 68, 68, ${0.45 + progress * 0.55})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, os.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, os.radius * (1 - progress * 0.85), 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-os.radius, 0);
      ctx.lineTo(os.radius, 0);
      ctx.moveTo(0, -os.radius);
      ctx.lineTo(0, os.radius);
      ctx.stroke();
      ctx.restore();
    }

    // 4b. Synapse Champion Psychic Tether Beams (readable link to buffed swarm!)
    const isBehemoth = this.map.hivePalette === 'behemoth';
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const champ of this.enemies) {
      if (champ.hp <= 0 || (!champ.isSynapseChampion && !(champ.kind === 'hive_tyrant' && champ.bossPhase === 2))) {
        continue;
      }
      const maxRange = champ.kind === 'hive_tyrant' ? 240 : EVOLUTION_BALANCE.synapseBuffRadius;
      let links = 0;
      for (const ally of this.enemies) {
        if (ally.hp <= 0 || ally.id === champ.id || ally.isSynapseChampion) continue;
        if (Math.hypot(ally.x - champ.x, ally.y - champ.y) <= maxRange) {
          ctx.strokeStyle = isBehemoth
            ? 'rgba(56, 189, 248, 0.34)'
            : 'rgba(192, 132, 252, 0.36)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(champ.x, champ.y - 10);
          ctx.lineTo(ally.x, ally.y - 4);
          ctx.stroke();
          links++;
          if (links >= 6) break;
        }
      }
    }
    ctx.restore();

    // 5. Iron Halo Rotating Golden Aura
    if (this.stats.ironHaloAura) {
      ctx.save();
      ctx.translate(this.px, this.py);
      ctx.rotate(this.animTime * 1.1);
      ctx.strokeStyle = 'rgba(240, 201, 117, 0.52)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const r = 110;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    // 6. Auspex Targeting Laser Sightline
    if (this.stats.auspexLaser && this.lockedTarget && this.lockedTarget.hp > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.52)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(this.px, this.py - 2);
      ctx.lineTo(this.lockedTarget.x, this.lockedTarget.y);
      ctx.stroke();
      ctx.strokeStyle = '#ef4444';
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(this.lockedTarget.x, this.lockedTarget.y, this.lockedTarget.radius + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 7. Pickups
    for (const p of this.pickups) {
      drawPickup(ctx, p.x, p.y, p.kind, this.animTime);
    }

    // 8. Deployed Tarantula Sentry Turrets
    for (const t of this.turrets) {
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.fillStyle = '#272422';
      ctx.strokeStyle = '#090707';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#d4a652';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-9, -9, 18, 18);
      ctx.rotate(t.angle);
      ctx.fillStyle = '#52525b';
      ctx.fillRect(0, -6, 20, 4);
      ctx.fillRect(0, 2, 20, 4);
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(-6, -7, 12, 14);
      ctx.restore();
    }

    // 9. Depth-sorted Actors
    const renderList: Array<{ y: number; draw: () => void }> = [];

    renderList.push({
      y: this.py,
      draw: () => {
        if (
          this.deathCompanySurgeTimer > 0 ||
          this.stats.angelOfWrathKeystone ||
          (this.stats.lastStandFury && this.hp / this.stats.maxHp <= 0.55)
        ) {
          ctx.save();
          ctx.strokeStyle =
            this.deathCompanySurgeTimer > 0
              ? 'rgba(239, 68, 68, 0.75)'
              : 'rgba(251, 191, 36, 0.72)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(this.px, this.py, 27 + Math.sin(this.animTime * 14) * 3, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        drawSpaceMarine(
          ctx,
          this.px,
          this.py,
          this.facingAngle,
          this.animTime,
          this.isMoving,
          this.weapon.id,
          this.hitFlash,
          this.attackRecoil,
          this.character.primaryColor,
          this.character.trimColor,
          this.stats.blackRageKeystone || this.deathCompanySurgeTimer > 0
        );

        if (this.shield > 0) {
          ctx.save();
          ctx.strokeStyle = 'rgba(96, 165, 250, 0.8)';
          ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(this.px, this.py - 2, 25, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        const bw = 38;
        const bh = 5;
        ctx.fillStyle = '#090707';
        ctx.fillRect(this.px - bw / 2 - 1, this.py + 21, bw + 2, bh + 2);
        const ratio = Math.max(0, this.hp / this.stats.maxHp);
        ctx.fillStyle = ratio > 0.35 ? '#dc2626' : '#f97316';
        ctx.fillRect(this.px - bw / 2, this.py + 22, bw * ratio, bh);
        if (this.stats.rosariusShieldMax > 0 && this.shield > 0) {
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(
            this.px - bw / 2,
            this.py + 19,
            bw * Math.min(1, this.shield / this.stats.rosariusShieldMax),
            2.5
          );
        }
      },
    });

    const hasChitin = this.evolution.has('chitinous_hardening');
    const hasBlastCarapace = this.evolution.has('blast_absorbing_carapace');
    const hasSporeBurst = this.evolution.has('spore_burst');

    for (const e of this.enemies) {
      renderList.push({
        y: e.y,
        draw: () =>
          drawTyranid(
            ctx,
            e.x,
            e.y,
            e.kind,
            e.facingLeft,
            this.animTime + e.animOffset,
            e.hitFlash,
            e.bleedStacks,
            e.hp / e.maxHp,
            e.attackState !== 'idle',
            {
              hivePalette: this.map.hivePalette,
              chitinHardening: hasChitin,
              blastCarapace: hasBlastCarapace,
              adrenalSurge: e.adrenalTimer > 0,
              sporeTelegraph: hasSporeBurst && e.kind === 'termagant' && e.shootCooldown <= 0.35,
              isSynapseChampion: e.isSynapseChampion,
              synapseBuffed: e.synapseBuffed,
              stunned: e.stunTimer > 0,
              bossPhase: e.bossPhase,
            }
          ),
      });
    }

    renderList.sort((a, b) => a.y - b.y);
    for (const item of renderList) {
      item.draw();
    }

    // 10. Orbiting Imperial Servo-Skulls
    if (this.stats.servoSkullCount > 0) {
      for (let i = 0; i < this.stats.servoSkullCount; i++) {
        const orbitAng = this.animTime * 2.1 + (i * Math.PI * 2) / this.stats.servoSkullCount;
        const sx = this.px + Math.cos(orbitAng) * 52;
        const sy = this.py + Math.sin(orbitAng) * 52 - 12 + Math.sin(this.animTime * 6 + i) * 3;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.fillStyle = '#e7dcc5';
        ctx.strokeStyle = '#090707';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(2.5, -1, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#d4a652';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, 10.5, 0.3, Math.PI * 1.4);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 11. Orbiting Spectral Chainswords
    if (this.stats.orbitingBladesCount > 0) {
      const orbitR = 78;
      const bladeSpeed = this.stats.angelOfWrathKeystone ? 5.6 : 4.1;
      for (let b = 0; b < this.stats.orbitingBladesCount; b++) {
        const ang =
          this.animTime * bladeSpeed + (b * Math.PI * 2) / this.stats.orbitingBladesCount;
        const bx = this.px + Math.cos(ang) * orbitR;
        const by = this.py + Math.sin(ang) * orbitR;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(ang + Math.PI / 2);
        ctx.fillStyle = this.stats.angelOfWrathKeystone ? '#f97316' : '#dc2626';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.8;
        ctx.fillRect(-16, -4, 32, 8);
        ctx.strokeRect(-16, -4, 32, 8);
        ctx.fillStyle = '#fef9c3';
        ctx.fillRect(-12, 4, 24, 2.5);
        ctx.restore();
      }
    }

    // 12. Arcing Frag Grenades
    for (const g of this.grenades) {
      const p = Math.min(1, g.t / g.duration);
      const gx = g.startX + (g.targetX - g.startX) * p;
      const gy = g.startY + (g.targetY - g.startY) * p;
      const arcH = Math.sin(p * Math.PI) * 65;
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(gx, gy + 4, 6, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4d7c0f';
      ctx.strokeStyle = '#090707';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(gx, gy - arcH, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f97316';
      ctx.fillRect(gx - 1.5, gy - arcH - 8, 3, 3);
      ctx.restore();
    }

    // 13. Player Projectiles
    for (const p of this.projectiles) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      if (p.kind === 'bolt') {
        const len = p.siege ? 23 : 17;
        const thick = p.siege ? 6.8 : 4.4;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const halo = ctx.createRadialGradient(0, 0, 1, 0, 0, p.siege ? 24 : 16);
        if (p.plasma) {
          halo.addColorStop(0, 'rgba(224, 242, 254, 0.9)');
          halo.addColorStop(0.5, 'rgba(56, 189, 248, 0.45)');
          halo.addColorStop(1, 'rgba(14, 165, 233, 0)');
        } else {
          halo.addColorStop(0, 'rgba(255, 251, 235, 0.9)');
          halo.addColorStop(0.45, 'rgba(249, 115, 22, 0.48)');
          halo.addColorStop(1, 'rgba(220, 38, 38, 0)');
        }
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, p.siege ? 24 : 16, 0, Math.PI * 2);
        ctx.fill();

        const grad = ctx.createLinearGradient(-len * 1.9, 0, len * 0.6, 0);
        if (p.plasma) {
          grad.addColorStop(0, 'rgba(14, 165, 233, 0)');
          grad.addColorStop(0.5, '#38bdf8');
          grad.addColorStop(1, '#f0f9ff');
        } else {
          grad.addColorStop(0, 'rgba(239, 68, 68, 0)');
          grad.addColorStop(0.42, '#ea580c');
          grad.addColorStop(0.8, '#fbbf24');
          grad.addColorStop(1, '#fffbeb');
        }
        ctx.fillStyle = grad;
        ctx.fillRect(-len * 1.9, -thick * 0.72, len * 2.5, thick * 1.44);
        ctx.restore();

        ctx.fillStyle = p.plasma ? '#e0f2fe' : p.siege ? '#fef08a' : '#fffbeb';
        ctx.strokeStyle = '#18181b';
        ctx.lineWidth = 1.5;
        ctx.fillRect(-2, -thick / 2, len * 0.52, thick);
        ctx.strokeRect(-2, -thick / 2, len * 0.52, thick);
      } else {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = p.heavy ? '#f97316' : '#fb7185';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(-8, 0, 22, -0.9, 0.9);
        ctx.stroke();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(-6, 0, 22, -0.75, 0.75);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    // 14. Enemy Projectiles
    for (const ep of this.enemyProjectiles) {
      ctx.save();
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle =
        ep.color === '#38bdf8'
          ? 'rgba(56, 189, 248, 0.45)'
          : ep.color === '#ef4444' || ep.color === '#f43f5e'
            ? 'rgba(239, 68, 68, 0.42)'
            : 'rgba(132, 204, 22, 0.42)';
      ctx.beginPath();
      ctx.arc(ep.x, ep.y, ep.radius + 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = ep.color;
      ctx.strokeStyle = '#090707';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ep.x, ep.y, ep.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 15. VFX & Floating Numbers
    this.particles.renderVfx(ctx);
    this.particles.renderFloatingTexts(ctx);

    ctx.restore();

    // 16. Screen-Space Atmospheric Weather Layer (Baal Ash/Embers vs Macragge Snow + Polar Squall)
    if (this.map.terrainStyle === 'macragge_polar') {
      const snowCount = Math.round(32 + this.polarSquallIntensity * 68);
      const windX = 115 + this.polarSquallIntensity * 240;
      const fallY = 72 + this.polarSquallIntensity * 55;
      ctx.save();
      ctx.strokeStyle = `rgba(224, 242, 254, ${0.28 + this.polarSquallIntensity * 0.25})`;
      ctx.lineCap = 'round';
      for (let i = 0; i < snowCount; i++) {
        const seed = i * 83.7;
        const speedMult = 0.7 + (i % 5) * 0.16;
        const sx =
          (((seed * 19 + this.animTime * windX * speedMult - this.camX * 0.2) % (viewW + 80)) +
            (viewW + 80)) %
            (viewW + 80) -
          40;
        const sy =
          (((seed * 31 + this.animTime * fallY * speedMult - this.camY * 0.2) % (viewH + 80)) +
            (viewH + 80)) %
            (viewH + 80) -
          40;
        const streakLen = 5 + this.polarSquallIntensity * 14 + (i % 3) * 2;
        ctx.lineWidth = i % 4 === 0 ? 2 : 1.3;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + streakLen, sy + streakLen * (0.45 - this.polarSquallIntensity * 0.2));
        ctx.stroke();
      }
      ctx.restore();
    } else {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 24; i++) {
        const seed = i * 97.3;
        const mx =
          (((seed * 13 + this.animTime * (18 + (i % 5) * 6) - this.camX * 0.25) % (viewW + 40)) +
            (viewW + 40)) %
            (viewW + 40) -
          20;
        const my =
          (((seed * 29 + this.animTime * (10 + (i % 4) * 4) - this.camY * 0.25) % (viewH + 40)) +
            (viewH + 40)) %
            (viewH + 40) -
          20;
        const alpha = 0.16 + Math.sin(this.animTime * 2.5 + seed) * 0.12;
        ctx.fillStyle =
          this.shadowWarpIntensity > 0.3 && i % 4 === 0
            ? `rgba(192, 132, 252, ${alpha * this.shadowWarpIntensity})`
            : i % 3 === 0
              ? `rgba(251, 146, 60, ${alpha})`
              : `rgba(214, 195, 165, ${alpha * 0.7})`;
        const sz = i % 3 === 0 ? 2.4 : 1.8;
        ctx.fillRect(mx, my, sz, sz);
      }
      ctx.restore();
    }

    // 17. Shadow in the Warp Subtle Atmospheric Wash (Act III+)
    if (this.shadowWarpIntensity > 0.02) {
      ctx.save();
      ctx.fillStyle = `rgba(26, 8, 38, ${0.15 * this.shadowWarpIntensity})`;
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.restore();
    }

    // 18. Grimdark / Polar Squall Vignette
    const innerR = Math.min(viewW, viewH) * (0.34 - this.polarSquallIntensity * 0.1);
    const vig = ctx.createRadialGradient(
      viewW / 2,
      viewH / 2,
      innerR,
      viewW / 2,
      viewH / 2,
      Math.hypot(viewW, viewH) * 0.58
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    if (this.map.terrainStyle === 'macragge_polar') {
      vig.addColorStop(
        1,
        `rgba(10, 22, 38, ${0.58 + this.polarSquallIntensity * 0.24})`
      );
    } else {
      vig.addColorStop(
        1,
        `rgba(10, 5, 4, ${0.62 + this.shadowWarpIntensity * 0.12})`
      );
    }
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, viewW, viewH);
  }
}
