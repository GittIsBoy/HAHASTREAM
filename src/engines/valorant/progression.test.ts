import assert from 'node:assert/strict';
import { applyValorantMatch, calculateValorantProgress, resetValorantAct } from './progression.ts';
import type { ValorantRankState } from './progression.ts';

// 1. Iron I -> Iron II
{
  const s: ValorantRankState = { rank: 'iron', tier: 1, rr: 85, rankShields: 0, region: 'AP', leaderboardPosition: null, actNumber: 2, placementMatchesPlayed: 1, placementRequired: 1, processedEventIds: [] };
  const r = applyValorantMatch(s, { eventId: 'v1', outcome: 'win', rrDelta: 22 });
  assert.equal(r.state.rank, 'iron');
  assert.equal(r.state.tier, 2);
  assert.equal(r.state.rr, 10); // min 10 RR on promotion
}

// 2. Iron III -> Bronze I (grants 2 Rank Shields)
{
  const s: ValorantRankState = { rank: 'iron', tier: 3, rr: 90, rankShields: 0, region: 'AP', leaderboardPosition: null, actNumber: 2, placementMatchesPlayed: 1, placementRequired: 1, processedEventIds: [] };
  const r = applyValorantMatch(s, { eventId: 'v2', outcome: 'win', rrDelta: 25 });
  assert.equal(r.state.rank, 'bronze');
  assert.equal(r.state.tier, 1);
  assert.equal(r.state.rr, 15);
  assert.equal(r.state.rankShields, 2);
}

// 3. Gold III -> Platinum I & 4. Ascendant III -> Immortal I
{
  const g = applyValorantMatch({ rank: 'gold', tier: 3, rr: 95, rankShields: 0, region: 'AP', leaderboardPosition: null, actNumber: 2, placementMatchesPlayed: 1, placementRequired: 1, processedEventIds: [] }, { eventId: 'v3', outcome: 'win', rrDelta: 20 });
  assert.equal(g.state.rank, 'platinum');
  assert.equal(g.state.tier, 1);

  const a = applyValorantMatch({ rank: 'ascendant', tier: 3, rr: 92, rankShields: 0, region: 'AP', leaderboardPosition: null, actNumber: 2, placementMatchesPlayed: 1, placementRequired: 1, processedEventIds: [] }, { eventId: 'v4', outcome: 'win', rrDelta: 20 });
  assert.equal(a.state.rank, 'immortal');
  assert.equal(a.state.tier, 1);
  assert.equal(a.notification?.kind, 'immortal_reached');
}

// 5. Demotion at 0 RR & 6. Rank Shield consumption & exhaustion
{
  const base: ValorantRankState = { rank: 'gold', tier: 1, rr: 12, rankShields: 2, region: 'AP', leaderboardPosition: null, actNumber: 2, placementMatchesPlayed: 1, placementRequired: 1, processedEventIds: [] };
  const dropTo0 = applyValorantMatch(base, { eventId: 'v5', outcome: 'loss', rrDelta: -20 });
  assert.equal(dropTo0.state.rr, 0);
  assert.equal(dropTo0.state.rankShields, 2);

  const s1 = applyValorantMatch(dropTo0.state, { eventId: 'v6', outcome: 'loss', rrDelta: -18 });
  assert.equal(s1.state.rank, 'gold');
  assert.equal(s1.state.rankShields, 1);
  assert.equal(s1.notification?.kind, 'shield_used');

  const s2 = applyValorantMatch(s1.state, { eventId: 'v7', outcome: 'loss', rrDelta: -18 });
  assert.equal(s2.state.rankShields, 0);

  const dem = applyValorantMatch(s2.state, { eventId: 'v8', outcome: 'loss', rrDelta: -18 });
  assert.equal(dem.state.rank, 'silver');
  assert.equal(dem.state.tier, 3);
  assert.equal(dem.state.rr, 70);
}

// 7. Double promotion
{
  const dp = applyValorantMatch({ rank: 'silver', tier: 1, rr: 85, rankShields: 0, region: 'AP', leaderboardPosition: null, actNumber: 2, placementMatchesPlayed: 1, placementRequired: 1, processedEventIds: [] }, { eventId: 'v9', outcome: 'win', rrDelta: 30, doublePromotion: true });
  assert.equal(dp.state.rank, 'silver');
  assert.equal(dp.state.tier, 3);
  assert.equal(dp.notification?.kind, 'double_promotion');
}

// 8. Immortal regional thresholds (AP) & Radiant Top 500 eligibility
{
  const imm2 = applyValorantMatch({ rank: 'immortal', tier: 1, rr: 90, rankShields: 0, region: 'AP', leaderboardPosition: null, actNumber: 2, placementMatchesPlayed: 1, placementRequired: 1, processedEventIds: [] }, { eventId: 'v10', outcome: 'win', rrDelta: 25 });
  assert.equal(imm2.state.rank, 'immortal');
  assert.equal(imm2.state.tier, 2);

  // 350 RR but #620 AP -> MUST remain Immortal III & progressPercent < 100
  const notTop500 = applyValorantMatch({ rank: 'immortal', tier: 3, rr: 330, rankShields: 0, region: 'AP', leaderboardPosition: 620, actNumber: 2, placementMatchesPlayed: 1, placementRequired: 1, processedEventIds: [] }, { eventId: 'v11', outcome: 'win', rrDelta: 20 });
  assert.equal(notTop500.state.rank, 'immortal');
  assert.equal(notTop500.state.tier, 3);
  assert.equal(notTop500.progress.radiantEligible, false);
  assert.ok(notTop500.progress.progressPercent < 100);

  // 350 RR AND #410 AP -> Radiant!
  const rad = applyValorantMatch(notTop500.state, { eventId: 'v12', outcome: 'win', rrDelta: 15, leaderboardPositionOverride: 410 });
  assert.equal(rad.state.rank, 'radiant');
  assert.equal(rad.progress.radiantEligible, true);
}

// 9. Placement & Act Reset
{
  const reset1 = resetValorantAct(
    { rank: 'gold', tier: 2, rr: 40, rankShields: 0, region: 'AP', leaderboardPosition: null, actNumber: 3, placementMatchesPlayed: 1, placementRequired: 1, processedEventIds: [] },
    4
  );
  assert.equal(reset1.rank, 'unranked');
  assert.equal(reset1.placementRequired, 5); // Act 4 requires 5 placements
  const p1 = applyValorantMatch(reset1, { eventId: 'v13', outcome: 'win', rrDelta: 0 });
  assert.equal(p1.state.placementMatchesPlayed, 1);
  assert.equal(calculateValorantProgress(p1.state).isPlacement, true);
}

// 10. Duplicate event ID ignored
{
  const s: ValorantRankState = { rank: 'gold', tier: 2, rr: 50, rankShields: 0, region: 'AP', leaderboardPosition: null, actNumber: 2, placementMatchesPlayed: 1, placementRequired: 1, processedEventIds: ['dupV'] };
  const r = applyValorantMatch(s, { eventId: 'dupV', outcome: 'win', rrDelta: 25 });
  assert.equal(r.duplicateIgnored, true);
  assert.equal(r.state.rr, 50);
}

console.log('Valorant progression tests passed: 10/10');
