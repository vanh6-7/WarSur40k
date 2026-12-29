import { MapConfig } from '../../types/game';
import { BakedSprite, PixelCanvas, spriteLoader } from '../SpriteLoader';

const OUTLINE = '#090707';
const TERRAIN_SCALE = 2;

function hash2d(ix: number, iy: number): number {
  let n = ix * 374761393 + iy * 668265263;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

/** Smooth 2D value noise for seamless organic wind-swept sand dunes & snowdrifts */
function periodicNoise(x: number, y: number, period: number, seed: number): number {
  const gx = Math.floor(x);
  const gy = Math.floor(y);
  const fx = x - gx;
  const fy = y - gy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);

  const x0 = ((gx % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y0 = ((gy % period) + period) % period;
  const y1 = (y0 + 1) % period;

  const n00 = hash2d(x0 + seed * 37, y0 + seed * 71);
  const n10 = hash2d(x1 + seed * 37, y0 + seed * 71);
  const n01 = hash2d(x0 + seed * 37, y1 + seed * 71);
  const n11 = hash2d(x1 + seed * 37, y1 + seed * 71);

  const nx0 = n00 + (n10 - n00) * u;
  const nx1 = n01 + (n11 - n01) * u;
  return nx0 + (nx1 - nx0) * v;
}

let cachedTileCanvas: HTMLCanvasElement | null = null;
let cachedTileMapId: string | null = null;

/**
 * Generates a seamless 192x192 native pixel ground tile (384x384 world px) with smooth
 * multi-band Bayer-dithered sand dunes (Baal) or polar snowdrifts (Macragge) — matching the
 * warm, uncluttered terracotta sand of the reference screenshot so sprites pop cleanly!
 */
export function getPixelGroundTile(map: MapConfig): HTMLCanvasElement {
  if (cachedTileCanvas && cachedTileMapId === map.id) {
    return cachedTileCanvas;
  }

  const size = 192;
  const pc = new PixelCanvas(size, size);

  if (map.terrainStyle === 'macragge_polar') {
    // Wind-scoured cold permafrost & layered grey-blue snowdrifts
    const pal = ['#68798c', '#76889c', '#8496aa', '#93a6ba', '#a8bad0'];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        // Anisotropic wind-swept coordinates
        const n1 = periodicNoise((x / size) * 6, (y / size) * 10, 6, 3);
        const n2 = periodicNoise((x / size) * 12, (y / size) * 12, 12, 11);
        const val = n1 * 0.68 + n2 * 0.32;
        const bayer = (((x & 1) << 1) | (y & 1)) * 0.045;
        const t = Math.max(0, Math.min(0.999, val + bayer - 0.07));
        const idx = Math.min(pal.length - 1, Math.floor(t * pal.length));
        pc.px(x, y, pal[idx]);
      }
    }

    // Subtle crisp snow-crust pebbles & frosted slate flecks
    for (let i = 0; i < 28; i++) {
      const rx = Math.floor(hash2d(i, 41) * (size - 8)) + 4;
      const ry = Math.floor(hash2d(i, 83) * (size - 8)) + 4;
      pc.rect(rx, ry, 2, 1, '#4b5b6e');
      pc.px(rx, ry - 1, '#c8d9eb');
      if (i % 4 === 0) {
        pc.rect(rx + 2, ry, 1, 1, '#58697d');
      }
    }
  } else {
    // Devastation of Baal: Rich warm terracotta-ochre sand matching reference art!
    const pal = ['#74422a', '#814a30', '#8d5336', '#985c3d', '#a26444'];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const n1 = periodicNoise((x / size) * 6, (y / size) * 6, 6, 1);
        const n2 = periodicNoise((x / size) * 12, (y / size) * 12, 12, 7);
        const fine = hash2d(x, y);
        const val = n1 * 0.65 + n2 * 0.29 + fine * 0.06;
        // Soft Bayer transition between adjacent sand shades
        const bayer = (((x & 1) << 1) | (y & 1)) * 0.04;
        const t = Math.max(0, Math.min(0.999, val + bayer - 0.06));
        const idx = Math.min(pal.length - 1, Math.floor(t * pal.length));
        pc.px(x, y, pal[idx]);
      }
    }

    // Subtle warm terracotta pebbles & micro-dimples (low contrast so they never distract from combat)
    for (let i = 0; i < 32; i++) {
      const rx = Math.floor(hash2d(i, 29) * (size - 8)) + 4;
      const ry = Math.floor(hash2d(i, 67) * (size - 8)) + 4;
      pc.rect(rx, ry, 2, 1, '#5c311d');
      pc.px(rx, ry - 1, '#ad704e');
    }
  }

  const nativeCanvas = pc.toCanvas();
  const scaled = document.createElement('canvas');
  scaled.width = size * TERRAIN_SCALE;
  scaled.height = size * TERRAIN_SCALE;
  const sctx = scaled.getContext('2d');
  if (sctx) {
    sctx.imageSmoothingEnabled = false;
    sctx.drawImage(nativeCanvas, 0, 0, scaled.width, scaled.height);
  }

  cachedTileCanvas = scaled;
  cachedTileMapId = map.id;
  return scaled;
}

