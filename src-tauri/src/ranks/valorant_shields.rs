use super::valorant_config::ValorantRank;

pub const SHIELDS_ON_TIER_1_ENTRY: u8 = 2;

pub fn grants_shields(rank: ValorantRank, tier: Option<u8>) -> bool {
    tier == Some(1)
        && !matches!(rank, ValorantRank::Unranked | ValorantRank::Iron | ValorantRank::Radiant)
}

pub fn consume_shield(rank: ValorantRank, tier: Option<u8>, shields: u8) -> (bool, u8) {
    if grants_shields(rank, tier) && shields > 0 {
        (true, shields - 1)
    } else {
        (false, shields)
    }
}
