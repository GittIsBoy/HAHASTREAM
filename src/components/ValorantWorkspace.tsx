import { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Minus,
  Plus,
  RotateCcw,
  Send,
  Zap,
  RefreshCw,
} from 'lucide-react';
import {
  getValorantEmblemId,
  VALORANT_RANK_ACCENTS,
  VALORANT_RANK_LABELS,
  VALORANT_RANK_SEQUENCE,
  VALORANT_REGIONAL_THRESHOLDS,
  type ValorantRankId,
  type ValorantRegion,
  type ValorantTier,
} from '../engines/valorant/config';
import {
  calculateValorantProgress,
  resetValorantAct,
  type ValorantRankState,
} from '../engines/valorant/progression';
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
import { RankEmblem, ShieldIcon } from './RankEmblem';

interface ValorantWorkspaceProps {
  state: AppState;
  snapshot: PublicOverlaySnapshot;
  isTestPing: boolean;
  onRecordMatch: (opts: {
    outcome: 'win' | 'loss' | 'draw';
    rrDelta: number;
    doublePromotion?: boolean;
  }) => void;
  onUndoLast: () => void;
  onUpdateRank: (patch: Partial<ValorantRankState>) => void;
  onReplaceRank: (next: ValorantRankState) => void;
  onUpdateProfile: (patch: { playerName?: string; playerTag?: string; baseWins?: number; baseLosses?: number }) => void;
  onUpdateOverlay: (next: OverlayConfig) => void;
  onSendTestPing: () => void;
}

const REGIONS: ValorantRegion[] = ['AP', 'NA', 'EU', 'KR', 'LATAM', 'BR'];
const ACCENTS: Array<{ color: OverlayAccent; label: string }> = [
  { color: '#2cb87e', label: 'Ascendant' },
  { color: '#d64b6d', label: 'Immortal' },
  { color: '#f5b544', label: 'Gold / Rad' },
  { color: '#4c9aff', label: 'Cobalt' },
  { color: '#ededed', label: 'Chalk' },
];
const PRESETS: Array<{ id: OverlayPreset; label: string; size: string }> = [
  { id: 'rank-goal', label: 'RR card', size: '460 × 200' },
  { id: 'stacked-corner', label: 'Stacked', size: '290 × 320' },
  { id: 'compact-bar', label: 'Compact bar', size: '620 × 100' },
  { id: 'broadcast-strip', label: 'Strip', size: '660 × 120' },
  { id: 'minimal-score', label: 'Minimal', size: '380 × 80' },
];

