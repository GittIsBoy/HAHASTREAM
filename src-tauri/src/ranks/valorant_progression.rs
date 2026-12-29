use serde::{Deserialize, Serialize};
use super::valorant_config::{
    ValorantRank, ValorantRegion, DEMOTION_MIN_RR, PROMOTION_MIN_RR, RANK_SEQUENCE,
    STANDARD_PROMOTION_RR,
};
use super::valorant_shields::{consume_shield, grants_shields, SHIELDS_ON_TIER_1_ENTRY};
use super::valorant_thresholds::thresholds_for;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ValorantRankState {
    pub rank: ValorantRank,
    pub tier: Option<u8>,
    pub rr: u32,
    pub rank_shields: u8,
    pub region: ValorantRegion,
    pub leaderboard_position: Option<u32>,
    pub act_number: u8,
    pub placement_played: u8,
    pub placement_required: u8,
    pub processed_event_ids: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ValorantMatchInput {
    pub event_id: String,
    pub rr_delta: i32,
    pub double_promotion: bool,
    pub leaderboard_position: Option<u32>,
}

pub fn is_radiant_eligible(state: &ValorantRankState) -> bool {
    let th = thresholds_for(state.region);
    state.rr >= th.radiant_min_rr
        && matches!(state.leaderboard_position, Some(pos) if pos >= 1 && pos <= th.radiant_top_n)
}

pub fn apply_match(current: &ValorantRankState, input: &ValorantMatchInput) -> ValorantRankState {
    if current.processed_event_ids.iter().any(|id| id == &input.event_id) {
        return current.clone();
    }

    let mut next = current.clone();
    if let Some(pos) = input.leaderboard_position {
        next.leaderboard_position = Some(pos);
    }

    if next.rank == ValorantRank::Unranked {
        next.placement_played = (next.placement_played + 1).min(next.placement_required);
        next.processed_event_ids.push(input.event_id.clone());
        return next;
    }

    if matches!(next.rank, ValorantRank::Immortal | ValorantRank::Radiant) {
        if input.rr_delta < 0 && next.rr == 0 && next.rank == ValorantRank::Immortal && next.tier == Some(1) {
            let (used, rem) = consume_shield(next.rank, next.tier, next.rank_shields);
            if used {
                next.rank_shields = rem;
            } else {
                next.rank = ValorantRank::Ascendant;
                next.tier = Some(3);
                next.rr = DEMOTION_MIN_RR;
            }
        } else {
            next.rr = (next.rr as i32 + input.rr_delta).max(0) as u32;
            let th = thresholds_for(next.region);
            if is_radiant_eligible(&next) {
                next.rank = ValorantRank::Radiant;
                next.tier = None;
                next.rank_shields = 0;
            } else {
                next.rank = ValorantRank::Immortal;
                next.tier = Some(if next.rr >= th.immortal_3_rr { 3 } else if next.rr >= th.immortal_2_rr { 2 } else { 1 });
            }
        }
        next.processed_event_ids.push(input.event_id.clone());
        return next;
    }

    let tier = next.tier.unwrap_or(1);
    if input.rr_delta > 0 || input.double_promotion {
        let candidate = next.rr.saturating_add(input.rr_delta.max(0) as u32);
        if candidate >= STANDARD_PROMOTION_RR || input.double_promotion {
            let steps = if input.double_promotion { 2 } else { 1 };
            let mut r = next.rank;
            let mut t = tier;
            for _ in 0..steps {
                if r == ValorantRank::Immortal { break; }
                if t < 3 {
                    t += 1;
                } else {
                    let idx = RANK_SEQUENCE.iter().position(|x| *x == r).unwrap_or(0);
                    r = RANK_SEQUENCE[(idx + 1).min(RANK_SEQUENCE.len() - 2)];
                    t = 1;
                }
            }
            next.rank = r;
            next.tier = Some(t);
            next.rr = if candidate >= STANDARD_PROMOTION_RR {
                (candidate - STANDARD_PROMOTION_RR).max(PROMOTION_MIN_RR)
            } else {
                PROMOTION_MIN_RR
            };
            next.rank_shields = if grants_shields(r, Some(t)) { SHIELDS_ON_TIER_1_ENTRY } else { 0 };
        } else {
            next.rr = candidate;
        }
    } else if input.rr_delta < 0 {
        let loss = input.rr_delta.unsigned_abs();
        if next.rr > 0 {
            next.rr = next.rr.saturating_sub(loss);
        } else {
            let (used, rem) = consume_shield(next.rank, Some(tier), next.rank_shields);
            if used {
                next.rank_shields = rem;
            } else if tier > 1 {
                next.tier = Some(tier - 1);
                next.rr = DEMOTION_MIN_RR;
            } else if let Some(idx) = RANK_SEQUENCE.iter().position(|x| *x == next.rank) {
                if idx > 0 {
                    next.rank = RANK_SEQUENCE[idx - 1];
                    next.tier = Some(3);
                    next.rr = DEMOTION_MIN_RR;
                }
            }
        }
    }

    next.processed_event_ids.push(input.event_id.clone());
    next
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn radiant_requires_rr_and_top_500() {
        let s = ValorantRankState {
            rank: ValorantRank::Immortal,
            tier: Some(3),
            rr: 350,
            rank_shields: 0,
            region: ValorantRegion::AP,
            leaderboard_position: Some(620),
            act_number: 2,
            placement_played: 1,
            placement_required: 1,
            processed_event_ids: vec![],
        };
        assert!(!is_radiant_eligible(&s));
        let mut s2 = s.clone();
        s2.leaderboard_position = Some(420);
        assert!(is_radiant_eligible(&s2));
    }

    #[test]
    fn shield_protects_before_demotion() {
        let s = ValorantRankState {
            rank: ValorantRank::Gold,
            tier: Some(1),
            rr: 0,
            rank_shields: 2,
            region: ValorantRegion::AP,
            leaderboard_position: None,
            act_number: 2,
            placement_played: 1,
            placement_required: 1,
            processed_event_ids: vec![],
        };
        let a = apply_match(&s, &ValorantMatchInput { event_id: "1".into(), rr_delta: -18, double_promotion: false, leaderboard_position: None });
        assert_eq!(a.rank, ValorantRank::Gold);
        assert_eq!(a.rank_shields, 1);
    }
}
