import {
  ActiveMutationInfo,
  DamageGroup,
  FactionMechanic,
  MutationId,
} from '../types/game';

export interface EvolutionConfig {
  factionMechanic: FactionMechanic;
  maxMutations: number;
  /** Seconds between Hive Mind adaptation triggers (in canonical Standard pacing) */
  mutationIntervalSec: number;
  /** First adaptation trigger time (defaults to 150s = start of Act II) */
  firstTriggerSec?: number;
  /** Pacing scale (1.0 = standard 11–12m, 0.5 = blitz 5–6m) */
  paceScale?: number;
}

interface MutationDefinition {
  id: MutationId;
  name: string;
  shortLabel: string;
  category: 'counter' | 'escalation';
  description: string;
  effectTag: string;
  color: string;
}

export const MUTATION_CATALOG: Record<MutationId, MutationDefinition> = {
  // === COUNTER-ADAPTATIONS (Max 2 active per run so builds are never bricked) ===
  chitinous_hardening: {
    id: 'chitinous_hardening',
    name: 'Chitinous Hardening',
    shortLabel: 'Chitin Armor',
    category: 'counter',
    description:
      'Hive Fleet thickens ballistic carapaces: -15% non-crit ballistic damage taken (Crits bypass).',
    effectTag: '-15% Non-Crit Bolts',
    color: '#94a3b8',
  },
  blast_absorbing_carapace: {
    id: 'blast_absorbing_carapace',
    name: 'Blast-Absorbing Carapace',
    shortLabel: 'Blast Carapace',
    category: 'counter',
    description:
      'Honeycomb shock-tissue dampens concussive ordnance: -20% Explosive/Fire AoE damage & +10% xenos HP.',
    effectTag: '-20% AoE · +10% HP',
    color: '#fb923c',
  },
  acidic_hemolymph: {
    id: 'acidic_hemolymph',
    name: 'Acidic Hemolymph',
    shortLabel: 'Acid Blood',
    category: 'counter',
    description:
      'Pressurized bio-acid clots wounds (-20% Bleed duration) and ruptures into telegraphed acid pools on death.',
    effectTag: '-20% Bleed · Acid Pool',
    color: '#84cc16',
  },
  synaptic_reflexes: {
    id: 'synaptic_reflexes',
    name: 'Synaptic Reflexes',
    shortLabel: 'Hyper Reflex',
    category: 'counter',
    description:
      'Accelerated nerve-ganglia grant +14% swarm movement speed (capped at 92% base Marine speed) & -15% knockback.',
    effectTag: '+14% Spd · -15% KB',
    color: '#38bdf8',
  },

  // === BIOLOGICAL ESCALATION MUTATIONS ===
  adrenal_glands: {
    id: 'adrenal_glands',
    name: 'Adrenal Glands',
    shortLabel: 'Adrenal Surge',
    category: 'escalation',
    description:
      'Wounded xenos (<40% HP) flare crimson and surge faster for 3.0s.',
    effectTag: 'Low-HP Surge',
    color: '#f87171',
  },
  regenerative_sacs: {
    id: 'regenerative_sacs',
    name: 'Regenerative Sacs',
    shortLabel: 'Bio-Regen',
    category: 'escalation',
    description:
      'Elites (Warriors, Genestealers, Primes) regenerate 2% Max HP/s if undamaged for 2.5s.',
    effectTag: 'Elites +2% HP/s',
    color: '#34d399',
  },
  spore_burst: {
    id: 'spore_burst',
    name: 'Spore Burst',
    shortLabel: 'Twin Spore',
    category: 'escalation',
    description:
      'Termagants telegraph bright green before firing twin diverging bio-acid bolts.',
    effectTag: 'Twin Acid Shot',
    color: '#a3e635',
  },
  apex_synapse_brood: {
    id: 'apex_synapse_brood',
    name: 'Apex Synapse Brood',
    shortLabel: 'Synapse Champ',
    category: 'escalation',
    description:
      'Spawns 1.25x Synapse Champions linking nearby swarm (+18% speed). Slaying one stuns nearby xenos (0.8s) and drops Relic XP.',
    effectTag: 'Synapse Champions',
    color: '#c084fc',
  },
};

