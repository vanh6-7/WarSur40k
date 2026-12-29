import { EnemyKind, HivePalette, MapConfig, WeaponId } from '../types/game';
import { BakedSprite, PixelCanvas, spriteLoader } from './SpriteLoader';
import {
  getBaalCraterSprite,
  getBaalDeadTreeSprite,
  getBaalMudCracksSprite,
  getBaalRuinsSprite,
  getBaalWreckSprite,
  getMacraggeDeadPineSprite,
  getMacraggeIceCrackSprite,
  getMacraggeIceCraterSprite,
  getMacraggeMarbleRuinsSprite,
  getMacraggeTurretWreckSprite,
  getPixelGroundTile,
} from './sprites/TerrainBaker';
import {
  getBolterSprite,
  getChainswordSprite,
  getJumpPackFlameSprite,
  getMuzzleFlashSprite,
  getSpaceMarineBodySprite,
} from './sprites/SpaceMarineBaker';
import { bakeTyranidSprite, bakeZoanthropeSprite } from './sprites/TyranidBaker';

export interface SpaceMarineRenderOpts {
  jumpHeight?: number;
  isDashing?: boolean;
  ultActive?: boolean;
}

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

const OUTLINE = '#000000';
const PIXEL_SCALE = 2;

// Deterministic 2D hash for infinite pixel-tiled terrain
function hash2d(ix: number, iy: number): number {
  let n = ix * 374761393 + iy * 668265263;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

/** Draw a baked sprite snapped to integer coordinates with optional crisp tilt & flip */
function blitSprite(
  ctx: CanvasRenderingContext2D,
  sprite: BakedSprite,
  x: number,
  y: number,
  scaleX = PIXEL_SCALE,
  scaleY = PIXEL_SCALE,
  flash = false,
  rotation = 0
): void {
  const img = flash ? sprite.flashCanvas : sprite.canvas;
  const dw = Math.round(sprite.width * Math.abs(scaleX));
  const dh = Math.round(sprite.height * Math.abs(scaleY));
  const ax = Math.round(sprite.anchorX * Math.abs(scaleX));
  const ay = Math.round(sprite.anchorY * Math.abs(scaleY));

  ctx.imageSmoothingEnabled = false;
  if (scaleX < 0 || scaleY < 0 || Math.abs(rotation) > 0.002) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (Math.abs(rotation) > 0.002) {
      ctx.rotate(rotation);
    }
    if (scaleX < 0 || scaleY < 0) {
      ctx.scale(scaleX < 0 ? -1 : 1, scaleY < 0 ? -1 : 1);
    }
    ctx.drawImage(img, -ax, -ay, dw, dh);
    ctx.restore();
  } else {
    ctx.drawImage(img, Math.round(x) - ax, Math.round(y) - ay, dw, dh);
  }
}

/** Crisp pixel-stepped dashed ring drawn via integer square dots */
function drawPixelRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
  pixelSize = 2,
  dashStep = 1,
  phase = 0,
  yRatio = 1
): void {
  const steps = Math.max(16, Math.round((2 * Math.PI * radius) / (pixelSize * 1.45)));
  ctx.fillStyle = color;
  for (let i = 0; i < steps; i++) {
    if (dashStep > 1 && Math.floor(i + phase) % dashStep !== 0) continue;
    const a = (i / steps) * Math.PI * 2;
    const px = Math.round(cx + Math.cos(a) * radius);
    const py = Math.round(cy + Math.sin(a) * radius * yRatio);
    ctx.fillRect(
      px - Math.floor(pixelSize / 2),
      py - Math.floor(pixelSize / 2),
      pixelSize,
      pixelSize
    );
  }
}

/** Crisp flat horizontal black ground shadow bar matching classic 16-bit/32-bit grounding */
function drawPixelShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  halfWidth: number,
  height = 4
): void {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const hw = Math.max(8, Math.round(halfWidth));
  const hh = Math.max(2, Math.round(height));
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(rx - hw, ry, hw * 2, hh);
  if (hh >= 4) {
    ctx.fillRect(rx - hw + 6, ry - 2, Math.max(4, (hw - 6) * 2), 2);
  }
}

// ============================================================================
// 1. MAP TERRAIN RENDERER (BAAL DESERT & MACRAGGE POLAR FORTRESS)
// ============================================================================

