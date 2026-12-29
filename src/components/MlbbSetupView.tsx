import { ArrowRight, BookOpen, Mail, ShieldCheck, UserCheck } from 'lucide-react';
import type { NavRoute } from '../types/hahastream';

interface MlbbSetupViewProps {
  onNavigate: (route: NavRoute) => void;
}

export function MlbbSetupView({ onNavigate }: MlbbSetupViewProps) {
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
            Setup Mobile Legends
          </h1>
          <p className="mt-1 text-[13px] text-ink-secondary max-w-[680px]">
            Panduan lengkap menghubungkan akun MLBB untuk auto-sync rank & bintang, mengisi Win/Lose awal, dan menampilkan overlay di OBS.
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
              <h2 className="text-[15px] font-semibold text-ink">Cari User ID & Server ID di game</h2>
              <p className="text-[12px] text-ink-muted">Lihat di halaman profil Mobile Legends</p>
            </div>
          </div>
          <ol className="space-y-2 text-[13px] text-ink-secondary leading-relaxed list-decimal list-inside">
            <li>Buka aplikasi <span className="text-ink font-medium">Mobile Legends: Bang Bang</span>.</li>
            <li>Tap <span className="text-ink font-medium">foto profil / avatar</span> di pojok kiri atas lobi.</li>
            <li>
              Di sebelah kanan nickname, kamu akan melihat angka seperti{' '}
              <span className="font-mono text-[12px] text-ink">123456789 (1234)</span>.
            </li>
            <li>
              Angka depan (<span className="font-mono text-[12px] text-ink">123456789</span>) adalah{' '}
              <span className="text-ink font-medium">User ID</span>, angka di dalam kurung (
              <span className="font-mono text-[12px] text-ink">1234</span>) adalah{' '}
              <span className="text-ink font-medium">Server / Zone ID</span>.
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
              <h2 className="text-[15px] font-semibold text-ink">Isi data akun di HAHASTREAM</h2>
              <p className="text-[12px] text-ink-muted">Menu Akun & sync → kartu Mobile Legends</p>
            </div>
          </div>
          <ol className="space-y-2 text-[13px] text-ink-secondary leading-relaxed list-decimal list-inside">
            <li>
              Buka menu <span className="text-ink font-medium">Akun & sync</span> di sidebar paling atas.
            </li>
            <li>
              Pada kartu <span className="text-ink font-medium">Mobile Legends</span>, masukkan{' '}
              <span className="font-mono text-[12px] text-ink">User ID</span> dan{' '}
              <span className="font-mono text-[12px] text-ink">Server ID</span> (tanpa tanda kurung).
            </li>
            <li>
              Klik tombol <span className="text-ink font-medium">Kirim kode</span> untuk meminta kode verifikasi ke akun MLBB tersebut.
            </li>
          </ol>
          <div className="rounded-[12px] bg-canvas border border-hairline px-3.5 py-2.5 flex items-center gap-2.5 text-[12px] text-ink-muted">
            <ShieldCheck size={15} className="text-win shrink-0" />
            <span>HAHASTREAM tidak pernah meminta password akun Moonton atau email kamu.</span>
          </div>
        </section>

        {/* Step 3 */}
        <section className="lg:col-span-6 bento-card p-5 flex flex-col gap-3.5">
          <div className="flex items-center gap-3">
            <span className="w-7 h-7 rounded-full bg-raised border border-hairline font-mono text-[12px] font-semibold text-ink flex items-center justify-center shrink-0">
              3
            </span>
            <div>
              <h2 className="text-[15px] font-semibold text-ink">Buka Mail in-game & verifikasi</h2>
              <p className="text-[12px] text-ink-muted">Kode dikirim langsung ke Mail dalam game</p>
            </div>
          </div>
          <ol className="space-y-2 text-[13px] text-ink-secondary leading-relaxed list-decimal list-inside">
            <li>
              Kembali ke game <span className="text-ink font-medium">Mobile Legends</span>, lalu buka ikon{' '}
              <span className="text-ink font-medium">Mail (surat)</span> di kanan atas lobi.
            </li>
            <li>
              Cari pesan berisi <span className="text-ink font-medium">kode verifikasi 4 digit</span> (berlaku 5 menit).
            </li>
            <li>
              Masukkan 4 digit kode tersebut ke kolom verifikasi yang muncul di HAHASTREAM.
            </li>
            <li>
              Klik <span className="text-ink font-medium">Hubungkan</span>. Setelah berhasil, rank, divisi, dan bintang kamu akan tersinkron otomatis.
            </li>
          </ol>
          <div className="rounded-[12px] bg-canvas border border-hairline px-3.5 py-2.5 flex items-center gap-2.5 text-[12px] text-ink-muted">
            <Mail size={15} className="text-signal shrink-0" />
            <span>Jika kode belum masuk, tunggu sekitar 30 detik lalu cek ulang tab System Mail di dalam game.</span>
          </div>
        </section>

        {/* Step 4 */}
        <section className="lg:col-span-6 bento-card p-5 flex flex-col gap-4 justify-between">
          <div className="flex flex-col gap-3.5">
            <div className="flex items-center gap-3">
              <span className="w-7 h-7 rounded-full bg-raised border border-hairline font-mono text-[12px] font-semibold text-ink flex items-center justify-center shrink-0">
                4
              </span>
              <div>
                <h2 className="text-[15px] font-semibold text-ink">Isi Win / Lose awal & pasang OBS</h2>
                <p className="text-[12px] text-ink-muted">Supaya W/L dan WR% di overlay langsung akurat</p>
              </div>
            </div>
            <ol className="space-y-2 text-[13px] text-ink-secondary leading-relaxed list-decimal list-inside">
              <li>
                Buka workspace <span className="text-ink font-medium">Mobile Legends</span> → tab{' '}
                <span className="text-ink font-medium">Rank & match</span>.
              </li>
              <li>
                Masukkan angka <span className="font-mono text-[12px] text-ink">Win awal (season)</span> dan{' '}
                <span className="font-mono text-[12px] text-ink">Lose awal (season)</span> — nilai{' '}
                <span className="font-mono text-[12px] text-ink">WR %</span> dihitung otomatis.
              </li>
              <li>
                Setiap selesai main, gunakan tombol <span className="text-ink font-medium">+ Win</span> atau{' '}
                <span className="text-ink font-medium">Loss</span> untuk memperbarui W/L secara instan.
              </li>
              <li>
                Klik <span className="text-ink font-medium">Copy URL</span>, lalu tempel sebagai{' '}
                <span className="text-ink font-medium">Browser Source</span> di OBS (<span className="font-mono text-[12px] text-ink">127.0.0.1:47821</span>).
              </li>
            </ol>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('mlbb')}
              className="flex-1 min-w-[180px] h-9 px-4 rounded-full bg-raised border border-hairline text-[13px] font-medium text-ink inline-flex items-center justify-center gap-2 hover:bg-hover transition-colors"
            >
              Buka workspace MLBB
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
    </div>
  );
}
