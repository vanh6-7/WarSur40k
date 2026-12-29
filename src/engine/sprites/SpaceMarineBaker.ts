import { BakedSprite, PixelCanvas, spriteLoader } from '../SpriteLoader';

/**
 * Original Hand-Pixeled Full-Body Space Marine Sprite Baker (38x44 native pixels)
 *
 * Crafted pixel-by-pixel with pitch-black `#000000` outer + internal armor contours,
 * 4-tone cobalt ceramite shading, antique gold trim, Mk.VII Aquila helmet, power pack,
 * white tactical pauldron emblem, purity seal, AND complete full-body Mk.VII armored
 * thighs, knee-pads, flared greaves, and heavy boots across a 4-frame marching cycle.
 */

interface MarineColorPalette {
  [key: string]: string;
}

function getMarinePalette(blackRage: boolean): MarineColorPalette {
  if (blackRage) {
    // Death Company Black Rage: Obsidian ceramite, crimson saltire emblem, antique gold trim, fiery optics
    return {
      K: '#000000', // pitch black outline & internal plate seam
      D: '#110d10', // deepest obsidian shadow
      B: '#221a1f', // dark charcoal ceramite
      M: '#362930', // mid death-company plate
      L: '#56434c', // specular charcoal rim
      H: '#9c7d88', // bright edge highlight
      g: '#633a04', // dark antique gold
      G: '#a46a3b', // mid gold trim
      Y: '#e7b06c', // bright gold highlight
      y: '#fef08a', // gold specular pixel
      W: '#dc2626', // crimson saltire emblem on pauldron
      w: '#991b1b', // shaded crimson emblem
      R: '#ff3b30', // blazing furnace-red helmet eye & wax seal
      r: '#b91c1c', // deep red shadow
      P: '#e7dcc5', // purity seal parchment
      p: '#b8aa90', // parchment shadow
      s: '#16171b', // dark steel joint / vent
      S: '#2e3138', // mid gunmetal steel
      c: '#64748b', // bright steel vent / vox grille
      C: '#cbd5e1', // steel glint
    };
  }

  // Ultramarines / Imperial Champion: Deep 4-tone cobalt ceramite, gleaming antique gold, stark white tactical insignia
  return {
    K: '#000000', // pitch black outline & internal plate seam
    D: '#0c1f4e', // deepest cobalt shadow
    B: '#1c336b', // dark royal blue
    M: '#2d4d96', // mid Ultramarine blue
    L: '#4c74cc', // bright cobalt highlight
    H: '#8fa9e8', // crisp top specular glint
    g: '#633a04', // dark antique gold
    G: '#a46a3b', // mid gold trim
    Y: '#e7b06c', // bright gold highlight
    y: '#fef08a', // gold specular pixel
    W: '#eef6f8', // crisp tactical white pauldron badge
    w: '#b8cdd6', // shaded pauldron white
    R: '#ef4444', // fierce crimson helmet visor & purity seal
    r: '#991b1b', // deep crimson shadow
    P: '#ebe0ca', // purity seal parchment
    p: '#baa98c', // parchment shadow
    s: '#16171b', // dark armored undersuit / joint
    S: '#31353d', // mid gunmetal steel
    c: '#6d788a', // bright steel vent / vox grille
    C: '#d6e0ec', // steel glint
  };
}

