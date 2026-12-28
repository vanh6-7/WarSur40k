import { WeaponConfig } from '../types/game';

export const WEAPONS: WeaponConfig[] = [
  {
    id: 'bolter',
    characterId: 'space_marine',
    name: 'Mk.Vb Godwyn Bolter',
    subtitle: 'Ranged · Mass-Reactive Explosive Bolts',
    archetype: 'ranged',
    playable: true,
    description:
      'Fires self-propelled .75 calibre rocket rounds that detonate on impact with sharp micro-explosions.',
    playstyleSummary:
      'Long-range suppression. Evolves via its skill web into either a bullet-hose Heavy Bolter with ricochets or colossal Siege Mortar blasts.',
    baseDamage: 24,
    attacksPerSecond: 2.35,
    range: 460,
    projectileSpeed: 640,
    explosionRadius: 34,
    knockback: 75,
  },
  {
    id: 'chainsword',
    characterId: 'space_marine',
    name: 'Mk.IV Astartes Chainsword',
    subtitle: 'Melee · Wide Cleave & Arterial Bleed',
    archetype: 'melee',
    playable: true,
    description:
      'Motorized monomolecular teeth tear sweeping arcs through dense xenos packs, inflicting stacking Bleed damage.',
    playstyleSummary:
      'Aggressive close-quarters blender. Evolves into blinding Black Rage lifesteal frenzies, 360° whirlwinds, or ground-shattering Eviscerator slams.',
    baseDamage: 30,
    attacksPerSecond: 1.55,
    range: 118,
    cleaveArcRad: Math.PI * 0.72,
    bleedDps: 9,
    knockback: 145,
  },
  {
    id: 'heavy_flamer',
    characterId: 'adepta_sororitas',
    name: 'Ministorum Heavy Flamer',
    subtitle: 'Mid-Range · Cleansing Promethium Cone',
    archetype: 'ranged',
    playable: false,
    description:
      'Blankets the battlefield in consecrated liquid fire, scorching ground tiles and melting waves of infantry.',
    playstyleSummary: 'Area-denial sustained inferno. Coming with Adepta Sororitas.',
    baseDamage: 16,
    attacksPerSecond: 4.5,
    range: 240,
    knockback: 30,
  },
  {
    id: 'eviscerator',
    characterId: 'adepta_sororitas',
    name: 'Sanctified Eviscerator',
    subtitle: 'Heavy Melee · Colossal Cleave & Ward',
    archetype: 'melee',
    playable: false,
    description:
      'Two-handed chainsword whose crushing arcs bisect armoured xenos while granting sacred damage resistance.',
    playstyleSummary: 'Juggernaut cleave and martyrdom wards. Coming with Adepta Sororitas.',
    baseDamage: 48,
    attacksPerSecond: 1.0,
    range: 148,
    cleaveArcRad: Math.PI * 0.85,
    bleedDps: 12,
    knockback: 210,
  },
];

export function getWeaponById(id: string): WeaponConfig {
  return WEAPONS.find((w) => w.id === id) ?? WEAPONS[0];
}

export function getWeaponsForCharacter(characterId: string): WeaponConfig[] {
  return WEAPONS.filter((w) => w.characterId === characterId);
}