/** Tuning constants exported cleanly for easy balancing */
export const EVOLUTION_BALANCE = {
  maxCounterAdaptations: 2,
  chitinousBallisticMult: 0.85, // -15% non-crit ballistic damage
  blastCarapaceExplosiveMult: 0.8, // -20% explosive/fire AoE damage
  blastCarapaceHpMult: 1.1, // +10% spawn HP
  acidicBleedDurationMult: 0.8, // -20% bleed duration
  synapticSpeedMult: 1.14, // +14% speed (still clamped by 92% player soft-cap)
  synapticKnockbackMult: 0.85, // -15% knockback taken
  adrenalHpThreshold: 0.4,
  adrenalSpeedMult: 1.22,
  adrenalDurationSec: 3.0,
  regenIdleThresholdSec: 2.5,
  regenPctPerSec: 0.02,
  synapseBuffRadius: 195,
  synapseSpeedBonus: 1.18,
  synapseKillStunSec: 0.8,
  synapseKillStunRadius: 215,
};

const DAMAGE_GROUP_TO_COUNTER: Record<DamageGroup, MutationId> = {
  ballistic: 'chitinous_hardening',
  explosive_fire: 'blast_absorbing_carapace',
  melee_bleed: 'acidic_hemolymph',
  crit_lightning: 'synaptic_reflexes',
  summon_orbital: 'synaptic_reflexes',
};

export class EvolutionSystem {
  private readonly factionMechanic: FactionMechanic;
  private readonly maxMutations: number;
  private readonly intervalSec: number;
  private readonly paceScale: number;

  private nextTriggerSec: number;
  private stageCount = 0;

  private damageTelemetry: Record<DamageGroup, number> = {
    ballistic: 0,
    explosive_fire: 0,
    melee_bleed: 0,
    crit_lightning: 0,
    summon_orbital: 0,
  };

  private activeSet = new Set<MutationId>();
  private activeList: ActiveMutationInfo[] = [];

  constructor(config: EvolutionConfig) {
    this.factionMechanic = config.factionMechanic;
    this.maxMutations = Math.max(0, config.maxMutations);
    this.paceScale = config.paceScale ?? 1;
    this.intervalSec = Math.max(30, config.mutationIntervalSec * this.paceScale);
    this.nextTriggerSec = (config.firstTriggerSec ?? 150) * this.paceScale;
  }

  public recordDamage(group: DamageGroup, amount: number): void {
    if (amount <= 0) return;
    this.damageTelemetry[group] += amount;
  }

  public has(id: MutationId): boolean {
    return this.activeSet.has(id);
  }

  public getActiveMutations(): ActiveMutationInfo[] {
    return this.activeList;
  }

  public getStageCount(): number {
    return this.stageCount;
  }

  public getNextTriggerSec(): number {
    return this.nextTriggerSec;
  }

  public getTelemetrySnapshot(): Readonly<Record<DamageGroup, number>> {
    return this.damageTelemetry;
  }

  /**
   * Checks whether the Hive Mind should unlock a new Mutation at the current elapsed time.
   * Returns the newly unlocked ActiveMutationInfo if triggered, otherwise null.
   */
  public update(elapsedSec: number): ActiveMutationInfo | null {
    // Extensible hook: only Tyranid maps run Hive Adaptation; Cadia / Armageddon hooks reserved.
    if (this.factionMechanic !== 'hive_adaptation') {
      return null;
    }
    if (this.stageCount >= this.maxMutations) {
      return null;
    }
    if (elapsedSec < this.nextTriggerSec) {
      return null;
    }

    const picked = this.selectNextMutation();
    this.stageCount++;
    this.nextTriggerSec += this.intervalSec;

    if (!picked) return null;

    const def = MUTATION_CATALOG[picked];
    const info: ActiveMutationInfo = {
      ...def,
      activatedAtSec: elapsedSec,
    };
    this.activeSet.add(picked);
    this.activeList = [...this.activeList, info];
    return info;
  }

  private getActiveCounterCount(): number {
    let count = 0;
    for (const m of this.activeList) {
      if (m.category === 'counter') count++;
    }
    return count;
  }

