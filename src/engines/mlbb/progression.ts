import {
  getDivisionTierConfig,
  isMythicTier,
  MLBB_DIVISION_TIERS,
  MLBB_MYTHIC_MILESTONES,
  resolveMythicMilestone,
  type MlbbDivision,
  type MlbbTierId,
} from './config.ts';
import type { RankEmblemId } from '../../types/hahastream';

export interface MlbbRankState {
  tier: MlbbTierId;
  division: MlbbDivision | null; // null for Mythic+
  stars: number; // Division stars (0..max-1) OR continuous Mythic stars (0+)
  customTargetStars: number; // User-defined push target (e.g. 1000)
  processedEventIds: string[]; // Idempotency guard
}

export interface MlbbMatchInput {
  eventId: string;
  outcome: 'win' | 'loss';
  starDeltaOverride?: number; // Explicit delta from OCR/manual (e.g. +2 Star-Raising, 0 protected)
  starProtectionUsed?: boolean; // Prevents losing a star on defeat
  starRaisingBonus?: number; // Extra stars gained on victory (e.g. 1)
}

export type MlbbNotificationKind =
  | 'promotion'
  | 'milestone'
  | 'demotion'
  | 'protected'
  | 'star_raising';

export interface MlbbNotification {
  kind: MlbbNotificationKind;
  title: string;
  subtitle: string;
  at: string;
}

export interface MlbbProgressInfo {
  tier: MlbbTierId;
  tierLabel: string;
  division: MlbbDivision | null;
  displayLabel: string;
  emblemId: RankEmblemId;
  accent: string;
  isMythic: boolean;
  currentStars: number;
  maxStars: number; // Division required stars, or milestone span, or custom target for Immortal
  milestoneFloor: number;
  remainingStars: number;
  nextRankLabel: string;
  progressPercent: number;
}

export interface MlbbMatchResult {
  state: MlbbRankState;
  starDeltaApplied: number;
  duplicateIgnored: boolean;
  notification: MlbbNotification | null;
  progress: MlbbProgressInfo;
}

export function createInitialMlbbState(): MlbbRankState {
  return {
    tier: 'warrior',
    division: 'III',
    stars: 0,
    customTargetStars: 1000,
    processedEventIds: [],
  };
}

export function formatMlbbLabel(tier: MlbbTierId, division: MlbbDivision | null): string {
  if (isMythicTier(tier)) {
    return resolveMythicMilestone(
      MLBB_MYTHIC_MILESTONES.find((m) => m.id === tier)?.minStars ?? 0
    ).label;
  }
  const cfg = getDivisionTierConfig(tier);
  return division ? `${cfg?.label ?? tier} ${division}` : cfg?.label ?? tier;
}

export function calculateMlbbProgress(state: MlbbRankState): MlbbProgressInfo {
  if (isMythicTier(state.tier)) {
    const safeStars = Math.max(0, Math.floor(state.stars));
    const milestone = resolveMythicMilestone(safeStars);
    const nextCfg = milestone.nextTierId
      ? MLBB_MYTHIC_MILESTONES.find((m) => m.id === milestone.nextTierId)
      : null;

    if (nextCfg) {
      const span = Math.max(1, nextCfg.minStars - milestone.minStars);
      const into = safeStars - milestone.minStars;
      return {
        tier: milestone.id,
        tierLabel: milestone.label,
        division: null,
        displayLabel: milestone.label,
        emblemId: milestone.emblemId,
        accent: milestone.accent,
        isMythic: true,
        currentStars: safeStars,
        maxStars: nextCfg.minStars,
        milestoneFloor: milestone.minStars,
        remainingStars: Math.max(0, nextCfg.minStars - safeStars),
        nextRankLabel: nextCfg.label,
        progressPercent: Math.max(0, Math.min(100, Math.round((into / span) * 1000) / 10)),
      };
    }

    // Mythical Immortal — unlimited counter tracked toward user's custom target
    const target = Math.max(100, Math.floor(state.customTargetStars || 1000));
    return {
      tier: milestone.id,
      tierLabel: milestone.label,
      division: null,
      displayLabel: milestone.label,
      emblemId: milestone.emblemId,
      accent: milestone.accent,
      isMythic: true,
      currentStars: safeStars,
      maxStars: target,
      milestoneFloor: 0,
      remainingStars: Math.max(0, target - safeStars),
      nextRankLabel: `Target ${target} Stars`,
      progressPercent: Math.max(0, Math.min(100, Math.round((safeStars / target) * 1000) / 10)),
    };
  }

  const tierIdx = Math.max(
    0,
    MLBB_DIVISION_TIERS.findIndex((t) => t.id === state.tier)
  );
  const cfg = MLBB_DIVISION_TIERS[tierIdx];
  const divIdx = Math.max(
    0,
    cfg.divisions.indexOf(state.division ?? cfg.divisions[0])
  );
  const currentDiv = cfg.divisions[divIdx];
  const maxStars = cfg.starsPerDivision;
  const safeStars = Math.max(0, Math.min(maxStars, Math.floor(state.stars)));

  let nextRankLabel: string;
  if (divIdx < cfg.divisions.length - 1) {
    nextRankLabel = `${cfg.label} ${cfg.divisions[divIdx + 1]}`;
  } else if (tierIdx < MLBB_DIVISION_TIERS.length - 1) {
    const nextTier = MLBB_DIVISION_TIERS[tierIdx + 1];
    nextRankLabel = `${nextTier.label} ${nextTier.divisions[0]}`;
  } else {
    nextRankLabel = 'Mythic';
  }

  return {
    tier: cfg.id,
    tierLabel: cfg.label,
    division: currentDiv,
    displayLabel: `${cfg.label} ${currentDiv}`,
    emblemId: cfg.emblemId,
    accent: cfg.accent,
    isMythic: false,
    currentStars: safeStars,
    maxStars,
    milestoneFloor: 0,
    remainingStars: Math.max(0, maxStars - safeStars),
    nextRankLabel,
    progressPercent: Math.max(0, Math.min(100, Math.round((safeStars / maxStars) * 1000) / 10)),
  };
}

