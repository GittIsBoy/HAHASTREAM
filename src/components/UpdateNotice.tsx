import { useEffect, useState } from 'react';
import { ArrowRight, Download, RefreshCw, X } from 'lucide-react';
import {
  checkForDesktopUpdate,
  installDesktopUpdate,
  isTauriDesktop,
  type AppUpdateInfo,
} from '../lib/updater';

/**
 * Centered auto-update modal shown only inside the Tauri desktop app
 * when a newer signed release is found via latest.json.
 */
export function UpdateNotice() {
  const [info, setInfo] = useState<AppUpdateInfo | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isTauriDesktop()) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void checkForDesktopUpdate().then((res) => {
        if (active && res?.available) setInfo(res);
      });
    }, 2000);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  if (!info?.available || dismissed) return null;

  const handleInstall = async () => {
    setInstalling(true);
    setError(null);
    const res = await installDesktopUpdate();
    if (!res.ok) {
      setInstalling(false);
      setError(res.error ?? 'Gagal memasang update.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hahastream-update-title"
    >
      <div className="w-full max-w-[440px] rounded-[20px] bg-card border border-hairline-strong shadow-2xl p-6 flex flex-col gap-5 studio-enter">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-[14px] bg-raised border border-hairline flex items-center justify-center shrink-0">
              <Download size={20} strokeWidth={1.8} className="text-ink" />
            </div>
            <div>
              <h2
                id="hahastream-update-title"
                className="text-[17px] font-semibold tracking-[-0.015em] text-ink leading-tight"
              >
                Update tersedia
              </h2>
              <div className="mt-1 inline-flex items-center gap-1.5 text-[12px] font-mono text-ink-muted">
                <span>v{info.currentVersion}</span>
                <ArrowRight size={11} />
                <span className="text-win font-semibold">v{info.version}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDismissed(true)}
            disabled={installing}
            className="studio-btn-ghost w-8 h-8 p-0 shrink-0"
            aria-label="Tutup pemberitahuan update"
          >
            <X size={15} strokeWidth={1.7} />
          </button>
        </div>

        <div className="rounded-[14px] bg-canvas border border-hairline p-4 text-[13px] text-ink-secondary leading-relaxed">
          {error ? (
            <span className="text-loss">{error}</span>
          ) : info.notes ? (
            <span className="whitespace-pre-line">{info.notes}</span>
          ) : (
            <span>
              Versi baru HAHASTREAM siap dipasang. Aplikasi akan mengunduh update, memverifikasi tanda tangan, lalu restart otomatis.
            </span>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => setDismissed(true)}
            disabled={installing}
            className="h-10 px-4 rounded-full bg-raised border border-hairline text-[13px] font-medium text-ink-secondary hover:text-ink transition-colors disabled:opacity-50"
          >
            Nanti
          </button>
          <button
            type="button"
            onClick={handleInstall}
            disabled={installing}
            className="h-10 px-5 rounded-full bg-paper text-ink-dark text-[13px] font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity disabled:opacity-60"
          >
            {installing ? <RefreshCw size={14} strokeWidth={2} className="animate-spin" /> : <Download size={14} strokeWidth={2} />}
            <span>{installing ? 'Memasang update…' : 'Update sekarang'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
