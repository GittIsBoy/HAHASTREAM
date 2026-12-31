import type {
  AppState,
  GameType,
  OverlayServerInfo,
  PublicOverlaySnapshot,
} from '../types/hahastream';
import { buildGameOverlaySnapshot } from './stats';
import { createInitialMlbbState } from '../engines/mlbb/progression';
import { createInitialValorantState } from '../engines/valorant/progression';

const STORAGE_KEY = 'hahastream.v6.state';
const OVERLAY_KEY_PREFIX = 'hahastream.v6.overlay.';
const CHANNEL_NAME = 'hahastream-overlay-sync';
const DEFAULT_OVERLAY_RELAY_URL = 'https://hahastream-overlay-relay.sigitwahaba.workers.dev';
const OVERLAY_RELAY_URL = (
  (import.meta.env.VITE_OVERLAY_RELAY_URL as string | undefined) || DEFAULT_OVERLAY_RELAY_URL
)
  .trim()
  .replace(/\/+$/, '');

function publishToCloudRelay(
  relayUrl: string,
  token: string,
  gameType: GameType,
  eventType: 'state_update' | 'test_ping',
  payload: PublicOverlaySnapshot
): void {
  if (!relayUrl || !token) return;
  void fetch(`${relayUrl}/api/publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, gameType, eventType, payload }),
  }).catch(() => {
    // Keep local overlay working even if cloud relay is unreachable
  });
}

function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

function createInitialToken(): string {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return Math.random().toString(36).slice(2, 14);
}

export function createSeedState(): AppState {
  const now = new Date().toISOString();
  return {
    connectionStatus: 'manual',
    activeGame: 'mlbb',
    mlbb: {
      profile: {
        id: 'acc_mlbb',
        gameType: 'mlbb',
        gameName: 'Mobile Legends',
        gameShort: 'MLBB',
        playerName: '',
        playerTag: '',
        mlbbUserId: '',
        mlbbServerId: '',
        syncConfig: {
          syncMode: 'manual',
          autoSyncEnabled: false,
          pollIntervalSec: 60,
          providerBaseUrl: '',
          otpStage: 'idle',
          otpExpiresAt: null,
          adapterStatus: 'manual',
          lastSyncAttemptAt: null,
          statusNote: 'Belum ada akun terkait — isi User ID & Server ID untuk menghubungkan',
        },
        baseWins: 0,
        baseLosses: 0,
        lastUpdatedAt: now,
      },
      rank: createInitialMlbbState(),
      overlay: {
        profileName: 'MLBB Rank Card',
        preset: 'rank-goal',
        themeId: 'default',
        widgetOrder: ['rank', 'record', 'streak', 'profile', 'latest'],
        visibleWidgets: {
          profile: true,
          rank: true,
          record: true,
          streak: true,
          latest: false,
        },
        accentColor: '#f5b544',
        surfaceOpacity: 0.94,
        fontStyle: 'sans',
        scale: 1,
        showStatusDot: true,
        showTimestamp: false,
        showGoalBar: true,
        enableAnimations: true,
        testPingNonce: 0,
      },
      lastNotification: null,
    },
    valorant: {
      profile: {
        id: 'acc_valorant',
        gameType: 'valorant',
        gameName: 'Valorant',
        gameShort: 'VAL',
        playerName: '',
        playerTag: '',
        syncConfig: {
          syncMode: 'manual',
          autoSyncEnabled: false,
          pollIntervalSec: 60,
          providerBaseUrl: '',
          adapterStatus: 'manual',
          lastSyncAttemptAt: null,
          statusNote: 'Belum ada akun terkait — isi Riot Name & Tag untuk menghubungkan',
        },
        baseWins: 0,
        baseLosses: 0,
        lastUpdatedAt: now,
      },
      rank: createInitialValorantState(),
      overlay: {
        profileName: 'Valorant RR Card',
        preset: 'rank-goal',
        themeId: 'default',
        widgetOrder: ['rank', 'record', 'streak', 'profile', 'latest'],
        visibleWidgets: {
          profile: true,
          rank: true,
          record: true,
          streak: true,
          latest: false,
        },
        accentColor: '#2cb87e',
        surfaceOpacity: 0.94,
        fontStyle: 'sans',
        scale: 1,
        showStatusDot: true,
        showTimestamp: false,
        showGoalBar: true,
        enableAnimations: true,
        testPingNonce: 0,
      },
      lastNotification: null,
    },
    matches: [],
    preferences: {
      simulateOffline: false,
      keyboardShortcutsEnabled: true,
      autoRetrySync: true,
    },
    lastSyncedAt: null,
    lastLocalUpdateAt: now,
    server: {
      mode: 'browser-local',
      running: true,
      bindHost: '127.0.0.1',
      port: 1420,
      token: createInitialToken(),
      connectedClients: 0,
    },
  };
}

export function loadPersistedState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const seed = createSeedState();
    return {
      ...seed,
      ...parsed,
      mlbb: {
        ...seed.mlbb,
        ...(parsed.mlbb ?? {}),
        profile: {
          ...seed.mlbb.profile,
          ...(parsed.mlbb?.profile ?? {}),
          syncConfig: {
            ...seed.mlbb.profile.syncConfig,
            ...(parsed.mlbb?.profile?.syncConfig ?? {}),
          },
        },
        rank: { ...seed.mlbb.rank, ...(parsed.mlbb?.rank ?? {}) },
        overlay: {
          ...seed.mlbb.overlay,
          ...(parsed.mlbb?.overlay ?? {}),
          visibleWidgets: {
            ...seed.mlbb.overlay.visibleWidgets,
            ...(parsed.mlbb?.overlay?.visibleWidgets ?? {}),
          },
        },
      },
      valorant: {
        ...seed.valorant,
        ...(parsed.valorant ?? {}),
        profile: {
          ...seed.valorant.profile,
          ...(parsed.valorant?.profile ?? {}),
          syncConfig: {
            ...seed.valorant.profile.syncConfig,
            ...(parsed.valorant?.profile?.syncConfig ?? {}),
          },
        },
        rank: { ...seed.valorant.rank, ...(parsed.valorant?.rank ?? {}) },
        overlay: {
          ...seed.valorant.overlay,
          ...(parsed.valorant?.overlay ?? {}),
          visibleWidgets: {
            ...seed.valorant.overlay.visibleWidgets,
            ...(parsed.valorant?.overlay?.visibleWidgets ?? {}),
          },
        },
      },
      preferences: { ...seed.preferences, ...(parsed.preferences ?? {}) },
      server: { ...seed.server, ...(parsed.server ?? {}) },
    };
  } catch {
    return createSeedState();
  }
}

export function persistState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage limits
  }
}

function getBroadcastChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || !('BroadcastChannel' in window)) return null;
  try {
    return new BroadcastChannel(CHANNEL_NAME);
  } catch {
    return null;
  }
}

export async function fetchLocalServerStatus(): Promise<Partial<OverlayServerInfo> | null> {
  if (isTauriRuntime()) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      return await invoke<OverlayServerInfo>('get_server_status');
    } catch {
      return null;
    }
  }
  try {
    const res = await fetch('/api/local/status', { cache: 'no-store' });
    if (!res.ok) return null;
    return (await res.json()) as Partial<OverlayServerInfo>;
  } catch {
    return null;
  }
}

export async function setLocalServerRunning(running: boolean): Promise<Partial<OverlayServerInfo> | null> {
  if (isTauriRuntime()) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      return await invoke<OverlayServerInfo>('set_overlay_server_running', { running });
    } catch {
      return null;
    }
  }
  try {
    const res = await fetch('/api/local/server', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ running }),
    });
    if (!res.ok) return null;
    return (await res.json()) as Partial<OverlayServerInfo>;
  } catch {
    return { running, connectedClients: 0 };
  }
}

export async function rotateOverlayToken(): Promise<string> {
  if (isTauriRuntime()) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      const res = await invoke<{ token: string }>('rotate_overlay_token');
      return res.token;
    } catch {
      return createInitialToken();
    }
  }
  try {
    const res = await fetch('/api/local/rotate-token', { method: 'POST' });
    if (!res.ok) return createInitialToken();
    const data = (await res.json()) as { token?: string };
    return data.token || createInitialToken();
  } catch {
    return createInitialToken();
  }
}

export async function publishOverlaySnapshots(
  state: AppState,
  eventType: 'state_update' | 'test_ping' = 'state_update',
  onlyGame?: GameType
): Promise<{ connectedClients?: number; running?: boolean }> {
  const games: GameType[] = onlyGame ? [onlyGame] : ['mlbb', 'valorant'];
  const snapshots: Record<GameType, PublicOverlaySnapshot> = {
    mlbb: buildGameOverlaySnapshot(state, 'mlbb'),
    valorant: buildGameOverlaySnapshot(state, 'valorant'),
  };

  for (const g of games) {
    try {
      localStorage.setItem(OVERLAY_KEY_PREFIX + g, JSON.stringify(snapshots[g]));
    } catch {
      // ignore
    }
  }

  const primary = snapshots[onlyGame ?? state.activeGame];
  const channel = getBroadcastChannel();
  if (channel) {
    for (const g of games) {
      channel.postMessage({
        type: eventType,
        gameType: g,
        payload: snapshots[g],
        sentAt: new Date().toISOString(),
      });
    }
    channel.close();
  }

  if (OVERLAY_RELAY_URL && state.server.running) {
    for (const g of games) {
      publishToCloudRelay(OVERLAY_RELAY_URL, state.server.token, g, eventType, snapshots[g]);
    }
  }

  if (isTauriRuntime()) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      for (const g of games) {
        await invoke('publish_overlay_snapshot', { snapshot: snapshots[g], eventType });
      }
      return { running: state.server.running };
    } catch {
      return {};
    }
  }

  try {
    const res = await fetch('/api/local/state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        snapshot: primary,
        snapshots: games.map((g) => snapshots[g]),
        eventType,
      }),
    });
    if (!res.ok) return {};
    return (await res.json()) as { connectedClients?: number; running?: boolean };
  } catch {
    return {};
  }
}

export async function openExternalUrl(url: string): Promise<void> {
  if (!url || (!url.startsWith('https://') && !url.startsWith('http://'))) return;
  if (isTauriRuntime()) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('open_external_url', { url });
      return;
    } catch {
      // fallback below
    }
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

export function readStoredOverlaySnapshot(gameType?: GameType): PublicOverlaySnapshot | null {
  try {
    const target: GameType = gameType ?? 'mlbb';
    const raw = localStorage.getItem(OVERLAY_KEY_PREFIX + target);
    if (!raw) return null;
    return JSON.parse(raw) as PublicOverlaySnapshot;
  } catch {
    return null;
  }
}
