use super::valorant_config::ValorantRegion;

pub struct RegionalThreshold {
    pub immortal_1_entry_rr: u32,
    pub immortal_2_rr: u32,
    pub immortal_3_rr: u32,
    pub radiant_min_rr: u32,
    pub radiant_top_n: u32,
}

pub fn thresholds_for(region: ValorantRegion) -> RegionalThreshold {
    match region {
        ValorantRegion::AP => RegionalThreshold { immortal_1_entry_rr: 10, immortal_2_rr: 100, immortal_3_rr: 200, radiant_min_rr: 300, radiant_top_n: 500 },
        ValorantRegion::NA => RegionalThreshold { immortal_1_entry_rr: 10, immortal_2_rr: 90, immortal_3_rr: 200, radiant_min_rr: 450, radiant_top_n: 500 },
        ValorantRegion::EU => RegionalThreshold { immortal_1_entry_rr: 10, immortal_2_rr: 90, immortal_3_rr: 200, radiant_min_rr: 500, radiant_top_n: 500 },
        ValorantRegion::KR | ValorantRegion::LATAM | ValorantRegion::BR => {
            RegionalThreshold { immortal_1_entry_rr: 10, immortal_2_rr: 90, immortal_3_rr: 200, radiant_min_rr: 350, radiant_top_n: 500 }
        }
    }
}
