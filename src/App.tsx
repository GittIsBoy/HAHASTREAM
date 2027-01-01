import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AccountSyncConfig,
  AppState,
  GameType,
  NavRoute,
  OverlayConfig,
} from './types/hahastream';
import { buildGameOverlaySnapshot, generateEventId } from './lib/stats';
import {
  fetchLocalServerStatus,
  loadPersistedState,
  openExternalUrl,
  persistState,
  publishOverlaySnapshots,
  rotateOverlayToken,
  setLocalServerRunning,
} from './lib/bridge';
import {
  fetchMlbbSync,
  requestMlbbOtp,
  syncValorantAccount,
  verifyMlbbOtp,
} from './lib/syncClient';
import { applyMlbbMatch, type MlbbRankState } from './engines/mlbb/progression';
import { applyValorantMatch, type ValorantRankState } from './engines/valorant/progression';
import type { ValorantRegion } from './engines/valorant/config';
import { Sidebar } from './components/Sidebar';
import { AccountsView } from './components/AccountsView';
import { LicenseGate } from './components/LicenseGate';
import {
  activateLicense,
  clearLicense,
  getLicenseStatus,
  type LicenseStatus,
} from './lib/licenseClient';
import { MlbbWorkspace } from './components/MlbbWorkspace';
import { MlbbSetupView } from './components/MlbbSetupView';
import { ValorantWorkspace } from './components/ValorantWorkspace';
import { ValorantSetupView } from './components/ValorantSetupView';
import { ObsSetupView } from './components/ObsSetupView';
import { SyncQueueView } from './components/SyncQueueView';
import { OverlayPage } from './components/OverlayPage';
import { UpdateNotice } from './components/UpdateNotice';

function isOverlayRoute(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.pathname === '/overlay' || window.location.hash === '#/overlay';
}

export function App() {
  if (isOverlayRoute()) {
    return <OverlayPage />;
  }
  return <DashboardShell />;
}