// ============================================================================
// UPPER BODY (MK.VII JUMP PACK TWIN THRUSTERS, HELMET, PAULDRONS, AQUILA, BELT)
// 36 columns wide x 26 rows tall (stamped at offsetX = 1, offsetY = 2)
// ============================================================================
const MARINE_UPPER_BODY_BASE: string[] = [
  '...KKKKK.......KKKKKKK..............', // 0  Jump Pack intake + helmet top
  '..KSccCSK....KKMLLHLLMK.............', // 1  twin Jump Pack turbine + dome
  '.KScCccCSK..KMLLHHHLLMBK............', // 2  Jump Pack housing + glossy dome
  '.KSSsGYsSKKKMLLMMLLMMMDBK...........', // 3  gold wing trim + helmet brow
  '.KSssGGssKKKMMKKRKKRKKMBK...........', // 4  thruster nozzle + crimson eyes!
  '..KKsSSKKgGYKBMDRKDRKMBDK...........', // 5  gold pauldron arch + eyes
  '...KKsKgGYYyKDBscCcscBDKKK..........', // 6  steel vox grille + rear rim
  '..KgGGGYyYGGKDDsccccsDDKGGK.........', // 7  gold rim + collar + back shoulder
  '.KgGYYKWWWKGGKDDssssDDKGYyGK........', // 8  front pauldron + white emblem
  '.KgYKWWWWWWKGGKBMLLMBKGMMMBK........', // 9  bold white tactical badge + chest
  'KgGKWWMDDMWWKGKMgGGgMKBMLLMBK.......', // 10 pauldron emblem + gold Aquila
  'KgKWWWMDDMWWWKGMGYYGMKBMLLMBK.......', // 11 chest Aquila wings + right arm
  'KgKWWWMMMMWWWKGMgYYgMKBMMMMDK.......', // 12 Aquila centerpiece
  'KgKWWWMDDMWWWKGBMgGMBKDDMMBDK.......', // 13 lower pauldron emblem + rib armor
  'KgGKWWMMMMWWKGKDDMMBDKDDMMBDK.......', // 14 lower pauldron + torso
  '.KgYKWWWWWwKGGKKDDDDKKDDMBDK........', // 15 gold lower pauldron trim
  '.KgGGKWWWWKGGgKssMMssKKDMBK.........', // 16 armored waist seam
  '..KgGGGGGGggKKsBMMMMBsKKBK..........', // 17 pauldron bottom edge + gauntlet
  '...KKKKKKKKKBMLLMMMMLLBKK...........', // 18 braced armored forearms
  '....KDBMMBBMMLLMMssMMLLMBK..........', // 19 belt + armored arms
  '....KDDMMBBBggggGYYGggggK...........', // 20 heavy gold-trimmed belt & buckle
  '...KRrKDDMBKgssGYyYGssgKK...........', // 21 crimson purity seal + gold skull buckle
  '...KRrKKDDMKssKgggggKssK............', // 22 purity seal wax + hip undersuit
  '...KPPK.KDDMMMMMKKMMMMMDK...........', // 23 parchment ribbon + armored codpiece
  '...KPpK..KDBMMMDKKDMMMBDK...........', // 24 fluttering seal + upper thighs
  '...KpK...KDDMMBDKKDBMMDDK...........', // 25 upper armored thighs
];

// Death Company Black Rage front pauldron patch (crimson X saltire)
const BLACK_RAGE_PAULDRON_PATCH: string[] = [
  '......KWWWwK........................', // y=8
  '.....KWWKKWWK.......................', // y=9
  '....KBBWWKWWBK......................', // y=10
  '....KBBBWWWBKK......................', // y=11
  '....KBBBWWWBKK......................', // y=12
  '....KBBWWKWWBK......................', // y=13
  '.....KWWKKWWK.......................', // y=14
  '......KWWWwK........................', // y=15
];

// ============================================================================
// FULL ARMORED MK.VII LEGS, GOLD-STUD KNEE-GUARDS, FLARED GREAVES & BOOTS!
// 4-FRAME HEROIC MARCH CYCLE + AIRBORNE JUMP PACK LEAP POSE
// ============================================================================

// Frame 0: Heroic braced stance (both full armored legs & heavy boots firmly planted)
const MARINE_LEGS_F0: string[] = [
  '........KDDMBBDKKDBBMDDK............', // 26 thighs
  '........KDBMLGDKsKDGMBDK............', // 27 knee-guard tops with gold stud
  '........KDBLYLDKsKDLYBDK............', // 28 rounded Mk.VII knee-caps with gold glint!
  '........KDDMBBDKKDBBMDDK............', // 29 knee bottom seam
  '.......KDDMMBBDKKDBBMMDDK...........', // 30 upper flared greaves (shins)
  '.......KDBMLMBDKKDBMLMBDK...........', // 31 armored greave front highlight
  '.......KDBMLMBDKKDBMLMBDK...........', // 32 armored greave mid
  '......KDDMMBMBDKKDBMBMMDDK..........', // 33 flared lower greave bell
  '......KDBMLMMBDKKDBMMMLBDK..........', // 34 ankle armor plate
  '.....KDDMMBMMBDKKDBMMBMMDDK.........', // 35 heavy sabaton boot top
  '.....KDBMMBMMBDKKDBMMBMMBDK.........', // 36 armored boot body
  '.....KSScSSMMDDKKDDMMSScSSK.........', // 37 reinforced steel toe-caps
  '.....KKKKKKKKKK..KKKKKKKKKK.........', // 38 thick armored boot soles
];

