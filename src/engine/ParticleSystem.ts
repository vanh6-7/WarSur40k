import { BakedSprite, PixelCanvas, spriteLoader } from './SpriteLoader';
import { getSpaceMarineBodySprite } from './sprites/SpaceMarineBaker';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  drag: number;
  gravity?: number;
  shape: 'circle' | 'square' | 'spark' | 'smoke' | 'chitin';
  rotation?: number;
  vRot?: number;
  additive?: boolean;
}

export interface ShellCasing {
  x: number;
  y: number;
  z: number; // height above ground
  vx: number;
  vy: number;
  vz: number;
  rotation: number;
  vRot: number;
  bounces: number;
  settled: boolean;
  life: number;
  maxLife: number;
}

export interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  fillColor?: string;
  lineWidth: number;
  life: number;
  maxLife: number;
}

export interface SlashEffect {
  x: number;
  y: number;
  angle: number;
  arc: number;
  radius: number;
  life: number;
  maxLife: number;
  color: string;
  coreColor: string;
  whirlwind: boolean;
  fiery: boolean;
  ghost?: boolean;
}

export interface LightningArc {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  coreColor: string;
  life: number;
  maxLife: number;
  seed: number;
}

export interface BeamEffect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  color: string;
  coreColor: string;
  life: number;
  maxLife: number;
}

export interface GroundDecal {
  x: number;
  y: number;
  radius: number;
  kind: 'scorch' | 'ichor_purple' | 'ichor_green' | 'blood';
  alpha: number;
  life: number;
  maxLife: number;
  seed: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
  isCrit: boolean;
}

export interface DashAfterimage {
  x: number;
  y: number;
  jumpHeight: number;
  flip: 1 | -1;
  blackRage: boolean;
  ultActive: boolean;
  life: number;
  maxLife: number;
}

/** Pre-baked crisp pixel-stepped glossy ichor puddles & scorch marks (4 variants per kind) */
function getPixelDecalSprite(kind: GroundDecal['kind'], variant: number): BakedSprite {
  const v = ((variant % 4) + 4) % 4;
  return spriteLoader.getOrBake(`decal_${kind}_v${v}`, () => {
    const pc = new PixelCanvas(32, 24);
    const ox = v % 2 === 0 ? 1 : -1;
    const oy = v >= 2 ? 1 : -1;

    if (kind === 'scorch') {
      // Stepped pixel blast crater soot
      pc.ellipse(16, 12, 13, 9, '#2b160e');
      pc.ellipse(16 + ox, 12 + oy, 10, 7, '#190c08');
      pc.ellipse(15, 11, 6, 4, '#0c0605');
      // Jagged outer soot flecks
      pc.rect(4, 7, 2, 2, '#1f0f09');
      pc.rect(26, 6, 2, 2, '#1f0f09');
      pc.rect(6, 17, 2, 2, '#1f0f09');
      pc.rect(25, 16, 2, 2, '#1f0f09');
      return { pixelCanvas: pc, anchorX: 16, anchorY: 12 };
    }

    // Glossy pitch-black/deep-purple Tyranid ichor puddle matching the reference art!
    const outer =
      kind === 'ichor_green'
        ? '#142607'
        : kind === 'blood'
          ? '#4a0b12'
          : '#0a080d';
    const mid =
      kind === 'ichor_green'
        ? '#2d5210'
        : kind === 'blood'
          ? '#7f141e'
          : '#16131c';
    const rim =
      kind === 'ichor_green'
        ? '#84cc16'
        : kind === 'blood'
          ? '#dc2626'
          : '#2f293b';
    const sheen =
      kind === 'ichor_green'
        ? '#d9f99d'
        : kind === 'blood'
          ? '#fca5a5'
          : '#9ca3af';

    // Irregular multi-lobe organic pixel puddle
    pc.ellipse(15, 12, 11, 7, outer);
    pc.ellipse(19 + ox, 14 + oy, 8, 5, outer);
    pc.ellipse(10 - ox, 13, 6, 4, outer);
    pc.ellipse(15, 12, 8, 5, mid);
    pc.ellipse(18 + ox, 13 + oy, 5, 3, mid);

    // Subtle rim contour & crisp glossy pixel specular highlights (wet tar/ichor look!)
    pc.line(10, 17, 20, 18, rim, 1);
    pc.rect(11, 9, 3, 1, sheen);
    pc.px(10, 10, sheen);
    pc.rect(20 + ox, 12 + oy, 2, 1, sheen);
    pc.px(14, 15, '#e5e7eb');

    // Scattered pixel splatter droplets around puddle
    pc.rect(3, 11 + oy, 2, 2, outer);
    pc.rect(27, 9 - oy, 2, 2, outer);
    pc.px(25, 18, outer);
    pc.px(7, 6, outer);

    return { pixelCanvas: pc, anchorX: 16, anchorY: 12 };
  });
}

