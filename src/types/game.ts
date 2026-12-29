export type ScreenState =
  | 'LOADOUT'
  | 'PLAYING'
  | 'PAUSED'
  | 'SKILL_TREE'
  | 'VICTORY'
  | 'DEFEAT';

export type MapId =
  | 'devastation_of_baal'
  | 'battle_for_macragge'
  | 'fall_of_cadia'
  | 'second_war_armageddon';

export type CharacterId = 'space_marine' | 'adepta_sororitas';
export type WeaponId = 'bolter' | 'chainsword' | 'heavy_flamer' | 'eviscerator';

export type FactionMechanic = 'hive_adaptation' | 'warp_corruption' | 'waaagh_escalation';
export type HivePalette = 'leviathan' | 'behemoth';
export type TerrainStyle = 'baal_desert' | 'macragge_polar' | 'cadia_ruins' | 'armageddon_ash';
export type ActNumber = 1 | 2 | 3 | 4;
export type PacingMode = 'standard' | 'blitz';

export type EnemyKind =
  | 'hormagaunt'
  | 'termagant'
  | 'genestealer'
  | 'tyranid_warrior'
  | 'tyranid_prime'
  | 'carnifex_guard'
  | 'carnifex'
  | 'hive_tyrant';

export type DamageGroup =
  | 'ballistic'
  | 'explosive_fire'
  | 'melee_bleed'
  | 'crit_lightning'
  | 'summon_orbital';

export type MutationId =
  | 'chitinous_hardening'
  | 'blast_absorbing_carapace'
  | 'acidic_hemolymph'
  | 'synaptic_reflexes'
  | 'adrenal_glands'
  | 'regenerative_sacs'
  | 'spore_burst'
  | 'apex_synapse_brood';

export interface ActiveMutationInfo {
  id: MutationId;
  name: string;
  shortLabel: string;
  category: 'counter' | 'escalation';
  description: string;
  effectTag: string;
  color: string;
  activatedAtSec: number;
}

export interface MutationBannerInfo {
  title: string;
  subtitle: string;
  category: 'counter' | 'escalation';
  color: string;
}

export interface BossBannerInfo {
  title: string;
  subtitle: string;
  tier: 'mini' | 'apex' | 'phase2';
  color: string;
}

export type SkillNodeTier = 'origin' | 'minor' | 'notable' | 'keystone';

export type SkillIconName =
  | 'skull'
  | 'bolter'
  | 'chainsword'
  | 'flame'
  | 'explosion'
  | 'ricochet'
  | 'speed'
  | 'shield'
  | 'blood'
  | 'crosshair'
  | 'whirlwind'
  | 'wave'
  | 'magnet'
  | 'crown'
  | 'orbital'
  | 'servoskull'
  | 'turret'
  | 'lightning'
  | 'aura'
  | 'grenade'
  | 'jumppack';

export interface MapTheme {
  groundBase: string;
  groundAlt: string;
  crackColor: string;
  ruinStone: string;
  ruinHighlight: string;
  ambientGlow: string;
  accentColor: string;
}

export interface WaveDefinition {
  waveNumber: number;
  actNumber: ActNumber;
  actTitle: string;
  title: string;
  startTimeSec: number;
  spawnIntervalSec: number;
  maxEnemies: number;
  weights: Partial<Record<EnemyKind, number>>;
  miniBossSpawn?: EnemyKind;
  miniBossName?: string;
  bossSpawn?: EnemyKind;
  shadowInTheWarp?: boolean;
}

export interface MapConfig {
  id: MapId;
  name: string;
  era: string;
  sector: string;
  factionLabel: string;
  factionMechanic: FactionMechanic;
  hivePalette: HivePalette;
  terrainStyle: TerrainStyle;
  playable: boolean;
  description: string;
  enemyRoster: string[];
  bossName: string;
  victoryTitle: string;
  victorySubtitle: string;
  durationSec: number;
  maxMutations: number;
  mutationIntervalSec: number;
  hasSporeCrash?: boolean;
  hasPolarSquall?: boolean;
  hasShadowInTheWarp?: boolean;
  theme: MapTheme;
  waves: WaveDefinition[];
}

