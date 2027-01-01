# HAHASTREAM

Windows desktop app for gaming streamers, with an Android APK release pipeline in progress and a real-time OBS overlay controller.

**Working tagline:** `GAME. SYNC. STREAM.`  
**Scope:** Follows `HAHASTREAM_Product_Plan_v3.md` (Phase 0–2 local MVP + Tauri 2 Rust core scaffold).

## What is included

- **Dashboard** — manual Win/Loss/Undo tracking (`W`, `L`, `Z` shortcuts), explicit connection/sync status with last-updated time, rank editing, live overlay preview stage, recent match sequence ledger, and copyable loopback overlay URL.
- **Overlay editor** — 4 layout presets (`Compact bar`, `Stacked corner`, `Broadcast strip`, `Minimal score`), visibility toggle and ordering for the 5 MVP widgets, accent stripe, opacity, scale, typography (`IBM Plex Sans` / `IBM Plex Mono`), and transparent checkerboard preview.
- **OBS setup** — read-only token-protected local URL (`127.0.0.1`), Browser Source instructions, test update trigger, start/stop local server control, and token rotation/revocation.
- **Sync queue** — append-only local event log with stable `evt_*` IDs, offline mode simulation toggle, and retry acknowledgment flow ready for the Phase 3 Rust Cloud API + MySQL 8 backend.
- **Profiles & prefs** — manual game profiles, baseline Win/Loss counters, keyboard shortcut toggle, and local preference persistence.
- **Transparent OBS overlay page** — served at `/overlay?token=<token>`, updates over WebSocket without page refresh, and reconnects automatically with exponential backoff.
- **Tauri 2 + Rust local core scaffold** — `src-tauri/` with `axum` HTTP + WebSocket loopback server (`127.0.0.1:47821`), read-only token checks, and least-privilege capabilities.

## Run locally (browser + live OBS WebSocket bridge)

```powershell
npm.cmd install
npm.cmd run dev
```

1. Open `http://127.0.0.1:1420` in your browser.
2. Copy the local overlay URL from **Dashboard** or **OBS setup**.
3. Add it in OBS as a **Browser Source** (recommended sizes are shown in the app).
4. Press `W` / `L` / `Z` or click **Win** / **Loss** / **Test update** — the overlay updates in real time over `ws://127.0.0.1:1420/ws/overlay`.

## Build desktop app (Tauri 2)

Rust and Windows C++ Build Tools are required for native Tauri builds:

```powershell
npm.cmd run tauri dev
npm.cmd run tauri build
```

## Android APK releases

Android APKs are distributed through GitHub Releases, not the Play Store. Pushing a `v*` tag builds the Windows release and, once Android signing secrets are configured, an ARM64 APK.

Android does not use Tauri's desktop auto-installer. The app checks GitHub Releases for a newer APK and opens its download; Android then asks the user to confirm installation. Keep the same signing keystore for every version so existing installs can be updated.

Create and back up a private keystore locally, then add these repository Actions secrets before pushing a release tag:

- `ANDROID_KEYSTORE_BASE64` — base64-encoded keystore file.
- `ANDROID_KEY_ALIAS` — alias in the keystore.
- `ANDROID_KEY_PASSWORD` — key password.
- `ANDROID_STORE_PASSWORD` — keystore password.

Never commit the keystore or `keystore.properties`. If the signing key is lost, Android will not accept future APKs as updates to existing installs.

## Security notes

- The local overlay service binds strictly to `127.0.0.1`.
- Overlay URLs use random, revocable read-only tokens and expose display fields only.
- The desktop client never connects directly to MySQL and ships with no database credentials.
