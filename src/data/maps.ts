import { MapConfig } from '../types/game';

export const MAPS: MapConfig[] = [
  {
    id: 'devastation_of_baal',
    name: 'Devastation of Baal',
    era: '999.M41',
    sector: 'Red Scar · Arx Angelicum',
    factionLabel: 'Hive Fleet Leviathan',
    playable: true,
    description:
      'Irradiated crimson sands outside the shattered walls of the Arx Angelicum. Survive five escalating Tyranid waves and slay the alpha Carnifex spearheading the swarm.',
    enemyRoster: ['Hormagaunt', 'Termagant', 'Genestealer', 'Tyranid Warrior'],
    bossName: 'Old One Eye · Alpha Carnifex',
    durationSec: 210,
    theme: {
      groundBase: '#4d2b1d',
      groundAlt: '#3b1f14',
      crackColor: '#25120b',
      ruinStone: '#38302c',
      ruinHighlight: '#544943',
      ambientGlow: 'rgba(185, 28, 28, 0.14)',
      accentColor: '#c9a252',
    },
    waves: [
      {
        waveNumber: 1,
        title: 'Vanguard Brood',
        startTimeSec: 0,
        spawnIntervalSec: 0.95,
        maxEnemies: 32,
        weights: { hormagaunt: 80, termagant: 20 },
      },
      {
        waveNumber: 2,
        title: 'Bio-Spore Barrage',
        startTimeSec: 38,
        spawnIntervalSec: 0.78,
        maxEnemies: 46,
        weights: { hormagaunt: 55, termagant: 35, genestealer: 10 },
      },
      {
        waveNumber: 3,
        title: 'Genestealer Ambush',
        startTimeSec: 80,
        spawnIntervalSec: 0.65,
        maxEnemies: 60,
        weights: { hormagaunt: 40, termagant: 25, genestealer: 25, tyranid_warrior: 10 },
      },
      {
        waveNumber: 4,
        title: 'Synapse Onslaught',
        startTimeSec: 125,
        spawnIntervalSec: 0.52,
        maxEnemies: 75,
        weights: { hormagaunt: 34, termagant: 24, genestealer: 22, tyranid_warrior: 20 },
      },
      {
        waveNumber: 5,
        title: 'Apex Carnifex Breach',
        startTimeSec: 165,
        spawnIntervalSec: 0.62,
        maxEnemies: 82,
        weights: { hormagaunt: 36, termagant: 22, genestealer: 22, tyranid_warrior: 20 },
        bossSpawn: 'carnifex',
      },
    ],
  },
  {
    id: 'fall_of_cadia',
    name: 'Fall of Cadia',
    era: '999.M41',
    sector: 'Cadian Gate · Kasr Kraf',
    factionLabel: 'Black Legion & Khorne',
    playable: false,
    description:
      'Shattered ceramite bastions torn open by violet Warp rifts as the 13th Black Crusade breaks across the Cadian Pylons.',
    enemyRoster: ['Chaos Cultist', 'Chaos Space Marine', 'Bloodletter'],
    bossName: 'Urkanthos · Daemon Prince',
    durationSec: 240,
    theme: {
      groundBase: '#27232c',
      groundAlt: '#1c1821',
      crackColor: '#6d28d9',
      ruinStone: '#2e2d34',
      ruinHighlight: '#474552',
      ambientGlow: 'rgba(139, 92, 246, 0.16)',
      accentColor: '#a855f7',
    },
    waves: [],
  },
  {
    id: 'second_war_armageddon',
    name: 'Second War for Armageddon',
    era: '941.M41',
    sector: 'Hive Helsreach · Ash Wastes',
    factionLabel: 'WAAAGH! Ghazghkull',
    playable: false,
    description:
      'Toxic promethium refineries and rusted industrial walkways overrun by an unstoppable green tide of Ork invaders.',
    enemyRoster: ['Ork Boyz', 'Shoota Boyz', 'Armoured Nobz'],
    bossName: 'Warboss Grimskull',
    durationSec: 240,
    theme: {
      groundBase: '#312f28',
      groundAlt: '#24221c',
      crackColor: '#191713',
      ruinStone: '#3c3a32',
      ruinHighlight: '#595547',
      ambientGlow: 'rgba(101, 163, 13, 0.12)',
      accentColor: '#84cc16',
    },
    waves: [],
  },
];

export function getMapById(id: string): MapConfig {
  return MAPS.find((m) => m.id === id) ?? MAPS[0];
}