  private pickCounterAdaptation(): MutationId | null {
    if (this.getActiveCounterCount() >= EVOLUTION_BALANCE.maxCounterAdaptations) {
      return null;
    }

    const ranked = (Object.entries(this.damageTelemetry) as [DamageGroup, number][]).sort(
      (a, b) => b[1] - a[1]
    );

    for (const [group, dmg] of ranked) {
      if (dmg <= 0) continue;
      const candidate = DAMAGE_GROUP_TO_COUNTER[group];
      if (!this.activeSet.has(candidate)) {
        return candidate;
      }
    }

    // Fallback if player somehow hasn't dealt categorized damage yet
    const fallbackCounters: MutationId[] = [
      'chitinous_hardening',
      'blast_absorbing_carapace',
      'acidic_hemolymph',
      'synaptic_reflexes',
    ];
    for (const id of fallbackCounters) {
      if (!this.activeSet.has(id)) return id;
    }
    return null;
  }

  private pickEscalationMutation(preferredOrder: MutationId[]): MutationId | null {
    for (const id of preferredOrder) {
      if (!this.activeSet.has(id)) return id;
    }
    return null;
  }

  private selectNextMutation(): MutationId | null {
    // Stage cadence designed around 4-Act curve:
    // Stage 0 (~2:30, Act II): Counter-Adaptation #1 targeting player's primary damage source
    // Stage 1 (~4:05, Act II): Escalation (Spore Burst or Adrenal Glands)
    // Stage 2 (~5:40, Act III): Apex Synapse Brood (guarantees Synapse Champions in Act III!)
    // Stage 3 (~7:15, Act III): Counter-Adaptation #2 (secondary damage source, capped at 2 counters)
    // Stage 4 (~8:50, Act IV): Escalation (Regenerative Sacs / remaining escalation)
    // Stage 5 (~10:25, Macragge): Remaining escalation
    if (this.stageCount === 0) {
      return this.pickCounterAdaptation() ?? this.pickEscalationMutation(['adrenal_glands', 'spore_burst']);
    }
    if (this.stageCount === 1) {
      return this.pickEscalationMutation(
        Math.random() < 0.5 ? ['spore_burst', 'adrenal_glands'] : ['adrenal_glands', 'spore_burst']
      );
    }
    if (this.stageCount === 2) {
      return this.pickEscalationMutation([
        'apex_synapse_brood',
        'regenerative_sacs',
        'adrenal_glands',
        'spore_burst',
      ]);
    }
    if (this.stageCount === 3) {
      return (
        this.pickCounterAdaptation() ??
        this.pickEscalationMutation(['regenerative_sacs', 'adrenal_glands', 'spore_burst'])
      );
    }
    return (
      this.pickEscalationMutation([
        'regenerative_sacs',
        'adrenal_glands',
        'spore_burst',
        'apex_synapse_brood',
      ]) ?? this.pickCounterAdaptation()
    );
  }

  /** Damage multiplier applied to incoming player damage based on Counter-Adaptations */
  public getIncomingDamageMultiplier(group: DamageGroup, isCrit: boolean): number {
    if (group === 'ballistic' && !isCrit && this.has('chitinous_hardening')) {
      return EVOLUTION_BALANCE.chitinousBallisticMult;
    }
    if (group === 'explosive_fire' && this.has('blast_absorbing_carapace')) {
      return EVOLUTION_BALANCE.blastCarapaceExplosiveMult;
    }
    return 1;
  }

  public getSpawnHpMultiplier(): number {
    return this.has('blast_absorbing_carapace') ? EVOLUTION_BALANCE.blastCarapaceHpMult : 1;
  }

  public getBaseSpeedMultiplier(): number {
    return this.has('synaptic_reflexes') ? EVOLUTION_BALANCE.synapticSpeedMult : 1;
  }

  public getKnockbackMultiplier(): number {
    return this.has('synaptic_reflexes') ? EVOLUTION_BALANCE.synapticKnockbackMult : 1;
  }

  public getBleedDurationMultiplier(): number {
    return this.has('acidic_hemolymph') ? EVOLUTION_BALANCE.acidicBleedDurationMult : 1;
  }
}
