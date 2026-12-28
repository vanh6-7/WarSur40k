export type ScreenState =
  | 'LOADOUT'
  | 'PLAYING'
  | 'PAUSED'
  | 'SKILL_TREE'
  | 'VICTORY'
  | 'DEFEAT';

export type MapId = 'devastation_of_baal' | 'fall_of_cadia' | 'second_war_armageddon';
export type CharacterId = 'space_marine' | 'adepta_sororitas';
export type WeaponId = 'bolter' | 'chainsword' | 'heavy_flamer' | 'eviscerator';

export type EnemyKind =
  | 'hormagaunt'
  | 'termagant'
  | 'genestealer'
  | 'tyranid_warrior'
  | 'carnifex';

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
  title: string;
  startTimeSec: number;
  spawnIntervalSec: number;
  maxEnemies: number;
  weights: Partial<Record<EnemyKind, number>>;
  bossSpawn?: EnemyKind;
}

export interface MapConfig {
  id: MapId;
  name: string;
  era: string;
  sector: string;
  factionLabel: string;
  playable: boolean;
  description: string;
  enemyRoster: string[];
  bossName: string;
  durationSec: number;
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
  splitShot?: boolean; // Bolts split into 2 shrapnel shards on first hit
  overwatchSalvo?: boolean; // Every 5th shot fires a 5-bolt fan burst
  auspexLaser?: boolean; // Visible red targeting laser beam onto nearest foe
  vengeancePlasma?: boolean; // Blue-white plasma tracer bolts with chain lightning arc
  dragonfireTrail?: boolean; // Bolts leave burning fire patches on ground
  hellfireAcid?: boolean; // Explosions leave emerald mutagenic acid pools
  clusterDetonation?: boolean; // Slain enemies burst in 95px chain blasts
  meltaEvery4?: boolean; // Every 4th shot unleashes a searing Melta thermal beam
  orbitalStrikeLevel?: number; // Periodic Orbital Lance Strike from orbit (1+ scales power/CD)
  servoSkullCount?: number; // Summons orbiting Servo-Skulls firing crimson las-beams
  tarantulaTurret?: boolean; // Periodically drops automated Tarantula sentry turrets
  ironHaloAura?: boolean; // Visible golden rotating energy halo burning & slowing nearby foes
  bannerOfMacragge?: boolean; // Golden shock-banner pulse every 6s boosting fire rate
  summonDamagePct?: number; // Boosts Servo-Skulls, Turrets, Orbital Strikes
  summonCooldownPct?: number; // Accelerates cooldowns of Orbital / Turret / Banner
  rosariusShieldFlat?: number; // Shimmering rechargeable personal energy shield
  flashbangPlating?: boolean; // Taking damage emits blinding stun nova
  aegisRetaliation?: boolean; // Taking hit/shield absorb fires 6 radial retaliation bolts
  jumpPackThruster?: boolean; // Moving bursts scorched thruster jets behind player
  // Bolter Keystones
  heavyBolterKeystone?: boolean; // Devastator Heavy Bolter
  siegeMortarKeystone?: boolean; // Exterminatus Siege Mortar
  chapterMasterKeystone?: boolean; // Chapter Master's Edict
  dreadnoughtKeystone?: boolean; // Dreadnought Interred

  // === CHAINSWORD BRANCHES (Hemorrhage / Tempest / Assault / Martyr) ===
  cleaveArcPct?: number;
  bleedDpsPct?: number;
  guaranteedBleed?: boolean;
  arterialRupture?: boolean; // Bleeding enemies burst into crimson blood novas on death
  sanguineTrail?: boolean; // Sprinting leaves boiling crimson blood-fire trail
  crimsonTether?: boolean; // Cleaves tether crimson lightning to 2 nearby foes
  exsanguinateExecute?: boolean; // Instantly executes enemies below 22% HP in gore burst
  redThirstLifesteal?: boolean; // Restores HP every 6th kill / crit with crimson siphon orbs
  whirlwindEvery3?: boolean; // Every 3rd swing is a 360° blade tempest
  sonicSawWave?: boolean; // Launches piercing crescent energy waves
  twinFangEcho?: boolean; // Ghost-blade echo hits 0.18s after every cleave
  cycloneVortex?: boolean; // 360° swings pull gaunts inward before shredding
  chainLightningTeeth?: boolean; // Crit cleaves arc blue-white lightning across 4 xenos
  meteorSlamLevel?: number; // Periodic Jump-Pack Meteor Slam AoE crater around Marine
  jetExhaustFire?: boolean; // Moving leaves burning promethium jet flames
  fragGrenadeCount?: number; // Periodically lobs bouncing Imperial Frag Grenades
  orbitingBladesCount?: number; // Summons spinning spectral chainswords orbiting Marine
  momentumFrenzy?: boolean; // Kills stack speed & golden wind streaks
  thornsShockwave?: boolean; // Taking contact hit unleashes stun parry shockwave
  goldenHaloWard?: boolean; // Periodic golden pulse destroying enemy acid projectiles
  consecratedGround?: boolean; // Spawns golden Cathedral Sigil ring granting armor & DoT
  lastStandFury?: boolean; // Below 50% HP, blazing golden aura & +45% swing speed
  bloodChaliceDrops?: boolean; // Doubles blood vial drop rate & wider heal pulse
  // Chainsword Keystones
  blackRageKeystone?: boolean; // Black Rage Unleashed
  evisceratorKeystone?: boolean; // Eviscerator Overdrive
  angelOfWrathKeystone?: boolean; // Angel of Wrath
  deathCompanyKeystone?: boolean; // Vow of the Death Company
}

export interface SkillNode {
  id: string;
  name: string;
  tier: SkillNodeTier;
  branch: string;
  x: number;
  y: number;
  connections: string[];
  /** If set, allocating this node permanently seals any other node sharing the same exclusiveGroup */
  exclusiveGroup?: string;
  exclusiveLabel?: string;
  /** True when this node adds a visible battlefield visual effect (for UI highlight & clarity) */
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
  waveNumber: number;
  waveTitle: string;
  waveAnnouncement: string | null;
  bossActive: boolean;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  damageDealt: number;
  isManualAim: boolean;
}

export interface RunRecord {
  bestKills: number;
  bestTimeSec: number;
  victories: number;
}
