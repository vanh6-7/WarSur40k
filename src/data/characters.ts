import { CharacterConfig } from '../types/game';

export const CHARACTERS: CharacterConfig[] = [
  {
    id: 'space_marine',
    name: 'Space Marine',
    title: 'Adeptus Astartes · Tactical Veteran',
    chapter: 'Blood Angels / Ultramarines Taskforce',
    playable: true,
    lore: 'Genetically engineered Angel of Death clad in Mk.VII Aquila Power Armour. Unyielding discipline, heavy ceramite resilience, and devastating wargear mastery.',
    weapons: ['bolter', 'chainsword'],
    primaryColor: '#1e4ea8',
    trimColor: '#d4a652',
    baseStats: {
      maxHp: 130,
      moveSpeed: 205,
      armor: 2,
      pickupRadius: 96,
      critChance: 0.08,
      critMultiplier: 1.75,
    },
  },
  {
    id: 'adepta_sororitas',
    name: 'Adepta Sororitas',
    title: 'Sister of Battle · Order of Our Martyred Lady',
    chapter: 'Ecclesiarchy Militant',
    playable: false,
    lore: 'Zealous warrior of the Imperium armed with sacred promethium and two-handed chainblades, sustained by Acts of Faith amidst overwhelming darkness.',
    weapons: ['heavy_flamer', 'eviscerator'],
    primaryColor: '#1e1c1f',
    trimColor: '#991b1b',
    baseStats: {
      maxHp: 110,
      moveSpeed: 222,
      armor: 1,
      pickupRadius: 105,
      critChance: 0.1,
      critMultiplier: 1.8,
    },
  },
];

export function getCharacterById(id: string): CharacterConfig {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
}
