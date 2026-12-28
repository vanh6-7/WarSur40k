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

export class ParticleSystem {
  public particles: Particle[] = [];
  public casings: ShellCasing[] = [];
  public shockwaves: Shockwave[] = [];
  public slashes: SlashEffect[] = [];
  public arcs: LightningArc[] = [];
  public beams: BeamEffect[] = [];
  public decals: GroundDecal[] = [];
  public floatingTexts: FloatingText[] = [];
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
    this.screenShake = 0;
  }

  public addShake(amount: number): void {
    this.screenShake = Math.min(20, Math.max(this.screenShake, amount));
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
        ? 'rgba(132, 204, 22, 0.25)'
        : palette === 'blood'
          ? 'rgba(220, 38, 38, 0.3)'
          : palette === 'plasma'
            ? 'rgba(56, 189, 248, 0.28)'
            : palette === 'holy'
              ? 'rgba(253, 224, 71, 0.28)'
              : 'rgba(249, 115, 22, 0.32)';

    this.shockwaves.push({
      x,
      y,
      radius: Math.max(8, radius * 0.2),
      maxRadius: radius,
      color: ringColor,
      fillColor,
      lineWidth: Math.max(2.2, 3.8 * scale),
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
              : ['#fffbeb', '#fbbf24', '#f97316', '#dc2626'];

    const count = Math.min(36, Math.floor(12 + scale * 10));
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (55 + Math.random() * 205) * Math.sqrt(scale);
      this.particles.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 8,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: (3 + Math.random() * 5.5) * Math.min(1.8, scale),
        color: coreColors[Math.floor(Math.random() * coreColors.length)],
        alpha: 1,
        life: 0,
        maxLife: 0.22 + Math.random() * 0.28,
        drag: 0.9,
        shape: i % 3 === 0 ? 'spark' : 'square',
        rotation: ang,
        additive: palette !== 'blood',
      });
    }

    // Billowing dark soot smoke plumes
    const smokeCount = Math.min(10, Math.floor(3 + scale * 3));
    for (let i = 0; i < smokeCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (20 + Math.random() * 65) * Math.sqrt(scale);
      this.particles.push({
        x: x + (Math.random() - 0.5) * radius * 0.3,
        y: y + (Math.random() - 0.5) * radius * 0.3,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 14,
        size: (8 + Math.random() * 10) * Math.min(1.6, scale),
        color: palette === 'acid' ? '#365314' : '#1b1715',
        alpha: 0.65,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.35,
        drag: 0.94,
        shape: 'smoke',
      });
    }
  }

  public spawnMuzzleFlash(x: number, y: number, angle: number, heavy = false, plasma = false): void {
    const count = heavy ? 9 : 6;
    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * 0.55;
      const spd = 120 + Math.random() * 155;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle + spread) * spd,
        vy: Math.sin(angle + spread) * spd,
        size: heavy ? 4.8 : 3.4,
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

    // Eject persistent brass shell casing with physics bounce onto the battlefield!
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

    // Strict performance cap on persistent ground casings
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
      ? ['#1a2e05', '#4d7c0f', '#84cc16', '#3b1047']
      : ['#17091f', '#4a154b', '#6b1d6e', '#9f1239'];
    const count = isDeath ? 18 : 6;
    for (let i = 0; i < count; i++) {
      const a = angle + (Math.random() - 0.5) * (isDeath ? Math.PI * 2 : 1.15);
      const spd = 65 + Math.random() * (isDeath ? 210 : 120);
      const isChitinShard = isDeath && i % 4 === 0;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: isChitinShard ? 4.5 + Math.random() * 3.5 : 2.6 + Math.random() * (isDeath ? 4.2 : 2.6),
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
        17 + Math.random() * 14,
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
        size: fiery ? 4.2 : 3.0,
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
      alpha: kind === 'scorch' ? 0.56 : 0.68,
      life: 0,
      maxLife: 24,
      seed: Math.random() * 100,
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
                : '#f8fafc';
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
      size:
        kind === 'exec'
          ? 20
          : kind === 'crit'
            ? 22
            : kind === 'explosion'
              ? 16
              : kind === 'bleed'
                ? 13
                : 15,
      life: 0,
      maxLife: kind === 'crit' || kind === 'exec' ? 0.85 : 0.6,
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

    // Update bouncing & persistent brass shell casings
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

  public renderDecals(ctx: CanvasRenderingContext2D): void {
    // 1. Ground scorch marks & glossy purple/green Tyranid ichor pools
    for (const d of this.decals) {
      const fade = d.life > d.maxLife - 4 ? (d.maxLife - d.life) / 4 : 1;
      ctx.save();
      ctx.globalAlpha = d.alpha * fade;
      if (d.kind === 'scorch') {
        const grad = ctx.createRadialGradient(d.x, d.y, 2, d.x, d.y, d.radius);
        grad.addColorStop(0, 'rgba(10, 6, 5, 0.94)');
        grad.addColorStop(0.55, 'rgba(26, 13, 8, 0.62)');
        grad.addColorStop(1, 'rgba(26, 13, 8, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.radius, 0, Math.PI * 2);
        ctx.fill();
        // Cooling ember glow during first 2.2s
        if (d.life < 2.2) {
          ctx.globalAlpha = (1 - d.life / 2.2) * 0.45;
          ctx.fillStyle = '#ea580c';
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.radius * 0.35, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        const outer =
          d.kind === 'ichor_green'
            ? '#1e3a0a'
            : d.kind === 'blood'
              ? '#5e0f18'
              : '#14081a';
        const inner =
          d.kind === 'ichor_green'
            ? '#4d7c0f'
            : d.kind === 'blood'
              ? '#991b1b'
              : '#3b1047';
        const sheen =
          d.kind === 'ichor_green'
            ? 'rgba(163, 230, 53, 0.32)'
            : d.kind === 'blood'
              ? 'rgba(248, 113, 113, 0.25)'
              : 'rgba(168, 85, 247, 0.28)';

        ctx.fillStyle = outer;
        ctx.beginPath();
        ctx.ellipse(d.x, d.y, d.radius, d.radius * 0.66, d.seed, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = inner;
        ctx.beginPath();
        ctx.arc(
          d.x + Math.cos(d.seed) * d.radius * 0.35,
          d.y + Math.sin(d.seed) * d.radius * 0.28,
          d.radius * 0.45,
          0,
          Math.PI * 2
        );
        ctx.fill();

        // Glossy wet highlight (echoing glossy ichor in screenshot #3!)
        ctx.fillStyle = sheen;
        ctx.beginPath();
        ctx.ellipse(
          d.x - d.radius * 0.22,
          d.y - d.radius * 0.16,
          d.radius * 0.24,
          d.radius * 0.1,
          d.seed,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.restore();
    }

    // 2. Persistent Brass Bolter Shell Casings scattered on the red sands!
    for (const c of this.casings) {
      const fade = c.life > c.maxLife - 3 ? (c.maxLife - c.life) / 3 : 1;
      ctx.save();
      ctx.globalAlpha = fade;
      // Tiny shadow under casing when airborne
      if (!c.settled) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.fillRect(c.x - 2, c.y, 4, 2);
      }
      ctx.translate(c.x, c.y - c.z);
      ctx.rotate(c.rotation);
      ctx.fillStyle = '#ca8a04';
      ctx.strokeStyle = '#1c1208';
      ctx.lineWidth = 0.8;
      ctx.fillRect(-3.2, -1.3, 6.4, 2.6);
      ctx.strokeRect(-3.2, -1.3, 6.4, 2.6);
      // Gleaming brass highlight
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-2.4, -0.9, 3.6, 1);
      ctx.restore();
    }
  }

  public renderVfx(ctx: CanvasRenderingContext2D): void {
    // 1. Non-additive smoke & chitin gore shards first
    for (const p of this.particles) {
      if (p.additive) continue;
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      if (p.shape === 'smoke') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 + (1 - p.alpha) * 0.65), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'chitin') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation ?? 0);
        ctx.strokeStyle = '#090707';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-p.size * 0.6, -p.size * 0.4);
        ctx.lineTo(p.size * 0.7, 0);
        ctx.lineTo(-p.size * 0.3, p.size * 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.translate(p.x, p.y);
        if (p.rotation) ctx.rotate(p.rotation);
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      }
      ctx.restore();
    }

    // 2. Additive-Blended Luminous Glow Layer (Slashes, Beams, Lightning, Shockwaves, Fire Sparks!)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (const sl of this.slashes) {
      const progress = sl.life / sl.maxLife;
      const alpha = Math.max(0, 1 - progress) * (sl.ghost ? 0.6 : 0.9);
      ctx.save();
      ctx.translate(sl.x, sl.y);
      ctx.globalAlpha = alpha;

      const start = sl.whirlwind ? progress * 3 : sl.angle - sl.arc / 2;
      const end = sl.whirlwind ? start + Math.PI * 1.92 : sl.angle + sl.arc / 2;

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, sl.radius, start, end);
      ctx.closePath();
      const grad = ctx.createRadialGradient(0, 0, sl.radius * 0.25, 0, 0, sl.radius);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.55, sl.fiery ? 'rgba(234, 88, 12, 0.38)' : 'rgba(190, 18, 60, 0.34)');
      grad.addColorStop(1, sl.color);
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, sl.radius * 0.96, start, end);
      ctx.strokeStyle = sl.coreColor;
      ctx.lineWidth = sl.fiery ? 8 : sl.whirlwind ? 6.5 : 5;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
    }

    for (const b of this.beams) {
      const alpha = Math.max(0, 1 - b.life / b.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.width * (0.65 + 0.35 * alpha);
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();

      ctx.strokeStyle = b.coreColor;
      ctx.lineWidth = Math.max(2.2, b.width * 0.38 * alpha);
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
      ctx.restore();
    }

    for (const arc of this.arcs) {
      const alpha = Math.max(0, 1 - arc.life / arc.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      const segments = 6;
      const pts: Array<{ x: number; y: number }> = [];
      for (let s = 0; s <= segments; s++) {
        const frac = s / segments;
        const bx = arc.x1 + (arc.x2 - arc.x1) * frac;
        const by = arc.y1 + (arc.y2 - arc.y1) * frac;
        const jitter =
          s === 0 || s === segments ? 0 : Math.sin(arc.seed + s * 4.3) * 14;
        const perpAng = Math.atan2(arc.y2 - arc.y1, arc.x2 - arc.x1) + Math.PI / 2;
        pts.push({
          x: bx + Math.cos(perpAng) * jitter,
          y: by + Math.sin(perpAng) * jitter,
        });
      }
      ctx.strokeStyle = arc.color;
      ctx.lineWidth = 5;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();

      ctx.strokeStyle = arc.coreColor;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    for (const s of this.shockwaves) {
      const alpha = Math.max(0, 1 - s.life / s.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (s.fillColor) {
        ctx.fillStyle = s.fillColor;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.lineWidth * alpha;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const p of this.particles) {
      if (!p.additive) continue;
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      if (p.shape === 'spark') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation ?? 0);
        ctx.fillRect(-p.size * 1.5, -p.size * 0.45, p.size * 3, p.size * 0.9);
      } else {
        ctx.translate(p.x, p.y);
        if (p.rotation) ctx.rotate(p.rotation);
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      }
      ctx.restore();
    }

    ctx.restore();
  }

  public renderFloatingTexts(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const ft of this.floatingTexts) {
      const alpha = Math.min(1, (1 - ft.life / ft.maxLife) * 1.6);
      const scale = ft.isCrit && ft.life < 0.14 ? 1 + (0.14 - ft.life) * 2.8 : 1;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(ft.x, ft.y);
      ctx.scale(scale, scale);
      ctx.font = `800 ${ft.size}px "JetBrains Mono", monospace`;
      ctx.lineWidth = ft.isCrit ? 5 : 4;
      ctx.strokeStyle = '#090707';
      ctx.lineJoin = 'round';
      ctx.strokeText(ft.text, 0, 0);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }
}
