pub mod license;
pub mod ranks;
pub mod sync;

use std::collections::HashMap;
use std::net::SocketAddr;
use std::sync::{
    atomic::{AtomicUsize, Ordering},
    Arc,
};

use axum::{
    body::Body,
    extract::{
        ws::{Message, WebSocket, WebSocketUpgrade},
        Query, State,
    },
    http::{header, StatusCode, Uri},
    response::{IntoResponse, Response},
    routing::get,
    Json, Router,
};
use chrono::Utc;
use futures_util::{SinkExt, StreamExt};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use tokio::sync::{broadcast, RwLock};
use uuid::Uuid;

const BIND_HOST: &str = "127.0.0.1";
const OVERLAY_PORT: u16 = 47821;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ServerStatus {
    pub mode: String,
    pub running: bool,
    pub bind_host: String,
    pub port: u16,
    pub token: String,
    pub connected_clients: usize,
}

#[derive(Debug, Clone, Serialize)]
pub struct TokenResponse {
    pub token: String,
}

struct OverlayCoreState {
    running: RwLock<bool>,
    token: RwLock<String>,
    latest_snapshots: RwLock<HashMap<String, Value>>,
    connected_clients: AtomicUsize,
    tx: broadcast::Sender<String>,
    app_handle: RwLock<Option<tauri::AppHandle>>,
}

impl OverlayCoreState {
    fn new() -> Self {
        let (tx, _) = broadcast::channel(64);
        Self {
            running: RwLock::new(true),
            token: RwLock::new(generate_token()),
            latest_snapshots: RwLock::new(HashMap::new()),
            connected_clients: AtomicUsize::new(0),
            tx,
            app_handle: RwLock::new(None),
        }
    }

    async fn is_valid_token(&self, candidate: Option<&str>) -> bool {
        let Some(candidate) = candidate else {
            return false;
        };
        let active = self.token.read().await;
        !active.is_empty() && candidate == active.as_str()
    }
}

fn generate_token() -> String {
    Uuid::new_v4().simple().to_string()[..16].to_string()
}

#[derive(Deserialize)]
struct OverlayQuery {
    token: Option<String>,
    game: Option<String>,
}

async fn http_health(State(state): State<Arc<OverlayCoreState>>) -> impl IntoResponse {
    Json(serde_json::json!({
        "ok": true,
        "running": *state.running.read().await,
        "bindHost": BIND_HOST,
        "port": OVERLAY_PORT,
        "connectedClients": state.connected_clients.load(Ordering::Relaxed),
    }))
}

async fn http_overlay_state(
    State(state): State<Arc<OverlayCoreState>>,
    Query(query): Query<HashMap<String, String>>,
) -> impl IntoResponse {
    if !*state.running.read().await {
        return (
            StatusCode::SERVICE_UNAVAILABLE,
            Json(serde_json::json!({ "error": "Local overlay server is stopped" })),
        );
    }

    if !state.is_valid_token(query.get("token").map(String::as_str)).await {
        return (
            StatusCode::UNAUTHORIZED,
            Json(serde_json::json!({ "error": "Invalid or revoked overlay token" })),
        );
    }

    let snaps = state.latest_snapshots.read().await;
    let snapshot = if let Some(game) = query.get("game") {
        snaps.get(game).cloned()
    } else {
        snaps
            .get("mlbb")
            .or_else(|| snaps.get("valorant"))
            .or_else(|| snaps.values().next())
            .cloned()
    };

    match snapshot {
        Some(payload) => (
            StatusCode::OK,
            Json(serde_json::json!({
                "type": "state_update",
                "payload": payload,
                "sentAt": Utc::now().to_rfc3339(),
            })),
        ),
        None => (
            StatusCode::NOT_FOUND,
            Json(serde_json::json!({ "error": "No overlay state published yet" })),
        ),
    }
}

async fn ws_overlay_handler(
    ws: WebSocketUpgrade,
    State(state): State<Arc<OverlayCoreState>>,
    Query(query): Query<OverlayQuery>,
) -> impl IntoResponse {
    if !*state.running.read().await {
        return StatusCode::SERVICE_UNAVAILABLE.into_response();
    }

    if !state.is_valid_token(query.token.as_deref()).await {
        return StatusCode::UNAUTHORIZED.into_response();
    }

    let game_filter = query
        .game
        .filter(|g| g == "mlbb" || g == "valorant");
    ws.on_upgrade(move |socket| handle_overlay_socket(socket, state, game_filter))
}