function stepUpDivision(
  tier: MlbbTierId,
  division: MlbbDivision | null
): { tier: MlbbTierId; division: MlbbDivision | null; promotedToMythic: boolean } {
  const tierIdx = MLBB_DIVISION_TIERS.findIndex((t) => t.id === tier);
  const cfg = MLBB_DIVISION_TIERS[tierIdx];
  const divIdx = cfg.divisions.indexOf(division ?? cfg.divisions[0]);
  if (divIdx < cfg.divisions.length - 1) {
    return { tier: cfg.id, division: cfg.divisions[divIdx + 1], promotedToMythic: false };
  }
  if (tierIdx < MLBB_DIVISION_TIERS.length - 1) {
    const nextTier = MLBB_DIVISION_TIERS[tierIdx + 1];
    return { tier: nextTier.id, division: nextTier.divisions[0], promotedToMythic: false };
  }
  return { tier: 'mythic', division: null, promotedToMythic: true };
}

function stepDownDivision(
  tier: MlbbTierId,
  division: MlbbDivision | null
): { tier: MlbbTierId; division: MlbbDivision | null; stars: number } | null {
  if (isMythicTier(tier)) {
    const legend = MLBB_DIVISION_TIERS[MLBB_DIVISION_TIERS.length - 1];
    return {
      tier: legend.id,
      division: legend.divisions[legend.divisions.length - 1],
      stars: legend.starsPerDivision - 1,
    };
  }
  const tierIdx = MLBB_DIVISION_TIERS.findIndex((t) => t.id === tier);
  const cfg = MLBB_DIVISION_TIERS[tierIdx];
  const divIdx = cfg.divisions.indexOf(division ?? cfg.divisions[0]);

  if (divIdx > 0) {
    return {
      tier: cfg.id,
      division: cfg.divisions[divIdx - 1],
      stars: cfg.starsPerDivision - 1,
    };
  }
  if (tierIdx > 0) {
    const prevTier = MLBB_DIVISION_TIERS[tierIdx - 1];
    return {
      tier: prevTier.id,
      division: prevTier.divisions[prevTier.divisions.length - 1],
      stars: prevTier.starsPerDivision - 1,
    };
  }
  return null; // Floor at Warrior III
}

/**
 * Pure, framework-independent MLBB rank progression processor.
 * Guarantees no negative stars, Warrior loss protection, Mythic milestone transitions,
 * Star Protection, Star-Raising bonuses, and duplicate event-ID rejection.
 */
