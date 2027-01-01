import { useState } from 'react';
import {
  ArrowUpRight,
  Check,
  KeyRound,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  Unlink,
} from 'lucide-react';
import {
  buildWhatsAppOrderUrl,
  formatLicenseExpiry,
  formatPlanLabel,
  type LicenseStatus,
} from '../lib/licenseClient';
import {
  VALORANT_REGIONAL_THRESHOLDS,
  type ValorantRegion,
} from '../engines/valorant/config';
import type {
  AccountSyncConfig,
  AppState,
  GameType,
  NavRoute,
} from '../types/hahastream';
import { formatRelativeTime } from '../lib/stats';
import { calculateMlbbProgress } from '../engines/mlbb/progression';
import { calculateValorantProgress } from '../engines/valorant/progression';
import { RankEmblem } from './RankEmblem';

interface AccountsViewProps {
  state: AppState;
  licenseStatus: LicenseStatus;
  onReplaceLicense: () => void;
  onUpdateMlbbProfile: (patch: {
    playerName?: string;
    playerTag?: string;
    mlbbUserId?: string;
    mlbbServerId?: string;
    syncConfig?: Partial<AccountSyncConfig>;
  }) => void;
  onUpdateValorantProfile: (patch: {
    playerName?: string;
    playerTag?: string;
    region?: ValorantRegion;
    syncConfig?: Partial<AccountSyncConfig>;
  }) => void;
  onRequestMlbbOtp: () => void;
  onVerifyMlbbOtp: (code: string) => void;
  onTriggerSync: (game: GameType) => void;
  onTriggerSyncAll: () => void;
  onUnlinkAccount: (game: GameType) => void;
  onNavigate: (route: NavRoute) => void;
}

const REGIONS: ValorantRegion[] = ['AP', 'NA', 'EU', 'KR', 'LATAM', 'BR'];
const POLL_OPTIONS: Array<{ value: AccountSyncConfig['pollIntervalSec']; label: string }> = [
  { value: 0, label: 'Manual saja' },
  { value: 30, label: 'Setiap 30 dtk' },
  { value: 60, label: 'Setiap 1 mnt' },
  { value: 120, label: 'Setiap 2 mnt' },
  { value: 300, label: 'Setiap 5 mnt' },
];

function statusBadgeMeta(status: AccountSyncConfig['adapterStatus']) {
  switch (status) {
    case 'connected':
      return { label: 'Terhubung', dot: '#34d399', text: '#34d399' };
    case 'syncing':
      return { label: 'Sync…', dot: '#4c9aff', text: '#4c9aff' };
    case 'awaiting_api':
      return { label: 'Menunggu kode / API', dot: '#f5b544', text: '#f5b544' };
    case 'error':
      return { label: 'Gagal / perlu cek', dot: '#f4656e', text: '#f4656e' };
    default:
      return { label: 'Belum terhubung', dot: '#6f7584', text: '#9ea3b0' };
  }
}

