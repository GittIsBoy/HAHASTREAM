import type { RankEmblemId } from '../../types/hahastream';

export type ValorantRankId =
  | 'unranked'
  | 'iron'
  | 'bronze'
  | 'silver'
  | 'gold'
  | 'platinum'
  | 'diamond'
  | 'ascendant'
  | 'immortal'
  | 'radiant';

export type ValorantTier = 1 | 2 | 3;

export type ValorantRegion = 'AP' | 'NA' | 'EU' | 'KR' | 'LATAM' | 'BR';

export interface ValorantRegionalThreshold {
  region: ValorantRegion;
  label: string;
  immortal1EntryRr: number;
  immortal2Rr: number;
  immortal3Rr: number;
  radiantMinRr: number;
  radiantTopN: number;
}

export interface ValorantRankShieldConfig {
  shieldsOnTier1Entry: number;
  appliesToRanks: ValorantRankId[];
  protectsTierToTierDemotion: boolean;
  appliesToRadiant: boolean;
}

export interface ValorantPlacementConfig {
  actNumber: number;
  requiredMatches: number; // Act 1 & Act 4 = 5, others = 1
}

export const STANDARD_PROMOTION_RR = 100;
export const PROMOTION_MIN_RR = 10;
export const DEMOTION_MIN_RR = 70;

export const VALORANT_STANDARD_RANKS: ValorantRankId[] = [
  'iron',
  'bronze',
  'silver',
  'gold',
  'platinum',
  'diamond',
  'ascendant',
];

export const VALORANT_RANK_SEQUENCE: ValorantRankId[] = [
  ...VALORANT_STANDARD_RANKS,
  'immortal',
  'radiant',
];

export const VALORANT_RANK_LABELS: Record<ValorantRankId, string> = {
  unranked: 'Unranked',
  iron: 'Iron',
  bronze: 'Bronze',
  silver: 'Silver',
  gold: 'Gold',
  platinum: 'Platinum',
  diamond: 'Diamond',
  ascendant: 'Ascendant',
  immortal: 'Immortal',
  radiant: 'Radiant',
};

export const VALORANT_RANK_ACCENTS: Record<ValorantRankId, string> = {
  unranked: '#8c929c',
  iron: '#8c929c',
  bronze: '#b88852',
  silver: '#c8d0d8',
  gold: '#e8b339',
  platinum: '#48a9ba',
  diamond: '#c988e6',
  ascendant: '#2cb87e',
  immortal: '#d64b6d',
  radiant: '#f3d98b',
};

export const VALORANT_REGIONAL_THRESHOLDS: Record<ValorantRegion, ValorantRegionalThreshold> = {
  AP: {
    region: 'AP',
    label: 'Asia Pacific',
    immortal1EntryRr: 10,
    immortal2Rr: 100,
    immortal3Rr: 200,
    radiantMinRr: 300,
    radiantTopN: 500,
  },
  NA: {
    region: 'NA',
    label: 'North America',
    immortal1EntryRr: 10,
    immortal2Rr: 90,
    immortal3Rr: 200,
    radiantMinRr: 450,
    radiantTopN: 500,
  },
  EU: {
    region: 'EU',
    label: 'Europe',
    immortal1EntryRr: 10,
    immortal2Rr: 90,
    immortal3Rr: 200,
    radiantMinRr: 500,
    radiantTopN: 500,
  },
  KR: {
    region: 'KR',
    label: 'Korea',
    immortal1EntryRr: 10,
    immortal2Rr: 90,
    immortal3Rr: 200,
    radiantMinRr: 350,
    radiantTopN: 500,
  },
  LATAM: {
    region: 'LATAM',
    label: 'Latin America',
    immortal1EntryRr: 10,
    immortal2Rr: 90,
    immortal3Rr: 200,
    radiantMinRr: 350,
    radiantTopN: 500,
  },
  BR: {
    region: 'BR',
    label: 'Brazil',
    immortal1EntryRr: 10,
    immortal2Rr: 90,
    immortal3Rr: 200,
    radiantMinRr: 350,
    radiantTopN: 500,
  },
};

export const VALORANT_SHIELD_CONFIG: ValorantRankShieldConfig = {
  shieldsOnTier1Entry: 2,
  appliesToRanks: ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'ascendant', 'immortal'],
  protectsTierToTierDemotion: false,
  appliesToRadiant: false,
};

export function getRequiredPlacementMatches(actNumber: number, isInitialPlacement = false): number {
  if (isInitialPlacement || actNumber === 1 || actNumber === 4) return 5;
  return 1;
}

export function getValorantEmblemId(rank: ValorantRankId, tier: ValorantTier | null): RankEmblemId {
  if (rank === 'unranked') return 'generic-teal';
  if (rank === 'radiant') return 'val-radiant';
  const safeTier = tier ?? 1;
  return `val-${rank}-${safeTier}` as RankEmblemId;
}

export function isStandardRank(rank: ValorantRankId): boolean {
  return VALORANT_STANDARD_RANKS.includes(rank);
}

export function romanTier(tier: ValorantTier | null): string {
  if (tier === 1) return 'I';
  if (tier === 2) return 'II';
  if (tier === 3) return 'III';
  return '';
}
