import type {
  AppState,
  ComputedGameStats,
  ConnectionStatus,
  GameType,
  MatchEvent,
  PublicOverlaySnapshot,
  WidgetId,
} from '../types/hahastream';
import { calculateMlbbProgress } from '../engines/mlbb/progression';
import { calculateValorantProgress } from '../engines/valorant/progression';

export const STATUS_META: Record<
  ConnectionStatus,
  { label: string; description: string; dotColor: string; textColor: string }
> = {
  connected: {
    label: 'Connected',
    description: 'Local overlay bridge active and ready',
    dotColor: '#34d399',
    textColor: '#34d399',
  },
  syncing: {
    label: 'Syncing',
    description: 'Sending queued match events',
    dotColor: '#4c9aff',
    textColor: '#4c9aff',
  },
  stale: {
    label: 'Stale data',
    description: 'Last update is older than the freshness threshold',
    dotColor: '#f5b544',
    textColor: '#f5b544',
  },
  offline: {
    label: 'Offline',
    description: 'Events remain queued locally until reconnected',
    dotColor: '#6f7584',
    textColor: '#9ea3b0',
  },
  manual: {
    label: 'Manual mode',
    description: 'Tracking results directly without external game API',
    dotColor: '#f5b544',
    textColor: '#f2f3f5',
  },
  error: {
    label: 'Needs attention',
    description: 'Local overlay server or sync requires review',
    dotColor: '#f4656e',
    textColor: '#f4656e',
  },
};

export const WIDGET_LABELS: Record<WidgetId, { title: string; detail: string }> = {
  profile: { title: 'Player profile', detail: 'In-game name and tag' },
  rank: { title: 'Rank & progress', detail: 'Emblem, tier, star/RR counter, and next rank' },
  record: { title: 'Win / Lose', detail: 'Total wins and losses' },
  latest: { title: 'Latest match', detail: 'Most recent match outcome' },
  streak: { title: 'Win streak', detail: 'Active win or loss streak' },
};

export function computeGameStats(
  matches: MatchEvent[],
  gameType: GameType,
  baseWins = 0,
  baseLosses = 0
): ComputedGameStats {
  const gameMatches = matches
    .filter((m) => m.gameType === gameType)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  let sessionWins = 0;
  let sessionLosses = 0;
  for (const m of gameMatches) {
    if (m.outcome === 'win') sessionWins += 1;
    else if (m.outcome === 'loss') sessionLosses += 1;
  }

  const wins = Math.max(0, baseWins) + sessionWins;
  const losses = Math.max(0, baseLosses) + sessionLosses;
  const total = wins + losses;
  const winRate = total > 0 ? Math.round((wins / total) * 1000) / 10 : 0;

  let streakCount = 0;
  let streakType: 'win' | 'loss' | null = null;
  for (const m of gameMatches) {
    if (m.outcome === 'draw') continue;
    if (!streakType) {
      streakType = m.outcome;
      streakCount = 1;
    } else if (m.outcome === streakType) {
      streakCount += 1;
    } else {
      break;
    }
  }

  let bestWinStreak = 0;
  let running = 0;
  const chrono = [...gameMatches].reverse();
  for (const m of chrono) {
    if (m.outcome === 'win') {
      running += 1;
      if (running > bestWinStreak) bestWinStreak = running;
    } else if (m.outcome === 'loss') {
      running = 0;
    }
  }

  const recentOutcomes = gameMatches
    .filter((m): m is MatchEvent & { outcome: 'win' | 'loss' } => m.outcome !== 'draw')
    .slice(0, 12)
    .map((m) => m.outcome)
    .reverse();

  return {
    wins,
    losses,
    total,
    winRate,
    streakCount,
    streakType,
    bestWinStreak,
    latestMatch: gameMatches[0] ?? null,
    recentOutcomes,
  };
}

export function buildGameOverlaySnapshot(
  state: AppState,
  gameType: GameType
): PublicOverlaySnapshot {
  if (gameType === 'mlbb') {
    const mlbb = state.mlbb;
    const stats = computeGameStats(
      state.matches,
      'mlbb',
      mlbb.profile.baseWins,
      mlbb.profile.baseLosses
    );
    const progress = calculateMlbbProgress(mlbb.rank);
    return {
      version: 2,
      gameType: 'mlbb',
      connectionStatus: state.connectionStatus,
      gameName: mlbb.profile.gameName,
      gameShort: mlbb.profile.gameShort,
      playerName: mlbb.profile.playerName,
      playerTag: mlbb.profile.playerTag,
      wins: stats.wins,
      losses: stats.losses,
      winRate: stats.winRate,
      streakCount: stats.streakCount,
      streakType: stats.streakType,
      latestOutcome: stats.latestMatch?.outcome ?? null,
      latestMatchId: stats.latestMatch?.id ?? null,
      latestDelta: stats.latestMatch?.deltaApplied ?? null,
      latestMatchAt: stats.latestMatch?.createdAt ?? null,
      lastUpdatedAt: mlbb.profile.lastUpdatedAt,
      overlay: mlbb.overlay,
      mlbbProgress: progress,
      notification: mlbb.lastNotification,
    };
  }

  const val = state.valorant;
  const stats = computeGameStats(
    state.matches,
    'valorant',
    val.profile.baseWins,
    val.profile.baseLosses
  );
  const progress = calculateValorantProgress(val.rank);
  return {
    version: 2,
    gameType: 'valorant',
    connectionStatus: state.connectionStatus,
    gameName: val.profile.gameName,
    gameShort: val.profile.gameShort,
    playerName: val.profile.playerName,
    playerTag: val.profile.playerTag,
    wins: stats.wins,
    losses: stats.losses,
    winRate: stats.winRate,
    streakCount: stats.streakCount,
    streakType: stats.streakType,
    latestOutcome: stats.latestMatch?.outcome ?? null,
    latestMatchId: stats.latestMatch?.id ?? null,
    latestDelta: stats.latestMatch?.deltaApplied ?? null,
    latestMatchAt: stats.latestMatch?.createdAt ?? null,
    lastUpdatedAt: val.profile.lastUpdatedAt,
    overlay: val.overlay,
    valorantProgress: progress,
    notification: val.lastNotification,
  };
}

