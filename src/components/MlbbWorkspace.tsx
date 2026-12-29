import { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Minus,
  Plus,
  RotateCcw,
  Send,
  Shield,
  Sparkles,
} from 'lucide-react';
import {
  isMythicTier,
  MLBB_DIVISION_TIERS,
  MLBB_MYTHIC_MILESTONES,
  type MlbbDivision,
  type MlbbTierId,
} from '../engines/mlbb/config';
import { calculateMlbbProgress, type MlbbRankState } from '../engines/mlbb/progression';
import type {
  AppState,
  OverlayAccent,
  OverlayConfig,
  OverlayPreset,
  PublicOverlaySnapshot,
} from '../types/hahastream';
import { computeGameStats, formatClockTime, formatOverlayUrl } from '../lib/stats';
import { OverlayRenderer } from './OverlayRenderer';
import { OverlayThemePicker } from './OverlayThemePicker';
import { RankEmblem } from './RankEmblem';

interface MlbbWorkspaceProps {
  state: AppState;
  snapshot: PublicOverlaySnapshot;
  isTestPing: boolean;
  onRecordMatch: (opts: {
    outcome: 'win' | 'loss';
    starProtectionUsed?: boolean;
    starRaisingBonus?: number;
  }) => void;
  onUndoLast: () => void;
  onUpdateRank: (patch: Partial<MlbbRankState>) => void;
  onUpdateProfile: (patch: { playerName?: string; playerTag?: string; baseWins?: number; baseLosses?: number }) => void;
  onUpdateOverlay: (next: OverlayConfig) => void;
  onSendTestPing: () => void;
}

const ACCENTS: Array<{ color: OverlayAccent; label: string }> = [
  { color: '#f5b544', label: 'Gold' },
  { color: '#48b8d8' as OverlayAccent, label: 'Cyan' },
  { color: '#36b3a8', label: 'Teal' },
  { color: '#ededed', label: 'Chalk' },
  { color: '#e06c75', label: 'Coral' },
];

const PRESETS: Array<{ id: OverlayPreset; label: string; size: string }> = [
  { id: 'rank-goal', label: 'Rank card', size: '460 × 200' },
  { id: 'stacked-corner', label: 'Stacked', size: '290 × 320' },
  { id: 'compact-bar', label: 'Compact bar', size: '620 × 100' },
  { id: 'broadcast-strip', label: 'Strip', size: '660 × 120' },
  { id: 'minimal-score', label: 'Minimal', size: '380 × 80' },
];

