import type { MlbbProgressInfo, MlbbRankState, MlbbNotification } from '../engines/mlbb/progression';
import type {
  ValorantNotification,
  ValorantProgressInfo,
  ValorantRankState,
} from '../engines/valorant/progression';

export type GameType = 'mlbb' | 'valorant';

export type ConnectionStatus =
  | 'connected'
  | 'syncing'
  | 'stale'
  | 'offline'
  | 'manual'
  | 'error';

export type MatchOutcome = 'win' | 'loss' | 'draw';

export type WidgetId = 'profile' | 'rank' | 'record' | 'latest' | 'streak';

export type OverlayPreset =
  | 'rank-goal'
  | 'compact-bar'
  | 'stacked-corner'
  | 'broadcast-strip'
  | 'minimal-score';

export type RankEmblemId =
  | 'mlbb-warrior'
  | 'mlbb-elite'
  | 'mlbb-master'
  | 'mlbb-grandmaster'
  | 'mlbb-epic'
  | 'mlbb-legend'
  | 'mlbb-mythic'
  | 'mlbb-honor'
  | 'mlbb-glory'
  | 'mlbb-immortal'
  | 'val-iron-1'
  | 'val-iron-2'
  | 'val-iron-3'
  | 'val-bronze-1'
  | 'val-bronze-2'
  | 'val-bronze-3'
  | 'val-silver-1'
  | 'val-silver-2'
  | 'val-silver-3'
  | 'val-gold-1'
  | 'val-gold-2'
  | 'val-gold-3'
  | 'val-platinum-1'
  | 'val-platinum-2'
  | 'val-platinum-3'
  | 'val-diamond-1'
  | 'val-diamond-2'
  | 'val-diamond-3'
  | 'val-ascendant-1'
  | 'val-ascendant-2'
  | 'val-ascendant-3'
  | 'val-immortal-1'
  | 'val-immortal-2'
  | 'val-immortal-3'
  | 'val-radiant'
  | 'val-ascendant'
  | 'val-immortal'
  | 'generic-gold'
  | 'generic-teal'
  | 'generic-crimson';

export type ProgressUnit = 'star' | 'rr' | 'lp' | 'mmr' | 'pts';

export type OverlayAccent =
  | '#f5b544' // championship gold
  | '#d9a441' // studio amber
  | '#36b3a8' // signal teal
  | '#2cb87e' // emerald ascendant
  | '#4c9aff' // broadcast cobalt
  | '#d64b6d' // immortal crimson
  | '#ededed' // monochrome chalk
  | '#e06c75'; // muted crimson

export interface AccountSyncConfig {
  syncMode: 'auto' | 'manual';
  autoSyncEnabled: boolean;
  pollIntervalSec: 0 | 30 | 60 | 120 | 300;
  providerBaseUrl?: string;
  otpStage?: 'idle' | 'code_sent' | 'verified';
  otpExpiresAt?: string | null;
  adapterStatus: 'connected' | 'syncing' | 'awaiting_api' | 'manual' | 'error';
  lastSyncAttemptAt: string | null;
  statusNote: string;
}

export interface GameProfileMeta {
  id: string;
  gameType: GameType;
  gameName: string;
  gameShort: string;
  playerName: string;
  playerTag: string;
  mlbbUserId?: string;
  mlbbServerId?: string;
  syncConfig: AccountSyncConfig;
  baseWins: number;
  baseLosses: number;
  lastUpdatedAt: string;
}

export interface MatchEvent {
  id: string;
  gameType: GameType;
  accountId: string;
  outcome: MatchOutcome;
  deltaApplied: number;
  source: 'manual' | 'ocr' | 'correction';
  note?: string;
  createdAt: string;
  syncState: 'pending' | 'synced' | 'failed';
  retryCount: number;
}

export type OverlayThemeId =
  | 'default'
  | 'hutan'
  | 'lautan'
  | 'gunung-senja'
  | 'hujan'
  | 'sakura'
  | 'kota-malam'
  | 'samurai'
  | 'naga-api'
  | 'es-abadi'
  | 'galaksi'
  | 'minimal-putih'
  | 'cyber'
  | 'ramadan'
  | 'agustus-17';

export interface OverlayConfig {
  profileName: string;
  preset: OverlayPreset;
  themeId: OverlayThemeId;
  widgetOrder: WidgetId[];
  visibleWidgets: Record<WidgetId, boolean>;
  accentColor: OverlayAccent;
  surfaceOpacity: number; // 0.65 - 0.96
  fontStyle: 'sans' | 'mono';
  scale: number; // 0.85 - 1.15
  showStatusDot: boolean;
  showTimestamp: boolean;
  showGoalBar: boolean;
  enableAnimations: boolean;
  testPingNonce: number;
}

export interface OverlayServerInfo {
  mode: 'tauri-rust' | 'vite-dev-bridge' | 'browser-local';
  running: boolean;
  bindHost: string;
  port: number;
  token: string;
  connectedClients: number;
}

export interface AppPreferences {
  simulateOffline: boolean;
  keyboardShortcutsEnabled: boolean;
  autoRetrySync: boolean;
}

export interface AppState {
  connectionStatus: ConnectionStatus;
  activeGame: GameType;
  mlbb: {
    profile: GameProfileMeta;
    rank: MlbbRankState;
    overlay: OverlayConfig;
    lastNotification: MlbbNotification | null;
  };
  valorant: {
    profile: GameProfileMeta;
    rank: ValorantRankState;
    overlay: OverlayConfig;
    lastNotification: ValorantNotification | null;
  };
  matches: MatchEvent[];
  preferences: AppPreferences;
  lastSyncedAt: string | null;
  lastLocalUpdateAt: string;
  server: OverlayServerInfo;
}

export interface PublicOverlaySnapshot {
  version: 2;
  gameType: GameType;
  connectionStatus: ConnectionStatus;
  gameName: string;
  gameShort: string;
  playerName: string;
  playerTag: string;
  wins: number;
  losses: number;
  winRate: number;
  streakCount: number;
  streakType: 'win' | 'loss' | null;
  latestOutcome: MatchOutcome | null;
  latestMatchId: string | null;
  latestDelta: number | null;
  latestMatchAt: string | null;
  lastUpdatedAt: string;
  overlay: OverlayConfig;
  mlbbProgress?: MlbbProgressInfo;
  valorantProgress?: ValorantProgressInfo;
  notification?: {
    kind: string;
    title: string;
    subtitle: string;
    at: string;
  } | null;
}

export interface ComputedGameStats {
  wins: number;
  losses: number;
  total: number;
  winRate: number;
  streakCount: number;
  streakType: 'win' | 'loss' | null;
  bestWinStreak: number;
  latestMatch: MatchEvent | null;
  recentOutcomes: Array<'win' | 'loss'>;
}

export type NavRoute = 'accounts' | 'mlbb' | 'valorant' | 'mlbb-setup' | 'valorant-setup' | 'obs' | 'queue';