// Frame 1: Right leg striding boldly forward, left leg pushing back (foot lifted)
const MARINE_LEGS_F1: string[] = [
  '.......KDDMMBDKKKDBMMDDK............', // 26
  '......KDBMLGBDKsKKDGMBDK............', // 27
  '......KDBLYLDKssKKDLYMBDK...........', // 28
  '......KDDMBBDK..KKDBBMDDK...........', // 29
  '.....KDDMMBBDK...KDBBMMDDK..........', // 30
  '.....KDBMLMBDK....KDBMLMBDK.........', // 31
  '....KDDMMBMBDK....KDBMLMBDK.........', // 32
  '....KDBMLMMBDK.....KDBBMMDDK........', // 33
  '....KSScSMMBDK.....KDBMMMLBDK.......', // 34 back boot lifting
  '....KKKKKKKKK......KDBMMBMMDDK......', // 35 front boot planting!
  '...................KSScSSMMBDK......', // 36 steel toe-cap
  '...................KKKKKKKKKKK......', // 37 planted front sole
  '....................................', // 38
];

// Frame 2: Mid-stride passing (tight heroic drive)
const MARINE_LEGS_F2: string[] = [
  '........KDDMMBKKKKBMMDDK............', // 26
  '........KDBMLGBKKBGMMBDK............', // 27
  '........KDBLYLDKKDLYMBDK............', // 28
  '........KDDMMBDKKDBMMDDK............', // 29
  '........KDBMLBDKKDBMLBDK............', // 30
  '.......KDDMMBBDKKDBBMMDDK...........', // 31
  '.......KDBMLMBDKKDBMLMBDK...........', // 32
  '.......KDDMMBBDKKDBBMMDDK...........', // 33
  '.......KDBMLMBDKKDBMLMBDK...........', // 34
  '......KDDMMBMBDKKDBMBMMDDK..........', // 35
  '......KSScSMMBDKKDBMMSScSK..........', // 36
  '......KKKKKKKKK..KKKKKKKKK..........', // 37
  '....................................', // 38
];

// Frame 3: Left leg striding forward, right leg pushing off behind
const MARINE_LEGS_F3: string[] = [
  '........KDDMBDKKKDBMMDDK............', // 26
  '.......KDBMLGDKsKKDGMBDK............', // 27
  '.......KDBLYLDKssKDLYBDK............', // 28
  '.......KDDMBBDK..KDBBMDDK...........', // 29
  '......KDDMMBBDK...KDBBMMDDK.........', // 30
  '......KDBMLMBDK....KDBMLMBDK........', // 31
  '......KDBMLMBDK....KDDMMBMBDK.......', // 32
  '.....KDDMMBMBDK.....KDBMLMMBDK......', // 33
  '.....KDBMLMMBDK.....KSScSMMBDK......', // 34 right boot lifting behind
  '....KDDMMBMMBDK.....KKKKKKKKK.......', // 35 left boot planting forward!
  '....KSScSSMMBDK.....................', // 36
  '....KKKKKKKKKKK.....................', // 37
  '....................................', // 38
];

// Airborne Jump Pack Leap Pose: dynamic tucked-forward power-armor assault drop!
const MARINE_LEGS_AIR: string[] = [
  '.......KDDMMBDKKKDBMMDDK............', // 26
  '......KDBMLGBDKsKKDGMBDK............', // 27
  '.....KDBLYLBDKssKKDLYMBDK...........', // 28 knees angled forward for assault leap
  '.....KDDMMBBDK...KDBBMMDDK..........', // 29
  '....KDBMLMBDK.....KDBMLMBDK.........', // 30
  '....KDDMMBMBDK....KDBMLMMBDK........', // 31
  '...KDBMLMMBDK.....KSScSMMBDK........', // 32 boots poised to slam!
  '...KSScSMMBDK.....KKKKKKKKKK........', // 33
  '...KKKKKKKKK........................', // 34
  '....................................', // 35
  '....................................', // 36
  '....................................', // 37
  '....................................', // 38
];

