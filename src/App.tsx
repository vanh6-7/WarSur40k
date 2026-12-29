import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getMapById } from './data/maps';
import { getCharacterById } from './data/characters';
import { getWeaponById, getWeaponsForCharacter } from './data/weapons';
import { canAllocateNode, getSkillTree } from './data/skillTrees';
import { GameEngine } from './engine/GameEngine';
import { soundEngine } from './engine/SoundEngine';
import { LoadoutScreen } from './components/LoadoutScreen';
import { GameHUD } from './components/GameHUD';
import { SkillTreeCanvas } from './components/SkillTreeCanvas';
import { EndScreenModal } from './components/EndScreenModal';
import {
  CharacterId,
  HudSnapshot,
  MapId,
  PacingMode,
  RunRecord,
  ScreenState,
  WeaponId,
} from './types/game';

const RECORD_STORAGE_KEY = 'imperium_survivors_record_v1';

function loadRecord(): RunRecord {
  try {
    const raw = localStorage.getItem(RECORD_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<RunRecord>;
      return {
        bestKills: parsed.bestKills ?? 0,
        bestTimeSec: parsed.bestTimeSec ?? 0,
        victories: parsed.victories ?? 0,
      };
    }
  } catch {
    // Ignore storage errors
  }
  return { bestKills: 0, bestTimeSec: 0, victories: 0 };
}