export function renderMapTerrain(
  ctx: CanvasRenderingContext2D,
  camX: number,
  camY: number,
  viewW: number,
  viewH: number,
  map: MapConfig
): void {
  ctx.imageSmoothingEnabled = false;
  const tile = getPixelGroundTile(map);
  const tw = tile.width;
  const th = tile.height;

  const left = Math.floor(camX - viewW / 2 - 128);
  const top = Math.floor(camY - viewH / 2 - 128);
  const right = Math.ceil(camX + viewW / 2 + 128);
  const bottom = Math.ceil(camY + viewH / 2 + 128);

  const startTileX = Math.floor(left / tw) * tw;
  const startTileY = Math.floor(top / th) * th;

  for (let ty = startTileY; ty <= bottom; ty += th) {
    for (let tx = startTileX; tx <= right; tx += tw) {
      ctx.drawImage(tile, tx, ty);
    }
  }

  // Deterministic spacious 32-bit pixel landmarks per cell
  const cellSize = 164;
  const cStartX = Math.floor(left / cellSize) - 1;
  const cEndX = Math.ceil(right / cellSize) + 1;
  const cStartY = Math.floor(top / cellSize) - 1;
  const cEndY = Math.ceil(bottom / cellSize) + 1;

  const isMacragge = map.terrainStyle === 'macragge_polar';

  for (let cy = cStartY; cy <= cEndY; cy++) {
    for (let cx = cStartX; cx <= cEndX; cx++) {
      const h = hash2d(cx, cy);
      const h2 = hash2d(cx + 91, cy - 37);
      const h3 = hash2d(cx - 53, cy + 117);
      const jitterX = Math.round((h2 - 0.5) * 44);
      const jitterY = Math.round((h3 - 0.5) * 44);
      const wx = cx * cellSize + 82 + jitterX;
      const wy = cy * cellSize + 82 + jitterY;
      const flip = h3 > 0.5 ? 1 : -1;

      if (isMacragge) {
        if (h < 0.28) {
          blitSprite(ctx, getMacraggeIceCrackSprite(h2 > 0.5 ? 1 : 0), wx, wy, flip * 1.8, 1.8);
        }
        if (h > 0.962 && (cx !== 0 || cy !== 0)) {
          blitSprite(ctx, getMacraggeTurretWreckSprite(), wx, wy, flip * 1.8, 1.8);
        } else if (h > 0.885) {
          blitSprite(ctx, getMacraggeMarbleRuinsSprite(), wx, wy, 1.75, 1.75);
        } else if (h < 0.1) {
          blitSprite(ctx, getMacraggeIceCraterSprite(), wx, wy, 1.8, 1.8);
        } else if (h > 0.76 && h < 0.815 && (cx !== 0 || cy !== 0)) {
          blitSprite(ctx, getMacraggeDeadPineSprite(), wx, wy + 18, flip * 1.8, 1.8);
        } else if (h > 0.68 && h < 0.72) {
          // Snow-buried Ultramarine barricade
          const bx = wx - 22;
          const by = wy - 5;
          ctx.fillStyle = OUTLINE;
          ctx.fillRect(bx - 2, by - 2, 46, 14);
          ctx.fillStyle = '#334155';
          ctx.fillRect(bx, by, 42, 10);
          ctx.fillStyle = '#1d4ed8';
          ctx.fillRect(bx + 13, by + 2, 16, 6);
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(bx + 2, by, 38, 4);
        }
      } else {
        // Devastation of Baal: Natural terracotta clay cracks, craters, dead trees, ruins & Thunderhawk wreck
        if (h < 0.3) {
          blitSprite(ctx, getBaalMudCracksSprite(h2 > 0.5 ? 1 : 0), wx, wy, flip * 1.8, 1.8);
        }
        if (h > 0.968 && (cx !== 0 || cy !== 0)) {
          blitSprite(ctx, getBaalWreckSprite(), wx, wy, flip * 1.8, 1.8);
        } else if (h > 0.895) {
          blitSprite(ctx, getBaalRuinsSprite(), wx, wy, 1.75, 1.75);
        } else if (h < 0.115) {
          blitSprite(ctx, getBaalCraterSprite(h2 > 0.5 ? 1 : 0), wx, wy, 1.85, 1.85);
        } else if (h > 0.755 && h < 0.815 && (cx !== 0 || cy !== 0)) {
          blitSprite(ctx, getBaalDeadTreeSprite(), wx, wy + 22, flip * 1.85, 1.85);
        } else if (h > 0.45 && h < 0.52) {
          ctx.fillStyle = '#472213';
          ctx.fillRect(wx - 4, wy, 8, 4);
          ctx.fillStyle = '#ad704e';
          ctx.fillRect(wx - 4, wy - 2, 6, 2);
          if (h3 > 0.72) {
            ctx.fillStyle = OUTLINE;
            ctx.fillRect(wx + 18, wy + 10, 8, 8);
            ctx.fillStyle = '#d6cab8';
            ctx.fillRect(wx + 20, wy + 12, 4, 4);
            ctx.fillStyle = OUTLINE;
            ctx.fillRect(wx + 20, wy + 14, 2, 2);
          }
        }
      }
    }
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

// ============================================================================
// 2. SPACE MARINE RENDERER (ORIGINAL FULL-BODY 4-FRAME ANIMATED ASTARTES)
// ============================================================================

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
  blackRage: boolean,
  opts: SpaceMarineRenderOpts = {}
): void {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const flip = Math.cos(facingAngle) < 0 ? -1 : 1;
  const jumpHeight = Math.round(opts.jumpHeight ?? 0);
  const isDashing = Boolean(opts.isDashing);
  const ultActive = Boolean(opts.ultActive);

  // Crisp 4-frame full-body armored leg stride (or tucked airborne Jump Pack pose!)
  const strideFrame: 0 | 1 | 2 | 3 = isMoving
    ? ((Math.floor(animTime * 11) % 4) as 0 | 1 | 2 | 3)
    : 0;
  const hop = isDashing
    ? 0
    : isMoving
      ? strideFrame === 1 || strideFrame === 3
        ? -2
        : 0
      : Math.floor(animTime * 2.3) % 2 === 0
        ? 0
        : -1;

  const footY = ry + 20;
  // Shadow shrinks slightly as Space Marine vaults into the air with Jump Pack
  const shadowShrink = Math.max(0.55, 1 - jumpHeight * 0.014);
  drawPixelShadow(ctx, rx, footY - 1, Math.round(22 * shadowShrink), 4);

  // Ultimate Blazing Imperial Aura (Golden for Bolter Barrage, Crimson-Gold for Bladestorm)
  if (ultActive) {
    const pulse = (Math.floor(animTime * 14) % 2) * 3;
    const isMelee = weaponId !== 'bolter';
    drawPixelRing(
      ctx,
      rx,
      footY - 4,
      34 + pulse,
      isMelee ? '#ef4444' : '#facc15',
      3,
      2,
      animTime * 18,
      0.55
    );
    drawPixelRing(
      ctx,
      rx,
      footY - 4,
      24,
      isMelee ? '#fde047' : '#fffbeb',
      2,
      3,
      -animTime * 14,
      0.55
    );
  }

  // Black Rage crimson pixel aura
  if (blackRage) {
    const r = 29 + (Math.floor(animTime * 10) % 2) * 2;
    drawPixelRing(ctx, rx, ry + 2, r, '#ef4444', 3, 2, animTime * 14, 0.72);
  }

  // Full-body 38x42 pixel Space Marine (with Jump Pack + complete Mk.VII armored legs & boots)
  const marineScale = 1.62;
  const squashX = isDashing
    ? 1.06
    : isMoving && (strideFrame === 1 || strideFrame === 3)
      ? 1.02
      : 1.0;
  const squashY = isDashing
    ? 0.96
    : isMoving && (strideFrame === 1 || strideFrame === 3)
      ? 0.98
      : 1.0;
  const recoilKickX = weaponId === 'bolter' ? -flip * Math.round(attackRecoil * 3) : 0;
  const bodyY = footY + hop - jumpHeight;
  const dashTilt = isDashing ? flip * 0.14 : 0;

  // Roaring Mk.VII Jump Pack exhaust jet flames blasting behind nozzles while dashing!
  if (isDashing || jumpHeight > 3) {
    const flameFrame: 0 | 1 = Math.floor(animTime * 28) % 2 === 0 ? 0 : 1;
    const flame = getJumpPackFlameSprite(flameFrame);
    blitSprite(
      ctx,
      flame,
      rx - flip * 16,
      bodyY - 40,
      flip * 1.55,
      1.55,
      false,
      flip * 0.25
    );
  }

  const body = getSpaceMarineBodySprite(
    primaryColor,
    trimColor,
    blackRage,
    strideFrame,
    isDashing || jumpHeight > 4
  );
  blitSprite(
    ctx,
    body,
    rx + recoilKickX,
    bodyY,
    flip * marineScale * squashX,
    marineScale * squashY,
    hitFlash > 0,
    dashTilt
  );

  // Articulated Hand-Pixeled Weapon (Mk.Vb Godwyn Bolter or Mk.IV Spinning Chainsword)
  const wScale = 1.56;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(rx + recoilKickX + flip * 4, bodyY - 33);
  ctx.rotate(facingAngle);
  if (flip < 0) {
    ctx.scale(1, -1);
  }

  if (weaponId === 'bolter') {
    const kick = Math.round(attackRecoil * 6);
    const bolter = getBolterSprite();
    ctx.drawImage(
      hitFlash > 0 ? bolter.flashCanvas : bolter.canvas,
      Math.round(-6 - kick),
      Math.round(-bolter.anchorY * wScale + 1),
      Math.round(bolter.width * wScale),
      Math.round(bolter.height * wScale)
    );

    if (attackRecoil > 0.42) {
      const flash = getMuzzleFlashSprite();
      ctx.drawImage(
        flash.canvas,
        Math.round(-6 - kick + bolter.width * wScale - 5),
        Math.round(-flash.anchorY * wScale + 1),
        Math.round(flash.width * wScale),
        Math.round(flash.height * wScale)
      );
    }
  } else {
    const swingOffset =
      attackRecoil > 0 ? Math.sin(attackRecoil * Math.PI) * 1.5 - 0.56 : -0.32;
    ctx.rotate(swingOffset);
    const toothFrame: 0 | 1 = Math.floor(animTime * (ultActive ? 32 : 20)) % 2 === 0 ? 0 : 1;
    const sword = getChainswordSprite(toothFrame);
    ctx.drawImage(
      hitFlash > 0 ? sword.flashCanvas : sword.canvas,
      2,
      Math.round(-sword.anchorY * wScale + 2),
      Math.round(sword.width * wScale),
      Math.round(sword.height * wScale)
    );
  }

  ctx.restore();
}

// ============================================================================
// 3. TYRANID & BOSS RENDERER (ORIGINAL 4-FRAME ANIMATED PIXEL BIO-FORMS)
// ============================================================================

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
  const rx = Math.round(x);
  const ry = Math.round(y);
  const isBehemoth = flags.hivePalette === 'behemoth';
  const isBossOrMini =
    kind === 'carnifex' ||
    kind === 'hive_tyrant' ||
    kind === 'tyranid_prime' ||
    kind === 'carnifex_guard';
  const isZoanthrope = Boolean(flags.isSynapseChampion && !isBossOrMini);

  const speedFreq = isZoanthrope
    ? 6
    : kind === 'genestealer' || kind === 'hormagaunt'
      ? 12
      : kind === 'carnifex' || kind === 'carnifex_guard'
        ? 6.5
        : kind === 'hive_tyrant'
          ? 7.5
          : 9.5;
  const frame: 0 | 1 | 2 | 3 = flags.stunned
    ? 0
    : ((Math.floor(animTime * speedFreq) % 4) as 0 | 1 | 2 | 3);

  const sprite = isZoanthrope
    ? bakeZoanthropeSprite(flags.hivePalette, frame)
    : bakeTyranidSprite(kind, flags.hivePalette, frame, flags.bossPhase ?? 1);

  // Calibrated world scale & ground shadow hierarchy across swarm -> elites -> mini-bosses -> final bosses
  let finalScale = 1.28;
  let shadowHalfW = 20;
  if (isZoanthrope) {
    finalScale = 1.42;
    shadowHalfW = 26;
  } else if (kind === 'hive_tyrant') {
    finalScale = flags.bossPhase === 2 ? 1.94 : 1.84;
    shadowHalfW = 56;
  } else if (kind === 'carnifex') {
    finalScale = 1.74;
    shadowHalfW = 52;
  } else if (kind === 'carnifex_guard') {
    finalScale = 1.62;
    shadowHalfW = 46;
  } else if (kind === 'tyranid_prime') {
    finalScale = 1.52;
    shadowHalfW = 40;
  } else if (kind === 'tyranid_warrior') {
    finalScale = 1.48;
    shadowHalfW = 30;
  } else if (kind === 'genestealer') {
    finalScale = 1.28;
    shadowHalfW = 25;
  } else if (kind === 'termagant') {
    finalScale = 1.25;
    shadowHalfW = 22;
  } else {
    // hormagaunt
    finalScale = 1.22;
    shadowHalfW = 19;
  }

  // Hovering levitation for Zoanthrope vs grounded stride bounce & aggressive charge lunge for walkers
  const bobY = flags.stunned
    ? isZoanthrope
      ? -8
      : 0
    : isZoanthrope
      ? -12 + Math.round(Math.sin(animTime * 4.5) * 4)
      : isCharging
        ? -3 + (Math.floor(animTime * 18) % 2) * 2
        : frame === 1 || frame === 3
          ? -2
          : 0;
  const lungeSign = facingLeft ? -1 : 1;
  const tilt = flags.stunned
    ? 0
    : isZoanthrope
      ? Math.sin(animTime * 3.1) * 0.05
      : isCharging
        ? lungeSign * 0.1
        : kind === 'hormagaunt' || kind === 'genestealer'
          ? (frame === 1 || frame === 3 ? lungeSign * 0.045 : 0)
          : 0;
  const strideSquashX = isCharging
    ? 1.07
    : !isZoanthrope && (frame === 1 || frame === 3)
      ? 1.03
      : 1.0;
  const strideSquashY = isCharging
    ? 0.94
    : !isZoanthrope && (frame === 1 || frame === 3)
      ? 0.97
      : 1.0;
  const footY = ry + (isBossOrMini ? 15 : 10);

  // === UNDERFOOT PIXEL AURAS (SYNAPSE / BOSS PHASE 2 / CHARGE WINDUP) ===
  if (flags.isSynapseChampion) {
    const pulse = (Math.floor(animTime * 8) % 2) * 2;
    drawPixelRing(ctx, rx, footY - 2, 26 + pulse, '#38bdf8', 3, 2, animTime * 10, 0.5);
    drawPixelRing(
      ctx,
      rx,
      footY - 2,
      40,
      isBehemoth ? '#60a5fa' : '#c084fc',
      2,
      3,
      -animTime * 6,
      0.5
    );
  }

  if (kind === 'hive_tyrant' && flags.bossPhase === 2) {
    const pulse = (Math.floor(animTime * 10) % 2) * 3;
    drawPixelRing(ctx, rx, footY, 66 + pulse, '#f43f5e', 4, 2, animTime * 12, 0.5);
    drawPixelRing(ctx, rx, footY, 48, '#fde047', 2, 3, -animTime * 9, 0.5);
  }

  if (isCharging && isBossOrMini) {
    const pulse = (Math.floor(animTime * 16) % 2) * 3;
    drawPixelRing(
      ctx,
      rx,
      footY - 1,
      Math.round(shadowHalfW * 1.15) + pulse,
      '#ef4444',
      3,
      1,
      0,
      0.52
    );
  }

  // Crisp grounded black ground shadow bar (never flashes white or floats!)
  drawPixelShadow(ctx, rx, footY - 2, shadowHalfW, isBossOrMini ? 5 : 4);

  // Adrenal Surge hard red pixel speed streaks trailing behind
  if (flags.adrenalSurge) {
    const trailDir = facingLeft ? 1 : -1;
    ctx.fillStyle = '#ef4444';
    const flick = (Math.floor(animTime * 20) % 2) * 4;
    ctx.fillRect(rx + trailDir * (16 + flick), footY - 28, trailDir * 14, 2);
    ctx.fillRect(rx + trailDir * (20 - flick), footY - 18, trailDir * 18, 2);
    ctx.fillRect(rx + trailDir * (14 + flick), footY - 9, trailDir * 12, 2);
  }

  // === MAIN PIXEL SPRITE (SOLID #FFFFFF SILHOUETTE WHEN hitFlash > 0!) ===
  const flipSign =
    sprite.nativeFacing === 'left'
      ? facingLeft
        ? 1
        : -1
      : facingLeft
        ? -1
        : 1;
  const isFlash = hitFlash > 0;
  blitSprite(
    ctx,
    sprite,
    rx,
    footY + bobY,
    flipSign * finalScale * strideSquashX,
    finalScale * strideSquashY,
    isFlash,
    tilt
  );

  // === CRISP PIXEL EVOLUTION OVERLAYS (SKIPPED DURING SOLID WHITE HIT FLASH) ===
  const spriteHeightPx = Math.round(sprite.anchorY * finalScale);
  const headTop = Math.round(footY + bobY - spriteHeightPx);
  const dir = facingLeft ? -1 : 1;

  if (!isFlash) {
    const dorsalY = Math.round(headTop + spriteHeightPx * 0.24);

    // 1. Chitinous Hardening: metallic steel glint across dorsal carapace
    if (flags.chitinHardening) {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(rx - 10, dorsalY, 20, 2);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(rx - 12, dorsalY + 2, 24, 2);
    }

    // 2. Blast-Absorbing Carapace: orange-gold dorsal spikes with black outline
    if (flags.blastCarapace) {
      for (let sp = -10; sp <= 10; sp += 10) {
        const sx = rx + sp;
        const sy = dorsalY - 2;
        ctx.fillStyle = OUTLINE;
        ctx.fillRect(sx - 3, sy - 4, 6, 8);
        ctx.fillStyle = '#f97316';
        ctx.fillRect(sx - 1, sy - 2, 2, 6);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(sx - 1, sy - 2, 2, 2);
      }
    }

    // 3. Adrenal Surge red pulse shimmer
    if (flags.adrenalSurge && Math.floor(animTime * 16) % 2 === 0) {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.32)';
      const box = Math.round(Math.min(44, spriteHeightPx * 0.65));
      ctx.fillRect(rx - box / 2, footY + bobY - box - 4, box, box);
    }

    // 4. Termagant Spore Burst neon-green pixel muzzle telegraph at Fleshborer tip
    if (flags.sporeTelegraph && kind === 'termagant') {
      const mx = rx + dir * 32;
      const my = footY + bobY - 12;
      const sz = Math.floor(animTime * 20) % 2 === 0 ? 8 : 6;
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(mx - sz / 2 - 2, my - sz / 2 - 2, sz + 4, sz + 4);
      ctx.fillStyle = '#84cc16';
      ctx.fillRect(mx - sz / 2, my - sz / 2, sz, sz);
      ctx.fillStyle = '#ecfccb';
      ctx.fillRect(mx - 2, my - 2, 4, 4);
    }

    // 5. Hive Tyrant Phase 2 crackling psychic sparks around wings
    if (kind === 'hive_tyrant' && flags.bossPhase === 2) {
      for (let s = 0; s < 3; s++) {
        const a = animTime * 5.2 + s * 2.1;
        const sx = Math.round(rx + Math.cos(a) * 58);
        const sy = Math.round(footY + bobY - 64 + Math.sin(a * 1.4) * 28);
        ctx.fillStyle = OUTLINE;
        ctx.fillRect(sx - 3, sy - 3, 6, 6);
        ctx.fillStyle = s % 2 === 0 ? '#f43f5e' : '#fef08a';
        ctx.fillRect(sx - 2, sy - 2, 4, 4);
      }
    }

    // 6. Synapse Champion floating psychic diamond crown
    if (flags.isSynapseChampion) {
      const cy = Math.round(headTop - 10 + (Math.floor(animTime * 6) % 2) * 2);
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(rx - 6, cy - 6, 12, 12);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(rx - 4, cy - 4, 8, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(rx - 2, cy - 2, 4, 4);
    }
  }

  // === STATUS OVERHEAD INDICATORS (STUNNED / SYNAPSE BUFFED / BLEED) ===
  if (flags.stunned) {
    for (let s = 0; s < 3; s++) {
      const a = animTime * 7 + (s * Math.PI * 2) / 3;
      const sx = Math.round(rx + Math.cos(a) * 16);
      const sy = Math.round(headTop - 6 + Math.sin(a) * 4);
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(sx - 3, sy - 3, 6, 6);
      ctx.fillStyle = s % 2 === 0 ? '#f0abfc' : '#fef08a';
      ctx.fillRect(sx - 2, sy - 2, 4, 4);
    }
  } else if (flags.synapseBuffed && !flags.isSynapseChampion) {
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(rx - 3, headTop - 7, 6, 6);
    ctx.fillStyle = isBehemoth ? '#38bdf8' : '#d8b4fe';
    ctx.fillRect(rx - 2, headTop - 6, 4, 4);
  }

  if (bleedStacks > 0) {
    for (let i = 0; i < Math.min(3, bleedStacks); i++) {
      const bx = rx - 6 + i * 6;
      const by = Math.round(headTop + ((animTime * 28 + i * 7) % 10));
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(bx - 2, by - 2, 4, 6);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(bx - 1, by - 1, 2, 4);
    }
  }

  // Crisp black-bordered pixel HP bar for damaged Elites & Synapse Champions
  if (
    !isBossOrMini &&
    (hpRatio < 1 || flags.isSynapseChampion) &&
    (kind === 'tyranid_warrior' || kind === 'genestealer' || flags.isSynapseChampion)
  ) {
    const bw = flags.isSynapseChampion ? 42 : 30;
    const bh = 4;
    const by = headTop - (flags.isSynapseChampion ? 22 : 9);
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(rx - bw / 2 - 2, by - 2, bw + 4, bh + 4);
    ctx.fillStyle = '#1f1918';
    ctx.fillRect(rx - bw / 2, by, bw, bh);
    ctx.fillStyle = flags.isSynapseChampion ? '#38bdf8' : '#dc2626';
    ctx.fillRect(rx - bw / 2, by, Math.round(bw * Math.max(0, hpRatio)), bh);
  }
}

