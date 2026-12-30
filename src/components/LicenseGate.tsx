import { useState } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  Lock,
  MessageCircle,
  ShieldAlert,
} from 'lucide-react';
import {
  LICENSE_WHATSAPP_DISPLAY,
  buildWhatsAppOrderUrl,
  formatLicenseExpiry,
  type LicenseStatus,
} from '../lib/licenseClient';

interface LicenseGateProps {
  status: LicenseStatus;
  onActivate: (key: string) => Promise<LicenseStatus>;
}

export function LicenseGate({ status, onActivate }: LicenseGateProps) {
  const [keyInput, setKeyInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isExpired = status.reason === 'expired';
  const waUrl = buildWhatsAppOrderUrl(status.deviceId, isExpired);
  const displayError = errorMsg ?? (status.reason === 'invalid' ? status.message : null);

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(status.deviceId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = keyInput.trim();
    if (!cleaned) {
      setErrorMsg('Tempel license key terlebih dahulu.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const result = await onActivate(cleaned);
      if (!result.active) {
        setErrorMsg(result.message || 'License key tidak valid.');
      } else {
        setKeyInput('');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengaktifkan license key.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-5 studio-enter">
      <header>
        <h1 className="text-[30px] font-bold tracking-[-0.025em] text-ink leading-[1.1]">
          Akun & sync
        </h1>
        <p className="mt-1 text-[13px] text-ink-muted">
          Hubungkan akun MLBB & Valorant untuk sinkronisasi otomatis. Workspace manual tetap bebas dipakai tanpa lisensi.
        </p>
      </header>

      <section className="bento-card p-6 md:p-8 max-w-[680px]">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-raised border border-hairline flex items-center justify-center shrink-0">
            <Lock size={20} strokeWidth={1.8} className="text-ink" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-[20px] font-bold tracking-[-0.02em] text-ink">
                {isExpired ? 'Masa aktif lisensi habis' : 'Fitur ini terkunci'}
              </h2>
              {isExpired ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#f5b544]/15 text-[#f5b544] text-[11px] font-mono">
                  <ShieldAlert size={12} />
                  Berakhir {formatLicenseExpiry(status.expiresAt)}
                </span>
              ) : null}
            </div>
            <p className="mt-1.5 text-[13px] text-ink-secondary leading-relaxed">
              Kirim ID perangkat kamu ke WhatsApp admin untuk mendapatkan license key. Setelah key aktif, kamu bisa langsung menghubungkan akun dan sync otomatis.
            </p>
          </div>
        </div>

        {/* Device ID Box */}
        <div className="mt-6 rounded-[18px] bg-raised border border-hairline p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-ink-muted">ID Perangkat kamu</div>
            <div className="mt-1 text-[18px] font-mono font-semibold tracking-[0.04em] text-ink select-all tabular">
              {status.deviceId || 'Memuat…'}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyId}
              disabled={!status.deviceId}
              className="studio-btn-secondary h-9 px-3.5 text-[12px]"
            >
              {copied ? <Check size={14} className="text-[#34d399]" /> : <Copy size={14} />}
              <span>{copied ? 'Tersalin' : 'Salin ID'}</span>
            </button>
            <a
              href={waUrl}
              target="_blank"
              rel="noreferrer"
              className="studio-btn-primary h-9 px-4 text-[12px]"
            >
              <MessageCircle size={14} />
              <span>{isExpired ? 'Perpanjang WA' : 'Order via WA'}</span>
            </a>
          </div>
        </div>

        <div className="mt-2.5 text-[11px] font-mono text-ink-muted">
          WhatsApp admin: {LICENSE_WHATSAPP_DISPLAY}
        </div>

        {/* Key Input Form */}
        <form onSubmit={handleSubmit} className="mt-6 pt-6 border-t border-hairline flex flex-col gap-3">
          <label htmlFor="license-key-input" className="text-[12px] font-medium text-ink-secondary flex items-center gap-1.5">
            <KeyRound size={13} className="text-ink-muted" />
            Sudah punya license key? Tempel di sini
          </label>
          <textarea
            id="license-key-input"
            value={keyInput}
            onChange={(e) => {
              setKeyInput(e.target.value);
              if (errorMsg) setErrorMsg(null);
            }}
            placeholder="HS1.eyJ2IjoxLCJkIjoiSFMt..."
            rows={3}
            spellCheck={false}
            className="w-full rounded-control bg-raised px-3.5 py-2.5 text-[12px] font-mono text-ink placeholder:text-ink-muted border border-hairline transition-colors duration-150 ease-studio hover:border-hairline-strong focus:border-signal focus:outline-none resize-none"
          />

          {displayError ? (
            <div className="text-[12px] text-[#f4656e] font-medium">
              {displayError}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-[11px] text-ink-muted">
              Key terikat dengan ID perangkat ini & diverifikasi offline.
            </span>
            <button
              type="submit"
              disabled={submitting || !keyInput.trim()}
              className="studio-btn-accent h-10 px-5"
            >
              <KeyRound size={14} />
              <span>{submitting ? 'Memverifikasi…' : 'Aktifkan lisensi'}</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