export function ValorantWorkspace({
  state,
  snapshot,
  isTestPing,
  onRecordMatch,
  onUndoLast,
  onUpdateRank,
  onReplaceRank,
  onUpdateProfile,
  onUpdateOverlay,
  onSendTestPing,
}: ValorantWorkspaceProps) {
  const [tab, setTab] = useState<'tracker' | 'overlay' | 'profile'>('tracker');
  const [winRr, setWinRr] = useState('20');
  const [lossRr, setLossRr] = useState('18');
  const [copied, setCopied] = useState(false);

  const val = state.valorant;
  const progress = calculateValorantProgress(val.rank);
  const th = VALORANT_REGIONAL_THRESHOLDS[val.rank.region];
  const stats = computeGameStats(state.matches, 'valorant', val.profile.baseWins, val.profile.baseLosses);
  const matches = state.matches.filter((m) => m.gameType === 'valorant').slice(0, 6);
  const overlayUrl = formatOverlayUrl(state.server.bindHost, state.server.port, state.server.token, 'valorant');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(overlayUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const selectRank = (rank: ValorantRankId) => {
    const tier: ValorantTier | null = rank === 'unranked' || rank === 'radiant' ? null : 1;
    onUpdateRank({
      rank,
      tier,
      rr: rank === 'radiant' ? th.radiantMinRr : rank === 'unranked' ? 0 : val.rank.rr,
      rankShields: tier === 1 && rank !== 'iron' ? 2 : 0,
    });
    onUpdateOverlay({ ...val.overlay, accentColor: VALORANT_RANK_ACCENTS[rank] as OverlayAccent });
  };

  return (
    <div className="flex flex-col gap-5 studio-enter">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <RankEmblem emblemId={progress.emblemId} size={52} animate={false} />
          <div>
            <h1 className="text-[28px] font-bold tracking-[-0.025em] text-ink leading-[1.1]">
              Valorant
            </h1>
            <p className="mt-1 text-[13px] font-mono text-ink-muted tabular">
              {progress.displayLabel} · {progress.currentRr} RR · Region {val.rank.region}
            </p>
          </div>
        </div>

        <div className="inline-flex items-center p-1 rounded-full bg-card border border-hairline">
          {(
            [
              { id: 'tracker', label: 'RR & match' },
              { id: 'overlay', label: 'Overlay Valo' },
              { id: 'profile', label: 'Profil & region' },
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

      {/* Live Preview Stage */}
      <section className="bento-card overflow-hidden">
        <div className="px-5 py-3 border-b border-hairline flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-[13px]">
            <span className="font-semibold text-ink">Live Valorant overlay</span>
            <span className="font-mono text-[11px] text-ink-muted">?game=valorant</span>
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
          <div className="lg:col-span-7 flex flex-col gap-4">
            {/* Actual RR Match Input */}
            <section className="bento-card p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-[16px] font-semibold text-ink">Catat hasil competitive</h2>
                  <p className="text-[12px] text-ink-muted mt-0.5">
                    Masukkan RR asli dari game — Rank Shield, threshold {val.rank.region}, & Top {th.radiantTopN} dihitung otomatis
                  </p>
                </div>
                <span className="font-mono text-[12px] text-ink-secondary tabular">
                  {stats.wins}W – {stats.losses}L ({stats.winRate.toFixed(0)}%)
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[12px] text-ink-muted">RR Win (+)</label>
                  <input type="number" min={0} max={60} value={winRr} onChange={(e) => setWinRr(e.target.value)} className="studio-input mt-1 font-mono tabular" />
                </div>
                <div>
                  <label className="text-[12px] text-ink-muted">RR Loss (−)</label>
                  <input type="number" min={0} max={50} value={lossRr} onChange={(e) => setLossRr(e.target.value)} className="studio-input mt-1 font-mono tabular" />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <button
                  type="button"
                  onClick={() => onRecordMatch({ outcome: 'win', rrDelta: Math.abs(Number(winRr) || 20) })}
                  className="studio-btn-primary h-11"
                >
                  <Plus size={15} strokeWidth={2.2} />
                  <span>Win (+{Math.abs(Number(winRr) || 20)})</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRecordMatch({ outcome: 'loss', rrDelta: -Math.abs(Number(lossRr) || 18) })}
                  className="studio-btn-secondary h-11"
                >
                  <Minus size={15} strokeWidth={2} />
                  <span>Loss (−{Math.abs(Number(lossRr) || 18)})</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRecordMatch({ outcome: 'draw', rrDelta: 0 })}
                  className="studio-btn-secondary h-11"
                >
                  <span>Draw (0)</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRecordMatch({ outcome: 'win', rrDelta: Math.abs(Number(winRr) || 25), doublePromotion: true })}
                  className="h-11 rounded-full bg-signal/15 border border-signal/40 text-signal text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-signal/25 transition-colors duration-150"
                >
                  <Zap size={14} strokeWidth={2} />
                  <span>Double Promo</span>
                </button>
              </div>

              <div className="pt-3 border-t border-hairline flex flex-wrap items-center justify-between gap-2 text-[12px] text-ink-muted">
                <div className="flex items-center gap-2">
                  {progress.shieldsMax > 0 ? (
                    <>
                      <span>Rank Shields:</span>
                      <div className="inline-flex items-center gap-1">
                        {Array.from({ length: progress.shieldsMax }).map((_, i) => (
                          <ShieldIcon key={i} active={i < progress.rankShields} size={14} />
                        ))}
                      </div>
                    </>
                  ) : (
                    <span>
                      {val.rank.region} Immortal: II ({th.immortal2Rr}) · III ({th.immortal3Rr}) · Radiant ({th.radiantMinRr}+ & Top {th.radiantTopN})
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onReplaceRank(resetValorantAct(val.rank, val.rank.actNumber === 4 ? 1 : val.rank.actNumber + 1))}
                    className="studio-btn-ghost h-8 text-[12px]"
                  >
                    <RefreshCw size={13} strokeWidth={1.7} />
                    <span>Act Reset</span>
                  </button>
                  <button type="button" onClick={onUndoLast} disabled={matches.length === 0} className="studio-btn-ghost h-8 text-[12px]">
                    <RotateCcw size={13} strokeWidth={1.7} />
                    <span>Undo</span>
                  </button>
                </div>
              </div>
            </section>

            {/* Manual Rank & Tier selector */}
            <section className="bento-card p-5 flex flex-col gap-3">
              <h2 className="text-[15px] font-semibold text-ink">Pilih rank manual</h2>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {(['unranked', ...VALORANT_RANK_SEQUENCE] as ValorantRankId[]).map((r) => {
                  const active = val.rank.rank === r;
                  const emb = getValorantEmblemId(r, r === 'unranked' || r === 'radiant' ? null : 2);
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => selectRank(r)}
                      className={`p-2 rounded-[12px] border flex flex-col items-center gap-1 transition-colors duration-150 ${
                        active ? 'bg-raised border-paper/40 text-ink' : 'bg-shell/60 border-hairline text-ink-secondary hover:border-hairline-strong'
                      }`}
                    >
                      <RankEmblem emblemId={emb} size={34} animate={false} />
                      <span className="text-[11px] font-medium truncate w-full text-center">
                        {VALORANT_RANK_LABELS[r]}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-hairline">
                {val.rank.rank !== 'unranked' && val.rank.rank !== 'radiant' ? (
                  <div>
                    <label className="text-[12px] text-ink-muted">Tier</label>
                    <select
                      value={val.rank.tier ?? 1}
                      onChange={(e) => onUpdateRank({ tier: Number(e.target.value) as ValorantTier })}
                      className="studio-input mt-1.5"
                    >
                      <option value={1}>I</option>
                      <option value={2}>II</option>
                      <option value={3}>III</option>
                    </select>
                  </div>
                ) : null}
                <div>
                  <label className="text-[12px] text-ink-muted">RR sekarang</label>
                  <input
                    type="number"
                    min={0}
                    value={val.rank.rr}
                    onChange={(e) => onUpdateRank({ rr: Math.max(0, Number(e.target.value) || 0) })}
                    className="studio-input mt-1.5 font-mono tabular"
                  />
                </div>
                <div>
                  <label className="text-[12px] text-ink-muted">Rank Shields</label>
                  <input
                    type="number"
                    min={0}
                    max={2}
                    value={val.rank.rankShields}
                    onChange={(e) => onUpdateRank({ rankShields: Math.min(2, Math.max(0, Number(e.target.value) || 0)) })}
                    className="studio-input mt-1.5 font-mono tabular"
                  />
                </div>
                <div>
                  <label className="text-[12px] text-ink-muted">Leaderboard #</label>
                  <input
                    type="number"
                    min={1}
                    placeholder="e.g. 620"
                    value={val.rank.leaderboardPosition ?? ''}
                    onChange={(e) => onUpdateRank({ leaderboardPosition: e.target.value ? Math.max(1, Number(e.target.value)) : null })}
                    className="studio-input mt-1.5 font-mono tabular"
                  />
                </div>
              </div>
            </section>
          </div>

          <section className="lg:col-span-5 bento-card p-5 flex flex-col gap-3">
            <h2 className="text-[15px] font-semibold text-ink">Riwayat Valorant</h2>
            <div className="divide-y divide-white/[0.06] text-[13px]">
              {matches.length === 0 ? (
                <div className="py-6 text-center text-ink-muted">Belum ada match Valorant</div>
              ) : (
                matches.map((m) => (
                  <div key={m.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <span className={`font-semibold ${m.outcome === 'win' ? 'text-win' : m.outcome === 'loss' ? 'text-loss' : 'text-ink-secondary'}`}>
                        {m.outcome === 'win' ? 'Victory' : m.outcome === 'loss' ? 'Defeat' : 'Draw'}
                      </span>
                      <span className="ml-2 text-ink-muted text-[12px]">{m.note ?? 'Competitive'}</span>
                    </div>
                    <div className="flex items-center gap-3 font-mono tabular">
                      <span className={m.deltaApplied > 0 ? 'text-win' : m.deltaApplied < 0 ? 'text-loss' : 'text-ink-muted'}>
                        {m.deltaApplied > 0 ? `+${m.deltaApplied}` : m.deltaApplied} RR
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
              selectedThemeId={val.overlay.themeId ?? 'default'}
              onSelectTheme={(themeId, suggestedAccent) =>
                onUpdateOverlay({ ...val.overlay, themeId, accentColor: suggestedAccent })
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
                    onClick={() => onUpdateOverlay({ ...val.overlay, preset: p.id })}
                    className={`p-2.5 rounded-[12px] border text-left transition-colors duration-150 ${
                      val.overlay.preset === p.id
                        ? 'bg-paper text-ink-dark border-transparent'
                        : 'bg-raised border-hairline text-ink-secondary hover:border-hairline-strong hover:text-ink'
                    }`}
                  >
                    <div className="text-[13px] font-semibold leading-tight">{p.label}</div>
                    <div
                      className={`mt-1 font-mono text-[10px] ${
                        val.overlay.preset === p.id ? 'text-[#4b5563]' : 'text-ink-muted'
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
                    onClick={() => onUpdateOverlay({ ...val.overlay, accentColor: a.color })}
                    className={`h-8 px-3 rounded-full border inline-flex items-center gap-2 text-[12px] ${
                      val.overlay.accentColor === a.color ? 'bg-raised border-paper/50 text-ink font-semibold' : 'bg-shell border-hairline text-ink-secondary'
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
                <span className="font-mono text-ink-muted tabular">{Math.round(val.overlay.surfaceOpacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.65}
                max={0.96}
                step={0.01}
                value={val.overlay.surfaceOpacity}
                onChange={(e) => onUpdateOverlay({ ...val.overlay, surfaceOpacity: Number(e.target.value) })}
                className="w-full accent-[#2cb87e]"
              />
            </div>

            <div>
              <div className="flex justify-between text-[13px] mb-1.5">
                <span className="text-ink font-medium">Scale</span>
                <span className="font-mono text-ink-muted tabular">{Math.round(val.overlay.scale * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.85}
                max={1.15}
                step={0.05}
                value={val.overlay.scale}
                onChange={(e) => onUpdateOverlay({ ...val.overlay, scale: Number(e.target.value) })}
                className="w-full accent-[#2cb87e]"
              />
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <div className="text-[13px] font-medium text-ink mb-1">Tampilan widget Valorant</div>
            {[
              { label: 'Tampilkan progress bar & RR left', checked: val.overlay.showGoalBar, set: (v: boolean) => onUpdateOverlay({ ...val.overlay, showGoalBar: v }) },
              { label: 'Aktifkan animasi & toast promosi', checked: val.overlay.enableAnimations, set: (v: boolean) => onUpdateOverlay({ ...val.overlay, enableAnimations: v }) },
              { label: 'Tampilkan Riot ID pemain', checked: val.overlay.visibleWidgets.profile, set: (v: boolean) => onUpdateOverlay({ ...val.overlay, visibleWidgets: { ...val.overlay.visibleWidgets, profile: v } }) },
              { label: 'Tampilkan Win / Lose', checked: val.overlay.visibleWidgets.record, set: (v: boolean) => onUpdateOverlay({ ...val.overlay, visibleWidgets: { ...val.overlay.visibleWidgets, record: v } }) },
              { label: 'Tampilkan streak aktif', checked: val.overlay.visibleWidgets.streak, set: (v: boolean) => onUpdateOverlay({ ...val.overlay, visibleWidgets: { ...val.overlay.visibleWidgets, streak: v } }) },
              { label: 'Tampilkan jam update', checked: val.overlay.showTimestamp, set: (v: boolean) => onUpdateOverlay({ ...val.overlay, showTimestamp: v }) },
            ].map((item) => (
              <label key={item.label} className="flex items-center justify-between gap-3 py-1.5 text-[13px] text-ink-secondary cursor-pointer">
                <span>{item.label}</span>
                <input type="checkbox" checked={item.checked} onChange={(e) => item.set(e.target.checked)} className="accent-[#2cb87e] w-4 h-4" />
              </label>
            ))}
          </div>
          </section>
        </div>
      ) : null}

      {tab === 'profile' ? (
        <section className="bento-card p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-[12px] text-ink-muted">Riot ID</label>
            <input value={val.profile.playerName} onChange={(e) => onUpdateProfile({ playerName: e.target.value })} className="studio-input mt-1.5" />
          </div>
          <div>
            <label className="text-[12px] text-ink-muted">Tagline</label>
            <input value={val.profile.playerTag} onChange={(e) => onUpdateProfile({ playerTag: e.target.value })} className="studio-input mt-1.5 font-mono" />
          </div>
          <div>
            <label className="text-[12px] text-ink-muted">Regional threshold</label>
            <select
              value={val.rank.region}
              onChange={(e) => onUpdateRank({ region: e.target.value as ValorantRegion })}
              className="studio-input mt-1.5"
            >
              {REGIONS.map((r) => (
                <option key={r} value={r}>
                  {r} · {VALORANT_REGIONAL_THRESHOLDS[r].label} (Rad {VALORANT_REGIONAL_THRESHOLDS[r].radiantMinRr}+)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[12px] text-ink-muted">Act number</label>
            <input
              type="number"
              min={1}
              max={9}
              value={val.rank.actNumber}
              onChange={(e) => onUpdateRank({ actNumber: Math.max(1, Number(e.target.value) || 1) })}
              className="studio-input mt-1.5 font-mono tabular"
            />
          </div>
          <div>
            <label className="text-[12px] text-ink-muted">Baseline Wins</label>
            <input type="number" min={0} value={val.profile.baseWins} onChange={(e) => onUpdateProfile({ baseWins: Math.max(0, Number(e.target.value) || 0) })} className="studio-input mt-1.5 font-mono tabular" />
          </div>
          <div>
            <label className="text-[12px] text-ink-muted">Baseline Losses</label>
            <input type="number" min={0} value={val.profile.baseLosses} onChange={(e) => onUpdateProfile({ baseLosses: Math.max(0, Number(e.target.value) || 0) })} className="studio-input mt-1.5 font-mono tabular" />
          </div>
        </section>
      ) : null}
    </div>
  );
}
