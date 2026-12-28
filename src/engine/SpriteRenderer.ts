import { EnemyKind, MapConfig, WeaponId } from '../types/game';

// Deterministic hash for infinite tiled grimdark terrain
function hash2d(ix: number, iy: number): number {
  let n = ix * 374761393 + iy * 668265263;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

// Cached procedural red-ochre grit soil pattern (created once for 60fps textured ground)
let cachedSoilPattern: CanvasPattern | null = null;
let cachedPatternMapId: string | null = null;

function getSoilPattern(
  ctx: CanvasRenderingContext2D,
  map: MapConfig
): CanvasPattern | null {
  if (cachedSoilPattern && cachedPatternMapId === map.id) {
    return cachedSoilPattern;
  }
  const off = document.createElement('canvas');
  off.width = 256;
  off.height = 256;
  const octx = off.getContext('2d');
  if (!octx) return null;

  octx.fillStyle = map.theme.groundBase;
  octx.fillRect(0, 0, 256, 256);

  // Organic painterly mottled desert dust patches
  for (let i = 0; i < 65; i++) {
    const x = hash2d(i, 11) * 256;
    const y = hash2d(i, 29) * 256;
    const r = 10 + hash2d(i, 47) * 26;
    octx.fillStyle = i % 2 === 0 ? 'rgba(42, 20, 12, 0.24)' : 'rgba(110, 62, 38, 0.16)';
    octx.beginPath();
    octx.ellipse(x, y, r, r * 0.65, hash2d(i, 71) * Math.PI, 0, Math.PI * 2);
    octx.fill();
  }

  // Fine sand grit speckles & tiny stones
  for (let i = 0; i < 380; i++) {
    const x = Math.floor(hash2d(i, 103) * 256);
    const y = Math.floor(hash2d(i, 151) * 256);
    const sz = hash2d(i, 199) > 0.8 ? 2 : 1;
    octx.fillStyle =
      i % 3 === 0
        ? 'rgba(24, 11, 7, 0.42)'
        : i % 3 === 1
          ? 'rgba(138, 82, 52, 0.28)'
          : 'rgba(65, 34, 21, 0.32)';
    octx.fillRect(x, y, sz, sz);
  }

  cachedSoilPattern = ctx.createPattern(off, 'repeat');
  cachedPatternMapId = map.id;
  return cachedSoilPattern;
}

export function renderBaalTerrain(
  ctx: CanvasRenderingContext2D,
  camX: number,
  camY: number,
  viewW: number,
  viewH: number,
  map: MapConfig
): void {
  const tileSize = 112;
  const left = camX - viewW / 2 - 80;
  const top = camY - viewH / 2 - 80;

  // 1. Rich procedural grit texture fill
  const pattern = getSoilPattern(ctx, map);
  ctx.fillStyle = pattern ?? map.theme.groundBase;
  ctx.fillRect(left, top, viewW + 160, viewH + 160);

  const startX = Math.floor(left / tileSize) - 1;
  const endX = Math.ceil((camX + viewW / 2 + 80) / tileSize) + 1;
  const startY = Math.floor(top / tileSize) - 1;
  const endY = Math.ceil((camY + viewH / 2 + 80) / tileSize) + 1;

  for (let ty = startY; ty <= endY; ty++) {
    for (let tx = startX; tx <= endX; tx++) {
      const h = hash2d(tx, ty);
      const h2 = hash2d(tx + 91, ty - 37);
      const h3 = hash2d(tx - 53, ty + 117);
      const wx = tx * tileSize;
      const wy = ty * tileSize;

      // Cracked desert clay fissures
      if (h < 0.3) {
        ctx.strokeStyle = 'rgba(26, 12, 8, 0.62)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(wx + 14, wy + 24);
        ctx.lineTo(wx + 48, wy + 42);
        ctx.lineTo(wx + 86, wy + 34);
        ctx.moveTo(wx + 48, wy + 42);
        ctx.lineTo(wx + 58, wy + 82);
        ctx.lineTo(wx + 74, wy + 96);
        ctx.stroke();
      }

      // === LANDMARK A: Crashed Imperial Aircraft Wreckage (Thunderhawk Wing) ===
      if (h > 0.968 && (tx !== 0 || ty !== 0)) {
        const cx = wx + 56;
        const cy = wy + 56;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((h2 - 0.5) * 1.4);

        // Skid scorch mark behind wreck
        const skid = ctx.createRadialGradient(-28, 8, 4, -20, 6, 62);
        skid.addColorStop(0, 'rgba(12, 8, 6, 0.72)');
        skid.addColorStop(1, 'rgba(12, 8, 6, 0)');
        ctx.fillStyle = skid;
        ctx.beginPath();
        ctx.ellipse(-22, 6, 62, 26, 0, 0, Math.PI * 2);
        ctx.fill();

        // Ground shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.beginPath();
        ctx.moveTo(-40, 14);
        ctx.lineTo(42, 4);
        ctx.lineTo(30, 26);
        ctx.lineTo(-46, 28);
        ctx.closePath();
        ctx.fill();

        // Twisted steel wing hull
        ctx.fillStyle = '#332d2b';
        ctx.strokeStyle = '#0e0b0a';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-42, -8);
        ctx.lineTo(38, -22);
        ctx.lineTo(46, 2);
        ctx.lineTo(14, 16);
        ctx.lineTo(-38, 18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Imperial Crimson stripe & riveted panel lines
        ctx.fillStyle = '#7f1d1d';
        ctx.beginPath();
        ctx.moveTo(-12, -13);
        ctx.lineTo(8, -16);
        ctx.lineTo(14, 14);
        ctx.lineTo(-8, 16);
        ctx.closePath();
        ctx.fill();

        // Torn metallic highlight & brass rivets
        ctx.strokeStyle = '#6e6258';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-36, -6);
        ctx.lineTo(34, -18);
        ctx.stroke();
        ctx.fillStyle = '#9a7b3e';
        ctx.fillRect(0, -4, 6, 6);
        ctx.restore();
      }
      // === LANDMARK B: Shattered Imperial Gothic Column & Stone Slabs ===
      else if (h > 0.885) {
        // Weathered tiled sanctuary floor slab (echoing reference #1 & #2)
        ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
        ctx.fillRect(wx + 14, wy + 18, 78, 56);

        ctx.fillStyle = map.theme.ruinStone;
        ctx.strokeStyle = '#14100e';
        ctx.lineWidth = 2;
        ctx.fillRect(wx + 10, wy + 12, 76, 54);
        ctx.strokeRect(wx + 10, wy + 12, 76, 54);
        // Stone bevel highlight
        ctx.fillStyle = map.theme.ruinHighlight;
        ctx.fillRect(wx + 12, wy + 14, 72, 5);
        ctx.fillStyle = '#25201d';
        ctx.fillRect(wx + 12, wy + 60, 72, 4);
        // Tile joint & crack
        ctx.strokeStyle = '#181311';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(wx + 48, wy + 12);
        ctx.lineTo(wx + 48, wy + 66);
        ctx.moveTo(wx + 10, wy + 39);
        ctx.lineTo(wx + 86, wy + 39);
        ctx.stroke();

        // Broken fluted Gothic pillar stump on half of slabs
        if (h2 > 0.48) {
          const px = wx + 28;
          const py = wy + 30;
          // Long diagonal pillar shadow
          ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
          ctx.beginPath();
          ctx.moveTo(px - 10, py + 8);
          ctx.lineTo(px + 28, py + 24);
          ctx.lineTo(px + 38, py + 8);
          ctx.lineTo(px + 6, py - 8);
          ctx.closePath();
          ctx.fill();

          // Column shaft
          ctx.fillStyle = '#4f4640';
          ctx.strokeStyle = '#120e0d';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(px, py, 14, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Broken marble core + brass trim ring
          ctx.strokeStyle = '#9a7b3e';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(px, py, 10.5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#6b6058';
          ctx.beginPath();
          ctx.arc(px - 2, py - 2, 6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // === LANDMARK C: Artillery Shell Craters ===
      else if (h < 0.085) {
        const cx = wx + 56;
        const cy = wy + 56;
        const r = 24 + h2 * 20;
        // Raised dirt lip highlight
        ctx.fillStyle = '#633824';
        ctx.beginPath();
        ctx.ellipse(cx + 2, cy + 3, r + 4, (r + 4) * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();
        // Deep shadowed crater bowl
        const cGrad = ctx.createRadialGradient(cx - 3, cy - 3, 2, cx, cy, r);
        cGrad.addColorStop(0, '#140906');
        cGrad.addColorStop(0.65, '#2b150d');
        cGrad.addColorStop(1, '#422216');
        ctx.fillStyle = cGrad;
        ctx.beginPath();
        ctx.ellipse(cx, cy, r, r * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();
        // Rim inner edge
        ctx.strokeStyle = '#75442d';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(cx, cy, r, r * 0.72, 0, 0.25, Math.PI * 0.92);
        ctx.stroke();
      }
      // === LANDMARK D: Scorched Dead Desert Tree & Bones (Reference #3) ===
      else if (h > 0.76 && h < 0.805) {
        const txp = wx + 52;
        const typ = wy + 78;
        // Shadow
        ctx.strokeStyle = 'rgba(0,0,0,0.36)';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(txp, typ);
        ctx.lineTo(txp + 28, typ + 8);
        ctx.stroke();

        // Gnarled twisted dead trunk
        ctx.strokeStyle = '#1b110d';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(txp, typ);
        ctx.lineTo(txp - 4, typ - 28);
        ctx.lineTo(txp - 20, typ - 48);
        ctx.moveTo(txp - 4, typ - 28);
        ctx.lineTo(txp + 14, typ - 52);
        ctx.moveTo(txp + 5, typ - 38);
        ctx.lineTo(txp + 24, typ - 40);
        ctx.stroke();
        // Subtle bark rim highlight
        ctx.strokeStyle = '#3b261c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(txp - 1, typ - 2);
        ctx.lineTo(txp - 5, typ - 28);
        ctx.lineTo(txp + 12, typ - 50);
        ctx.stroke();
      }
      // === Subtle Pebbles & Scattered Skulls ===
      else if (h > 0.42 && h < 0.52) {
        ctx.fillStyle = '#29150d';
        ctx.fillRect(wx + 24 + h2 * 36, wy + 22 + h3 * 36, 7, 4);
        ctx.fillStyle = '#6b3e29';
        ctx.fillRect(wx + 24 + h2 * 36, wy + 21 + h3 * 36, 5, 2);
        if (h3 > 0.72) {
          // Bleached skull in the red sand
          const sx = wx + 72;
          const sy = wy + 68;
          ctx.fillStyle = '#bfb39e';
          ctx.strokeStyle = '#1a120e';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(sx, sy, 3.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
    }
  }
}

export function drawSpaceMarine(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facingAngle: number,
  animTime: number,
  isMoving: boolean,
  weaponId: WeaponId,
  hitFlash: number,
  attackRecoil: number,
  primaryColor: string,
  trimColor: string,
  blackRage: boolean
): void {
  ctx.save();
  ctx.translate(x, y);

  const flip = Math.cos(facingAngle) < 0 ? -1 : 1;
  const strideWave = isMoving ? Math.sin(animTime * 13.5) : 0;
  const bob = isMoving ? Math.abs(strideWave) * -2.6 : Math.sin(animTime * 3.5) * 0.8;
  const legStride = strideWave * 6;

  // Ground contact shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.beginPath();
  ctx.ellipse(0, 18, 19, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Black Rage / Berserk crimson aura
  if (blackRage) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.65)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 26 + Math.sin(animTime * 14) * 2.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.scale(flip, 1);
  ctx.translate(0, bob);

  const armorBase = hitFlash > 0 ? '#ffffff' : blackRage ? '#22181c' : primaryColor;
  const armorDark = hitFlash > 0 ? '#e5e7eb' : blackRage ? '#100b0d' : '#0f2757';
  const armorHighlight = hitFlash > 0 ? '#ffffff' : blackRage ? '#4c2530' : '#4a80e8';
  const goldBase = hitFlash > 0 ? '#ffffff' : trimColor;
  const goldBright = hitFlash > 0 ? '#ffffff' : '#f8df96';

  ctx.strokeStyle = '#090707';
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';

  // === 1. MK.VII POWER PACK (BACKPACK WITH TWIN VENTS) ===
  ctx.fillStyle = armorDark;
  ctx.fillRect(-18, -15, 11, 20);
  ctx.strokeRect(-18, -15, 11, 20);
  // Top twin exhaust stabilizers
  ctx.fillStyle = '#2d292a';
  ctx.beginPath();
  ctx.arc(-15, -16, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = blackRage ? '#f97316' : '#60a5fa';
  ctx.fillRect(-16.5, -17, 3, 2);
  // Pack highlight stripe
  ctx.fillStyle = armorBase;
  ctx.fillRect(-16, -12, 4, 14);

  // === 2. BACK PAULDRON (adds massive volumetric silhouette!) ===
  ctx.fillStyle = armorDark;
  ctx.beginPath();
  ctx.arc(9, -7, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = goldBase;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(9, -7, 6.5, -Math.PI * 0.6, Math.PI * 0.4);
  ctx.stroke();

  // === 3. HEAVY CERAMITE GREAVES & KNEE PADS ===
  ctx.strokeStyle = '#090707';
  ctx.lineWidth = 2.3;
  // Rear leg
  ctx.fillStyle = armorDark;
  ctx.fillRect(-8 - legStride * 0.5, 6, 8, 12);
  ctx.strokeRect(-8 - legStride * 0.5, 6, 8, 12);
  // Front leg with sculpted kneepad highlight
  ctx.fillStyle = armorBase;
  ctx.fillRect(1 + legStride * 0.5, 6, 8, 12);
  ctx.strokeRect(1 + legStride * 0.5, 6, 8, 12);
  ctx.fillStyle = armorHighlight;
  ctx.fillRect(3 + legStride * 0.5, 8, 4, 4);

  // === 4. TORSO CUIRASS & BELT BUCKLE ===
  ctx.fillStyle = armorBase;
  ctx.fillRect(-10, -11, 20, 19);
  ctx.strokeRect(-10, -11, 20, 19);
  // Chest specular gradient highlight
  ctx.fillStyle = armorHighlight;
  ctx.fillRect(-8, -9, 14, 4);
  // Belt + skull buckle
  ctx.fillStyle = '#181514';
  ctx.fillRect(-10, 4, 20, 4);
  ctx.fillStyle = goldBase;
  ctx.fillRect(-2.5, 4, 5, 4);

  // Golden Imperialis Aquila Wings on Chest
  ctx.fillStyle = goldBase;
  ctx.fillRect(-7, -5, 14, 3.5);
  ctx.fillStyle = goldBright;
  ctx.fillRect(-3, -7, 6, 5.5);

  // Fluttering Red-Wax Purity Seal
  ctx.fillStyle = '#b91c1c';
  ctx.beginPath();
  ctx.arc(-5, 3, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#efe3cc';
  ctx.fillRect(-6.5, 5.5, 3.2, 8 + Math.sin(animTime * 10) * 1.4);

  // === 5. ICONIC MASSIVE FRONT SHOULDER PAULDRON ===
  ctx.fillStyle = armorBase;
  ctx.strokeStyle = '#090707';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(-9.5, -6.5, 9.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Specular curved highlight on top of pauldron
  ctx.fillStyle = armorHighlight;
  ctx.beginPath();
  ctx.arc(-10.5, -9.5, 4.2, 0, Math.PI * 2);
  ctx.fill();
  // Thick tarnished Imperial Gold trim rim
  ctx.strokeStyle = goldBase;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(-9.5, -6.5, 7.6, Math.PI * 0.65, Math.PI * 1.95);
  ctx.stroke();
  // Chapter white chevron emblem on pauldron
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(-11.5, -7, 4, 2);

  // === 6. MK.VII AQUILA HELMET ===
  ctx.strokeStyle = '#090707';
  ctx.lineWidth = 2.4;
  ctx.fillStyle = armorBase;
  ctx.beginPath();
  ctx.arc(1.5, -16, 8.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Helmet dome specular gleam
  ctx.fillStyle = armorHighlight;
  ctx.beginPath();
  ctx.ellipse(-0.5, -19.5, 4.5, 2.2, -0.2, 0, Math.PI * 2);
  ctx.fill();
  // Gold brow crest
  ctx.fillStyle = goldBright;
  ctx.fillRect(-1.5, -24, 6.5, 3);
  // Glowing Red Mk.VII Visor Lenses
  ctx.fillStyle = blackRage ? '#f97316' : '#ef4444';
  ctx.fillRect(2.5, -17.2, 6, 2.8);
  ctx.fillStyle = '#fecaca';
  ctx.fillRect(4.5, -17, 2.2, 1.3);
  // Vader-style respirator grill
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(3.5, -13, 5, 3.5);
  ctx.fillStyle = '#9ca3af';
  ctx.fillRect(4.5, -12, 1, 2);
  ctx.fillRect(6.5, -12, 1, 2);

  ctx.restore();

  // === 7. ARTICULATED WEAPON AIMING ALONG FACING ANGLE ===
  ctx.save();
  ctx.translate(0, -1 + bob);
  ctx.rotate(facingAngle);
  const kick = attackRecoil * 6.5;

  if (weaponId === 'bolter') {
    ctx.translate(8 - kick, 3);
    // Heavy black gunmetal frame
    ctx.fillStyle = '#18181b';
    ctx.strokeStyle = '#090707';
    ctx.lineWidth = 2.2;
    ctx.fillRect(0, -5.5, 23, 10);
    ctx.strokeRect(0, -5.5, 23, 10);
    // Crimson/Gold Godwyn shroud
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(2, -4.5, 15, 4.5);
    ctx.fillStyle = '#d4a652';
    ctx.fillRect(6, -1.5, 6, 3.2);
    // Curved sickle magazine
    ctx.fillStyle = '#27272a';
    ctx.fillRect(10, 4.5, 5.5, 6.5);
    ctx.strokeRect(10, 4.5, 5.5, 6.5);
    // Drilled muzzle compensator
    ctx.fillStyle = '#71717a';
    ctx.fillRect(23, -3.8, 5, 5.5);

    // Blazing Additive-Blended Muzzle Flash Star + Radial Light Bloom!
    if (attackRecoil > 0.48) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(32, -1, 2, 32, -1, 34);
      glow.addColorStop(0, 'rgba(255, 251, 235, 0.95)');
      glow.addColorStop(0.35, 'rgba(251, 146, 60, 0.65)');
      glow.addColorStop(1, 'rgba(234, 88, 12, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(32, -1, 34, 0, Math.PI * 2);
      ctx.fill();

      // Multi-pronged muzzle star
      ctx.fillStyle = '#fffbeb';
      ctx.beginPath();
      ctx.moveTo(27, -1);
      ctx.lineTo(48, -9);
      ctx.lineTo(40, -2);
      ctx.lineTo(54, -1);
      ctx.lineTo(40, 1);
      ctx.lineTo(48, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else {
    // Mk.IV Astartes Chainsword with spinning animated teeth & hazard stripes
    const swingOffset =
      attackRecoil > 0 ? Math.sin(attackRecoil * Math.PI) * 1.32 - 0.5 : -0.35;
    ctx.rotate(swingOffset);
    ctx.translate(8, 2);

    ctx.fillStyle = '#d4a652';
    ctx.strokeStyle = '#090707';
    ctx.lineWidth = 2.2;
    ctx.fillRect(-3, -5.5, 7, 11);
    ctx.strokeRect(-3, -5.5, 7, 11);

    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(4, -4.5, 27, 7.5);
    ctx.strokeRect(4, -4.5, 27, 7.5);
    // Top specular steel edge
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(5, -3.8, 25, 2);

    // Iconic Yellow-Black Hazard Chevrons
    ctx.fillStyle = '#eab308';
    ctx.fillRect(8, -3.5, 4, 5);
    ctx.fillRect(16, -3.5, 4, 5);
    ctx.fillRect(24, -3.5, 3, 5);

    // Whirring monomolecular steel teeth
    ctx.fillStyle = '#f1f5f9';
    const toothShift = (animTime * 36) % 4;
    for (let tx = 5; tx < 30; tx += 4) {
      ctx.fillRect(tx + toothShift * 0.45, 3, 2.6, 3.4);
    }
  }
  ctx.restore();
  ctx.restore();
}

export function drawTyranid(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  kind: EnemyKind,
  facingLeft: boolean,
  animTime: number,
  hitFlash: number,
  bleedStacks: number,
  hpRatio: number,
  isCharging = false
): void {
  ctx.save();
  ctx.translate(x, y);

  const scale =
    kind === 'carnifex'
      ? 2.28
      : kind === 'tyranid_warrior'
        ? 1.46
        : kind === 'genestealer'
          ? 1.15
          : 0.96;

  // Carnifex Apex Charge Warning Ring (Additive pulsing danger ring)
  if (kind === 'carnifex' && isCharging) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.9)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, 48 + Math.sin(animTime * 20) * 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Ground contact shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.46)';
  ctx.beginPath();
  ctx.ellipse(0, 12.5 * scale, 13.5 * scale, 5.5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  const speedFreq =
    kind === 'genestealer' ? 17 : kind === 'hormagaunt' ? 14 : kind === 'carnifex' ? 7 : 10;
  const stride = Math.sin(animTime * speedFreq);
  const strideOpp = Math.cos(animTime * speedFreq);
  const bob = Math.abs(stride) * (kind === 'hormagaunt' ? 3.2 : 2.2);

  ctx.save();
  ctx.scale((facingLeft ? -1 : 1) * scale, scale);
  ctx.translate(0, -bob);

  // Crisp 60ms pure-white Hit Flash (just like reference screenshot #3!)
  const isFlash = hitFlash > 0;
  const flesh = isFlash ? '#ffffff' : kind === 'genestealer' ? '#a494ba' : '#dfd7cd';
  const fleshShadow = isFlash ? '#f8fafc' : kind === 'genestealer' ? '#7b6b94' : '#a89f96';
  const chitin = isFlash
    ? '#ffffff'
    : kind === 'genestealer'
      ? '#4c1d95'
      : kind === 'carnifex'
        ? '#2a0e3d'
        : '#3d1c59';
  const chitinHighlight = isFlash
    ? '#ffffff'
    : kind === 'genestealer'
      ? '#7c3aed'
      : '#6b3394';
  const talon = isFlash ? '#ffffff' : '#cc1f1f';
  const talonEdge = isFlash ? '#ffffff' : '#f87171';

  ctx.strokeStyle = isFlash ? '#fef08a' : '#0a0708';
  ctx.lineWidth = 2.1;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // === 1. ARTICULATED WHIPPING TAIL ===
  ctx.strokeStyle = isFlash ? '#ffffff' : '#0a0708';
  ctx.lineWidth = kind === 'carnifex' ? 6 : 4.5;
  ctx.beginPath();
  ctx.moveTo(-7, 3);
  ctx.quadraticCurveTo(-16, 4 + stride * 4, -22, -2 + strideOpp * 2.5);
  ctx.stroke();
  ctx.strokeStyle = flesh;
  ctx.lineWidth = kind === 'carnifex' ? 3.5 : 2.2;
  ctx.stroke();

  // === 2. ANIMATED RUNNING LEGS ===
  ctx.strokeStyle = isFlash ? '#fef08a' : '#0a0708';
  ctx.lineWidth = 2;
  // Back articulated leg
  ctx.fillStyle = fleshShadow;
  ctx.beginPath();
  ctx.moveTo(-4, 4);
  ctx.lineTo(-8 - stride * 4.5, 9);
  ctx.lineTo(-5 - stride * 5.5, 13);
  ctx.lineTo(-1 - stride * 3.5, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Front articulated leg
  ctx.fillStyle = flesh;
  ctx.beginPath();
  ctx.moveTo(2, 4);
  ctx.lineTo(6 + stride * 4.5, 9);
  ctx.lineTo(4 + stride * 5.5, 13);
  ctx.lineTo(0 + stride * 3.5, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // === 3. SEGMENTED BODY & LEVIATHAN PURPLE CARAPACE ===
  ctx.fillStyle = flesh;
  ctx.beginPath();
  ctx.ellipse(0, 1, kind === 'carnifex' ? 11.5 : 9.2, kind === 'carnifex' ? 8 : 6.5, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Layered chitin plates along back
  ctx.fillStyle = chitin;
  ctx.beginPath();
  ctx.ellipse(-2, -3.2, kind === 'carnifex' ? 12 : 10, 5.8, -0.28, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Chitin ridge specular highlight
  ctx.strokeStyle = chitinHighlight;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(-2, -3, 7.5, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();

  ctx.strokeStyle = isFlash ? '#fef08a' : '#0a0708';
  ctx.lineWidth = 2;

  // === 4. BIO-MORPH SPECIFIC CRESTS, HEADS & ARTICULATED LIMBS ===
  if (kind === 'carnifex') {
    // Dorsal bio-chimneys + massive armored horned battering ram plate
    ctx.fillStyle = chitin;
    ctx.beginPath();
    ctx.moveTo(-11, -5);
    ctx.lineTo(-15, -17);
    ctx.lineTo(-7, -14);
    ctx.lineTo(-5, -20);
    ctx.lineTo(2, -13);
    ctx.lineTo(8, -19);
    ctx.lineTo(13, -7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Heavy armored head + glowing scarred "Old One Eye"
    ctx.fillStyle = chitin;
    ctx.beginPath();
    ctx.ellipse(10, -4, 7.5, 5.5, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isFlash ? '#ffffff' : '#fbbf24';
    ctx.fillRect(11, -6, 3.5, 2.5);

    // Giant lower tusks
    ctx.fillStyle = isFlash ? '#ffffff' : '#efe5d2';
    ctx.beginPath();
    ctx.moveTo(13, -1);
    ctx.lineTo(22, -4);
    ctx.lineTo(15, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Colossal twin crushing claws & scything blades
    ctx.fillStyle = talon;
    ctx.beginPath();
    ctx.moveTo(7, -1);
    ctx.lineTo(24, -12 + stride * 3.5);
    ctx.lineTo(22, 5 + stride * 3.5);
    ctx.lineTo(9, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'tyranid_warrior') {
    // Tall 3-pronged Synapse Crest (exact match to screenshot #3!)
    ctx.fillStyle = chitin;
    ctx.beginPath();
    ctx.moveTo(-8, -5);
    ctx.lineTo(-13, -18);
    ctx.lineTo(-3, -12);
    ctx.lineTo(3, -20);
    ctx.lineTo(10, -7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Head
    ctx.fillStyle = chitin;
    ctx.beginPath();
    ctx.ellipse(8.5, -5.5, 6.8, 4.6, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isFlash ? '#ffffff' : '#ef4444';
    ctx.fillRect(10, -7, 2.8, 2);

    // Towering Twin Crimson Bone-Swords held aloft!
    ctx.fillStyle = talon;
    ctx.beginPath();
    ctx.moveTo(6, -1);
    ctx.lineTo(15, -20 + stride * 3.2);
    ctx.lineTo(19, -15 + stride * 3.2);
    ctx.lineTo(9, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = talonEdge;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(14, -18 + stride * 3.2);
    ctx.lineTo(8, 0);
    ctx.stroke();

    ctx.strokeStyle = isFlash ? '#fef08a' : '#0a0708';
    ctx.lineWidth = 2;
    ctx.fillStyle = talon;
    ctx.beginPath();
    ctx.moveTo(-2, -1);
    ctx.lineTo(-11, -19 - stride * 3.2);
    ctx.lineTo(-6, -21 - stride * 3.2);
    ctx.lineTo(2, 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'genestealer') {
    // Enlarged bulbous ribbed Genestealer cranium + 4 rending arms!
    ctx.fillStyle = chitin;
    ctx.beginPath();
    ctx.ellipse(7.5, -6.5, 8.2, 5.2, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = chitinHighlight;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(3, -9);
    ctx.lineTo(10, -8.5);
    ctx.moveTo(4, -6.5);
    ctx.lineTo(11, -6.2);
    ctx.stroke();

    ctx.fillStyle = isFlash ? '#ffffff' : '#f43f5e';
    ctx.fillRect(10.5, -7.2, 2.8, 2);

    // 4 distinct rapid rending claws
    ctx.strokeStyle = isFlash ? '#fef08a' : '#0a0708';
    ctx.lineWidth = 1.9;
    ctx.fillStyle = talon;
    // Upper pair
    ctx.beginPath();
    ctx.moveTo(4, -2);
    ctx.lineTo(17, -10 + stride * 4.5);
    ctx.lineTo(14, -4 + stride * 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Lower pair
    ctx.beginPath();
    ctx.moveTo(5, 2);
    ctx.lineTo(18, 2 - stride * 4.5);
    ctx.lineTo(15, 7 - stride * 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'termagant') {
    // Hunched head
    ctx.fillStyle = chitin;
    ctx.beginPath();
    ctx.ellipse(8, -5, 6.2, 4.2, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isFlash ? '#ffffff' : '#ef4444';
    ctx.fillRect(9.5, -6.2, 2.5, 1.8);

    // Fleshy Fleshborer bio-gun with pulsing toxic-green acid sac
    ctx.fillStyle = isFlash ? '#ffffff' : '#7f1d1d';
    ctx.fillRect(4, -0.5, 12.5, 5);
    ctx.strokeRect(4, -0.5, 12.5, 5);
    ctx.fillStyle = isFlash ? '#ffffff' : '#84cc16';
    ctx.beginPath();
    ctx.arc(15.5, 2, 2.2 + Math.sin(animTime * 8) * 0.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Hormagaunt: sleek forward raptor with twin slashing crimson scythes
    ctx.fillStyle = chitin;
    ctx.beginPath();
    ctx.ellipse(8.5, -5.2, 6.5, 4.2, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isFlash ? '#ffffff' : '#ef4444';
    ctx.fillRect(10, -6.5, 2.6, 1.8);

    // Upper & lower scything talons cycling aggressively
    ctx.fillStyle = talon;
    ctx.beginPath();
    ctx.moveTo(5, 0);
    ctx.lineTo(17.5, -8 + stride * 4.5);
    ctx.lineTo(15, -1 + stride * 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(4, 3);
    ctx.lineTo(16, 4 - stride * 4);
    ctx.lineTo(13, 8 - stride * 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();

  // Bleed droplets indicator
  if (bleedStacks > 0) {
    ctx.fillStyle = '#ef4444';
    for (let i = 0; i < Math.min(3, bleedStacks); i++) {
      const bx = -6 + i * 6;
      const by = -18 * scale + ((animTime * 28 + i * 7) % 10);
      ctx.beginPath();
      ctx.arc(bx, by, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Health bar for damaged Elites
  if (hpRatio < 1 && kind !== 'carnifex' && (kind === 'tyranid_warrior' || kind === 'genestealer')) {
    const bw = 28;
    const bh = 4;
    ctx.fillStyle = '#090707';
    ctx.fillRect(-bw / 2 - 1, -22 * scale, bw + 2, bh + 2);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-bw / 2, -22 * scale + 1, bw * Math.max(0, hpRatio), bh);
  }

  ctx.restore();
}

export function drawPickup(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  kind: 'xp_small' | 'xp_relic' | 'med_blood',
  time: number
): void {
  const bob = Math.sin(time * 5 + x * 0.05) * 2.2;
  ctx.save();
  ctx.translate(x, y + bob);

  if (kind === 'med_blood') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(220, 38, 38, 0.35)';
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = '#090707';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.quadraticCurveTo(7, 1, 5.5, 5);
    ctx.arc(0, 4, 5.5, 0.2, Math.PI - 0.2);
    ctx.quadraticCurveTo(-7, 1, 0, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fecaca';
    ctx.fillRect(-2.2, 0, 2, 3);
  } else {
    const isRelic = kind === 'xp_relic';
    const r = isRelic ? 8.2 : 6.2;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = isRelic ? 'rgba(234, 179, 8, 0.38)' : 'rgba(59, 130, 246, 0.38)';
    ctx.beginPath();
    ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = isRelic ? '#eab308' : '#2563eb';
    ctx.strokeStyle = '#050814';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -1, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillRect(-r * 0.55, r * 0.4, r * 1.1, r * 0.5);
    ctx.strokeRect(-r * 0.55, r * 0.4, r * 1.1, r * 0.5);

    ctx.fillStyle = isRelic ? '#fef08a' : '#93c5fd';
    ctx.fillRect(-r * 0.5, -r * 0.6, r * 0.45, r * 0.35);
    ctx.fillStyle = '#050814';
    ctx.fillRect(-r * 0.45, -1.5, 2.2, 2.5);
    ctx.fillRect(r * 0.15, -1.5, 2.2, 2.5);
  }

  ctx.restore();
}