export function AccountsView({
  state,
  licenseStatus,
  onReplaceLicense,
  onUpdateMlbbProfile,
  onUpdateValorantProfile,
  onRequestMlbbOtp,
  onVerifyMlbbOtp,
  onTriggerSync,
  onTriggerSyncAll,
  onUnlinkAccount,
  onNavigate,
}: AccountsViewProps) {
  const [otpCode, setOtpCode] = useState('');
  const [savedNotice, setSavedNotice] = useState<GameType | null>(null);

  const mlbb = state.mlbb;
  const val = state.valorant;
  const mlbbProgress = calculateMlbbProgress(mlbb.rank);
  const valProgress = calculateValorantProgress(val.rank);
  const mlbbStatus = statusBadgeMeta(mlbb.profile.syncConfig.adapterStatus);
  const valStatus = statusBadgeMeta(val.profile.syncConfig.adapterStatus);

  const mlbbBusy = mlbb.profile.syncConfig.adapterStatus === 'syncing';
  const valBusy = val.profile.syncConfig.adapterStatus === 'syncing';
  const mlbbHasIds = Boolean(mlbb.profile.mlbbUserId && mlbb.profile.mlbbServerId);
  const mlbbVerified =
    mlbb.profile.syncConfig.otpStage === 'verified' ||
    mlbb.profile.syncConfig.adapterStatus === 'connected';
  const mlbbAwaitingOtp =
    !mlbbVerified && mlbb.profile.syncConfig.otpStage === 'code_sent';
  const valConnected = Boolean(val.profile.playerName && val.profile.playerTag);

  const notifySaved = (game: GameType) => {
    setSavedNotice(game);
    window.setTimeout(() => setSavedNotice(null), 1500);
  };

  return (
    <div className="flex flex-col gap-5 studio-enter">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[30px] font-bold tracking-[-0.025em] text-ink leading-[1.1]">
            Akun & sync
          </h1>
          <p className="mt-1 text-[13px] text-ink-muted">
            Hubungkan akun MLBB & Valorant untuk sinkronisasi otomatis via API/provider — tombol manual tetap selalu tersedia.
          </p>
        </div>

        <button
          type="button"
          onClick={onTriggerSyncAll}
          disabled={mlbbBusy || valBusy}
          className="studio-btn-primary"
        >
          <RefreshCw size={15} strokeWidth={1.9} className={mlbbBusy || valBusy ? 'animate-spin' : ''} />
          <span>Sync semua akun</span>
        </button>
      </header>

      {/* Active License Strip */}
      <div className="rounded-[18px] bg-card border border-hairline px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
          <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#34d399]">
            <ShieldCheck size={14} />
            Lisensi aktif
          </span>
          <span className="text-[12px] font-mono text-ink-secondary">
            {formatPlanLabel(licenseStatus.plan, licenseStatus.expiresAt)}
          </span>
          <span className="text-[12px] font-mono text-ink-muted tabular">
            · {licenseStatus.expiresAt ? `Berlaku s/d ${formatLicenseExpiry(licenseStatus.expiresAt)}` : 'Tanpa batas waktu'}
          </span>
          <span className="text-[11px] font-mono text-ink-muted hidden sm:inline">
            · {licenseStatus.deviceId}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {licenseStatus.expiresAt ? (
            <a
              href={buildWhatsAppOrderUrl(licenseStatus.deviceId, true)}
              target="_blank"
              rel="noreferrer"
              className="studio-btn-ghost h-8 px-3 text-[12px]"
            >
              <MessageCircle size={13} />
              <span>Perpanjang WA</span>
            </a>
          ) : null}
          <button
            type="button"
            onClick={onReplaceLicense}
            className="studio-btn-secondary h-8 px-3 text-[12px]"
          >
            <KeyRound size={13} />
            <span>Ganti key</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-stretch">
        {/* ==================== MLBB ==================== */}
        <section className="bento-card p-6 flex flex-col justify-between gap-5">
          <div className="flex flex-col gap-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <RankEmblem emblemId={mlbbProgress.emblemId} size={54} animate={false} />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[18px] font-bold text-ink leading-tight">Mobile Legends</h2>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-mono" style={{ color: mlbbStatus.text }}>
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: mlbbStatus.dot }} />
                      {mlbbStatus.label}
                    </span>
                  </div>
                  <p className="mt-1 text-[12px] font-mono text-ink-muted tabular">
                    {mlbbProgress.displayLabel} · {mlbbProgress.currentStars}★
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('mlbb')}
                className="corner-jump bg-raised text-ink-secondary hover:text-ink"
                title="Buka workspace MLBB"
              >
                <ArrowUpRight size={15} strokeWidth={1.8} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="mlbb-user-id" className="text-[12px] text-ink-muted">User ID (Role ID)</label>
                <input
                  id="mlbb-user-id"
                  value={mlbb.profile.mlbbUserId ?? ''}
                  onChange={(e) => onUpdateMlbbProfile({ mlbbUserId: e.target.value.replace(/[^\d]/g, '') })}
                  placeholder="Contoh: 184920311"
                  className="studio-input mt-1.5 font-mono tabular"
                />
              </div>
              <div>
                <label htmlFor="mlbb-server-id" className="text-[12px] text-ink-muted">Zone / Server ID</label>
                <input
                  id="mlbb-server-id"
                  value={mlbb.profile.mlbbServerId ?? ''}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/[^\d]/g, '');
                    onUpdateMlbbProfile({ mlbbServerId: digits, playerTag: digits });
                  }}
                  placeholder="Contoh: 4821"
                  className="studio-input mt-1.5 font-mono tabular"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="mlbb-ign" className="text-[12px] text-ink-muted">Nama tampilan / IGN (di overlay)</label>
                <input
                  id="mlbb-ign"
                  value={mlbb.profile.playerName}
                  onChange={(e) => onUpdateMlbbProfile({ playerName: e.target.value })}
                  placeholder="Kosongkan kalau ikut dari sync"
                  className="studio-input mt-1.5"
                />
              </div>
            </div>

            <p className="text-[11px] text-ink-muted leading-relaxed">
              Hubungkan menggunakan MLBB Profile Fetcher, provider tidak resmi. Kode verifikasi dan token sesi diproses layanan tersebut untuk mengambil profil/rank; lanjutkan hanya jika kamu nyaman.
            </p>

            {/* Progressive OTP verification: hidden until user clicks Hubungkan, hidden again once connected */}
            {mlbbAwaitingOtp ? (
              <div className="p-3.5 rounded-[14px] bg-shell/70 border border-gold/35 flex flex-col gap-3 studio-enter">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[13px] font-semibold text-ink">Verifikasi kode Mail in-game</div>
                  <span className="font-mono text-[11px] text-gold">Berlaku 5 menit</span>
                </div>
                <p className="text-[12px] text-ink-muted leading-[1.45]">
                  Cek Mail di dalam game Mobile Legends, lalu masukkan kode 4 digit yang dikirim ke akun ini.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/[^\d]/g, '').slice(0, 6))}
                    placeholder="Kode 4 digit"
                    autoFocus
                    className="studio-input h-9 flex-1 min-w-[140px] font-mono tabular text-[13px] tracking-[0.12em]"
                  />
                  <button
                    type="button"
                    onClick={() => onVerifyMlbbOtp(otpCode)}
                    disabled={mlbbBusy || otpCode.length < 4}
                    className="studio-btn-primary h-9 px-4 text-[12px]"
                  >
                    Verifikasi
                  </button>
                  <button
                    type="button"
                    onClick={onRequestMlbbOtp}
                    disabled={mlbbBusy}
                    className="studio-btn-ghost h-9 px-3 text-[12px]"
                  >
                    Kirim ulang
                  </button>
                </div>
              </div>
            ) : null}

            {/* Auto-sync & Interval */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2.5 text-[13px] text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={mlbb.profile.syncConfig.autoSyncEnabled}
                  onChange={(e) =>
                    onUpdateMlbbProfile({
                      syncConfig: {
                        autoSyncEnabled: e.target.checked,
                        syncMode: e.target.checked ? 'auto' : 'manual',
                      },
                    })
                  }
                  className="accent-[#f5b544] w-4 h-4"
                />
                <span>Auto-sync aktif</span>
              </label>

              <select
                aria-label="Interval auto-sync MLBB"
                value={mlbb.profile.syncConfig.pollIntervalSec}
                onChange={(e) =>
                  onUpdateMlbbProfile({
                    syncConfig: { pollIntervalSec: Number(e.target.value) as AccountSyncConfig['pollIntervalSec'] },
                  })
                }
                className="studio-input h-8 w-auto min-w-[130px] text-[12px]"
              >
                {POLL_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>

            <div className="text-[12px] text-ink-secondary flex items-center justify-between gap-2">
              <span className="truncate">{mlbb.profile.syncConfig.statusNote}</span>
              <span className="font-mono text-[11px] text-ink-muted shrink-0">
                {formatRelativeTime(mlbb.profile.syncConfig.lastSyncAttemptAt)}
              </span>
            </div>
          </div>

          <div className="pt-4 border-t border-hairline flex flex-wrap items-center gap-2">
            {!mlbbVerified ? (
              <button
                type="button"
                onClick={onRequestMlbbOtp}
                disabled={mlbbBusy || !mlbbHasIds}
                className="studio-btn-primary h-9 px-4 text-[12px]"
              >
                {mlbbBusy ? <RefreshCw size={13} strokeWidth={1.8} className="animate-spin" /> : null}
                <span>{mlbbAwaitingOtp ? 'Kirim ulang kode' : 'Hubungkan'}</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => notifySaved('mlbb')}
                  className="studio-btn-primary h-9 px-4 text-[12px]"
                >
                  {savedNotice === 'mlbb' ? <Check size={14} strokeWidth={2} /> : null}
                  <span>{savedNotice === 'mlbb' ? 'Tersimpan' : 'Simpan'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onTriggerSync('mlbb')}
                  disabled={mlbbBusy}
                  className="studio-btn-secondary h-9 px-4 text-[12px]"
                >
                  <RefreshCw size={13} strokeWidth={1.8} className={mlbbBusy ? 'animate-spin' : ''} />
                  <span>Refresh</span>
                </button>
              </>
            )}
            {mlbbHasIds || mlbbVerified ? (
              <button
                type="button"
                onClick={() => {
                  setOtpCode('');
                  onUnlinkAccount('mlbb');
                }}
                className="studio-btn-ghost h-9 px-3 text-[12px] text-loss hover:text-loss"
              >
                <Unlink size={13} strokeWidth={1.7} />
                <span>Lepas</span>
              </button>
            ) : null}
            <button type="button" onClick={() => onNavigate('mlbb')} className="studio-btn-ghost h-9 px-3 text-[12px] ml-auto">
              Manual
            </button>
          </div>
        </section>

        {/* ==================== VALORANT ==================== */}
        <section className="bento-card p-6 flex flex-col justify-between gap-5">
          <div className="flex flex-col gap-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <RankEmblem emblemId={valProgress.emblemId} size={54} animate={false} />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[18px] font-bold text-ink leading-tight">Valorant</h2>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-mono" style={{ color: valStatus.text }}>
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: valStatus.dot }} />
                      {valStatus.label}
                    </span>
                  </div>
                  <p className="mt-1 text-[12px] font-mono text-ink-muted tabular">
                    {valProgress.displayLabel} · {valProgress.currentRr} RR · {state.valorant.rank.region}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('valorant')}
                className="corner-jump bg-raised text-ink-secondary hover:text-ink"
                title="Buka workspace Valorant"
              >
                <ArrowUpRight size={15} strokeWidth={1.8} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="val-riot-name" className="text-[12px] text-ink-muted">Riot Name</label>
                <input
                  id="val-riot-name"
                  value={val.profile.playerName}
                  onChange={(e) => onUpdateValorantProfile({ playerName: e.target.value })}
                  placeholder="Contoh: RakaSenja"
                  className="studio-input mt-1.5"
                />
              </div>
              <div>
                <label htmlFor="val-riot-tag" className="text-[12px] text-ink-muted">Tag</label>
                <input
                  id="val-riot-tag"
                  value={val.profile.playerTag}
                  onChange={(e) => {
                    const raw = e.target.value.trim();
                    onUpdateValorantProfile({
                      playerTag: raw ? (raw.startsWith('#') ? raw : `#${raw}`) : '',
                    });
                  }}
                  placeholder="#JKT"
                  className="studio-input mt-1.5 font-mono"
                />
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="val-region" className="text-[12px] text-ink-muted">Region</label>
                <select
                  id="val-region"
                  value={val.rank.region}
                  onChange={(e) => onUpdateValorantProfile({ region: e.target.value as ValorantRegion })}
                  className="studio-input mt-1.5"
                >
                  {REGIONS.map((r) => (
                    <option key={r} value={r}>
                      {r} · {VALORANT_REGIONAL_THRESHOLDS[r].label} (Imm II {VALORANT_REGIONAL_THRESHOLDS[r].immortal2Rr} · Rad {VALORANT_REGIONAL_THRESHOLDS[r].radiantMinRr}+)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Auto-sync & Interval */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2.5 text-[13px] text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={val.profile.syncConfig.autoSyncEnabled}
                  onChange={(e) =>
                    onUpdateValorantProfile({
                      syncConfig: {
                        autoSyncEnabled: e.target.checked,
                        syncMode: e.target.checked ? 'auto' : 'manual',
                      },
                    })
                  }
                  className="accent-[#2cb87e] w-4 h-4"
                />
                <span>Auto-sync aktif</span>
              </label>

              <select
                aria-label="Interval auto-sync Valorant"
                value={val.profile.syncConfig.pollIntervalSec}
                onChange={(e) =>
                  onUpdateValorantProfile({
                    syncConfig: { pollIntervalSec: Number(e.target.value) as AccountSyncConfig['pollIntervalSec'] },
                  })
                }
                className="studio-input h-8 w-auto min-w-[130px] text-[12px]"
              >
                {POLL_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>

            <div className="text-[12px] text-ink-secondary flex items-center justify-between gap-2">
              <span className="truncate">{val.profile.syncConfig.statusNote}</span>
              <span className="font-mono text-[11px] text-ink-muted shrink-0">
                {formatRelativeTime(val.profile.syncConfig.lastSyncAttemptAt)}
              </span>
            </div>
          </div>

          <div className="pt-4 border-t border-hairline flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => notifySaved('valorant')} className="studio-btn-secondary h-9 px-4 text-[12px]">
              {savedNotice === 'valorant' ? <Check size={14} strokeWidth={2} /> : null}
              <span>{savedNotice === 'valorant' ? 'Tersimpan' : 'Simpan'}</span>
            </button>
            <button type="button" onClick={() => onTriggerSync('valorant')} disabled={valBusy || !valConnected} className="studio-btn-primary h-9 px-4 text-[12px]">
              <RefreshCw size={13} strokeWidth={1.8} className={valBusy ? 'animate-spin' : ''} />
              <span>{val.profile.syncConfig.adapterStatus === 'connected' ? 'Refresh' : 'Hubungkan'}</span>
            </button>
            {valConnected ? (
              <button type="button" onClick={() => onUnlinkAccount('valorant')} className="studio-btn-ghost h-9 px-3 text-[12px] text-loss hover:text-loss">
                <Unlink size={13} strokeWidth={1.7} />
                <span>Lepas</span>
              </button>
            ) : null}
            <button type="button" onClick={() => onNavigate('valorant')} className="studio-btn-ghost h-9 px-3 text-[12px] ml-auto">
              Manual
            </button>
          </div>
        </section>
      </div>

      {/* Security boundary */}
      <section className="bento-card p-5 flex items-start gap-3.5">
        <ShieldCheck size={18} strokeWidth={1.8} className="text-signal shrink-0 mt-0.5" />
        <div className="text-[13px] text-ink-secondary leading-[1.55]">
          HAHASTREAM <span className="text-ink font-medium">tidak pernah meminta password akun game</span> dan tidak pernah mengekspos API key ke URL Browser Source. Tombol manual di masing-masing workspace selalu aktif kapan saja sebagai cadangan.
        </div>
      </section>
    </div>
  );
}