async fn handle_overlay_socket(
    socket: WebSocket,
    state: Arc<OverlayCoreState>,
    game_filter: Option<String>,
) {
    state.connected_clients.fetch_add(1, Ordering::Relaxed);
    let (mut sender, mut receiver) = socket.split();
    let mut rx = state.tx.subscribe();

    {
        let snaps = state.latest_snapshots.read().await;
        let to_send: Vec<Value> = if let Some(ref g) = game_filter {
            snaps.get(g).cloned().into_iter().collect()
        } else {
            snaps.values().cloned().collect()
        };
        for snapshot in to_send {
            let initial = serde_json::json!({
                "type": "state_update",
                "payload": snapshot,
                "sentAt": Utc::now().to_rfc3339(),
            });
            let _ = sender.send(Message::Text(initial.to_string().into())).await;
        }
    }

    let send_task = tokio::spawn(async move {
        while let Ok(msg) = rx.recv().await {
            if let Some(ref g) = game_filter {
                if let Ok(parsed) = serde_json::from_str::<Value>(&msg) {
                    if let Some(msg_game) = parsed
                        .get("payload")
                        .and_then(|p| p.get("gameType"))
                        .and_then(|v| v.as_str())
                    {
                        if msg_game != g.as_str() {
                            continue;
                        }
                    }
                }
            }
            if sender.send(Message::Text(msg.into())).await.is_err() {
                break;
            }
        }
    });

    while let Some(Ok(frame)) = receiver.next().await {
        if matches!(frame, Message::Close(_)) {
            break;
        }
    }

    send_task.abort();
    state.connected_clients.fetch_sub(1, Ordering::Relaxed);
}

#[tauri::command]
async fn get_server_status(state: tauri::State<'_, Arc<OverlayCoreState>>) -> Result<ServerStatus, String> {
    Ok(ServerStatus {
        mode: "tauri-rust".to_string(),
        running: *state.running.read().await,
        bind_host: BIND_HOST.to_string(),
        port: OVERLAY_PORT,
        token: state.token.read().await.clone(),
        connected_clients: state.connected_clients.load(Ordering::Relaxed),
    })
}

#[tauri::command]
async fn set_overlay_server_running(
    state: tauri::State<'_, Arc<OverlayCoreState>>,
    running: bool,
) -> Result<ServerStatus, String> {
    *state.running.write().await = running;
    get_server_status(state).await
}

#[tauri::command]
async fn rotate_overlay_token(
    state: tauri::State<'_, Arc<OverlayCoreState>>,
) -> Result<TokenResponse, String> {
    let next = generate_token();
    *state.token.write().await = next.clone();
    Ok(TokenResponse { token: next })
}

#[tauri::command]
async fn publish_overlay_snapshot(
    state: tauri::State<'_, Arc<OverlayCoreState>>,
    snapshot: Value,
    event_type: Option<String>,
) -> Result<(), String> {
    let key = snapshot
        .get("gameType")
        .and_then(|v| v.as_str())
        .unwrap_or("default")
        .to_string();
    state.latest_snapshots.write().await.insert(key, snapshot.clone());

    if *state.running.read().await {
        let envelope = serde_json::json!({
            "type": event_type.unwrap_or_else(|| "state_update".to_string()),
            "payload": snapshot,
            "sentAt": Utc::now().to_rfc3339(),
        });
        let _ = state.tx.send(envelope.to_string());
    }

    Ok(())
}

fn guess_mime_type(path: &str, fallback: &str) -> String {
    if !fallback.is_empty() && fallback != "application/octet-stream" {
        return fallback.to_string();
    }
    let lower = path.to_ascii_lowercase();
    if lower.ends_with(".html") {
        "text/html; charset=utf-8"
    } else if lower.ends_with(".js") || lower.ends_with(".mjs") {
        "text/javascript; charset=utf-8"
    } else if lower.ends_with(".css") {
        "text/css; charset=utf-8"
    } else if lower.ends_with(".svg") {
        "image/svg+xml"
    } else if lower.ends_with(".png") {
        "image/png"
    } else if lower.ends_with(".webp") {
        "image/webp"
    } else if lower.ends_with(".jpg") || lower.ends_with(".jpeg") {
        "image/jpeg"
    } else if lower.ends_with(".json") {
        "application/json"
    } else if lower.ends_with(".woff2") {
        "font/woff2"
    } else if lower.ends_with(".ico") {
        "image/x-icon"
    } else {
        "application/octet-stream"
    }
    .to_string()
}

