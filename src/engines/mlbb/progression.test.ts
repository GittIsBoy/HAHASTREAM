import assert from 'node:assert/strict';
import { applyMlbbMatch, calculateMlbbProgress } from './progression.ts';
import type { MlbbRankState } from './progression.ts';

// 1. Warrior III (3 stars) -> Warrior II (0 stars)
{
  const s: MlbbRankState = { tier: 'warrior', division: 'III', stars: 2, customTargetStars: 100, processedEventIds: [] };
  const r = applyMlbbMatch(s, { eventId: 'e1', outcome: 'win' });
  assert.equal(r.state.tier, 'warrior');
  assert.equal(r.state.division, 'II');
  assert.equal(r.state.stars, 0);
  assert.equal(r.notification?.kind, 'promotion');
}

// 2. Warrior never loses stars on defeat
{
  const s: MlbbRankState = { tier: 'warrior', division: 'III', stars: 0, customTargetStars: 100, processedEventIds: [] };
  const r = applyMlbbMatch(s, { eventId: 'e2', outcome: 'loss' });
  assert.equal(r.state.tier, 'warrior');
  assert.equal(r.state.division, 'III');
  assert.equal(r.state.stars, 0);
}

// 3. Elite I -> Master IV, Master I -> GM V, GM I -> Epic V, Epic I -> Legend V, Legend I -> Mythic
{
  const cases: Array<[MlbbRankState, string, string | null]> = [
    [{ tier: 'elite', division: 'I', stars: 3, customTargetStars: 100, processedEventIds: [] }, 'master', 'IV'],
    [{ tier: 'master', division: 'I', stars: 3, customTargetStars: 100, processedEventIds: [] }, 'grandmaster', 'V'],
    [{ tier: 'grandmaster', division: 'I', stars: 4, customTargetStars: 100, processedEventIds: [] }, 'epic', 'V'],
    [{ tier: 'epic', division: 'I', stars: 4, customTargetStars: 100, processedEventIds: [] }, 'legend', 'V'],
    [{ tier: 'legend', division: 'I', stars: 4, customTargetStars: 100, processedEventIds: [] }, 'mythic', null],
  ];
  for (let i = 0; i < cases.length; i++) {
    const [st, expTier, expDiv] = cases[i];
    const r = applyMlbbMatch(st, { eventId: `p_${i}`, outcome: 'win' });
    assert.equal(r.state.tier, expTier);
    assert.equal(r.state.division, expDiv);
    assert.equal(r.state.stars, 0);
  }
}

// 4. Demotion at 0 stars -> previous division max - 1
{
  const s: MlbbRankState = { tier: 'epic', division: 'V', stars: 0, customTargetStars: 100, processedEventIds: [] };
  const r = applyMlbbMatch(s, { eventId: 'd1', outcome: 'loss' });
  assert.equal(r.state.tier, 'grandmaster');
  assert.equal(r.state.division, 'I');
  assert.equal(r.state.stars, 4);
  assert.equal(r.notification?.kind, 'demotion');
}

// 5. Star Protection & Star-Raising bonus
{
  const s: MlbbRankState = { tier: 'master', division: 'I', stars: 1, customTargetStars: 100, processedEventIds: [] };
  const prot = applyMlbbMatch(s, { eventId: 'sp1', outcome: 'loss', starProtectionUsed: true });
  assert.equal(prot.state.stars, 1);
  assert.equal(prot.notification?.kind, 'protected');

  const boost = applyMlbbMatch(prot.state, { eventId: 'sr1', outcome: 'win', starRaisingBonus: 1 });
  assert.equal(boost.state.stars, 3);
  assert.equal(boost.notification?.kind, 'star_raising');
}

// 6. Mythic milestones 24->25, 49->50, 99->100 & Mythic loss back down
{
  const m1 = applyMlbbMatch({ tier: 'mythic', division: null, stars: 24, customTargetStars: 1000, processedEventIds: [] }, { eventId: 'm1', outcome: 'win' });
  assert.equal(m1.state.tier, 'mythical_honor');
  const m2 = applyMlbbMatch({ tier: 'mythical_honor', division: null, stars: 49, customTargetStars: 1000, processedEventIds: [] }, { eventId: 'm2', outcome: 'win' });
  assert.equal(m2.state.tier, 'mythical_glory');
  const m3 = applyMlbbMatch({ tier: 'mythical_glory', division: null, stars: 99, customTargetStars: 1000, processedEventIds: [] }, { eventId: 'm3', outcome: 'win' });
  assert.equal(m3.state.tier, 'mythical_immortal');
  assert.equal(m3.state.stars, 100);
  const back = applyMlbbMatch(m3.state, { eventId: 'm4', outcome: 'loss' });
  assert.equal(back.state.tier, 'mythical_glory');
  assert.equal(back.state.stars, 99);
}

// 7. Duplicate event ID rejected
{
  const s: MlbbRankState = { tier: 'mythic', division: null, stars: 10, customTargetStars: 100, processedEventIds: ['dup1'] };
  const r = applyMlbbMatch(s, { eventId: 'dup1', outcome: 'win' });
  assert.equal(r.duplicateIgnored, true);
  assert.equal(r.state.stars, 10);
}

// 8. Progress calculation
{
  const p = calculateMlbbProgress({ tier: 'master', division: 'I', stars: 3, customTargetStars: 100, processedEventIds: [] });
  assert.equal(p.remainingStars, 1);
  assert.equal(p.nextRankLabel, 'Grandmaster V');
  assert.equal(p.progressPercent, 75);
}

console.log('MLBB progression tests passed: 8/8');
