use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ValorantRank {
    Unranked,
    Iron,
    Bronze,
    Silver,
    Gold,
    Platinum,
    Diamond,
    Ascendant,
    Immortal,
    Radiant,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum ValorantRegion {
    AP,
    NA,
    EU,
    KR,
    LATAM,
    BR,
}

pub const STANDARD_PROMOTION_RR: u32 = 100;
pub const PROMOTION_MIN_RR: u32 = 10;
pub const DEMOTION_MIN_RR: u32 = 70;

pub const RANK_SEQUENCE: &[ValorantRank] = &[
    ValorantRank::Iron,
    ValorantRank::Bronze,
    ValorantRank::Silver,
    ValorantRank::Gold,
    ValorantRank::Platinum,
    ValorantRank::Diamond,
    ValorantRank::Ascendant,
    ValorantRank::Immortal,
    ValorantRank::Radiant,
];
