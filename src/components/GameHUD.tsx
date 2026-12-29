import React from 'react';
import {
  Activity,
  CloudSnow,
  Crosshair,
  Droplets,
  Flame,
  GitBranch,
  HeartPulse,
  Pause,
  Radio,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Target,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { ActiveMutationInfo, HudSnapshot, MutationId, WeaponConfig } from '../types/game';

interface GameHUDProps {
  hud: HudSnapshot;
  weapon: WeaponConfig;
  muted: boolean;
  onOpenSkillTree: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onToggleAim: () => void;
  onTriggerDash: () => void;
  onTriggerUltimate: () => void;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function MutationIcon({ id, color }: { id: MutationId; color: string }) {
  const props = { className: 'h-3 w-3 shrink-0', style: { color } };
  switch (id) {
    case 'chitinous_hardening':
      return <Shield {...props} />;
    case 'blast_absorbing_carapace':
      return <Flame {...props} />;
    case 'acidic_hemolymph':
      return <Droplets {...props} />;
    case 'synaptic_reflexes':
      return <Zap {...props} />;
    case 'adrenal_glands':
      return <Activity {...props} />;
    case 'regenerative_sacs':
      return <HeartPulse {...props} />;
    case 'spore_burst':
      return <Sparkles {...props} />;
    case 'apex_synapse_brood':
      return <Radio {...props} />;
  }
}

const MutationChip: React.FC<{ mutation: ActiveMutationInfo }> = ({ mutation }) => {
  return (
    <div className="group pointer-events-auto relative">
      <div
        className="flex cursor-help items-center gap-1.5 border bg-[#120e0f]/90 px-2 py-0.5 text-[11px] font-medium text-[#e7dcc9] transition-colors hover:bg-[#1e1719]"
        style={{ borderColor: `${mutation.color}66` }}
      >
        <MutationIcon id={mutation.id} color={mutation.color} />
        <span className="whitespace-nowrap">{mutation.shortLabel}</span>
      </div>

      {/* Hover Tooltip */}
      <div className="pointer-events-none invisible absolute left-1/2 top-full z-40 mt-1.5 w-60 -translate-x-1/2 border border-[#ad8844]/50 bg-[#100d0d]/95 p-2.5 text-left opacity-0 shadow-xl transition-opacity duration-150 group-hover:visible group-hover:opacity-100">
        <div className="flex items-center justify-between gap-2">
          <span className="font-display text-xs font-bold" style={{ color: mutation.color }}>
            {mutation.name}
          </span>
          <span className="text-[10px] text-[#9b8d79]">
            {mutation.category === 'counter' ? 'Counter' : 'Escalation'}
          </span>
        </div>
        <p className="mt-1 text-[11px] leading-snug text-[#d4c7b2]">{mutation.description}</p>
        <div className="mt-1.5 font-mono-tabular text-[10px] text-[#d4a652]">
          {mutation.effectTag} · Active {formatClock(mutation.activatedAtSec)}
        </div>
      </div>
    </div>
  );
};

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  weapon,
  muted,
  onOpenSkillTree,
  onTogglePause,
  onToggleMute,
  onToggleAim,
  onTriggerDash,
  onTriggerUltimate,
}) => {
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const shieldPct =
    hud.maxShield > 0
      ? Math.max(0, Math.min(100, (hud.shield / Math.max(1, hud.maxShield)) * 100))
      : 0;
  const xpPct = Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpToNext)) * 100));
  const bossPct = Math.max(0, Math.min(100, (hud.bossHp / Math.max(1, hud.bossMaxHp)) * 100));
  const miniBossPct = Math.max(
    0,
    Math.min(100, (hud.miniBossHp / Math.max(1, hud.miniBossMaxHp)) * 100)
  );
  const dashReady = hud.dashCooldown <= 0.05 && !hud.isDashing;
  const dashCdRatio =
    hud.dashMaxCooldown > 0
      ? Math.max(0, Math.min(1, hud.dashCooldown / hud.dashMaxCooldown))
      : 0;
  const ultActive = hud.ultActiveTimer > 0.05;
  const ultReady = !ultActive && hud.ultCooldown <= 0.05;
  const ultCdRatio =
    hud.ultMaxCooldown > 0
      ? Math.max(0, Math.min(1, hud.ultCooldown / hud.ultMaxCooldown))
      : 0;
  const ultActiveRatio =
    hud.ultMaxDuration > 0
      ? Math.max(0, Math.min(1, hud.ultActiveTimer / hud.ultMaxDuration))
      : 0;
  const isMeleeWeapon = weapon.archetype === 'melee';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 md:p-5">
      {/* Top Row: Vitality/XP | Wave, Mutations & Boss | Controls */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Vitality, Shield, Armor, Level & Gene-Seed XP */}
        <div className="gothic-panel pointer-events-auto w-64 p-3 md:w-72">
          <div className="flex items-baseline justify-between text-xs">
            <span className="font-display font-bold tracking-wide text-[#f0e4ce]">
              HP {hud.hp}/{hud.maxHp}
            </span>
            <span className="font-mono-tabular text-[#b5a68e]">
              {hud.maxShield > 0 ? `Shield ${hud.shield} · ` : ''}Armor {hud.armor}
            </span>
          </div>
          <div className="mt-1.5 h-3 w-full overflow-hidden border border-[#524333] bg-[#1a0d0d]">
            <div
              className="h-full bg-gradient-to-r from-[#7f1d1d] via-[#b91c1c] to-[#dc2626] transition-[width] duration-150"
              style={{ width: `${hpPct}%` }}
            />
          </div>
          {hud.maxShield > 0 && (
            <div className="mt-1 h-1.5 w-full overflow-hidden border border-[#1d4ed8]/60 bg-[#0b1526]">
              <div
                className="h-full bg-gradient-to-r from-[#0284c7] to-[#7dd3fc] transition-[width] duration-150"
                style={{ width: `${shieldPct}%` }}
              />
            </div>
          )}

          <div className="mt-2.5 flex items-baseline justify-between text-xs">
            <span className="font-mono-tabular font-semibold text-[#93c5fd]">
              Level {hud.level}
            </span>
            <span className="font-mono-tabular text-[#9b8d79]">
              {Math.floor(hud.xp)}/{hud.xpToNext} XP
            </span>
          </div>
          <div className="mt-1 h-2 w-full overflow-hidden border border-[#3a4559] bg-[#0c1322]">
            <div
              className="h-full bg-gradient-to-r from-[#1d4ed8] to-[#60a5fa] transition-[width] duration-150"
              style={{ width: `${xpPct}%` }}
            />
          </div>

          <div className="mt-2 truncate text-[11px] text-[#9e907b]">
            {weapon.name} · {hud.allocatedCount} Nodes
          </div>
        </div>

        {/* Top-Center: Clock, Active Hive Mutations, Mini-Boss / Boss Bars & Banners */}
        <div className="flex max-w-xl flex-col items-center gap-1.5">
          <div className="gothic-panel px-5 py-2 text-center">
            <div className="flex items-baseline justify-center gap-2">
              <span className="font-mono-tabular text-lg font-bold tracking-wider text-[#f4ecdd]">
                {formatClock(hud.elapsedSec)}
              </span>
              <span className="font-mono-tabular text-[11px] text-[#8f8270]">
                / {formatClock(hud.durationSec)}
              </span>
            </div>
            <div className="text-xs font-medium text-[#d4a652]">
              {hud.actTitle} · Wave {hud.waveNumber}
            </div>
            {hud.environmentAlert && (
              <div className="mt-0.5 flex items-center justify-center gap-1.5 text-[11px] font-medium text-[#93c5fd]">
                {hud.environmentAlert.includes('Squall') ? (
                  <CloudSnow className="h-3 w-3 text-[#7dd3fc]" />
                ) : (
                  <Radio className="h-3 w-3 text-[#c084fc]" />
                )}
                <span>{hud.environmentAlert}</span>
              </div>
            )}
          </div>

          {/* Active Hive Mind Mutations Row (Compact, Hover for Tooltip) */}
          {hud.activeMutations.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-1">
              {hud.activeMutations.map((m) => (
                <MutationChip key={m.id} mutation={m} />
              ))}
            </div>
          )}

          {/* Mini-Boss Health Bar */}
          {hud.miniBossActive && (
            <div className="gothic-panel w-72 border-[#d97706]/70 px-4 py-2 md:w-88">
              <div className="flex items-center justify-between text-xs">
                <span className="font-display font-bold tracking-wider text-[#fcd34d]">
                  {hud.miniBossName}
                </span>
                <span className="font-mono-tabular font-semibold text-[#f3ead8]">
                  {hud.miniBossHp}/{hud.miniBossMaxHp}
                </span>
              </div>
              <div className="mt-1 h-2.5 w-full overflow-hidden border border-[#92400e] bg-[#1a1008]">
                <div
                  className="h-full bg-gradient-to-r from-[#b45309] via-[#d97706] to-[#fbbf24] transition-[width] duration-150"
                  style={{ width: `${miniBossPct}%` }}
                />
              </div>
            </div>
          )}

          {/* Final Boss Health Bar */}
          {hud.bossActive && (
            <div className="gothic-panel w-72 border-[#dc2626]/70 px-4 py-2.5 md:w-96">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-display font-bold tracking-wider text-[#fca5a5]">
                  {hud.bossName}
                  {hud.bossPhase === 2 ? ' · PHASE II' : ''}
                </span>
                <span className="font-mono-tabular font-semibold text-[#f3ead8]">
                  {hud.bossHp}/{hud.bossMaxHp}
                </span>
              </div>
              <div className="mt-1.5 h-3 w-full overflow-hidden border border-[#991b1b] bg-[#1a0a0a]">
                <div
                  className={`h-full transition-[width] duration-150 ${
                    hud.bossPhase === 2
                      ? 'bg-gradient-to-r from-[#7e22ce] via-[#dc2626] to-[#f43f5e]'
                      : 'bg-gradient-to-r from-[#991b1b] via-[#dc2626] to-[#f97316]'
                  }`}
                  style={{ width: `${bossPct}%` }}
                />
              </div>
            </div>
          )}

          {/* Boss Entrance & Phase II Proclamation Banner */}
          {hud.bossBanner && (
            <div
              className="w-full max-w-lg border-y-2 bg-[#110809]/95 px-6 py-2.5 text-center shadow-[0_8px_28px_rgba(0,0,0,0.85)]"
              style={{ borderColor: hud.bossBanner.color }}
            >
              <div className="flex items-center justify-center gap-2 text-[10px] font-bold tracking-[0.22em] text-[#e7dcc9]/80 uppercase">
                <Skull className="h-3.5 w-3.5" style={{ color: hud.bossBanner.color }} />
                <span>
                  {hud.bossBanner.tier === 'apex'
                    ? 'APEX BIO-TITAN DETECTED'
                    : hud.bossBanner.tier === 'phase2'
                      ? 'SYNAPTIC OVERDRIVE · PHASE II'
                      : 'SYNAPSE VANGUARD ELITE'}
                </span>
                <Skull className="h-3.5 w-3.5" style={{ color: hud.bossBanner.color }} />
              </div>
              <div
                className="mt-0.5 font-display text-sm font-bold tracking-[0.14em] md:text-base"
                style={{ color: hud.bossBanner.color }}
              >
                {hud.bossBanner.title}
              </div>
              <div className="mt-0.5 text-[11px] text-[#e5dac6]">
                {hud.bossBanner.subtitle}
              </div>
            </div>
          )}

          {/* Hive Mind Adaptation Proclamation Banner */}
          {hud.mutationBanner && !hud.bossBanner && (
            <div
              className="border-y bg-[#12090e]/90 px-6 py-2 text-center shadow-lg"
              style={{ borderColor: `${hud.mutationBanner.color}99` }}
            >
              <div
                className="font-display text-xs font-bold tracking-widest md:text-sm"
                style={{ color: hud.mutationBanner.color }}
              >
                {hud.mutationBanner.title}
              </div>
              <div className="mt-0.5 text-[11px] text-[#e5dac6]">
                {hud.mutationBanner.subtitle}
              </div>
            </div>
          )}

          {/* Wave Announcement Banner */}
          {hud.waveAnnouncement && !hud.mutationBanner && !hud.bossBanner && (
            <div className="border-y border-[#d4a652]/60 bg-[#0d0a0a]/85 px-6 py-1.5 font-display text-xs font-bold tracking-widest text-[#f3dfae] md:text-sm">
              {hud.waveAnnouncement}
            </div>
          )}
        </div>

        {/* Top-Right: Kills + Utility Controls */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div className="gothic-panel flex items-center gap-3 px-4 py-2">
            <Skull className="h-4 w-4 text-[#d4a652]" />
            <span className="font-mono-tabular text-base font-bold text-[#f4ecdd]">
              {hud.kills}
            </span>
            <span className="text-xs text-[#9b8d79]">Slain</span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleAim}
              title="Toggle Auto-Aim / Mouse Aim (M)"
              className="flex items-center gap-1.5 border border-[#ad8844]/40 bg-[#141110]/90 px-2.5 py-1.5 text-xs font-medium text-[#d8cbb5] transition-colors hover:border-[#d4a652] hover:text-white whitespace-nowrap"
            >
              <Crosshair className="h-3.5 w-3.5 text-[#d4a652]" />
              <span>{hud.isManualAim ? 'Mouse Aim' : 'Auto Aim'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              title="Mute / Unmute Sound"
              className="flex h-8 w-8 items-center justify-center border border-[#ad8844]/40 bg-[#141110]/90 text-[#d8cbb5] transition-colors hover:border-[#d4a652] hover:text-white"
            >
              {muted ? (
                <VolumeX className="h-4 w-4 text-[#ef4444]" />
              ) : (
                <Volume2 className="h-4 w-4 text-[#d4a652]" />
              )}
            </button>

            <button
              type="button"
              onClick={onTogglePause}
              title="Pause Game (Esc)"
              className="flex h-8 w-8 items-center justify-center border border-[#ad8844]/40 bg-[#141110]/90 text-[#d8cbb5] transition-colors hover:border-[#d4a652] hover:text-white"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Row: Active Tactical Skills Bar + Skill Tree */}
      <div className="flex items-end justify-center pb-1">
        <div className="pointer-events-auto flex flex-wrap items-stretch justify-center gap-2.5">
          {/* Active Skill 1: Jump Pack Dash [SPACE] */}
          <button
            type="button"
            onClick={onTriggerDash}
            title="Jump Pack Assault Dash (Space / Shift) — Brief invulnerability + Ceramite Slam"
            className={`relative flex min-w-[144px] items-center gap-2.5 overflow-hidden border px-3.5 py-2 text-left transition-all whitespace-nowrap ${
              hud.isDashing
                ? 'border-[#fbbf24] bg-[#2c170b]/95 text-[#fef3c7] shadow-[0_0_18px_rgba(245,158,11,0.55)]'
                : dashReady
                  ? 'border-[#d4a652]/80 bg-[#171311]/95 text-[#f4ecdd] hover:border-[#f0c975] hover:bg-[#231c18]'
                  : 'border-[#3f352c] bg-[#110f0e]/90 text-[#9b8d79]'
            }`}
          >
            {/* Cooldown Sweep Overlay */}
            {!dashReady && !hud.isDashing && (
              <div
                className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#050404]/75 transition-[height] duration-100"
                style={{ height: `${dashCdRatio * 100}%` }}
              />
            )}

            <div
              className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center border ${
                hud.isDashing
                  ? 'border-[#fbbf24] bg-[#7c2d12]'
                  : dashReady
                    ? 'border-[#d4a652]/70 bg-[#261a10]'
                    : 'border-[#3a322b] bg-[#171413]'
              }`}
            >
              <Flame
                className={`h-4 w-4 ${
                  hud.isDashing
                    ? 'text-[#fef08a]'
                    : dashReady
                      ? 'text-[#f59e0b]'
                      : 'text-[#6e6457]'
                }`}
              />
            </div>

            <div className="relative z-10 flex flex-col">
              <div className="flex items-center gap-1.5">
                <span className="font-display text-xs font-bold tracking-wider">Jump Pack</span>
                <span className="font-mono-tabular text-[10px] text-[#b5a68e]">[Space]</span>
              </div>
              <span
                className={`font-mono-tabular text-[11px] font-semibold ${
                  hud.isDashing
                    ? 'text-[#fde047]'
                    : dashReady
                      ? 'text-[#fbbf24]'
                      : 'text-[#9b8d79]'
                }`}
              >
                {hud.isDashing
                  ? 'THRUSTING'
                  : dashReady
                    ? 'READY'
                    : `${hud.dashCooldown.toFixed(1)}s`}
              </span>
            </div>
          </button>

          {/* Center: 49-Node Skill Tree Trigger */}
          <button
            type="button"
            onClick={onOpenSkillTree}
            className={`relative flex items-center gap-2.5 px-5 py-2 text-sm font-semibold transition-all whitespace-nowrap ${
              hud.skillPoints > 0
                ? 'gothic-button-primary text-[#fdf6e7] ring-2 ring-[#f0c975]/55'
                : 'gothic-panel text-[#d8cbb5] hover:border-[#d4a652] hover:text-white'
            }`}
          >
            <GitBranch className="h-4 w-4 text-[#f0c975]" />
            <span className="font-display text-xs font-bold tracking-wider md:text-sm">
              Skill Tree
            </span>
            <span className="font-mono-tabular text-[11px] opacity-75">[Tab]</span>

            {hud.skillPoints > 0 && (
              <span className="ml-0.5 flex h-5 min-w-5 items-center justify-center border border-[#f0c975] bg-[#7f1d1d] px-1.5 font-mono-tabular text-xs font-bold text-[#fef08a] shadow-md">
                +{hud.skillPoints}
              </span>
            )}
          </button>

          {/* Active Skill 2: Class Ultimate [Q] */}
          <button
            type="button"
            onClick={onTriggerUltimate}
            title={`${hud.ultName} (Q / E) — Kills accelerate recharge`}
            className={`relative flex min-w-[178px] items-center gap-2.5 overflow-hidden border px-3.5 py-2 text-left transition-all whitespace-nowrap ${
              ultActive
                ? isMeleeWeapon
                  ? 'border-[#f87171] bg-[#300d12]/95 text-[#fef2f2] shadow-[0_0_22px_rgba(220,38,38,0.6)]'
                  : 'border-[#fde047] bg-[#2b200a]/95 text-[#fefce8] shadow-[0_0_22px_rgba(250,204,21,0.55)]'
                : ultReady
                  ? isMeleeWeapon
                    ? 'border-[#dc2626] bg-[#220e10]/95 text-[#fee2e2] ring-1 ring-[#f87171]/60 hover:border-[#fca5a5]'
                    : 'border-[#eab308] bg-[#211a0c]/95 text-[#fef9c3] ring-1 ring-[#fde047]/60 hover:border-[#fef08a]'
                  : 'border-[#3f352c] bg-[#110f0e]/90 text-[#9b8d79]'
            }`}
          >
            {/* Cooldown Sweep Overlay */}
            {!ultReady && !ultActive && (
              <div
                className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#050404]/75 transition-[height] duration-100"
                style={{ height: `${ultCdRatio * 100}%` }}
              />
            )}

            {/* Live Active Duration Drain Bar */}
            {ultActive && (
              <div
                className={`pointer-events-none absolute inset-x-0 bottom-0 h-1 transition-[width] duration-75 ${
                  isMeleeWeapon ? 'bg-[#ef4444]' : 'bg-[#facc15]'
                }`}
                style={{ width: `${ultActiveRatio * 100}%` }}
              />
            )}

            <div
              className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center border ${
                ultActive
                  ? isMeleeWeapon
                    ? 'border-[#fca5a5] bg-[#991b1b]'
                    : 'border-[#fef08a] bg-[#854d0e]'
                  : ultReady
                    ? isMeleeWeapon
                      ? 'border-[#dc2626]/80 bg-[#3a1215]'
                      : 'border-[#eab308]/80 bg-[#32260d]'
                    : 'border-[#3a322b] bg-[#171413]'
              }`}
            >
              {isMeleeWeapon ? (
                <Swords
                  className={`h-4 w-4 ${
                    ultActive
                      ? 'text-[#fef08a]'
                      : ultReady
                        ? 'text-[#f87171]'
                        : 'text-[#6e6457]'
                  }`}
                />
              ) : (
                <Target
                  className={`h-4 w-4 ${
                    ultActive
                      ? 'text-[#fef08a]'
                      : ultReady
                        ? 'text-[#facc15]'
                        : 'text-[#6e6457]'
                  }`}
                />
              )}
            </div>

            <div className="relative z-10 flex flex-col">
              <div className="flex items-center gap-1.5">
                <span className="font-display text-xs font-bold tracking-wider">
                  {hud.ultName}
                </span>
                <span className="font-mono-tabular text-[10px] text-[#b5a68e]">[Q]</span>
              </div>
              <span
                className={`font-mono-tabular text-[11px] font-semibold ${
                  ultActive
                    ? 'text-[#fde047]'
                    : ultReady
                      ? isMeleeWeapon
                        ? 'text-[#fca5a5]'
                        : 'text-[#fde047]'
                      : 'text-[#9b8d79]'
                }`}
              >
                {ultActive
                  ? `ACTIVE ${hud.ultActiveTimer.toFixed(1)}s`
                  : ultReady
                    ? 'READY TO UNLEASH'
                    : `${Math.ceil(hud.ultCooldown)}s · Kills -CD`}
              </span>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};
