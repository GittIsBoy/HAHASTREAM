# HAHASTREAM Valorant Proxy (Cloudflare Worker)

Proxy ringan supaya user HAHASTREAM cukup memasukkan **Riot Name + Tag + Region** tanpa perlu membuat API key HenrikDev sendiri. API key disimpan aman sebagai *secret* di Cloudflare (tidak ikut masuk ke `.exe` atau GitHub).

## Deploy (3 langkah)

1. Masuk ke folder proxy lalu login Cloudflare (gratis):
   ```powershell
   cd proxy\valorant-worker
   npx.cmd wrangler login
   ```

2. Simpan API key HenrikDev kamu sebagai secret (disarankan pakai key baru yang sudah di-rotate):
   ```powershell
   npx.cmd wrangler secret put HENRIKDEV_API_KEY
   ```

3. Deploy Worker:
   ```powershell
   npx.cmd wrangler deploy
   ```

## Tes hasil deploy

Buka di browser:
```
https://hahastream-valorant-proxy.<subdomain-kamu>.workers.dev/health
```
Harus mengembalikan:
```json
{ "ok": true, "service": "hahastream-valorant-proxy", "hasApiKey": true }
```

Tes rank player:
```
https://hahastream-valorant-proxy.<subdomain-kamu>.workers.dev/valorant/mmr?region=ap&name=Nama&tag=TAG
```

Setelah URL Worker jadi, tempel URL-nya ke gw biar langsung dijadikan default di `src-tauri/src/sync.rs` dan `scripts/overlay-vite-plugin.mjs`.