async fn serve_embedded_asset(
    State(state): State<Arc<OverlayCoreState>>,
    uri: Uri,
) -> Response {
    let raw_path = uri.path().trim_start_matches('/');
    if raw_path.starts_with("api/") || raw_path.starts_with("ws/") {
        return (
            StatusCode::NOT_FOUND,
            Json(serde_json::json!({ "error": "Not found" })),
        )
            .into_response();
    }

    let handle_guard = state.app_handle.read().await;
    let Some(app) = handle_guard.as_ref() else {
        return (
            StatusCode::SERVICE_UNAVAILABLE,
            "Desktop app handle not ready",
        )
            .into_response();
    };

    let resolver = app.asset_resolver();
    let candidate = if raw_path.is_empty() {
        "index.html".to_string()
    } else {
        raw_path.to_string()
    };

    let is_file_request = candidate.contains('.');
    let asset = resolver.get(candidate.clone()).or_else(|| {
        if !is_file_request {
            resolver.get("index.html".to_string())
        } else {
            None
        }
    });

    match asset {
        Some(asset) => {
            let content_type = if !is_file_request {
                "text/html; charset=utf-8".to_string()
            } else {
                guess_mime_type(&candidate, &asset.mime_type)
            };
            Response::builder()
                .status(StatusCode::OK)
                .header(header::CONTENT_TYPE, content_type)
                .header(header::CACHE_CONTROL, "no-store")
                .body(Body::from(asset.bytes))
                .unwrap_or_else(|_| StatusCode::INTERNAL_SERVER_ERROR.into_response())
        }
        None => (StatusCode::NOT_FOUND, "Asset not found").into_response(),
    }
}

async fn start_loopback_server(state: Arc<OverlayCoreState>) {
    let app = Router::new()
        .route("/health", get(http_health))
        .route("/api/overlay/state", get(http_overlay_state))
        .route("/ws/overlay", get(ws_overlay_handler))
        .fallback(serve_embedded_asset)
        .with_state(state);

    let addr: SocketAddr = format!("{BIND_HOST}:{OVERLAY_PORT}")
        .parse()
        .expect("valid loopback socket address");

    if let Ok(listener) = tokio::net::TcpListener::bind(addr).await {
        let _ = axum::serve(listener, app).await;
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateInfo {
    pub available: bool,
    pub current_version: String,
    pub version: Option<String>,
    pub notes: Option<String>,
    pub date: Option<String>,
}

#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
    let trimmed = url.trim();
    if !trimmed.starts_with("https://") && !trimmed.starts_with("http://") {
        return Err("Hanya URL http/https yang diizinkan.".to_string());
    }

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        std::process::Command::new("rundll32")
            .args(["url.dll,FileProtocolHandler", trimmed])
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
            .map_err(|e| format!("Gagal membuka browser: {e}"))?;
        return Ok(());
    }

    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(trimmed)
            .spawn()
            .map_err(|e| format!("Gagal membuka browser: {e}"))?;
        return Ok(());
    }

    #[cfg(all(unix, not(target_os = "macos")))]
    {
        std::process::Command::new("xdg-open")
            .arg(trimmed)
            .spawn()
            .map_err(|e| format!("Gagal membuka browser: {e}"))?;
        return Ok(());
    }
}

#[tauri::command]
async fn check_for_update(app: tauri::AppHandle) -> Result<UpdateInfo, String> {
    use tauri_plugin_updater::UpdaterExt;

    let current_version = app.package_info().version.to_string();
    let updater = app
        .updater()
        .map_err(|e| format!("Updater init failed: {e}"))?;

    match updater.check().await {
        Ok(Some(update)) => Ok(UpdateInfo {
            available: true,
            current_version,
            version: Some(update.version),
            notes: update.body,
            date: update.date.map(|d| d.to_string()),
        }),
        Ok(None) => Ok(UpdateInfo {
            available: false,
            current_version,
            version: None,
            notes: None,
            date: None,
        }),
        Err(e) => Err(format!("Update check failed: {e}")),
    }
}

#[tauri::command]
async fn install_update(app: tauri::AppHandle) -> Result<(), String> {
    use tauri_plugin_updater::UpdaterExt;

    let updater = app
        .updater()
        .map_err(|e| format!("Updater init failed: {e}"))?;

    let Some(update) = updater
        .check()
        .await
        .map_err(|e| format!("Update check failed: {e}"))?
    else {
        return Ok(());
    };

    update
        .download_and_install(|_chunk, _total| {}, || {})
        .await
        .map_err(|e| format!("Update install failed: {e}"))?;

    app.restart();
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let shared_state = Arc::new(OverlayCoreState::new());
    let server_state = Arc::clone(&shared_state);

    tauri::Builder::default()
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(shared_state)
        .setup(move |app| {
            let handle = app.handle().clone();
            let state_for_setup = Arc::clone(&server_state);
            tauri::async_runtime::spawn(async move {
                *state_for_setup.app_handle.write().await = Some(handle);
                start_loopback_server(state_for_setup).await;
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_server_status,
            set_overlay_server_running,
            rotate_overlay_token,
            publish_overlay_snapshot,
            open_external_url,
            check_for_update,
            install_update,
            license::get_license_status,
            license::activate_license,
            license::clear_license,
            sync::sync_valorant,
            sync::mlbb_request_code,
            sync::mlbb_verify_code,
            sync::mlbb_fetch_sync
        ])
        .run(tauri::generate_context!())
        .expect("error while running HAHASTREAM");
}