export function MlbbWorkspace({
  state,
  snapshot,
  isTestPing,
  onRecordMatch,
  onUndoLast,
  onUpdateRank,
  onUpdateProfile,
  onUpdateOverlay,
  onSendTestPing,
}: MlbbWorkspaceProps) {
  const [tab, setTab] = useState<'tracker' | 'overlay' | 'profile'>('tracker');
  const [copied, setCopied] = useState(false);

  const mlbb = state.mlbb;
  const progress = calculateMlbbProgress(mlbb.rank);
  const stats = computeGameStats(state.matches, 'mlbb', mlbb.profile.baseWins, mlbb.profile.baseLosses);
  const matches = state.matches.filter((m) => m.gameType === 'mlbb').slice(0, 6);
  const overlayUrl = formatOverlayUrl(state.server.bindHost, state.server.port, state.server.token, 'mlbb');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(overlayUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const selectTier = (tier: MlbbTierId) => {
    if (isMythicTier(tier)) {
      const m = MLBB_MYTHIC_MILESTONES.find((x) => x.id === tier)!;
      onUpdateRank({ tier, division: null, stars: Math.max(m.minStars, isMythicTier(mlbb.rank.tier) ? mlbb.rank.stars : m.minStars) });
      onUpdateOverlay({ ...mlbb.overlay, accentColor: m.accent as OverlayAccent });
    } else {
      const d = MLBB_DIVISION_TIERS.find((x) => x.id === tier)!;
      onUpdateRank({ tier, division: d.divisions[0], stars: 0 });
      onUpdateOverlay({ ...mlbb.overlay, accentColor: d.accent as OverlayAccent });
    }
  };

  return (
    <div className="flex flex-col gap-5 studio-enter">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <RankEmblem emblemId={progress.emblemId} size={52} animate={false} />
          <div>
            <h1 className="text-[28px] font-bold tracking-[-0.025em] text-ink leading-[1.1]">
              Mobile Legends
            </h1>
            <p className="mt-1 text-[13px] font-mono text-ink-muted tabular">
              {progress.displayLabel} · {progress.currentStars}★ · Next: {progress.nextRankLabel}
            </p>
          </div>
        </div>

        {/* Sub-navigation pills */}
        <div className="inline-flex items-center p-1 rounded-full bg-card border border-hairline">
          {(
            [
              { id: 'tracker', label: 'Rank & match' },
              { id: 'overlay', label: 'Overlay MLBB' },
              { id: 'profile', label: 'Profil & target' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`h-8 px-4 rounded-full text-[13px] font-medium transition-colors duration-150 ${
                tab === t.id ? 'bg-paper text-ink-dark font-semibold' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      {/* Live Preview Stage (always visible so changes reflect instantly) */}
      <section className="bento-card overflow-hidden">
        <div className="px-5 py-3 border-b border-hairline flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-[13px]">
            <span className="font-semibold text-ink">Live MLBB overlay</span>
            <span className="font-mono text-[11px] text-ink-muted">?game=mlbb</span>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onSendTestPing} className="studio-btn-secondary h-8 px-3 text-[12px]">
              <Send size={13} strokeWidth={1.7} />
              <span>Test notif</span>
            </button>
            <button type="button" onClick={handleCopy} className="studio-btn-primary h-8 px-3.5 text-[12px]">
              {copied ? <Check size={13} strokeWidth={2} /> : <Copy size={13} strokeWidth={1.8} />}
              <span>{copied ? 'Disalin' : 'Copy URL'}</span>
            </button>
            <a href={overlayUrl} target="_blank" rel="noreferrer" className="studio-btn-secondary h-8 px-2.5">
              <ExternalLink size={13} strokeWidth={1.7} />
            </a>
          </div>
        </div>
        <div
          className={`min-h-[210px] p-6 flex items-center justify-center overflow-x-auto ${
            tab === 'overlay' ? 'overlay-checker' : 'overlay-sim-frame'
          }`}
        >
          <OverlayRenderer snapshot={snapshot} isTestPing={isTestPing} />
        </div>
      </section>

      {tab === 'tracker' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Match actions + Star rules */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            <section className="bento-card p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-[16px] font-semibold text-ink">Catat hasil match</h2>
                  <p className="text-[12px] text-ink-muted mt-0.5">
                    Promosi, demosi, Star Protection, & milestone Mythic dihitung otomatis oleh MLBB Engine
                  </p>
                </div>
                <span className="font-mono text-[12px] text-ink-secondary tabular">
                  {stats.wins}W – {stats.losses}L ({stats.winRate.toFixed(0)}%)
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <button
                  type="button"
                  onClick={() => onRecordMatch({ outcome: 'win' })}
                  className="studio-btn-primary h-11"
                >
                  <Plus size={15} strokeWidth={2.2} />
                  <span>Win (+1★)</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRecordMatch({ outcome: 'win', starRaisingBonus: 1 })}
                  className="h-11 rounded-full bg-gold/15 border border-gold/40 text-gold text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-gold/25 transition-colors duration-150"
                >
                  <Sparkles size={14} strokeWidth={2} />
                  <span>+2★ Bonus</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRecordMatch({ outcome: 'loss' })}
                  className="studio-btn-secondary h-11"
                >
                  <Minus size={15} strokeWidth={2} />
                  <span>Loss (−1★)</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRecordMatch({ outcome: 'loss', starProtectionUsed: true })}
                  className="h-11 rounded-full bg-signal/15 border border-signal/35 text-signal text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-signal/25 transition-colors duration-150"
                >
                  <Shield size={14} strokeWidth={2} />
                  <span>Protected</span>
                </button>
              </div>

              <div className="pt-3 border-t border-hairline grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[12px] text-ink-muted">Win awal (season)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={mlbb.profile.baseWins === 0 ? '' : String(mlbb.profile.baseWins)}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '');
                      onUpdateProfile({ baseWins: digits ? Math.max(0, parseInt(digits, 10)) : 0 });
                    }}
                    className="studio-input mt-1.5 font-mono tabular"
                  />
                </div>
                <div>
                  <label className="text-[12px] text-ink-muted">Lose awal (season)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={mlbb.profile.baseLosses === 0 ? '' : String(mlbb.profile.baseLosses)}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '');
                      onUpdateProfile({ baseLosses: digits ? Math.max(0, parseInt(digits, 10)) : 0 });
                    }}
                    className="studio-input mt-1.5 font-mono tabular"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-hairline flex items-center justify-between text-[12px] text-ink-muted">
                <span>
                  {progress.tier === 'warrior'
                    ? 'Warrior tidak kehilangan bintang saat kalah'
                    : progress.isMythic
                      ? 'Mythic memakai bintang kontinu (25 Honor · 50 Glory · 100 Immortal)'
                      : `Kalah di 0★ turun ke divisi sebelumnya dengan max − 1 bintang`}
                </span>
                <button
                  type="button"
                  onClick={onUndoLast}
                  disabled={matches.length === 0}
                  className="studio-btn-ghost h-8 text-[12px]"
                >
                  <RotateCcw size={13} strokeWidth={1.7} />
                  <span>Undo</span>
                </button>
              </div>
            </section>

            {/* Quick rank selector */}
            <section className="bento-card p-5 flex flex-col gap-3">
              <h2 className="text-[15px] font-semibold text-ink">Pilih rank manual</h2>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {[...MLBB_DIVISION_TIERS, ...MLBB_MYTHIC_MILESTONES].map((t) => {
                  const active = mlbb.rank.tier === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => selectTier(t.id)}
                      className={`p-2 rounded-[12px] border flex flex-col items-center gap-1 transition-colors duration-150 ${
                        active ? 'bg-raised border-paper/40 text-ink' : 'bg-shell/60 border-hairline text-ink-secondary hover:border-hairline-strong'
                      }`}
                    >
                      <RankEmblem emblemId={t.emblemId} size={36} animate={false} />
                      <span className="text-[11px] font-medium truncate w-full text-center">
                        {t.label.replace('Mythical ', 'M. ')}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-hairline">
                {!isMythicTier(mlbb.rank.tier) ? (
                  <div>
                    <label className="text-[12px] text-ink-muted">Divisi</label>
                    <select
                      value={mlbb.rank.division ?? 'I'}
                      onChange={(e) => onUpdateRank({ division: e.target.value as MlbbDivision })}
                      className="studio-input mt-1.5"
                    >
                      {(MLBB_DIVISION_TIERS.find((x) => x.id === mlbb.rank.tier)?.divisions ?? ['I']).map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}
                <div>
                  <label className="text-[12px] text-ink-muted">Bintang sekarang</label>
                  <input
                    type="number"
                    min={0}
                    value={mlbb.rank.stars}
                    onChange={(e) => {
                      const val = Math.max(0, Number(e.target.value) || 0);
                      if (isMythicTier(mlbb.rank.tier)) {
                        const nextM = MLBB_MYTHIC_MILESTONES.slice().reverse().find((m) => val >= m.minStars)!;
                        onUpdateRank({ tier: nextM.id, division: null, stars: val });
                      } else {
                        onUpdateRank({ stars: val });
                      }
                    }}
                    className="studio-input mt-1.5 font-mono tabular"
                  />
                </div>
                <div>
                  <label className="text-[12px] text-ink-muted">Target push (Immortal)</label>
                  <input
                    type="number"
                    min={100}
                    value={mlbb.rank.customTargetStars}
                    onChange={(e) => onUpdateRank({ customTargetStars: Math.max(100, Number(e.target.value) || 100) })}
                    className="studio-input mt-1.5 font-mono tabular"
                  />
                </div>
              </div>
            </section>
          </div>

          {/* Right column: Recent MLBB matches */}
          <section className="lg:col-span-5 bento-card p-5 flex flex-col gap-3">
            <h2 className="text-[15px] font-semibold text-ink">Riwayat MLBB</h2>
            <div className="divide-y divide-white/[0.06] text-[13px]">
              {matches.length === 0 ? (
                <div className="py-6 text-center text-ink-muted">Belum ada match MLBB</div>
              ) : (
                matches.map((m) => (
                  <div key={m.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <span className={`font-semibold ${m.outcome === 'win' ? 'text-win' : 'text-loss'}`}>
                        {m.outcome === 'win' ? 'Victory' : 'Defeat'}
                      </span>
                      <span className="ml-2 text-ink-muted text-[12px]">{m.note ?? 'Ranked'}</span>
                    </div>
                    <div className="flex items-center gap-3 font-mono tabular">
                      <span className={m.deltaApplied > 0 ? 'text-win' : m.deltaApplied === 0 ? 'text-signal' : 'text-loss'}>
                        {m.deltaApplied > 0 ? `+${m.deltaApplied}★` : `${m.deltaApplied}★`}
                      </span>
                      <span className="text-[11px] text-ink-muted">{formatClockTime(m.createdAt).slice(0, 5)}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      ) : null}

      {tab === 'overlay' ? (
        <div className="flex flex-col gap-4">
          <section className="bento-card p-5">
            <OverlayThemePicker
              selectedThemeId={mlbb.overlay.themeId ?? 'default'}
              onSelectTheme={(themeId, suggestedAccent) =>
                onUpdateOverlay({ ...mlbb.overlay, themeId, accentColor: suggestedAccent })
              }
            />
          </section>

          <section className="bento-card p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="flex flex-col gap-4">
            <div>
              <div className="text-[13px] font-medium text-ink mb-2">Layout preset ({PRESETS.length} pilihan)</div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onUpdateOverlay({ ...mlbb.overlay, preset: p.id })}
                    className={`p-2.5 rounded-[12px] border text-left transition-colors duration-150 ${
                      mlbb.overlay.preset === p.id
                        ? 'bg-paper text-ink-dark border-transparent'
                        : 'bg-raised border-hairline text-ink-secondary hover:border-hairline-strong hover:text-ink'
                    }`}
                  >
                    <div className="text-[13px] font-semibold leading-tight">{p.label}</div>
                    <div
                      className={`mt-1 font-mono text-[10px] ${
                        mlbb.overlay.preset === p.id ? 'text-[#4b5563]' : 'text-ink-muted'
                      }`}
                    >
                      {p.size}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[13px] font-medium text-ink mb-2">Accent color</div>
              <div className="flex flex-wrap gap-2">
                {ACCENTS.map((a) => (
                  <button
                    key={a.color}
                    type="button"
                    onClick={() => onUpdateOverlay({ ...mlbb.overlay, accentColor: a.color })}
                    className={`h-8 px-3 rounded-full border inline-flex items-center gap-2 text-[12px] ${
                      mlbb.overlay.accentColor === a.color ? 'bg-raised border-paper/50 text-ink font-semibold' : 'bg-shell border-hairline text-ink-secondary'
                    }`}
                  >
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: a.color }} />
                    {a.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex justify-between text-[13px] mb-1.5">
                <span className="text-ink font-medium">Background opacity</span>
                <span className="font-mono text-ink-muted tabular">{Math.round(mlbb.overlay.surfaceOpacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.65}
                max={0.96}
                step={0.01}
                value={mlbb.overlay.surfaceOpacity}
                onChange={(e) => onUpdateOverlay({ ...mlbb.overlay, surfaceOpacity: Number(e.target.value) })}
                className="w-full accent-[#f5b544]"
              />
            </div>

            <div>
              <div className="flex justify-between text-[13px] mb-1.5">
                <span className="text-ink font-medium">Scale</span>
                <span className="font-mono text-ink-muted tabular">{Math.round(mlbb.overlay.scale * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.85}
                max={1.15}
                step={0.05}
                value={mlbb.overlay.scale}
                onChange={(e) => onUpdateOverlay({ ...mlbb.overlay, scale: Number(e.target.value) })}
                className="w-full accent-[#f5b544]"
              />
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <div className="text-[13px] font-medium text-ink mb-1">Tampilan widget MLBB</div>
            {[
              { label: 'Tampilkan progress bar & next rank', checked: mlbb.overlay.showGoalBar, set: (v: boolean) => onUpdateOverlay({ ...mlbb.overlay, showGoalBar: v }) },
              { label: 'Aktifkan animasi & toast promosi', checked: mlbb.overlay.enableAnimations, set: (v: boolean) => onUpdateOverlay({ ...mlbb.overlay, enableAnimations: v }) },
              { label: 'Tampilkan IGN pemain', checked: mlbb.overlay.visibleWidgets.profile, set: (v: boolean) => onUpdateOverlay({ ...mlbb.overlay, visibleWidgets: { ...mlbb.overlay.visibleWidgets, profile: v } }) },
              { label: 'Tampilkan Win / Lose', checked: mlbb.overlay.visibleWidgets.record, set: (v: boolean) => onUpdateOverlay({ ...mlbb.overlay, visibleWidgets: { ...mlbb.overlay.visibleWidgets, record: v } }) },
              { label: 'Tampilkan streak aktif', checked: mlbb.overlay.visibleWidgets.streak, set: (v: boolean) => onUpdateOverlay({ ...mlbb.overlay, visibleWidgets: { ...mlbb.overlay.visibleWidgets, streak: v } }) },
              { label: 'Tampilkan jam update', checked: mlbb.overlay.showTimestamp, set: (v: boolean) => onUpdateOverlay({ ...mlbb.overlay, showTimestamp: v }) },
            ].map((item) => (
              <label key={item.label} className="flex items-center justify-between gap-3 py-1.5 text-[13px] text-ink-secondary cursor-pointer">
                <span>{item.label}</span>
                <input type="checkbox" checked={item.checked} onChange={(e) => item.set(e.target.checked)} className="accent-[#f5b544] w-4 h-4" />
              </label>
            ))}
          </div>
          </section>
        </div>
      ) : null}

      {tab === 'profile' ? (
        <section className="bento-card p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-[12px] text-ink-muted">IGN Mobile Legends</label>
            <input value={mlbb.profile.playerName} onChange={(e) => onUpdateProfile({ playerName: e.target.value })} className="studio-input mt-1.5" />
          </div>
          <div>
            <label className="text-[12px] text-ink-muted">ID / Server</label>
            <input value={mlbb.profile.playerTag} onChange={(e) => onUpdateProfile({ playerTag: e.target.value })} className="studio-input mt-1.5 font-mono" />
          </div>
        </section>
      ) : null}
    </div>
  );
}
