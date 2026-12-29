import {
  DEMOTION_MIN_RR,
  getRequiredPlacementMatches,
  getValorantEmblemId,
  isStandardRank,
  PROMOTION_MIN_RR,
  romanTier,
  STANDARD_PROMOTION_RR,
  VALORANT_RANK_ACCENTS,
  VALORANT_RANK_LABELS,
  VALORANT_RANK_SEQUENCE,
  VALORANT_REGIONAL_THRESHOLDS,
  VALORANT_SHIELD_CONFIG,
  type ValorantRankId,
  type ValorantRegion,
  type ValorantTier,
} from './config.ts';
import type { RankEmblemId } from '../../types/hahastream';

export interface ValorantRankState {
  rank: ValorantRankId;
  tier: ValorantTier | null; // null for unranked & radiant
  rr: number;
  rankShields: number;
  region: ValorantRegion;
  leaderboardPosition: number | null; // e.g. 412 or 620
  actNumber: number;
  placementMatchesPlayed: number;
  placementRequired: number;
  processedEventIds: string[];
}

export interface ValorantMatchInput {
  eventId: string;
  outcome: 'win' | 'loss' | 'draw';
  rrDelta: number; // Actual RR gained (+24) or lost (-18) from game/manual/OCR
  doublePromotion?: boolean;
  leaderboardPositionOverride?: number | null;
}

export type ValorantNotificationKind =
  | 'tier_promotion'
  | 'rank_promotion'
  | 'double_promotion'
  | 'immortal_reached'
  | 'radiant_eligible'
  | 'shield_used'
  | 'demotion'
  | 'placement';

export interface ValorantNotification {
  kind: ValorantNotificationKind;
  title: string;
  subtitle: string;
  at: string;
}

export interface ValorantProgressInfo {
  rank: ValorantRankId;
  rankLabel: string;
  tier: ValorantTier | null;
  displayLabel: string;
  emblemId: RankEmblemId;
  accent: string;
  currentRr: number;
  targetRr: number;
  remainingRr: number;
  progressPercent: number;
  nextRankLabel: string;
  region: ValorantRegion;
  rankShields: number;
  shieldsMax: number;
  leaderboardPosition: number | null;
  radiantMinRr: number;
  radiantTopN: number;
  radiantEligible: boolean;
  isImmortalOrAbove: boolean;
  isPlacement: boolean;
  placementPlayed: number;
  placementRequired: number;
}

export interface ValorantMatchResult {
  state: ValorantRankState;
  rrDeltaApplied: number;
  duplicateIgnored: boolean;
  notification: ValorantNotification | null;
  progress: ValorantProgressInfo;
}

export function createInitialValorantState(): ValorantRankState {
  return {
    rank: 'unranked',
    tier: null,
    rr: 0,
    rankShields: 0,
    region: 'AP',
    leaderboardPosition: null,
    actNumber: 1,
    placementMatchesPlayed: 0,
    placementRequired: 5,
    processedEventIds: [],
  };
}

export function formatValorantLabel(rank: ValorantRankId, tier: ValorantTier | null): string {
  if (rank === 'unranked') return 'Unranked';
  if (rank === 'radiant') return 'Radiant';
  return `${VALORANT_RANK_LABELS[rank]} ${romanTier(tier)}`;
}

export function isRadiantEligible(
  rr: number,
  region: ValorantRegion,
  leaderboardPosition: number | null
): boolean {
  const th = VALORANT_REGIONAL_THRESHOLDS[region];
  return (
    rr >= th.radiantMinRr &&
    leaderboardPosition !== null &&
    leaderboardPosition >= 1 &&
    leaderboardPosition <= th.radiantTopN
  );
}

