# HAHASTREAM Overlay Relay (Cloudflare Worker + Durable Objects)

Relay HTTPS gratis supaya **1 link overlay** bisa dipakai di **semua** aplikasi live (OBS Studio, TikTok LIVE Studio, Streamlabs, PRISM, StreamYard, HP/tablet) tanpa trik `nip.io` atau `.com`.

## 1. Deploy Relay Worker (gratis)

```powershell
cd proxy\overlay-worker
npx.cmd wrangler login
npx.cmd wrangler deploy
```

Hasilnya berupa URL seperti:
```
https://hahastream-overlay-relay.<subdomain-kamu>.workers.dev
```

Cek di browser:
```
https://hahastream-overlay-relay.<subdomain-kamu>.workers.dev/health
```
Harus mengembalikan `{ "ok": true, "service": "hahastream-overlay-relay" }`.

## 2. Deploy Halaman Overlay (Cloudflare Pages, gratis)

Di dashboard Cloudflare → **Workers & Pages** → **Create** → **Pages** → sambungkan repo GitHub `GittIsBoy/HAHASTREAM` (build command: `npm run build`, output: `dist`), lalu tambahkan environment variable:
- `VITE_OVERLAY_RELAY_URL` = URL Worker di langkah 1

Hasilnya berupa URL `https://hahastream.pages.dev` (atau domain kamu sendiri).

## 3. Sambungkan ke Aplikasi Desktop

Tambahkan di `.env.local` (dan GitHub Secrets saat release):
- `VITE_OVERLAY_RELAY_URL=https://hahastream-overlay-relay.<subdomain-kamu>.workers.dev`
- `VITE_OVERLAY_PUBLIC_URL=https://hahastream.pages.dev`

Setelah itu tombol copy URL di HAHASTREAM otomatis menghasilkan 1 link `https://` bersih untuk semua aplikasi live.
