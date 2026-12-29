import { useState } from 'react';
import { ArrowRight, BookOpen, Check, Copy, ShieldCheck, UserCheck } from 'lucide-react';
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
  const [showSelfHost, setShowSelfHost] = useState(false);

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
            Panduan singkat menghubungkan akun Valorant, mengecek rank & RR, lalu menampilkan overlay di OBS tanpa login Riot.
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

      {/* Main 4-step user manual */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Step 1 */}
        <section className="lg:col-span-6 bento-card p-5 flex flex-col gap-3.5">
          <div className="flex items-center gap-3">
            <span className="w-7 h-7 rounded-full bg-raised border border-hairline font-mono text-[12px] font-semibold text-ink flex items-center justify-center shrink-0">
              1
            </span>
            <div>
              <h2 className="text-[15px] font-semibold text-ink">Cari Riot Name & Tag kamu</h2>
              <p className="text-[12px] text-ink-muted">Lihat dari lobi Valorant atau Riot Client</p>
            </div>
          </div>
          <ol className="space-y-2 text-[13px] text-ink-secondary leading-relaxed list-decimal list-inside">
            <li>Buka <span className="text-ink font-medium">Valorant</span> atau <span className="text-ink font-medium">Riot Client</span>.</li>
            <li>Arahkan kursor ke <span className="text-ink font-medium">kartu profil / nama akun</span> kamu.</li>
            <li>
              Catat nama dan tag dengan format <span className="font-mono text-[12px] text-ink">Nama#TAG</span> (contoh:{' '}
              <span className="font-mono text-[12px] text-ink">Player#AP1</span>).
            </li>
            <li>
              Pastikan kamu tahu region server bermain (Indonesia & SEA memakai <span className="font-mono text-[12px] text-ink">AP</span>).
            </li>
          </ol>
        </section>

        {/* Step 2 */}
        <section className="lg:col-span-6 bento-card p-5 flex flex-col gap-3.5">
          <div className="flex items-center gap-3">
            <span className="w-7 h-7 rounded-full bg-raised border border-hairline font-mono text-[12px] font-semibold text-ink flex items-center justify-center shrink-0">
              2
            </span>
            <div>
              <h2 className="text-[15px] font-semibold text-ink">Isi akun di menu Akun & sync</h2>
              <p className="text-[12px] text-ink-muted">Tidak perlu password akun Riot</p>
            </div>
          </div>
          <ol className="space-y-2 text-[13px] text-ink-secondary leading-relaxed list-decimal list-inside">
            <li>
              Klik menu <span className="text-ink font-medium">Akun & sync</span> di sidebar paling atas.
            </li>
            <li>
              Pada kartu <span className="text-ink font-medium">Valorant</span>, masukkan{' '}
              <span className="font-mono text-[12px] text-ink">Riot Name</span> (bagian depan) dan{' '}
              <span className="font-mono text-[12px] text-ink">Tag</span> (tanpa tanda <span className="font-mono text-[12px] text-ink">#</span>).
            </li>
            <li>
              Pilih <span className="font-mono text-[12px] text-ink">Region</span> sesuai akun (<span className="font-mono text-[12px] text-ink">AP</span> / <span className="font-mono text-[12px] text-ink">NA</span> / <span className="font-mono text-[12px] text-ink">EU</span> / <span className="font-mono text-[12px] text-ink">KR</span> / <span className="font-mono text-[12px] text-ink">LATAM</span> / <span className="font-mono text-[12px] text-ink">BR</span>).
            </li>
            <li>
              Klik tombol <span className="text-ink font-medium">Sync sekarang</span> untuk menarik data rank & RR terbaru.
            </li>
          </ol>
          <div className="rounded-[12px] bg-canvas border border-hairline px-3.5 py-2.5 flex items-center gap-2.5 text-[12px] text-ink-muted">
            <ShieldCheck size={15} className="text-win shrink-0" />
            <span>HAHASTREAM hanya membaca data rank publik dan tidak pernah meminta password Riot kamu.</span>
          </div>
        </section>

        {/* Step 3 */}
        <section className="lg:col-span-6 bento-card p-5 flex flex-col gap-3.5">
          <div className="flex items-center gap-3">
            <span className="w-7 h-7 rounded-full bg-raised border border-hairline font-mono text-[12px] font-semibold text-ink flex items-center justify-center shrink-0">
              3
            </span>
            <div>
              <h2 className="text-[15px] font-semibold text-ink">Atur rank, RR & Win/Lose</h2>
              <p className="text-[12px] text-ink-muted">Bisa otomatis via proxy atau input manual</p>
            </div>
          </div>
          <ol className="space-y-2 text-[13px] text-ink-secondary leading-relaxed list-decimal list-inside">
            <li>
              Buka workspace <span className="text-ink font-medium">Valorant</span> di sidebar.
            </li>
            <li>
              Saat auto-sync aktif, rank, tier, RR, dan rekor Win/Lose langsung terisi otomatis.
            </li>
            <li>
              Kalau sedang bermain offline / tanpa proxy, kamu tetap bisa mencatat hasil match langsung dari tombol Win/Loss & input RR di tab{' '}
              <span className="text-ink font-medium">Rank & match</span>.
            </li>
            <li>
              Nilai <span className="font-mono text-[12px] text-ink">WR %</span> dan progres ke rank berikutnya (termasuk Rank Shield & threshold Immortal/Radiant) dihitung otomatis.
            </li>
          </ol>
        </section>

        {/* Step 4 */}
        <section className="lg:col-span-6 bento-card p-5 flex flex-col gap-4 justify-between">
          <div className="flex flex-col gap-3.5">
            <div className="flex items-center gap-3">
              <span className="w-7 h-7 rounded-full bg-raised border border-hairline font-mono text-[12px] font-semibold text-ink flex items-center justify-center shrink-0">
                4
              </span>
              <div>
                <h2 className="text-[15px] font-semibold text-ink">Pasang overlay di OBS</h2>
                <p className="text-[12px] text-ink-muted">Server lokal otomatis aktif saat aplikasi dibuka</p>
              </div>
            </div>
            <ol className="space-y-2 text-[13px] text-ink-secondary leading-relaxed list-decimal list-inside">
              <li>
                Di workspace <span className="text-ink font-medium">Valorant</span>, pilih tema dan layout overlay yang kamu suka di tab{' '}
                <span className="text-ink font-medium">Overlay Valorant</span>.
              </li>
              <li>
                Klik <span className="text-ink font-medium">Copy URL</span> (berformat{' '}
                <span className="font-mono text-[12px] text-ink">127.0.0.1:47821/overlay?...</span>).
              </li>
              <li>
                Di OBS, tambahkan <span className="text-ink font-medium">Browser Source</span> baru lalu tempel URL tersebut.
              </li>
              <li>
                Overlay akan berubah otomatis setiap kali ada update rank, RR, atau hasil match baru.
              </li>
            </ol>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('valorant')}
              className="flex-1 min-w-[180px] h-9 px-4 rounded-full bg-raised border border-hairline text-[13px] font-medium text-ink inline-flex items-center justify-center gap-2 hover:bg-hover transition-colors"
            >
              Buka workspace Valorant
              <ArrowRight size={14} />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('accounts')}
              className="h-9 px-4 rounded-full bg-paper text-ink-dark text-[13px] font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
            >
              <UserCheck size={14} />
              Hubungkan akun
            </button>
          </div>
        </section>
      </div>

      {/* Collapsible self-host developer note */}
      <section className="bento-card p-5 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[14px] font-semibold text-ink">Catatan teknis: Proxy self-host (opsional)</h2>
            <p className="text-[12px] text-ink-muted">
              Hanya untuk pemilik aplikasi yang ingin menjalankan proxy API Valorant sendiri agar user tidak perlu API key.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowSelfHost((v) => !v)}
            className="h-8 px-3.5 rounded-full bg-raised border border-hairline text-[12px] font-medium text-ink-secondary hover:text-ink transition-colors"
          >
            {showSelfHost ? 'Sembunyikan' : 'Lihat langkah deploy'}
          </button>
        </div>

        {showSelfHost ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-2 border-t border-hairline">
            <CopySnippet
              label="PowerShell — Deploy Cloudflare Worker sekali saja"
              code={`cd proxy\\valorant-worker\nnpx.cmd wrangler login\nnpx.cmd wrangler secret put HENRIKDEV_API_KEY\nnpx.cmd wrangler deploy`}
            />
            <CopySnippet
              label="Tes endpoint setelah deploy"
              code={`https://hahastream-valorant-proxy.<subdomain>.workers.dev/health\nhttps://hahastream-valorant-proxy.<subdomain>.workers.dev/valorant/mmr?region=ap&name=Nama&tag=TAG`}
            />
          </div>
        ) : null}
      </section>
    </div>
  );
}