export interface CharacterBaseStats {
  maxHp: number;
  moveSpeed: number;
  armor: number;
  pickupRadius: number;
  critChance: number;
  critMultiplier: number;
}

export interface CharacterConfig {
  id: CharacterId;
  name: string;
  title: string;
  chapter: string;
  playable: boolean;
  lore: string;
  weapons: WeaponId[];
  primaryColor: string;
  trimColor: string;
  baseStats: CharacterBaseStats;
}

export interface WeaponConfig {
  id: WeaponId;
  characterId: CharacterId;
  name: string;
  subtitle: string;
  archetype: 'ranged' | 'melee';
  playable: boolean;
  description: string;
  playstyleSummary: string;
  baseDamage: number;
  attacksPerSecond: number;
  range: number;
  projectileSpeed?: number;
  explosionRadius?: number;
  cleaveArcRad?: number;
  bleedDps?: number;
  knockback: number;
}

export interface SkillNodeModifiers {
  // Core universal attributes
  damagePct?: number;
  attackSpeedPct?: number;
  moveSpeedPct?: number;
  firingMoveSpeedPct?: number;
  maxHpFlat?: number;
  maxHpPct?: number;
  armorFlat?: number;
  pickupRadiusPct?: number;
  xpGainPct?: number;
  critChanceFlat?: number;
  critDamagePct?: number;
  knockbackPct?: number;
  hpRegenPerSec?: number;

  // === BOLTER BRANCHES (Kraken / Explosives / Command / Ceramite) ===
  projectileCountFlat?: number;
  projectileSpeedPct?: number;
  rangePct?: number;
  pierceFlat?: number;
  ricochetFlat?: number;
  explosionRadiusPct?: number;
  splitShot?: boolean;
  overwatchSalvo?: boolean;
  auspexLaser?: boolean;
  vengeancePlasma?: boolean;
  dragonfireTrail?: boolean;
  hellfireAcid?: boolean;
  clusterDetonation?: boolean;
  meltaEvery4?: boolean;
  orbitalStrikeLevel?: number;
  servoSkullCount?: number;
  tarantulaTurret?: boolean;
  ironHaloAura?: boolean;
  bannerOfMacragge?: boolean;
  summonDamagePct?: number;
  summonCooldownPct?: number;
  rosariusShieldFlat?: number;
  flashbangPlating?: boolean;
  aegisRetaliation?: boolean;
  jumpPackThruster?: boolean;
  // Bolter Keystones
  heavyBolterKeystone?: boolean;
  siegeMortarKeystone?: boolean;
  chapterMasterKeystone?: boolean;
  dreadnoughtKeystone?: boolean;

  // === CHAINSWORD BRANCHES (Hemorrhage / Tempest / Assault / Martyr) ===
  cleaveArcPct?: number;
  bleedDpsPct?: number;
  guaranteedBleed?: boolean;
  arterialRupture?: boolean;
  sanguineTrail?: boolean;
  crimsonTether?: boolean;
  exsanguinateExecute?: boolean;
  redThirstLifesteal?: boolean;
  whirlwindEvery3?: boolean;
  sonicSawWave?: boolean;
  twinFangEcho?: boolean;
  cycloneVortex?: boolean;
  chainLightningTeeth?: boolean;
  meteorSlamLevel?: number;
  jetExhaustFire?: boolean;
  fragGrenadeCount?: number;
  orbitingBladesCount?: number;
  momentumFrenzy?: boolean;
  thornsShockwave?: boolean;
  goldenHaloWard?: boolean;
  consecratedGround?: boolean;
  lastStandFury?: boolean;
  bloodChaliceDrops?: boolean;
  // Chainsword Keystones
  blackRageKeystone?: boolean;
  evisceratorKeystone?: boolean;
  angelOfWrathKeystone?: boolean;
  deathCompanyKeystone?: boolean;
}

export interface SkillNode {
  id: string;
  name: string;
  tier: SkillNodeTier;
  branch: string;
  x: number;
  y: number;
  connections: string[];
  exclusiveGroup?: string;
  exclusiveLabel?: string;
  hasVisualEffect?: boolean;
  description: string;
  drawback?: string;
  statSummary: string[];
  icon: SkillIconName;
  modifiers: SkillNodeModifiers;
}