export class ParticleSystem {
  public particles: Particle[] = [];
  public casings: ShellCasing[] = [];
  public shockwaves: Shockwave[] = [];
  public slashes: SlashEffect[] = [];
  public arcs: LightningArc[] = [];
  public beams: BeamEffect[] = [];
  public decals: GroundDecal[] = [];
  public floatingTexts: FloatingText[] = [];
  public afterimages: DashAfterimage[] = [];
  public screenShake = 0;

  public reset(): void {
    this.particles = [];
    this.casings = [];
    this.shockwaves = [];
    this.slashes = [];
    this.arcs = [];
    this.beams = [];
    this.decals = [];
    this.floatingTexts = [];
    this.afterimages = [];
    this.screenShake = 0;
  }

  public addShake(amount: number): void {
    this.screenShake = Math.min(24, Math.max(this.screenShake, amount));
  }

  public spawnDashAfterimage(
    x: number,
    y: number,
    jumpHeight: number,
    flip: 1 | -1,
    blackRage: boolean,
    ultActive: boolean
  ): void {
    this.afterimages.push({
      x,
      y,
      jumpHeight,
      flip,
      blackRage,
      ultActive,
      life: 0,
      maxLife: 0.24,
    });
    if (this.afterimages.length > 14) {
      this.afterimages.shift();
    }
  }