// ============================================================================
// 4. PIXEL PICKUPS (GLOWING BLUE XP SKULL, RELIC SKULL, BLOOD DROP)
// ============================================================================

function getPickupSprite(kind: 'xp_small' | 'xp_relic' | 'med_blood'): BakedSprite {
  return spriteLoader.getOrBake(`pickup_v2_${kind}`, () => {
    if (kind === 'med_blood') {
      const pc = new PixelCanvas(14, 16);
      pc.stampMatrix(
        [
          '.....xx.....',
          '....xxxx....',
          '...xxhhxx...',
          '..xxhxxxxx..',
          '..xhxxxxxx..',
          '.xxhxxxxxxx.',
          '.xxxxxxxxxx.',
          '.xxxxddxxxx.',
          '..xxddddxx..',
          '...xxxxxx...',
        ],
        {
          x: '#dc2626',
          h: '#fca5a5',
          d: '#991b1b',
        },
        1,
        3
      );
      pc.px(5, 6, '#ffffff');
      pc.applyOutline(OUTLINE);
      return { pixelCanvas: pc, anchorX: 7, anchorY: 8 };
    }

    const isRelic = kind === 'xp_relic';
    const pc = new PixelCanvas(16, 17);
    pc.stampMatrix(
      [
        '....bbbbbb....',
        '..bbhhhhbbbb..',
        '.bhhbbbbbbbss.',
        '.bhbbbbbbbbbss',
        '.bbddbbbbddbss',
        '.bbddbbbbddbss',
        '..bbbbddbbbb..',
        '...bbddddbb...',
        '...b.b..b.b...',
        '...b.b..b.b...',
      ],
      isRelic
        ? {
            b: '#22c55e',
            h: '#fef08a',
            s: '#15803d',
            d: '#052e16',
          }
        : {
            b: '#2563eb',
            h: '#93c5fd',
            s: '#1d4ed8',
            d: '#050814',
          },
      1,
      3
    );
    pc.px(4, 5, '#ffffff');
    pc.px(5, 5, '#dbeafe');
    pc.applyOutline(OUTLINE);
    return { pixelCanvas: pc, anchorX: 8, anchorY: 9 };
  });
}

