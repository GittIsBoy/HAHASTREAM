//! Cloud API persistence boundary for rank progression state.
//! The desktop app never connects directly to MySQL; it syncs events
//! to the Rust Cloud API over HTTPS (Product Plan v3 Section 4).

use serde::{Deserialize, Serialize};
use super::mlbb_progression::MlbbRankState;
use super::valorant_progression::ValorantRankState;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "game_type", rename_all = "snake_case")]
pub enum RankSyncPayload {
    Mlbb {
        account_id: String,
        event_id: String,
        state: MlbbRankState,
    },
    Valorant {
        account_id: String,
        event_id: String,
        state: ValorantRankState,
    },
}
