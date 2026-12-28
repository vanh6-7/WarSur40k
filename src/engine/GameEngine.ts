import {
  CharacterConfig,
  ComputedPlayerStats,
  EnemyKind,
  HudSnapshot,
  MapConfig,
  SkillTreeConfig,
  WeaponConfig,
} from '../types/game';
import { computePlayerStats } from './SkillTreeCalc';
import { ParticleSystem } from './ParticleSystem';
import { soundEngine } from './SoundEngine';
import { drawPickup, drawSpaceMarine, drawTyranid, renderBaalTerrain } from './SpriteRenderer';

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
  shootCooldown: number;
  chargeState: 'idle' | 'windup' | 'charging';
  chargeTimer: number;
  chargeDirX: number;
  chargeDirY: number;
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

  private allocatedNodes: Set<string>;
  private stats: ComputedPlayerStats;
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
  private xpToNext = 20;
  private skillPoints = 2; // Start with 2 tactical points so players immediately test the 49-node web!
  private kills = 0;
  private damageDealt = 0;
  private xpCombo = 0;
  private xpComboTimer = 0;

  // Wave & Boss
  private currentWaveIdx = 0;
  private spawnTimer = 0;
  private bossSpawned = false;
  private bossEntityId: number | null = null;
  private waveAnnouncement: string | null = null;
  private waveAnnouncementTimer = 0;

  // Entities
  private nextEntityId = 1;
  private enemies: EnemyEntity[] = [];
  private projectiles: PlayerProjectile[] = [];
  private enemyProjectiles: EnemyProjectile[] = [];
  private hazards: HazardZone[] = [];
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
    callbacks: GameEngineCallbacks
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
    this.allocatedNodes = new Set(initialAllocated);
    this.stats = computePlayerStats(character, weapon, skillTree, this.allocatedNodes);
    this.hp = this.stats.maxHp;
    this.shield = this.stats.rosariusShieldMax;

    this.bindInput();
    this.handleResize();
    this.showAnnouncement(`Wave 1 · ${this.map.waves[0]?.title ?? 'Vanguard Brood'}`);
    this.emitHud();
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
      waveNumber: wave?.waveNumber ?? 1,
      waveTitle: wave?.title ?? 'Vanguard Brood',
      waveAnnouncement: this.waveAnnouncementTimer > 0 ? this.waveAnnouncement : null,
      bossActive: Boolean(boss),
      bossName: this.map.bossName,
      bossHp: boss ? Math.max(0, Math.ceil(boss.hp)) : 0,
      bossMaxHp: boss ? boss.maxHp : 1,
      damageDealt: Math.round(this.damageDealt),
      isManualAim: this.isManualAim,
    };
  }

  private emitHud(): void {
    this.callbacks.onHudUpdate(this.getSnapshot());
  }

  private showAnnouncement(text: string): void {
    this.waveAnnouncement = text;
    this.waveAnnouncementTimer = 3.4;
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

      // Golden wind trail for Momentum Frenzy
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

      // Fiery trails behind boots (Jump-Pack Impulse / Jet-Exhaust Scorch / Sanguine Trail)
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

    // Determine facing angle & locked target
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

    // 1. SERVO-SKULLS (Bolter Command Branch)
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
              45
            );
          } else {
            this.servoCooldowns[i] = 0.25;
          }
        }
      }
    }

    // 2. ORBITAL LANCE STRIKE (Bolter Explosives / Command)
    if (this.stats.orbitalStrikeLevel > 0) {
      this.orbitalCooldown -= dt;
      if (this.orbitalCooldown <= 0 && this.enemies.length > 0) {
        const baseCd = Math.max(3.2, (8.6 - (this.stats.orbitalStrikeLevel - 1) * 1.4) * cdMult);
        this.orbitalCooldown = baseCd;
        // Pick a clustered target near player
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

    // 3. TARANTULA SENTRY TURRET DROP (Bolter Command)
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

    // 4. IRON HALO AURA (Bolter Command)
    if (this.stats.ironHaloAura) {
      this.haloPulseAccum += dt;
      if (this.haloPulseAccum >= 0.45) {
        this.haloPulseAccum = 0;
        const haloR = 112;
        for (const e of this.enemies) {
          if (e.hp <= 0) continue;
          if (Math.hypot(e.x - this.px, e.y - this.py) <= haloR + e.radius) {
            e.slowTimer = 0.7;
            this.damageEnemy(e, this.stats.damage * 0.34 * dmgMult, 'explosion', 0, 0);
          }
        }
      }
    }

    // 5. BANNER OF MACRAGGE PULSE (Bolter Command)
    if (this.stats.bannerOfMacragge) {
      this.bannerCooldown -= dt;
      if (this.bannerCooldown <= 0) {
        this.bannerCooldown = Math.max(3.5, 6.2 * cdMult);
        this.bannerBuffTimer = 3.2;
        this.triggerExplosion(this.px, this.py, 155, this.stats.damage * 0.8 * dmgMult, 'holy');
      }
    }

    // 6. DREADNOUGHT SEISMIC STOMP (Bolter Ceramite Keystone)
    if (this.stats.dreadnoughtKeystone) {
      this.dreadnoughtStompTimer -= dt;
      if (this.dreadnoughtStompTimer <= 0) {
        this.dreadnoughtStompTimer = 2.4;
        this.triggerExplosion(this.px, this.py, 140, this.stats.damage * 1.45, 'fire');
      }
    }

    // 7. JUMP-PACK METEOR SLAM (Chainsword Assault)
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

    // 8. FRAG GRENADE BELT / SALVO (Chainsword Assault)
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

    // 9. VANGUARD ORBITING SPECTRAL CHAINSWORDS (Chainsword Assault)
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
              90
            );
            e.bleedStacks = Math.min(5, e.bleedStacks + 1);
            e.bleedTimer = 3.2;
          }
        }
      }
    }

    // 10. GOLDEN HALO WARD (Chainsword Martyr — Purifies enemy projectiles!)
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

    // 11. CONSECRATED GROUND CATHEDRAL SIGIL (Chainsword Martyr)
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
      if (this.elapsedSec >= waves[i].startTimeSec) {
        if (i !== this.currentWaveIdx) {
          this.currentWaveIdx = i;
          const newWave = waves[i];
          this.showAnnouncement(`Wave ${newWave.waveNumber} · ${newWave.title}`);
          if (newWave.bossSpawn && !this.bossSpawned) {
            this.spawnBoss(newWave.bossSpawn);
          }
        }
        break;
      }
    }

    const activeWave = waves[this.currentWaveIdx];
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.enemies.length < activeWave.maxEnemies) {
      this.spawnTimer = activeWave.spawnIntervalSec;
      const batchSize = activeWave.waveNumber >= 4 ? 3 : activeWave.waveNumber >= 2 ? 2 : 1;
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

  private spawnEnemyAtEdge(kind: EnemyKind): void {
    const viewW = window.innerWidth;
    const viewH = window.innerHeight;
    const pad = 75;
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.hypot(viewW / 2, viewH / 2) + pad + Math.random() * 90;
    const x = this.px + Math.cos(angle) * dist;
    const y = this.py + Math.sin(angle) * dist;
    this.enemies.push(this.createEnemy(kind, x, y));
  }

  private spawnBoss(kind: EnemyKind): void {
    this.bossSpawned = true;
    const ang = Math.random() * Math.PI * 2;
    const dist = Math.max(window.innerWidth, window.innerHeight) * 0.56;
    const boss = this.createEnemy(
      kind,
      this.px + Math.cos(ang) * dist,
      this.py + Math.sin(ang) * dist
    );
    this.bossEntityId = boss.id;
    this.enemies.push(boss);
    soundEngine.playBossHorn();
    this.particles.addShake(11);
    this.showAnnouncement(`APEX THREAT · ${this.map.bossName}`);
  }

  private createEnemy(kind: EnemyKind, x: number, y: number): EnemyEntity {
    const waveScale = 1 + this.currentWaveIdx * 0.16;
    const id = this.nextEntityId++;

    const base: Omit<EnemyEntity, 'kind' | 'radius' | 'hp' | 'maxHp' | 'speed' | 'contactDamage' | 'xpValue' | 'shootCooldown' | 'chargeTimer'> = {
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
      chargeState: 'idle',
      chargeDirX: 0,
      chargeDirY: 0,
      animOffset: Math.random() * 10,
      facingLeft: false,
    };

    switch (kind) {
      case 'termagant':
        return {
          ...base,
          kind,
          radius: 15,
          hp: Math.round(30 * waveScale),
          maxHp: Math.round(30 * waveScale),
          speed: 96,
          contactDamage: 10,
          xpValue: 10,
          shootCooldown: 1.4 + Math.random() * 1.4,
          chargeTimer: 0,
        };
      case 'genestealer':
        return {
          ...base,
          kind,
          radius: 17,
          hp: Math.round(60 * waveScale),
          maxHp: Math.round(60 * waveScale),
          speed: 148,
          contactDamage: 16,
          xpValue: 16,
          shootCooldown: 99,
          chargeTimer: 0,
        };
      case 'tyranid_warrior':
        return {
          ...base,
          kind,
          radius: 23,
          hp: Math.round(145 * waveScale),
          maxHp: Math.round(145 * waveScale),
          speed: 94,
          contactDamage: 22,
          xpValue: 28,
          shootCooldown: 99,
          chargeTimer: 0,
        };
      case 'carnifex':
        return {
          ...base,
          kind,
          radius: 38,
          hp: 2350,
          maxHp: 2350,
          speed: 92,
          contactDamage: 30,
          xpValue: 180,
          shootCooldown: 3.2,
          chargeTimer: 3.8,
        };
      case 'hormagaunt':
      default:
        return {
          ...base,
          kind: 'hormagaunt',
          radius: 15,
          hp: Math.round(34 * waveScale),
          maxHp: Math.round(34 * waveScale),
          speed: 124 + Math.random() * 16,
          contactDamage: 12,
          xpValue: 9,
          shootCooldown: 99,
          chargeTimer: 0,
        };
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

    // Melta-Tipped Warheads (Every 4th shot fires piercing searing Melta thermal beam!)
    if (this.stats.meltaEvery4 && this.shotCounter % 4 === 0) {
      const beamLen = 360;
      const endX = muzzleX + Math.cos(baseAngle) * beamLen;
      const endY = muzzleY + Math.sin(baseAngle) * beamLen;
      this.particles.spawnBeam(muzzleX, muzzleY, endX, endY, 18, '#f97316', '#fef9c3', 0.24);
      soundEngine.playLaserZap();
      this.particles.addShake(4.8);
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        // Point-to-segment distance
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
          this.damageEnemy(e, this.getEffectiveDamage() * 2.1, 'explosion', baseAngle, 120);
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

    // Cyclone Vortex pulls nearby xenos inward before damage!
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
        if (e.hp <= 0 || e.kind === 'carnifex') continue;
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

    // Twin-Fang Echo: schedules ghost-blade 2nd hit 0.18s later!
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

    // Sonic Saw Wave Notable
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
        this.stats.knockback * (isWhirlwind ? 1.45 : isGhost ? 0.5 : 1)
      );

      // Apply Bleed stacks
      const bleedApply = this.stats.guaranteedBleed ? 2 : 1;
      enemy.bleedStacks = Math.min(5, enemy.bleedStacks + bleedApply);
      enemy.bleedTimer = 3.8;

      // Exsanguinate Finisher: executes non-boss below 22% HP in gore burst!
      if (
        this.stats.exsanguinateExecute &&
        enemy.hp > 0 &&
        enemy.kind !== 'carnifex' &&
        enemy.hp / enemy.maxHp <= 0.22
      ) {
        this.particles.spawnExplosion(enemy.x, enemy.y, 68, 'blood');
        this.particles.spawnDamageNumber(enemy.x, enemy.y - 24, 0, 'exec');
        enemy.hp = 0;
        this.handleEnemyDeath(enemy, kbAngle);
        continue;
      }

      // Crimson Tether: lashes blood-tendrils to 2 nearby foes
      if (!isGhost && this.stats.crimsonTether && Math.random() < 0.55) {
        this.triggerArcChain(enemy, 2, dmg * 0.45, 'crimson');
      }

      // Chain-Lightning Teeth: crit cleaves arc electric lightning across 4 xenos!
      if (isCrit && this.stats.chainLightningTeeth) {
        this.triggerArcChain(enemy, 4, dmg * 0.55, 'electric');
      }

      // Red Thirst heal on crit cleave (bypasses Death Company cap!)
      if (isCrit && this.stats.redThirstLifesteal) {
        this.healPlayer(3, true);
      }
    }

    // Tactile micro screen-shake when cleaving through 3+ Tyranids simultaneously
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
      this.damageEnemy(next, arcDmg, palette === 'crimson' ? 'bleed' : 'explosion', 0, 25);
      if (palette === 'crimson') {
        next.bleedStacks = Math.min(5, next.bleedStacks + 1);
        next.bleedTimer = 3.5;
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
            p.kind === 'saw_wave' ? 85 : this.stats.knockback
          );

          if (p.kind === 'bolt') {
            // Bimodal Split-Shot: fractures into 2 V-angle secondary bolts!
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

            // Vengeance Plasma Lightning Arc
            if (p.plasma) {
              this.triggerArcChain(e, 2, p.damage * 0.45, 'electric');
            }

            // Micro-explosion / Siege Mortar / Plasma Blast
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
                e.id
              );
            }

            // Dragonfire Ground Fire Patch
            if (this.stats.dragonfireTrail) {
              this.spawnHazard(p.x, p.y, Math.max(40, p.explosionRadius * 0.78), p.damage * 0.55, 2.8, 'fire');
            }

            // Hellfire Mutagen Acid pool
            if (this.stats.hellfireAcid) {
              this.spawnHazard(p.x, p.y, Math.max(46, p.explosionRadius * 0.9), p.damage * 0.48, 3.4, 'acid');
            }

            // Ricochet logic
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
        // SOLAR ORBITAL LANCE DETONATION!
        this.particles.spawnBeam(os.x, os.y - 720, os.x, os.y, 44, '#f97316', '#fffbeb', 0.42);
        this.particles.spawnBeam(os.x, os.y - 720, os.x, os.y, 20, '#fef08a', '#ffffff', 0.35);
        this.triggerExplosion(os.x, os.y, os.radius, os.damage, 'fire');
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
    directHitId?: number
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
          palette === 'fire' || palette === 'holy' ? 130 : 60
        );
        if (palette === 'blood') {
          e.bleedStacks = Math.min(5, e.bleedStacks + 2);
          e.bleedTimer = 3.5;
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
              0
            );
            if (z.kind === 'blood_fire') {
              e.bleedStacks = Math.min(5, e.bleedStacks + 1);
              e.bleedTimer = 3;
            }
          }
        }
      }
    }
  }

  private damageEnemy(
    enemy: EnemyEntity,
    amount: number,
    kind: 'normal' | 'crit' | 'bleed' | 'explosion',
    knockbackAngle: number,
    knockbackForce: number
  ): void {
    if (enemy.hp <= 0) return;

    enemy.hp -= amount;
    enemy.hitFlash = 0.06; // Crisp 60ms pure-white hit flash!
    this.damageDealt += amount;

    if (knockbackForce > 0) {
      const resist =
        enemy.kind === 'carnifex' ? 0.1 : enemy.kind === 'tyranid_warrior' ? 0.4 : 1;
      enemy.vx += Math.cos(knockbackAngle) * knockbackForce * resist;
      enemy.vy += Math.sin(knockbackAngle) * knockbackForce * resist;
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
      soundEngine.playEnemyHit(kind === 'crit');
    }

    if (enemy.hp <= 0) {
      this.handleEnemyDeath(enemy, knockbackAngle);
    }
  }

  private handleEnemyDeath(enemy: EnemyEntity, deathAngle: number): void {
    this.kills++;
    const isBoss = enemy.kind === 'carnifex';
    soundEngine.playEnemyDeath(isBoss);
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

    this.pickups.push({
      x: enemy.x,
      y: enemy.y,
      kind: enemy.kind === 'tyranid_warrior' ? 'xp_relic' : 'xp_small',
      value: enemy.xpValue,
      magnetized: false,
    });

    const bloodChance =
      (enemy.kind === 'tyranid_warrior' ? 0.28 : 0.045) * (this.stats.bloodChaliceDrops ? 2 : 1);
    if (Math.random() < bloodChance) {
      this.pickups.push({
        x: enemy.x + (Math.random() - 0.5) * 20,
        y: enemy.y + (Math.random() - 0.5) * 20,
        kind: 'med_blood',
        value: 24,
        magnetized: false,
      });
    }
  }

  private updateEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hp <= 0) {
        this.enemies.splice(i, 1);
        continue;
      }

      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);

      if (e.bleedStacks > 0 && e.bleedTimer > 0) {
        e.bleedTimer -= dt;
        e.bleedTickAccum += dt;
        if (e.bleedTickAccum >= 0.45) {
          e.bleedTickAccum = 0;
          const bleedDmg = Math.max(2, this.stats.bleedDps * e.bleedStacks * 0.45);
          this.damageEnemy(e, bleedDmg, 'bleed', 0, 0);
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

      const slowFactor = e.slowTimer > 0 ? 0.62 : 1;
      let moveX = dirX * e.speed * slowFactor;
      let moveY = dirY * e.speed * slowFactor;

      if (e.kind === 'termagant') {
        if (dist < 225) {
          moveX *= 0.15;
          moveY *= 0.15;
        }
        e.shootCooldown -= dt;
        if (e.shootCooldown <= 0 && dist < 440) {
          e.shootCooldown = 2.5 + Math.random() * 1.1;
          this.enemyProjectiles.push({
            x: e.x + dirX * 16,
            y: e.y + dirY * 16,
            vx: dirX * 265,
            vy: dirY * 265,
            radius: 6,
            damage: 11,
            life: 2.3,
            color: '#84cc16',
          });
        }
      } else if (e.kind === 'carnifex') {
        e.chargeTimer -= dt;
        if (e.chargeState === 'idle') {
          if (e.chargeTimer <= 0) {
            e.chargeState = 'windup';
            e.chargeTimer = 0.72;
            e.chargeDirX = dirX;
            e.chargeDirY = dirY;
            soundEngine.playBossHorn();
            this.particles.addShake(5.5);
          }
        } else if (e.chargeState === 'windup') {
          moveX *= 0.1;
          moveY *= 0.1;
          if (e.chargeTimer <= 0) {
            e.chargeState = 'charging';
            e.chargeTimer = 0.85;
            this.particles.addShake(7);
          }
        } else if (e.chargeState === 'charging') {
          moveX = e.chargeDirX * 365;
          moveY = e.chargeDirY * 365;
          if (e.chargeTimer <= 0) {
            e.chargeState = 'idle';
            e.chargeTimer = 4.2;
            for (let s = 0; s < 6; s++) {
              const a = (Math.PI * 2 * s) / 6 + this.animTime;
              this.enemyProjectiles.push({
                x: e.x,
                y: e.y,
                vx: Math.cos(a) * 240,
                vy: Math.sin(a) * 240,
                radius: 8,
                damage: 16,
                life: 2.6,
                color: '#ef4444',
              });
            }
          }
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

      if (e.kind !== 'carnifex' && dist > 1250) {
        const ang = Math.random() * Math.PI * 2;
        e.x = this.px + Math.cos(ang) * 650;
        e.y = this.py + Math.sin(ang) * 650;
      }

      if (dist < e.radius + 16) {
        this.damagePlayer(e.contactDamage);
      }
    }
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

    // Rosarius Force Shield absorbs damage first!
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

    // Reactive Flashbang Plating / Spiked Vambraces / Aegis Retaliation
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
        });
      }
    }

    // Vow of the Death Company Keystone: Massive Crimson Nova + 4s Berserk Surge!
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
        const pullSpeed = 500;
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
      // Snappy leveling curve tailored for exploring a massive 49-node web!
      this.xpToNext = Math.round(20 + (this.level - 1) * 14 + Math.pow(this.level - 1, 1.35) * 3.5);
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

    // 1. Baal Grimdark Terrain
    renderBaalTerrain(ctx, this.camX, this.camY, viewW, viewH, this.map);

    // 2. Ground Scorch & Ichor Decals
    this.particles.renderDecals(ctx);

    // 3. Ground Hazard Zones (Acid, Dragonfire, Sanguine Blood-Fire, Consecrated Sigil)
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
      // Converging inner lock ring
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

    // 5. Iron Halo Rotating Golden Aura around Space Marine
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
      // Tripod base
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
      // Rotating Twin-Linked Bolter Barrels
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
        // Last Stand Fury / Death Company / Angel of Wrath golden-crimson glow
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

        // Rosarius Shimmering Force Shield Sphere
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

        // Diegetic miniature health & shield bar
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
            e.chargeState !== 'idle'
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
        // Brass halo + ivory cranium + red bionic lens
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

    // 12. Arcing Imperial Frag Grenades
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

    // 13. Player Projectiles (Additive-blended glowing fiery tracers & plasma bolts!)
    for (const p of this.projectiles) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      if (p.kind === 'bolt') {
        const len = p.siege ? 23 : 17;
        const thick = p.siege ? 6.8 : 4.4;

        // Additive light halo & flaming rocket exhaust tail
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

        // Crisp dark-outlined warhead tip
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

    // 14. Enemy Bio-Acid Projectiles (Additive toxic glow)
    for (const ep of this.enemyProjectiles) {
      ctx.save();
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(132, 204, 22, 0.42)';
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

    // 15. Slashes, Beams, Lightning, Explosions, Particles & Floating Numbers
    this.particles.renderVfx(ctx);
    this.particles.renderFloatingTexts(ctx);

    ctx.restore();

    // 16. Ambient Drifting Baal Ash & Glowing Ember Motes (Screen-space depth layer)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 24; i++) {
      const seed = i * 97.3;
      const mx =
        ((seed * 13 + this.animTime * (18 + (i % 5) * 6) - this.camX * 0.25) % (viewW + 40) +
          (viewW + 40)) %
          (viewW + 40) -
        20;
      const my =
        ((seed * 29 + this.animTime * (10 + (i % 4) * 4) - this.camY * 0.25) % (viewH + 40) +
          (viewH + 40)) %
          (viewH + 40) -
        20;
      const alpha = 0.16 + Math.sin(this.animTime * 2.5 + seed) * 0.12;
      ctx.fillStyle = i % 3 === 0 ? `rgba(251, 146, 60, ${alpha})` : `rgba(214, 195, 165, ${alpha * 0.7})`;
      const sz = i % 3 === 0 ? 2.4 : 1.8;
      ctx.fillRect(mx, my, sz, sz);
    }
    ctx.restore();

    // 17. Grimdark Vignette
    const vig = ctx.createRadialGradient(
      viewW / 2,
      viewH / 2,
      Math.min(viewW, viewH) * 0.34,
      viewW / 2,
      viewH / 2,
      Math.hypot(viewW, viewH) * 0.58
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(10, 5, 4, 0.62)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, viewW, viewH);
  }
}