export function drawPickup(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  kind: 'xp_small' | 'xp_relic' | 'med_blood',
  time: number
): void {
  const rx = Math.round(x);
  const bob = Math.round(Math.sin(time * 5 + x * 0.05) * 2);
  const ry = Math.round(y + bob);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
  ctx.fillRect(rx - 6, Math.round(y) + 9, 12, 3);

  const sprite = getPickupSprite(kind);
  const scale = kind === 'xp_relic' ? 2.0 : 1.75;
  blitSprite(ctx, sprite, rx, ry, scale, scale, false);

  if (kind === 'xp_relic') {
    const f = Math.floor(time * 8) % 2;
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(rx + (f === 0 ? 12 : -14), ry - 10, 3, 3);
    ctx.fillRect(rx + (f === 0 ? -13 : 11), ry + 6, 3, 3);
  }
}

// ============================================================================
// 5. MIGRATED PIXEL PROPS & SYNAPSE TETHER BEAMS
// ============================================================================

function getTarantulaBaseSprite(): BakedSprite {
  return spriteLoader.getOrBake('prop_tarantula_base', () => {
    const pc = new PixelCanvas(22, 22);
    pc.poly(
      [
        [6, 3],
        [15, 3],
        [19, 7],
        [19, 15],
        [15, 19],
        [6, 19],
        [2, 15],
        [2, 7],
      ],
      '#334155'
    );
    pc.rect(5, 5, 12, 12, '#1e293b');
    pc.rect(5, 5, 3, 3, '#d4a652');
    pc.rect(14, 5, 3, 3, '#d4a652');
    pc.rect(5, 14, 3, 3, '#d4a652');
    pc.rect(14, 14, 3, 3, '#d4a652');
    pc.applyOutline(OUTLINE);
    return { pixelCanvas: pc, anchorX: 11, anchorY: 11 };
  });
}

