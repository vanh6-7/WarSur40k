import { CharacterId, SkillNode, SkillTreeConfig, WeaponId } from '../../types/game';
import { BOLTER_SKILL_TREE } from './bolterTree';
import { CHAINSWORD_SKILL_TREE } from './chainswordTree';

const SKILL_TREE_REGISTRY: Record<string, SkillTreeConfig> = {
  space_marine_bolter: BOLTER_SKILL_TREE,
  space_marine_chainsword: CHAINSWORD_SKILL_TREE,
};

export function getSkillTree(
  characterId: CharacterId,
  weaponId: WeaponId
): SkillTreeConfig {
  const key = `${characterId}_${weaponId}`;
  return SKILL_TREE_REGISTRY[key] ?? BOLTER_SKILL_TREE;
}

/** Returns the conflicting allocated node if another node in the same exclusiveGroup is already unlocked */
export function getExclusiveBlocker(
  tree: SkillTreeConfig,
  allocatedIds: Set<string>,
  nodeId: string
): SkillNode | null {
  const target = tree.nodes.find((n) => n.id === nodeId);
  if (!target?.exclusiveGroup) return null;

  for (const other of tree.nodes) {
    if (
      other.id !== target.id &&
      other.exclusiveGroup === target.exclusiveGroup &&
      allocatedIds.has(other.id)
    ) {
      return other;
    }
  }
  return null;
}

export function canAllocateNode(
  tree: SkillTreeConfig,
  allocatedIds: Set<string>,
  nodeId: string,
  availablePoints: number
): boolean {
  if (availablePoints <= 0) return false;
  if (allocatedIds.has(nodeId)) return false;

  const target = tree.nodes.find((n) => n.id === nodeId);
  if (!target) return false;

  // Enforce mutually exclusive doctrine lock!
  if (getExclusiveBlocker(tree, allocatedIds, nodeId)) {
    return false;
  }

  return tree.nodes.some(
    (other) =>
      allocatedIds.has(other.id) &&
      (other.connections.includes(nodeId) || target.connections.includes(other.id))
  );
}
