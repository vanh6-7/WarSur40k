import {
  CharacterConfig,
  ComputedPlayerStats,
  SkillTreeConfig,
  WeaponConfig,
} from '../types/game';

export function computePlayerStats(
  character: CharacterConfig,
  weapon: WeaponConfig,
  tree: SkillTreeConfig,
  allocatedNodeIds: Set<string>
): ComputedPlayerStats {
  let damagePct = 0;
  let attackSpeedPct = 0;
  let moveSpeedPct = 0;
  let firingMoveSpeedPct = 0;
  let maxHpFlat = 0;
  let maxHpPct = 0;
  let armorFlat = 0;
  let pickupRadiusPct = 0;
  let xpGainPct = 0;
  let critChanceFlat = 0;
  let critDamagePct = 0;
  let knockbackPct = 0;
  let hpRegenPerSec = 0;

  // Bolter mechanics
  let projectileCountFlat = 0;
  let projectileSpeedPct = 0;
  let rangePct = 0;
  let pierceFlat = 0;
  let ricochetFlat = 0;
  let explosionRadiusPct = 0;
  let splitShot = false;
  let overwatchSalvo = false;
  let auspexLaser = false;
  let vengeancePlasma = false;
  let dragonfireTrail = false;
  let hellfireAcid = false;
  let clusterDetonation = false;
  let meltaEvery4 = false;
  let orbitalStrikeLevel = 0;
  let servoSkullCount = 0;
  let tarantulaTurret = false;
  let ironHaloAura = false;
  let bannerOfMacragge = false;
  let summonDamagePct = 0;
  let summonCooldownPct = 0;
  let rosariusShieldFlat = 0;
  let flashbangPlating = false;
  let aegisRetaliation = false;
  let jumpPackThruster = false;
  let siegeMortarKeystone = false;
  let heavyBolterKeystone = false;
  let chapterMasterKeystone = false;
  let dreadnoughtKeystone = false;

  // Chainsword mechanics
  let cleaveArcPct = 0;
  let bleedDpsPct = 0;
  let guaranteedBleed = false;
  let arterialRupture = false;
  let sanguineTrail = false;
  let crimsonTether = false;
  let exsanguinateExecute = false;
  let redThirstLifesteal = false;
  let whirlwindEvery3 = false;
  let sonicSawWave = false;
  let twinFangEcho = false;
  let cycloneVortex = false;
  let chainLightningTeeth = false;
  let meteorSlamLevel = 0;
  let jetExhaustFire = false;
  let fragGrenadeCount = 0;
  let orbitingBladesCount = 0;
  let momentumFrenzy = false;
  let thornsShockwave = false;
  let goldenHaloWard = false;
  let consecratedGround = false;
  let lastStandFury = false;
  let bloodChaliceDrops = false;
  let blackRageKeystone = false;
  let evisceratorKeystone = false;
  let angelOfWrathKeystone = false;
  let deathCompanyKeystone = false;

  for (const node of tree.nodes) {
    if (!allocatedNodeIds.has(node.id)) continue;
    const m = node.modifiers;
    if (m.damagePct) damagePct += m.damagePct;
    if (m.attackSpeedPct) attackSpeedPct += m.attackSpeedPct;
    if (m.moveSpeedPct) moveSpeedPct += m.moveSpeedPct;
    if (m.firingMoveSpeedPct) firingMoveSpeedPct += m.firingMoveSpeedPct;
    if (m.maxHpFlat) maxHpFlat += m.maxHpFlat;
    if (m.maxHpPct) maxHpPct += m.maxHpPct;
    if (m.armorFlat) armorFlat += m.armorFlat;
    if (m.pickupRadiusPct) pickupRadiusPct += m.pickupRadiusPct;
    if (m.xpGainPct) xpGainPct += m.xpGainPct;
    if (m.critChanceFlat) critChanceFlat += m.critChanceFlat;
    if (m.critDamagePct) critDamagePct += m.critDamagePct;
    if (m.knockbackPct) knockbackPct += m.knockbackPct;
    if (m.hpRegenPerSec) hpRegenPerSec += m.hpRegenPerSec;

    // Bolter
    if (m.projectileCountFlat) projectileCountFlat += m.projectileCountFlat;
    if (m.projectileSpeedPct) projectileSpeedPct += m.projectileSpeedPct;
    if (m.rangePct) rangePct += m.rangePct;
    if (m.pierceFlat) pierceFlat += m.pierceFlat;
    if (m.ricochetFlat) ricochetFlat += m.ricochetFlat;
    if (m.explosionRadiusPct) explosionRadiusPct += m.explosionRadiusPct;
    if (m.splitShot) splitShot = true;
    if (m.overwatchSalvo) overwatchSalvo = true;
    if (m.auspexLaser) auspexLaser = true;
    if (m.vengeancePlasma) vengeancePlasma = true;
    if (m.dragonfireTrail) dragonfireTrail = true;
    if (m.hellfireAcid) hellfireAcid = true;
    if (m.clusterDetonation) clusterDetonation = true;
    if (m.meltaEvery4) meltaEvery4 = true;
    if (m.orbitalStrikeLevel) orbitalStrikeLevel += m.orbitalStrikeLevel;
    if (m.servoSkullCount) servoSkullCount += m.servoSkullCount;
    if (m.tarantulaTurret) tarantulaTurret = true;
    if (m.ironHaloAura) ironHaloAura = true;
    if (m.bannerOfMacragge) bannerOfMacragge = true;
    if (m.summonDamagePct) summonDamagePct += m.summonDamagePct;
    if (m.summonCooldownPct) summonCooldownPct += m.summonCooldownPct;
    if (m.rosariusShieldFlat) rosariusShieldFlat += m.rosariusShieldFlat;
    if (m.flashbangPlating) flashbangPlating = true;
    if (m.aegisRetaliation) aegisRetaliation = true;
    if (m.jumpPackThruster) jumpPackThruster = true;
    if (m.siegeMortarKeystone) siegeMortarKeystone = true;
    if (m.heavyBolterKeystone) heavyBolterKeystone = true;
    if (m.chapterMasterKeystone) chapterMasterKeystone = true;
    if (m.dreadnoughtKeystone) dreadnoughtKeystone = true;

    // Chainsword
    if (m.cleaveArcPct) cleaveArcPct += m.cleaveArcPct;
    if (m.bleedDpsPct) bleedDpsPct += m.bleedDpsPct;
    if (m.guaranteedBleed) guaranteedBleed = true;
    if (m.arterialRupture) arterialRupture = true;
    if (m.sanguineTrail) sanguineTrail = true;
    if (m.crimsonTether) crimsonTether = true;
    if (m.exsanguinateExecute) exsanguinateExecute = true;
    if (m.redThirstLifesteal) redThirstLifesteal = true;
    if (m.whirlwindEvery3) whirlwindEvery3 = true;
    if (m.sonicSawWave) sonicSawWave = true;
    if (m.twinFangEcho) twinFangEcho = true;
    if (m.cycloneVortex) cycloneVortex = true;
    if (m.chainLightningTeeth) chainLightningTeeth = true;
    if (m.meteorSlamLevel) meteorSlamLevel += m.meteorSlamLevel;
    if (m.jetExhaustFire) jetExhaustFire = true;
    if (m.fragGrenadeCount) fragGrenadeCount += m.fragGrenadeCount;
    if (m.orbitingBladesCount) orbitingBladesCount += m.orbitingBladesCount;
    if (m.momentumFrenzy) momentumFrenzy = true;
    if (m.thornsShockwave) thornsShockwave = true;
    if (m.goldenHaloWard) goldenHaloWard = true;
    if (m.consecratedGround) consecratedGround = true;
    if (m.lastStandFury) lastStandFury = true;
    if (m.bloodChaliceDrops) bloodChaliceDrops = true;
    if (m.blackRageKeystone) blackRageKeystone = true;
    if (m.evisceratorKeystone) evisceratorKeystone = true;
    if (m.angelOfWrathKeystone) angelOfWrathKeystone = true;
    if (m.deathCompanyKeystone) deathCompanyKeystone = true;
  }

  const maxHp = Math.max(
    45,
    Math.round((character.baseStats.maxHp + maxHpFlat) * Math.max(0.4, 1 + maxHpPct))
  );

  return {
    maxHp,
    moveSpeed: character.baseStats.moveSpeed * Math.max(0.55, 1 + moveSpeedPct),
    firingMoveSpeedMultiplier: Math.max(0.55, 1 + firingMoveSpeedPct),
    armor: character.baseStats.armor + armorFlat,
    pickupRadius: character.baseStats.pickupRadius * (1 + pickupRadiusPct),
    xpMultiplier: 1 + xpGainPct,
    critChance: Math.min(0.88, character.baseStats.critChance + critChanceFlat),
    critMultiplier: character.baseStats.critMultiplier + critDamagePct,
    damage: Math.max(6, weapon.baseDamage * Math.max(0.35, 1 + damagePct)),
    attacksPerSecond: Math.max(0.45, weapon.attacksPerSecond * Math.max(0.35, 1 + attackSpeedPct)),
    range: weapon.range * (1 + rangePct),
    knockback: weapon.knockback * (1 + knockbackPct) * (evisceratorKeystone ? 1.65 : 1),
    hpRegenPerSec,

    projectileCount: 1 + projectileCountFlat,
    projectileSpeed: (weapon.projectileSpeed ?? 600) * (1 + projectileSpeedPct),
    pierce: pierceFlat,
    ricochet: ricochetFlat,
    explosionRadius: (weapon.explosionRadius ?? 0) * (1 + explosionRadiusPct),
    splitShot,
    overwatchSalvo,
    auspexLaser,
    vengeancePlasma,
    dragonfireTrail,
    hellfireAcid,
    clusterDetonation,
    meltaEvery4,
    orbitalStrikeLevel,
    servoSkullCount,
    tarantulaTurret,
    ironHaloAura,
    bannerOfMacragge,
    summonDamageMult: 1 + summonDamagePct,
    summonCooldownMult: 1 / (1 + summonCooldownPct),
    rosariusShieldMax: rosariusShieldFlat,
    flashbangPlating,
    aegisRetaliation,
    jumpPackThruster,
    siegeMortarKeystone,
    heavyBolterKeystone,
    chapterMasterKeystone,
    dreadnoughtKeystone,

    cleaveArcRad: Math.min(
      Math.PI * 1.55,
      (weapon.cleaveArcRad ?? Math.PI * 0.7) * (1 + cleaveArcPct)
    ),
    bleedDps: (weapon.bleedDps ?? 0) * (1 + bleedDpsPct),
    guaranteedBleed,
    arterialRupture,
    sanguineTrail,
    crimsonTether,
    exsanguinateExecute,
    redThirstLifesteal,
    whirlwindEvery3,
    sonicSawWave,
    twinFangEcho,
    cycloneVortex,
    chainLightningTeeth,
    meteorSlamLevel,
    jetExhaustFire,
    fragGrenadeCount,
    orbitingBladesCount,
    momentumFrenzy,
    thornsShockwave,
    goldenHaloWard,
    consecratedGround,
    lastStandFury,
    bloodChaliceDrops,
    blackRageKeystone,
    evisceratorKeystone,
    angelOfWrathKeystone,
    deathCompanyKeystone,
  };
}