function getTarantulaGunSprite(): BakedSprite {
  return spriteLoader.getOrBake('prop_tarantula_gun', () => {
    const pc = new PixelCanvas(22, 14);
    pc.rect(10, 3, 10, 3, '#64748b');
    pc.rect(11, 3, 8, 1, '#cbd5e1');
    pc.rect(10, 8, 10, 3, '#64748b');
    pc.rect(11, 8, 8, 1, '#cbd5e1');
    pc.rect(3, 2, 9, 10, '#991b1b');
    pc.rect(4, 3, 7, 2, '#ef4444');
    pc.rect(6, 6, 3, 2, '#e5b84b');
    pc.applyOutline(OUTLINE);
    return { pixelCanvas: pc, anchorX: 8, anchorY: 7 };
  });
}

export function drawTarantulaTurret(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  _animTime: number
): void {
  const rx = Math.round(x);
  const ry = Math.round(y);
  drawPixelShadow(ctx, rx, ry + 12, 14, 4);
  blitSprite(ctx, getTarantulaBaseSprite(), rx, ry, PIXEL_SCALE, PIXEL_SCALE);

  const gun = getTarantulaGunSprite();
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(rx, ry);
  ctx.rotate(angle);
  ctx.drawImage(
    gun.canvas,
    -gun.anchorX * PIXEL_SCALE,
    -gun.anchorY * PIXEL_SCALE,
    gun.width * PIXEL_SCALE,
    gun.height * PIXEL_SCALE
  );
  ctx.restore();
}