export function formatRelativeTime(iso: string | null): string {
  if (!iso) return 'Never';
  const diffMs = Date.now() - new Date(iso).getTime();
  const sec = Math.max(0, Math.floor(diffMs / 1000));
  if (sec < 10) return 'Just now';
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  return `${Math.floor(hr / 24)}d ago`;
}

export function formatClockTime(iso: string | null): string {
  if (!iso) return '--:--:--';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--:--:--';
  return d.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export function generateEventId(prefix = 'evt'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function formatOverlayUrl(
  bindHost: string,
  port: number,
  token: string,
  gameType?: GameType
): string {
  const defaultPublicOrigin = 'https://hahastream.sigitwahaba.workers.dev';
  const publicOrigin = (
    (import.meta.env.VITE_OVERLAY_PUBLIC_URL as string | undefined) || defaultPublicOrigin
  )
    .trim()
    .replace(/\/+$/, '');
  const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
  const origin =
    publicOrigin ||
    (!isTauri && typeof window !== 'undefined' && window.location.protocol.startsWith('http')
      ? window.location.origin
      : `http://${bindHost}:${port}`);
  const gameParam = gameType ? `&game=${gameType}` : '';
  return `${origin}/overlay?token=${encodeURIComponent(token)}${gameParam}`;
}

export function getEmblemSrcById(emblemId: string): string | null {
  const map: Record<string, string> = {
    'mlbb-warrior': '/emblems/mlbb/warrior.webp',
    'mlbb-elite': '/emblems/mlbb/elite.webp',
    'mlbb-master': '/emblems/mlbb/master.webp',
    'mlbb-grandmaster': '/emblems/mlbb/grandmaster.webp',
    'mlbb-epic': '/emblems/mlbb/epic.webp',
    'mlbb-legend': '/emblems/mlbb/legend.webp',
    'mlbb-mythic': '/emblems/mlbb/mythic.webp',
    'mlbb-honor': '/emblems/mlbb/mythical-honor.webp',
    'mlbb-glory': '/emblems/mlbb/mythical-glory.webp',
    'mlbb-immortal': '/emblems/mlbb/mythical-immortal.webp',
    'val-iron-1': '/emblems/valorant/iron-1.png',
    'val-iron-2': '/emblems/valorant/iron-2.png',
    'val-iron-3': '/emblems/valorant/iron-3.png',
    'val-bronze-1': '/emblems/valorant/bronze-1.png',
    'val-bronze-2': '/emblems/valorant/bronze-2.png',
    'val-bronze-3': '/emblems/valorant/bronze-3.png',
    'val-silver-1': '/emblems/valorant/silver-1.png',
    'val-silver-2': '/emblems/valorant/silver-2.png',
    'val-silver-3': '/emblems/valorant/silver-3.png',
    'val-gold-1': '/emblems/valorant/gold-1.png',
    'val-gold-2': '/emblems/valorant/gold-2.png',
    'val-gold-3': '/emblems/valorant/gold-3.png',
    'val-platinum-1': '/emblems/valorant/platinum-1.png',
    'val-platinum-2': '/emblems/valorant/platinum-2.png',
    'val-platinum-3': '/emblems/valorant/platinum-3.png',
    'val-diamond-1': '/emblems/valorant/diamond-1.png',
    'val-diamond-2': '/emblems/valorant/diamond-2.png',
    'val-diamond-3': '/emblems/valorant/diamond-3.png',
    'val-ascendant-1': '/emblems/valorant/ascendant-1.png',
    'val-ascendant-2': '/emblems/valorant/ascendant-2.png',
    'val-ascendant-3': '/emblems/valorant/ascendant-3.png',
    'val-immortal-1': '/emblems/valorant/immortal-1.png',
    'val-immortal-2': '/emblems/valorant/immortal-2.png',
    'val-immortal-3': '/emblems/valorant/immortal-3.png',
    'val-radiant': '/emblems/valorant/radiant.png',
  };
  return map[emblemId] ?? null;
}