export function calculateValorantProgress(state: ValorantRankState): ValorantProgressInfo {
  const th = VALORANT_REGIONAL_THRESHOLDS[state.region];
  const isPlacement = state.rank === 'unranked';
  const eligible = isRadiantEligible(state.rr, state.region, state.leaderboardPosition);

  if (isPlacement) {
    const pct = Math.min(
      100,
      Math.round((state.placementMatchesPlayed / Math.max(1, state.placementRequired)) * 100)
    );
    return {
      rank: 'unranked',
      rankLabel: 'Placement',
      tier: null,
      displayLabel: `Placement (${state.placementMatchesPlayed}/${state.placementRequired})`,
      emblemId: 'generic-teal',
      accent: VALORANT_RANK_ACCENTS.unranked,
      currentRr: 0,
      targetRr: state.placementRequired,
      remainingRr: Math.max(0, state.placementRequired - state.placementMatchesPlayed),
      progressPercent: pct,
      nextRankLabel: 'Rank calibration',
      region: state.region,
      rankShields: 0,
      shieldsMax: VALORANT_SHIELD_CONFIG.shieldsOnTier1Entry,
      leaderboardPosition: null,
      radiantMinRr: th.radiantMinRr,
      radiantTopN: th.radiantTopN,
      radiantEligible: false,
      isImmortalOrAbove: false,
      isPlacement: true,
      placementPlayed: state.placementMatchesPlayed,
      placementRequired: state.placementRequired,
    };
  }

  if (state.rank === 'radiant') {
    return {
      rank: 'radiant',
      rankLabel: 'Radiant',
      tier: null,
      displayLabel: 'Radiant',
      emblemId: 'val-radiant',
      accent: VALORANT_RANK_ACCENTS.radiant,
      currentRr: state.rr,
      targetRr: th.radiantMinRr,
      remainingRr: 0,
      progressPercent: 100,
      nextRankLabel: `Top ${th.radiantTopN} ${state.region}`,
      region: state.region,
      rankShields: 0,
      shieldsMax: 0,
      leaderboardPosition: state.leaderboardPosition,
      radiantMinRr: th.radiantMinRr,
      radiantTopN: th.radiantTopN,
      radiantEligible: true,
      isImmortalOrAbove: true,
      isPlacement: false,
      placementPlayed: state.placementMatchesPlayed,
      placementRequired: state.placementRequired,
    };
  }

  if (state.rank === 'immortal') {
    const tier = state.tier ?? 1;
    let nextFloor = th.immortal1EntryRr;
    let targetRr = th.immortal2Rr;
    let nextLabel = 'Immortal II';

    if (tier === 2) {
      nextFloor = th.immortal2Rr;
      targetRr = th.immortal3Rr;
      nextLabel = 'Immortal III';
    } else if (tier === 3) {
      nextFloor = th.immortal3Rr;
      targetRr = th.radiantMinRr;
      nextLabel = 'Radiant';
    }

    const span = Math.max(1, targetRr - nextFloor);
    let progressPercent = Math.max(0, Math.min(100, Math.round(((state.rr - nextFloor) / span) * 100)));
    // Critical rule: never display misleading 100% progress bar for Radiant if NOT Top 500
    if (tier === 3 && state.rr >= th.radiantMinRr && !eligible) {
      progressPercent = 96;
    }

    return {
      rank: 'immortal',
      rankLabel: 'Immortal',
      tier,
      displayLabel: formatValorantLabel('immortal', tier),
      emblemId: getValorantEmblemId('immortal', tier),
      accent: VALORANT_RANK_ACCENTS.immortal,
      currentRr: state.rr,
      targetRr,
      remainingRr: Math.max(0, targetRr - state.rr),
      progressPercent,
      nextRankLabel: nextLabel,
      region: state.region,
      rankShields: tier === 1 ? state.rankShields : 0,
      shieldsMax: tier === 1 ? VALORANT_SHIELD_CONFIG.shieldsOnTier1Entry : 0,
      leaderboardPosition: state.leaderboardPosition,
      radiantMinRr: th.radiantMinRr,
      radiantTopN: th.radiantTopN,
      radiantEligible: eligible,
      isImmortalOrAbove: true,
      isPlacement: false,
      placementPlayed: state.placementMatchesPlayed,
      placementRequired: state.placementRequired,
    };
  }

  // Standard Iron -> Ascendant
  const tier = state.tier ?? 1;
  const idx = VALORANT_RANK_SEQUENCE.indexOf(state.rank);
  const nextLabel =
    tier < 3
      ? formatValorantLabel(state.rank, (tier + 1) as ValorantTier)
      : formatValorantLabel(VALORANT_RANK_SEQUENCE[idx + 1], 1);

  return {
    rank: state.rank,
    rankLabel: VALORANT_RANK_LABELS[state.rank],
    tier,
    displayLabel: formatValorantLabel(state.rank, tier),
    emblemId: getValorantEmblemId(state.rank, tier),
    accent: VALORANT_RANK_ACCENTS[state.rank],
    currentRr: state.rr,
    targetRr: STANDARD_PROMOTION_RR,
    remainingRr: Math.max(0, STANDARD_PROMOTION_RR - state.rr),
    progressPercent: Math.max(0, Math.min(100, Math.round((state.rr / STANDARD_PROMOTION_RR) * 100))),
    nextRankLabel: nextLabel,
    region: state.region,
    rankShields: tier === 1 && VALORANT_SHIELD_CONFIG.appliesToRanks.includes(state.rank) ? state.rankShields : 0,
    shieldsMax: tier === 1 && VALORANT_SHIELD_CONFIG.appliesToRanks.includes(state.rank) ? VALORANT_SHIELD_CONFIG.shieldsOnTier1Entry : 0,
    leaderboardPosition: null,
    radiantMinRr: th.radiantMinRr,
    radiantTopN: th.radiantTopN,
    radiantEligible: false,
    isImmortalOrAbove: false,
    isPlacement: false,
    placementPlayed: state.placementMatchesPlayed,
    placementRequired: state.placementRequired,
  };
}