export function applyMlbbMatch(
  current: MlbbRankState,
  input: MlbbMatchInput
): MlbbMatchResult {
  const now = new Date().toISOString();

  // Idempotency guard
  if (current.processedEventIds.includes(input.eventId)) {
    return {
      state: current,
      starDeltaApplied: 0,
      duplicateIgnored: true,
      notification: null,
      progress: calculateMlbbProgress(current),
    };
  }

  let delta: number;
  if (typeof input.starDeltaOverride === 'number' && Number.isFinite(input.starDeltaOverride)) {
    delta = Math.trunc(input.starDeltaOverride);
  } else if (input.outcome === 'win') {
    delta = 1 + Math.max(0, Math.trunc(input.starRaisingBonus ?? 0));
  } else {
    delta = input.starProtectionUsed ? 0 : -1;
  }

  const beforeTier = current.tier;
  const beforeDiv = current.division;
  let tier = current.tier;
  let division = current.division;
  let stars = Math.max(0, Math.floor(current.stars));
  let notification: MlbbNotification | null = null;
  let actualDelta = 0;

  // Star Protection on loss
  if (input.outcome === 'loss' && input.starProtectionUsed && delta === 0) {
    notification = {
      kind: 'protected',
      title: 'Star protected',
      subtitle: `${formatMlbbLabel(tier, division)} stayed at ${stars} stars`,
      at: now,
    };
  } else if (delta > 0) {
    let remainingGain = delta;
    actualDelta = delta;
    while (remainingGain > 0) {
      if (isMythicTier(tier)) {
        const prevMilestone = resolveMythicMilestone(stars);
        stars += remainingGain;
        remainingGain = 0;
        const nextMilestone = resolveMythicMilestone(stars);
        tier = nextMilestone.id;
        division = null;
        if (nextMilestone.id !== prevMilestone.id) {
          notification = {
            kind: 'milestone',
            title: `Reached ${nextMilestone.label}`,
            subtitle: `${stars} Mythic stars`,
            at: now,
          };
        }
      } else {
        const cfg = getDivisionTierConfig(tier)!;
        stars += 1;
        remainingGain -= 1;
        if (stars >= cfg.starsPerDivision) {
          const next = stepUpDivision(tier, division);
          tier = next.tier;
          division = next.division;
          stars = 0;
          notification = {
            kind: 'promotion',
            title: `Promoted to ${formatMlbbLabel(tier, division)}`,
            subtitle: next.promotedToMythic ? 'Entered Mythic tier' : '0 stars in new division',
            at: now,
          };
        }
      }
    }

    if (!notification && delta >= 2) {
      notification = {
        kind: 'star_raising',
        title: `Star-raising bonus`,
        subtitle: `+${delta} stars gained`,
        at: now,
      };
    }
  } else if (delta < 0) {
    let remainingLoss = Math.abs(delta);
    while (remainingLoss > 0) {
      if (isMythicTier(tier)) {
        if (stars > 0) {
          const prevMilestone = resolveMythicMilestone(stars);
          stars -= 1;
          actualDelta -= 1;
          const nextMilestone = resolveMythicMilestone(stars);
          tier = nextMilestone.id;
          if (nextMilestone.id !== prevMilestone.id) {
            notification = {
              kind: 'demotion',
              title: `Dropped to ${nextMilestone.label}`,
              subtitle: `${stars} Mythic stars`,
              at: now,
            };
          }
        } else {
          // Losing at Mythic 0 demotes to Legend I (max - 1 = 4 stars)
          const down = stepDownDivision(tier, division)!;
          tier = down.tier;
          division = down.division;
          stars = down.stars;
          actualDelta -= 1;
          notification = {
            kind: 'demotion',
            title: `Demoted to ${formatMlbbLabel(tier, division)}`,
            subtitle: `${stars} stars remaining`,
            at: now,
          };
        }
        remainingLoss -= 1;
      } else {
        const cfg = getDivisionTierConfig(tier)!;
        if (!cfg.canDemoteOnLoss) {
          // Warrior never loses stars on defeat
          remainingLoss = 0;
          break;
        }
        if (stars > 0) {
          stars -= 1;
          actualDelta -= 1;
        } else {
          const down = stepDownDivision(tier, division);
          if (down) {
            tier = down.tier;
            division = down.division;
            stars = down.stars;
            actualDelta -= 1;
            notification = {
              kind: 'demotion',
              title: `Demoted to ${formatMlbbLabel(tier, division)}`,
              subtitle: `${stars} stars remaining`,
              at: now,
            };
          }
        }
        remainingLoss -= 1;
      }
    }
  }

  // Keep notification clear if rank moved
  if (!notification && (tier !== beforeTier || division !== beforeDiv)) {
    notification = {
      kind: delta >= 0 ? 'promotion' : 'demotion',
      title: formatMlbbLabel(tier, division),
      subtitle: `${stars} stars`,
      at: now,
    };
  }

  const nextState: MlbbRankState = {
    ...current,
    tier,
    division,
    stars: Math.max(0, stars),
    processedEventIds: [...current.processedEventIds.slice(-199), input.eventId],
  };

  return {
    state: nextState,
    starDeltaApplied: actualDelta,
    duplicateIgnored: false,
    notification,
    progress: calculateMlbbProgress(nextState),
  };
}