// ============================================================================
// BAAL DESERT HIGH-CRAFT PIXEL LANDMARKS
// ============================================================================

export function getBaalMudCracksSprite(variant: number): BakedSprite {
  const v = variant & 1;
  return spriteLoader.getOrBake(`terrain_v2_baal_cracks_${v}`, () => {
    const pc = new PixelCanvas(64, 52);
    const deep = '#422012';
    const mid = '#5a2f1c';
    const rim = '#a86a47';

    // Subtle parched clay depression
    pc.ditherEllipse(32, 26, 26, 18, '#7a452b', 0.5);

    if (v === 0) {
      // Natural branching dry mud polygon network matching bottom-left of reference image!
      pc.quadCurve(8, 22, 20, 20, 31, 27, deep, 1, 1);
      pc.quadCurve(31, 27, 45, 22, 56, 26, deep, 1, 1);
      pc.quadCurve(31, 27, 30, 37, 38, 46, deep, 1, 1);
      pc.quadCurve(20, 22, 16, 33, 10, 41, mid, 1, 1);
      pc.quadCurve(31, 27, 36, 15, 42, 8, mid, 1, 1);
      pc.quadCurve(16, 33, 25, 36, 32, 34, mid, 1, 1);
      pc.quadCurve(45, 24, 49, 34, 54, 40, mid, 1, 1);
      // Warm sun-lit clay lip beside primary crack
      pc.quadCurve(9, 23, 20, 21, 30, 28, rim, 1, 1);
      pc.quadCurve(32, 28, 45, 23, 55, 27, rim, 1, 1);
    } else {
      pc.quadCurve(10, 34, 24, 24, 34, 24, deep, 1, 1);
      pc.quadCurve(34, 24, 48, 28, 56, 18, deep, 1, 1);
      pc.quadCurve(24, 24, 20, 13, 14, 8, mid, 1, 1);
      pc.quadCurve(34, 24, 36, 36, 28, 45, mid, 1, 1);
      pc.quadCurve(42, 26, 46, 37, 52, 43, mid, 1, 1);
      pc.quadCurve(11, 35, 24, 25, 34, 25, rim, 1, 1);
    }
    return { pixelCanvas: pc, anchorX: 32, anchorY: 26 };
  });
}

export function getBaalCraterSprite(variant: number): BakedSprite {
  const v = variant & 1;
  return spriteLoader.getOrBake(`terrain_v2_baal_crater_${v}`, () => {
    const pc = new PixelCanvas(60, 44);
    const rx = v === 0 ? 24 : 20;
    const ry = v === 0 ? 15 : 13;

    // Soft dithered dusty outer skirt matching reference image's subtle craters
    pc.ditherEllipse(30, 23, rx + 4, ry + 3, '#723f27', 0.5);
    pc.ellipse(30, 22, rx, ry, '#693923');
    pc.ditherEllipse(29, 21, rx - 3, ry - 2, '#542c19', 0.75);
    pc.ellipse(28, 20, Math.round(rx * 0.65), Math.round(ry * 0.62), '#462313');
    pc.ditherEllipse(27, 19, Math.round(rx * 0.38), Math.round(ry * 0.36), '#34190d', 0.75);

    // Sunlit south-eastern inner rim highlight
    pc.quadCurve(
      30 - rx + 6,
      22 + ry - 1,
      30 + 4,
      22 + ry + 2,
      30 + rx - 2,
      22 + 2,
      '#a86a47',
      1,
      1
    );
    // Dark northern inner wall shadow lip
    pc.quadCurve(
      30 - rx + 4,
      22 - 2,
      30 - 2,
      22 - ry + 1,
      30 + rx - 6,
      22 - ry + 4,
      '#391c0e',
      1,
      1
    );

    // Tiny scattered blast pebbles
    pc.rect(8, 14, 2, 2, '#4a2414');
    pc.px(8, 13, '#ad704e');
    pc.rect(49, 17, 2, 1, '#4a2414');
    pc.rect(14, 35, 3, 2, '#4a2414');
    pc.px(14, 34, '#ad704e');

    return { pixelCanvas: pc, anchorX: 30, anchorY: 22 };
  });
}

