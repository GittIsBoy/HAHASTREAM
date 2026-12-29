export interface AppUpdateInfo {
  available: boolean;
  currentVersion: string;
  version: string | null;
  notes: string | null;
  date: string | null;
}

export function isTauriDesktop(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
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