function getServoSkullSprite(frame: 0 | 1): BakedSprite {
  return spriteLoader.getOrBake(`prop_servo_skull_f${frame}`, () => {
    const pc = new PixelCanvas(16, 18);
    pc.line(4, 2, 11, 2, '#e5b84b', 1);
    pc.line(6, 12, 4 + frame, 16, '#64748b', 1);
    pc.line(9, 12, 11 - frame, 16, '#94a3b8', 1);
    pc.ellipse(8, 7, 4, 4, '#e7dcc5');
    pc.rect(6, 4, 3, 2, '#ffffff');
    pc.rect(6, 10, 4, 2, '#cbbca0');
    pc.rect(9, 6, 3, 2, '#ef4444');
    pc.px(10, 6, '#fecaca');
    pc.px(6, 7, OUTLINE);
    pc.applyOutline(OUTLINE);
    return { pixelCanvas: pc, anchorX: 8, anchorY: 9 };
  });
}

export function drawServoSkull(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  animTime: number
): void {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const frame: 0 | 1 = Math.floor(animTime * 8) % 2 === 0 ? 0 : 1;
  blitSprite(ctx, getServoSkullSprite(frame), rx, ry, PIXEL_SCALE, PIXEL_SCALE);
}

function getOrbitingBladeSprite(fiery: boolean): BakedSprite {
  return spriteLoader.getOrBake(`prop_orbit_blade_${fiery ? 'fire' : 'blood'}`, () => {
    const pc = new PixelCanvas(24, 10);
    pc.rect(2, 3, 3, 4, '#e5b84b');
    pc.rect(5, 2, 16, 4, fiery ? '#f97316' : '#dc2626');
    pc.rect(6, 2, 14, 2, fiery ? '#fef08a' : '#fca5a5');
    for (let tx = 6; tx <= 19; tx += 3) {
      pc.rect(tx, 6, 2, 2, '#ffffff');
    }
    pc.applyOutline(OUTLINE);
    return { pixelCanvas: pc, anchorX: 12, anchorY: 5 };
  });
}

