use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum MlbbTier {
    Warrior,
    Elite,
    Master,
    Grandmaster,
    Epic,
    Legend,
    Mythic,
    MythicalHonor,
    MythicalGlory,
    MythicalImmortal,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum MlbbDivision {
    V,
    IV,
    III,
    II,
    I,
}

pub struct MlbbDivisionTierConfig {
    pub tier: MlbbTier,
    pub label: &'static str,
    pub divisions: &'static [MlbbDivision],
    pub stars_per_division: u32,
    pub can_demote_on_loss: bool,
}

pub struct MlbbMythicMilestone {
    pub tier: MlbbTier,
    pub label: &'static str,
    pub min_stars: u32,
    pub next_tier: Option<MlbbTier>,
}

pub const MLBB_DIVISION_TIERS: &[MlbbDivisionTierConfig] = &[
    MlbbDivisionTierConfig {
        tier: MlbbTier::Warrior,
        label: "Warrior",
        divisions: &[MlbbDivision::III, MlbbDivision::II, MlbbDivision::I],
        stars_per_division: 3,
        can_demote_on_loss: false,
    },
    MlbbDivisionTierConfig {
        tier: MlbbTier::Elite,
        label: "Elite",
        divisions: &[MlbbDivision::III, MlbbDivision::II, MlbbDivision::I],
        stars_per_division: 4,
        can_demote_on_loss: true,
    },
    MlbbDivisionTierConfig {
        tier: MlbbTier::Master,
        label: "Master",
        divisions: &[MlbbDivision::IV, MlbbDivision::III, MlbbDivision::II, MlbbDivision::I],
        stars_per_division: 4,
        can_demote_on_loss: true,
    },
    MlbbDivisionTierConfig {
        tier: MlbbTier::Grandmaster,
        label: "Grandmaster",
        divisions: &[MlbbDivision::V, MlbbDivision::IV, MlbbDivision::III, MlbbDivision::II, MlbbDivision::I],
        stars_per_division: 5,
        can_demote_on_loss: true,
    },
    MlbbDivisionTierConfig {
        tier: MlbbTier::Epic,
        label: "Epic",
        divisions: &[MlbbDivision::V, MlbbDivision::IV, MlbbDivision::III, MlbbDivision::II, MlbbDivision::I],
        stars_per_division: 5,
        can_demote_on_loss: true,
    },
    MlbbDivisionTierConfig {
        tier: MlbbTier::Legend,
        label: "Legend",
        divisions: &[MlbbDivision::V, MlbbDivision::IV, MlbbDivision::III, MlbbDivision::II, MlbbDivision::I],
        stars_per_division: 5,
        can_demote_on_loss: true,
    },
];

pub const MLBB_MYTHIC_MILESTONES: &[MlbbMythicMilestone] = &[
    MlbbMythicMilestone { tier: MlbbTier::Mythic, label: "Mythic", min_stars: 0, next_tier: Some(MlbbTier::MythicalHonor) },
    MlbbMythicMilestone { tier: MlbbTier::MythicalHonor, label: "Mythical Honor", min_stars: 25, next_tier: Some(MlbbTier::MythicalGlory) },
    MlbbMythicMilestone { tier: MlbbTier::MythicalGlory, label: "Mythical Glory", min_stars: 50, next_tier: Some(MlbbTier::MythicalImmortal) },
    MlbbMythicMilestone { tier: MlbbTier::MythicalImmortal, label: "Mythical Immortal", min_stars: 100, next_tier: None },
];

pub fn is_mythic(tier: MlbbTier) -> bool {
    matches!(
        tier,
        MlbbTier::Mythic | MlbbTier::MythicalHonor | MlbbTier::MythicalGlory | MlbbTier::MythicalImmortal
    )
}

pub fn resolve_mythic_milestone(stars: u32) -> &'static MlbbMythicMilestone {
    MLBB_MYTHIC_MILESTONES
        .iter()
        .rev()
        .find(|m| stars >= m.min_stars)
        .unwrap_or(&MLBB_MYTHIC_MILESTONES[0])
}
