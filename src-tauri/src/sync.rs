use std::time::Duration;

use chrono::Utc;
use reqwest::Client;
use serde::Deserialize;
use serde_json::{json, Value};

const DEFAULT_MLBB_API_BASE: &str = "https://mlbb.bypaxxy.rip/api";
const DEFAULT_VALORANT_PROXY_URL: &str = "https://hahastream-valorant-proxy.sigitwahaba.workers.dev";

fn build_http_client() -> Result<Client, String> {
    Client::builder()
        .timeout(Duration::from_secs(12))
        .user_agent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")
        .build()
        .map_err(|e| format!("HTTP client init failed: {e}"))
}

fn is_allowed_provider_url(raw: &str) -> bool {
    let trimmed = raw.trim();
    if trimmed.starts_with("https://") {
        return true;
    }
    trimmed.starts_with("http://127.0.0.1") || trimmed.starts_with("http://localhost")
}

fn is_rone_arena_base(base: &str) -> bool {
    let lower = base.to_ascii_lowercase();
    lower.contains("://arena.rone.dev") || lower.contains("://arena.fastapicloud.dev")
}

fn is_mlbb_profile_fetcher_base(base: &str) -> bool {
    let lower = base.to_ascii_lowercase();
    lower == "https://mlbb.bypaxxy.rip" || lower.starts_with("https://mlbb.bypaxxy.rip/")
}

fn provider_api_root(base: &str) -> String {
    let clean = base.trim_end_matches('/');
    if clean.ends_with("/api") {
        clean.to_string()
    } else {
        format!("{clean}/api")
    }
}

fn profile_fetcher_rank_level(payload: &Value) -> Result<i64, String> {
    let rank_level = payload
        .get("data")
        .and_then(|data| data.get("rankLevel"))
        .and_then(Value::as_i64)
        .ok_or_else(|| "Provider tidak mengembalikan rankLevel akun.".to_string())?;
    if rank_level < 1 {
        return Err("Provider mengembalikan rankLevel yang tidak valid.".to_string());
    }
    Ok(rank_level)
}

fn parse_valorant_tier(patched: &str) -> (&'static str, Option<u8>) {
    let clean = patched.trim().to_ascii_lowercase();
    if clean.is_empty() || clean == "unranked" {
        return ("unranked", None);
    }
    if clean == "radiant" {
        return ("radiant", None);
    }
    let mut parts = clean.split_whitespace();
    let rank_part = parts.next().unwrap_or("");
    let tier_part = parts.next().and_then(|t| t.parse::<u8>().ok());
    let rank = match rank_part {
        "iron" => "iron",
        "bronze" => "bronze",
        "silver" => "silver",
        "gold" => "gold",
        "platinum" => "platinum",
        "diamond" => "diamond",
        "ascendant" => "ascendant",
        "immortal" => "immortal",
        _ => return ("unranked", None),
    };
    match tier_part {
        Some(t @ 1..=3) => (rank, Some(t)),
        _ => ("unranked", None),
    }
}

