import { useEffect, useState } from 'react';
import { Download, RefreshCw, X } from 'lucide-react';
import {
  checkForDesktopUpdate,
  installDesktopUpdate,
  isTauriDesktop,
  type AppUpdateInfo,
} from '../lib/updater';

/**
 * Quiet auto-update notice shown only inside the Tauri desktop app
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
    }, 2500);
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
    <div className="mb-5 px-4 py-3 rounded-[14px] bg-card border border-signal/35 flex flex-wrap items-center justify-between gap-3 studio-enter">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-8 h-8 rounded-full bg-signal/15 flex items-center justify-center shrink-0">
          <Download size={15} strokeWidth={1.9} className="text-signal" />
        </div>
        <div className="min-w-0">
          <div className="text-[13px] font-semibold text-ink">
            Update v{info.version} tersedia
          </div>
          <div className="text-[12px] text-ink-muted truncate">
            {error ?? info.notes ?? `Versi saat ini v${info.currentVersion}`}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={handleInstall}
          disabled={installing}
          className="studio-btn-primary h-8 px-3.5 text-[12px]"
        >
          {installing ? <RefreshCw size={13} strokeWidth={1.8} className="animate-spin" /> : null}
          <span>{installing ? 'Memasang…' : 'Update & Restart'}</span>
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          disabled={installing}
          className="studio-btn-ghost w-8 h-8 p-0"
          aria-label="Tutup pemberitahuan update"
        >
          <X size={14} strokeWidth={1.7} />
        </button>
      </div>
    </div>
  );
}