/**
 * Iconic gnarled leafless dead desert tree with knotted roots & cracked clay floor
 * modeled directly after the bottom-left dead tree in the reference screenshot!
 */
export function getBaalDeadTreeSprite(): BakedSprite {
  return spriteLoader.getOrBake('terrain_v2_baal_dead_tree', () => {
    const pc = new PixelCanvas(76, 92);
    const barkDeep = '#231712';
    const barkDark = '#3a2921';
    const barkMid = '#584136';
    const barkHi = '#7a5f50';

    // Cracked parched ground bed & soft cast ground shadow around roots
    pc.ditherEllipse(36, 78, 22, 9, '#683923', 0.5);
    pc.ditherEllipse(42, 80, 18, 6, '#482414', 0.5);
    pc.quadCurve(12, 79, 22, 76, 30, 81, '#452213', 1, 1);
    pc.quadCurve(46, 80, 56, 78, 66, 82, '#452213', 1, 1);
    pc.quadCurve(24, 83, 35, 86, 48, 84, '#452213', 1, 1);

    // Sweeping gnarled buttress roots
    pc.quadCurve(35, 72, 26, 77, 19, 82, barkDeep, 5, 1);
    pc.quadCurve(38, 72, 34, 79, 31, 86, barkDeep, 5, 1);
    pc.quadCurve(40, 72, 46, 78, 54, 83, barkDeep, 5, 1);
    pc.quadCurve(42, 71, 50, 75, 59, 77, barkDeep, 3, 1);

    // Main twisted tapering trunk
    pc.quadCurve(38, 75, 34, 58, 37, 40, barkDeep, 10, 6);
    pc.quadCurve(37, 74, 34, 57, 37, 41, barkDark, 7, 4);
    pc.quadCurve(36, 72, 33, 56, 36, 42, barkMid, 3, 2);
    pc.quadCurve(35, 69, 33, 55, 35, 44, barkHi, 1, 1);

    // Highlight striations along roots
    pc.quadCurve(34, 73, 26, 77, 21, 80, barkMid, 2, 1);
    pc.quadCurve(40, 73, 46, 77, 52, 81, barkMid, 2, 1);

    // === LEFT CROOKED DEAD LIMBS ===
    pc.quadCurve(35, 48, 22, 42, 12, 32, barkDeep, 4, 1);
    pc.quadCurve(34, 47, 22, 42, 14, 34, barkMid, 2, 1);
    pc.quadCurve(21, 41, 17, 31, 14, 21, barkDeep, 2, 1);
    pc.quadCurve(25, 43, 13, 44, 6, 39, barkDeep, 2, 1);
    pc.quadCurve(15, 35, 8, 27, 5, 19, barkDeep, 1, 1);

    // === CENTRAL CROWN FORK ===
    pc.quadCurve(37, 42, 39, 28, 35, 13, barkDeep, 4, 1);
    pc.quadCurve(37, 41, 38, 28, 35, 16, barkMid, 2, 1);
    pc.quadCurve(38, 29, 30, 20, 24, 10, barkDeep, 2, 1);
    pc.quadCurve(38, 26, 47, 17, 54, 9, barkDeep, 2, 1);
    pc.quadCurve(45, 19, 44, 11, 42, 5, barkDeep, 1, 1);
    pc.quadCurve(36, 19, 39, 11, 37, 4, barkDeep, 1, 1);

    // === RIGHT REACHING JAGGED BRANCH ===
    pc.quadCurve(39, 46, 51, 39, 63, 27, barkDeep, 4, 1);
    pc.quadCurve(39, 45, 51, 38, 60, 29, barkMid, 2, 1);
    pc.quadCurve(49, 40, 58, 41, 68, 36, barkDeep, 2, 1);
    pc.quadCurve(55, 35, 61, 25, 67, 18, barkDeep, 2, 1);
    pc.quadCurve(44, 52, 55, 51, 64, 48, barkDeep, 2, 1);

    // Subtle dark bark knot shadow on trunk
    pc.ellipse(36, 57, 2, 3, OUTLINE);
    pc.px(35, 56, barkHi);

    pc.applyOutline(OUTLINE);
    return { pixelCanvas: pc, anchorX: 38, anchorY: 78 };
  });
}

