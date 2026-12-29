import type { MlbbDivision, MlbbTierId } from '../engines/mlbb/config';
import type { ValorantRankId, ValorantRegion, ValorantTier } from '../engines/valorant/config';

export interface ValorantSyncResponse {
  ok: boolean;
  error?: string;
  code?: string;
  source?: string;
  fetchedAt?: string;
  playerName?: string;
  playerTag?: string;
  rawTier?: string;
  rank?: ValorantRankId;
  tier?: ValorantTier | null;
  rr?: number;
  lastDelta?: number;
  gamesNeeded?: number;
  wins?: number;
  losses?: number;
}

export interface MlbbOtpResponse {
  ok: boolean;
  error?: string;
  code?: string;
  expiresInSec?: number;
  sessionToken?: string;
}

export interface MlbbSyncResponse {
  ok: boolean;
  error?: string;
  code?: string;
  fetchedAt?: string;
  playerName?: string;
  tier?: MlbbTierId;
  division?: MlbbDivision | null;
  stars?: number;
  wins?: number;
  losses?: number;
}

function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export async function syncValorantAccount(params: {
  name: string;
  tag: string;
  region: ValorantRegion;
  apiKey: string;
  customBaseUrl?: string;
}): Promise<ValorantSyncResponse> {
  if (isTauriRuntime()) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      return await invoke<ValorantSyncResponse>('sync_valorant', { params });
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Gagal menghubungi sync Valorant native',
      };
    }
  }
  try {
    const res = await fetch('/api/sync/valorant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = (await res.json()) as ValorantSyncResponse;
    return data;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal menghubungi local sync proxy',
    };
  }
}

export async function requestMlbbOtp(params: {
  providerBaseUrl: string;
  userId: string;
  serverId: string;
}): Promise<MlbbOtpResponse> {
  if (isTauriRuntime()) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      return await invoke<MlbbOtpResponse>('mlbb_request_code', { params });
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Gagal mengirim permintaan kode',
      };
    }
  }
  try {
    const res = await fetch('/api/sync/mlbb/request-code', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    return (await res.json()) as MlbbOtpResponse;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal mengirim permintaan kode',
    };
  }
}

export async function verifyMlbbOtp(params: {
  providerBaseUrl: string;
  userId: string;
  serverId: string;
  code: string;
}): Promise<MlbbOtpResponse> {
  if (isTauriRuntime()) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      return await invoke<MlbbOtpResponse>('mlbb_verify_code', { params });
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Gagal memverifikasi kode',
      };
    }
  }
  try {
    const res = await fetch('/api/sync/mlbb/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    return (await res.json()) as MlbbOtpResponse;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal memverifikasi kode',
    };
  }
}

export async function fetchMlbbSync(params: {
  providerBaseUrl: string;
  userId: string;
  serverId: string;
  sessionToken?: string;
}): Promise<MlbbSyncResponse> {
  if (isTauriRuntime()) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      return await invoke<MlbbSyncResponse>('mlbb_fetch_sync', { params });
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Gagal mengambil data MLBB',
      };
    }
  }
  try {
    const res = await fetch('/api/sync/mlbb/fetch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    return (await res.json()) as MlbbSyncResponse;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal mengambil data MLBB',
    };
  }
}
