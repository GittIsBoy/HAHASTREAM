use serde::{Deserialize, Serialize};
use super::mlbb_config::{
    is_mythic, resolve_mythic_milestone, MlbbDivision, MlbbTier, MLBB_DIVISION_TIERS,
    MLBB_MYTHIC_MILESTONES,
};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MlbbRankState {
    pub tier: MlbbTier,
    pub division: Option<MlbbDivision>,
    pub stars: u32,
    pub custom_target_stars: u32,
    pub processed_event_ids: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MlbbMatchInput {
    pub event_id: String,
    pub win: bool,
    pub star_protection_used: bool,
    pub star_raising_bonus: u32,
    pub star_delta_override: Option<i32>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MlbbProgress {
    pub tier: MlbbTier,
    pub division: Option<MlbbDivision>,
    pub current_stars: u32,
    pub max_stars: u32,
    pub remaining_stars: u32,
    pub next_rank: String,
    pub progress_percent: f32,
}

pub fn calculate_progress(state: &MlbbRankState) -> MlbbProgress {
    if is_mythic(state.tier) {
        let milestone = resolve_mythic_milestone(state.stars);
        if let Some(next_tier) = milestone.next_tier {
            let next_cfg = MLBB_MYTHIC_MILESTONES.iter().find(|m| m.tier == next_tier).unwrap();
            let span = (next_cfg.min_stars - milestone.min_stars).max(1);
            let into = state.stars.saturating_sub(milestone.min_stars);
            return MlbbProgress {
                tier: milestone.tier,
                division: None,
                current_stars: state.stars,
                max_stars: next_cfg.min_stars,
                remaining_stars: next_cfg.min_stars.saturating_sub(state.stars),
                next_rank: next_cfg.label.to_string(),
                progress_percent: ((into as f32 / span as f32) * 100.0).clamp(0.0, 100.0),
            };
        }
        let target = state.custom_target_stars.max(100);
        return MlbbProgress {
            tier: milestone.tier,
            division: None,
            current_stars: state.stars,
            max_stars: target,
            remaining_stars: target.saturating_sub(state.stars),
            next_rank: format!("Target {} Stars", target),
            progress_percent: ((state.stars as f32 / target as f32) * 100.0).clamp(0.0, 100.0),
        };
    }

    let tier_idx = MLBB_DIVISION_TIERS.iter().position(|t| t.tier == state.tier).unwrap_or(0);
    let cfg = &MLBB_DIVISION_TIERS[tier_idx];
    let div = state.division.unwrap_or(cfg.divisions[0]);
    let div_idx = cfg.divisions.iter().position(|d| *d == div).unwrap_or(0);
    let next_rank = if div_idx + 1 < cfg.divisions.len() {
        format!("{} {:?}", cfg.label, cfg.divisions[div_idx + 1])
    } else if tier_idx + 1 < MLBB_DIVISION_TIERS.len() {
        let nt = &MLBB_DIVISION_TIERS[tier_idx + 1];
        format!("{} {:?}", nt.label, nt.divisions[0])
    } else {
        "Mythic".to_string()
    };

    MlbbProgress {
        tier: cfg.tier,
        division: Some(div),
        current_stars: state.stars,
        max_stars: cfg.stars_per_division,
        remaining_stars: cfg.stars_per_division.saturating_sub(state.stars),
        next_rank,
        progress_percent: ((state.stars as f32 / cfg.stars_per_division as f32) * 100.0).clamp(0.0, 100.0),
    }
}

pub fn apply_match(current: &MlbbRankState, input: &MlbbMatchInput) -> MlbbRankState {
    if current.processed_event_ids.iter().any(|id| id == &input.event_id) {
        return current.clone();
    }

    let delta = if let Some(ov) = input.star_delta_override {
        ov
    } else if input.win {
        1 + input.star_raising_bonus as i32
    } else if input.star_protection_used {
        0
    } else {
        -1
    };

    let mut next = current.clone();
    if delta > 0 {
        for _ in 0..delta {
            if is_mythic(next.tier) {
                next.stars = next.stars.saturating_add(1);
                next.tier = resolve_mythic_milestone(next.stars).tier;
                next.division = None;
            } else {
                let tier_idx = MLBB_DIVISION_TIERS.iter().position(|t| t.tier == next.tier).unwrap_or(0);
                let cfg = &MLBB_DIVISION_TIERS[tier_idx];
                next.stars += 1;
                if next.stars >= cfg.stars_per_division {
                    let div = next.division.unwrap_or(cfg.divisions[0]);
                    let div_idx = cfg.divisions.iter().position(|d| *d == div).unwrap_or(0);
                    next.stars = 0;
                    if div_idx + 1 < cfg.divisions.len() {
                        next.division = Some(cfg.divisions[div_idx + 1]);
                    } else if tier_idx + 1 < MLBB_DIVISION_TIERS.len() {
                        let nt = &MLBB_DIVISION_TIERS[tier_idx + 1];
                        next.tier = nt.tier;
                        next.division = Some(nt.divisions[0]);
                    } else {
                        next.tier = MlbbTier::Mythic;
                        next.division = None;
                    }
                }
            }
        }
    } else if delta < 0 {
        for _ in 0..delta.abs() {
            if is_mythic(next.tier) {
                if next.stars > 0 {
                    next.stars -= 1;
                    next.tier = resolve_mythic_milestone(next.stars).tier;
                } else {
                    let legend = MLBB_DIVISION_TIERS.last().unwrap();
                    next.tier = legend.tier;
                    next.division = Some(*legend.divisions.last().unwrap());
                    next.stars = legend.stars_per_division - 1;
                }
            } else {
                let tier_idx = MLBB_DIVISION_TIERS.iter().position(|t| t.tier == next.tier).unwrap_or(0);
                let cfg = &MLBB_DIVISION_TIERS[tier_idx];
                if !cfg.can_demote_on_loss {
                    break;
                }
                if next.stars > 0 {
                    next.stars -= 1;
                } else {
                    let div = next.division.unwrap_or(cfg.divisions[0]);
                    let div_idx = cfg.divisions.iter().position(|d| *d == div).unwrap_or(0);
                    if div_idx > 0 {
                        next.division = Some(cfg.divisions[div_idx - 1]);
                        next.stars = cfg.stars_per_division - 1;
                    } else if tier_idx > 0 {
                        let pt = &MLBB_DIVISION_TIERS[tier_idx - 1];
                        next.tier = pt.tier;
                        next.division = Some(*pt.divisions.last().unwrap());
                        next.stars = pt.stars_per_division - 1;
                    }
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
    fn promotes_warrior_and_protects_losses() {
        let s = MlbbRankState {
            tier: MlbbTier::Warrior,
            division: Some(MlbbDivision::III),
            stars: 2,
            custom_target_stars: 100,
            processed_event_ids: vec![],
        };
        let p = apply_match(&s, &MlbbMatchInput { event_id: "w1".into(), win: true, star_protection_used: false, star_raising_bonus: 0, star_delta_override: None });
        assert_eq!(p.division, Some(MlbbDivision::II));
        assert_eq!(p.stars, 0);

        let floor = apply_match(&s, &MlbbMatchInput { event_id: "l1".into(), win: false, star_protection_used: false, star_raising_bonus: 0, star_delta_override: None });
        assert_eq!(floor.stars, 2);
    }

    #[test]
    fn mythic_milestones_and_idempotency() {
        let s = MlbbRankState {
            tier: MlbbTier::Mythic,
            division: None,
            stars: 24,
            custom_target_stars: 1000,
            processed_event_ids: vec![],
        };
        let honor = apply_match(&s, &MlbbMatchInput { event_id: "m1".into(), win: true, star_protection_used: false, star_raising_bonus: 0, star_delta_override: None });
        assert_eq!(honor.tier, MlbbTier::MythicalHonor);
        let dup = apply_match(&honor, &MlbbMatchInput { event_id: "m1".into(), win: true, star_protection_used: false, star_raising_bonus: 0, star_delta_override: None });
        assert_eq!(dup.stars, 25);
    }
}