export function getBaalRuinsSprite(): BakedSprite {
  return spriteLoader.getOrBake('terrain_v2_baal_ruins', () => {
    const pc = new PixelCanvas(64, 48);
    // Cast dark drop shadow on sand
    pc.ditherEllipse(35, 30, 26, 15, '#4c2616', 0.75);

    // Shattered Imperial Gothic flagstone slab
    pc.poly(
      [
        [8, 11],
        [52, 9],
        [56, 22],
        [53, 37],
        [10, 38],
        [6, 24],
      ],
      '#5c5149'
    );
    // Sunlit bevel & recessed dark base
    pc.line(9, 11, 51, 10, '#87786d', 2);
    pc.line(10, 36, 52, 36, '#332b26', 2);
    // Carved stone grid seams & diagonal battle fracture
    pc.line(30, 10, 30, 37, '#29221e', 1);
    pc.line(8, 24, 54, 24, '#29221e', 1);
    pc.quadCurve(18, 10, 28, 22, 42, 37, '#1b1613', 1, 1);
    // Drifting sand overlapping corner of slab
    pc.ditherEllipse(49, 34, 9, 5, '#8b5235', 0.75);
    pc.ditherEllipse(10, 12, 7, 4, '#8b5235', 0.5);

    // Crumbled fluted Gothic pillar drum with golden Aquila inlay ring
    pc.ellipse(20, 22, 9, 8, '#38302b');
    pc.ellipse(19, 20, 9, 8, '#6e6157');
    pc.strokeEllipse(19, 20, 7, 6, '#c49a45');
    pc.ellipse(18, 19, 5, 4, '#8b7c70');
    pc.rect(16, 17, 3, 2, '#a8988a');

    // Fallen masonry chunks nearby
    pc.rect(40, 15, 6, 5, '#6e6157');
    pc.rect(40, 15, 6, 1, '#948477');
    pc.rect(46, 27, 4, 4, '#544941');

    pc.applyOutline(OUTLINE);
    return { pixelCanvas: pc, anchorX: 32, anchorY: 24 };
  });
}

export function getBaalWreckSprite(): BakedSprite {
  return spriteLoader.getOrBake('terrain_v2_baal_wreck', () => {
    const pc = new PixelCanvas(74, 48);
    // Scorched crash skid trench in the red sand
    pc.ditherEllipse(32, 28, 32, 13, '#3c1d11', 0.75);
    pc.ditherEllipse(24, 27, 22, 9, '#241009', 0.75);

    // Crashed Blood Angels Thunderhawk Armored Wing
    pc.poly(
      [
        [10, 20],
        [58, 9],
        [66, 22],
        [48, 35],
        [14, 34],
      ],
      '#3b3532'
    );
    // Panel plating shading & leading steel edge
    pc.poly(
      [
        [12, 20],
        [57, 10],
        [59, 15],
        [14, 24],
      ],
      '#584f4a'
    );
    pc.line(12, 20, 57, 10, '#8a7e76', 1);

    // Iconic Blood Angels crimson chevron heraldry stripe
    pc.poly(
      [
        [28, 16],
        [41, 13],
        [45, 32],
        [31, 33],
      ],
      '#8f1d1d'
    );
    pc.line(29, 17, 40, 14, '#c92a2a', 2);

    // Shattered dark turbine vent + gold Imperial wing insignia
    pc.rect(18, 24, 9, 6, '#1c1817');
    pc.line(20, 24, 20, 29, '#57534e', 1);
    pc.line(23, 24, 23, 29, '#57534e', 1);
    pc.rect(34, 21, 7, 4, '#d4a652');
    pc.rect(36, 20, 3, 2, '#fef08a');

    // Rivets & blast scorch hole
    pc.ellipse(52, 24, 4, 3, '#171211');
    pc.px(48, 15, '#9ca3af');
    pc.px(54, 14, '#9ca3af');

    pc.applyOutline(OUTLINE);
    return { pixelCanvas: pc, anchorX: 37, anchorY: 24 };
  });
}