export interface SkillTreeBranchMeta {
  id: string;
  name: string;
  color: string;
  focusX: number;
  focusY: number;
}

export interface SkillTreeConfig {
  id: string;
  characterId: CharacterId;
  weaponId: WeaponId;
  title: string;
  subtitle: string;
  originNodeId: string;
  branches: SkillTreeBranchMeta[];
  nodes: SkillNode[];
}

export interface ComputedPlayerStats {
  maxHp: number;
  moveSpeed: number;
  firingMoveSpeedMultiplier: number;
  armor: number;
  pickupRadius: number;
  xpMultiplier: number;
  critChance: number;
  critMultiplier: number;
  damage: number;
  attacksPerSecond: number;
  range: number;
  knockback: number;
  hpRegenPerSec: number;

  // Bolter
  projectileCount: number;
  projectileSpeed: number;
  pierce: number;
  ricochet: number;
  explosionRadius: number;
  splitShot: boolean;
  overwatchSalvo: boolean;
  auspexLaser: boolean;
  vengeancePlasma: boolean;
  dragonfireTrail: boolean;
  hellfireAcid: boolean;
  clusterDetonation: boolean;
  meltaEvery4: boolean;
  orbitalStrikeLevel: number;
  servoSkullCount: number;
  tarantulaTurret: boolean;
  ironHaloAura: boolean;
  bannerOfMacragge: boolean;
  summonDamageMult: number;
  summonCooldownMult: number;
  rosariusShieldMax: number;
  flashbangPlating: boolean;
  aegisRetaliation: boolean;
  jumpPackThruster: boolean;
  siegeMortarKeystone: boolean;
  heavyBolterKeystone: boolean;
  chapterMasterKeystone: boolean;
  dreadnoughtKeystone: boolean;

  // Chainsword
  cleaveArcRad: number;
  bleedDps: number;
  guaranteedBleed: boolean;
  arterialRupture: boolean;
  sanguineTrail: boolean;
  crimsonTether: boolean;
  exsanguinateExecute: boolean;
  redThirstLifesteal: boolean;
  whirlwindEvery3: boolean;
  sonicSawWave: boolean;
  twinFangEcho: boolean;
  cycloneVortex: boolean;
  chainLightningTeeth: boolean;
  meteorSlamLevel: number;
  jetExhaustFire: boolean;
  fragGrenadeCount: number;
  orbitingBladesCount: number;
  momentumFrenzy: boolean;
  thornsShockwave: boolean;
  goldenHaloWard: boolean;
  consecratedGround: boolean;
  lastStandFury: boolean;
  bloodChaliceDrops: boolean;
  blackRageKeystone: boolean;
  evisceratorKeystone: boolean;
  angelOfWrathKeystone: boolean;
  deathCompanyKeystone: boolean;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  armor: number;
  level: number;
  xp: number;
  xpToNext: number;
  skillPoints: number;
  allocatedCount: number;
  kills: number;
  elapsedSec: number;
  durationSec: number;
  actNumber: ActNumber;
  actTitle: string;
  waveNumber: number;
  waveTitle: string;
  waveAnnouncement: string | null;
  activeMutations: ActiveMutationInfo[];
  mutationBanner: MutationBannerInfo | null;
  environmentAlert: string | null;
  synapseChampionsAlive: number;
  miniBossActive: boolean;
  miniBossName: string;
  miniBossHp: number;
  miniBossMaxHp: number;
  bossActive: boolean;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  bossPhase: 1 | 2;
  damageDealt: number;
  isManualAim: boolean;
  dashCooldown: number;
  dashMaxCooldown: number;
  isDashing: boolean;
  ultCooldown: number;
  ultMaxCooldown: number;
  ultActiveTimer: number;
  ultMaxDuration: number;
  ultName: string;
  bossBanner: BossBannerInfo | null;
}

export interface RunRecord {
  bestKills: number;
  bestTimeSec: number;
  victories: number;
}