function saveRecord(record: RunRecord): void {
  try {
    localStorage.setItem(RECORD_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage errors
  }
}

const INITIAL_HUD: HudSnapshot = {
  hp: 130,
  maxHp: 130,
  shield: 0,
  maxShield: 0,
  armor: 2,
  level: 1,
  xp: 0,
  xpToNext: 14,
  skillPoints: 2,
  allocatedCount: 0,
  kills: 0,
  elapsedSec: 0,
  durationSec: 690,
  actNumber: 1,
  actTitle: 'Act I · Vanguard Contact',
  waveNumber: 1,
  waveTitle: 'Vanguard Brood',
  waveAnnouncement: null,
  activeMutations: [],
  mutationBanner: null,
  environmentAlert: null,
  synapseChampionsAlive: 0,
  miniBossActive: false,
  miniBossName: '',
  miniBossHp: 0,
  miniBossMaxHp: 1,
  bossActive: false,
  bossName: 'Old One Eye · Alpha Carnifex',
  bossHp: 0,
  bossMaxHp: 1,
  bossPhase: 1,
  damageDealt: 0,
  isManualAim: false,
  dashCooldown: 0,
  dashMaxCooldown: 4.5,
  isDashing: false,
  ultCooldown: 0,
  ultMaxCooldown: 42,
  ultActiveTimer: 0,
  ultMaxDuration: 5.5,
  ultName: 'Orbital Barrage',
  bossBanner: null,
};

export default function App() {
  const [screen, setScreen] = useState<ScreenState>('LOADOUT');
  const [previewTreeOpen, setPreviewTreeOpen] = useState(false);

  const [selectedMapId, setSelectedMapId] = useState<MapId>('devastation_of_baal');
  const [selectedCharacterId, setSelectedCharacterId] = useState<CharacterId>('space_marine');
  const [selectedWeaponId, setSelectedWeaponId] = useState<WeaponId>('bolter');
  const [pacingMode, setPacingMode] = useState<PacingMode>('standard');

  const [muted, setMuted] = useState(false);
  const [record, setRecord] = useState<RunRecord>(() => loadRecord());
  const [runKey, setRunKey] = useState(0);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [allocatedIds, setAllocatedIds] = useState<Set<string>>(new Set(['b_origin']));
  const [availablePoints, setAvailablePoints] = useState(2);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const activeMap = useMemo(() => getMapById(selectedMapId), [selectedMapId]);
  const activeCharacter = useMemo(
    () => getCharacterById(selectedCharacterId),
    [selectedCharacterId]
  );
  const activeWeapon = useMemo(() => getWeaponById(selectedWeaponId), [selectedWeaponId]);
  const activeSkillTree = useMemo(
    () => getSkillTree(selectedCharacterId, selectedWeaponId),
    [selectedCharacterId, selectedWeaponId]
  );

  const handleSelectCharacter = (charId: CharacterId) => {
    setSelectedCharacterId(charId);
    const weapons = getWeaponsForCharacter(charId);
    if (weapons.length > 0) {
      setSelectedWeaponId(weapons[0].id);
    }
  };

  const handleToggleMute = () => {
    soundEngine.init();
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  const commitRecord = useCallback((snap: HudSnapshot, won: boolean) => {
    setRecord((prev) => {
      const next: RunRecord = {
        bestKills: Math.max(prev.bestKills, snap.kills),
        bestTimeSec: Math.max(prev.bestTimeSec, snap.elapsedSec),
        victories: prev.victories + (won ? 1 : 0),
      };
      saveRecord(next);
      return next;
    });
  }, []);

  const startNewRun = useCallback(() => {
    soundEngine.init();
    const tree = getSkillTree(selectedCharacterId, selectedWeaponId);
    setAllocatedIds(new Set([tree.originNodeId]));
    setAvailablePoints(2);
    setPreviewTreeOpen(false);
    setScreen('PLAYING');
    setRunKey((k) => k + 1);
  }, [selectedCharacterId, selectedWeaponId]);

  // Mount & start GameEngine whenever a new run begins
  useEffect(() => {
    if (runKey === 0 || screen === 'LOADOUT') return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const tree = getSkillTree(selectedCharacterId, selectedWeaponId);
    const initialSet = new Set<string>([tree.originNodeId]);

    const engine = new GameEngine(
      canvas,
      activeMap,
      activeCharacter,
      activeWeapon,
      tree,
      initialSet,
      {
        onHudUpdate: (snap) => {
          setHud(snap);
          setAvailablePoints(snap.skillPoints);
        },
        onVictory: (snap) => {
          setHud(snap);
          commitRecord(snap, true);
          setScreen('VICTORY');
        },
        onDefeat: (snap) => {
          setHud(snap);
          commitRecord(snap, false);
          setScreen('DEFEAT');
        },
      },
      pacingMode
    );

    engineRef.current = engine;
    engine.start();

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
    // Intentionally tied strictly to runKey so pausing/skill-tree never resets the active game
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runKey]);

  // Sync engine pause state with UI screen state
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setPaused(screen !== 'PLAYING');
  }, [screen]);

  // Global keyboard shortcuts (Tab / K for Skill Tree, Esc for Pause/Resume)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (screen === 'LOADOUT') {
        if (e.code === 'Escape' && previewTreeOpen) {
          setPreviewTreeOpen(false);
        }
        return;
      }

      if (e.code === 'Tab' || e.code === 'KeyK') {
        if (screen === 'PLAYING' || screen === 'SKILL_TREE') {
          e.preventDefault();
          setScreen((prev) => (prev === 'SKILL_TREE' ? 'PLAYING' : 'SKILL_TREE'));
        }
      } else if (e.code === 'Escape') {
        if (screen === 'SKILL_TREE' || screen === 'PAUSED') {
          setScreen('PLAYING');
        } else if (screen === 'PLAYING') {
          setScreen('PAUSED');
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, previewTreeOpen]);

  const handleAllocateSkillNode = (nodeId: string) => {
    if (!canAllocateNode(activeSkillTree, allocatedIds, nodeId, availablePoints)) {
      return;
    }
    const nextAllocated = new Set(allocatedIds);
    nextAllocated.add(nodeId);
    const nextPoints = Math.max(0, availablePoints - 1);
    setAllocatedIds(nextAllocated);
    setAvailablePoints(nextPoints);
    engineRef.current?.applySkillAllocation(nextAllocated, nextPoints);
  };

  const returnToLoadout = () => {
    engineRef.current?.destroy();
    engineRef.current = null;
    setScreen('LOADOUT');
  };

  if (screen === 'LOADOUT') {
    return (
      <>
        <LoadoutScreen
          selectedMapId={selectedMapId}
          selectedCharacterId={selectedCharacterId}
          selectedWeaponId={selectedWeaponId}
          pacingMode={pacingMode}
          onSelectMap={setSelectedMapId}
          onSelectCharacter={handleSelectCharacter}
          onSelectWeapon={setSelectedWeaponId}
          onSelectPacing={setPacingMode}
          onStartMission={startNewRun}
          onPreviewSkillTree={() => {
            soundEngine.init();
            setPreviewTreeOpen(true);
          }}
          muted={muted}
          onToggleMute={handleToggleMute}
          record={record}
        />

        {previewTreeOpen && (
          <SkillTreeCanvas
            tree={activeSkillTree}
            character={activeCharacter}
            weapon={activeWeapon}
            allocatedIds={new Set([activeSkillTree.originNodeId])}
            availablePoints={0}
            previewOnly
            onAllocate={() => {}}
            onClose={() => setPreviewTreeOpen(false)}
          />
        )}
      </>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0b0a0a] select-none">
      {/* Live 60FPS HTML5 Game Canvas */}
      <canvas ref={canvasRef} className="block h-full w-full" />

      {/* Active Gameplay HUD */}
      <GameHUD
        hud={hud}
        weapon={activeWeapon}
        muted={muted}
        onOpenSkillTree={() => setScreen('SKILL_TREE')}
        onTogglePause={() => setScreen((prev) => (prev === 'PAUSED' ? 'PLAYING' : 'PAUSED'))}
        onToggleMute={handleToggleMute}
        onToggleAim={() => engineRef.current?.toggleManualAim()}
        onTriggerDash={() => engineRef.current?.triggerJumpPackDash()}
        onTriggerUltimate={() => engineRef.current?.triggerUltimate()}
      />

      {/* Interactive PoE-Style Pan/Zoom Skill Graph */}
      {screen === 'SKILL_TREE' && (
        <SkillTreeCanvas
          tree={activeSkillTree}
          character={activeCharacter}
          weapon={activeWeapon}
          allocatedIds={allocatedIds}
          availablePoints={availablePoints}
          onAllocate={handleAllocateSkillNode}
          onClose={() => setScreen('PLAYING')}
        />
      )}

      {/* Pause Overlay */}
      {screen === 'PAUSED' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="gothic-panel w-full max-w-sm p-6 text-center">
            <h2 className="font-display text-2xl font-bold tracking-widest text-[#f3ead8]">
              BATTLE PAUSED
            </h2>
            <p className="mt-1.5 text-xs text-[#a89b87]">
              {activeMap.name} · {activeWeapon.name}
            </p>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => setScreen('PLAYING')}
                className="gothic-button-primary w-full py-2.5 text-xs font-bold tracking-wider text-[#fdf6e7]"
              >
                Resume Battle
              </button>
              <button
                type="button"
                onClick={() => setScreen('SKILL_TREE')}
                className="w-full border border-[#ad8844]/45 bg-[#1b1715] py-2.5 text-xs font-semibold text-[#e6d7bd] transition-colors hover:border-[#d4a652] hover:text-white"
              >
                Open Skill Tree ({availablePoints} pts)
              </button>
              <button
                type="button"
                onClick={startNewRun}
                className="w-full border border-[#3f362e] bg-[#141211] py-2.5 text-xs font-medium text-[#c5b8a3] transition-colors hover:border-[#ad8844] hover:text-white"
              >
                Restart Mission
              </button>
              <button
                type="button"
                onClick={returnToLoadout}
                className="w-full border border-[#3f362e] bg-[#141211] py-2.5 text-xs font-medium text-[#b5a68e] transition-colors hover:border-[#991b1b] hover:text-[#fca5a5]"
              >
                Return to Loadout
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Victory / Defeat Modal */}
      {(screen === 'VICTORY' || screen === 'DEFEAT') && (
        <EndScreenModal
          victory={screen === 'VICTORY'}
          snapshot={hud}
          map={activeMap}
          weapon={activeWeapon}
          onPlayAgain={startNewRun}
          onChangeLoadout={returnToLoadout}
        />
      )}
    </div>
  );
}
