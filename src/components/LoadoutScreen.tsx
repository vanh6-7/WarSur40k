import React, { useEffect, useRef } from 'react';
import {
  Crosshair,
  Shield,
  Skull,
  Swords,
  Lock,
  Volume2,
  VolumeX,
  GitBranch,
} from 'lucide-react';
import { MAPS } from '../data/maps';
import { CHARACTERS } from '../data/characters';
import { getWeaponsForCharacter } from '../data/weapons';
import { getSkillTree } from '../data/skillTrees';
import { CharacterId, MapId, PacingMode, RunRecord, WeaponId } from '../types/game';
import { drawSpaceMarine } from '../engine/SpriteRenderer';

const SpaceMarinePortrait: React.FC<{ weaponId: WeaponId; primaryColor: string; trimColor: string }> = ({
  weaponId,
  primaryColor,
  trimColor,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.save();
    ctx.scale(0.68, 0.68);
    drawSpaceMarine(ctx, 36, 48, 0, 0, false, weaponId, 0, 0, primaryColor, trimColor, false);
    ctx.restore();
  }, [weaponId, primaryColor, trimColor]);
  return <canvas ref={canvasRef} width={56} height={56} className="h-12 w-12 [image-rendering:pixelated]" />;
};

interface LoadoutScreenProps {
  selectedMapId: MapId;
  selectedCharacterId: CharacterId;
  selectedWeaponId: WeaponId;
  pacingMode: PacingMode;
  onSelectMap: (id: MapId) => void;
  onSelectCharacter: (id: CharacterId) => void;
  onSelectWeapon: (id: WeaponId) => void;
  onSelectPacing: (mode: PacingMode) => void;
  onStartMission: () => void;
  onPreviewSkillTree: () => void;
  muted: boolean;
  onToggleMute: () => void;
  record: RunRecord;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const LoadoutScreen: React.FC<LoadoutScreenProps> = ({
  selectedMapId,
  selectedCharacterId,
  selectedWeaponId,
  pacingMode,
  onSelectMap,
  onSelectCharacter,
  onSelectWeapon,
  onSelectPacing,
  onStartMission,
  onPreviewSkillTree,
  muted,
  onToggleMute,
  record,
}) => {
  const selectedMap = MAPS.find((m) => m.id === selectedMapId) ?? MAPS[0];
  const selectedChar = CHARACTERS.find((c) => c.id === selectedCharacterId) ?? CHARACTERS[0];
  const weapons = getWeaponsForCharacter(selectedChar.id);
  const selectedWeapon = weapons.find((w) => w.id === selectedWeaponId) ?? weapons[0];
  const skillTree = getSkillTree(selectedChar.id, selectedWeapon.id);
  const keystones = skillTree.nodes.filter((n) => n.tier === 'keystone');

  const canDeploy = selectedMap.playable && selectedChar.playable && selectedWeapon.playable;
  const paceScale = pacingMode === 'blitz' ? 0.5 : 1.0;

  return (
    <div className="relative h-full w-full overflow-y-auto bg-[#0b0a0a] text-[#ebe3d5]">
      {/* Subtle Grimdark Battlefield Radial Glow matching selected theater */}
      <div
        className="pointer-events-none fixed inset-0 transition-opacity duration-300"
        style={{
          background:
            selectedMap.terrainStyle === 'macragge_polar'
              ? 'radial-gradient(ellipse at 50% 0%, rgba(30, 64, 125, 0.28) 0%, rgba(11, 10, 10, 0.96) 68%)'
              : 'radial-gradient(ellipse at 50% 0%, rgba(130, 32, 24, 0.24) 0%, rgba(11, 10, 10, 0.96) 68%)',
        }}
      />

      <div className="relative mx-auto flex min-h-full max-w-[1360px] flex-col justify-between px-6 py-6 md:px-10 md:py-8">
        {/* Top Bar: Brand + Record + Mute */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#ad8844]/30 pb-5">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-[#c9a252]/70 bg-[#1a1514]">
              <Skull className="h-6 w-6 text-[#d4a652]" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold tracking-wider text-[#f3ead8] md:text-3xl">
                IMPERIUM SURVIVORS
              </h1>
              <p className="text-xs tracking-wide text-[#a89b87]">
                Warhammer 40,000 Survival Roguelite · Hive Mind Adaptation
              </p>
            </div>
          </div>

          <div className="flex items-center gap-6">
            {record.bestKills > 0 && (
              <div className="hidden items-center gap-4 text-xs text-[#b5a68e] sm:flex">
                <span className="font-mono-tabular">
                  Best Kills: <strong className="text-[#ebe3d5]">{record.bestKills}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  Longest Stand:{' '}
                  <strong className="text-[#ebe3d5]">{formatTime(record.bestTimeSec)}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  Victories: <strong className="text-[#d4a652]">{record.victories}</strong>
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={onToggleMute}
              className="flex items-center gap-2 border border-[#ad8844]/40 bg-[#171413] px-3.5 py-2 text-xs font-medium text-[#d8cbb5] transition-colors hover:border-[#d4a652] hover:text-white whitespace-nowrap shrink-0"
            >
              {muted ? (
                <VolumeX className="h-4 w-4 text-[#ef4444]" />
              ) : (
                <Volume2 className="h-4 w-4 text-[#d4a652]" />
              )}
              <span>{muted ? 'Sound Off' : 'Sound On'}</span>
            </button>
          </div>
        </header>

        {/* Main 3-Column Loadout Grid */}
        <main className="my-6 grid flex-1 grid-cols-1 gap-6 lg:grid-cols-12">
          {/* COLUMN 1: THEATER OF WAR (MAP) */}
          <section className="flex flex-col gap-3 lg:col-span-4">
            <div className="flex items-baseline justify-between border-b border-[#ad8844]/25 pb-2">
              <h2 className="font-display text-base font-bold tracking-wider text-[#d4a652]">
                01. Theater of War
              </h2>
              <span className="text-xs text-[#8f8270]">2 Playable Campaigns</span>
            </div>

            <div className="flex flex-col gap-2.5">
              {MAPS.map((map) => {
                const isSelected = map.id === selectedMapId;
                const displayDuration = formatTime(Math.round(map.durationSec * paceScale));
                return (
                  <button
                    key={map.id}
                    type="button"
                    onClick={() => onSelectMap(map.id)}
                    className={`group relative w-full p-3.5 text-left transition-all ${
                      isSelected
                        ? 'gothic-panel border-[#d4a652] ring-1 ring-[#d4a652]/40'
                        : 'border border-[#3b332c] bg-[#131110]/90 hover:border-[#8c6d3b]'
                    } ${!map.playable ? 'opacity-70' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="font-display text-sm font-bold text-[#f4ecdd] md:text-base">
                          {map.name}
                        </div>
                        <div className="mt-0.5 text-xs text-[#a1937f]">
                          {map.era} · {map.sector}
                        </div>
                      </div>
                      {!map.playable ? (
                        <span className="flex items-center gap-1 text-xs font-medium text-[#8f8270] whitespace-nowrap shrink-0">
                          <Lock className="h-3.5 w-3.5" />
                          Coming Soon
                        </span>
                      ) : (
                        <span
                          className="font-mono-tabular text-xs font-semibold whitespace-nowrap shrink-0"
                          style={{ color: map.theme.accentColor }}
                        >
                          Playable · {displayDuration}
                        </span>
                      )}
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-[#bfb29d]">
                      {map.description}
                    </p>

                    <div className="mt-2.5 border-t border-[#ad8844]/15 pt-2 text-[11px] text-[#9b8d79]">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-medium text-[#dcd0bd]">{map.factionLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {map.hasSporeCrash
                            ? 'Mycetic Spore Crash · Polar Squall'
                            : map.hasShadowInTheWarp
                              ? 'Shadow in the Warp · Hive Adaptation'
                              : map.factionMechanic === 'warp_corruption'
                                ? 'Warp Corruption'
                                : 'WAAAGH! Escalation'}
                        </span>
                      </div>
                      <div className="mt-1">
                        Apex Boss:{' '}
                        <span className="font-medium text-[#e05252]">{map.bossName}</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* COLUMN 2: CHAMPION (CHARACTER) */}
          <section className="flex flex-col gap-3 lg:col-span-4">
            <div className="flex items-baseline justify-between border-b border-[#ad8844]/25 pb-2">
              <h2 className="font-display text-base font-bold tracking-wider text-[#d4a652]">
                02. Imperial Champion
              </h2>
              <span className="text-xs text-[#8f8270]">Select Warrior</span>
            </div>

            <div className="flex flex-col gap-3">
              {CHARACTERS.map((char) => {
                const isSelected = char.id === selectedCharacterId;
                return (
                  <button
                    key={char.id}
                    type="button"
                    onClick={() => onSelectCharacter(char.id)}
                    className={`w-full p-4 text-left transition-all ${
                      isSelected
                        ? 'gothic-panel border-[#d4a652] ring-1 ring-[#d4a652]/40'
                        : 'border border-[#3b332c] bg-[#131110]/90 hover:border-[#8c6d3b]'
                    } ${!char.playable ? 'opacity-75' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div
                          className="flex h-12 w-12 shrink-0 items-center justify-center border overflow-hidden"
                          style={{
                            backgroundColor: char.playable ? '#151211' : char.primaryColor,
                            borderColor: char.trimColor,
                          }}
                        >
                          {char.id === 'space_marine' ? (
                            <SpaceMarinePortrait
                              weaponId={selectedWeapon.id}
                              primaryColor={char.primaryColor}
                              trimColor={char.trimColor}
                            />
                          ) : (
                            <Shield className="h-6 w-6" style={{ color: char.trimColor }} />
                          )}
                        </div>
                        <div>
                          <div className="font-display text-base font-bold text-[#f4ecdd]">
                            {char.name}
                          </div>
                          <div className="text-xs text-[#a1937f]">{char.title}</div>
                        </div>
                      </div>
                      {!char.playable ? (
                        <span className="flex items-center gap-1 text-xs font-medium text-[#8f8270] whitespace-nowrap shrink-0">
                          <Lock className="h-3.5 w-3.5" />
                          Coming Soon
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-[#d4a652] whitespace-nowrap shrink-0">
                          Playable
                        </span>
                      )}
                    </div>

                    <p className="mt-3 text-xs leading-relaxed text-[#bfb29d]">{char.lore}</p>

                    <div className="mt-3.5 grid grid-cols-3 gap-2 border-t border-[#ad8844]/15 pt-3 text-xs">
                      <div>
                        <div className="text-[#8f8270]">Vitality</div>
                        <div className="font-mono-tabular font-semibold text-[#f3ead8]">
                          {char.baseStats.maxHp} HP
                        </div>
                      </div>
                      <div>
                        <div className="text-[#8f8270]">Armor</div>
                        <div className="font-mono-tabular font-semibold text-[#f3ead8]">
                          {char.baseStats.armor} Flat
                        </div>
                      </div>
                      <div>
                        <div className="text-[#8f8270]">Move Speed</div>
                        <div className="font-mono-tabular font-semibold text-[#f3ead8]">
                          {char.baseStats.moveSpeed}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Tactical Briefing Note */}
            <div className="mt-auto border border-[#ad8844]/20 bg-[#12100f] p-4 text-xs leading-relaxed text-[#a89b87]">
              <div className="font-display text-xs font-bold tracking-wider text-[#d4a652]">
                Combat Controls & Adaptation Brief
              </div>
              <div className="mt-2 grid grid-cols-2 gap-y-1.5 text-[#cbbda7]">
                <span>Move: WASD / Arrows</span>
                <span>Jump Pack: Space / Shift</span>
                <span>Ultimate: Q / E</span>
                <span>Skill Tree: Tab / K</span>
                <span>Aim Mode: Auto / M Key</span>
                <span>Pause: Esc</span>
              </div>
              <p className="mt-2.5 border-t border-[#ad8844]/15 pt-2 text-[11px] text-[#9b8d79]">
                Vault across swarms with your Mk.VII Jump Pack and charge your Class Ultimate
                through xenos kills. Break Synapse Champions early to stagger surrounding broods.
              </p>
            </div>
          </section>

          {/* COLUMN 3: EXCLUSIVE WARGEAR + UNIQUE SKILL TREE PREVIEW */}
          <section className="flex flex-col gap-3 lg:col-span-4">
            <div className="flex items-baseline justify-between border-b border-[#ad8844]/25 pb-2">
              <h2 className="font-display text-base font-bold tracking-wider text-[#d4a652]">
                03. Exclusive Wargear
              </h2>
              <span className="text-xs text-[#8f8270]">1 Weapon · Dedicated Tree</span>
            </div>

            <div className="flex flex-col gap-3">
              {weapons.map((weapon) => {
                const isSelected = weapon.id === selectedWeapon.id;
                return (
                  <button
                    key={weapon.id}
                    type="button"
                    onClick={() => onSelectWeapon(weapon.id)}
                    className={`w-full p-4 text-left transition-all ${
                      isSelected
                        ? 'gothic-panel border-[#d4a652] ring-1 ring-[#d4a652]/40'
                        : 'border border-[#3b332c] bg-[#131110]/90 hover:border-[#8c6d3b]'
                    } ${!weapon.playable ? 'opacity-75' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        {weapon.archetype === 'ranged' ? (
                          <Crosshair className="h-5 w-5 shrink-0 text-[#d4a652]" />
                        ) : (
                          <Swords className="h-5 w-5 shrink-0 text-[#dc2626]" />
                        )}
                        <div>
                          <div className="font-display text-base font-bold text-[#f4ecdd]">
                            {weapon.name}
                          </div>
                          <div className="text-xs text-[#a1937f]">{weapon.subtitle}</div>
                        </div>
                      </div>
                      {isSelected && (
                        <span className="text-xs font-semibold text-[#e05252] whitespace-nowrap shrink-0">
                          Equipped
                        </span>
                      )}
                    </div>

                    <p className="mt-2.5 text-xs leading-relaxed text-[#bfb29d]">
                      {weapon.description}
                    </p>

                    <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[#ad8844]/15 pt-2.5 text-xs">
                      <div>
                        <div className="text-[#8f8270]">Base Dmg</div>
                        <div className="font-mono-tabular font-semibold text-[#f3ead8]">
                          {weapon.baseDamage}
                        </div>
                      </div>
                      <div>
                        <div className="text-[#8f8270]">Cadence</div>
                        <div className="font-mono-tabular font-semibold text-[#f3ead8]">
                          {weapon.attacksPerSecond.toFixed(2)}/s
                        </div>
                      </div>
                      <div>
                        <div className="text-[#8f8270]">Range</div>
                        <div className="font-mono-tabular font-semibold text-[#f3ead8]">
                          {weapon.range}px
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Dedicated Skill Tree Preview Card */}
            {selectedWeapon.playable && (
              <div className="gothic-panel mt-auto p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-display text-sm font-bold text-[#d4a652]">
                    {skillTree.title}
                  </div>
                  <span className="font-mono-tabular text-xs text-[#a89b87]">
                    {skillTree.nodes.length} Nodes · 4 Branches
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#b5a68e]">
                  {selectedWeapon.playstyleSummary}
                </p>

                <div className="mt-3 space-y-1 border-t border-[#ad8844]/20 pt-2.5 text-xs">
                  <div className="text-[#8f8270]">4 Endgame Keystones in this Web:</div>
                  <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                    {keystones.map((ks) => (
                      <div key={ks.id} className="truncate text-[#ebe3d5]" title={ks.description}>
                        <span className="font-semibold text-[#e5b85c]">{ks.name}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onPreviewSkillTree}
                  className="mt-3.5 flex w-full items-center justify-center gap-2 border border-[#ad8844]/50 bg-[#1c1816] px-4 py-2 text-xs font-semibold text-[#e6d7bd] transition-colors hover:border-[#f0c975] hover:bg-[#26201d] whitespace-nowrap"
                >
                  <GitBranch className="h-4 w-4 text-[#d4a652]" />
                  <span>Inspect 49-Node Skill Tree</span>
                </button>
              </div>
            )}
          </section>
        </main>

        {/* Bottom Deploy Bar */}
        <footer className="flex flex-col items-center justify-between gap-4 border-t border-[#ad8844]/30 pt-5 lg:flex-row">
          <div className="text-xs text-[#a89b87]">
            Active Loadout:{' '}
            <span className="font-semibold text-[#f3ead8]">{selectedMap.name}</span>
            <span aria-hidden="true"> · </span>
            <span className="font-semibold text-[#f3ead8]">{selectedChar.name}</span>
            <span aria-hidden="true"> · </span>
            <span className="font-semibold text-[#d4a652]">{selectedWeapon.name}</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            {/* Campaign Pacing Mode Segmented Control */}
            <div
              className="flex items-center border border-[#ad8844]/35 bg-[#12100f] p-0.5"
              role="group"
              aria-label="Campaign Pacing"
            >
              <button
                type="button"
                onClick={() => onSelectPacing('standard')}
                className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  pacingMode === 'standard'
                    ? 'bg-[#2a211b] text-[#f4ecdd]'
                    : 'text-[#9b8d79] hover:text-[#ebe3d5]'
                }`}
              >
                Standard (11–12m)
              </button>
              <button
                type="button"
                onClick={() => onSelectPacing('blitz')}
                className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  pacingMode === 'blitz'
                    ? 'bg-[#2a211b] text-[#f4ecdd]'
                    : 'text-[#9b8d79] hover:text-[#ebe3d5]'
                }`}
              >
                Blitz (5–6m)
              </button>
            </div>

            {!canDeploy && (
              <span className="text-xs text-[#e05252]">
                Select Baal or Macragge & Space Marine to deploy.
              </span>
            )}

            <button
              type="button"
              disabled={!canDeploy}
              onClick={onStartMission}
              className={`font-display px-8 py-3 text-sm font-bold tracking-widest transition-all whitespace-nowrap shrink-0 ${
                canDeploy
                  ? 'gothic-button-primary cursor-pointer text-[#fdf6e7] active:scale-[0.98]'
                  : 'cursor-not-allowed border border-[#3a322c] bg-[#1a1716] text-[#6e6457]'
              }`}
            >
              Start Mission
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
};
