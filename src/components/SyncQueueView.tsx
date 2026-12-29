import { RefreshCw, WifiOff, Wifi, Trash2 } from 'lucide-react';
import type { AppState } from '../types/hahastream';
import { formatClockTime } from '../lib/stats';

interface SyncQueueViewProps {
  state: AppState;
  onToggleOffline: () => void;
  onFlushQueue: () => void;
  onDeleteMatch: (id: string) => void;
}

export function SyncQueueView({
  state,
  onToggleOffline,
  onFlushQueue,
  onDeleteMatch,
}: SyncQueueViewProps) {
  const pending = state.matches.filter((m) => m.syncState === 'pending');
  const synced = state.matches.filter((m) => m.syncState === 'synced');
  const failed = state.matches.filter((m) => m.syncState === 'failed');

  return (
    <div className="flex flex-col gap-5 studio-enter">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[30px] font-bold tracking-[-0.025em] text-ink leading-[1.1]">
            Sync queue
          </h1>
          <p className="mt-1 text-[13px] text-ink-muted">
            Log event match lintas game dengan ID idempotent siap kirim ke Cloud API (MySQL 8)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={onToggleOffline} className="studio-btn-secondary">
            {state.preferences.simulateOffline ? (
              <>
                <WifiOff size={15} strokeWidth={1.7} className="text-gold" />
                <span>Offline simulation on</span>
              </>
            ) : (
              <>
                <Wifi size={15} strokeWidth={1.7} className="text-win" />
                <span>Simulate offline</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onFlushQueue}
            disabled={pending.length === 0 || state.preferences.simulateOffline}
            className="studio-btn-primary"
          >
            <RefreshCw size={15} strokeWidth={1.8} />
            <span>Retry pending ({pending.length})</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="bento-card p-5">
          <div className="text-[12px] text-ink-muted">Pending upload</div>
          <div className="mt-2 text-[28px] font-bold font-mono tabular text-gold leading-none">{pending.length}</div>
        </div>
        <div className="bento-card p-5">
          <div className="text-[12px] text-ink-muted">Acknowledged</div>
          <div className="mt-2 text-[28px] font-bold font-mono tabular text-win leading-none">{synced.length}</div>
        </div>
        <div className="bento-card p-5">
          <div className="text-[12px] text-ink-muted">Failed / retry</div>
          <div className="mt-2 text-[28px] font-bold font-mono tabular text-ink leading-none">{failed.length}</div>
        </div>
      </div>

      <section className="bento-card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-hairline flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-ink">Event match tersimpan</h2>
          <span className="font-mono text-[12px] text-ink-muted tabular">{state.matches.length} total</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-hairline text-[12px] text-ink-muted">
                <th className="py-2.5 pl-5 pr-3 font-medium">Event ID</th>
                <th className="py-2.5 px-3 font-medium">Game</th>
                <th className="py-2.5 px-3 font-medium">Result</th>
                <th className="py-2.5 px-3 font-medium">Delta</th>
                <th className="py-2.5 px-3 font-medium">Status</th>
                <th className="py-2.5 px-3 font-medium text-right">Time</th>
                <th className="py-2.5 pl-3 pr-5 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-[13px]">
              {state.matches.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-ink-muted">
                    Belum ada event match tersimpan
                  </td>
                </tr>
              ) : (
                state.matches.map((evt) => (
                  <tr key={evt.id} className="hover:bg-raised/40 transition-colors duration-150">
                    <td className="py-2.5 pl-5 pr-3 font-mono text-[12px] text-ink-secondary">{evt.id}</td>
                    <td className="py-2.5 px-3 font-mono text-[12px] text-ink">
                      {evt.gameType === 'mlbb' ? 'MLBB' : 'VAL'}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-semibold">
                      <span className={evt.outcome === 'win' ? 'text-win' : evt.outcome === 'loss' ? 'text-loss' : 'text-ink-secondary'}>
                        {evt.outcome.toUpperCase()}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular text-ink-secondary">
                      {evt.deltaApplied > 0 ? `+${evt.deltaApplied}` : evt.deltaApplied}
                      {evt.gameType === 'mlbb' ? '★' : ' RR'}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[12px]">
                      <span className={evt.syncState === 'synced' ? 'text-win' : evt.syncState === 'pending' ? 'text-gold' : 'text-loss'}>
                        {evt.syncState}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular text-ink-muted">
                      {formatClockTime(evt.createdAt)}
                    </td>
                    <td className="py-2.5 pl-3 pr-5 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteMatch(evt.id)}
                        className="studio-btn-ghost w-7 h-7 p-0 inline-flex"
                        aria-label="Hapus event"
                      >
                        <Trash2 size={14} strokeWidth={1.6} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
