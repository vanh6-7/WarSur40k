import React from 'react';
import { Crown, Skull, RotateCcw, ArrowLeft } from 'lucide-react';
import { HudSnapshot, MapConfig, WeaponConfig } from '../types/game';

interface EndScreenModalProps {
  victory: boolean;
  snapshot: HudSnapshot;
  map: MapConfig;
  weapon: WeaponConfig;
  onPlayAgain: () => void;
  onChangeLoadout: () => void;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const EndScreenModal: React.FC<EndScreenModalProps> = ({
  victory,
  snapshot,
  map,
  weapon,
  onPlayAgain,
  onChangeLoadout,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="gothic-panel w-full max-w-lg p-7 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center border border-[#d4a652] bg-[#211413]">
          {victory ? (
            <Crown className="h-8 w-8 text-[#f0c975]" />
          ) : (
            <Skull className="h-8 w-8 text-[#dc2626]" />
          )}
        </div>

        <h2
          className={`font-display mt-4 text-3xl font-extrabold tracking-widest ${
            victory ? 'text-[#f0c975]' : 'text-[#e05252]'
          }`}
        >
          {victory ? map.victoryTitle : 'FALLEN IN BATTLE'}
        </h2>
        <p className="mt-2 text-xs text-[#b5a68e]">
          {victory
            ? map.victorySubtitle
            : 'Only in death does duty end. Refine your skill doctrine and strike again.'}
        </p>

        <div className="mt-6 grid grid-cols-2 gap-3 border-y border-[#ad8844]/25 py-5 text-left">
          <div className="bg-[#12100f] p-3">
            <div className="text-xs text-[#8f8270]">Xenos Slain</div>
            <div className="font-mono-tabular mt-0.5 text-xl font-bold text-[#f3ead8]">
              {snapshot.kills}
            </div>
          </div>
          <div className="bg-[#12100f] p-3">
            <div className="text-xs text-[#8f8270]">Time Survived</div>
            <div className="font-mono-tabular mt-0.5 text-xl font-bold text-[#f3ead8]">
              {formatClock(snapshot.elapsedSec)}
            </div>
          </div>
          <div className="bg-[#12100f] p-3">
            <div className="text-xs text-[#8f8270]">Act / Level</div>
            <div className="font-mono-tabular mt-0.5 text-lg font-bold text-[#d4a652]">
              Act {snapshot.actNumber} · Lvl {snapshot.level}
            </div>
          </div>
          <div className="bg-[#12100f] p-3">
            <div className="text-xs text-[#8f8270]">Total Damage</div>
            <div className="font-mono-tabular mt-0.5 text-lg font-bold text-[#f3ead8]">
              {snapshot.damageDealt.toLocaleString()}
            </div>
          </div>
        </div>

        <div className="mt-3 text-xs text-[#9b8d79]">
          Wargear: <span className="text-[#ebe3d5]">{weapon.name}</span>
          <span aria-hidden="true"> · </span>
          Doctrines: <span className="font-mono-tabular text-[#d4a652]">{snapshot.allocatedCount}</span>
          <span aria-hidden="true"> · </span>
          Hive Mutations:{' '}
          <span className="font-mono-tabular text-[#c084fc]">
            {snapshot.activeMutations.length}
          </span>
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onChangeLoadout}
            className="flex flex-1 items-center justify-center gap-2 border border-[#ad8844]/45 bg-[#191615] px-4 py-3 text-xs font-semibold text-[#e6d7bd] transition-colors hover:border-[#d4a652] hover:text-white whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Change Loadout</span>
          </button>
          <button
            type="button"
            onClick={onPlayAgain}
            className="gothic-button-primary flex flex-1 items-center justify-center gap-2 px-4 py-3 text-xs font-bold tracking-wider text-[#fdf6e7] whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Play Again</span>
          </button>
        </div>
      </div>
    </div>
  );
};
