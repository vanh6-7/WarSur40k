import { EnemyKind, HivePalette } from '../../types/game';
import { BakedSprite, PixelCanvas, spriteLoader } from '../SpriteLoader';

/**
 * Original Hand-Pixeled Warhammer 40k Tyranid & Boss Sprite Baker
 *
 * Inspired by 16-bit/32-bit grimdark pixel art: pitch-black `#000000` outer + internal
 * chitin/anatomical contour seams, 5-tone Hive Fleet Leviathan & Behemoth color ramps,
 * Bayer pixel dithering, and fluid 4-frame animations across all 9 distinct bio-forms:
 *   1. Termagant (spiked carapace bio-gunner with Fleshborer & 4-frame scurrying legs)
 *   2. Hormagaunt (fanged leaping hunter with snapping tongue & sweeping scything talons)
 *   3. Genestealer / Lictor Stalker (overhead hooked crimson mantis talons & feeder tendrils)
 *   4. Zoanthrope (dedicated Synapse Champion — hovering armored psychic horror with pulsing cyan brain!)
 *   5. Tyranid Warrior (tall 4-limbed bruiser raising dual curved crimson Bone-Swords)
 *   6. Carnifex Guard / Biovore Siege Crawler (6-legged armored beast with dorsal bone spore-cannon & magma sacs)
 *   7. Tyranid Prime (winged vanguard mini-boss with horn crest & crimson scything blade)
 *   8. Carnifex — Old One Eye (colossal scarred bone-skull juggernaut with spore stacks & crushing claws)
 *   9. Hive Tyrant (sovereign winged apex boss with 4-frame flapping jagged wings & Phase 2 psychic rage!)
 */

const OUTLINE = '#000000';
const INNER = '#000000';

interface TyranidPaletteColors {
  fleshHi: string;
  flesh: string;
  fleshShadow: string;
  fleshDark: string;
  fleshDeep: string;
  chitinSpec: string;
  chitinHi: string;
  chitin: string;
  chitinShadow: string;
  chitinDeep: string;
  talonHi: string;
  talon: string;
  talonDark: string;
  eye: string;
  eyeHi: string;
  bioGun: string;
  bioGunHi: string;
  psyHi: string;
  psy: string;
  psyDark: string;
  sacHi: string;
  sac: string;
  sacDark: string;
}

function getTyranidPalette(palette: HivePalette): TyranidPaletteColors {
  if (palette === 'behemoth') {
    // Hive Fleet Behemoth (Macragge): Midnight cobalt-indigo carapace, crimson-scarlet flesh, pale bone blades, blazing amber eyes
    return {
      fleshHi: '#ea6c77',
      flesh: '#c73e4b',
      fleshShadow: '#8f222e',
      fleshDark: '#59121c',
      fleshDeep: '#330a10',
      chitinSpec: '#7dd3fc',
      chitinHi: '#3b82f6',
      chitin: '#1d3b80',
      chitinShadow: '#10214d',
      chitinDeep: '#070f26',
      talonHi: '#fffbeb',
      talon: '#e5dac6',
      talonDark: '#8c7e6a',
      eye: '#facc15',
      eyeHi: '#fef9c3',
      bioGun: '#5c1421',
      bioGunHi: '#a32b3e',
      psyHi: '#e0f2fe',
      psy: '#38bdf8',
      psyDark: '#0284c7',
      sacHi: '#fde047',
      sac: '#f97316',
      sacDark: '#9a3412',
    };
  }

  // Hive Fleet Leviathan (Baal): 5-tone royal violet carapace, ribbed taupe-bone flesh, vivid crimson claws & blades
  return {
    fleshHi: '#d9c5be',
    flesh: '#b49893',
    fleshShadow: '#866f6d',
    fleshDark: '#574139',
    fleshDeep: '#322320',
    chitinSpec: '#7c6a99',
    chitinHi: '#5a4d7d',
    chitin: '#422c54',
    chitinShadow: '#2a183d',
    chitinDeep: '#160c21',
    talonHi: '#ec7660',
    talon: '#bd3b2f',
    talonDark: '#7a1c1a',
    eye: '#f59e0b',
    eyeHi: '#fef08a',
    bioGun: '#5c3c36',
    bioGunHi: '#964b46',
    psyHi: '#e0f2fe',
    psy: '#38bdf8',
    psyDark: '#0284c7',
    sacHi: '#fde047',
    sac: '#ea6a28',
    sacDark: '#7c2d12',
  };
}

function toMatrixMap(p: TyranidPaletteColors): Record<string, string> {
  return {
    K: OUTLINE,
    '0': p.chitinDeep,
    '1': p.chitinShadow,
    '2': p.chitin,
    '3': p.chitinHi,
    '4': p.chitinSpec,
    a: p.fleshDeep,
    b: p.fleshDark,
    c: p.fleshShadow,
    d: p.flesh,
    e: p.fleshHi,
    r: p.talonDark,
    R: p.talon,
    H: p.talonHi,
    E: p.eye,
    Y: p.eyeHi,
    W: '#ffffff',
    z: p.psyDark,
    Z: p.psy,
    C: p.psyHi,
    o: p.sacDark,
    O: p.sac,
    S: p.sacHi,
    g: p.bioGun,
    G: p.bioGunHi,
  };
}

/** Draw an overlapping hand-pixeled chitin plate with Bayer pixel dithering & crisp black internal seam */
function drawChitinPlate(
  pc: PixelCanvas,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  p: TyranidPaletteColors
): void {
  pc.ellipse(cx, cy + 1, rx + 1, ry, INNER);
  pc.ellipse(cx, cy, rx, ry, p.chitinShadow);
  pc.ellipse(cx, cy - 1, Math.max(1, rx - 1), Math.max(1, ry - 1), p.chitin);
  pc.ditherEllipse(cx, cy - 1, Math.max(1, rx - 1), Math.max(1, ry - 2), p.chitinHi, 0.5);
  pc.line(
    cx - Math.max(1, rx - 2),
    cy - ry + 1,
    cx + Math.max(1, rx - 2),
    cy - ry + 1,
    p.chitinSpec,
    1
  );
  pc.line(cx - rx + 1, cy + ry, cx + rx - 1, cy + ry, INNER, 1);
}

// ============================================================================
// HAND-PIXELED ASCII MATRICES FOR SIGNATURE SILHOUETTES (FACING RIGHT!)
// ============================================================================