const LEG_FRAMES = [MARINE_LEGS_F0, MARINE_LEGS_F1, MARINE_LEGS_F2, MARINE_LEGS_F3];

/**
 * Bakes our original, complete 38x42 full-body Space Marine pixel sprite (4-frame march + airborne Jump Pack leap!)
 */
export function getSpaceMarineBodySprite(
  _primaryColor: string,
  _trimColor: string,
  blackRage: boolean,
  strideFrame: 0 | 1 | 2 | 3,
  airborne = false
): BakedSprite {
  const key = `marine_v5_fullbody_${blackRage ? 'rage' : 'ultra'}_${airborne ? 'air' : `f${strideFrame}`}`;
  return spriteLoader.getOrBake(key, () => {
    const pc = new PixelCanvas(38, 42);
    const pal = getMarinePalette(blackRage);
    const bodyShiftY = airborne ? -1 : strideFrame === 1 || strideFrame === 3 ? -1 : 0;

    // 1. Stamp full armored Mk.VII legs, knee guards, flared greaves & heavy boots
    pc.stampMatrix(airborne ? MARINE_LEGS_AIR : LEG_FRAMES[strideFrame], pal, 1, 27);

    // 2. Stamp heroic upper body (Jump Pack, helmet, gold-trimmed pauldron, Aquila chest, belt, purity seal)
    pc.stampMatrix(MARINE_UPPER_BODY_BASE, pal, 1, 2 + bodyShiftY);

    if (blackRage) {
      pc.stampMatrix(BLACK_RAGE_PAULDRON_PATCH, pal, 1, 10 + bodyShiftY);
    }

    // Crisp outer outline guarantees zero gaps
    pc.applyOutline('#000000');
    return {
      pixelCanvas: pc,
      anchorX: 16,
      anchorY: 40,
      nativeFacing: 'right',
    };
  });
}

/** Crisp 2-frame pixel rocket thruster flame plume for Mk.VII Jump Pack Dash */
export function getJumpPackFlameSprite(frame: 0 | 1): BakedSprite {
  return spriteLoader.getOrBake(`vfx_v5_jumppack_flame_f${frame}`, () => {
    const pc = new PixelCanvas(18, 22);
    const ext = frame === 0 ? 0 : 2;
    // Outer deep crimson-orange flame jet
    pc.poly(
      [
        [9, 1],
        [15, 6],
        [12, 13],
        [6, 20 - ext],
        [3, 12],
        [4, 5],
      ],
      '#dc2626'
    );
    // Mid bright orange flame
    pc.poly(
      [
        [9, 2],
        [13, 6],
        [10, 12],
        [6, 17 - ext],
        [5, 9],
      ],
      '#f97316'
    );
    // Golden-white thruster core
    pc.poly(
      [
        [9, 3],
        [11, 6],
        [8, 12 - Math.floor(ext / 2)],
        [7, 6],
      ],
      '#fde047'
    );
    pc.rect(8, 3, 2, 4, '#fffbeb');
    pc.applyOutline('#000000');
    return { pixelCanvas: pc, anchorX: 10, anchorY: 2, nativeFacing: 'right' };
  });
}

// ============================================================================
// HAND-PIXELED MK.VB GODWYN BOLTER (32x16)
// ============================================================================
const BOLTER_MATRIX: string[] = [
  '.............KKKKKKKKKKKKKK.........',
  '.......KKKKKKcCcCcCcCcCcCcKKK.......',
  '......KBMLLBKSSSSSSSSSSSSSSSKKK.....',
  '......KBMMMBKSScSSGYYGGSSSSSSccK....',
  '......KDDMMBKSsSSGYyYGGSSsSSSssK....',
  '.......KKKKKKSSsSSGGGGSSSssSSccK....',
  '.............KsssssssssSSSSSSKK.....',
  '.............KKKssssKKKssKKKK.......',
  '...............KssSK..KssK..........',
  '...............KsSSK................',
  '................KSSK................',
  '................KKKK................',
];