export function drawOrbitingBlade(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  fiery: boolean
): void {
  const sprite = getOrbitingBladeSprite(fiery);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(angle);
  ctx.drawImage(
    sprite.canvas,
    -sprite.anchorX * PIXEL_SCALE,
    -sprite.anchorY * PIXEL_SCALE,
    sprite.width * PIXEL_SCALE,
    sprite.height * PIXEL_SCALE
  );
  ctx.restore();
}

function getFragGrenadeSprite(blink: 0 | 1): BakedSprite {
  return spriteLoader.getOrBake(`prop_frag_grenade_b${blink}`, () => {
    const pc = new PixelCanvas(12, 14);
    pc.rect(4, 2, 4, 2, '#94a3b8');
    pc.rect(3, 4, 6, 7, '#4d7c0f');
    pc.rect(4, 5, 2, 4, '#84cc16');
    pc.rect(3, 7, 6, 1, '#1a2e05');
    pc.rect(5, 1, 2, 2, blink === 0 ? '#f97316' : '#fef08a');
    pc.applyOutline(OUTLINE);
    return { pixelCanvas: pc, anchorX: 6, anchorY: 7 };
  });
}

export function drawFragGrenade(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  arcHeight: number,
  animTime: number
): void {
  const rx = Math.round(x);
  const ry = Math.round(y);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(rx - 6, ry + 2, 12, 4);

  const blink: 0 | 1 = Math.floor(animTime * 14) % 2 === 0 ? 0 : 1;
  blitSprite(
    ctx,
    getFragGrenadeSprite(blink),
    rx,
    Math.round(ry - arcHeight),
    PIXEL_SCALE,
    PIXEL_SCALE
  );
}

