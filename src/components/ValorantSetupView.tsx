import { useState } from 'react';
import { ArrowRight, BookOpen, Check, Copy } from 'lucide-react';
import type { NavRoute } from '../types/hahastream';

interface ValorantSetupViewProps {
  onNavigate: (route: NavRoute) => void;
}

function CopySnippet({ label, code }: { label: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="rounded-[12px] bg-canvas border border-hairline overflow-hidden">
      <div className="px-3.5 py-2 border-b border-hairline flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-ink-muted">{label}</span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-ink-secondary hover:text-ink transition-colors"
        >
          {copied ? <Check size={12} className="text-win" /> : <Copy size={12} />}
          {copied ? 'Disalin' : 'Salin'}
        </button>
      </div>
      <pre className="px-3.5 py-3 text-[12px] font-mono text-ink overflow-x-auto leading-relaxed whitespace-pre">
        {code}
      </pre>
    </div>
  );
}

export function ValorantSetupView({ onNavigate }: ValorantSetupViewProps) {
  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-[12px] font-mono text-ink-muted mb-1.5">
            <BookOpen size={13} />
            Panduan
          </div>
          <h1 className="text-[24px] font-semibold tracking-[-0.02em] text-ink leading-tight">
            Setup Valorant
          </h1>
          <p className="mt-1 text-[13px] text-ink-secondary max-w-[680px]">
            Langkah menghubungkan akun Valorant, menjalankan proxy tanpa membocorkan API key, lalu menampilkan overlay RR di OBS.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('accounts')}
          className="h-9 px-4 rounded-full bg-paper text-ink-dark text-[13px] font-semibold inline-flex items-center gap-2 hover:opacity-90 transition-opacity"
        >
          Buka Akun & sync
          <ArrowRight size={14} />
        </button>
      </div>

      {/* Main grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Step 1 */}
        <section className="lg:col-span-6 bento-card p-5 flex flex-col gap-3.5">
          <div className="flex items-center gap-3">
            <span className="w-7 h-7 rounded-full bg-raised border border-hairline font-mono text-[12px] font-semibold text-ink flex items-center justify-center shrink-0">
              1
            </span>
            <div>
              <h2 className="text-[15px] font-semibold text-ink">Siapkan Riot ID & Region</h2>
              <p className="text-[12px] text-ink-muted">Tanpa password dan tanpa login Riot</p>
            </div>
          </div>
          <ul className="space-y-2 text-[13px] text-ink-secondary leading-relaxed">
            <li>
              Buka <span className="text-ink font-medium">Akun & sync</span> lalu cari kartu <span className="text-ink font-medium">Valorant</span>.
            </li>
            <li>
              Masukkan <span className="font-mono text-[12px] text-ink">Riot Name</span> dan <span className="font-mono text-[12px] text-ink">Tag</span> (tanpa tanda <span className="font-mono text-[12px] text-ink">#</span>).
            </li>
            <li>
              Pilih region akun sesuai server bermain (<span className="font-mono text-[12px] text-ink">AP</span> untuk Indonesia / SEA, <span className="font-mono text-[12px] text-ink">NA</span>, <span className="font-mono text-[12px] text-ink">EU</span>, <span className="font-mono text-[12px] text-ink">KR</span>, <span className="font-mono text-[12px] text-ink">LATAM</span>, atau <span className="font-mono text-[12px] text-ink">BR</span>).
            </li>
          </ul>
        </section>

        {/* Step 2 */}
        <section className="lg:col-span-6 bento-card p-5 flex flex-col gap-3.5">
          <div className="flex items-center gap-3">
            <span className="w-7 h-7 rounded-full bg-raised border border-hairline font-mono text-[12px] font-semibold text-ink flex items-center justify-center shrink-0">
              2
            </span>
            <div>
              <h2 className="text-[15px] font-semibold text-ink">Cek sumber API key</h2>
              <p className="text-[12px] text-ink-muted">Khusus pemilik app / self-host proxy</p>
            </div>
          </div>
          <p className="text-[13px] text-ink-secondary leading-relaxed">
            User biasa cukup mengisi Riot Name dan Tag jika proxy sudah aktif. Untuk pemilik aplikasi atau self-host, ambil API key gratis (limit <span className="font-mono text-[12px] text-ink">30 req/menit</span>) di <span className="font-mono text-[12px] text-ink">api.henrikdev.xyz</span> lalu simpan hanya di server proxy—jangan ditanam di dalam file <span className="font-mono text-[12px] text-ink">.exe</span> atau GitHub.
          </p>
          <div className="rounded-[12px] bg-canvas border border-hairline px-3.5 py-2.5 text-[12px] text-ink-muted">
            Tip: Proxy Cloudflare Worker menyimpan cache selama <span className="font-mono text-ink">60 detik</span> agar pemakaian quota tetap hemat.
          </div>
        </section>

        {/* Step 3 - Cloudflare Worker commands */}
        <section className="lg:col-span-7 bento-card p-5 flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <span className="w-7 h-7 rounded-full bg-raised border border-hairline font-mono text-[12px] font-semibold text-ink flex items-center justify-center shrink-0">
              3
            </span>
            <div>
              <h2 className="text-[15px] font-semibold text-ink">Deploy proxy Valorant (Cloudflare Worker)</h2>
              <p className="text-[12px] text-ink-muted">Gratis 100.000 request per hari · folder proxy/valorant-worker</p>
            </div>
          </div>

          <CopySnippet
            label="PowerShell — Deploy sekali saja"
            code={`cd proxy\\valorant-worker\nnpx.cmd wrangler login\nnpx.cmd wrangler secret put HENRIKDEV_API_KEY\nnpx.cmd wrangler deploy`}
          />

          <CopySnippet
            label="Tes endpoint setelah deploy"
            code={`https://hahastream-valorant-proxy.<subdomain>.workers.dev/health\nhttps://hahastream-valorant-proxy.<subdomain>.workers.dev/valorant/mmr?region=ap&name=Nama&tag=TAG`}
          />
        </section>

        {/* Step 4 - Connect & OBS */}
        <section className="lg:col-span-5 bento-card p-5 flex flex-col gap-4 justify-between">
          <div className="flex flex-col gap-3.5">
            <div className="flex items-center gap-3">
              <span className="w-7 h-7 rounded-full bg-raised border border-hairline font-mono text-[12px] font-semibold text-ink flex items-center justify-center shrink-0">
                4
              </span>
              <div>
                <h2 className="text-[15px] font-semibold text-ink">Sync & pasang di OBS</h2>
                <p className="text-[12px] text-ink-muted">Server lokal jalan otomatis di .exe</p>
              </div>
            </div>

            <ol className="space-y-2.5 text-[13px] text-ink-secondary leading-relaxed list-decimal list-inside">
              <li>
                Pastikan endpoint <span className="font-mono text-[12px] text-ink">/health</span> mengembalikan <span className="font-mono text-[12px] text-win">hasApiKey: true</span>.
              </li>
              <li>
                Isi URL Worker di kolom proxy (atau pakai URL default jika sudah diset), lalu klik <span className="text-ink font-medium">Sync sekarang</span>.
              </li>
              <li>
                Buka workspace <span className="text-ink font-medium">Valorant</span>, salin URL Browser Source (<span className="font-mono text-[12px] text-ink">127.0.0.1:47821</span>).
              </li>
              <li>
                Tambahkan sebagai <span className="text-ink font-medium">Browser Source</span> di OBS / aplikasi streaming lain dengan latar transparan.
              </li>
            </ol>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('valorant')}
            className="w-full h-9 px-4 rounded-full bg-raised border border-hairline text-[13px] font-medium text-ink inline-flex items-center justify-center gap-2 hover:bg-hover transition-colors"
          >
            Buka workspace Valorant
            <ArrowRight size={14} />
          </button>
        </section>
      </div>
    </div>
  );
}