function DashboardShell() {
  const [state, setState] = useState<AppState>(() => loadPersistedState());
  const [activeRoute, setActiveRoute] = useState<NavRoute>('accounts');
  const [licenseStatus, setLicenseStatus] = useState<LicenseStatus>({
    active: false,
    reason: 'loading',
    deviceId: '',
    plan: null,
    expiresAt: null,
    expiresAtUnix: null,
    message: null,
  });
  const [testPingGame, setTestPingGame] = useState<GameType | null>(null);
  // Session-only secret: never persisted in localStorage or broadcast to /overlay
  const [mlbbSessionToken, setMlbbSessionToken] = useState('');
  const pingTimeoutRef = useRef<number | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const mlbbTokRef = useRef(mlbbSessionToken);
  mlbbTokRef.current = mlbbSessionToken;

  const mlbbSnapshot = useMemo(() => buildGameOverlaySnapshot(state, 'mlbb'), [state]);
  const valSnapshot = useMemo(() => buildGameOverlaySnapshot(state, 'valorant'), [state]);

  // Persist & broadcast both game snapshots
  useEffect(() => {
    persistState(state);
    void publishOverlaySnapshots(state, 'state_update');
  }, [
    state.mlbb,
    state.valorant,
    state.matches,
    state.connectionStatus,
    state.lastLocalUpdateAt,
    state.server.token,
    state.server.running,
  ]);

  // Load offline Ed25519 license status on startup
  useEffect(() => {
    let active = true;
    void getLicenseStatus()
      .then((status) => {
        if (active) setLicenseStatus(status);
      })
      .catch(() => {
        if (active) {
          setLicenseStatus({
            active: false,
            reason: 'invalid',
            deviceId: '',
            plan: null,
            expiresAt: null,
            expiresAtUnix: null,
            message: 'Gagal memeriksa status lisensi.',
          });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const handleActivateLicense = useCallback(async (key: string) => {
    const status = await activateLicense(key);
    setLicenseStatus(status);
    return status;
  }, []);

  const handleReplaceLicense = useCallback(() => {
    void clearLicense().then(setLicenseStatus);
  }, []);

  // In Tauri desktop runtime, open all target="_blank" http(s) links in the system browser
  useEffect(() => {
    if (typeof window === 'undefined' || !('__TAURI_INTERNALS__' in window)) return;
    const handleClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest('a[target="_blank"]') as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute('href') || '';
      if (!href.startsWith('https://') && !href.startsWith('http://')) return;
      event.preventDefault();
      void openExternalUrl(href).catch((error: unknown) => {
        console.error('Gagal membuka tautan eksternal.', error);
      });
    };
    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, []);

  // Poll local loopback server telemetry
  useEffect(() => {
    let active = true;
    const poll = async () => {
      const info = await fetchLocalServerStatus();
      if (!active || !info) return;
      setState((prev) => ({
        ...prev,
        server: {
          ...prev.server,
          mode: info.mode ?? prev.server.mode,
          running: info.running ?? prev.server.running,
          port: info.port ?? prev.server.port,
          bindHost: info.bindHost ?? prev.server.bindHost,
          token: info.token ?? prev.server.token,
          connectedClients: info.connectedClients ?? prev.server.connectedClients,
        },
      }));
    };
    void poll();
    const t = window.setInterval(poll, 3000);
    return () => {
      active = false;
      window.clearInterval(t);
    };
  }, []);

  const handleRecordMlbbMatch = useCallback(
    (opts: { outcome: 'win' | 'loss'; starProtectionUsed?: boolean; starRaisingBonus?: number }) => {
      const now = new Date().toISOString();
      const eventId = generateEventId('mlbb');
      setState((prev) => {
        const res = applyMlbbMatch(prev.mlbb.rank, {
          eventId,
          outcome: opts.outcome,
          starProtectionUsed: opts.starProtectionUsed,
          starRaisingBonus: opts.starRaisingBonus,
        });
        if (res.duplicateIgnored) return prev;
        const note = opts.starProtectionUsed
          ? 'Star protected'
          : opts.starRaisingBonus
            ? 'Star-raising bonus'
            : 'Ranked';
        return {
          ...prev,
          activeGame: 'mlbb',
          mlbb: {
            ...prev.mlbb,
            profile: { ...prev.mlbb.profile, lastUpdatedAt: now },
            rank: res.state,
            lastNotification: res.notification,
          },
          matches: [
            {
              id: eventId,
              gameType: 'mlbb',
              accountId: prev.mlbb.profile.id,
              outcome: opts.outcome,
              deltaApplied: res.starDeltaApplied,
              source: 'manual',
              note,
              createdAt: now,
              syncState: 'pending',
              retryCount: 0,
            },
            ...prev.matches,
          ],
          lastLocalUpdateAt: now,
        };
      });
    },
    []
  );

  const handleRecordValorantMatch = useCallback(
    (opts: { outcome: 'win' | 'loss' | 'draw'; rrDelta: number; doublePromotion?: boolean }) => {
      const now = new Date().toISOString();
      const eventId = generateEventId('val');
      setState((prev) => {
        const res = applyValorantMatch(prev.valorant.rank, {
          eventId,
          outcome: opts.outcome,
          rrDelta: opts.rrDelta,
          doublePromotion: opts.doublePromotion,
        });
        if (res.duplicateIgnored) return prev;
        return {
          ...prev,
          activeGame: 'valorant',
          valorant: {
            ...prev.valorant,
            profile: { ...prev.valorant.profile, lastUpdatedAt: now },
            rank: res.state,
            lastNotification: res.notification,
          },
          matches: [
            {
              id: eventId,
              gameType: 'valorant',
              accountId: prev.valorant.profile.id,
              outcome: opts.outcome,
              deltaApplied: res.rrDeltaApplied,
              source: 'manual',
              note: opts.doublePromotion ? 'Double promotion' : 'Competitive',
              createdAt: now,
              syncState: 'pending',
              retryCount: 0,
            },
            ...prev.matches,
          ],
          lastLocalUpdateAt: now,
        };
      });
    },
    []
  );

  const handleUndoGameMatch = useCallback((game: GameType) => {
    setState((prev) => {
      const idx = prev.matches.findIndex((m) => m.gameType === game);
      if (idx === -1) return prev;
      const removed = prev.matches[idx];
      const nextMatches = [...prev.matches];
      nextMatches.splice(idx, 1);

      if (game === 'mlbb') {
        const reverted = applyMlbbMatch(prev.mlbb.rank, {
          eventId: generateEventId('undo'),
          outcome: removed.deltaApplied >= 0 ? 'loss' : 'win',
          starDeltaOverride: -removed.deltaApplied,
        });
        return {
          ...prev,
          mlbb: { ...prev.mlbb, rank: { ...reverted.state, processedEventIds: prev.mlbb.rank.processedEventIds.filter((id) => id !== removed.id) }, lastNotification: null },
          matches: nextMatches,
          lastLocalUpdateAt: new Date().toISOString(),
        };
      }

      const reverted = applyValorantMatch(prev.valorant.rank, {
        eventId: generateEventId('undo'),
        outcome: removed.deltaApplied >= 0 ? 'loss' : 'win',
        rrDelta: -removed.deltaApplied,
      });
      return {
        ...prev,
        valorant: { ...prev.valorant, rank: { ...reverted.state, processedEventIds: prev.valorant.rank.processedEventIds.filter((id) => id !== removed.id) }, lastNotification: null },
        matches: nextMatches,
        lastLocalUpdateAt: new Date().toISOString(),
      };
    });
  }, []);

  const handleSendTestPing = useCallback((game: GameType) => {
    setTestPingGame(game);
    if (pingTimeoutRef.current) window.clearTimeout(pingTimeoutRef.current);
    pingTimeoutRef.current = window.setTimeout(() => setTestPingGame(null), 1200);
    const now = new Date().toISOString();
    setState((prev) => {
      const next: AppState =
        game === 'mlbb'
          ? {
              ...prev,
              mlbb: {
                ...prev.mlbb,
                overlay: { ...prev.mlbb.overlay, testPingNonce: prev.mlbb.overlay.testPingNonce + 1 },
                lastNotification: { kind: 'promotion', title: 'Test MLBB Notification', subtitle: 'Overlay connected', at: now },
              },
              lastLocalUpdateAt: now,
            }
          : {
              ...prev,
              valorant: {
                ...prev.valorant,
                overlay: { ...prev.valorant.overlay, testPingNonce: prev.valorant.overlay.testPingNonce + 1 },
                lastNotification: { kind: 'tier_promotion', title: 'Test Valorant Notification', subtitle: 'Overlay connected', at: now },
              },
              lastLocalUpdateAt: now,
            };
      void publishOverlaySnapshots(next, 'test_ping', game);
      return next;
    });
  }, []);

  const handleToggleOffline = useCallback(() => {
    setState((prev) => {
      const nextOffline = !prev.preferences.simulateOffline;
      return {
        ...prev,
        preferences: { ...prev.preferences, simulateOffline: nextOffline },
        connectionStatus: nextOffline ? 'offline' : prev.server.running ? 'manual' : 'error',
      };
    });
  }, []);

  const handleFlushQueue = useCallback(() => {
    if (stateRef.current.preferences.simulateOffline) return;
    setState((prev) => ({ ...prev, connectionStatus: 'syncing' }));
    window.setTimeout(() => {
      setState((prev) => ({
        ...prev,
        matches: prev.matches.map((m) => (m.syncState === 'pending' ? { ...m, syncState: 'synced' } : m)),
        connectionStatus: prev.server.running ? 'manual' : 'error',
        lastSyncedAt: new Date().toISOString(),
      }));
    }, 480);
  }, []);

  const handleToggleServer = useCallback(async () => {
    const nextRunning = !stateRef.current.server.running;
    const res = await setLocalServerRunning(nextRunning);
    setState((prev) => ({
      ...prev,
      connectionStatus: nextRunning ? (prev.preferences.simulateOffline ? 'offline' : 'manual') : 'error',
      server: {
        ...prev.server,
        running: res?.running ?? nextRunning,
        connectedClients: res?.connectedClients ?? 0,
      },
    }));
  }, []);

  const handleRequestMlbbOtp = useCallback(async () => {
    const { mlbb } = stateRef.current;
    const providerBaseUrl = mlbb.profile.syncConfig.providerBaseUrl?.trim() || '';
    const userId = mlbb.profile.mlbbUserId?.trim() || '';
    const serverId = mlbb.profile.mlbbServerId?.trim() || '';

    setState((prev) => ({
      ...prev,
      mlbb: {
        ...prev.mlbb,
        profile: {
          ...prev.mlbb.profile,
          syncConfig: {
            ...prev.mlbb.profile.syncConfig,
            adapterStatus: 'syncing',
            statusNote: 'Meminta kode verifikasi ke provider…',
          },
        },
      },
    }));

    const res = await requestMlbbOtp({ providerBaseUrl, userId, serverId });
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      mlbb: {
        ...prev.mlbb,
        profile: {
          ...prev.mlbb.profile,
          syncConfig: {
            ...prev.mlbb.profile.syncConfig,
            adapterStatus: res.ok ? 'awaiting_api' : 'error',
            otpStage: res.ok ? 'code_sent' : prev.mlbb.profile.syncConfig.otpStage,
            otpExpiresAt: res.ok
              ? new Date(Date.now() + (res.expiresInSec ?? 300) * 1000).toISOString()
              : null,
            lastSyncAttemptAt: now,
            statusNote: res.ok
              ? 'Kode terkirim — cek Mail in-game lalu klik Hubungkan'
              : res.error || 'Gagal meminta kode verifikasi',
          },
        },
      },
    }));
  }, []);

  const handleVerifyMlbbOtp = useCallback(async (code: string) => {
    const { mlbb } = stateRef.current;
    const providerBaseUrl = mlbb.profile.syncConfig.providerBaseUrl?.trim() || '';
    const userId = mlbb.profile.mlbbUserId?.trim() || '';
    const serverId = mlbb.profile.mlbbServerId?.trim() || '';

    setState((prev) => ({
      ...prev,
      mlbb: {
        ...prev.mlbb,
        profile: {
          ...prev.mlbb.profile,
          syncConfig: {
            ...prev.mlbb.profile.syncConfig,
            adapterStatus: 'syncing',
            statusNote: 'Memverifikasi kode…',
          },
        },
      },
    }));

    const res = await verifyMlbbOtp({ providerBaseUrl, userId, serverId, code });
    const now = new Date().toISOString();
    if (res.ok && res.sessionToken) {
      setMlbbSessionToken(res.sessionToken);
    }
    setState((prev) => ({
      ...prev,
      mlbb: {
        ...prev.mlbb,
        profile: {
          ...prev.mlbb.profile,
          syncConfig: {
            ...prev.mlbb.profile.syncConfig,
            adapterStatus: res.ok ? 'connected' : 'error',
            otpStage: res.ok ? 'verified' : prev.mlbb.profile.syncConfig.otpStage,
            autoSyncEnabled: res.ok ? true : prev.mlbb.profile.syncConfig.autoSyncEnabled,
            syncMode: res.ok ? 'auto' : prev.mlbb.profile.syncConfig.syncMode,
            lastSyncAttemptAt: now,
            statusNote: res.ok ? 'Akun MLBB terhubung ke provider' : res.error || 'Kode tidak valid',
          },
        },
      },
    }));
  }, []);

  const handleTriggerSync = useCallback(async (game: GameType) => {
    const nowStart = new Date().toISOString();
    if (game === 'valorant') {
      const { valorant } = stateRef.current;
      const name = valorant.profile.playerName.trim();
      const tag = valorant.profile.playerTag.trim();
      const customBaseUrl = valorant.profile.syncConfig.providerBaseUrl?.trim() || '';
      if (!name || !tag) {
        setState((prev) => ({
          ...prev,
          valorant: {
            ...prev.valorant,
            profile: {
              ...prev.valorant.profile,
              syncConfig: {
                ...prev.valorant.profile.syncConfig,
                adapterStatus: 'error',
                lastSyncAttemptAt: nowStart,
                statusNote: 'Isi Riot Name & Tag terlebih dahulu',
              },
            },
          },
        }));
        return;
      }

      setState((prev) => ({
        ...prev,
        valorant: {
          ...prev.valorant,
          profile: {
            ...prev.valorant.profile,
            syncConfig: {
              ...prev.valorant.profile.syncConfig,
              adapterStatus: 'syncing',
              statusNote: 'Mengambil MMR Valorant…',
            },
          },
        },
      }));

      const res = await syncValorantAccount({
        name,
        tag,
        region: valorant.rank.region,
        apiKey: '',
        customBaseUrl: customBaseUrl || undefined,
      });
      const nowDone = new Date().toISOString();

      if (!res.ok) {
        setState((prev) => ({
          ...prev,
          valorant: {
            ...prev.valorant,
            profile: {
              ...prev.valorant.profile,
              syncConfig: {
                ...prev.valorant.profile.syncConfig,
                adapterStatus: res.code === 'NO_API_KEY' ? 'awaiting_api' : 'error',
                lastSyncAttemptAt: nowDone,
                statusNote: res.error || 'Gagal sync Valorant',
              },
            },
          },
        }));
        return;
      }

      setState((prev) => ({
        ...prev,
        connectionStatus: 'connected',
        valorant: {
          ...prev.valorant,
          profile: {
            ...prev.valorant.profile,
            playerName: res.playerName || prev.valorant.profile.playerName,
            playerTag: res.playerTag || prev.valorant.profile.playerTag,
            baseWins: typeof res.wins === 'number' ? res.wins : prev.valorant.profile.baseWins,
            baseLosses: typeof res.losses === 'number' ? res.losses : prev.valorant.profile.baseLosses,
            lastUpdatedAt: nowDone,
            syncConfig: {
              ...prev.valorant.profile.syncConfig,
              adapterStatus: 'connected',
              lastSyncAttemptAt: nowDone,
              statusNote: `Sinkron ${res.rawTier ?? 'OK'} · ${res.rr ?? 0} RR (${res.source ?? 'api'})`,
            },
          },
          rank: {
            ...prev.valorant.rank,
            rank: res.rank ?? prev.valorant.rank.rank,
            tier: res.tier !== undefined ? res.tier : prev.valorant.rank.tier,
            rr: typeof res.rr === 'number' ? res.rr : prev.valorant.rank.rr,
          },
        },
        lastSyncedAt: nowDone,
        lastLocalUpdateAt: nowDone,
      }));
      return;
    }

    // MLBB sync via configured provider
    const { mlbb } = stateRef.current;
    const providerBaseUrl = mlbb.profile.syncConfig.providerBaseUrl?.trim() || '';
    const userId = mlbb.profile.mlbbUserId?.trim() || '';
    const serverId = mlbb.profile.mlbbServerId?.trim() || '';
    if (!userId || !serverId) {
      setState((prev) => ({
        ...prev,
        mlbb: {
          ...prev.mlbb,
          profile: {
            ...prev.mlbb.profile,
            syncConfig: {
              ...prev.mlbb.profile.syncConfig,
              adapterStatus: 'error',
              lastSyncAttemptAt: nowStart,
              statusNote: 'Isi User ID & Zone/Server ID terlebih dahulu',
            },
          },
        },
      }));
      return;
    }

    setState((prev) => ({
      ...prev,
      mlbb: {
        ...prev.mlbb,
        profile: {
          ...prev.mlbb.profile,
          syncConfig: {
            ...prev.mlbb.profile.syncConfig,
            adapterStatus: 'syncing',
            statusNote: 'Mengambil data rank MLBB…',
          },
        },
      },
    }));

    const res = await fetchMlbbSync({
      providerBaseUrl,
      userId,
      serverId,
      sessionToken: mlbbTokRef.current || undefined,
    });
    const nowDone = new Date().toISOString();

    if (!res.ok) {
      setState((prev) => ({
        ...prev,
        mlbb: {
          ...prev.mlbb,
          profile: {
            ...prev.mlbb.profile,
            syncConfig: {
              ...prev.mlbb.profile.syncConfig,
              adapterStatus: res.code === 'NO_PROVIDER' ? 'awaiting_api' : 'error',
              lastSyncAttemptAt: nowDone,
              statusNote: res.error || 'Gagal sync MLBB',
            },
          },
        },
      }));
      return;
    }

    setState((prev) => ({
      ...prev,
      connectionStatus: 'connected',
      mlbb: {
        ...prev.mlbb,
        profile: {
          ...prev.mlbb.profile,
          playerName: res.playerName || prev.mlbb.profile.playerName,
          baseWins: typeof res.wins === 'number' ? res.wins : prev.mlbb.profile.baseWins,
          baseLosses: typeof res.losses === 'number' ? res.losses : prev.mlbb.profile.baseLosses,
          lastUpdatedAt: nowDone,
          syncConfig: {
            ...prev.mlbb.profile.syncConfig,
            adapterStatus: 'connected',
            lastSyncAttemptAt: nowDone,
            statusNote: `Sinkron ${res.tier ?? ''} · ${res.stars ?? 0}★`,
          },
        },
        rank: {
          ...prev.mlbb.rank,
          tier: res.tier ?? prev.mlbb.rank.tier,
          division: res.division !== undefined ? res.division : prev.mlbb.rank.division,
          stars: typeof res.stars === 'number' ? res.stars : prev.mlbb.rank.stars,
        },
      },
      lastSyncedAt: nowDone,
      lastLocalUpdateAt: nowDone,
    }));
  }, []);

  const handleUnlinkAccount = useCallback((game: GameType) => {
    if (game === 'mlbb') {
      setMlbbSessionToken('');
      setState((prev) => ({
        ...prev,
        mlbb: {
          ...prev.mlbb,
          profile: {
            ...prev.mlbb.profile,
            playerName: '',
            playerTag: '',
            mlbbUserId: '',
            mlbbServerId: '',
            baseWins: 0,
            baseLosses: 0,
            syncConfig: {
              ...prev.mlbb.profile.syncConfig,
              autoSyncEnabled: false,
              syncMode: 'manual',
              otpStage: 'idle',
              otpExpiresAt: null,
              adapterStatus: 'manual',
              lastSyncAttemptAt: null,
              statusNote: 'Akun dilepas — isi User ID & Server ID untuk menghubungkan lagi',
            },
          },
        },
      }));
      return;
    }
    setState((prev) => ({
      ...prev,
      valorant: {
        ...prev.valorant,
        profile: {
          ...prev.valorant.profile,
          playerName: '',
          playerTag: '',
          baseWins: 0,
          baseLosses: 0,
          syncConfig: {
            ...prev.valorant.profile.syncConfig,
            autoSyncEnabled: false,
            syncMode: 'manual',
            adapterStatus: 'manual',
            lastSyncAttemptAt: null,
            statusNote: 'Akun dilepas — isi Riot Name & Tag untuk menghubungkan lagi',
          },
        },
      },
    }));
  }, []);

  const handleTriggerSyncAll = useCallback(() => {
    void handleTriggerSync('mlbb');
    void handleTriggerSync('valorant');
  }, [handleTriggerSync]);

  // Real auto-poll intervals for Valorant & MLBB when auto-sync is enabled
  useEffect(() => {
    if (!licenseStatus.active) return;
    const intervalSec = state.valorant.profile.syncConfig.pollIntervalSec;
    if (!state.valorant.profile.syncConfig.autoSyncEnabled || !intervalSec) return;
    if (!state.valorant.profile.playerName || !state.valorant.profile.playerTag) return;
    const t = window.setInterval(() => {
      void handleTriggerSync('valorant');
    }, intervalSec * 1000);
    return () => window.clearInterval(t);
  }, [
    licenseStatus.active,
    state.valorant.profile.syncConfig.autoSyncEnabled,
    state.valorant.profile.syncConfig.pollIntervalSec,
    state.valorant.profile.playerName,
    state.valorant.profile.playerTag,
    handleTriggerSync,
  ]);

  useEffect(() => {
    if (!licenseStatus.active) return;
    const intervalSec = state.mlbb.profile.syncConfig.pollIntervalSec;
    if (!state.mlbb.profile.syncConfig.autoSyncEnabled || !intervalSec) return;
    if (!mlbbSessionToken) return;
    const t = window.setInterval(() => {
      void handleTriggerSync('mlbb');
    }, intervalSec * 1000);
    return () => window.clearInterval(t);
  }, [
    licenseStatus.active,
    state.mlbb.profile.syncConfig.autoSyncEnabled,
    state.mlbb.profile.syncConfig.pollIntervalSec,
    mlbbSessionToken,
    handleTriggerSync,
  ]);

  const handleRotateToken = useCallback(async () => {
    const nextToken = await rotateOverlayToken();
    setState((prev) => ({
      ...prev,
      server: { ...prev.server, token: nextToken, connectedClients: 0 },
    }));
  }, []);

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-canvas text-ink">
      <Sidebar
        activeRoute={activeRoute}
        onNavigate={setActiveRoute}
        state={state}
        licenseActive={licenseStatus.active}
      />

      <main className="flex-1 min-w-0 px-4 pt-4 pb-28 sm:px-6 sm:pt-6 md:py-7 lg:px-8 lg:py-8">
        <div className="max-w-[1440px] mx-auto">
          <UpdateNotice />
          {activeRoute === 'accounts' ? (
            licenseStatus.active ? (
              <AccountsView
                state={state}
                licenseStatus={licenseStatus}
                onReplaceLicense={handleReplaceLicense}
                onUpdateMlbbProfile={(patch: {
                playerName?: string;
                playerTag?: string;
                mlbbUserId?: string;
                mlbbServerId?: string;
                syncConfig?: Partial<AccountSyncConfig>;
              }) =>
                setState((prev) => ({
                  ...prev,
                  mlbb: {
                    ...prev.mlbb,
                    profile: {
                      ...prev.mlbb.profile,
                      ...(patch.playerName !== undefined ? { playerName: patch.playerName } : {}),
                      ...(patch.playerTag !== undefined ? { playerTag: patch.playerTag } : {}),
                      ...(patch.mlbbUserId !== undefined ? { mlbbUserId: patch.mlbbUserId } : {}),
                      ...(patch.mlbbServerId !== undefined ? { mlbbServerId: patch.mlbbServerId } : {}),
                      syncConfig: patch.syncConfig
                        ? { ...prev.mlbb.profile.syncConfig, ...patch.syncConfig }
                        : prev.mlbb.profile.syncConfig,
                      lastUpdatedAt: new Date().toISOString(),
                    },
                  },
                  lastLocalUpdateAt: new Date().toISOString(),
                }))
              }
              onUpdateValorantProfile={(patch: {
                playerName?: string;
                playerTag?: string;
                region?: ValorantRegion;
                syncConfig?: Partial<AccountSyncConfig>;
              }) =>
                setState((prev) => ({
                  ...prev,
                  valorant: {
                    ...prev.valorant,
                    profile: {
                      ...prev.valorant.profile,
                      ...(patch.playerName !== undefined ? { playerName: patch.playerName } : {}),
                      ...(patch.playerTag !== undefined ? { playerTag: patch.playerTag } : {}),
                      syncConfig: patch.syncConfig
                        ? { ...prev.valorant.profile.syncConfig, ...patch.syncConfig }
                        : prev.valorant.profile.syncConfig,
                      lastUpdatedAt: new Date().toISOString(),
                    },
                    rank: patch.region
                      ? { ...prev.valorant.rank, region: patch.region }
                      : prev.valorant.rank,
                  },
                  lastLocalUpdateAt: new Date().toISOString(),
                }))
              }
              onRequestMlbbOtp={handleRequestMlbbOtp}
              onVerifyMlbbOtp={handleVerifyMlbbOtp}
              onTriggerSync={(g) => void handleTriggerSync(g)}
              onTriggerSyncAll={handleTriggerSyncAll}
              onUnlinkAccount={handleUnlinkAccount}
              onNavigate={setActiveRoute}
            />
            ) : (
              <LicenseGate
                status={licenseStatus}
                onActivate={handleActivateLicense}
              />
            )
          ) : null}

          {activeRoute === 'mlbb' ? (
            <MlbbWorkspace
              state={state}
              snapshot={mlbbSnapshot}
              isTestPing={testPingGame === 'mlbb'}
              onRecordMatch={handleRecordMlbbMatch}
              onUndoLast={() => handleUndoGameMatch('mlbb')}
              onUpdateRank={(patch: Partial<MlbbRankState>) =>
                setState((prev) => ({
                  ...prev,
                  mlbb: { ...prev.mlbb, rank: { ...prev.mlbb.rank, ...patch } },
                  lastLocalUpdateAt: new Date().toISOString(),
                }))
              }
              onUpdateProfile={(patch) =>
                setState((prev) => ({
                  ...prev,
                  mlbb: { ...prev.mlbb, profile: { ...prev.mlbb.profile, ...patch, lastUpdatedAt: new Date().toISOString() } },
                  lastLocalUpdateAt: new Date().toISOString(),
                }))
              }
              onUpdateOverlay={(overlay: OverlayConfig) =>
                setState((prev) => ({
                  ...prev,
                  mlbb: { ...prev.mlbb, overlay },
                  lastLocalUpdateAt: new Date().toISOString(),
                }))
              }
              onSendTestPing={() => handleSendTestPing('mlbb')}
            />
          ) : null}

          {activeRoute === 'valorant' ? (
            <ValorantWorkspace
              state={state}
              snapshot={valSnapshot}
              isTestPing={testPingGame === 'valorant'}
              onRecordMatch={handleRecordValorantMatch}
              onUndoLast={() => handleUndoGameMatch('valorant')}
              onUpdateRank={(patch: Partial<ValorantRankState>) =>
                setState((prev) => ({
                  ...prev,
                  valorant: { ...prev.valorant, rank: { ...prev.valorant.rank, ...patch } },
                  lastLocalUpdateAt: new Date().toISOString(),
                }))
              }
              onReplaceRank={(next: ValorantRankState) =>
                setState((prev) => ({
                  ...prev,
                  valorant: { ...prev.valorant, rank: next },
                  lastLocalUpdateAt: new Date().toISOString(),
                }))
              }
              onUpdateProfile={(patch) =>
                setState((prev) => ({
                  ...prev,
                  valorant: { ...prev.valorant, profile: { ...prev.valorant.profile, ...patch, lastUpdatedAt: new Date().toISOString() } },
                  lastLocalUpdateAt: new Date().toISOString(),
                }))
              }
              onUpdateOverlay={(overlay: OverlayConfig) =>
                setState((prev) => ({
                  ...prev,
                  valorant: { ...prev.valorant, overlay },
                  lastLocalUpdateAt: new Date().toISOString(),
                }))
              }
              onSendTestPing={() => handleSendTestPing('valorant')}
            />
          ) : null}

          {activeRoute === 'mlbb-setup' ? (
            <MlbbSetupView onNavigate={setActiveRoute} />
          ) : null}

          {activeRoute === 'valorant-setup' ? (
            <ValorantSetupView onNavigate={setActiveRoute} />
          ) : null}

          {activeRoute === 'obs' ? (
            <ObsSetupView
              state={state}
              onToggleServer={handleToggleServer}
              onRotateToken={handleRotateToken}
            />
          ) : null}

          {activeRoute === 'queue' ? (
            <SyncQueueView
              state={state}
              onToggleOffline={handleToggleOffline}
              onFlushQueue={handleFlushQueue}
              onDeleteMatch={(id) =>
                setState((prev) => ({
                  ...prev,
                  matches: prev.matches.filter((m) => m.id !== id),
                  lastLocalUpdateAt: new Date().toISOString(),
                }))
              }
            />
          ) : null}
        </div>
      </main>
    </div>
  );
}

export default App;