// 1. TERMAGANT BODY (50x22, facing RIGHT — low hunched lizard bio-gunner with spiked dorsal carapace)
const TERMAGANT_BODY: string[] = [
  '...........................KK..KK.................',
  '..........................K32KK32K................',
  '.........................K32223221K...............',
  '.....................KK.K4322222111K..KKKKKK......',
  '....................K32K432112211101KK233221K.....',
  '...................K322321110110011223221110K.....',
  '.............KKKK.K3211100bcccK11222110KKKEEK.....',
  'KK........KKKeeddK2110KbbccdddcK100KKdddeKddWKK...',
  '.KeeeKKKKeedccbbK100KbccdeedddcbKKccddeedddWddK...',
  '..KdddeedccbbbaKK110KbccdeedddcbKbbccddKKKWWWWK...',
  '...KKKKKKKbbbaKKK11KbcddedccddcbKbbbbKK...........',
  '..........KKK...K10KbcddedbbddcbKrrRKK............',
  '................K10KbbcdcbKbcddbKRRRRGGKKKK.......',
  '................KKKbbbbcKKbbccdbKggGRRGGGGgKKKK...',
  '..................KbccbbKbbccKKKgggggggggggGGggK..',
  '..................KbbKKbbbcK..KKgggggKggKggKKggK..',
  '......................KbbbK....KKKKKKggggggggKK...',
  '.......................KKK...........KKKKKKKK.....',
];

// 2. HORMAGAUNT BODY (44x24, facing RIGHT — aggressive leaping fang-beast with red tongue & spiked back)
const HORMAGAUNT_BODY: string[] = [
  '......................KK..KK................',
  '.....................K32KK32K...............',
  '....................K43223221K..............',
  '..................KK4322222111K..KKKKK......',
  '.................K322112211101KK233221K.....',
  '......KK........K321110110012232211101K.....',
  '.....K10K......K32110bcccK1122110KKKEEK.....',
  '....K210K.....K2110KbcdddcK100KKdddeKdK.....',
  '....K10K.....K2100KbcdedddKbbccddeeddWWK....',
  '...K10K......K110KbcdedddcbKbbcdKKKWWKKK....',
  '...K10K.....K110KbbcdccddcbKbbKRRRRRKK......',
  '....KbcK...KK10KbbccbbccdbKbbKRRrRKKWWK.....',
  '.....KbccKKbK0KbbccbbKbbdbKbbKKKddedWWK.....',
  '......KbcddcbKbbccbKK..KbbK....KKKKKKKK.....',
  '.......KbbccbKbbKK..........................',
  '........KKKKKK..............................',
];

// 3. ZOANTHROPE (SYNAPSE CHAMPION!) — 50x48 upper hovering psychic horror with pulsing cyan brain!
const ZOANTHROPE_UPPER_F0: string[] = [
  '.............KKKKKK...............................',
  '...........KK343221KK.............................',
  '..........K3432221101K............................',
  '........KK332221100122KK..........................',
  '.......K34222110KK112332K.........................',
  '......K33221100K122112211K........................',
  '.....K3321100K12332110110K........................',
  '....K3221100K23322100KK00K........................',
  '...K322110K1232110KCCZZzKK........................',
  '..K322110K122110KZCCzZZCCZK.......................',
  '..K221100K11100KZZzCCZZzCCK.......................',
  '.K2211000K1000KZCCZZzCCZZzK.......................',
  '.K1100KKK1000KKZZzCCZZzKCCK.......................',
  'KK000K2321000KddZZzZZzKddKK.......................',
  'K3221K3322100KcdKCCKKCKccK........................',
  'K33221K221100KbcddKcdKccbK........................',
  '.K22110K11000KbccdddcKcbK.........................',
  '..K1100K22110KbccKddKccbK.........................',
  '.KK2211K32210KbbcKbbKcbKK.........................',
  'K332210K21100KbccKddKcbKRHK.......................',
  'K221100K11000KbbcKbbKcbKRrK.......................',
  '.K11000K000KKKbccKddKcbKRRK.......................',
  '..KK000KRRRK10KbbKbbKcbKrrK.......................',
  '....KKKKRrRK10KbccddKcbKKK........................',
  '.......KRRRK00KbbccKccbK..........................',
  '.......KrrK000KbcddKcbK...........................',
  '........KK.K10KbbcKccbK...........................',
  '...........K00KbccKcbK............................',
  '............KKbbccKbbK............................',
  '.............KbcddKcbK............................',
  '.............KbccKccbK............................',
  '..............KbbKbbK.............................',
];

/**
 * Dedicated Zoanthrope Synapse Champion baker — hovering armored psychic horror with
 * animated pulsing cyan psychic brain & undulating curled serpentine tail!
 */
export function bakeZoanthropeSprite(
  palette: HivePalette,
  frame: 0 | 1 | 2 | 3
): BakedSprite {
  const key = `tyranid_v4_zoanthrope_${palette}_f${frame}`;
  return spriteLoader.getOrBake(key, () => {
    const p = getTyranidPalette(palette);
    const map = toMatrixMap(p);
    // Pulse psychic brain brightness across frames
    if (frame === 1 || frame === 3) {
      map.Z = '#7dd3fc';
      map.C = '#ffffff';
    }
    const pc = new PixelCanvas(56, 62);
    const sway = [0, 2, 0, -2][frame];

    // Undulating curled serpentine hovering tail below torso
    pc.quadCurve(24, 34, 32 + sway, 46, 22 + sway, 55, INNER, 7, 4);
    pc.quadCurve(24, 34, 32 + sway, 46, 23 + sway, 54, p.fleshDark, 5, 2);
    pc.quadCurve(24, 34, 31 + sway, 45, 23 + sway, 53, p.flesh, 3, 1);
    // Curled tail hook tip
    pc.quadCurve(22 + sway, 54, 15 + sway, 53, 17 + sway, 46, INNER, 4, 2);
    pc.quadCurve(22 + sway, 54, 16 + sway, 52, 17 + sway, 47, p.fleshShadow, 2, 1);
    // Chitin scales along tail outer curve
    pc.rect(27 + Math.round(sway * 0.5), 39, 3, 2, p.chitin);
    pc.rect(29 + Math.round(sway * 0.8), 44, 3, 2, p.chitinHi);
    pc.rect(27 + sway, 49, 2, 2, p.talon);

    // Sweeping back dorsal psychic carapace fins with crimson streaks
    pc.poly(
      [
        [15, 20],
        [4, 15 + Math.round(sway * 0.5)],
        [9, 23],
        [3, 27 - Math.round(sway * 0.5)],
        [14, 31],
      ],
      INNER
    );
    pc.poly(
      [
        [15, 21],
        [6, 17 + Math.round(sway * 0.5)],
        [11, 23],
        [6, 26 - Math.round(sway * 0.5)],
        [14, 29],
      ],
      p.chitin
    );
    pc.line(8, 21, 13, 22, p.talon, 1);
    pc.line(7, 26, 13, 26, p.talonHi, 1);

    // Stamp hand-pixeled Zoanthrope armored crest, pulsing cyan brain & ribbed chest!
    pc.stampMatrix(ZOANTHROPE_UPPER_F0, map, 4, 2);

    // Front tucked crimson rending claws pulsing subtly
    const clawY = [0, 1, 0, -1][frame];
    pc.quadCurve(31, 21, 38, 22 + clawY, 41, 27 + clawY, INNER, 4, 2);
    pc.quadCurve(31, 21, 37, 22 + clawY, 40, 26 + clawY, p.talon, 2, 1);
    pc.px(40, 26 + clawY, p.talonHi);

    pc.quadCurve(29, 28, 36, 30 - clawY, 38, 35 - clawY, INNER, 4, 2);
    pc.quadCurve(29, 28, 35, 30 - clawY, 37, 34 - clawY, p.talon, 2, 1);

    pc.applyOutline(OUTLINE);
    return { pixelCanvas: pc, anchorX: 26, anchorY: 57, nativeFacing: 'right' };
  });
}