// ============================================================================
// MACRAGGE POLAR FORTRESS HIGH-CRAFT PIXEL LANDMARKS
// ============================================================================

export function getMacraggeIceCrackSprite(variant: number): BakedSprite {
  const v = variant & 1;
  return spriteLoader.getOrBake(`terrain_v2_macragge_crack_${v}`, () => {
    const pc = new PixelCanvas(64, 52);
    const abyss = '#0c1b2e';
    const deepBlue = '#19375c';
    const frostRim = '#bae6fd';
    const snowRim = '#e2e8f0';

    if (v === 0) {
      pc.quadCurve(6, 18, 22, 24, 34, 20, deepBlue, 4, 3);
      pc.quadCurve(34, 20, 46, 26, 58, 18, deepBlue, 3, 2);
      pc.quadCurve(28, 22, 33, 34, 42, 46, deepBlue, 3, 1);
      pc.quadCurve(7, 18, 22, 24, 34, 20, abyss, 2, 1);
      pc.quadCurve(34, 20, 46, 26, 57, 18, abyss, 1, 1);
      pc.quadCurve(28, 22, 33, 34, 41, 45, abyss, 1, 1);
      // Glowing cyan glacial lip
      pc.quadCurve(7, 15, 22, 21, 34, 17, frostRim, 1, 1);
      pc.quadCurve(35, 18, 46, 23, 57, 16, snowRim, 1, 1);
    } else {
      pc.quadCurve(10, 38, 26, 24, 38, 26, deepBlue, 4, 2);
      pc.quadCurve(38, 26, 50, 22, 56, 12, deepBlue, 3, 1);
      pc.quadCurve(26, 24, 20, 12, 14, 6, deepBlue, 2, 1);
      pc.quadCurve(11, 38, 26, 24, 38, 26, abyss, 2, 1);
      pc.quadCurve(38, 26, 50, 22, 55, 13, abyss, 1, 1);
      pc.quadCurve(10, 35, 25, 21, 38, 23, frostRim, 1, 1);
    }
    return { pixelCanvas: pc, anchorX: 32, anchorY: 26 };
  });
}

export function getMacraggeIceCraterSprite(): BakedSprite {
  return spriteLoader.getOrBake('terrain_v2_macragge_ice_crater', () => {
    const pc = new PixelCanvas(60, 44);
    pc.ditherEllipse(30, 22, 26, 17, '#586d82', 0.5);
    pc.ellipse(30, 22, 22, 14, '#243c59');
    pc.ellipse(29, 21, 17, 11, '#142842');
    pc.ellipse(28, 20, 10, 6, '#091526');
    // Sharp glacial radial shatter lines
    pc.line(29, 20, 46, 14, '#7dd3fc', 1);
    pc.line(29, 20, 12, 15, '#7dd3fc', 1);
    pc.line(29, 20, 36, 33, '#7dd3fc', 1);
    pc.line(29, 20, 16, 30, '#bae6fd', 1);
    pc.line(29, 20, 44, 28, '#38bdf8', 1);
    // Frosted snow lip
    pc.quadCurve(12, 33, 30, 37, 49, 27, '#e2e8f0', 2, 1);
    return { pixelCanvas: pc, anchorX: 30, anchorY: 22 };
  });
}

