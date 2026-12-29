import type { RankEmblemId } from '../../types/hahastream';

export type MlbbTierId =
  | 'warrior'
  | 'elite'
  | 'master'
  | 'grandmaster'
  | 'epic'
  | 'legend'
  | 'mythic'
  | 'mythical_honor'
  | 'mythical_glory'
  | 'mythical_immortal';

export type MlbbDivision = 'V' | 'IV' | 'III' | 'II' | 'I';

export interface MlbbDivisionTierConfig {
  id: MlbbTierId;
  label: string;
  divisions: MlbbDivision[]; // Ordered lowest -> highest (e.g. ['III', 'II', 'I'])
  starsPerDivision: number;
  canDemoteOnLoss: boolean;
  emblemId: RankEmblemId;
  accent: string;
}

export interface MlbbMythicMilestoneConfig {
  id: MlbbTierId;
  label: string;
  minStars: number;
  maxStars: number | null; // null = unlimited (Mythical Immortal)
  nextTierId: MlbbTierId | null;
  emblemId: RankEmblemId;
  accent: string;
}

export const MLBB_DIVISION_TIERS: MlbbDivisionTierConfig[] = [
  {
    id: 'warrior',
    label: 'Warrior',
    divisions: ['III', 'II', 'I'],
    starsPerDivision: 3,
    canDemoteOnLoss: false, // Warrior never loses stars on defeat
    emblemId: 'mlbb-warrior',
    accent: '#b88852',
  },
  {
    id: 'elite',
    label: 'Elite',
    divisions: ['III', 'II', 'I'],
    starsPerDivision: 4,
    canDemoteOnLoss: true,
    emblemId: 'mlbb-elite',
    accent: '#b9c2cf',
  },
  {
    id: 'master',
    label: 'Master',
    divisions: ['IV', 'III', 'II', 'I'],
    starsPerDivision: 4,
    canDemoteOnLoss: true,
    emblemId: 'mlbb-master',
    accent: '#e5b33d',
  },
  {
    id: 'grandmaster',
    label: 'Grandmaster',
    divisions: ['V', 'IV', 'III', 'II', 'I'],
    starsPerDivision: 5,
    canDemoteOnLoss: true,
    emblemId: 'mlbb-grandmaster',
    accent: '#75aadb',
  },
  {
    id: 'epic',
    label: 'Epic',
    divisions: ['V', 'IV', 'III', 'II', 'I'],
    starsPerDivision: 5,
    canDemoteOnLoss: true,
    emblemId: 'mlbb-epic',
    accent: '#2cb88e',
  },
  {
    id: 'legend',
    label: 'Legend',
    divisions: ['V', 'IV', 'III', 'II', 'I'],
    starsPerDivision: 5,
    canDemoteOnLoss: true,
    emblemId: 'mlbb-legend',
    accent: '#e06c5c',
  },
];

export const MLBB_MYTHIC_MILESTONES: MlbbMythicMilestoneConfig[] = [
  {
    id: 'mythic',
    label: 'Mythic',
    minStars: 0,
    maxStars: 24,
    nextTierId: 'mythical_honor',
    emblemId: 'mlbb-mythic',
    accent: '#b57edc',
  },
  {
    id: 'mythical_honor',
    label: 'Mythical Honor',
    minStars: 25,
    maxStars: 49,
    nextTierId: 'mythical_glory',
    emblemId: 'mlbb-honor',
    accent: '#48b8d8',
  },
  {
    id: 'mythical_glory',
    label: 'Mythical Glory',
    minStars: 50,
    maxStars: 99,
    nextTierId: 'mythical_immortal',
    emblemId: 'mlbb-glory',
    accent: '#f59e3d',
  },
  {
    id: 'mythical_immortal',
    label: 'Mythical Immortal',
    minStars: 100,
    maxStars: null,
    nextTierId: null,
    emblemId: 'mlbb-immortal',
    accent: '#f5b544',
  },
];

export function isMythicTier(tier: MlbbTierId): boolean {
  return (
    tier === 'mythic' ||
    tier === 'mythical_honor' ||
    tier === 'mythical_glory' ||
    tier === 'mythical_immortal'
  );
}

export function resolveMythicMilestone(totalStars: number): MlbbMythicMilestoneConfig {
  const safe = Math.max(0, Math.floor(totalStars));
  for (let i = MLBB_MYTHIC_MILESTONES.length - 1; i >= 0; i--) {
    if (safe >= MLBB_MYTHIC_MILESTONES[i].minStars) {
      return MLBB_MYTHIC_MILESTONES[i];
    }
  }
  return MLBB_MYTHIC_MILESTONES[0];
}

export function getDivisionTierConfig(tier: MlbbTierId): MlbbDivisionTierConfig | undefined {
  return MLBB_DIVISION_TIERS.find((t) => t.id === tier);
}

export function getMythicMilestoneConfig(tier: MlbbTierId): MlbbMythicMilestoneConfig | undefined {
  return MLBB_MYTHIC_MILESTONES.find((m) => m.id === tier);
}
