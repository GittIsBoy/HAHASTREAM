import { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  RotateCw,
  Power,
  AlertTriangle,
  ShieldCheck,
} from 'lucide-react';
import type { AppState, GameType } from '../types/hahastream';
import { formatOverlayUrl } from '../lib/stats';

interface ObsSetupViewProps {
  state: AppState;
  onToggleServer: () => void;
  onRotateToken: () => void;
}

const PRESET_SIZES: Record<string, string> = {
  'rank-goal': '460 × 200',
  'stacked-corner': '290 × 320',
  'compact-bar': '620 × 100',
  'broadcast-strip': '660 × 120',
  'minimal-score': '380 × 80',
};

export function ObsSetupView({
  state,
  onToggleServer,
  onRotateToken,
}: ObsSetupViewProps) {
  const [copiedGame, setCopiedGame] = useState<GameType | null>(null);
  const [confirmRotate, setConfirmRotate] = useState(false);

  const mlbbUrl = formatOverlayUrl(state.server.bindHost, state.server.port, state.server.token, 'mlbb');
  const valUrl = formatOverlayUrl(state.server.bindHost, state.server.port, state.server.token, 'valorant');

  const handleCopy = async (game: GameType, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedGame(game);
      window.setTimeout(() => setCopiedGame(null), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="flex flex-col gap-5 studio-enter">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[30px] font-bold tracking-[-0.025em] text-ink leading-[1.1]">
            Overlay URL
          </h1>
          <p className="mt-1 text-[13px] text-ink-muted">
            Masing-masing game punya URL Browser Source sendiri — bisa dipakai di OBS Studio, Streamlabs, TikTok Live Studio, PRISM, atau software streaming lain
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleServer}
          className={state.server.running ? 'studio-btn-secondary' : 'studio-btn-primary'}
        >
          <Power size={15} strokeWidth={1.8} />
          <span>{state.server.running ? 'Stop server' : 'Start server'}</span>
        </button>
      </div>

      {!state.server.running ? (
        <div className="flex items-center gap-3 px-5 py-3.5 rounded-card bg-loss/10 border border-loss/35 text-[13px] text-ink">
          <AlertTriangle size={16} strokeWidth={1.8} className="text-loss shrink-0" />
          <span>Server overlay lokal sedang mati. Start server supaya Browser Source bisa terhubung.</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* MLBB Source */}
        <section className="bento-card p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[16px] font-semibold text-ink">Mobile Legends URL</h2>
              <p className="text-[12px] text-ink-muted font-mono mt-0.5">
                Recommended: {PRESET_SIZES[state.mlbb.overlay.preset] ?? '460 × 200'}
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-gold/15 text-gold font-mono text-[11px] font-semibold">
              Stars
            </span>
          </div>

          <input readOnly value={mlbbUrl} className="studio-input font-mono text-[12px] text-ink-secondary" />

          <div className="flex items-center gap-2">
            <button type="button" onClick={() => handleCopy('mlbb', mlbbUrl)} className="studio-btn-primary flex-1">
              {copiedGame === 'mlbb' ? <Check size={14} strokeWidth={2} /> : <Copy size={14} strokeWidth={1.8} />}
              <span>{copiedGame === 'mlbb' ? 'Disalin' : 'Copy MLBB URL'}</span>
            </button>
            <a href={mlbbUrl} target="_blank" rel="noreferrer" className="studio-btn-secondary px-3" title="Buka overlay MLBB">
              <ExternalLink size={15} strokeWidth={1.7} />
            </a>
          </div>
        </section>

        {/* Valorant Source */}
        <section className="bento-card p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[16px] font-semibold text-ink">Valorant URL</h2>
              <p className="text-[12px] text-ink-muted font-mono mt-0.5">
                Recommended: {PRESET_SIZES[state.valorant.overlay.preset] ?? '460 × 200'}
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-win/15 text-win font-mono text-[11px] font-semibold">
              RR
            </span>
          </div>

          <input readOnly value={valUrl} className="studio-input font-mono text-[12px] text-ink-secondary" />

          <div className="flex items-center gap-2">
            <button type="button" onClick={() => handleCopy('valorant', valUrl)} className="studio-btn-primary flex-1">
              {copiedGame === 'valorant' ? <Check size={14} strokeWidth={2} /> : <Copy size={14} strokeWidth={1.8} />}
              <span>{copiedGame === 'valorant' ? 'Disalin' : 'Copy Valorant URL'}</span>
            </button>
            <a href={valUrl} target="_blank" rel="noreferrer" className="studio-btn-secondary px-3" title="Buka overlay Valorant">
              <ExternalLink size={15} strokeWidth={1.7} />
            </a>
          </div>
        </section>
      </div>

      {/* Security & Token rotation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-7 bento-card p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold text-ink">Keamanan token lokal</h2>
              <p className="text-[12px] text-ink-muted mt-0.5">
                Merotasi token langsung memutus URL lama dan menolak koneksi lama dengan HTTP 401
              </p>
            </div>
            {confirmRotate ? (
              <div className="flex items-center gap-2 shrink-0">
                <button type="button" onClick={() => setConfirmRotate(false)} className="studio-btn-ghost h-8 text-[12px]">
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onRotateToken();
                    setConfirmRotate(false);
                  }}
                  className="h-8 px-3 rounded-full bg-loss/15 border border-loss/40 text-loss text-[12px] font-semibold"
                >
                  Konfirmasi
                </button>
              </div>
            ) : (
              <button type="button" onClick={() => setConfirmRotate(true)} className="studio-btn-secondary h-9 text-[12px] shrink-0">
                <RotateCw size={13} strokeWidth={1.8} />
                <span>Rotate token</span>
              </button>
            )}
          </div>
        </section>

        <section className="lg:col-span-5 bento-card p-5 flex items-start gap-3">
          <ShieldCheck size={18} strokeWidth={1.8} className="text-signal shrink-0 mt-0.5" />
          <div className="text-[13px] text-ink-secondary leading-[1.5]">
            Server hanya bind ke <span className="font-mono text-ink">127.0.0.1</span> dan endpoint overlay bersifat read-only. Tidak ada kredensial MySQL di aplikasi desktop.
          </div>
        </section>
      </div>
    </div>
  );
}