function stepUpOneTier(rank: ValorantRankId, tier: ValorantTier): { rank: ValorantRankId; tier: ValorantTier } {
  if (tier < 3) return { rank, tier: (tier + 1) as ValorantTier };
  const idx = VALORANT_RANK_SEQUENCE.indexOf(rank);
  const nextRank = VALORANT_RANK_SEQUENCE[Math.min(VALORANT_RANK_SEQUENCE.length - 2, idx + 1)];
  return { rank: nextRank, tier: 1 };
}

function stepDownOneTier(
  rank: ValorantRankId,
  tier: ValorantTier
): { rank: ValorantRankId; tier: ValorantTier } | null {
  if (tier > 1) return { rank, tier: (tier - 1) as ValorantTier };
  const idx = VALORANT_RANK_SEQUENCE.indexOf(rank);
  if (idx <= 0) return null; // Floor at Iron I
  return { rank: VALORANT_RANK_SEQUENCE[idx - 1], tier: 3 };
}

function resolveImmortalTier(rr: number, region: ValorantRegion): ValorantTier {
  const th = VALORANT_REGIONAL_THRESHOLDS[region];
  if (rr >= th.immortal3Rr) return 3;
  if (rr >= th.immortal2Rr) return 2;
  return 1;
}

export function resetValorantAct(
  state: ValorantRankState,
  newActNumber: number,
  isInitialPlacement = false
): ValorantRankState {
  const req = getRequiredPlacementMatches(newActNumber, isInitialPlacement);
  return {
    ...state,
    rank: 'unranked',
    tier: null,
    rr: 0,
    rankShields: 0,
    leaderboardPosition: null,
    actNumber: newActNumber,
    placementMatchesPlayed: 0,
    placementRequired: req,
  };
}

/**
 * Pure, framework-independent VALORANT rank progression engine.
 * Handles Iron–Ascendant 100 RR progression, double promotions, Rank Shields,
 * regional Immortal thresholds, Radiant Top 500 eligibility, placement tracking,
 * and duplicate event-ID rejection.
 */
