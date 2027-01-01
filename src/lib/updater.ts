export interface AppUpdateInfo {
  available: boolean;
  currentVersion: string;
  version: string | null;
  notes: string | null;
  date: string | null;
  downloadUrl?: string;
}

function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export function isAndroidTauri(): boolean {
  return isTauriRuntime() && /android/i.test(navigator.userAgent);
}

export function isTauriDesktop(): boolean {
  return isTauriRuntime() && !/android|iphone|ipad|ipod/i.test(navigator.userAgent);
}

function parseReleaseVersion(value: string): number[] | null {
  const match = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(value);
  return match ? match.slice(1).map(Number) : null;
}

function isNewerVersion(candidate: string, current: string): boolean {
  const candidateParts = parseReleaseVersion(candidate);
  const currentParts = parseReleaseVersion(current);
  if (!candidateParts || !currentParts) return false;

  for (let index = 0; index < candidateParts.length; index += 1) {
    if (candidateParts[index] !== currentParts[index]) {
      return candidateParts[index] > currentParts[index];
    }
  }
  return false;
}

export async function checkForAndroidUpdate(): Promise<AppUpdateInfo | null> {
  if (!isAndroidTauri()) return null;

  const response = await fetch('https://api.github.com/repos/GittIsBoy/HAHASTREAM/releases?per_page=100', {
    headers: { Accept: 'application/vnd.github+json' },
  });
  if (!response.ok) {
    throw new Error(`GitHub release check failed: HTTP ${response.status}`);
  }

  const releases = (await response.json()) as Array<{
    tag_name?: string;
    body?: string | null;
    published_at?: string | null;
    draft?: boolean;
    prerelease?: boolean;
    assets?: Array<{ name: string; browser_download_url: string }>;
  }>;
  const release = releases.find(
    (item) =>
      !item.draft &&
      !item.prerelease &&
      item.assets?.some((asset) => asset.name === 'HAHASTREAM-Android-arm64.apk'),
  );
  const asset = release?.assets?.find((item) => item.name === 'HAHASTREAM-Android-arm64.apk');
  if (!release?.tag_name || !asset) return null;
  if (!asset.browser_download_url.startsWith('https://github.com/GittIsBoy/HAHASTREAM/releases/download/')) {
    throw new Error('GitHub returned an unexpected Android APK URL.');
  }

  const { getVersion } = await import('@tauri-apps/api/app');
  const currentVersion = await getVersion();
  const version = release.tag_name.replace(/^v/, '');
  if (!isNewerVersion(version, currentVersion)) return null;

  return {
    available: true,
    currentVersion,
    version,
    notes: release.body ?? null,
    date: release.published_at ?? null,
    downloadUrl: asset.browser_download_url,
  };
}

export async function checkForDesktopUpdate(): Promise<AppUpdateInfo | null> {
  if (!isTauriDesktop()) return null;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    return await invoke<AppUpdateInfo>('check_for_update');
  } catch {
    return null;
  }
}

export async function installDesktopUpdate(): Promise<{ ok: boolean; error?: string }> {
  if (!isTauriDesktop()) {
    return { ok: false, error: 'Auto-update hanya berjalan di aplikasi desktop Tauri.' };
  }
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    await invoke('install_update');
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal memasang update.',
    };
  }
}