  public spawnJumpPackBurst(x: number, y: number, dirX: number, dirY: number): void {
    const backAng = Math.atan2(-dirY, -dirX);
    for (let i = 0; i < 16; i++) {
      const a = backAng + (Math.random() - 0.5) * 1.1;
      const spd = 95 + Math.random() * 190;
      const isSmoke = i % 4 === 0;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 10,
        y: y + (Math.random() - 0.5) * 10,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: isSmoke ? 8 : i % 2 === 0 ? 4 : 3,
        color: isSmoke
          ? '#261e1b'
          : i % 3 === 0
            ? '#fffbeb'
            : i % 2 === 0
              ? '#facc15'
              : '#f97316',
        alpha: isSmoke ? 0.72 : 1,
        life: 0,
        maxLife: isSmoke ? 0.34 : 0.16 + Math.random() * 0.12,
        drag: 0.88,
        shape: isSmoke ? 'smoke' : 'spark',
        rotation: a,
        additive: !isSmoke,
      });
    }
  }

  public spawnBossEntranceBurst(
    x: number,
    y: number,
    color: string,
    isFinalBoss: boolean
  ): void {
    const maxR = isFinalBoss ? 240 : 165;
    this.addShake(isFinalBoss ? 18 : 11);

    // Dual staggered seismic pixel shockwave rings
    this.shockwaves.push({
      x,
      y,
      radius: 18,
      maxRadius: maxR,
      color,
      lineWidth: isFinalBoss ? 6 : 4,
      life: 0,
      maxLife: 0.55,
    });
    this.shockwaves.push({
      x,
      y,
      radius: 10,
      maxRadius: maxR * 0.65,
      color: '#fef08a',
      lineWidth: 4,
      life: 0,
      maxLife: 0.36,
    });

    // Dramatic dark seismic dust + glowing chitin/energy sparks
    const count = isFinalBoss ? 36 : 22;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const spd = 90 + Math.random() * (isFinalBoss ? 250 : 170);
      const isSpark = i % 2 === 0;
      this.particles.push({
        x: x + Math.cos(a) * 14,
        y: y + Math.sin(a) * 14,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: isSpark ? 4 : 9,
        color: isSpark ? (i % 4 === 0 ? '#fef08a' : color) : '#181113',
        alpha: isSpark ? 1 : 0.78,
        life: 0,
        maxLife: isSpark ? 0.36 + Math.random() * 0.24 : 0.52 + Math.random() * 0.25,
        drag: 0.91,
        shape: isSpark ? 'spark' : 'smoke',
        rotation: a,
        additive: isSpark,
      });
    }
  }

  public spawnLightning(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    palette: 'electric' | 'crimson' = 'electric'
  ): void {
    this.arcs.push({
      x1,
      y1,
      x2,
      y2,
      color: palette === 'crimson' ? '#dc2626' : '#38bdf8',
      coreColor: palette === 'crimson' ? '#fecdd3' : '#f0f9ff',
      life: 0,
      maxLife: 0.18,
      seed: Math.random() * 100,
    });
  }

  public spawnBeam(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    width: number,
    color: string,
    coreColor: string,
    maxLife = 0.16
  ): void {
    this.beams.push({ x1, y1, x2, y2, width, color, coreColor, life: 0, maxLife });
  }

  public spawnExplosion(
    x: number,
    y: number,
    radius: number,
    palette: 'fire' | 'acid' | 'blood' | 'plasma' | 'holy' = 'fire'
  ): void {
    const scale = Math.max(0.65, radius / 45);
    this.addShake(Math.min(14, 3.0 * scale));

    const ringColor =
      palette === 'acid'
        ? '#84cc16'
        : palette === 'blood'
          ? '#ef4444'
          : palette === 'plasma'
            ? '#38bdf8'
            : palette === 'holy'
              ? '#fde047'
              : '#fbbf24';
    const fillColor =
      palette === 'acid'
        ? 'rgba(132, 204, 22, 0.22)'
        : palette === 'blood'
          ? 'rgba(220, 38, 38, 0.26)'
          : palette === 'plasma'
            ? 'rgba(56, 189, 248, 0.24)'
            : palette === 'holy'
              ? 'rgba(253, 224, 71, 0.24)'
              : 'rgba(249, 115, 22, 0.28)';

    this.shockwaves.push({
      x,
      y,
      radius: Math.max(8, radius * 0.2),
      maxRadius: radius,
      color: ringColor,
      fillColor,
      lineWidth: Math.max(2, Math.round(3.5 * scale)),
      life: 0,
      maxLife: 0.24 + Math.min(0.18, scale * 0.06),
    });

    if (palette === 'fire') {
      this.spawnDecal(x, y, radius * 0.65, 'scorch');
    } else if (palette === 'blood') {
      this.spawnDecal(x, y, radius * 0.58, 'blood');
    } else if (palette === 'acid') {
      this.spawnDecal(x, y, radius * 0.55, 'ichor_green');
    }

    const coreColors =
      palette === 'acid'
        ? ['#ecfccb', '#84cc16', '#4d7c0f']
        : palette === 'blood'
          ? ['#fca5a5', '#dc2626', '#7f1d1d']
          : palette === 'plasma'
            ? ['#f0f9ff', '#7dd3fc', '#0284c7']
            : palette === 'holy'
              ? ['#fefce8', '#fde047', '#d97706']
              : ['#fffbeb', '#facc15', '#f97316', '#dc2626'];

    const count = Math.min(34, Math.floor(12 + scale * 10));
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (55 + Math.random() * 205) * Math.sqrt(scale);
      this.particles.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 8,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: Math.max(2, Math.round((3 + Math.random() * 4) * Math.min(1.8, scale))),
        color: coreColors[Math.floor(Math.random() * coreColors.length)],
        alpha: 1,
        life: 0,
        maxLife: 0.22 + Math.random() * 0.26,
        drag: 0.9,
        shape: i % 3 === 0 ? 'spark' : 'square',
        rotation: ang,
        additive: palette !== 'blood',
      });
    }

    // Crisp chunky dark pixel smoke blocks
    const smokeCount = Math.min(9, Math.floor(3 + scale * 3));
    for (let i = 0; i < smokeCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (20 + Math.random() * 65) * Math.sqrt(scale);
      this.particles.push({
        x: x + (Math.random() - 0.5) * radius * 0.3,
        y: y + (Math.random() - 0.5) * radius * 0.3,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 14,
        size: Math.round((7 + Math.random() * 8) * Math.min(1.6, scale)),
        color: palette === 'acid' ? '#365314' : '#1b1715',
        alpha: 0.7,
        life: 0,
        maxLife: 0.42 + Math.random() * 0.32,
        drag: 0.94,
        shape: 'smoke',
      });
    }
  }

  public spawnMuzzleFlash(x: number, y: number, angle: number, heavy = false, plasma = false): void {
    const count = heavy ? 8 : 5;
    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * 0.55;
      const spd = 120 + Math.random() * 155;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle + spread) * spd,
        vy: Math.sin(angle + spread) * spd,
        size: heavy ? 4 : 3,
        color: plasma
          ? i % 2 === 0
            ? '#e0f2fe'
            : '#38bdf8'
          : i % 2 === 0
            ? '#fef08a'
            : '#f97316',
        alpha: 1,
        life: 0,
        maxLife: 0.09 + Math.random() * 0.06,
        drag: 0.84,
        shape: 'spark',
        rotation: angle + spread,
        additive: true,
      });
    }

    // Eject persistent brass shell casing
    const ejectAngle = angle + Math.PI * 0.52 + (Math.random() - 0.5) * 0.4;
    const ejectSpd = 68 + Math.random() * 52;
    this.casings.push({
      x: x - Math.cos(angle) * 10,
      y: y - Math.sin(angle) * 10,
      z: 10,
      vx: Math.cos(ejectAngle) * ejectSpd,
      vy: Math.sin(ejectAngle) * ejectSpd,
      vz: 95 + Math.random() * 45,
      rotation: Math.random() * Math.PI * 2,
      vRot: (Math.random() > 0.5 ? 1 : -1) * (10 + Math.random() * 12),
      bounces: 0,
      settled: false,
      life: 0,
      maxLife: 24,
    });

    if (this.casings.length > 140) {
      this.casings.shift();
    }
  }

  public spawnIchorSplatter(
    x: number,
    y: number,
    angle: number,
    isDeath = false,
    bioGreen = false
  ): void {
    const colors = bioGreen
      ? ['#142607', '#4d7c0f', '#84cc16', '#2e1040']
      : ['#0a080d', '#1d1226', '#4a154b', '#9f1239'];
    const count = isDeath ? 18 : 7;
    for (let i = 0; i < count; i++) {
      const a = angle + (Math.random() - 0.5) * (isDeath ? Math.PI * 2 : 1.15);
      const spd = 65 + Math.random() * (isDeath ? 210 : 120);
      const isChitinShard = isDeath && i % 4 === 0;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: isChitinShard ? 4 : Math.max(2, Math.round(2 + Math.random() * (isDeath ? 3 : 2))),
        color: isChitinShard ? '#3f1d59' : colors[Math.floor(Math.random() * colors.length)],
        alpha: 0.96,
        life: 0,
        maxLife: isDeath ? 0.3 + Math.random() * 0.3 : 0.2 + Math.random() * 0.18,
        drag: 0.87,
        shape: isChitinShard ? 'chitin' : 'square',
        rotation: Math.random() * Math.PI * 2,
        vRot: isChitinShard ? (Math.random() - 0.5) * 18 : 0,
      });
    }

    if (isDeath) {
      this.spawnDecal(
        x,
        y,
        18 + Math.random() * 14,
        bioGreen ? 'ichor_green' : 'ichor_purple'
      );
    }
  }

  public spawnSlash(
    x: number,
    y: number,
    angle: number,
    arc: number,
    radius: number,
    whirlwind: boolean,
    fiery: boolean,
    ghost = false
  ): void {
    this.slashes.push({
      x,
      y,
      angle,
      arc: whirlwind ? Math.PI * 2 : arc,
      radius,
      life: 0,
      maxLife: whirlwind ? 0.24 : 0.17,
      color: ghost ? '#f43f5e' : fiery ? '#f97316' : whirlwind ? '#dc2626' : '#e11d48',
      coreColor: ghost ? '#fda4af' : fiery ? '#fef08a' : '#fecdd3',
      whirlwind,
      fiery,
      ghost,
    });

    const sparkCount = whirlwind ? 20 : fiery ? 15 : 9;
    for (let i = 0; i < sparkCount; i++) {
      const t = whirlwind
        ? Math.random() * Math.PI * 2
        : angle - arc / 2 + Math.random() * arc;
      const dist = radius * (0.55 + Math.random() * 0.45);
      this.particles.push({
        x: x + Math.cos(t) * dist,
        y: y + Math.sin(t) * dist,
        vx: Math.cos(t + 0.4) * (95 + Math.random() * 95),
        vy: Math.sin(t + 0.4) * (95 + Math.random() * 95),
        size: fiery ? 4 : 3,
        color: fiery ? '#fde047' : i % 2 === 0 ? '#fde68a' : '#fb7185',
        alpha: 1,
        life: 0,
        maxLife: 0.16 + Math.random() * 0.14,
        drag: 0.88,
        shape: 'spark',
        rotation: t + 0.4,
        additive: true,
      });
    }
  }

  public spawnDecal(x: number, y: number, radius: number, kind: GroundDecal['kind']): void {
    this.decals.push({
      x,
      y,
      radius,
      kind,
      alpha: kind === 'scorch' ? 0.66 : 0.88,
      life: 0,
      maxLife: 24,
      seed: Math.floor(Math.random() * 1000),
    });
    if (this.decals.length > 160) {
      this.decals.shift();
    }
  }

  public spawnDamageNumber(
    x: number,
    y: number,
    amount: number,
    kind: 'normal' | 'crit' | 'bleed' | 'explosion' | 'heal' | 'exec' = 'normal'
  ): void {
    const color =
      kind === 'crit'
        ? '#f5c542' // Imperial Gold Crits!
        : kind === 'explosion'
          ? '#fb923c'
          : kind === 'bleed'
            ? '#f87171'
            : kind === 'heal'
              ? '#4ade80'
              : kind === 'exec'
                ? '#f43f5e'
                : '#ffffff';
    const text =
      kind === 'exec'
        ? 'EXECUTE!'
        : kind === 'heal'
          ? `+${Math.round(amount)}`
          : kind === 'crit'
            ? `${Math.round(amount)}!`
            : `${Math.round(amount)}`;

    this.floatingTexts.push({
      x: x + (Math.random() - 0.5) * 18,
      y: y - 10 + (Math.random() - 0.5) * 8,
      vy: kind === 'crit' || kind === 'exec' ? -62 : -44,
      text,
      color,
      // Press Start 2P is wider/chunkier than sans-serif, so tuned pixel sizes read crisply!
      size:
        kind === 'exec'
          ? 14
          : kind === 'crit'
            ? 16
            : kind === 'explosion'
              ? 13
              : kind === 'bleed'
                ? 10
                : 12,
      life: 0,
      maxLife: kind === 'crit' || kind === 'exec' ? 0.85 : 0.62,
      isCrit: kind === 'crit' || kind === 'exec',
    });

    if (this.floatingTexts.length > 90) {
      this.floatingTexts.shift();
    }
  }

  public update(dt: number): void {
    if (this.screenShake > 0) {
      this.screenShake = Math.max(0, this.screenShake - dt * 36);
    }

    for (let i = this.casings.length - 1; i >= 0; i--) {
      const c = this.casings[i];
      c.life += dt;
      if (c.life >= c.maxLife) {
        this.casings.splice(i, 1);
        continue;
      }
      if (!c.settled) {
        c.vz -= 460 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.z += c.vz * dt;
        c.rotation += c.vRot * dt;
        if (c.z <= 0) {
          c.z = 0;
          c.bounces++;
          if (c.bounces >= 2 || Math.abs(c.vz) < 28) {
            c.settled = true;
            c.vx = 0;
            c.vy = 0;
            c.vz = 0;
            c.vRot = 0;
          } else {
            c.vz = Math.abs(c.vz) * 0.42;
            c.vx *= 0.55;
            c.vy *= 0.55;
            c.vRot *= 0.6;
          }
        }
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      const dragPow = Math.pow(p.drag, dt * 60);
      p.vx *= dragPow;
      p.vy *= dragPow;
      if (p.gravity) p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.rotation !== undefined && p.vRot) {
        p.rotation += p.vRot * dt;
      }
      p.alpha = 1 - p.life / p.maxLife;
    }

    if (this.particles.length > 560) {
      this.particles.splice(0, this.particles.length - 560);
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      const progress = 1 - Math.pow(1 - s.life / s.maxLife, 3);
      s.radius = s.maxRadius * (0.18 + 0.82 * progress);
    }

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const sl = this.slashes[i];
      sl.life += dt;
      if (sl.life >= sl.maxLife) {
        this.slashes.splice(i, 1);
      }
    }

    for (let i = this.arcs.length - 1; i >= 0; i--) {
      this.arcs[i].life += dt;
      if (this.arcs[i].life >= this.arcs[i].maxLife) {
        this.arcs.splice(i, 1);
      }
    }

    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life += dt;
      if (this.beams[i].life >= this.beams[i].maxLife) {
        this.beams.splice(i, 1);
      }
    }

    for (let i = this.decals.length - 1; i >= 0; i--) {
      const d = this.decals[i];
      d.life += dt;
      if (d.life >= d.maxLife) {
        this.decals.splice(i, 1);
      }
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life += dt;
      if (this.afterimages[i].life >= this.afterimages[i].maxLife) {
        this.afterimages.splice(i, 1);
      }
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life += dt;
      if (ft.life >= ft.maxLife) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y += ft.vy * dt;
      ft.vy *= Math.pow(0.92, dt * 60);
    }
  }

  /** Renders fiery translucent Jump Pack dash silhouettes right behind the active Space Marine */
  public renderAfterimages(ctx: CanvasRenderingContext2D): void {
    if (this.afterimages.length === 0) return;
    ctx.imageSmoothingEnabled = false;
    const marineScale = 1.62;
    for (const ghost of this.afterimages) {
      const ratio = 1 - ghost.life / ghost.maxLife;
      const body = getSpaceMarineBodySprite('', '', ghost.blackRage, 0, true);
      const dw = Math.round(body.width * marineScale);
      const dh = Math.round(body.height * marineScale);
      const ax = Math.round(body.anchorX * marineScale);
      const ay = Math.round(body.anchorY * marineScale);
      const gx = Math.round(ghost.x);
      const gy = Math.round(ghost.y + 20 - ghost.jumpHeight);

      ctx.save();
      ctx.globalAlpha = ratio * 0.44;
      ctx.translate(gx, gy);
      ctx.rotate(ghost.flip * 0.14);
      if (ghost.flip < 0) ctx.scale(-1, 1);
      // Crisp glowing white/gold silhouette flash then tinted body
      ctx.drawImage(ghost.ultActive ? body.flashCanvas : body.canvas, -ax, -ay, dw, dh);
      ctx.restore();

      // Trailing fiery thruster ember dots behind each ghost
      ctx.save();
      ctx.globalAlpha = ratio * 0.72;
      ctx.fillStyle = ghost.ultActive ? '#fde047' : '#f97316';
      ctx.fillRect(gx - ghost.flip * 16, gy - 34, 6, 4);
      ctx.fillStyle = '#fffbeb';
      ctx.fillRect(gx - ghost.flip * 14, gy - 33, 2, 2);
      ctx.restore();
    }
  }

  public renderDecals(ctx: CanvasRenderingContext2D): void {
    ctx.imageSmoothingEnabled = false;

    // 1. Pre-baked crisp pixel-stepped glossy ichor pools & scorch marks
    for (const d of this.decals) {
      const fade = d.life > d.maxLife - 4 ? (d.maxLife - d.life) / 4 : 1;
      const sprite = getPixelDecalSprite(d.kind, Math.floor(d.seed));
      const scale = Math.max(1.2, (d.radius * 2) / sprite.width);
      const dw = Math.round(sprite.width * scale);
      const dh = Math.round(sprite.height * scale);
      const dx = Math.round(d.x - dw / 2);
      const dy = Math.round(d.y - dh / 2);

      ctx.save();
      ctx.globalAlpha = d.alpha * fade;
      ctx.drawImage(sprite.canvas, dx, dy, dw, dh);

      // Pixel cooling ember glow on fresh scorch decals
      if (d.kind === 'scorch' && d.life < 2.2) {
        ctx.globalAlpha = (1 - d.life / 2.2) * 0.65;
        ctx.fillStyle = '#ea580c';
        const er = Math.max(4, Math.round(d.radius * 0.28));
        ctx.fillRect(Math.round(d.x - er), Math.round(d.y - er * 0.6), er * 2, Math.round(er * 1.2));
        ctx.fillStyle = '#facc15';
        ctx.fillRect(Math.round(d.x - 2), Math.round(d.y - 2), 4, 4);
      }
      ctx.restore();
    }

    // 2. Crisp pixel brass Bolter shell casings scattered on battlefield
    for (const c of this.casings) {
      const fade = c.life > c.maxLife - 3 ? (c.maxLife - c.life) / 3 : 1;
      const cx = Math.round(c.x);
      const cy = Math.round(c.y - c.z);
      ctx.save();
      ctx.globalAlpha = fade;
      if (!c.settled) {
        ctx.fillStyle = 'rgba(9, 7, 7, 0.45)';
        ctx.fillRect(cx - 2, Math.round(c.y), 4, 2);
      }
      ctx.fillStyle = '#090707';
      ctx.fillRect(cx - 3, cy - 2, 7, 4);
      ctx.fillStyle = '#ca8a04';
      ctx.fillRect(cx - 2, cy - 1, 5, 2);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(cx - 2, cy - 1, 2, 1);
      ctx.restore();
    }
  }

  public renderVfx(ctx: CanvasRenderingContext2D): void {
    ctx.imageSmoothingEnabled = false;

    // 1. Crisp non-additive pixel gore, chitin shards & chunky pixel smoke blocks
    for (const p of this.particles) {
      if (p.additive) continue;
      const px = Math.round(p.x);
      const py = Math.round(p.y);
      const sz = Math.max(2, Math.round(p.size / 2) * 2);
      ctx.save();
      ctx.globalAlpha = p.alpha;
      if (p.shape === 'smoke') {
        const s = Math.max(4, Math.round((p.size * (1 + (1 - p.alpha) * 0.5)) / 2) * 2);
        ctx.fillStyle = p.color;
        ctx.fillRect(px - s / 2, py - s / 2, s, s);
      } else if (p.shape === 'chitin') {
        ctx.fillStyle = '#090707';
        ctx.fillRect(px - sz / 2 - 1, py - sz / 2 - 1, sz + 2, sz + 2);
        ctx.fillStyle = p.color;
        ctx.fillRect(px - sz / 2, py - sz / 2, sz, sz);
      } else {
        ctx.fillStyle = p.color;
        ctx.fillRect(px - sz / 2, py - sz / 2, sz, sz);
      }
      ctx.restore();
    }

    // 2. Razor-Sharp Multi-Layer Tapered Pixel Crescent Slashes!
    for (const sl of this.slashes) {
      const progress = Math.min(1, sl.life / sl.maxLife);
      const fade = Math.max(0, 1 - Math.pow(progress, 1.45));
      const baseAlpha = fade * (sl.ghost ? 0.7 : 0.96);

      // Dynamic fast sweep reveal: tip shoots across the arc rapidly, tail follows and fades sharply
      const sweepHead = sl.whirlwind ? 1 : Math.min(1, progress * 3.4);
      const sweepTail = sl.whirlwind ? 0 : Math.max(0, (progress - 0.22) * 1.15);
      const fullStart = sl.whirlwind ? progress * 4.2 : sl.angle - sl.arc / 2;
      const fullEnd = sl.whirlwind ? fullStart + Math.PI * 1.94 : sl.angle + sl.arc / 2;
      const arcStart = fullStart + (fullEnd - fullStart) * sweepTail;
      const arcEnd = fullStart + (fullEnd - fullStart) * Math.max(sweepTail + 0.08, sweepHead);
      const arcSpan = Math.max(0.15, arcEnd - arcStart);

      const segs = Math.max(14, Math.round((arcSpan * sl.radius) / 7));
      const maxThickness = (sl.fiery ? 22 : sl.whirlwind ? 20 : 16) * (1 - progress * 0.45);
      const ox = Math.round(sl.x);
      const oy = Math.round(sl.y);

      // Compute outer & inner crescent ribbon points snapped to crisp 2px pixel grid
      const outerPts: Array<[number, number]> = [];
      const innerPts: Array<[number, number]> = [];
      const corePts: Array<[number, number]> = [];

      for (let i = 0; i <= segs; i++) {
        const u = i / segs; // 0 = trailing tail, 1 = razor leading tip
        // Asymmetric blade taper: sharp thin tail -> wide meaty crescent -> needle-sharp tip!
        const taper = sl.whirlwind
          ? 0.55 + 0.45 * Math.sin(u * Math.PI)
          : Math.pow(Math.sin(Math.min(1, u * 0.92 + 0.04) * Math.PI), 0.72) * (0.35 + 0.65 * u);
        const a = arcStart + arcSpan * u;
        const cos = Math.cos(a);
        const sin = Math.sin(a);
        const outerR = sl.radius + (sl.fiery ? 4 : 2);
        const innerR = Math.max(14, outerR - maxThickness * taper);
        const coreR = outerR - Math.max(3, maxThickness * taper * 0.34);

        outerPts.push([
          Math.round((ox + cos * outerR) / 2) * 2,
          Math.round((oy + sin * outerR) / 2) * 2,
        ]);
        innerPts.push([
          Math.round((ox + cos * innerR) / 2) * 2,
          Math.round((oy + sin * innerR) / 2) * 2,
        ]);
        corePts.push([
          Math.round((ox + cos * coreR) / 2) * 2,
          Math.round((oy + sin * coreR) / 2) * 2,
        ]);
      }

      ctx.save();
      ctx.globalAlpha = baseAlpha;

      // Layer A: Pitch-black crisp comic/pixel contrast outline under the crescent!
      ctx.beginPath();
      ctx.moveTo(outerPts[0][0], outerPts[0][1]);
      for (let i = 1; i <= segs; i++) ctx.lineTo(outerPts[i][0], outerPts[i][1]);
      for (let i = segs; i >= 0; i--) ctx.lineTo(innerPts[i][0], innerPts[i][1]);
      ctx.closePath();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#090707';
      ctx.stroke();

      // Layer B: Deep crimson / fiery outer crescent body
      ctx.fillStyle = sl.color;
      ctx.fill();

      // Layer C: Bright inner-edge sheen (golden/rose) along the outer half of the blade
      ctx.beginPath();
      ctx.moveTo(outerPts[0][0], outerPts[0][1]);
      for (let i = 1; i <= segs; i++) ctx.lineTo(outerPts[i][0], outerPts[i][1]);
      for (let i = segs; i >= 0; i--) ctx.lineTo(corePts[i][0], corePts[i][1]);
      ctx.closePath();
      ctx.fillStyle = sl.coreColor;
      ctx.fill();

      // Layer D: White-hot razor leading pixel glint along the cutting edge!
      ctx.fillStyle = '#ffffff';
      const gleamStart = Math.floor(segs * 0.32);
      for (let i = gleamStart; i <= segs; i++) {
        const [px, py] = outerPts[i];
        const sz = i > segs - 3 ? 4 : 2;
        ctx.fillRect(px - Math.floor(sz / 2), py - Math.floor(sz / 2), sz, sz);
      }

      ctx.restore();
    }

    // Pixel-stepped laser & lance beams
    for (const b of this.beams) {
      const alpha = Math.max(0, 1 - b.life / b.maxLife);
      const dist = Math.hypot(b.x2 - b.x1, b.y2 - b.y1);
      const steps = Math.max(4, Math.floor(dist / 4));
      const outerW = Math.max(4, Math.round((b.width * (0.65 + 0.35 * alpha)) / 2) * 2);
      const coreW = Math.max(2, Math.round((b.width * 0.4 * alpha) / 2) * 2);

      ctx.save();
      ctx.globalAlpha = alpha;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const bx = Math.round((b.x1 + (b.x2 - b.x1) * t) / 2) * 2;
        const by = Math.round((b.y1 + (b.y2 - b.y1) * t) / 2) * 2;
        ctx.fillStyle = b.color;
        ctx.fillRect(bx - outerW / 2, by - outerW / 2, outerW, outerW);
        ctx.fillStyle = b.coreColor;
        ctx.fillRect(bx - coreW / 2, by - coreW / 2, coreW, coreW);
      }
      ctx.restore();
    }

    // Pixel-stepped jagged lightning arcs
    for (const arc of this.arcs) {
      const alpha = Math.max(0, 1 - arc.life / arc.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      const segments = 6;
      const pts: Array<{ x: number; y: number }> = [];
      const perpAng = Math.atan2(arc.y2 - arc.y1, arc.x2 - arc.x1) + Math.PI / 2;
      for (let s = 0; s <= segments; s++) {
        const frac = s / segments;
        const bx = arc.x1 + (arc.x2 - arc.x1) * frac;
        const by = arc.y1 + (arc.y2 - arc.y1) * frac;
        const jitter =
          s === 0 || s === segments ? 0 : Math.sin(arc.seed + s * 4.3) * 14;
        pts.push({
          x: Math.round(bx + Math.cos(perpAng) * jitter),
          y: Math.round(by + Math.sin(perpAng) * jitter),
        });
      }
      for (let s = 0; s < segments; s++) {
        const p0 = pts[s];
        const p1 = pts[s + 1];
        const segDist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
        const sub = Math.max(3, Math.floor(segDist / 4));
        for (let k = 0; k <= sub; k++) {
          const t = k / sub;
          const lx = Math.round((p0.x + (p1.x - p0.x) * t) / 2) * 2;
          const ly = Math.round((p0.y + (p1.y - p0.y) * t) / 2) * 2;
          ctx.fillStyle = arc.color;
          ctx.fillRect(lx - 3, ly - 3, 6, 6);
          ctx.fillStyle = arc.coreColor;
          ctx.fillRect(lx - 1, ly - 1, 2, 2);
        }
      }
      ctx.restore();
    }

    // Pixel-stepped shockwave rings
    for (const s of this.shockwaves) {
      const alpha = Math.max(0, 1 - s.life / s.maxLife);
      const pxSize = Math.max(2, Math.round((s.lineWidth * alpha) / 2) * 2);
      const steps = Math.max(16, Math.round((2 * Math.PI * s.radius) / Math.max(4, pxSize * 1.4)));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.color;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const sx = Math.round((s.x + Math.cos(a) * s.radius) / 2) * 2;
        const sy = Math.round((s.y + Math.sin(a) * s.radius) / 2) * 2;
        ctx.fillRect(sx - pxSize / 2, sy - pxSize / 2, pxSize, pxSize);
      }
      ctx.restore();
    }

    // Bright additive-style pixel fire sparks
    for (const p of this.particles) {
      if (!p.additive) continue;
      const px = Math.round(p.x / 2) * 2;
      const py = Math.round(p.y / 2) * 2;
      const sz = Math.max(2, Math.round(p.size / 2) * 2);
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      if (p.shape === 'spark') {
        const dx = Math.round(Math.cos(p.rotation ?? 0) * sz);
        const dy = Math.round(Math.sin(p.rotation ?? 0) * sz);
        ctx.fillRect(px - sz / 2, py - sz / 2, sz, sz);
        ctx.fillRect(px - dx - 1, py - dy - 1, Math.max(2, sz - 1), Math.max(2, sz - 1));
      } else {
        ctx.fillRect(px - sz / 2, py - sz / 2, sz, sz);
      }
      ctx.restore();
    }
  }

  public renderFloatingTexts(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const ft of this.floatingTexts) {
      const alpha = Math.min(1, (1 - ft.life / ft.maxLife) * 1.8);
      const scale = ft.isCrit && ft.life < 0.14 ? 1 + (0.14 - ft.life) * 2.2 : 1;
      const fx = Math.round(ft.x);
      const fy = Math.round(ft.y);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(fx, fy);
      if (scale !== 1) ctx.scale(scale, scale);

      // Authentic retro arcade pixel font matching reference damage numbers!
      ctx.font = `${ft.size}px "Press Start 2P", monospace`;
      ctx.lineJoin = 'miter';
      ctx.miterLimit = 2;

      // Hard 2px black pixel drop-shadow
      ctx.fillStyle = '#090707';
      ctx.fillText(ft.text, 2, 2);

      // Thick crisp black pixel outline
      ctx.lineWidth = ft.isCrit ? 6 : 5;
      ctx.strokeStyle = '#090707';
      ctx.strokeText(ft.text, 0, 0);

      // Solid vibrant pixel digit fill
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }
}