/**
 * Bakes all original multi-frame animated Tyranid bio-forms & bosses with crisp `#000000`
 * outer + internal seams, 5-tone Leviathan/Behemoth shading, and Bayer pixel dithering!
 */
export function bakeTyranidSprite(
  kind: EnemyKind,
  palette: HivePalette,
  frame: 0 | 1 | 2 | 3,
  bossPhase: 1 | 2 = 1
): BakedSprite {
  const key = `tyranid_v4_${kind}_${palette}_p${bossPhase}_f${frame}`;
  return spriteLoader.getOrBake(key, () => {
    const p = getTyranidPalette(palette);
    const map = toMatrixMap(p);
    const strideX = [0, 3, 0, -3][frame];
    const armBob = [0, 2, 0, -2][frame];
    const tailWag = [0, 2, 0, -2][frame];

    // =========================================================================
    // 1. TERMAGANT (Original Hand-Pixeled Spiked Bio-Gunner + 4-Frame Legs!)
    // =========================================================================
    if (kind === 'termagant') {
      const pc = new PixelCanvas(56, 30);

      // Animated digitigrade scurrying legs (4-frame run!)
      const rlx = 21 - strideX;
      pc.quadCurve(23, 17, rlx - 2, 22, rlx + 1, 27, INNER, 5, 3);
      pc.quadCurve(23, 17, rlx - 2, 22, rlx + 1, 26, p.fleshDark, 3, 2);
      pc.rect(rlx - 1, 25, 5, 3, INNER);
      pc.rect(rlx, 26, 3, 2, p.talonDark);

      const flx = 30 + strideX;
      pc.quadCurve(29, 17, flx + 2, 22, flx - 1, 27, INNER, 5, 3);
      pc.quadCurve(29, 17, flx + 2, 22, flx - 1, 26, p.flesh, 3, 2);
      pc.rect(flx - 2, 25, 6, 3, INNER);
      pc.rect(flx - 1, 26, 4, 2, p.talon);
      pc.px(flx + 2, 26, p.talonHi);

      // Stamp crisp hand-pixeled Termagant body, spiked violet carapace & Fleshborer
      pc.stampMatrix(TERMAGANT_BODY, map, 3, 4 + (frame === 1 || frame === 3 ? -1 : 0));

      // Animated tail wag tip
      pc.px(2, 11 - Math.round(tailWag * 0.5), p.fleshHi);
      pc.px(1, 10 - Math.round(tailWag * 0.5), p.flesh);

      pc.applyOutline(OUTLINE);
      return { pixelCanvas: pc, anchorX: 27, anchorY: 28, nativeFacing: 'right' };
    }

    // =========================================================================
    // 2. HORMAGAUNT (Original Hand-Pixeled Leaping Slasher + Curved Talons!)
    // =========================================================================
    if (kind === 'hormagaunt') {
      const pc = new PixelCanvas(52, 32);

      // Powerful bounding raptor legs
      const rlx = 17 - strideX;
      pc.quadCurve(20, 19, rlx - 3, 24, rlx + 1, 29, INNER, 5, 3);
      pc.quadCurve(20, 19, rlx - 3, 24, rlx + 1, 28, p.fleshDark, 3, 2);
      pc.rect(rlx - 1, 27, 5, 3, p.talonDark);

      const flx = 27 + strideX;
      pc.quadCurve(26, 19, flx + 2, 24, flx - 1, 29, INNER, 5, 3);
      pc.quadCurve(26, 19, flx + 2, 24, flx - 1, 28, p.flesh, 3, 2);
      pc.rect(flx - 2, 27, 6, 3, p.talon);

      // Stamp hand-pixeled fanged body & spiked dorsal armor
      pc.stampMatrix(HORMAGAUNT_BODY, map, 1, 5 + (frame === 1 || frame === 3 ? -1 : 0));

      // Twin sweeping razor-curved crimson Scything Talons slashing forward!
      pc.quadCurve(29, 17, 38, 13 + armBob, 48, 7 + armBob, INNER, 5, 2);
      pc.quadCurve(30, 17, 39, 13 + armBob, 48, 8 + armBob, p.talon, 3, 1);
      pc.quadCurve(37, 12 + armBob, 43, 9 + armBob, 48, 7 + armBob, p.talonHi, 1, 1);

      pc.quadCurve(28, 20, 37, 23 - armBob, 47, 27 - armBob, INNER, 4, 2);
      pc.quadCurve(29, 20, 38, 23 - armBob, 47, 27 - armBob, p.talonDark, 2, 1);
      pc.px(46, 27 - armBob, p.talonHi);

      pc.applyOutline(OUTLINE);
      return { pixelCanvas: pc, anchorX: 24, anchorY: 30, nativeFacing: 'right' };
    }

    // =========================================================================
    // 3. GENESTEALER / LICTOR STALKER (Massive Overhead Hooked Mantis Talons!)
    // =========================================================================
    if (kind === 'genestealer') {
      const pc = new PixelCanvas(60, 64);
      const bob = frame === 1 || frame === 3 ? -1 : 0;

      // Sinuous curved tail with crimson blade tip
      pc.quadCurve(24, 42, 10, 44 + tailWag, 4, 52 - tailWag, INNER, 6, 3);
      pc.quadCurve(24, 42, 11, 44 + tailWag, 5, 51 - tailWag, p.fleshShadow, 4, 2);
      pc.quadCurve(23, 41, 12, 42 + tailWag, 7, 46 - tailWag, p.chitin, 2, 1);
      pc.quadCurve(5, 52 - tailWag, 8, 56 - tailWag, 14, 55 - tailWag, p.talon, 2, 1);

      // Coiled muscular stalking legs (4-frame predatory sprint)
      const rlx = 22 - strideX;
      pc.quadCurve(25, 43, rlx - 3, 51, rlx + 1, 59, INNER, 6, 4);
      pc.quadCurve(25, 43, rlx - 2, 51, rlx + 1, 58, p.fleshDark, 3, 2);
      pc.rect(rlx - 1, 50, 4, 5, p.chitinShadow);
      pc.rect(rlx - 2, 58, 7, 3, p.chitinDeep);

      const flx = 34 + strideX;
      pc.quadCurve(32, 43, flx + 3, 50, flx - 1, 59, INNER, 6, 4);
      pc.quadCurve(32, 43, flx + 2, 50, flx, 58, p.flesh, 4, 2);
      pc.rect(flx - 1, 49, 5, 6, p.chitin);
      pc.px(flx + 1, 49, p.chitinSpec);
      pc.rect(flx - 2, 58, 8, 3, p.chitinShadow);

      // Ribbed bone torso with crisp internal black rib seams
      pc.ellipse(29, 38 + bob, 9, 9, INNER);
      pc.ellipse(29, 38 + bob, 8, 8, p.fleshDark);
      pc.ditherEllipse(30, 37 + bob, 7, 7, p.fleshShadow, 0.75);
      pc.ellipse(32, 36 + bob, 5, 5, p.flesh);
      for (let r = 0; r < 4; r++) {
        pc.line(25, 34 + r * 3 + bob, 36, 34 + r * 3 + bob, INNER, 1);
        pc.line(26, 35 + r * 3 + bob, 35, 35 + r * 3 + bob, p.fleshHi, 1);
      }

      // Layered arched violet dorsal chitin plates
      drawChitinPlate(pc, 23, 30 + bob, 7, 5, p);
      drawChitinPlate(pc, 29, 27 + bob, 8, 5, p);
      drawChitinPlate(pc, 35, 29 + bob, 6, 4, p);

      // Snarling Lictor head with amber eye & writhing mouth feeder tendrils!
      pc.ellipse(41, 33 + bob, 7, 5, INNER);
      pc.ellipse(41, 33 + bob, 6, 4, p.flesh);
      pc.ellipse(40, 29 + bob, 7, 3, p.chitin);
      pc.line(36, 28 + bob, 45, 28 + bob, p.chitinSpec, 1);
      pc.rect(42, 31 + bob, 3, 2, p.eye);
      pc.px(44, 31 + bob, p.eyeHi);
      // Writhing orange-crimson feeder tendrils curling from jaw
      pc.quadCurve(45, 35 + bob, 50, 39 + bob + armBob, 55, 42 + bob, p.sacDark, 2, 1);
      pc.quadCurve(44, 36 + bob, 48, 42 + bob - armBob, 52, 46 + bob, p.sac, 2, 1);
      pc.quadCurve(42, 37 + bob, 45, 43 + bob, 47, 48 + bob, p.talon, 2, 1);

      // Lower rending sickle claws
      pc.quadCurve(35, 41 + bob, 42, 45 + bob, 45, 52 + bob, INNER, 4, 2);
      pc.quadCurve(35, 41 + bob, 42, 45 + bob, 44, 51 + bob, p.talon, 2, 1);

      // === SIGNATURE HUGE ARCHED OVERHEAD MANTIS TALONS! ===
      // Rear tall overhead sickle
      pc.quadCurve(24, 27 + bob, 20, 12 + bob + armBob, 38, 4 + bob + armBob, INNER, 6, 2);
      pc.quadCurve(24, 27 + bob, 21, 13 + bob + armBob, 37, 5 + bob + armBob, p.fleshShadow, 4, 1);
      pc.quadCurve(23, 14 + bob + armBob, 30, 6 + bob + armBob, 38, 4 + bob + armBob, p.talon, 3, 1);
      pc.quadCurve(26, 9 + bob + armBob, 33, 5 + bob + armBob, 38, 4 + bob + armBob, p.talonHi, 1, 1);

      // Front arching overhead razor mantis scythe
      pc.quadCurve(30, 26 + bob, 28, 16 + bob - armBob, 48, 11 + bob - armBob, INNER, 6, 2);
      pc.quadCurve(30, 26 + bob, 29, 17 + bob - armBob, 47, 12 + bob - armBob, p.flesh, 4, 1);
      pc.quadCurve(33, 17 + bob - armBob, 41, 12 + bob - armBob, 48, 11 + bob - armBob, p.talon, 3, 1);
      pc.quadCurve(36, 15 + bob - armBob, 43, 11 + bob - armBob, 48, 11 + bob - armBob, p.talonHi, 1, 1);

      pc.applyOutline(OUTLINE);
      return { pixelCanvas: pc, anchorX: 30, anchorY: 60, nativeFacing: 'right' };
    }

    // =========================================================================
    // 4. TYRANID WARRIOR (Iconic Dual Raised Crimson Bone-Swords Bruiser!)
    // =========================================================================
    if (kind === 'tyranid_warrior') {
      const pc = new PixelCanvas(62, 64);
      const bob = frame === 1 || frame === 3 ? -1 : 0;

      // Long sweeping S-curved armored tail
      pc.quadCurve(26, 46, 14, 55 + tailWag, 4, 50 - tailWag, INNER, 6, 3);
      pc.quadCurve(26, 45, 14, 54 + tailWag, 5, 49 - tailWag, p.fleshShadow, 4, 2);
      pc.quadCurve(26, 44, 15, 53 + tailWag, 6, 49 - tailWag, p.flesh, 2, 1);
      for (let t = 0; t < 4; t++) {
        pc.rect(22 - t * 4, 46 + Math.round(Math.sin(t * 0.9) * 3) + Math.round(tailWag * 0.5), 3, 2, p.chitin);
      }

      // Muscular digitigrade legs (4-frame stride)
      const rlx = 24 - strideX;
      pc.quadCurve(27, 43, rlx - 2, 50, rlx + 1, 58, INNER, 6, 4);
      pc.quadCurve(27, 43, rlx - 1, 50, rlx + 1, 57, p.fleshDark, 3, 2);
      pc.rect(rlx - 1, 49, 4, 5, p.chitinShadow);
      pc.rect(rlx - 2, 57, 7, 3, p.talonDark);

      const flx = 35 + strideX;
      pc.quadCurve(34, 43, flx + 2, 50, flx - 1, 58, INNER, 6, 4);
      pc.quadCurve(34, 43, flx + 2, 49, flx, 57, p.flesh, 4, 2);
      pc.rect(flx - 1, 48, 5, 5, p.chitin);
      pc.line(flx, 48, flx + 3, 48, p.chitinSpec, 1);
      pc.rect(flx - 2, 57, 7, 3, p.talon);
      pc.px(flx + 4, 58, p.talonHi);

      // Ribbed bone exoskeleton torso with pitch-black rib crevices
      pc.ellipse(31, 37 + bob, 10, 11, INNER);
      pc.ellipse(31, 37 + bob, 9, 10, p.fleshDark);
      pc.ditherEllipse(32, 36 + bob, 8, 8, p.flesh, 0.75);
      pc.ellipse(33, 34 + bob, 5, 5, p.fleshHi);
      for (let r = 0; r < 4; r++) {
        const ry = 32 + r * 3 + bob;
        pc.line(25, ry, 37, ry, INNER, 1);
        pc.line(26, ry + 1, 36, ry + 1, p.fleshHi, 1);
      }

      // Overlapping dorsal & shoulder carapace plates
      drawChitinPlate(pc, 25, 28 + bob, 8, 4, p);
      drawChitinPlate(pc, 35, 28 + bob, 7, 4, p);
      drawChitinPlate(pc, 30, 25 + bob, 9, 4, p);

      // Towering swept 3-horn royal violet synapse crest
      pc.poly([[23, 24 + bob], [16, 10 + bob], [22, 15 + bob], [27, 23 + bob]], p.chitin);
      pc.line(17, 11 + bob, 23, 21 + bob, p.chitinHi, 1);
      pc.poly([[27, 22 + bob], [30, 8 + bob], [35, 15 + bob], [35, 23 + bob]], p.chitin);
      pc.line(30, 9 + bob, 31, 20 + bob, p.chitinSpec, 1);
      pc.poly([[33, 23 + bob], [41, 11 + bob], [40, 19 + bob], [36, 25 + bob]], p.chitin);
      pc.line(40, 12 + bob, 36, 22 + bob, p.chitinHi, 1);

      // Snarling skull, glowing eye & fanged grin
      pc.ellipse(35, 25 + bob, 7, 5, INNER);
      pc.ellipse(36, 25 + bob, 6, 4, p.flesh);
      pc.ellipse(35, 22 + bob, 7, 3, p.chitin);
      pc.line(31, 21 + bob, 40, 21 + bob, p.chitinSpec, 1);
      pc.rect(37, 23 + bob, 3, 2, p.eye);
      pc.px(39, 23 + bob, p.eyeHi);
      pc.line(34, 27 + bob, 41, 27 + bob, INNER, 1);
      pc.px(36, 27 + bob, '#ffffff');
      pc.px(38, 27 + bob, '#ffffff');
      pc.px(40, 27 + bob, '#ffffff');

      // Lower secondary scything forearms
      pc.quadCurve(23, 35 + bob, 17, 40 + bob, 20, 44 + bob, p.fleshShadow, 3, 2);
      pc.line(20, 44 + bob, 23, 46 + bob, p.talon, 2);
      pc.quadCurve(38, 35 + bob, 44, 40 + bob, 42, 44 + bob, p.flesh, 3, 2);
      pc.line(42, 44 + bob, 47, 43 + bob, p.talon, 2);

      // DUAL HUGE CURVED CRIMSON BONE-SWORDS RAISED ALOFT!
      const lsw = armBob;
      pc.quadCurve(22, 29 + bob, 15, 30 + bob + lsw, 13, 26 + bob + lsw, p.fleshShadow, 3, 3);
      pc.rect(11, 25 + bob + lsw, 5, 3, p.fleshHi);
      pc.poly(
        [[11, 26 + bob + lsw], [7, 14 + bob + lsw], [11, 2 + bob + lsw], [18, 7 + bob + lsw], [16, 18 + bob + lsw], [17, 26 + bob + lsw]],
        INNER
      );
      pc.poly(
        [[12, 25 + bob + lsw], [9, 14 + bob + lsw], [12, 4 + bob + lsw], [16, 8 + bob + lsw], [15, 24 + bob + lsw]],
        p.talon
      );
      pc.quadCurve(11, 24 + bob + lsw, 9, 14 + bob + lsw, 12, 4 + bob + lsw, p.talonHi, 1, 1);

      const rsw = -armBob;
      pc.quadCurve(39, 29 + bob, 46, 30 + bob + rsw, 48, 26 + bob + rsw, p.flesh, 3, 3);
      pc.rect(46, 25 + bob + rsw, 5, 3, p.fleshHi);
      pc.poly(
        [[45, 26 + bob + rsw], [46, 16 + bob + rsw], [44, 5 + bob + rsw], [51, 2 + bob + rsw], [55, 14 + bob + rsw], [50, 26 + bob + rsw]],
        INNER
      );
      pc.poly(
        [[46, 25 + bob + rsw], [47, 16 + bob + rsw], [46, 6 + bob + rsw], [51, 4 + bob + rsw], [53, 14 + bob + rsw], [49, 25 + bob + rsw]],
        p.talon
      );
      pc.quadCurve(50, 24 + bob + rsw, 53, 14 + bob + rsw, 51, 4 + bob + rsw, p.talonHi, 1, 1);

      pc.applyOutline(OUTLINE);
      return { pixelCanvas: pc, anchorX: 31, anchorY: 59, nativeFacing: 'right' };
    }

    // =========================================================================
    // 5. CARNIFEX GUARD / BIOVORE SIEGE ARTILLERY (6-Legged Spore-Cannon Crawler!)
    // =========================================================================
    if (kind === 'carnifex_guard') {
      const pc = new PixelCanvas(78, 66);
      const bob = frame === 1 || frame === 3 ? -1 : 0;
      const legA = [0, 3, 0, -3][frame];
      const legB = [0, -3, 0, 3][frame];

      // 6 Heavy Segmented Armored Spider-Tank Legs with black chitin seams!
      const legSpecs: Array<[number, number, number]> = [
        [20, 44, legA],
        [32, 45, legB],
        [45, 45, legA],
        [56, 44, legB],
      ];
      for (const [lx, ly, off] of legSpecs) {
        pc.quadCurve(lx, ly, lx - 4 + off, 53, lx - 2 + off, 62, INNER, 7, 3);
        pc.quadCurve(lx, ly, lx - 4 + off, 53, lx - 2 + off, 61, p.chitin, 5, 2);
        pc.line(lx - 4 + off, 52, lx + off, 52, p.chitinSpec, 1);
        pc.line(lx - 4 + off, 56, lx + off, 56, INNER, 1);
      }

      // Massive armored segmented lower carapace body
      pc.ellipse(38, 42 + bob, 22, 12, INNER);
      pc.ellipse(38, 42 + bob, 20, 10, p.fleshDark);
      drawChitinPlate(pc, 23, 39 + bob, 10, 7, p);
      drawChitinPlate(pc, 37, 37 + bob, 12, 8, p);
      drawChitinPlate(pc, 50, 39 + bob, 10, 7, p);

      // Armored mandibles & glowing amber eye at front right
      pc.ellipse(57, 45 + bob, 8, 6, INNER);
      pc.ellipse(57, 44 + bob, 7, 5, p.chitin);
      pc.line(53, 41 + bob, 62, 41 + bob, p.chitinSpec, 1);
      pc.rect(58, 44 + bob, 3, 2, p.eye);
      pc.px(60, 44 + bob, p.eyeHi);
      // Curved dark pincer-mandibles
      pc.quadCurve(62, 47 + bob, 68, 50 + bob, 73, 56 + bob, INNER, 4, 2);
      pc.quadCurve(62, 47 + bob, 67, 50 + bob, 71, 55 + bob, p.fleshDark, 2, 1);
      pc.quadCurve(59, 49 + bob, 62, 54 + bob, 60, 59 + bob, '#64748b', 2, 1);

      // === MASSIVE DORSAL BONE SPORE-CANNON & PULSING MOLTEN BIO-SACS! ===
      // Rear fleshy bio-chamber & jagged brown-chitin crown vents
      pc.ellipse(31, 24 + bob, 14, 11, INNER);
      pc.ellipse(31, 24 + bob, 12, 9, p.fleshDark);
      pc.ditherEllipse(32, 23 + bob, 10, 7, p.fleshShadow, 0.75);
      // Glowing pulsing amber-orange spore bio-sacs!
      const sacPulse = frame === 1 || frame === 3;
      pc.ellipse(27, 21 + bob, 5, 4, INNER);
      pc.ellipse(27, 21 + bob, 4, 3, p.sacDark);
      pc.ellipse(27, 20 + bob, 3, 2, sacPulse ? p.sacHi : p.sac);
      pc.ellipse(36, 25 + bob, 6, 5, INNER);
      pc.ellipse(36, 25 + bob, 5, 4, p.sacDark);
      pc.ellipse(36, 24 + bob, 4, 3, p.sac);
      pc.ellipse(36, 23 + bob, 2, 2, sacPulse ? '#ffffff' : p.sacHi);

      // Enormous horizontal ribbed bone mortar barrel aimed forward!
      pc.rect(35, 13 + bob, 36, 12, INNER);
      pc.rect(36, 14 + bob, 34, 10, p.fleshDark);
      pc.rect(38, 15 + bob, 26, 4, p.fleshShadow);
      pc.rect(44, 19 + bob, 24, 4, '#e5d4b8');
      pc.rect(48, 20 + bob, 19, 2, '#f5ead6');
      // Gaping bone cannon muzzle maw
      pc.ellipse(70, 19 + bob, 5, 6, INNER);
      pc.ellipse(70, 19 + bob, 4, 5, '#e5d4b8');
      pc.ellipse(71, 19 + bob, 2, 4, p.sacDark);
      pc.rect(71, 18 + bob, 2, 2, sacPulse ? p.sacHi : p.sac);

      pc.applyOutline(OUTLINE);
      return { pixelCanvas: pc, anchorX: 40, anchorY: 62, nativeFacing: 'right' };
    }

    // =========================================================================
    // 6. CARNIFEX — OLD ONE EYE (Colossal Scarred Bone-Skull Apex Boss!)
    // =========================================================================
    if (kind === 'carnifex') {
      const pc = new PixelCanvas(90, 74);

      // Massive armored club-tail
      pc.quadCurve(26, 46, 13, 45 + tailWag, 4, 38 - tailWag, INNER, 9, 5);
      pc.quadCurve(26, 46, 13, 45 + tailWag, 5, 38 - tailWag, p.chitinShadow, 7, 3);
      pc.quadCurve(25, 45, 14, 44 + tailWag, 6, 38 - tailWag, p.fleshShadow, 4, 2);
      pc.ellipse(6, 38 - tailWag, 5, 4, p.chitin);
      pc.ditherEllipse(6, 37 - tailWag, 4, 3, p.chitinHi, 0.5);
      pc.px(5, 36 - tailWag, p.chitinSpec);

      // Tree-trunk armored stomping legs
      const rlx = 29 - strideX;
      pc.rect(rlx - 6, 48, 13, 17, INNER);
      pc.rect(rlx - 5, 49, 11, 15, p.fleshDark);
      pc.rect(rlx - 4, 51, 9, 9, p.chitinShadow);
      pc.line(rlx - 4, 55, rlx + 4, 55, INNER, 1);
      pc.rect(rlx - 7, 61, 15, 6, INNER);
      pc.rect(rlx - 6, 62, 13, 4, p.chitinDeep);
      pc.rect(rlx - 5, 64, 3, 3, p.talonDark);
      pc.rect(rlx + 1, 64, 3, 3, p.talonDark);

      const flx = 46 + strideX;
      pc.rect(flx - 6, 47, 14, 18, INNER);
      pc.rect(flx - 5, 48, 12, 16, p.fleshShadow);
      pc.rect(flx - 4, 49, 9, 10, p.flesh);
      pc.rect(flx - 5, 50, 11, 8, p.chitin);
      pc.ditherEllipse(flx, 53, 5, 3, p.chitinHi, 0.5);
      pc.line(flx - 4, 50, flx + 5, 50, p.chitinSpec, 1);
      pc.line(flx - 5, 54, flx + 5, 54, INNER, 1);
      pc.rect(flx - 6, 61, 16, 6, p.chitinShadow);
      pc.rect(flx - 4, 64, 4, 3, p.talon);
      pc.rect(flx + 2, 64, 4, 3, p.talon);
      pc.px(flx + 5, 64, p.talonHi);

      // Colossal hunched ribbed barrel torso
      pc.ellipse(41, 40, 22, 16, INNER);
      pc.ellipse(41, 40, 20, 14, p.fleshDark);
      pc.ellipse(42, 39, 18, 12, p.fleshShadow);
      pc.ditherEllipse(43, 38, 14, 9, p.flesh, 0.75);
      for (let r = 0; r < 4; r++) {
        pc.line(27, 36 + r * 4, 52, 36 + r * 4, INNER, 1);
        pc.line(29, 37 + r * 4, 50, 37 + r * 4, p.fleshHi, 1);
      }

      // Massive Layered Armored Dorsal Carapace Plates
      drawChitinPlate(pc, 28, 32, 12, 8, p);
      drawChitinPlate(pc, 39, 28, 14, 9, p);
      drawChitinPlate(pc, 51, 29, 12, 8, p);

      // 4 Towering Ribbed Dorsal Bio-Chimney Spore Stacks
      const stacks = [
        { x: 20, top: 13 },
        { x: 31, top: 7 },
        { x: 42, top: 8 },
        { x: 52, top: 14 },
      ];
      for (const st of stacks) {
        pc.poly([[st.x - 5, 27], [st.x - 3, st.top - 1], [st.x + 4, st.top - 1], [st.x + 6, 27]], INNER);
        pc.poly([[st.x - 4, 26], [st.x - 2, st.top], [st.x + 3, st.top], [st.x + 5, 26]], p.chitin);
        pc.line(st.x - 1, st.top + 1, st.x - 1, 24, p.chitinHi, 1);
        pc.rect(st.x - 1, st.top, 3, 2, p.chitinSpec);
      }

      // Battering-Ram Skull + Exposed Cracked Bone Half-Skull Scar & Blazing Bionic Amber Eye!
      pc.ellipse(61, 34, 13, 10, INNER);
      pc.ellipse(61, 34, 11, 9, p.chitinShadow);
      pc.ellipse(62, 32, 10, 7, p.chitin);
      pc.ditherEllipse(61, 31, 8, 5, p.chitinHi, 0.5);
      pc.line(54, 27, 69, 27, p.chitinSpec, 1);
      pc.ellipse(65, 31, 7, 5, '#e7dcc5');
      pc.rect(61, 28, 7, 2, '#f8fafc');
      pc.line(60, 29, 69, 34, '#3c2a2a', 1);
      pc.rect(64, 30, 5, 4, INNER);
      pc.rect(65, 31, 3, 2, '#f59e0b');
      pc.px(66, 31, '#fef9c3');

      // Colossal Swept Ivory Tusks
      pc.poly([[63, 37], [82, 29], [79, 36], [64, 42]], INNER);
      pc.poly([[64, 38], [80, 31], [77, 35], [65, 41]], '#d6cab8');
      pc.quadCurve(65, 38, 73, 34, 80, 31, '#ffffff', 1, 1);

      // Enormous Serrated Crimson Scything Talon & Lower Crushing Claw
      pc.quadCurve(49, 37, 64, 28 + armBob, 85, 17 + armBob, INNER, 9, 3);
      pc.quadCurve(50, 37, 64, 28 + armBob, 84, 17 + armBob, p.talonDark, 7, 2);
      pc.quadCurve(52, 37, 65, 28 + armBob, 84, 18 + armBob, p.talon, 5, 1);
      pc.quadCurve(60, 30 + armBob, 72, 22 + armBob, 84, 17 + armBob, p.talonHi, 2, 1);

      pc.poly([[49, 42], [67, 42 - armBob], [82, 49 - armBob], [72, 57 - armBob], [55, 54 - armBob]], INNER);
      pc.poly([[50, 43], [66, 43 - armBob], [80, 49 - armBob], [71, 55 - armBob], [56, 52 - armBob]], p.talonDark);
      pc.poly([[52, 44], [66, 44 - armBob], [78, 49 - armBob], [70, 53 - armBob]], p.talon);
      pc.line(66, 44 - armBob, 78, 49 - armBob, p.talonHi, 1);

      pc.applyOutline(OUTLINE);
      return { pixelCanvas: pc, anchorX: 45, anchorY: 66, nativeFacing: 'right' };
    }

    // =========================================================================
    // 7. WINGED TYRANID PRIME & SOVEREIGN WINGED HIVE TYRANT (4-FRAME FLAP + PHASE 2!)
    // =========================================================================
    const isFinalTyrant = kind === 'hive_tyrant';
    const enraged = isFinalTyrant && bossPhase === 2;
    const pc = new PixelCanvas(90, 78);
    const wingFlap = [-6, -2, 5, 0][frame];
    const bob = frame === 1 || frame === 3 ? -1 : 0;

    const wingMembrane = enraged ? '#9f1239' : p.fleshShadow;
    const wingMembraneDark = enraged ? '#581c3a' : p.fleshDark;
    const wingBone = enraged ? '#38bdf8' : p.flesh;
    const psyGlow = enraged ? '#f43f5e' : p.psy;
    const psyCore = enraged ? '#fef08a' : p.psyHi;

    // --- 7A. TAIL WITH CHITIN BLADE TIP ---
    pc.quadCurve(36, 58, 18, 65 + tailWag, 6, 60 - tailWag, INNER, 6, 3);
    pc.quadCurve(36, 58, 18, 64 + tailWag, 8, 60 - tailWag, p.flesh, 3, 1);
    pc.ellipse(7, 60 - tailWag, 4, 2, p.chitin);

    // --- 7B. HEAVY ARMORED SOVEREIGN LEGS ---
    const rlx = 40 - strideX;
    pc.quadCurve(43, 52, rlx - 4, 62, rlx + 1, 72, INNER, 8, 5);
    pc.quadCurve(43, 52, rlx - 3, 62, rlx + 1, 71, p.fleshDark, 5, 3);
    pc.rect(rlx - 4, 59, 8, 8, p.chitinShadow);
    pc.rect(rlx - 3, 70, 9, 4, p.talonDark);

    const flx = 56 + strideX;
    pc.quadCurve(52, 52, flx + 4, 61, flx - 1, 72, INNER, 8, 5);
    pc.quadCurve(52, 52, flx + 3, 61, flx, 71, p.flesh, 5, 3);
    pc.rect(flx - 3, 58, 8, 8, p.chitin);
    pc.line(flx - 2, 58, flx + 4, 58, p.chitinSpec, 1);
    pc.rect(flx - 3, 70, 10, 4, p.talon);
    pc.px(flx + 5, 71, p.talonHi);

    // --- 7C. HUGE JAGGED LEATHERY BAT-WINGS SWEEPING BEHIND (4-FRAME ANIMATION!) ---
    pc.poly(
      [
        [40, 40 + bob],
        [9, 17 + wingFlap],
        [15, 34 + wingFlap],
        [7, 42 + wingFlap],
        [19, 49 + wingFlap],
        [14, 58 + wingFlap],
        [36, 58 + bob],
      ],
      INNER
    );
    pc.poly(
      [
        [39, 40 + bob],
        [11, 20 + wingFlap],
        [17, 35 + wingFlap],
        [11, 43 + wingFlap],
        [21, 49 + wingFlap],
        [17, 56 + wingFlap],
        [35, 56 + bob],
      ],
      wingMembraneDark
    );
    pc.poly(
      [
        [38, 41 + bob],
        [14, 24 + wingFlap],
        [20, 36 + wingFlap],
        [26, 47 + wingFlap],
        [35, 54 + bob],
      ],
      wingMembrane
    );
    // Wing skeletal fingers & hooked upper wing-claw
    pc.quadCurve(40, 39 + bob, 24, 26 + wingFlap, 8, 17 + wingFlap, INNER, 5, 2);
    pc.quadCurve(40, 39 + bob, 24, 26 + wingFlap, 9, 18 + wingFlap, wingBone, 3, 1);
    pc.line(23, 27 + wingFlap, 9, 42 + wingFlap, INNER, 3);
    pc.line(23, 27 + wingFlap, 10, 42 + wingFlap, wingBone, 1);
    pc.line(29, 34 + wingFlap, 16, 57 + wingFlap, INNER, 3);
    pc.line(29, 34 + wingFlap, 17, 56 + wingFlap, wingBone, 1);
    if (enraged) {
      pc.quadCurve(37, 39 + bob, 23, 28 + wingFlap, 12, 22 + wingFlap, psyGlow, 1, 1);
      pc.line(23, 29 + wingFlap, 13, 41 + wingFlap, psyCore, 1);
    }

    // --- 7D. ARMORED RIBBED TORSO & SPIKED DORSAL CARAPACE ---
    pc.ellipse(49, 45 + bob, 12, 14, INNER);
    pc.ellipse(49, 45 + bob, 11, 13, p.fleshDark);
    pc.ditherEllipse(50, 44 + bob, 9, 10, p.flesh, 0.75);
    for (let r = 0; r < 4; r++) {
      pc.line(42, 40 + r * 4 + bob, 57, 40 + r * 4 + bob, INNER, 1);
      pc.line(43, 41 + r * 4 + bob, 56, 41 + r * 4 + bob, p.fleshHi, 1);
    }
    if (isFinalTyrant) {
      pc.rect(47, 42 + bob, 6, 2, psyGlow);
      pc.rect(48, 46 + bob, 4, 2, psyCore);
    }

    drawChitinPlate(pc, 42, 34 + bob, 10, 6, p);
    drawChitinPlate(pc, 51, 33 + bob, 11, 6, p);
    // Jagged dorsal chitin spine-fins sweeping behind head
    pc.poly([[36, 31 + bob], [29, 16 + bob], [39, 23 + bob]], p.chitin);
    pc.poly([[42, 28 + bob], [39, 10 + bob], [48, 20 + bob]], p.chitin);
    pc.line(40, 12 + bob, 43, 25 + bob, p.chitinSpec, 1);

    // --- 7E. TOWERING VERTICAL SOVEREIGN HORN-CREST & SNARLING HEAD ---
    pc.ellipse(57, 29 + bob, 10, 6, INNER);
    pc.ellipse(58, 29 + bob, 9, 5, p.flesh);
    // Towering vertical horn crest inspired by Winged Tyranid Prime / Hive Tyrant!
    pc.poly([[48, 28 + bob], [55, 3 + bob], [62, 18 + bob], [66, 27 + bob]], INNER);
    pc.poly([[49, 27 + bob], [55, 5 + bob], [61, 18 + bob], [65, 26 + bob]], p.chitin);
    pc.line(55, 6 + bob, 56, 24 + bob, p.chitinSpec, 1);
    if (enraged) {
      pc.line(55, 5 + bob, 59, 17 + bob, '#fde047', 1);
    }
    // Blazing eye & grinning white fangs
    pc.rect(60, 27 + bob, 3, 2, enraged ? '#fef08a' : p.eye);
    pc.px(62, 27 + bob, '#ffffff');
    pc.line(56, 31 + bob, 65, 31 + bob, INNER, 1);
    pc.px(58, 31 + bob, '#ffffff');
    pc.px(61, 31 + bob, '#ffffff');
    pc.px(64, 31 + bob, '#ffffff');

    // --- 7F. HUGE CURVED CRIMSON SCYTHING TALON & LOWER RENDING BLADE ---
    // Upper massive forward-arching crimson scything blade!
    pc.quadCurve(56, 37 + bob, 67, 30 + bob + armBob, 65, 19 + bob + armBob, INNER, 6, 4);
    pc.quadCurve(56, 37 + bob, 66, 30 + bob + armBob, 65, 20 + bob + armBob, p.flesh, 4, 2);
    pc.quadCurve(65, 19 + bob + armBob, 77, 15 + bob + armBob, 87, 26 + bob + armBob, INNER, 8, 2);
    pc.quadCurve(66, 19 + bob + armBob, 77, 16 + bob + armBob, 86, 26 + bob + armBob, p.talonDark, 6, 1);
    pc.quadCurve(68, 19 + bob + armBob, 77, 17 + bob + armBob, 86, 25 + bob + armBob, p.talon, 4, 1);
    pc.quadCurve(70, 17 + bob + armBob, 79, 17 + bob + armBob, 86, 25 + bob + armBob, enraged ? '#fef08a' : p.talonHi, 1, 1);

    // Lower chest-guard crimson bone-blade
    pc.quadCurve(53, 38 + bob, 58, 46 + bob - armBob, 56, 56 + bob - armBob, INNER, 6, 2);
    pc.quadCurve(53, 38 + bob, 58, 46 + bob - armBob, 56, 55 + bob - armBob, p.talon, 4, 1);
    pc.quadCurve(54, 40 + bob, 59, 47 + bob - armBob, 56, 55 + bob - armBob, p.talonHi, 1, 1);

    pc.applyOutline(OUTLINE);
    return { pixelCanvas: pc, anchorX: 48, anchorY: 73, nativeFacing: 'right' };
  });
}