export function applyValorantMatch(
  current: ValorantRankState,
  input: ValorantMatchInput
): ValorantMatchResult {
  const now = new Date().toISOString();

  if (current.processedEventIds.includes(input.eventId)) {
    return {
      state: current,
      rrDeltaApplied: 0,
      duplicateIgnored: true,
      notification: null,
      progress: calculateValorantProgress(current),
    };
  }

  let rank = current.rank;
  let tier = current.tier;
  let rr = Math.max(0, Math.round(current.rr));
  let rankShields = Math.max(0, current.rankShields);
  let leaderboardPosition =
    input.leaderboardPositionOverride !== undefined
      ? input.leaderboardPositionOverride
      : current.leaderboardPosition;
  let placementPlayed = current.placementMatchesPlayed;
  const placementRequired = current.placementRequired;
  let notification: ValorantNotification | null = null;

  const signedDelta = Math.round(input.rrDelta);

  // Placement state tracking
  if (rank === 'unranked') {
    placementPlayed = Math.min(placementRequired, placementPlayed + 1);
    notification = {
      kind: 'placement',
      title: `Placement ${placementPlayed} / ${placementRequired}`,
      subtitle:
        placementPlayed >= placementRequired
          ? 'Placements complete — assign calibrated rank'
          : `${placementRequired - placementPlayed} matches remaining`,
      at: now,
    };
    const nextState: ValorantRankState = {
      ...current,
      placementMatchesPlayed: placementPlayed,
      processedEventIds: [...current.processedEventIds.slice(-199), input.eventId],
    };
    return {
      state: nextState,
      rrDeltaApplied: 0,
      duplicateIgnored: false,
      notification,
      progress: calculateValorantProgress(nextState),
    };
  }

  const prevRank = rank;
  const prevTier = tier;

  // Immortal / Radiant regional threshold progression
  if (rank === 'immortal' || rank === 'radiant') {
    if (input.outcome === 'loss' && rr === 0 && rank === 'immortal' && (tier ?? 1) === 1) {
      if (rankShields > 0) {
        rankShields -= 1;
        notification = {
          kind: 'shield_used',
          title: 'Rank Shield consumed',
          subtitle: `${rankShields} shields remaining at Immortal I`,
          at: now,
        };
      } else {
        rank = 'ascendant';
        tier = 3;
        rr = DEMOTION_MIN_RR;
        notification = {
          kind: 'demotion',
          title: 'Demoted to Ascendant III',
          subtitle: `${rr} RR`,
          at: now,
        };
      }
    } else {
      rr = Math.max(0, rr + signedDelta);
      const eligible = isRadiantEligible(rr, current.region, leaderboardPosition);

      if (eligible) {
        rank = 'radiant';
        tier = null;
        rankShields = 0;
        if (prevRank !== 'radiant') {
          notification = {
            kind: 'radiant_eligible',
            title: 'Promoted to Radiant',
            subtitle: `${rr} RR · #${leaderboardPosition} ${current.region}`,
            at: now,
          };
        }
      } else {
        const nextImmTier = resolveImmortalTier(rr, current.region);
        rank = 'immortal';
        tier = nextImmTier;
        if (prevRank === 'radiant') {
          notification = {
            kind: 'demotion',
            title: `Dropped to ${formatValorantLabel('immortal', nextImmTier)}`,
            subtitle: `${rr} RR`,
            at: now,
          };
        } else if (prevTier !== nextImmTier) {
          notification = {
            kind: nextImmTier > (prevTier ?? 1) ? 'tier_promotion' : 'demotion',
            title: `${nextImmTier > (prevTier ?? 1) ? 'Promoted' : 'Demoted'} to ${formatValorantLabel('immortal', nextImmTier)}`,
            subtitle: `${rr} RR`,
            at: now,
          };
        }
      }
    }

    const nextState: ValorantRankState = {
      ...current,
      rank,
      tier,
      rr,
      rankShields,
      leaderboardPosition,
      processedEventIds: [...current.processedEventIds.slice(-199), input.eventId],
    };
    return {
      state: nextState,
      rrDeltaApplied: signedDelta,
      duplicateIgnored: false,
      notification,
      progress: calculateValorantProgress(nextState),
    };
  }

  // Standard Iron -> Ascendant 100 RR progression
  if (isStandardRank(rank)) {
    const currentTier = tier ?? 1;

    if (input.outcome === 'draw') {
      rr = Math.max(0, Math.min(STANDARD_PROMOTION_RR - 1, rr + Math.max(0, signedDelta)));
    } else if (input.outcome === 'win' || signedDelta > 0) {
      const nextRr = rr + Math.max(0, signedDelta);
      if (nextRr >= STANDARD_PROMOTION_RR || input.doublePromotion) {
        let promoted = stepUpOneTier(rank, currentTier);
        if (input.doublePromotion && promoted.rank !== 'immortal') {
          promoted = stepUpOneTier(promoted.rank, promoted.tier);
        }
        rank = promoted.rank;
        tier = promoted.tier;
        rr = Math.max(PROMOTION_MIN_RR, nextRr >= STANDARD_PROMOTION_RR ? nextRr - STANDARD_PROMOTION_RR : PROMOTION_MIN_RR);

        if (tier === 1 && VALORANT_SHIELD_CONFIG.appliesToRanks.includes(rank)) {
          rankShields = VALORANT_SHIELD_CONFIG.shieldsOnTier1Entry;
        } else {
          rankShields = 0;
        }

        if (rank === 'immortal') {
          notification = {
            kind: 'immortal_reached',
            title: 'Reached Immortal I',
            subtitle: `${rr} RR · ${current.region} thresholds active`,
            at: now,
          };
        } else if (input.doublePromotion) {
          notification = {
            kind: 'double_promotion',
            title: `Double promotion to ${formatValorantLabel(rank, tier)}`,
            subtitle: `${rr} RR`,
            at: now,
          };
        } else {
          notification = {
            kind: rank !== prevRank ? 'rank_promotion' : 'tier_promotion',
            title: `Promoted to ${formatValorantLabel(rank, tier)}`,
            subtitle:
              tier === 1 && rankShields > 0
                ? `${rr} RR · ${rankShields} Rank Shields granted`
                : `${rr} RR`,
            at: now,
          };
        }
      } else {
        rr = nextRr;
      }
    } else {
      // Loss
      const lossAmt = Math.abs(signedDelta);
      if (rr > 0) {
        rr = Math.max(0, rr - lossAmt);
      } else {
        // Already at 0 RR -> check Rank Shield (Tier I only, never tier-to-tier!)
        const canUseShield =
          currentTier === 1 &&
          VALORANT_SHIELD_CONFIG.appliesToRanks.includes(rank) &&
          rankShields > 0;

        if (canUseShield) {
          rankShields -= 1;
          notification = {
            kind: 'shield_used',
            title: 'Rank Shield consumed',
            subtitle: `${rankShields} shields left at ${formatValorantLabel(rank, currentTier)}`,
            at: now,
          };
        } else {
          const down = stepDownOneTier(rank, currentTier);
          if (down) {
            rank = down.rank;
            tier = down.tier;
            rr = DEMOTION_MIN_RR;
            rankShields = 0;
            notification = {
              kind: 'demotion',
              title: `Demoted to ${formatValorantLabel(rank, tier)}`,
              subtitle: `${rr} RR`,
              at: now,
            };
          } else {
            rr = 0; // Iron I floor
          }
        }
      }
    }
  }

  const nextState: ValorantRankState = {
    ...current,
    rank,
    tier,
    rr: Math.max(0, rr),
    rankShields,
    leaderboardPosition,
    processedEventIds: [...current.processedEventIds.slice(-199), input.eventId],
  };

  return {
    state: nextState,
    rrDeltaApplied: signedDelta,
    duplicateIgnored: false,
    notification,
    progress: calculateValorantProgress(nextState),
  };
}