export function getMacraggeMarbleRuinsSprite(): BakedSprite {
  return spriteLoader.getOrBake('terrain_v2_macragge_ruins', () => {
    const pc = new PixelCanvas(66, 48);
    pc.ditherEllipse(35, 30, 27, 15, '#334155', 0.75);

    // Cold grey-blue Ultramar Fortress marble slab
    pc.poly(
      [
        [8, 10],
        [54, 9],
        [57, 36],
        [10, 38],
      ],
      '#64748b'
    );
    pc.line(9, 10, 53, 10, '#cbd5e1', 2);
    pc.line(10, 36, 56, 36, '#334155', 2);
    pc.line(32, 10, 32, 37, '#1e293b', 1);
    pc.line(9, 24, 56, 24, '#1e293b', 1);
    pc.quadCurve(16, 11, 30, 22, 46, 36, '#0f172a', 1, 1);

    // Ultramar cobalt & gold inlay strip
    pc.rect(35, 13, 16, 8, '#1e3a8a');
    pc.rect(37, 15, 12, 4, '#d4a652');
    pc.rect(39, 16, 8, 2, '#1e3a8a');

    // Wind-blown snow drift bank over northern edge
    pc.poly(
      [
        [8, 10],
        [44, 9],
        [34, 17],
        [10, 18],
      ],
      '#e2e8f0'
    );
    pc.ditherEllipse(22, 17, 12, 4, '#cbd5e1', 0.5);

    // Snow-capped fluted column stump
    pc.ellipse(19, 23, 9, 8, '#334155');
    pc.ellipse(18, 21, 9, 8, '#94a3b8');
    pc.strokeEllipse(18, 21, 6, 5, '#3b82f6');
    pc.ellipse(17, 19, 5, 4, '#f1f5f9');

    pc.applyOutline(OUTLINE);
    return { pixelCanvas: pc, anchorX: 33, anchorY: 24 };
  });
}

export function getMacraggeTurretWreckSprite(): BakedSprite {
  return spriteLoader.getOrBake('terrain_v2_macragge_wreck', () => {
    const pc = new PixelCanvas(70, 48);
    pc.ditherEllipse(32, 28, 28, 13, '#243447', 0.75);

    // Shattered Ultramarines Polar Defence Bastion Turret
    pc.poly(
      [
        [14, 14],
        [38, 11],
        [47, 21],
        [39, 34],
        [16, 35],
        [9, 24],
      ],
      '#1e3a8a'
    );
    pc.poly(
      [
        [15, 15],
        [37, 12],
        [39, 18],
        [14, 21],
      ],
      '#3b82f6'
    );
    // Gold Ultramar crest plate
    pc.rect(22, 21, 11, 5, '#d4a652');
    pc.rect(24, 22, 7, 2, '#fef08a');

    // Broken twin heavy autocannon barrels
    pc.rect(44, 15, 20, 5, '#475569');
    pc.rect(45, 16, 18, 2, '#94a3b8');
    pc.rect(42, 24, 15, 5, '#334155');
    pc.rect(43, 25, 13, 2, '#64748b');

    // Drifted snow cap across shattered glacis
    pc.ellipse(22, 18, 10, 5, '#e2e8f0');
    pc.ditherEllipse(18, 32, 8, 4, '#cbd5e1', 0.75);

    pc.applyOutline(OUTLINE);
    return { pixelCanvas: pc, anchorX: 35, anchorY: 24 };
  });
}

export function getMacraggeDeadPineSprite(): BakedSprite {
  return spriteLoader.getOrBake('terrain_v2_macragge_dead_pine', () => {
    const pc = new PixelCanvas(56, 72);
    const woodDark = '#1e2530';
    const woodMid = '#384454';
    const snow = '#e2e8f0';

    pc.ditherEllipse(28, 62, 15, 6, '#3a4c61', 0.5);
    // Splintered frozen timber trunk
    pc.quadCurve(28, 62, 27, 42, 29, 16, woodDark, 7, 2);
    pc.quadCurve(27, 60, 26, 42, 28, 18, woodMid, 3, 1);

    // Jagged frosted boughs
    pc.line(27, 46, 11, 51, woodDark, 3);
    pc.line(29, 44, 44, 49, woodDark, 3);
    pc.line(27, 34, 14, 38, woodDark, 2);
    pc.line(29, 32, 42, 36, woodDark, 2);
    pc.line(28, 23, 18, 26, woodDark, 2);
    pc.line(29, 22, 39, 25, woodDark, 2);

    // Crisp snow caps resting along upper branch edges
    pc.line(13, 49, 25, 45, snow, 1);
    pc.line(31, 43, 42, 47, snow, 1);
    pc.line(16, 36, 25, 33, snow, 1);
    pc.line(31, 31, 40, 34, snow, 1);
    pc.line(20, 24, 26, 22, snow, 1);

    pc.applyOutline(OUTLINE);
    return { pixelCanvas: pc, anchorX: 28, anchorY: 61 };
  });
}