/** High-craft hand-pixeled Mk.Vb Godwyn Bolter with gunmetal vents, gold Aquila & sickle mag */
export function getBolterSprite(): BakedSprite {
  return spriteLoader.getOrBake('weapon_v4_bolter', () => {
    const pc = new PixelCanvas(37, 14);
    pc.stampMatrix(
      BOLTER_MATRIX,
      {
        K: '#000000',
        D: '#0c1f4e',
        B: '#1c336b',
        M: '#2d4d96',
        L: '#4c74cc',
        s: '#16171b',
        S: '#2e3138',
        c: '#8b97ab',
        C: '#e0eef1',
        G: '#a46a3b',
        Y: '#e7b06c',
        y: '#fef08a',
      },
      0,
      1
    );
    pc.applyOutline('#000000');
    return { pixelCanvas: pc, anchorX: 10, anchorY: 6, nativeFacing: 'right' };
  });
}

// ============================================================================
// HAND-PIXELED MK.IV CHAINSWORD (38x15, 2-FRAME SPINNING SAW TEETH)
// ============================================================================
export function getChainswordSprite(toothFrame: 0 | 1): BakedSprite {
  return spriteLoader.getOrBake(`weapon_v4_chainsword_f${toothFrame}`, () => {
    const pc = new PixelCanvas(38, 15);
    const pal: Record<string, string> = {
      K: '#000000',
      D: '#0c1f4e',
      B: '#1c336b',
      M: '#2d4d96',
      L: '#4c74cc',
      g: '#633a04',
      G: '#a46a3b',
      Y: '#e7b06c',
      y: '#fef08a',
      s: '#16171b',
      S: '#2e3138',
      c: '#94a3b8',
      C: '#f1f5f9',
      R: '#dc2626',
    };

    const rows = [
      '......KKKK..........................',
      '......KGYGK.........................',
      '......KGyYKKKKKKKKKKKKKKKKKKKKK.....',
      '.KKKKKKGYYGYYYYYYYYYYYYYYYYYYyGK....',
      'KSSssKKGYYGMLLLLLLLLLLLLLLLLLMGYK...',
      'KSccSKKGYYGMMBMMMBMMMBMMMBMMBMGGYK..',
      'KSSssKKGYYGMDsYDsYDsYDsYDsYDsMDGYK..',
      '.KKKKKKGYYGDDDDDDDDDDDDDDDDDDDGK....',
      '......KGyYKKKKKKKKKKKKKKKKKKKK......',
      '......KGYGK.........................',
      '......KKKK..........................',
    ];
    pc.stampMatrix(rows, pal, 0, 1);

    // Animated spinning monomolecular saw teeth along bottom cutting edge
    for (let x = 11 + toothFrame * 2; x <= 30; x += 4) {
      pc.rect(x, 10, 2, 3, '#94a3b8');
      pc.px(x, 12, '#ffffff');
      pc.px(x + 1, 10, '#334155');
    }

    pc.applyOutline('#000000');
    return { pixelCanvas: pc, anchorX: 6, anchorY: 6, nativeFacing: 'right' };
  });
}

/** Crisp multi-layer spiky fiery Bolter muzzle burst */
export function getMuzzleFlashSprite(): BakedSprite {
  return spriteLoader.getOrBake('vfx_v4_muzzle_flash', () => {
    const pc = new PixelCanvas(24, 18);
    pc.poly(
      [
        [1, 9],
        [9, 2],
        [8, 6],
        [22, 9],
        [8, 12],
        [9, 16],
      ],
      '#dc2626'
    );
    pc.poly(
      [
        [2, 9],
        [8, 4],
        [7, 7],
        [19, 9],
        [7, 11],
        [8, 14],
      ],
      '#f97316'
    );
    pc.poly(
      [
        [2, 9],
        [7, 6],
        [14, 9],
        [7, 12],
      ],
      '#facc15'
    );
    pc.rect(2, 8, 7, 2, '#fffbeb');
    return { pixelCanvas: pc, anchorX: 1, anchorY: 9, nativeFacing: 'right' };
  });
}