function getMyceticSporePodSprite(): BakedSprite {
  return spriteLoader.getOrBake('prop_mycetic_spore_pod', () => {
    const pc = new PixelCanvas(28, 36);
    pc.ellipse(14, 19, 11, 14, '#102047');
    pc.ellipse(14, 20, 7, 11, '#8f2431');
    pc.ellipse(14, 19, 4, 9, '#193166');
    pc.rect(5, 23, 4, 8, '#2d57a8');
    pc.rect(19, 23, 4, 8, '#2d57a8');
    pc.rect(12, 13, 4, 2, '#facc15');
    pc.rect(12, 19, 4, 2, '#facc15');
    pc.applyOutline(OUTLINE);
    return { pixelCanvas: pc, anchorX: 14, anchorY: 19 };
  });
}

export function drawMyceticSporePod(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  altitude: number,
  animTime: number
): void {
  const rx = Math.round(x);
  const podY = Math.round(y - altitude);
  const flick = (Math.floor(animTime * 24) % 2) * 4;

  ctx.fillStyle = '#dc2626';
  ctx.fillRect(rx - 10, podY - 82 - flick, 20, 56);
  ctx.fillStyle = '#f97316';
  ctx.fillRect(rx - 8, podY - 64 - flick, 16, 44);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(rx - 5, podY - 46, 10, 28);
  ctx.fillStyle = '#fffbeb';
  ctx.fillRect(rx - 3, podY - 32, 6, 16);

  blitSprite(ctx, getMyceticSporePodSprite(), rx, podY, PIXEL_SCALE, PIXEL_SCALE);
}

export function drawSynapseTether(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  isBehemoth: boolean,
  animTime: number
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) return;

  const steps = Math.max(8, Math.floor(dist / 6));
  const nx = -dy / dist;
  const ny = dx / dist;
  const outerColor = isBehemoth ? '#0284c7' : '#38bdf8';
  const coreColor = isBehemoth ? '#bae6fd' : '#e0f2fe';
  const phase = Math.floor(animTime * 14);

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const jitter = i === 0 || i === steps ? 0 : Math.round(Math.sin(i * 1.9 + phase) * 5);
    const px = Math.round((x1 + dx * t + nx * jitter) / 2) * 2;
    const py = Math.round((y1 + dy * t + ny * jitter) / 2) * 2;
    ctx.fillStyle = outerColor;
    ctx.fillRect(px - 2, py - 2, 4, 4);
    if (i % 2 === 0) {
      ctx.fillStyle = coreColor;
      ctx.fillRect(px - 1, py - 1, 2, 2);
    }
  }
}