fn map_mlbb_rank_level(raw_level: i64) -> (&'static str, Option<&'static str>, i64) {
    let level = raw_level.max(1);
    if level >= 136 {
        let stars = level - 136;
        let tier = if stars >= 100 {
            "mythical_immortal"
        } else if stars >= 50 {
            "mythical_glory"
        } else if stars >= 25 {
            "mythical_honor"
        } else {
            "mythic"
        };
        return (tier, None, stars);
    }

    let ranges: &[(&str, &str, i64, i64)] = &[
        ("warrior", "III", 1, 4),
        ("warrior", "II", 5, 7),
        ("warrior", "I", 8, 10),
        ("elite", "III", 11, 15),
        ("elite", "II", 16, 20),
        ("elite", "I", 21, 25),
        ("master", "IV", 26, 30),
        ("master", "III", 31, 35),
        ("master", "II", 36, 40),
        ("master", "I", 41, 45),
        ("grandmaster", "V", 46, 51),
        ("grandmaster", "IV", 52, 57),
        ("grandmaster", "III", 58, 63),
        ("grandmaster", "II", 64, 69),
        ("grandmaster", "I", 70, 75),
        ("epic", "V", 76, 81),
        ("epic", "IV", 82, 87),
        ("epic", "III", 88, 93),
        ("epic", "II", 94, 99),
        ("epic", "I", 100, 105),
        ("legend", "V", 106, 111),
        ("legend", "IV", 112, 117),
        ("legend", "III", 118, 123),
        ("legend", "II", 124, 129),
        ("legend", "I", 130, 135),
    ];

    for (tier, division, start, end) in ranges {
        if level >= *start && level <= *end {
            return (tier, Some(division), (level - *start).max(0));
        }
    }

    ("warrior", Some("III"), 0)
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ValorantSyncParams {
    pub name: String,
    pub tag: String,
    pub region: String,
    pub api_key: String,
    pub custom_base_url: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MlbbOtpRequestParams {
    pub provider_base_url: Option<String>,
    pub user_id: String,
    pub server_id: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MlbbOtpVerifyParams {
    pub provider_base_url: Option<String>,
    pub user_id: String,
    pub server_id: String,
    pub code: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MlbbFetchParams {
    pub provider_base_url: Option<String>,
    pub user_id: String,
    pub server_id: String,
    pub session_token: Option<String>,
}

#[tauri::command]
pub async fn sync_valorant(
    app: tauri::AppHandle,
    params: ValorantSyncParams,
) -> Result<Value, String> {
    if let Err(msg) = crate::license::require_active_license(&app) {
        return Ok(json!({ "ok": false, "code": "LICENSE_LOCKED", "error": msg }));
    }
    let name = params.name.trim();
    let tag = params.tag.trim().trim_start_matches('#');
    let region = params.region.trim().to_ascii_lowercase();
    let env_key = std::env::var("HENRIKDEV_API_KEY").unwrap_or_default();
    let api_key = if params.api_key.trim().is_empty() {
        env_key.trim()
    } else {
        params.api_key.trim()
    };
    let raw_custom_base = params
        .custom_base_url
        .as_deref()
        .unwrap_or("")
        .trim()
        .trim_end_matches('/');
    let custom_base = if !raw_custom_base.is_empty() {
        raw_custom_base
    } else if api_key.is_empty() {
        DEFAULT_VALORANT_PROXY_URL
    } else {
        ""
    };

    if name.is_empty() || tag.is_empty() {
        return Ok(json!({ "ok": false, "error": "Riot Name dan Tag wajib diisi." }));
    }

    let client = build_http_client()?;

    if !custom_base.is_empty() {
        if !is_allowed_provider_url(custom_base) {
            return Ok(json!({
                "ok": false,
                "error": "Custom Proxy URL harus memakai https:// (atau http://127.0.0.1)."
            }));
        }
        let target = format!("{custom_base}/valorant/mmr");
        let mut req = client
            .get(&target)
            .query(&[("region", region.as_str()), ("name", name), ("tag", tag)])
            .header("Accept", "application/json");
        if !api_key.is_empty() {
            req = req.header("Authorization", api_key);
        }
        let resp = match req.send().await {
            Ok(r) => r,
            Err(e) => {
                return Ok(json!({
                    "ok": false,
                    "error": format!("Koneksi custom proxy gagal: {e}")
                }))
            }
        };
        let status = resp.status();
        let data: Value = resp.json().await.unwrap_or_else(|_| json!({}));
        if !status.is_success() {
            let msg = data
                .get("error")
                .or_else(|| data.get("message"))
                .and_then(|v| v.as_str())
                .map(str::to_string)
                .unwrap_or_else(|| format!("Proxy mengembalikan HTTP {}", status.as_u16()));
            return Ok(json!({ "ok": false, "error": msg }));
        }
        let mut out = data.as_object().cloned().unwrap_or_default();
        out.insert("ok".to_string(), json!(true));
        out.insert("source".to_string(), json!("custom-proxy"));
        out.insert("fetchedAt".to_string(), json!(Utc::now().to_rfc3339()));
        return Ok(Value::Object(out));
    }

    if api_key.is_empty() {
        return Ok(json!({
            "ok": false,
            "code": "NO_API_KEY",
            "error": "API Key Valorant (BYOK) belum diisi. Masukkan API key kamu atau gunakan Custom Proxy URL."
        }));
    }

    let safe_region = match region.as_str() {
        "ap" | "na" | "eu" | "kr" | "latam" | "br" => region.as_str(),
        _ => "ap",
    };

    let mut url = reqwest::Url::parse("https://api.henrikdev.xyz/valorant/v2/mmr")
        .map_err(|e| e.to_string())?;
    {
        let mut segs = url
            .path_segments_mut()
            .map_err(|_| "Invalid HenrikDev URL".to_string())?;
        segs.push(safe_region).push(name).push(tag);
    }

    let resp = match client
        .get(url)
        .header("Authorization", api_key)
        .header("Accept", "application/json")
        .send()
        .await
    {
        Ok(r) => r,
        Err(e) => {
            return Ok(json!({
                "ok": false,
                "error": format!("Koneksi sync Valorant gagal: {e}")
            }))
        }
    };

    let status = resp.status();
    let retry_after = resp
        .headers()
        .get("retry-after")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("60")
        .to_string();
    let data: Value = resp.json().await.unwrap_or_else(|_| json!({}));

    if status.as_u16() == 429 {
        return Ok(json!({
            "ok": false,
            "code": "RATE_LIMITED",
            "retryAfterSec": retry_after.parse::<u64>().unwrap_or(60),
            "error": format!("Kena limit API (30 req/menit). Tunggu sekitar {retry_after} detik lalu coba lagi.")
        }));
    }

    let Some(cur) = data.get("data").and_then(|d| d.get("current_data")) else {
        let api_msg = data
            .get("errors")
            .and_then(|e| e.as_array())
            .and_then(|a| a.first())
            .and_then(|item| item.get("message"))
            .or_else(|| data.get("message"))
            .and_then(|v| v.as_str())
            .map(str::to_string)
            .unwrap_or_else(|| format!("HTTP {}", status.as_u16()));
        return Ok(json!({
            "ok": false,
            "error": format!("Gagal ambil data Valorant: {api_msg}")
        }));
    };

    let raw_tier = cur
        .get("currenttierpatched")
        .and_then(|v| v.as_str())
        .unwrap_or("Unranked");
    let (rank, tier) = parse_valorant_tier(raw_tier);

    let mut wins: Option<u64> = None;
    let mut losses: Option<u64> = None;
    if let Some(seasons) = data
        .get("data")
        .and_then(|d| d.get("by_season"))
        .and_then(|s| s.as_object())
    {
        if let Some(pick) = seasons
            .values()
            .filter(|s| {
                s.get("old").and_then(|v| v.as_bool()) == Some(false)
                    && s.get("number_of_games").and_then(|v| v.as_u64()).is_some()
            })
            .last()
        {
            let w = pick.get("wins").and_then(|v| v.as_u64()).unwrap_or(0);
            let games = pick
                .get("number_of_games")
                .and_then(|v| v.as_u64())
                .unwrap_or(w);
            wins = Some(w);
            losses = Some(games.saturating_sub(w));
        }
    }

    let player_name = data
        .get("data")
        .and_then(|d| d.get("name"))
        .and_then(|v| v.as_str())
        .unwrap_or(name);
    let player_tag = data
        .get("data")
        .and_then(|d| d.get("tag"))
        .and_then(|v| v.as_str())
        .map(|t| format!("#{t}"))
        .unwrap_or_else(|| format!("#{tag}"));

    Ok(json!({
        "ok": true,
        "source": "henrikdev-v2",
        "fetchedAt": Utc::now().to_rfc3339(),
        "playerName": player_name,
        "playerTag": player_tag,
        "rawTier": raw_tier,
        "rank": rank,
        "tier": tier,
        "rr": cur.get("ranking_in_tier").and_then(|v| v.as_i64()).unwrap_or(0).max(0),
        "lastDelta": cur.get("mmr_change_to_last_game").and_then(|v| v.as_i64()).unwrap_or(0),
        "gamesNeeded": cur.get("games_needed_for_rating").and_then(|v| v.as_i64()).unwrap_or(0).max(0),
        "wins": wins,
        "losses": losses,
    }))
}

#[tauri::command]
pub async fn mlbb_request_code(
    app: tauri::AppHandle,
    params: MlbbOtpRequestParams,
) -> Result<Value, String> {
    if let Err(msg) = crate::license::require_active_license(&app) {
        return Ok(json!({ "ok": false, "code": "LICENSE_LOCKED", "error": msg }));
    }
    let base = params
        .provider_base_url
        .as_deref()
        .unwrap_or("")
        .trim()
        .trim_end_matches('/');
    let provider_base = if base.is_empty() {
        DEFAULT_MLBB_API_BASE
    } else {
        base
    };
    let user_id = params.user_id.trim();
    let server_id = params.server_id.trim();

    if user_id.is_empty() || server_id.is_empty() {
        return Ok(json!({ "ok": false, "error": "User ID dan Zone/Server ID wajib diisi." }));
    }
    if !is_allowed_provider_url(provider_base) {
        return Ok(json!({
            "ok": false,
            "error": "Provider URL harus memakai https:// (atau http://127.0.0.1)."
        }));
    }

    let client = build_http_client()?;

    if is_mlbb_profile_fetcher_base(provider_base) {
        let role_id = match user_id.parse::<u64>() {
            Ok(value) if value > 0 => value,
            _ => return Ok(json!({ "ok": false, "error": "User ID harus berupa angka yang valid." })),
        };
        let zone_id = match server_id.parse::<u64>() {
            Ok(value) if value > 0 => value,
            _ => return Ok(json!({ "ok": false, "error": "Zone/Server ID harus berupa angka yang valid." })),
        };
        let api_root = provider_api_root(provider_base);
        let resp = match client
            .post(format!("{api_root}/send-code"))
            .json(&json!({ "roleId": role_id, "zoneId": zone_id }))
            .send()
            .await
        {
            Ok(response) => response,
            Err(error) => {
                return Ok(json!({
                    "ok": false,
                    "error": format!("Gagal hubungi MLBB Profile Fetcher: {error}")
                }))
            }
        };
        let status = resp.status();
        let data: Value = resp.json().await.unwrap_or_else(|_| json!({}));
        if !status.is_success() || data.get("success").and_then(Value::as_bool) != Some(true) {
            let message = data
                .get("error")
                .and_then(Value::as_str)
                .map(str::to_string)
                .unwrap_or_else(|| format!("Provider mengembalikan HTTP {}", status.as_u16()));
            return Ok(json!({ "ok": false, "error": message }));
        }
        return Ok(json!({
            "ok": true,
            "provider": "mlbb-profile-fetcher",
            "expiresInSec": 300,
            "message": "Kode verifikasi dikirim ke Mail in-game Mobile Legends."
        }));
    }

    if is_rone_arena_base(provider_base) {
        let role_id = user_id.parse::<i64>().unwrap_or(0);
        let zone_id = server_id.parse::<i64>().unwrap_or(0);
        let api_root = provider_api_root(provider_base);
        let resp = match client
            .post(format!("{api_root}/user/auth/send-vc"))
            .json(&json!({ "role_id": role_id, "zone_id": zone_id }))
            .send()
            .await
        {
            Ok(r) => r,
            Err(e) => {
                return Ok(json!({
                    "ok": false,
                    "error": format!("Gagal hubungi provider MLBB: {e}")
                }))
            }
        };
        let status = resp.status();
        let data: Value = resp.json().await.unwrap_or_else(|_| json!({}));
        let code_err = data
            .get("code")
            .and_then(|v| v.as_i64())
            .is_some_and(|c| c != 0);
        if !status.is_success() || code_err {
            let msg = data
                .get("msg")
                .or_else(|| data.get("message"))
                .or_else(|| data.get("detail"))
                .and_then(|v| v.as_str())
                .map(str::to_string)
                .unwrap_or_else(|| format!("Gagal kirim kode (HTTP {})", status.as_u16()));
            return Ok(json!({ "ok": false, "error": msg }));
        }
        return Ok(json!({
            "ok": true,
            "provider": "rone-arena",
            "expiresInSec": 300,
            "message": "Kode verifikasi dikirim ke Mail in-game Mobile Legends (berlaku 5 menit)."
        }));
    }

    let resp = match client
        .post(format!("{provider_base}/mlbb/request-code"))
        .json(&json!({ "userId": user_id, "serverId": server_id }))
        .send()
        .await
    {
        Ok(r) => r,
        Err(e) => {
            return Ok(json!({
                "ok": false,
                "error": format!("Gagal hubungi provider MLBB: {e}")
            }))
        }
    };
    let status = resp.status();
    let data: Value = resp.json().await.unwrap_or_else(|_| json!({}));
    if !status.is_success() {
        let msg = data
            .get("error")
            .or_else(|| data.get("message"))
            .and_then(|v| v.as_str())
            .map(str::to_string)
            .unwrap_or_else(|| format!("HTTP {}", status.as_u16()));
        return Ok(json!({ "ok": false, "error": msg }));
    }
    let mut out = data.as_object().cloned().unwrap_or_default();
    out.insert("ok".to_string(), json!(true));
    Ok(Value::Object(out))
}

#[tauri::command]
pub async fn mlbb_verify_code(
    app: tauri::AppHandle,
    params: MlbbOtpVerifyParams,
) -> Result<Value, String> {
    if let Err(msg) = crate::license::require_active_license(&app) {
        return Ok(json!({ "ok": false, "code": "LICENSE_LOCKED", "error": msg }));
    }
    let base = params
        .provider_base_url
        .as_deref()
        .unwrap_or("")
        .trim()
        .trim_end_matches('/');
    let provider_base = if base.is_empty() {
        DEFAULT_MLBB_API_BASE
    } else {
        base
    };
    let user_id = params.user_id.trim();
    let server_id = params.server_id.trim();
    let code = params.code.trim();

    if !is_allowed_provider_url(provider_base) {
        return Ok(json!({ "ok": false, "error": "Provider URL MLBB belum valid." }));
    }
    if code.is_empty() {
        return Ok(json!({ "ok": false, "error": "Kode verifikasi wajib diisi." }));
    }

    let client = build_http_client()?;

    if is_mlbb_profile_fetcher_base(provider_base) {
        let role_id = match user_id.parse::<u64>() {
            Ok(value) if value > 0 => value,
            _ => return Ok(json!({ "ok": false, "error": "User ID harus berupa angka yang valid." })),
        };
        let zone_id = match server_id.parse::<u64>() {
            Ok(value) if value > 0 => value,
            _ => return Ok(json!({ "ok": false, "error": "Zone/Server ID harus berupa angka yang valid." })),
        };
        let api_root = provider_api_root(provider_base);
        let resp = match client
            .post(format!("{api_root}/login"))
            .json(&json!({ "roleId": role_id, "zoneId": zone_id, "vc": code }))
            .send()
            .await
        {
            Ok(response) => response,
            Err(error) => {
                return Ok(json!({
                    "ok": false,
                    "error": format!("Verifikasi MLBB Profile Fetcher gagal: {error}")
                }))
            }
        };
        let status = resp.status();
        let data: Value = resp.json().await.unwrap_or_else(|_| json!({}));
        let session_token = data
            .get("data")
            .and_then(|value| value.get("token"))
            .and_then(Value::as_str)
            .unwrap_or("");
        if !status.is_success()
            || data.get("success").and_then(Value::as_bool) != Some(true)
            || session_token.is_empty()
        {
            let message = data
                .get("error")
                .and_then(Value::as_str)
                .map(str::to_string)
                .unwrap_or_else(|| format!("Provider mengembalikan HTTP {}", status.as_u16()));
            return Ok(json!({ "ok": false, "error": message }));
        }
        return Ok(json!({
            "ok": true,
            "provider": "mlbb-profile-fetcher",
            "sessionToken": session_token
        }));
    }

    if is_rone_arena_base(provider_base) {
        let role_id = user_id.parse::<i64>().unwrap_or(0);
        let zone_id = server_id.parse::<i64>().unwrap_or(0);
        let vc = code.parse::<i64>().unwrap_or(0);
        let api_root = provider_api_root(provider_base);
        let resp = match client
            .post(format!("{api_root}/user/auth/login"))
            .json(&json!({ "role_id": role_id, "zone_id": zone_id, "vc": vc }))
            .send()
            .await
        {
            Ok(r) => r,
            Err(e) => {
                return Ok(json!({
                    "ok": false,
                    "error": format!("Verifikasi provider MLBB gagal: {e}")
                }))
            }
        };
        let status = resp.status();
        let data: Value = resp.json().await.unwrap_or_else(|_| json!({}));
        let jwt = data
            .get("data")
            .and_then(|d| d.get("jwt").or_else(|| d.get("token")))
            .and_then(|v| v.as_str())
            .unwrap_or("");
        let code_err = data
            .get("code")
            .and_then(|v| v.as_i64())
            .is_some_and(|c| c != 0);
        if !status.is_success() || code_err || jwt.is_empty() {
            let msg = data
                .get("msg")
                .or_else(|| data.get("message"))
                .or_else(|| data.get("detail"))
                .and_then(|v| v.as_str())
                .unwrap_or("Kode verifikasi salah atau kedaluwarsa.");
            return Ok(json!({ "ok": false, "error": msg }));
        }
        return Ok(json!({
            "ok": true,
            "provider": "rone-arena",
            "sessionToken": jwt
        }));
    }

    let resp = match client
        .post(format!("{provider_base}/mlbb/verify"))
        .json(&json!({ "userId": user_id, "serverId": server_id, "code": code }))
        .send()
        .await
    {
        Ok(r) => r,
        Err(e) => {
            return Ok(json!({
                "ok": false,
                "error": format!("Verifikasi provider MLBB gagal: {e}")
            }))
        }
    };
    let status = resp.status();
    let data: Value = resp.json().await.unwrap_or_else(|_| json!({}));
    if !status.is_success() {
        let msg = data
            .get("error")
            .or_else(|| data.get("message"))
            .and_then(|v| v.as_str())
            .map(str::to_string)
            .unwrap_or_else(|| format!("HTTP {}", status.as_u16()));
        return Ok(json!({ "ok": false, "error": msg }));
    }
    let mut out = data.as_object().cloned().unwrap_or_default();
    out.insert("ok".to_string(), json!(true));
    Ok(Value::Object(out))
}

#[tauri::command]
pub async fn mlbb_fetch_sync(
    app: tauri::AppHandle,
    params: MlbbFetchParams,
) -> Result<Value, String> {
    if let Err(msg) = crate::license::require_active_license(&app) {
        return Ok(json!({ "ok": false, "code": "LICENSE_LOCKED", "error": msg }));
    }
    let base = params
        .provider_base_url
        .as_deref()
        .unwrap_or("")
        .trim()
        .trim_end_matches('/');
    let provider_base = if base.is_empty() {
        DEFAULT_MLBB_API_BASE
    } else {
        base
    };
    let user_id = params.user_id.trim();
    let server_id = params.server_id.trim();
    let session_token = params.session_token.as_deref().unwrap_or("").trim();

    if !is_allowed_provider_url(provider_base) {
        return Ok(json!({
            "ok": false,
            "error": "Provider URL harus memakai https:// (atau http://127.0.0.1)."
        }));
    }

    let client = build_http_client()?;

    if is_mlbb_profile_fetcher_base(provider_base) {
        if session_token.is_empty() {
            return Ok(json!({
                "ok": false,
                "code": "NO_SESSION",
                "error": "Belum terhubung. Kirim kode verifikasi lalu hubungkan akun MLBB."
            }));
        }
        let api_root = provider_api_root(provider_base);
        let resp = match client
            .post(format!("{api_root}/profile"))
            .json(&json!({ "token": session_token }))
            .send()
            .await
        {
            Ok(response) => response,
            Err(error) => {
                return Ok(json!({
                    "ok": false,
                    "error": format!("Gagal mengambil profil MLBB: {error}")
                }))
            }
        };
        let status = resp.status();
        let data: Value = resp.json().await.unwrap_or_else(|_| json!({}));
        if !status.is_success() || data.get("success").and_then(Value::as_bool) != Some(true) {
            let message = if status.as_u16() == 401 {
                "Sesi Fetcher tidak valid/kedaluwarsa. Klik Lepas lalu Hubungkan kembali.".to_string()
            } else {
                data.get("error")
                    .and_then(Value::as_str)
                    .map(str::to_string)
                    .unwrap_or_else(|| format!("Provider mengembalikan HTTP {}", status.as_u16()))
            };
            return Ok(json!({
                "ok": false,
                "code": if status.as_u16() == 401 { "SESSION_EXPIRED" } else { "PROVIDER_ERROR" },
                "error": message
            }));
        }
        let raw_rank_level = match profile_fetcher_rank_level(&data) {
            Ok(value) => value,
            Err(error) => return Ok(json!({ "ok": false, "error": error })),
        };
        let (tier, division, stars) = map_mlbb_rank_level(raw_rank_level);
        return Ok(json!({
            "ok": true,
            "source": "mlbb-profile-fetcher",
            "fetchedAt": Utc::now().to_rfc3339(),
            "playerName": data.get("data").and_then(|profile| profile.get("name")).and_then(Value::as_str),
            "rawRankLevel": raw_rank_level,
            "tier": tier,
            "division": division,
            "stars": stars,
        }));
    }

    if is_rone_arena_base(provider_base) {
        if session_token.is_empty() {
            return Ok(json!({
                "ok": false,
                "code": "NO_SESSION",
                "error": "Belum terhubung. Klik Kirim kode -> masukkan kode dari Mail in-game -> Hubungkan."
            }));
        }
        let api_root = provider_api_root(provider_base);
        let auth = format!("Bearer {session_token}");

        let info_res = match client
            .get(format!("{api_root}/user/info"))
            .query(&[("lang", "en")])
            .header("Authorization", &auth)
            .header("Accept", "application/json")
            .send()
            .await
        {
            Ok(r) => r,
            Err(e) => {
                return Ok(json!({
                    "ok": false,
                    "error": format!("Gagal tarik data MLBB: {e}")
                }))
            }
        };
        let status = info_res.status();
        let info_json: Value = info_res.json().await.unwrap_or_else(|_| json!({}));
        let code_err = info_json
            .get("code")
            .and_then(|v| v.as_i64())
            .is_some_and(|c| c != 0);
        let Some(info_data) = info_json.get("data") else {
            let msg = info_json
                .get("msg")
                .or_else(|| info_json.get("message"))
                .and_then(|v| v.as_str())
                .map(str::to_string)
                .unwrap_or_else(|| format!("Gagal ambil profil MLBB (HTTP {})", status.as_u16()));
            return Ok(json!({ "ok": false, "error": msg }));
        };
        if !status.is_success() || code_err {
            let msg = info_json
                .get("msg")
                .or_else(|| info_json.get("message"))
                .and_then(|v| v.as_str())
                .map(str::to_string)
                .unwrap_or_else(|| format!("Gagal ambil profil MLBB (HTTP {})", status.as_u16()));
            return Ok(json!({ "ok": false, "error": msg }));
        }

        // Fetch current season W/L from /user/season + /user/matches (res: 1=Win, 0=Loss).
        // Fall back to deprecated overall /user/stats (wc/tc) only if season/matches unavailable.
        let mut wins: Option<i64> = None;
        let mut losses: Option<i64> = None;
        let mut stats_source: Option<&'static str> = None;
        let mut season_id: Option<i64> = None;

        if let Ok(season_res) = client
            .get(format!("{api_root}/user/season"))
            .query(&[("lang", "en")])
            .header("Authorization", &auth)
            .header("Accept", "application/json")
            .send()
            .await
        {
            if season_res.status().is_success() {
                if let Ok(season_json) = season_res.json::<Value>().await {
                    let raw_sids = season_json
                        .get("data")
                        .and_then(|d| d.get("sids"))
                        .and_then(|v| v.as_str())
                        .unwrap_or("");
                    let latest_sid = raw_sids
                        .split(|c: char| c.is_whitespace() || c == ',')
                        .filter_map(|s| s.parse::<i64>().ok())
                        .filter(|n| *n > 0)
                        .max();

                    if let Some(sid) = latest_sid {
                        season_id = Some(sid);
                        let mut s_wins: i64 = 0;
                        let mut s_losses: i64 = 0;
                        let mut cursor: Option<String> = None;
                        let mut has_any_match = false;
                        let mut seen_bids = std::collections::HashSet::<String>::new();

                        for _ in 0..20 {
                            let sid_str = sid.to_string();
                            let mut req = client
                                .get(format!("{api_root}/user/matches"))
                                .query(&[("sid", sid_str.as_str()), ("limit", "50"), ("lang", "en")])
                                .header("Authorization", &auth)
                                .header("Accept", "application/json");
                            if let Some(ref c) = cursor {
                                req = req.query(&[("last_cursor", c.as_str())]);
                            }
                            let Ok(match_res) = req.send().await else {
                                break;
                            };
                            if !match_res.status().is_success() {
                                break;
                            }
                            let Ok(match_json) = match_res.json::<Value>().await else {
                                break;
                            };
                            let Some(items) = match_json
                                .get("data")
                                .and_then(|d| d.get("result"))
                                .and_then(|r| r.as_array())
                            else {
                                break;
                            };
                            if items.is_empty() {
                                break;
                            }
                            for item in items {
                                let bid = item
                                    .get("bid_s")
                                    .and_then(|v| v.as_str())
                                    .map(str::to_string)
                                    .or_else(|| {
                                        item.get("bid")
                                            .and_then(|v| v.as_i64())
                                            .map(|n| n.to_string())
                                    })
                                    .unwrap_or_default();
                                if !bid.is_empty() && !seen_bids.insert(bid) {
                                    continue;
                                }
                                match item.get("res").and_then(|v| v.as_i64()) {
                                    Some(1) => {
                                        s_wins += 1;
                                        has_any_match = true;
                                    }
                                    Some(0) => {
                                        s_losses += 1;
                                        has_any_match = true;
                                    }
                                    _ => {}
                                }
                            }
                            let page_info = match_json.get("data").and_then(|d| d.get("pageInfo"));
                            let has_next = page_info
                                .and_then(|p| p.get("hasNext"))
                                .and_then(|v| v.as_bool())
                                .unwrap_or(false);
                            let next_cursor = page_info
                                .and_then(|p| p.get("nextCursor"))
                                .and_then(|v| {
                                    v.as_str()
                                        .map(str::to_string)
                                        .or_else(|| v.as_i64().map(|n| n.to_string()))
                                })
                                .filter(|s| !s.is_empty());
                            if !has_next || next_cursor.is_none() || next_cursor == cursor {
                                break;
                            }
                            cursor = next_cursor;
                        }

                        if has_any_match {
                            wins = Some(s_wins);
                            losses = Some(s_losses);
                            stats_source = Some("season-matches");
                        }
                    }
                }
            }
        }

        if wins.is_none() || losses.is_none() {
            if let Ok(stats_res) = client
                .get(format!("{api_root}/user/stats"))
                .query(&[("lang", "en")])
                .header("Authorization", &auth)
                .header("Accept", "application/json")
                .send()
                .await
            {
                if stats_res.status().is_success() {
                    if let Ok(stats_json) = stats_res.json::<Value>().await {
                        if let Some(tc) = stats_json
                            .get("data")
                            .and_then(|d| d.get("tc"))
                            .and_then(|v| v.as_i64())
                        {
                            let wc = stats_json
                                .get("data")
                                .and_then(|d| d.get("wc"))
                                .and_then(|v| v.as_i64())
                                .unwrap_or(0)
                                .max(0);
                            let safe_tc = tc.max(wc);
                            wins = Some(wc);
                            losses = Some(safe_tc - wc);
                            stats_source = Some("overall-stats");
                        }
                    }
                }
            }
        }

        let raw_rank_level = info_data
            .get("rank_level")
            .and_then(|v| v.as_i64())
            .unwrap_or(1);
        let (tier, division, stars) = map_mlbb_rank_level(raw_rank_level);

        return Ok(json!({
            "ok": true,
            "source": "rone-arena",
            "fetchedAt": Utc::now().to_rfc3339(),
            "playerName": info_data.get("name").and_then(|v| v.as_str()),
            "rawRankLevel": raw_rank_level,
            "tier": tier,
            "division": division,
            "stars": stars,
            "wins": wins,
            "losses": losses,
            "seasonId": season_id,
            "statsSource": stats_source,
        }));
    }

    let mut req = client
        .get(format!("{provider_base}/mlbb/rank"))
        .query(&[("userId", user_id), ("serverId", server_id)])
        .header("Accept", "application/json");
    if !session_token.is_empty() {
        req = req.header("Authorization", format!("Bearer {session_token}"));
    }
    let resp = match req.send().await {
        Ok(r) => r,
        Err(e) => {
            return Ok(json!({
                "ok": false,
                "error": format!("Gagal tarik data MLBB: {e}")
            }))
        }
    };
    let status = resp.status();
    let data: Value = resp.json().await.unwrap_or_else(|_| json!({}));
    if !status.is_success() {
        let msg = data
            .get("error")
            .or_else(|| data.get("message"))
            .and_then(|v| v.as_str())
            .map(str::to_string)
            .unwrap_or_else(|| format!("Provider MLBB HTTP {}", status.as_u16()));
        return Ok(json!({ "ok": false, "error": msg }));
    }
    let mut out = data.as_object().cloned().unwrap_or_default();
    out.insert("ok".to_string(), json!(true));
    out.insert("fetchedAt".to_string(), json!(Utc::now().to_rfc3339()));
    Ok(Value::Object(out))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn profile_fetcher_rank_level_maps_to_mlbb_stars() {
        let profile = json!({
            "success": true,
            "data": { "rankLevel": 150, "level": 127 }
        });

        let rank_level = profile_fetcher_rank_level(&profile).expect("rankLevel should be present");
        assert_eq!(rank_level, 150);
        assert_eq!(map_mlbb_rank_level(rank_level), ("mythic", None, 14));
    }

    #[test]
    fn profile_fetcher_requires_rank_level() {
        let profile = json!({ "success": true, "data": { "level": 127 } });

        assert!(profile_fetcher_rank_level(&profile).is_err());
    }
}
