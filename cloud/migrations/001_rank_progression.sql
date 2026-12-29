-- HAHASTREAM Cloud API — MySQL 8 Rank Progression Migration
-- No SQLite. Desktop client never connects directly to MySQL;
-- all writes go through the authenticated Rust Cloud API over HTTPS.

CREATE TABLE IF NOT EXISTS regional_valorant_thresholds (
  region CHAR(8) PRIMARY KEY,
  region_label VARCHAR(48) NOT NULL,
  immortal_1_entry_rr INT NOT NULL DEFAULT 10,
  immortal_2_rr INT NOT NULL DEFAULT 100,
  immortal_3_rr INT NOT NULL DEFAULT 200,
  radiant_min_rr INT NOT NULL DEFAULT 300,
  radiant_top_n INT NOT NULL DEFAULT 500,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO regional_valorant_thresholds
  (region, region_label, immortal_1_entry_rr, immortal_2_rr, immortal_3_rr, radiant_min_rr, radiant_top_n)
VALUES
  ('AP',    'Asia Pacific',  10, 100, 200, 300, 500),
  ('NA',    'North America', 10,  90, 200, 450, 500),
  ('EU',    'Europe',        10,  90, 200, 500, 500),
  ('KR',    'Korea',         10,  90, 200, 350, 500),
  ('LATAM', 'Latin America', 10,  90, 200, 350, 500),
  ('BR',    'Brazil',        10,  90, 200, 350, 500)
ON DUPLICATE KEY UPDATE updated_at = CURRENT_TIMESTAMP;

CREATE TABLE IF NOT EXISTS mlbb_rank_states (
  account_id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  tier ENUM(
    'warrior','elite','master','grandmaster','epic','legend',
    'mythic','mythical_honor','mythical_glory','mythical_immortal'
  ) NOT NULL DEFAULT 'warrior',
  division ENUM('V','IV','III','II','I') NULL,
  stars INT UNSIGNED NOT NULL DEFAULT 0,
  custom_target_stars INT UNSIGNED NOT NULL DEFAULT 1000,
  wins INT UNSIGNED NOT NULL DEFAULT 0,
  losses INT UNSIGNED NOT NULL DEFAULT 0,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_mlbb_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS valorant_rank_states (
  account_id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  region CHAR(8) NOT NULL DEFAULT 'AP',
  rank_id ENUM(
    'unranked','iron','bronze','silver','gold','platinum',
    'diamond','ascendant','immortal','radiant'
  ) NOT NULL DEFAULT 'unranked',
  tier TINYINT UNSIGNED NULL,
  rr INT UNSIGNED NOT NULL DEFAULT 0,
  rank_shields TINYINT UNSIGNED NOT NULL DEFAULT 0,
  leaderboard_position INT UNSIGNED NULL,
  act_number INT UNSIGNED NOT NULL DEFAULT 1,
  placement_played TINYINT UNSIGNED NOT NULL DEFAULT 0,
  placement_required TINYINT UNSIGNED NOT NULL DEFAULT 5,
  wins INT UNSIGNED NOT NULL DEFAULT 0,
  losses INT UNSIGNED NOT NULL DEFAULT 0,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_val_user (user_id),
  CONSTRAINT fk_val_region FOREIGN KEY (region) REFERENCES regional_valorant_thresholds(region)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS rank_match_events (
  event_id VARCHAR(96) PRIMARY KEY, -- Client-generated idempotency key
  user_id VARCHAR(64) NOT NULL,
  account_id VARCHAR(64) NOT NULL,
  game_type ENUM('mlbb','valorant') NOT NULL,
  outcome ENUM('win','loss','draw') NOT NULL,
  delta_applied INT NOT NULL DEFAULT 0,
  source ENUM('manual','ocr','correction') NOT NULL DEFAULT 'manual',
  star_protection_used TINYINT(1) NOT NULL DEFAULT 0,
  star_raising_bonus TINYINT UNSIGNED NOT NULL DEFAULT 0,
  double_promotion TINYINT(1) NOT NULL DEFAULT 0,
  note VARCHAR(160) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_rank_events_account_time (account_id, created_at DESC),
  INDEX idx_rank_events_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS game_overlay_profiles (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  game_type ENUM('mlbb','valorant') NOT NULL,
  profile_name VARCHAR(80) NOT NULL,
  preset VARCHAR(32) NOT NULL DEFAULT 'rank-goal',
  config_json JSON NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_game_overlay (user_id, game_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
