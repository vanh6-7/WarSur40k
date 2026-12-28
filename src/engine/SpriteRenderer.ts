import { EnemyKind, HivePalette, MapConfig, WeaponId } from '../types/game';

export interface TyranidVisualFlags {
  hivePalette: HivePalette;
  chitinHardening?: boolean;
  blastCarapace?: boolean;
  adrenalSurge?: boolean;
  sporeTelegraph?: boolean;
  isSynapseChampion?: boolean;
  synapseBuffed?: boolean;
  stunned?: boolean;
  bossPhase?: 1 | 2;
}

// Deterministic hash for infinite tiled grimdark terrain
function hash2d(ix: number, iy: number): number {
  let n = ix * 374761393 + iy * 668265263;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

// Cached procedural ground texture pattern per map (created once for 60fps textured ground)
let cachedTerrainPattern: CanvasPattern | null = null;
let cachedPatternMapId: string | null = null;

function getTerrainPattern(
  ctx: CanvasRenderingContext2D,
  map: MapConfig
): CanvasPattern | null {
  if (cachedTerrainPattern && cachedPatternMapId === map.id) {
    return cachedTerrainPattern;
  }
  const off = document.createElement('canvas');
  off.width = 256;
  off.height = 256;
  const octx = off.getContext('2d');
  if (!octx) return null;

  octx.fillStyle = map.theme.groundBase;
  octx.fillRect(0, 0, 256, 256);

  if (map.terrainStyle === 'macragge_polar') {
    // Wind-scoured cold snow drifts & frosted slate permafrost patches
    for (let i = 0; i < 68; i++) {
      const x = hash2d(i, 17) * 256;
      const y = hash2d(i, 41) * 256;
      const r = 12 + hash2d(i, 61) * 30;
      octx.fillStyle =
        i % 3 === 0
          ? 'rgba(18, 26, 38, 0.28)'
          : i % 3 === 1
            ? 'rgba(148, 175, 204, 0.14)'
            : 'rgba(82, 108, 138, 0.18)';
      octx.beginPath();
      octx.ellipse(x, y, r * 1.25, r * 0.52, -0.22 + hash2d(i, 83) * 0.3, 0, Math.PI * 2);
      octx.fill();
    }

    // Fine frost crystals & slate permafrost grit
    for (let i = 0; i < 400; i++) {
      const x = Math.floor(hash2d(i, 109) * 256);
      const y = Math.floor(hash2d(i, 163) * 256);
      const sz = hash2d(i, 211) > 0.82 ? 2 : 1;
      octx.fillStyle =
        i % 3 === 0
          ? 'rgba(12, 19, 30, 0.44)'
          : i % 3 === 1
            ? 'rgba(203, 223, 244, 0.24)'
            : 'rgba(65, 86, 110, 0.34)';
      octx.fillRect(x, y, sz, sz);
    }
  } else {
    // Baal irradiated crimson desert grit
    for (let i = 0; i < 65; i++) {
      const x = hash2d(i, 11) * 256;
      const y = hash2d(i, 29) * 256;
      const r = 10 + hash2d(i, 47) * 26;
      octx.fillStyle = i % 2 === 0 ? 'rgba(42, 20, 12, 0.24)' : 'rgba(110, 62, 38, 0.16)';
      octx.beginPath();
      octx.ellipse(x, y, r, r * 0.65, hash2d(i, 71) * Math.PI, 0, Math.PI * 2);
      octx.fill();
    }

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
  }

  cachedTerrainPattern = ctx.createPattern(off, 'repeat');
  cachedPatternMapId = map.id;
  return cachedTerrainPattern;
}

export function renderMapTerrain(
  ctx: CanvasRenderingContext2D,
  camX: number,
  camY: number,
  viewW: number,
  viewH: number,
  map: MapConfig
): void {
  if (map.terrainStyle === 'macragge_polar') {
    renderMacraggeTerrain(ctx, camX, camY, viewW, viewH, map);
  } else {
    renderBaalDesertTerrain(ctx, camX, camY, viewW, viewH, map);
  }
}

export function renderBaalTerrain(
  ctx: CanvasRenderingContext2D,
  camX: number,
  camY: number,
  viewW: number,
  viewH: number,
  map: MapConfig
): void {
  renderMapTerrain(ctx, camX, camY, viewW, viewH, map);
}

function renderMacraggeTerrain(
  ctx: CanvasRenderingContext2D,
  camX: number,
  camY: number,
  viewW: number,
  viewH: number,
  map: MapConfig
): void {
  const tileSize = 116;
  const left = camX - viewW / 2 - 80;
  const top = camY - viewH / 2 - 80;

  const pattern = getTerrainPattern(ctx, map);
  ctx.fillStyle = pattern ?? map.theme.groundBase;
  ctx.fillRect(left, top, viewW + 160, viewH + 160);

  const startX = Math.floor(left / tileSize) - 1;
  const endX = Math.ceil((camX + viewW / 2 + 80) / tileSize) + 1;
  const startY = Math.floor(top / tileSize) - 1;
  const endY = Math.ceil((camY + viewH / 2 + 80) / tileSize) + 1;

  for (let ty = startY; ty <= endY; ty++) {
    for (let tx = startX; tx <= endX; tx++) {
      const h = hash2d(tx, ty);
      const h2 = hash2d(tx + 97, ty - 41);
      const h3 = hash2d(tx - 61, ty + 127);
      const wx = tx * tileSize;
      const wy = ty * tileSize;

      // Cracked blue-black glacial fissures with frost rim
      if (h < 0.34) {
        ctx.strokeStyle = 'rgba(10, 18, 30, 0.72)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(wx + 12, wy + 22);
        ctx.lineTo(wx + 52, wy + 40);
        ctx.lineTo(wx + 94, wy + 28);
        ctx.moveTo(wx + 52, wy + 40);
        ctx.lineTo(wx + 66, wy + 86);
        ctx.lineTo(wx + 88, wy + 102);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(147, 197, 253, 0.24)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(wx + 13, wy + 21);
        ctx.lineTo(wx + 53, wy + 39);
        ctx.lineTo(wx + 95, wy + 27);
        ctx.stroke();
      }

      // === LANDMARK A: Shattered Polar Defence Turret Wreck (Ultramarines Bastion) ===
      if (h > 0.962 && (tx !== 0 || ty !== 0)) {
        const cx = wx + 58;
        const cy = wy + 58;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((h2 - 0.5) * 1.8);

        // Frozen scorch & snow drift bank
        const drift = ctx.createRadialGradient(-10, 6, 4, -8, 6, 54);
        drift.addColorStop(0, 'rgba(12, 20, 32, 0.7)');
        drift.addColorStop(1, 'rgba(12, 20, 32, 0)');
        ctx.fillStyle = drift;
        ctx.beginPath();
        ctx.ellipse(-8, 6, 54, 28, 0, 0, Math.PI * 2);
        ctx.fill();

        // Shattered octagonal turret housing (Ultramarine cobalt-slate)
        ctx.fillStyle = '#1e3557';
        ctx.strokeStyle = '#090e17';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-26, -18);
        ctx.lineTo(22, -20);
        ctx.lineTo(30, 0);
        ctx.lineTo(20, 20);
        ctx.lineTo(-24, 18);
        ctx.lineTo(-32, -2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Broken twin autocannon barrels protruding into snow
        ctx.fillStyle = '#334155';
        ctx.fillRect(20, -10, 26, 6);
        ctx.strokeRect(20, -10, 26, 6);
        ctx.fillRect(18, 3, 20, 6);
        ctx.strokeRect(18, 3, 20, 6);

        // Gold Ultramar trim plate + snow drift cap
        ctx.fillStyle = '#b48a3e';
        ctx.fillRect(-10, -12, 16, 4);
        ctx.fillStyle = 'rgba(226, 238, 250, 0.55)';
        ctx.beginPath();
        ctx.ellipse(-12, -8, 18, 8, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // === LANDMARK B: Shattered Grey Marble Fortress Slabs & Snow-Capped Gothic Columns ===
      else if (h > 0.875) {
        // Drop shadow
        ctx.fillStyle = 'rgba(6, 12, 20, 0.36)';
        ctx.fillRect(wx + 14, wy + 18, 82, 58);

        // Cold grey marble slab
        ctx.fillStyle = map.theme.ruinStone;
        ctx.strokeStyle = '#111824';
        ctx.lineWidth = 2;
        ctx.fillRect(wx + 10, wy + 12, 80, 56);
        ctx.strokeRect(wx + 10, wy + 12, 80, 56);

        // Frosted top bevel
        ctx.fillStyle = map.theme.ruinHighlight;
        ctx.fillRect(wx + 12, wy + 14, 76, 5);
        ctx.fillStyle = '#252f3d';
        ctx.fillRect(wx + 12, wy + 62, 76, 4);

        // Marble tile seam + diagonal fracture
        ctx.strokeStyle = '#16202e';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(wx + 50, wy + 12);
        ctx.lineTo(wx + 50, wy + 68);
        ctx.moveTo(wx + 10, wy + 40);
        ctx.lineTo(wx + 90, wy + 40);
        ctx.moveTo(wx + 24, wy + 14);
        ctx.lineTo(wx + 62, wy + 54);
        ctx.stroke();

        // Drifted snow wedge along north edge of slab
        ctx.fillStyle = 'rgba(214, 229, 245, 0.32)';
        ctx.beginPath();
        ctx.moveTo(wx + 10, wy + 12);
        ctx.lineTo(wx + 66, wy + 12);
        ctx.lineTo(wx + 40, wy + 24);
        ctx.lineTo(wx + 10, wy + 22);
        ctx.closePath();
        ctx.fill();

        // Snow-dusted fluted Gothic column stump
        if (h2 > 0.45) {
          const px = wx + 30;
          const py = wy + 34;
          ctx.fillStyle = 'rgba(7, 13, 22, 0.46)';
          ctx.beginPath();
          ctx.moveTo(px - 10, py + 8);
          ctx.lineTo(px + 30, py + 24);
          ctx.lineTo(px + 38, py + 8);
          ctx.lineTo(px + 6, py - 8);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#64748b';
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(px, py, 14, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.strokeStyle = '#60a5fa';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(px, py, 10, 0, Math.PI * 2);
          ctx.stroke();

          // Snow cap on column
          ctx.fillStyle = 'rgba(226, 238, 250, 0.72)';
          ctx.beginPath();
          ctx.arc(px - 2.5, py - 2.5, 7, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // === LANDMARK C: Shattered Black-Ice Patch / Frozen Crater ===
      else if (h < 0.095) {
        const cx = wx + 58;
        const cy = wy + 58;
        const r = 24 + h2 * 22;
        const iceGrad = ctx.createRadialGradient(cx - 4, cy - 4, 3, cx, cy, r);
        iceGrad.addColorStop(0, '#0c1828');
        iceGrad.addColorStop(0.65, '#172d47');
        iceGrad.addColorStop(1, 'rgba(56, 189, 248, 0.14)');
        ctx.fillStyle = iceGrad;
        ctx.beginPath();
        ctx.ellipse(cx, cy, r, r * 0.74, h3 * Math.PI, 0, Math.PI * 2);
        ctx.fill();

        // Crisp glacial shatter lines inside ice patch
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.38)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let k = 0; k < 5; k++) {
          const a = (k * Math.PI * 2) / 5 + h2;
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(a) * r * 0.82, cy + Math.sin(a) * r * 0.62);
        }
        ctx.stroke();
      }
      // === LANDMARK D: Snow-Buried Barricade & Frost Rocks ===
      else if (h > 0.74 && h < 0.79) {
        const bx = wx + 36;
        const by = wy + 56;
        ctx.fillStyle = 'rgba(8, 13, 22, 0.4)';
        ctx.fillRect(bx + 3, by + 5, 42, 12);
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.8;
        ctx.fillRect(bx, by, 40, 10);
        ctx.strokeRect(bx, by, 40, 10);
        // Ultramarine stripe + frost top
        ctx.fillStyle = '#2563eb';
        ctx.fillRect(bx + 12, by + 2, 16, 6);
        ctx.fillStyle = 'rgba(226, 238, 250, 0.65)';
        ctx.fillRect(bx + 2, by, 36, 3);
      }
      // === Subtle Snow Drifts & Frozen Chitin Shards ===
      else if (h > 0.42 && h < 0.54) {
        ctx.fillStyle = 'rgba(203, 223, 244, 0.18)';
        ctx.beginPath();
        ctx.ellipse(wx + 34 + h2 * 40, wy + 34 + h3 * 40, 16, 5, -0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function renderBaalDesertTerrain(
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

  const pattern = getTerrainPattern(ctx, map);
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

        const skid = ctx.createRadialGradient(-28, 8, 4, -20, 6, 62);
        skid.addColorStop(0, 'rgba(12, 8, 6, 0.72)');
        skid.addColorStop(1, 'rgba(12, 8, 6, 0)');
        ctx.fillStyle = skid;
        ctx.beginPath();
        ctx.ellipse(-22, 6, 62, 26, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.beginPath();
        ctx.moveTo(-40, 14);
        ctx.lineTo(42, 4);
        ctx.lineTo(30, 26);
        ctx.lineTo(-46, 28);
        ctx.closePath();
        ctx.fill();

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

        ctx.fillStyle = '#7f1d1d';
        ctx.beginPath();
        ctx.moveTo(-12, -13);
        ctx.lineTo(8, -16);
        ctx.lineTo(14, 14);
        ctx.lineTo(-8, 16);
        ctx.closePath();
        ctx.fill();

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
        ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
        ctx.fillRect(wx + 14, wy + 18, 78, 56);

        ctx.fillStyle = map.theme.ruinStone;
        ctx.strokeStyle = '#14100e';
        ctx.lineWidth = 2;
        ctx.fillRect(wx + 10, wy + 12, 76, 54);
        ctx.strokeRect(wx + 10, wy + 12, 76, 54);
        ctx.fillStyle = map.theme.ruinHighlight;
        ctx.fillRect(wx + 12, wy + 14, 72, 5);
        ctx.fillStyle = '#25201d';
        ctx.fillRect(wx + 12, wy + 60, 72, 4);
        ctx.strokeStyle = '#181311';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(wx + 48, wy + 12);
        ctx.lineTo(wx + 48, wy + 66);
        ctx.moveTo(wx + 10, wy + 39);
        ctx.lineTo(wx + 86, wy + 39);
        ctx.stroke();

        if (h2 > 0.48) {
          const px = wx + 28;
          const py = wy + 30;
          ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
          ctx.beginPath();
          ctx.moveTo(px - 10, py + 8);
          ctx.lineTo(px + 28, py + 24);
          ctx.lineTo(px + 38, py + 8);
          ctx.lineTo(px + 6, py - 8);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#4f4640';
          ctx.strokeStyle = '#120e0d';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(px, py, 14, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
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
        ctx.fillStyle = '#633824';
        ctx.beginPath();
        ctx.ellipse(cx + 2, cy + 3, r + 4, (r + 4) * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();
        const cGrad = ctx.createRadialGradient(cx - 3, cy - 3, 2, cx, cy, r);
        cGrad.addColorStop(0, '#140906');
        cGrad.addColorStop(0.65, '#2b150d');
        cGrad.addColorStop(1, '#422216');
        ctx.fillStyle = cGrad;
        ctx.beginPath();
        ctx.ellipse(cx, cy, r, r * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#75442d';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(cx, cy, r, r * 0.72, 0, 0.25, Math.PI * 0.92);
        ctx.stroke();
      }
      // === LANDMARK D: Scorched Dead Desert Tree & Bones ===
      else if (h > 0.76 && h < 0.805) {
        const txp = wx + 52;
        const typ = wy + 78;
        ctx.strokeStyle = 'rgba(0,0,0,0.36)';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(txp, typ);
        ctx.lineTo(txp + 28, typ + 8);
        ctx.stroke();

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

  // === 1. MK.VII POWER PACK ===
  ctx.fillStyle = armorDark;
  ctx.fillRect(-18, -15, 11, 20);
  ctx.strokeRect(-18, -15, 11, 20);
  ctx.fillStyle = '#2d292a';
  ctx.beginPath();
  ctx.arc(-15, -16, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = blackRage ? '#f97316' : '#60a5fa';
  ctx.fillRect(-16.5, -17, 3, 2);
  ctx.fillStyle = armorBase;
  ctx.fillRect(-16, -12, 4, 14);

  // === 2. BACK PAULDRON ===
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

  // === 3. HEAVY CERAMITE GREAVES ===
  ctx.strokeStyle = '#090707';
  ctx.lineWidth = 2.3;
  ctx.fillStyle = armorDark;
  ctx.fillRect(-8 - legStride * 0.5, 6, 8, 12);
  ctx.strokeRect(-8 - legStride * 0.5, 6, 8, 12);
  ctx.fillStyle = armorBase;
  ctx.fillRect(1 + legStride * 0.5, 6, 8, 12);
  ctx.strokeRect(1 + legStride * 0.5, 6, 8, 12);
  ctx.fillStyle = armorHighlight;
  ctx.fillRect(3 + legStride * 0.5, 8, 4, 4);

  // === 4. TORSO CUIRASS & BELT BUCKLE ===
  ctx.fillStyle = armorBase;
  ctx.fillRect(-10, -11, 20, 19);
  ctx.strokeRect(-10, -11, 20, 19);
  ctx.fillStyle = armorHighlight;
  ctx.fillRect(-8, -9, 14, 4);
  ctx.fillStyle = '#181514';
  ctx.fillRect(-10, 4, 20, 4);
  ctx.fillStyle = goldBase;
  ctx.fillRect(-2.5, 4, 5, 4);

  // Golden Imperialis Aquila Wings
  ctx.fillStyle = goldBase;
  ctx.fillRect(-7, -5, 14, 3.5);
  ctx.fillStyle = goldBright;
  ctx.fillRect(-3, -7, 6, 5.5);

  // Purity Seal
  ctx.fillStyle = '#b91c1c';
  ctx.beginPath();
  ctx.arc(-5, 3, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#efe3cc';
  ctx.fillRect(-6.5, 5.5, 3.2, 8 + Math.sin(animTime * 10) * 1.4);

  // === 5. MASSIVE FRONT SHOULDER PAULDRON ===
  ctx.fillStyle = armorBase;
  ctx.strokeStyle = '#090707';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(-9.5, -6.5, 9.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = armorHighlight;
  ctx.beginPath();
  ctx.arc(-10.5, -9.5, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = goldBase;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(-9.5, -6.5, 7.6, Math.PI * 0.65, Math.PI * 1.95);
  ctx.stroke();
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
  ctx.fillStyle = armorHighlight;
  ctx.beginPath();
  ctx.ellipse(-0.5, -19.5, 4.5, 2.2, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = goldBright;
  ctx.fillRect(-1.5, -24, 6.5, 3);
  ctx.fillStyle = blackRage ? '#f97316' : '#ef4444';
  ctx.fillRect(2.5, -17.2, 6, 2.8);
  ctx.fillStyle = '#fecaca';
  ctx.fillRect(4.5, -17, 2.2, 1.3);
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(3.5, -13, 5, 3.5);
  ctx.fillStyle = '#9ca3af';
  ctx.fillRect(4.5, -12, 1, 2);
  ctx.fillRect(6.5, -12, 1, 2);

  ctx.restore();

  // === 7. ARTICULATED WEAPON ===
  ctx.save();
  ctx.translate(0, -1 + bob);
  ctx.rotate(facingAngle);
  const kick = attackRecoil * 6.5;

  if (weaponId === 'bolter') {
    ctx.translate(8 - kick, 3);
    ctx.fillStyle = '#18181b';
    ctx.strokeStyle = '#090707';
    ctx.lineWidth = 2.2;
    ctx.fillRect(0, -5.5, 23, 10);
    ctx.strokeRect(0, -5.5, 23, 10);
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(2, -4.5, 15, 4.5);
    ctx.fillStyle = '#d4a652';
    ctx.fillRect(6, -1.5, 6, 3.2);
    ctx.fillStyle = '#27272a';
    ctx.fillRect(10, 4.5, 5.5, 6.5);
    ctx.strokeRect(10, 4.5, 5.5, 6.5);
    ctx.fillStyle = '#71717a';
    ctx.fillRect(23, -3.8, 5, 5.5);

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
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(5, -3.8, 25, 2);

    ctx.fillStyle = '#eab308';
    ctx.fillRect(8, -3.5, 4, 5);
    ctx.fillRect(16, -3.5, 4, 5);
    ctx.fillRect(24, -3.5, 3, 5);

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
  isCharging = false,
  flags: TyranidVisualFlags = { hivePalette: 'leviathan' }
): void {
  ctx.save();
  ctx.translate(x, y);

  const isBehemoth = flags.hivePalette === 'behemoth';
  const baseScale =
    kind === 'hive_tyrant'
      ? 2.48
      : kind === 'carnifex'
        ? 2.3
        : kind === 'carnifex_guard'
          ? 1.92
          : kind === 'tyranid_prime'
            ? 1.76
            : kind === 'tyranid_warrior'
              ? 1.46
              : kind === 'genestealer'
                ? 1.15
                : 0.96;
  const scale = flags.isSynapseChampion ? baseScale * 1.25 : baseScale;

  // === SYNAPSE CHAMPION PSYCHIC AURA RING ===
  if (flags.isSynapseChampion) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const pulse = Math.sin(animTime * 6) * 3;
    ctx.strokeStyle = isBehemoth ? 'rgba(56, 189, 248, 0.72)' : 'rgba(192, 132, 252, 0.78)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, 26 * scale * 0.68 + pulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = isBehemoth ? 'rgba(56, 189, 248, 0.25)' : 'rgba(192, 132, 252, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, 44 + pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // === HIVE TYRANT PHASE 2 PSYCHIC CORONA ===
  if (kind === 'hive_tyrant' && flags.bossPhase === 2) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.75)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, 52 + Math.sin(animTime * 11) * 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // === ADRENAL GLANDS SURGE PULSE ===
  if (flags.adrenalSurge) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(239, 68, 68, ${0.18 + Math.sin(animTime * 18) * 0.1})`;
    ctx.beginPath();
    ctx.arc(0, 0, 17 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // === BOSS / MINI-BOSS WINDUP RING ===
  if (
    isCharging &&
    (kind === 'carnifex' ||
      kind === 'hive_tyrant' ||
      kind === 'tyranid_prime' ||
      kind === 'carnifex_guard')
  ) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.9)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, 21 * scale + Math.sin(animTime * 20) * 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Ground contact shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.46)';
  ctx.beginPath();
  ctx.ellipse(0, 12.5 * scale, 13.5 * scale, 5.5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  const speedFreq =
    kind === 'genestealer'
      ? 17
      : kind === 'hormagaunt'
        ? 14
        : kind === 'carnifex' || kind === 'carnifex_guard'
          ? 7
          : kind === 'hive_tyrant'
            ? 8.5
            : 10;
  const stride = flags.stunned ? 0 : Math.sin(animTime * speedFreq);
  const strideOpp = flags.stunned ? 0 : Math.cos(animTime * speedFreq);
  const bob = flags.stunned ? 0 : Math.abs(stride) * (kind === 'hormagaunt' ? 3.2 : 2.2);

  ctx.save();
  ctx.scale((facingLeft ? -1 : 1) * scale, scale);
  ctx.translate(0, -bob);

  // === HIVE FLEET PALETTE (LEVIATHAN vs BEHEMOTH) ===
  const isFlash = hitFlash > 0;
  let flesh: string;
  let fleshShadow: string;
  let chitin: string;
  let chitinHighlight: string;
  let talon: string;
  let talonEdge: string;
  let eyeColor: string;

  if (isFlash) {
    flesh = '#ffffff';
    fleshShadow = '#f8fafc';
    chitin = '#ffffff';
    chitinHighlight = '#ffffff';
    talon = '#ffffff';
    talonEdge = '#ffffff';
    eyeColor = '#ffffff';
  } else if (isBehemoth) {
    // Hive Fleet Behemoth: Deep Indigo-Black Chitin, Crimson/Bone-Rose Flesh, Blazing Yellow Eyes!
    flesh = kind === 'genestealer' ? '#a64d68' : '#b83743';
    fleshShadow = kind === 'genestealer' ? '#6e2e44' : '#7f1d28';
    chitin =
      kind === 'hive_tyrant' || kind === 'carnifex' || kind === 'carnifex_guard'
        ? '#0a142e'
        : '#122147';
    chitinHighlight =
      kind === 'hive_tyrant' ? '#38bdf8' : kind === 'genestealer' ? '#3b82f6' : '#2c5299';
    talon = '#d6cab8';
    talonEdge = '#f8fafc';
    eyeColor = '#facc15';
  } else {
    // Hive Fleet Leviathan: Pale Bone Flesh, Royal Violet Chitin, Crimson Talons
    flesh = kind === 'genestealer' ? '#a494ba' : '#dfd7cd';
    fleshShadow = kind === 'genestealer' ? '#7b6b94' : '#a89f96';
    chitin =
      kind === 'genestealer'
        ? '#4c1d95'
        : kind === 'carnifex' || kind === 'carnifex_guard'
          ? '#2a0e3d'
          : '#3d1c59';
    chitinHighlight = kind === 'genestealer' ? '#7c3aed' : '#6b3394';
    talon = '#cc1f1f';
    talonEdge = '#f87171';
    eyeColor = kind === 'carnifex' || kind === 'carnifex_guard' ? '#fbbf24' : '#ef4444';
  }

  ctx.strokeStyle = isFlash ? '#fef08a' : '#0a0708';
  ctx.lineWidth = 2.1;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const isHeavyBody =
    kind === 'carnifex' || kind === 'carnifex_guard' || kind === 'hive_tyrant';

  // === 1. ARTICULATED WHIPPING TAIL ===
  ctx.strokeStyle = isFlash ? '#ffffff' : '#0a0708';
  ctx.lineWidth = isHeavyBody ? 6 : 4.5;
  ctx.beginPath();
  ctx.moveTo(-7, 3);
  ctx.quadraticCurveTo(-16, 4 + stride * 4, -22, -2 + strideOpp * 2.5);
  ctx.stroke();
  ctx.strokeStyle = flesh;
  ctx.lineWidth = isHeavyBody ? 3.5 : 2.2;
  ctx.stroke();

  // === 2. ANIMATED RUNNING LEGS ===
  ctx.strokeStyle = isFlash ? '#fef08a' : '#0a0708';
  ctx.lineWidth = 2;
  ctx.fillStyle = fleshShadow;
  ctx.beginPath();
  ctx.moveTo(-4, 4);
  ctx.lineTo(-8 - stride * 4.5, 9);
  ctx.lineTo(-5 - stride * 5.5, 13);
  ctx.lineTo(-1 - stride * 3.5, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = flesh;
  ctx.beginPath();
  ctx.moveTo(2, 4);
  ctx.lineTo(6 + stride * 4.5, 9);
  ctx.lineTo(4 + stride * 5.5, 13);
  ctx.lineTo(0 + stride * 3.5, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // === 3. SEGMENTED BODY & CARAPACE ===
  ctx.fillStyle = flesh;
  ctx.beginPath();
  ctx.ellipse(0, 1, isHeavyBody ? 11.5 : 9.2, isHeavyBody ? 8 : 6.5, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Layered chitin plates along back
  ctx.fillStyle = chitin;
  ctx.beginPath();
  ctx.ellipse(-2, -3.2, isHeavyBody ? 12.2 : 10, 5.8, -0.28, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Chitin ridge highlight (Chitinous Hardening adds metallic silver-steel armor rim!)
  ctx.strokeStyle = flags.chitinHardening && !isFlash ? '#cbd5e1' : chitinHighlight;
  ctx.lineWidth = flags.chitinHardening ? 2.1 : 1.6;
  ctx.beginPath();
  ctx.arc(-2, -3, 7.6, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();

  // Blast-Absorbing Carapace dorsal shock-spines
  if (flags.blastCarapace && !isFlash) {
    ctx.fillStyle = '#fb923c';
    ctx.strokeStyle = '#090707';
    ctx.lineWidth = 1.2;
    for (let sp = -7; sp <= 3; sp += 5) {
      ctx.beginPath();
      ctx.moveTo(sp - 2, -6.5);
      ctx.lineTo(sp, -11.2);
      ctx.lineTo(sp + 2.2, -6.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.strokeStyle = isFlash ? '#fef08a' : '#0a0708';
  ctx.lineWidth = 2;

  // === 4. BIO-MORPH SPECIFIC CRESTS, HEADS & LIMBS ===
  if (kind === 'hive_tyrant') {
    // Towering Sovereign Crown Crest + Swept Psychic Wings (Phase 2 flares glowing blue/crimson)
    const wingGlow = flags.bossPhase === 2;
    ctx.fillStyle = wingGlow && !isFlash ? '#1e3a8a' : chitin;
    ctx.beginPath();
    ctx.moveTo(-8, -5);
    ctx.lineTo(-24, -22 + stride * 2);
    ctx.lineTo(-14, -14);
    ctx.lineTo(-19, -26 + stride * 1.5);
    ctx.lineTo(-6, -15);
    ctx.lineTo(2, -25);
    ctx.lineTo(12, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sovereign Horned Head
    ctx.fillStyle = chitin;
    ctx.beginPath();
    ctx.ellipse(10.5, -6, 8, 5.4, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Swept Tyrant Horn
    ctx.fillStyle = talon;
    ctx.beginPath();
    ctx.moveTo(10, -10);
    ctx.lineTo(20, -16);
    ctx.lineTo(14, -7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Glowing Eye
    ctx.fillStyle = eyeColor;
    ctx.fillRect(12.5, -7.5, 3.6, 2.4);

    // Colossal Twin Bone-Swords held forward & aloft
    ctx.fillStyle = talon;
    ctx.beginPath();
    ctx.moveTo(6, -1);
    ctx.lineTo(25, -20 + stride * 3.5);
    ctx.lineTo(28, -14 + stride * 3.5);
    ctx.lineTo(10, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(2, 2);
    ctx.lineTo(22, 12 - stride * 3);
    ctx.lineTo(18, 16 - stride * 3);
    ctx.lineTo(4, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing Synapse Edge on Bone-Swords
    ctx.strokeStyle = wingGlow ? '#f43f5e' : '#38bdf8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(24, -18 + stride * 3.5);
    ctx.lineTo(9, 1);
    ctx.stroke();
  } else if (kind === 'carnifex' || kind === 'carnifex_guard') {
    // Dorsal bio-chimneys + armored battering ram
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

    ctx.fillStyle = chitin;
    ctx.beginPath();
    ctx.ellipse(10, -4, 7.5, 5.5, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = eyeColor;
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

    // Crushing claws
    ctx.fillStyle = talon;
    ctx.beginPath();
    ctx.moveTo(7, -1);
    ctx.lineTo(24, -12 + stride * 3.5);
    ctx.lineTo(22, 5 + stride * 3.5);
    ctx.lineTo(9, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'tyranid_warrior' || kind === 'tyranid_prime') {
    const isPrime = kind === 'tyranid_prime';
    // Tall 3-pronged Synapse Crest (Prime gets taller gilded crest)
    ctx.fillStyle = chitin;
    ctx.beginPath();
    ctx.moveTo(-8, -5);
    ctx.lineTo(-14, isPrime ? -22 : -18);
    ctx.lineTo(-3, -12);
    ctx.lineTo(4, isPrime ? -25 : -20);
    ctx.lineTo(11, -7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (isPrime && !isFlash) {
      ctx.strokeStyle = isBehemoth ? '#38bdf8' : '#f59e0b';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-12, -20);
      ctx.lineTo(4, -23);
      ctx.stroke();
      ctx.strokeStyle = '#0a0708';
      ctx.lineWidth = 2;
    }

    ctx.fillStyle = chitin;
    ctx.beginPath();
    ctx.ellipse(8.5, -5.5, 6.8, 4.6, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = eyeColor;
    ctx.fillRect(10, -7, 2.8, 2);

    // Twin Bone-Swords
    ctx.fillStyle = talon;
    ctx.beginPath();
    ctx.moveTo(6, -1);
    ctx.lineTo(16, -21 + stride * 3.2);
    ctx.lineTo(20, -16 + stride * 3.2);
    ctx.lineTo(9, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = talonEdge;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(15, -19 + stride * 3.2);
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

    ctx.fillStyle = eyeColor;
    ctx.fillRect(10.5, -7.2, 2.8, 2);

    ctx.strokeStyle = isFlash ? '#fef08a' : '#0a0708';
    ctx.lineWidth = 1.9;
    ctx.fillStyle = talon;
    ctx.beginPath();
    ctx.moveTo(4, -2);
    ctx.lineTo(17, -10 + stride * 4.5);
    ctx.lineTo(14, -4 + stride * 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(5, 2);
    ctx.lineTo(18, 2 - stride * 4.5);
    ctx.lineTo(15, 7 - stride * 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'termagant') {
    ctx.fillStyle = chitin;
    ctx.beginPath();
    ctx.ellipse(8, -5, 6.2, 4.2, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = eyeColor;
    ctx.fillRect(9.5, -6.2, 2.5, 1.8);

    // Fleshborer bio-gun + Spore Burst bright telegraph glow
    ctx.fillStyle = isFlash ? '#ffffff' : '#7f1d1d';
    ctx.fillRect(4, -0.5, 12.5, 5);
    ctx.strokeRect(4, -0.5, 12.5, 5);
    ctx.fillStyle = isFlash
      ? '#ffffff'
      : flags.sporeTelegraph
        ? '#ecfccb'
        : '#84cc16';
    ctx.beginPath();
    ctx.arc(
      15.5,
      2,
      (flags.sporeTelegraph ? 4.4 : 2.2) + Math.sin(animTime * 10) * 0.5,
      0,
      Math.PI * 2
    );
    ctx.fill();
  } else {
    // Hormagaunt
    ctx.fillStyle = chitin;
    ctx.beginPath();
    ctx.ellipse(8.5, -5.2, 6.5, 4.2, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = eyeColor;
    ctx.fillRect(10, -6.5, 2.6, 1.8);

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

  // Synapse Champion Crown Gem
  if (flags.isSynapseChampion && !isFlash) {
    ctx.fillStyle = isBehemoth ? '#38bdf8' : '#d8b4fe';
    ctx.strokeStyle = '#090707';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(3, -15);
    ctx.lineTo(6, -21);
    ctx.lineTo(9, -15);
    ctx.lineTo(6, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();

  // Synapse Sever Stun visual ring
  if (flags.stunned) {
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -16 * scale, 10, 4, animTime * 8, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Subtle Synapse-buffed indicator dot above normal swarm linked to a Champion
  if (flags.synapseBuffed && !flags.isSynapseChampion) {
    ctx.fillStyle = isBehemoth ? 'rgba(56, 189, 248, 0.78)' : 'rgba(192, 132, 252, 0.8)';
    ctx.beginPath();
    ctx.arc(0, -16 * scale, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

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

  // Health bar for damaged Elites & Synapse Champions (non-bosses)
  const isBossOrMini =
    kind === 'carnifex' ||
    kind === 'hive_tyrant' ||
    kind === 'tyranid_prime' ||
    kind === 'carnifex_guard';
  if (
    !isBossOrMini &&
    (hpRatio < 1 || flags.isSynapseChampion) &&
    (kind === 'tyranid_warrior' || kind === 'genestealer' || flags.isSynapseChampion)
  ) {
    const bw = flags.isSynapseChampion ? 36 : 28;
    const bh = 4;
    ctx.fillStyle = '#090707';
    ctx.fillRect(-bw / 2 - 1, -22 * scale, bw + 2, bh + 2);
    ctx.fillStyle = flags.isSynapseChampion ? '#c084fc' : '#dc2626';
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
