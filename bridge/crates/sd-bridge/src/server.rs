//! Web server of the bridge: the embedded dashboard, the status page, the status API and the
//! WebSocket (`/ws`).

use std::net::SocketAddr;

use axum::Router;
use axum::extract::ws::{Message, WebSocket, WebSocketUpgrade};
use axum::extract::{DefaultBodyLimit, Path};
use axum::extract::{Request, State};
use axum::http::{HeaderMap, StatusCode, Uri, header};
use axum::middleware::{self, Next};
use axum::response::{Html, IntoResponse, Json, Response};
use axum::routing::{get, put};
use std::time::Duration;

use sd_core::protocol::{BridgeStatus, ClientMessage, MIN_TRIGGER_GAP_MS, ServerMessage};
use tokio::net::TcpListener;
use tokio::sync::broadcast::error::RecvError;
use tokio::sync::mpsc;
use tokio::time::Instant;

use crate::hub::Hub;
use crate::screens::{self, StoreError};

/// The built web app (`web/dist`), embedded in release builds and read from disk in debug
/// builds. Empty when the web app was not built: the bridge then serves a placeholder page.
#[derive(rust_embed::Embed)]
#[folder = "../../../web/dist"]
#[allow_missing = true]
struct Assets;

/// What the handlers share.
pub type AppState = Hub;

/// The routes of the bridge.
pub fn router(state: AppState) -> Router {
    // The configuration assistant's routes have their own state: never the game's.
    let assistant = state
        .mcp
        .clone()
        .map_or_else(Router::new, crate::mcp_config::routes);
    Router::new()
        .route("/api/status", get(api_status))
        .route("/status", get(status_page))
        .route("/ws", get(ws_upgrade))
        .route(
            "/api/passphrase",
            axum::routing::post(set_passphrase).layer(DefaultBodyLimit::max(1024)),
        )
        .route(
            "/api/settings",
            get(get_settings)
                .put(put_settings)
                .layer(DefaultBodyLimit::max(16 * 1024)),
        )
        .route(
            "/api/settings/language",
            put(put_language).layer(DefaultBodyLimit::max(256)),
        )
        .route("/api/restart", axum::routing::post(restart))
        .route(
            "/api/overlay",
            get(get_overlay)
                .put(put_overlay)
                .delete(reset_overlay)
                .layer(DefaultBodyLimit::max(crate::overlay_store::MAX_BYTES)),
        )
        .route("/api/overlay/bench", get(get_bench).post(start_bench))
        .route(
            "/api/playtime",
            get(get_playtime)
                .put(put_playtime)
                .layer(DefaultBodyLimit::max(1024)),
        )
        .route(
            "/api/playtime/import",
            axum::routing::post(import_playtime).layer(DefaultBodyLimit::max(1024)),
        )
        .route(
            "/api/playtime/reset",
            axum::routing::post(reset_playtime).layer(DefaultBodyLimit::max(1024)),
        )
        .route(
            "/api/export",
            axum::routing::post(export_data).layer(DefaultBodyLimit::max(1024)),
        )
        .route(
            "/api/import/preview",
            axum::routing::post(import_preview)
                .layer(DefaultBodyLimit::max(crate::importer::MAX_BYTES + 4096)),
        )
        .route(
            "/api/import",
            axum::routing::post(import_data)
                .layer(DefaultBodyLimit::max(crate::importer::MAX_BYTES + 4096)),
        )
        .route("/api/import/backup", get(import_backup))
        .route(
            "/api/import/undo",
            axum::routing::post(import_undo).layer(DefaultBodyLimit::max(1024)),
        )
        .route("/api/screens", get(list_screens))
        .route(
            "/api/screens/{id}",
            put(put_screen)
                .delete(delete_screen)
                .layer(DefaultBodyLimit::max(screens::MAX_BYTES)),
        )
        .fallback(get(asset))
        .with_state(state.clone())
        .merge(assistant)
        .layer(middleware::from_fn_with_state(state, guard_host))
}

/// Binds the listener. Fails when the port is taken.
pub async fn bind(addr: SocketAddr) -> std::io::Result<TcpListener> {
    TcpListener::bind(addr).await
}

/// Serves until `shutdown` completes.
pub async fn serve(
    listener: TcpListener,
    state: AppState,
    shutdown: impl Future<Output = ()> + Send + 'static,
) -> std::io::Result<()> {
    axum::serve(
        listener,
        router(state).into_make_service_with_connect_info::<SocketAddr>(),
    )
    .with_graceful_shutdown(shutdown)
    .await
}

/// Without `--lan`, only answers requests addressed to the loopback by name or address, so that a
/// web page cannot reach the bridge through DNS rebinding.
async fn guard_host(State(hub): State<AppState>, request: Request, next: Next) -> Response {
    let lan = hub.status.borrow().lan;
    if !lan && !host_is_loopback(request.headers()) {
        return (StatusCode::FORBIDDEN, "StarDashboard : hôte refusé").into_response();
    }
    next.run(request).await
}

/// Host name of a `Host` or `Origin` value, without scheme, port nor brackets.
fn host_name(value: &str) -> &str {
    let value = value.split_once("://").map_or(value, |(_, rest)| rest);
    let value = value.split('/').next().unwrap_or_default();
    if let Some(rest) = value.strip_prefix('[') {
        return rest.split(']').next().unwrap_or_default();
    }
    value.rsplit_once(':').map_or(value, |(host, _)| host)
}

fn host_is_loopback(headers: &HeaderMap) -> bool {
    headers
        .get(header::HOST)
        .and_then(|value| value.to_str().ok())
        .map(host_name)
        .is_some_and(|host| {
            host.eq_ignore_ascii_case("localhost")
                || host
                    .parse::<std::net::IpAddr>()
                    .is_ok_and(|ip| ip.is_loopback())
        })
}

/// A browser always sends `Origin` on a WebSocket handshake: it must be the dashboard itself, so
/// that another web site open in the browser cannot read the telemetry.
pub(crate) fn same_origin(headers: &HeaderMap) -> bool {
    let header = |name| headers.get(name).and_then(|value| value.to_str().ok());
    match (header(header::ORIGIN), header(header::HOST)) {
        (None, _) => true,
        (Some(origin), Some(host)) => {
            let origin = origin.split_once("://").map_or(origin, |(_, rest)| rest);
            origin.eq_ignore_ascii_case(host)
        }
        (Some(_), None) => false,
    }
}

/// Whether the request comes from this PC (a loopback address). Only this PC may change the
/// settings or restart the bridge: with the local network open, a tablet sees them but cannot
/// change them. Without the peer address (never the case when served), the answer is no.
pub struct FromThisPc(pub bool);

impl<S: Send + Sync> axum::extract::FromRequestParts<S> for FromThisPc {
    type Rejection = std::convert::Infallible;

    async fn from_request_parts(
        parts: &mut axum::http::request::Parts,
        _state: &S,
    ) -> Result<Self, Self::Rejection> {
        let peer = parts
            .extensions
            .get::<axum::extract::ConnectInfo<SocketAddr>>()
            .map(|info| info.0.ip());
        Ok(Self(peer.is_some_and(|ip| {
            ip.is_loopback() || ip.to_canonical().is_loopback()
        })))
    }
}

const ONLY_FROM_THIS_PC: &str = "réglable seulement depuis le PC où tourne StarDashboard";

#[derive(serde::Deserialize)]
struct PassphraseBody {
    passphrase: String,
    /// Keep it on this PC (encrypted for this Windows user); otherwise a kept one is forgotten.
    #[serde(default)]
    remember: bool,
}

/// The passphrase typed in the dashboard: checked, then given to the bridge, which restarts to use
/// it. Only from the dashboard itself. The passphrase is never logged.
async fn set_passphrase(
    State(hub): State<AppState>,
    headers: HeaderMap,
    body: axum::body::Bytes,
) -> Response {
    if !same_origin(&headers) {
        return errors(StatusCode::FORBIDDEN, "origine refusée");
    }
    let Some(take) = hub.on_passphrase.clone() else {
        return errors(
            StatusCode::CONFLICT,
            "la passphrase ne se change pas ici (mode démo ou relecture)",
        );
    };
    let Ok(PassphraseBody {
        passphrase,
        remember,
    }) = serde_json::from_slice(&body)
    else {
        return errors(StatusCode::BAD_REQUEST, "JSON invalide");
    };
    match sc_telemetry_client::Passphrase::parse(&passphrase) {
        Ok(Some(_)) => {
            let passphrase = passphrase.trim().to_owned();
            if let Some(settings) = &hub.settings
                && let Err(list) = settings.keep_passphrase(remember.then_some(passphrase.as_str()))
            {
                return (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    Json(serde_json::json!({ "errors": list })),
                )
                    .into_response();
            }
            tracing::info!(
                remember,
                "telemetry passphrase typed in the dashboard: restarting to use it"
            );
            take(passphrase);
            StatusCode::ACCEPTED.into_response()
        }
        Ok(None) => errors(StatusCode::BAD_REQUEST, "passphrase vide"),
        Err(sc_telemetry_client::PassphraseError::TooLong) => {
            errors(StatusCode::BAD_REQUEST, "passphrase trop longue")
        }
        Err(_) => errors(
            StatusCode::BAD_REQUEST,
            "la passphrase ne contient que des lettres, chiffres et signes ASCII",
        ),
    }
}

/// The settings, whether a restart is needed to apply them, and whether this browser may change them.
fn settings_answer(
    store: &crate::settings::SettingsStore,
    hub: &Hub,
    can_change: bool,
) -> Response {
    let mut body = serde_json::to_value(store.public()).unwrap_or_default();
    // Why the overlay could not open, if it could not (no WebView2 Runtime…).
    body["overlayError"] = hub
        .overlay
        .as_deref()
        .and_then(crate::overlay::Host::error)
        .into();
    // Whether Windows took each shortcut (`null`: no shortcuts here).
    body["overlayKeysStatus"] = hub
        .hotkeys
        .as_deref()
        .map(crate::hotkeys::Hotkeys::status)
        .and_then(|status| serde_json::to_value(status).ok())
        .unwrap_or_default();
    body["restartNeeded"] = store.restart_needed().into();
    body["canChange"] = can_change.into();
    // With the local network open, where a tablet reaches the dashboard.
    let (port, lan) = store.running;
    let addresses = if lan {
        crate::lan::dashboard_urls(port)
    } else {
        Vec::new()
    };
    body["addresses"] = addresses.into();
    Json(body).into_response()
}

/// After the settings changed: the overlay shown or hidden, the shortcuts taken again.
async fn settings_changed(
    hub: &Hub,
    store: &crate::settings::SettingsStore,
    public: &crate::settings::Public,
) {
    if let (Some(overlay), Some(shown)) = (hub.overlay.clone(), public.overlay)
        && overlay.shown() != shown
    {
        // Opening the overlay waits for WebView2.
        let _ = tokio::task::spawn_blocking(move || overlay.set_shown(shown)).await;
    }
    if let (Some(hotkeys), Some(_)) = (hub.hotkeys.clone(), &public.overlay_keys) {
        let keys = store.keys();
        let _ = tokio::task::spawn_blocking(move || hotkeys.apply(&keys)).await;
    }
}

async fn get_settings(State(hub): State<AppState>, FromThisPc(local): FromThisPc) -> Response {
    match &hub.settings {
        Some(store) => settings_answer(store, &hub, local),
        None => errors(StatusCode::SERVICE_UNAVAILABLE, "réglages indisponibles"),
    }
}

/// Saves the settings. Only from the dashboard itself, on this PC.
async fn put_settings(
    State(hub): State<AppState>,
    FromThisPc(local): FromThisPc,
    headers: HeaderMap,
    body: axum::body::Bytes,
) -> Response {
    if !same_origin(&headers) {
        return errors(StatusCode::FORBIDDEN, "origine refusée");
    }
    if !local {
        return errors(StatusCode::FORBIDDEN, ONLY_FROM_THIS_PC);
    }
    let Some(store) = hub.settings.clone() else {
        return errors(StatusCode::SERVICE_UNAVAILABLE, "réglages indisponibles");
    };
    let Ok(public) = serde_json::from_slice::<crate::settings::Public>(&body) else {
        return errors(StatusCode::BAD_REQUEST, "réglages invalides");
    };
    match store.change(|settings| settings.update(&public)) {
        Ok(()) => {
            settings_changed(&hub, &store, &public).await;
            settings_answer(&store, &hub, true)
        }
        Err(list) => (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "errors": list })),
        )
            .into_response(),
    }
}

/// The language, as `{"language": "de"}` (or `null`: automatic). From the tablet too: it changes
/// only the texts shown, on every screen of the dashboard.
async fn put_language(
    State(hub): State<AppState>,
    FromThisPc(local): FromThisPc,
    headers: HeaderMap,
    body: axum::body::Bytes,
) -> Response {
    #[derive(serde::Deserialize)]
    #[serde(deny_unknown_fields)]
    struct Body {
        language: Option<String>,
    }
    if !same_origin(&headers) {
        return errors(StatusCode::FORBIDDEN, "origine refusée");
    }
    let Some(store) = hub.settings.clone() else {
        return errors(StatusCode::SERVICE_UNAVAILABLE, "réglages indisponibles");
    };
    let Ok(Body { language }) = serde_json::from_slice::<Body>(&body) else {
        return errors(StatusCode::BAD_REQUEST, "langue invalide");
    };
    match store.change(|settings| settings.set_language(language.as_deref())) {
        Ok(()) => settings_answer(&store, &hub, local),
        Err(list) => (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "errors": list })),
        )
            .into_response(),
    }
}

/// Restarts the bridge to apply the settings. Answers the port it comes back on.
async fn restart(
    State(hub): State<AppState>,
    FromThisPc(local): FromThisPc,
    headers: HeaderMap,
) -> Response {
    if !same_origin(&headers) {
        return errors(StatusCode::FORBIDDEN, "origine refusée");
    }
    if !local {
        return errors(StatusCode::FORBIDDEN, ONLY_FROM_THIS_PC);
    }
    let (Some(store), Some(restart)) = (hub.settings.clone(), hub.on_restart.clone()) else {
        return errors(StatusCode::SERVICE_UNAVAILABLE, "redémarrage indisponible");
    };
    tracing::info!("restart asked by the dashboard");
    restart();
    (
        StatusCode::ACCEPTED,
        Json(serde_json::json!({ "port": store.public().port })),
    )
        .into_response()
}

/// The player's screens, most recently saved first.
async fn list_screens(State(hub): State<AppState>) -> Response {
    let Some(store) = hub.screens.clone() else {
        return no_store();
    };
    match store.list() {
        Ok(list) => Json(list).into_response(),
        Err(err) => {
            tracing::error!(dir = %store.dir().display(), "cannot read the screens: {err}");
            errors(
                StatusCode::INTERNAL_SERVER_ERROR,
                "dossier des écrans illisible",
            )
        }
    }
}

/// The overlay's saved layout, `{"layout": null}` when the player has none (the default one
/// then), and its revision.
async fn get_overlay(State(hub): State<AppState>) -> Response {
    let Some(store) = hub.overlay_store.clone() else {
        return errors(StatusCode::SERVICE_UNAVAILABLE, "overlay indisponible");
    };
    // The style of the whole app, which the overlay takes unless its layout has its own.
    let appearance = hub
        .settings
        .as_ref()
        .and_then(|settings| settings.public().appearance)
        .unwrap_or_default();
    Json(serde_json::json!({ "layout": store.get(), "revision": store.revision(), "appearance": appearance }))
        .into_response()
}

/// Saves the overlay's layout. From the dashboard on this PC only.
async fn put_overlay(
    State(hub): State<AppState>,
    FromThisPc(local): FromThisPc,
    headers: HeaderMap,
    body: axum::body::Bytes,
) -> Response {
    if !same_origin(&headers) {
        return errors(StatusCode::FORBIDDEN, "origine refusée");
    }
    if !local {
        return errors(StatusCode::FORBIDDEN, ONLY_FROM_THIS_PC);
    }
    let Some(store) = hub.overlay_store.clone() else {
        return errors(StatusCode::SERVICE_UNAVAILABLE, "overlay indisponible");
    };
    let Ok(layout) = serde_json::from_slice::<serde_json::Value>(&body) else {
        return errors(StatusCode::BAD_REQUEST, "JSON invalide");
    };
    match store.put(&layout) {
        Ok(()) => get_overlay(State(hub)).await,
        Err(crate::overlay_store::StoreError::Invalid(list)) => (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "errors": list })),
        )
            .into_response(),
        Err(crate::overlay_store::StoreError::Io(err)) => {
            tracing::error!(file = %store.path().display(), "cannot save the overlay: {err}");
            errors(
                StatusCode::INTERNAL_SERVER_ERROR,
                "enregistrement impossible",
            )
        }
    }
}

/// Back to the default overlay layout. From the dashboard on this PC only.
async fn reset_overlay(
    State(hub): State<AppState>,
    FromThisPc(local): FromThisPc,
    headers: HeaderMap,
) -> Response {
    if !same_origin(&headers) {
        return errors(StatusCode::FORBIDDEN, "origine refusée");
    }
    if !local {
        return errors(StatusCode::FORBIDDEN, ONLY_FROM_THIS_PC);
    }
    let Some(store) = hub.overlay_store.clone() else {
        return errors(StatusCode::SERVICE_UNAVAILABLE, "overlay indisponible");
    };
    match store.reset() {
        Ok(()) => get_overlay(State(hub)).await,
        Err(err) => {
            tracing::error!(file = %store.path().display(), "cannot reset the overlay: {err}");
            errors(StatusCode::INTERNAL_SERVER_ERROR, "suppression impossible")
        }
    }
}

/// All the player's data in one file (ticket 489): settings, screens, overlay, play time. Never
/// the passphrase. A POST from the dashboard itself, on this PC only: with the local network open,
/// a tablet cannot take the history of the player.
async fn export_data(
    State(hub): State<AppState>,
    FromThisPc(local): FromThisPc,
    headers: HeaderMap,
) -> Response {
    if !same_origin(&headers) {
        return errors(StatusCode::FORBIDDEN, "origine refusée");
    }
    if !local {
        return errors(
            StatusCode::FORBIDDEN,
            "export possible seulement depuis le PC où tourne StarDashboard",
        );
    }
    let export = crate::export::gather(&hub, crate::playtime::now_ms());
    tracing::info!(
        screens = export.screens.len(),
        sessions = export.play_time.as_ref().map_or(0, |p| p.sessions.len()),
        "player data exported"
    );
    Json(export).into_response()
}

/// A request of the import: the file, and what to import.
#[derive(serde::Deserialize)]
struct ImportBody {
    file: serde_json::Value,
    #[serde(default)]
    choices: Option<crate::importer::Choices>,
}

/// The checks of every import request: the dashboard itself, on this PC.
fn import_refused(headers: &HeaderMap, local: bool) -> Option<Response> {
    if !same_origin(headers) {
        return Some(errors(StatusCode::FORBIDDEN, "origine refusée"));
    }
    if !local {
        return Some(errors(
            StatusCode::FORBIDDEN,
            "import possible seulement depuis le PC où tourne StarDashboard",
        ));
    }
    None
}

fn import_file(
    body: &[u8],
) -> Result<(crate::importer::Parsed, crate::importer::Choices), Response> {
    let Ok(request) = serde_json::from_slice::<ImportBody>(body) else {
        return Err(errors(StatusCode::BAD_REQUEST, "requête d'import invalide"));
    };
    match crate::importer::parse_value(request.file) {
        Ok(parsed) => Ok((parsed, request.choices.unwrap_or_default())),
        Err(list) => Err((
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "errors": list })),
        )
            .into_response()),
    }
}

fn backups_of(hub: &Hub) -> Option<std::path::PathBuf> {
    hub.settings
        .as_ref()
        .map(|store| crate::importer::backups_dir(store.path()))
}

/// What importing a file of "Export my data" would do (ticket 492): nothing is written.
async fn import_preview(
    State(hub): State<AppState>,
    FromThisPc(local): FromThisPc,
    headers: HeaderMap,
    body: axum::body::Bytes,
) -> Response {
    if let Some(refused) = import_refused(&headers, local) {
        return refused;
    }
    let (parsed, choices) = match import_file(&body) {
        Ok(file) => file,
        Err(response) => return response,
    };
    let preview =
        tokio::task::spawn_blocking(move || crate::importer::preview(&hub, &parsed, &choices))
            .await;
    match preview {
        Ok(preview) => Json(preview).into_response(),
        Err(_) => errors(StatusCode::INTERNAL_SERVER_ERROR, "aperçu impossible"),
    }
}

/// Imports a file of "Export my data", after a backup of the state before.
async fn import_data(
    State(hub): State<AppState>,
    FromThisPc(local): FromThisPc,
    headers: HeaderMap,
    body: axum::body::Bytes,
) -> Response {
    if let Some(refused) = import_refused(&headers, local) {
        return refused;
    }
    let (parsed, choices) = match import_file(&body) {
        Ok(file) => file,
        Err(response) => return response,
    };
    let Some(backups) = backups_of(&hub) else {
        return errors(StatusCode::SERVICE_UNAVAILABLE, "import indisponible");
    };
    let worker = hub.clone();
    let done = tokio::task::spawn_blocking(move || {
        crate::importer::apply(
            &worker,
            &parsed,
            &choices,
            &backups,
            crate::playtime::now_ms(),
        )
    })
    .await;
    match done {
        Ok(Ok(applied)) => {
            if let (Some(public), Some(store)) = (&applied.settings, &hub.settings) {
                settings_changed(&hub, store, public).await;
            }
            tracing::info!(screens = applied.screens, "player data imported");
            Json(serde_json::json!({
                "screens": applied.screens,
                "playTime": applied.play,
                "settings": applied.settings.is_some(),
            }))
            .into_response()
        }
        Ok(Err(list)) => (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "errors": list })),
        )
            .into_response(),
        Err(_) => errors(StatusCode::INTERNAL_SERVER_ERROR, "import impossible"),
    }
}

/// The last backup made before an import, that can be put back (`{"atMs": null}`: none).
async fn import_backup(State(hub): State<AppState>, FromThisPc(local): FromThisPc) -> Response {
    let at = backups_of(&hub)
        .filter(|_| local)
        .and_then(|dir| crate::importer::list_backups(&dir).pop())
        .map(|(at, _)| at);
    Json(serde_json::json!({ "atMs": at })).into_response()
}

/// Goes back to the state before the last import.
async fn import_undo(
    State(hub): State<AppState>,
    FromThisPc(local): FromThisPc,
    headers: HeaderMap,
) -> Response {
    if let Some(refused) = import_refused(&headers, local) {
        return refused;
    }
    let Some(backups) = backups_of(&hub) else {
        return errors(StatusCode::SERVICE_UNAVAILABLE, "import indisponible");
    };
    let worker = hub.clone();
    let done = tokio::task::spawn_blocking(move || crate::importer::undo(&worker, &backups)).await;
    match done {
        Ok(Ok(settings)) => {
            if let (Some(public), Some(store)) = (&settings, &hub.settings) {
                settings_changed(&hub, store, public).await;
            }
            Json(serde_json::json!({ "undone": true })).into_response()
        }
        Ok(Err(list)) => (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "errors": list })),
        )
            .into_response(),
        Err(_) => errors(StatusCode::INTERNAL_SERVER_ERROR, "annulation impossible"),
    }
}

/// The play time: hours played before, this session, total, history.
async fn get_playtime(State(hub): State<AppState>) -> Response {
    match &hub.playtime {
        Some(store) => Json(store.view()).into_response(),
        None => errors(StatusCode::SERVICE_UNAVAILABLE, "temps de jeu indisponible"),
    }
}

/// The hours played before StarDashboard, as `{"startHours": 120.5}`. From the dashboard on
/// this PC only.
async fn put_playtime(
    State(hub): State<AppState>,
    FromThisPc(local): FromThisPc,
    headers: HeaderMap,
    body: axum::body::Bytes,
) -> Response {
    #[derive(serde::Deserialize)]
    #[serde(rename_all = "camelCase", deny_unknown_fields)]
    struct Body {
        start_hours: f64,
    }
    if !same_origin(&headers) {
        return errors(StatusCode::FORBIDDEN, "origine refusée");
    }
    if !local {
        return errors(StatusCode::FORBIDDEN, ONLY_FROM_THIS_PC);
    }
    let Some(store) = hub.playtime.clone() else {
        return errors(StatusCode::SERVICE_UNAVAILABLE, "temps de jeu indisponible");
    };
    let Ok(Body { start_hours }) = serde_json::from_slice::<Body>(&body) else {
        return errors(StatusCode::BAD_REQUEST, "heures invalides");
    };
    match store.set_start_hours(start_hours) {
        Ok(()) => Json(store.view()).into_response(),
        Err(err) => errors(StatusCode::BAD_REQUEST, &err),
    }
}

/// Reads the game's logs: what an import would give (`{"apply": false}`), or imports them
/// (`{"apply": true}`, after the player's confirmation). From the dashboard on this PC only.
async fn import_playtime(
    State(hub): State<AppState>,
    FromThisPc(local): FromThisPc,
    headers: HeaderMap,
    body: axum::body::Bytes,
) -> Response {
    #[derive(serde::Deserialize)]
    #[serde(deny_unknown_fields)]
    struct Body {
        apply: bool,
    }
    if !same_origin(&headers) {
        return errors(StatusCode::FORBIDDEN, "origine refusée");
    }
    if !local {
        return errors(StatusCode::FORBIDDEN, ONLY_FROM_THIS_PC);
    }
    let Some(store) = hub.playtime.clone() else {
        return errors(StatusCode::SERVICE_UNAVAILABLE, "temps de jeu indisponible");
    };
    let Ok(Body { apply }) = serde_json::from_slice::<Body>(&body) else {
        return errors(StatusCode::BAD_REQUEST, "demande invalide");
    };
    match tokio::task::spawn_blocking(move || store.rebuild_from_logs(apply)).await {
        Ok(Ok(preview)) => Json(preview).into_response(),
        Ok(Err(err)) => errors(StatusCode::NOT_FOUND, &err),
        Err(_) => errors(StatusCode::INTERNAL_SERVER_ERROR, "lecture impossible"),
    }
}

/// Resets the total and/or the history, as `{"total": true, "history": false}`. From the
/// dashboard on this PC only.
async fn reset_playtime(
    State(hub): State<AppState>,
    FromThisPc(local): FromThisPc,
    headers: HeaderMap,
    body: axum::body::Bytes,
) -> Response {
    #[derive(serde::Deserialize)]
    #[serde(deny_unknown_fields)]
    struct Body {
        total: bool,
        history: bool,
    }
    if !same_origin(&headers) {
        return errors(StatusCode::FORBIDDEN, "origine refusée");
    }
    if !local {
        return errors(StatusCode::FORBIDDEN, ONLY_FROM_THIS_PC);
    }
    let Some(store) = hub.playtime.clone() else {
        return errors(StatusCode::SERVICE_UNAVAILABLE, "temps de jeu indisponible");
    };
    let Ok(Body { total, history }) = serde_json::from_slice::<Body>(&body) else {
        return errors(StatusCode::BAD_REQUEST, "remise à zéro invalide");
    };
    store.reset(total, history);
    Json(store.view()).into_response()
}

/// Where the overlay's frame rate measure is.
async fn get_bench(State(hub): State<AppState>) -> Response {
    Json(hub.bench.state()).into_response()
}

/// Starts the overlay's frame rate measure: `{"phaseSeconds": 30}` (20 to 120). From the dashboard
/// on this PC only; one at a time.
async fn start_bench(
    State(hub): State<AppState>,
    FromThisPc(local): FromThisPc,
    headers: HeaderMap,
    body: axum::body::Bytes,
) -> Response {
    #[derive(serde::Deserialize)]
    #[serde(deny_unknown_fields, rename_all = "camelCase")]
    struct Body {
        phase_seconds: u64,
    }
    if !same_origin(&headers) {
        return errors(StatusCode::FORBIDDEN, "origine refusée");
    }
    if !local {
        return errors(StatusCode::FORBIDDEN, ONLY_FROM_THIS_PC);
    }
    let Some(host) = hub.overlay.clone() else {
        return errors(StatusCode::SERVICE_UNAVAILABLE, "overlay indisponible");
    };
    let Ok(Body { phase_seconds }) = serde_json::from_slice::<Body>(&body) else {
        return errors(StatusCode::BAD_REQUEST, "durée invalide");
    };
    if !(20..=120).contains(&phase_seconds) {
        return errors(StatusCode::BAD_REQUEST, "durée de phase entre 20 et 120 s");
    }
    if !hub.bench.begin(phase_seconds) {
        return errors(StatusCode::CONFLICT, "une mesure est déjà en cours");
    }
    tokio::spawn(crate::overlay::measure(
        host,
        hub.bench.clone(),
        hub.snapshot.clone(),
        Duration::from_secs(phase_seconds),
    ));
    get_bench(State(hub)).await
}

/// Saves a screen. Only from the dashboard itself: another web site cannot write here.
async fn put_screen(
    State(hub): State<AppState>,
    Path(id): Path<String>,
    headers: HeaderMap,
    body: axum::body::Bytes,
) -> Response {
    if !same_origin(&headers) {
        return errors(StatusCode::FORBIDDEN, "origine refusée");
    }
    let Some(store) = hub.screens.clone() else {
        return no_store();
    };
    let screen: serde_json::Value = match serde_json::from_slice(&body) {
        Ok(screen) => screen,
        Err(_) => return errors(StatusCode::BAD_REQUEST, "JSON invalide"),
    };
    store_result(store.put(&id, &screen), &store)
}

async fn delete_screen(
    State(hub): State<AppState>,
    Path(id): Path<String>,
    headers: HeaderMap,
) -> Response {
    if !same_origin(&headers) {
        return errors(StatusCode::FORBIDDEN, "origine refusée");
    }
    let Some(store) = hub.screens.clone() else {
        return no_store();
    };
    store_result(store.delete(&id), &store)
}

fn store_result(result: Result<(), StoreError>, store: &screens::ScreenStore) -> Response {
    match result {
        Ok(()) => StatusCode::NO_CONTENT.into_response(),
        Err(StoreError::Invalid(list)) => (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "errors": list })),
        )
            .into_response(),
        Err(StoreError::NotFound) => errors(StatusCode::NOT_FOUND, "écran introuvable"),
        Err(StoreError::Full) => errors(StatusCode::CONFLICT, "trop d'écrans enregistrés"),
        Err(StoreError::Io(err)) => {
            tracing::error!(dir = %store.dir().display(), "cannot write the screens: {err}");
            errors(
                StatusCode::INTERNAL_SERVER_ERROR,
                "écriture impossible dans le dossier des écrans",
            )
        }
    }
}

fn errors(code: StatusCode, message: &str) -> Response {
    (code, Json(serde_json::json!({ "errors": [message] }))).into_response()
}

fn no_store() -> Response {
    errors(
        StatusCode::SERVICE_UNAVAILABLE,
        "enregistrement des écrans indisponible",
    )
}

async fn api_status(State(hub): State<AppState>) -> Json<BridgeStatus> {
    Json(hub.status.borrow().clone())
}

async fn status_page() -> Html<&'static str> {
    Html(STATUS_PAGE)
}

async fn ws_upgrade(
    ws: WebSocketUpgrade,
    headers: HeaderMap,
    State(hub): State<AppState>,
) -> Response {
    if !same_origin(&headers) {
        return (StatusCode::FORBIDDEN, "StarDashboard : origine refusée").into_response();
    }
    ws.on_upgrade(move |socket| ws_session(socket, hub))
}

/// One browser: `hello`, `status`, `snapshot`, then every event. A browser that falls behind
/// gets a fresh `snapshot` instead of the deltas it missed. The browser may send `trigger`
/// messages: at most one in flight, and never two within [`MIN_TRIGGER_GAP_MS`].
async fn ws_session(mut socket: WebSocket, hub: Hub) {
    // Subscribe before reading the snapshot, so that no delta falls between the two.
    let mut events = hub.events.subscribe();
    let status = ServerMessage::Status(hub.status.borrow().clone());
    let snapshot = hub.snapshot.borrow().clone();
    let mut seq = snapshot.seq;
    for message in [ServerMessage::hello(), status, snapshot.message()] {
        if send(&mut socket, message.to_json()).await.is_err() {
            return;
        }
    }
    let (results_tx, mut results) = mpsc::channel::<ServerMessage>(1);
    let mut last_trigger: Option<Instant> = None;
    let mut in_flight = false;
    let mut last_viewport: Option<(u32, u32, u32, String)> = None;
    loop {
        tokio::select! {
            Some(result) = results.recv() => {
                in_flight = false;
                if send(&mut socket, result.to_json()).await.is_err() {
                    return;
                }
            }
            event = events.recv() => match event {
                Ok(event) => {
                    if event.seq.is_some_and(|event_seq| event_seq <= seq) {
                        continue;
                    }
                    if let Some(event_seq) = event.seq {
                        seq = event_seq;
                    }
                    if send(&mut socket, event.json.to_string()).await.is_err() {
                        return;
                    }
                }
                Err(RecvError::Lagged(_)) => {
                    let snapshot = hub.snapshot.borrow().clone();
                    seq = snapshot.seq;
                    if send(&mut socket, snapshot.message().to_json()).await.is_err() {
                        return;
                    }
                }
                Err(RecvError::Closed) => return,
            },
            incoming = socket.recv() => match incoming {
                Some(Ok(Message::Close(_)) | Err(_)) | None => return,
                Some(Ok(Message::Text(text))) => {
                    // Anything but a well-formed message is ignored. Pings are answered by axum.
                    let (request, action) = match serde_json::from_str(&text) {
                        Ok(ClientMessage::Trigger { request, action }) => (request, action),
                        Ok(ClientMessage::Viewport { width, height, scale, agent }) => {
                            let window = (width, height, scale, clean_agent(&agent));
                            if last_viewport.as_ref() != Some(&window) {
                                let (width, height, scale, agent) = &window;
                                tracing::info!(width, height, scale, agent = agent.as_str(), "browser window (CSS pixels, scale in %)");
                                last_viewport = Some(window);
                            }
                            continue;
                        }
                        Ok(ClientMessage::KeepAwake { mode, detail, agent }) => {
                            tracing::info!(
                                mode = clean(&mode, 16).as_str(),
                                detail = clean(&detail, sd_core::protocol::MAX_DETAIL_LEN).as_str(),
                                agent = clean_agent(&agent).as_str(),
                                "keep the screen on"
                            );
                            continue;
                        }
                        Err(_) => continue,
                    };
                    let gap = Duration::from_millis(MIN_TRIGGER_GAP_MS);
                    if in_flight || last_trigger.is_some_and(|last| last.elapsed() < gap) {
                        let refused = ServerMessage::ActionResult {
                            request,
                            action,
                            status: sd_core::protocol::ActionStatus::TooFast,
                        };
                        if send(&mut socket, refused.to_json()).await.is_err() {
                            return;
                        }
                        continue;
                    }
                    last_trigger = Some(Instant::now());
                    in_flight = true;
                    let game = hub.game.clone();
                    let results_tx = results_tx.clone();
                    tokio::spawn(async move {
                        let status = crate::actions::trigger(game.as_ref(), &action).await;
                        let _ = results_tx
                            .send(ServerMessage::ActionResult { request, action, status })
                            .await;
                    });
                }
                Some(Ok(_)) => {}
            },
        }
    }
}

/// The browser name of a `viewport` message, short and printable, fit for a log line.
fn clean_agent(agent: &str) -> String {
    clean(agent, sd_core::protocol::MAX_AGENT_LEN)
}

/// A text from the browser, safe for the logs: letters, digits and a few signs, cut to `max`.
fn clean(text: &str, max: usize) -> String {
    text.chars()
        .filter(|c| c.is_ascii_alphanumeric() || " .·/-_():,".contains(*c))
        .take(max)
        .collect()
}

async fn send(socket: &mut WebSocket, json: String) -> Result<(), axum::Error> {
    socket.send(Message::Text(json.into())).await
}

async fn asset(uri: Uri) -> Response {
    let path = uri.path().trim_start_matches('/');
    let path = if path.is_empty() { "index.html" } else { path };
    if let Some(file) = Assets::get(path) {
        let mime = mime_guess::from_path(path).first_or_octet_stream();
        // The page names its hashed scripts: it must be fetched again after an update, while
        // Vite never changes a file of `assets/` under the same name.
        let cache = if path.starts_with("assets/") {
            IMMUTABLE
        } else {
            NO_CACHE
        };
        return (
            [
                (header::CONTENT_TYPE, mime.as_ref()),
                (header::CACHE_CONTROL, cache),
            ],
            file.data,
        )
            .into_response();
    }
    // Paths without an extension are routes of the single-page app.
    if !path.contains('.')
        && let Some(index) = Assets::get("index.html")
    {
        return (
            [
                (header::CONTENT_TYPE, "text/html; charset=utf-8"),
                (header::CACHE_CONTROL, NO_CACHE),
            ],
            index.data,
        )
            .into_response();
    }
    if path == "index.html" {
        return Html(NO_WEB_APP).into_response();
    }
    (StatusCode::NOT_FOUND, "Not found").into_response()
}

const NO_CACHE: &str = "no-cache";
const IMMUTABLE: &str = "public, max-age=31536000, immutable";

const NO_WEB_APP: &str = r#"<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><title>StarDashboard</title></head>
<body style="background:#05080a;color:#9fe8d8;font-family:monospace;padding:2rem">
<h1>StarDashboard</h1>
<p>L'interface web n'est pas incluse dans ce build (lancez <code>pnpm build</code> dans <code>web/</code>).</p>
<p><a style="color:#3ef2c4" href="/status">État du pont</a></p>
</body></html>
"#;

const STATUS_PAGE: &str = r#"<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>StarDashboard : état du pont</title>
<style>
  body { background:#05080a; color:#9fe8d8; font-family:ui-monospace,Consolas,monospace; margin:2rem; }
  h1 { color:#3ef2c4; letter-spacing:.15em; font-size:1.2rem; }
  table { border-collapse:collapse; }
  td { border:1px solid #1d3a3f; padding:.4rem .8rem; }
  td:first-child { color:#4f7d76; }
  .bad { color:#f2b33e; }
  footer { margin-top:2rem; font-size:.75rem; color:#4f7d76; }
  a { color:#3ef2c4; }
</style>
</head>
<body>
<h1>STARDASHBOARD · ÉTAT DU PONT</h1>
<table>
  <tr><td>Jeu</td><td id="game">…</td></tr>
  <tr><td>Dernière erreur</td><td id="error">…</td></tr>
  <tr><td>Passphrase</td><td id="passphrase">…</td></tr>
  <tr><td>Réseau local</td><td id="lan">…</td></tr>
  <tr><td>Mode démo</td><td id="demo">…</td></tr>
</table>
<p><a href="/">Tableau de bord</a></p>
<footer>Projet indépendant et non officiel, ni approuvé ni soutenu par Roberts Space Industries ou Cloud Imperium Games.</footer>
<script>
  const GAME = {
    no_passphrase: 'pas de passphrase', disconnected: 'déconnecté', connecting: 'connexion…',
    connected: 'connecté', unauthenticated: 'passphrase refusée',
  };
  const PASSPHRASE = {
    missing: () => 'introuvable', environment: () => 'variable SD_TELEMETRY_PASSPHRASE',
    console: () => 'saisie dans la console', demo: () => 'mode démo',
    profile: (p) => 'profil ' + p.channel,
  };
  const set = (id, text, bad) => {
    const cell = document.getElementById(id);
    cell.textContent = text;
    cell.className = bad ? 'bad' : '';
  };
  async function refresh() {
    try {
      const s = await (await fetch('/api/status', { cache: 'no-store' })).json();
      set('game', GAME[s.game] ?? s.game, s.game !== 'connected');
      set('error', s.last_error ?? '—', !!s.last_error);
      set('passphrase', (PASSPHRASE[s.passphrase.kind] ?? (() => s.passphrase.kind))(s.passphrase), s.passphrase.kind === 'missing');
      set('lan', s.lan ? 'ouvert au réseau local' : 'non (127.0.0.1 uniquement)', s.lan);
      set('demo', s.demo ? 'oui' : 'non', false);
    } catch {
      set('game', 'pont injoignable', true);
    }
  }
  refresh();
  setInterval(refresh, 1000);
</script>
</body>
</html>
"#;

#[cfg(test)]
mod tests {
    use super::*;
    use axum::body::Body;
    use axum::http::Request;
    use sd_core::protocol::{GameStatus, PassphraseSource};
    use tower::ServiceExt;

    fn state() -> AppState {
        state_with(false)
    }

    #[test]
    fn browser_names_are_short_and_printable() {
        assert_eq!(clean_agent("Chrome · Android"), "Chrome · Android");
        assert_eq!(clean_agent("a\nb\u{1b}[31mc"), "ab31mc");
        assert_eq!(
            clean_agent(&"x".repeat(200)).len(),
            sd_core::protocol::MAX_AGENT_LEN
        );
    }

    fn state_with(lan: bool) -> AppState {
        let (_writer, hub) = crate::hub::hub(BridgeStatus {
            game: GameStatus::Disconnected,
            last_error: None,
            passphrase: PassphraseSource::Profile {
                channel: "LIVE".to_owned(),
            },
            lan,
            demo: false,
            stale: false,
            actions: vec![],
        });
        hub
    }

    async fn get(path: &str) -> (StatusCode, String) {
        send(
            state(),
            Request::get(path).header(header::HOST, "127.0.0.1:2943"),
        )
        .await
    }

    async fn send(state: AppState, request: axum::http::request::Builder) -> (StatusCode, String) {
        let response = router(state)
            .oneshot(request.body(Body::empty()).unwrap())
            .await
            .unwrap();
        let status = response.status();
        let body = axum::body::to_bytes(response.into_body(), usize::MAX)
            .await
            .unwrap();
        (status, String::from_utf8_lossy(&body).into_owned())
    }

    #[tokio::test]
    async fn only_this_pc_changes_the_settings_or_restarts_the_bridge() {
        let from = |ip: &str, method: &str, path: &str| {
            let ip: std::net::IpAddr = ip.parse().unwrap();
            let peer = SocketAddr::new(ip, 50000);
            Request::builder()
                .method(method)
                .uri(path)
                .header(header::HOST, "127.0.0.1:2943")
                .extension(axum::extract::ConnectInfo(peer))
        };
        for (method, path) in [("PUT", "/api/settings"), ("POST", "/api/restart")] {
            let (code, body) = send(state_with(true), from("192.168.1.30", method, path)).await;
            assert_eq!(code, StatusCode::FORBIDDEN, "{path}");
            assert!(body.contains("seulement depuis le PC"), "{body}");
            // From this PC, the request goes through (no settings store in this test).
            let (code, _) = send(state_with(true), from("127.0.0.1", method, path)).await;
            assert_ne!(code, StatusCode::FORBIDDEN, "{path}");
            let (code, _) = send(state_with(true), from("::1", method, path)).await;
            assert_ne!(code, StatusCode::FORBIDDEN, "{path}");
        }
        // The language only: from the tablet too.
        let (code, _) = send(
            state_with(true),
            from("192.168.1.30", "PUT", "/api/settings/language"),
        )
        .await;
        assert_ne!(code, StatusCode::FORBIDDEN);
        // Without the peer address, no.
        let (code, _) = send(
            state(),
            Request::put("/api/settings").header(header::HOST, "127.0.0.1:2943"),
        )
        .await;
        assert_eq!(code, StatusCode::FORBIDDEN);
    }

    #[tokio::test]
    async fn api_status_returns_the_bridge_status() {
        let (code, body) = get("/api/status").await;
        assert_eq!(code, StatusCode::OK);
        let json: serde_json::Value = serde_json::from_str(&body).unwrap();
        assert_eq!(json["game"], "disconnected");
        assert_eq!(json["passphrase"]["channel"], "LIVE");
        assert_eq!(json["lan"], false);
    }

    #[tokio::test]
    async fn the_page_is_never_cached_but_its_hashed_scripts_are() {
        let response = router(state())
            .oneshot(
                Request::get("/")
                    .header(header::HOST, "127.0.0.1:2943")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        if Assets::get("index.html").is_some() {
            assert_eq!(response.headers()[header::CACHE_CONTROL], NO_CACHE);
        }
        let route = router(state())
            .oneshot(
                Request::get("/editor")
                    .header(header::HOST, "127.0.0.1:2943")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();
        if Assets::get("index.html").is_some() {
            assert_eq!(route.headers()[header::CACHE_CONTROL], NO_CACHE);
        }
    }

    #[tokio::test]
    async fn status_page_is_served() {
        let (code, body) = get("/status").await;
        assert_eq!(code, StatusCode::OK);
        assert!(body.contains("ÉTAT DU PONT"));
        assert!(body.contains("non officiel"));
    }

    #[tokio::test]
    async fn root_serves_the_dashboard_or_a_placeholder() {
        let (code, body) = get("/").await;
        assert_eq!(code, StatusCode::OK);
        assert!(body.contains("StarDashboard"));
    }

    #[tokio::test]
    async fn unknown_files_are_not_found() {
        let (code, _) = get("/missing.js").await;
        assert_eq!(code, StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn other_hosts_are_refused_without_lan() {
        for host in ["localhost:2943", "[::1]:2943", "127.0.0.1"] {
            let (code, _) = send(
                state(),
                Request::get("/api/status").header(header::HOST, host),
            )
            .await;
            assert_eq!(code, StatusCode::OK, "{host}");
        }
        for host in [
            "evil.example:2943",
            "192.168.1.10:2943",
            "localhost.evil.example",
        ] {
            let (code, _) = send(
                state(),
                Request::get("/api/status").header(header::HOST, host),
            )
            .await;
            assert_eq!(code, StatusCode::FORBIDDEN, "{host}");
        }
        let (code, _) = send(state(), Request::get("/api/status")).await;
        assert_eq!(code, StatusCode::FORBIDDEN);
    }

    #[tokio::test]
    async fn lan_accepts_any_host() {
        let request = Request::get("/api/status").header(header::HOST, "192.168.1.10:2943");
        let (code, body) = send(state_with(true), request).await;
        assert_eq!(code, StatusCode::OK);
        assert!(body.contains("\"lan\":true"));
    }

    #[test]
    fn websocket_origin_must_match_the_host() {
        let headers = |origin: &str| {
            let mut map = HeaderMap::new();
            map.insert(header::HOST, "127.0.0.1:2943".parse().unwrap());
            map.insert(header::ORIGIN, origin.parse().unwrap());
            map
        };
        assert!(same_origin(&headers("http://127.0.0.1:2943")));
        assert!(!same_origin(&headers("https://evil.example")));
        assert!(!same_origin(&headers("http://127.0.0.1:5173")));
        assert!(same_origin(&HeaderMap::new()));
    }

    #[tokio::test]
    async fn exports_the_data_of_the_player_without_the_passphrase_and_only_here() {
        let dir = tempfile::tempdir().unwrap();
        let mut hub = with_screens(&dir.path().join("screens"));
        let sealed = "SEALED-PASSPHRASE-must-not-leak";
        let settings = crate::settings::Settings {
            passphrase: Some(sealed.to_owned()),
            language: Some("de".to_owned()),
            ..crate::settings::Settings::default()
        };
        hub.settings = Some(std::sync::Arc::new(crate::settings::SettingsStore::new(
            crate::settings::SettingsFile::new(dir.path().join("settings.json")),
            settings,
            (2943, false),
        )));
        let overlay = std::sync::Arc::new(crate::overlay_store::OverlayStore::new(
            dir.path().join("overlay.json"),
        ));
        hub.overlay_store = Some(overlay);
        let play = std::sync::Arc::new(crate::playtime::PlayStore::demo(20_000 * 86_400_000));
        hub.playtime = Some(play);
        let me = Some("http://127.0.0.1:2943");
        let screen = serde_json::json!({
            "schemaVersion": 1, "id": "mine", "name": "Mine", "view": "pilot",
            "grid": { "columns": 12, "rows": 8 }, "widgets": []
        });
        let (code, body) = call_here(
            hub.clone(),
            "PUT",
            "/api/screens/mine",
            me,
            screen.to_string(),
        )
        .await;
        assert!(code.is_success(), "{body}");

        let (code, body) = call_here(hub.clone(), "POST", "/api/export", me, String::new()).await;
        assert!(code.is_success(), "{body}");
        assert!(
            !body.contains(sealed) && !body.contains("passphrase"),
            "{body}"
        );
        assert!(!body.to_lowercase().contains("c:\\users") && !body.contains("/home/"));
        let file: serde_json::Value = serde_json::from_str(&body).unwrap();
        assert_eq!(file["format"], "stardashboard-export");
        assert_eq!(file["schemaVersion"], 1);
        assert_eq!(file["settings"]["language"], "de");
        assert_eq!(file["screens"][0]["id"], "mine");
        assert!(file["overlay"].is_null());
        assert!(file["playTime"]["sessions"].as_array().unwrap().len() > 100);
        assert_eq!(file["playTime"]["startSeconds"], 120 * 3600);
        assert!(file["playTime"].get("logFiles").is_none());

        // Another web site, or a tablet on the local network: refused.
        let (code, _) = call_here(
            hub.clone(),
            "POST",
            "/api/export",
            Some("https://evil.example"),
            String::new(),
        )
        .await;
        assert_eq!(code, StatusCode::FORBIDDEN);
        let (code, _) = call(hub, "POST", "/api/export", me, String::new()).await;
        assert_eq!(code, StatusCode::FORBIDDEN);
    }

    #[tokio::test]
    async fn imports_after_a_preview_only_here_and_can_go_back() {
        let dir = tempfile::tempdir().unwrap();
        let mut hub = with_screens(&dir.path().join("screens"));
        hub.settings = Some(std::sync::Arc::new(crate::settings::SettingsStore::new(
            crate::settings::SettingsFile::new(dir.path().join("settings.json")),
            crate::settings::Settings::default(),
            (2943, false),
        )));
        hub.overlay_store = Some(std::sync::Arc::new(
            crate::overlay_store::OverlayStore::new(dir.path().join("overlay.json")),
        ));
        hub.playtime = Some(std::sync::Arc::new(crate::playtime::PlayStore::in_memory()));
        let me = Some("http://127.0.0.1:2943");
        let file = serde_json::json!({
            "format": "stardashboard-export", "schemaVersion": 1,
            "settings": { "port": 2943, "lan": true, "screens": {}, "language": "es" },
            "screens": [{
                "schemaVersion": 1, "id": "theirs", "name": "Theirs", "view": "pilot",
                "grid": { "columns": 12, "rows": 8 }, "widgets": []
            }],
            "playTime": { "startSeconds": 3600, "sessions": [] }
        });
        let body = serde_json::json!({ "file": file }).to_string();

        // Nothing is written by the preview.
        let (code, preview) =
            call_here(hub.clone(), "POST", "/api/import/preview", me, body.clone()).await;
        assert!(code.is_success(), "{preview}");
        let preview: serde_json::Value = serde_json::from_str(&preview).unwrap();
        assert_eq!(preview["screens"]["added"][0]["id"], "theirs");
        assert_eq!(preview["settings"]["notImported"][0], "lan");
        assert!(hub.screens.as_ref().unwrap().list().unwrap().is_empty());

        // Another web site, or a tablet on the local network: refused.
        for path in ["/api/import/preview", "/api/import", "/api/import/undo"] {
            let (code, _) = call_here(
                hub.clone(),
                "POST",
                path,
                Some("https://evil.example"),
                body.clone(),
            )
            .await;
            assert_eq!(code, StatusCode::FORBIDDEN, "{path}");
            let (code, _) = call(hub.clone(), "POST", path, me, body.clone()).await;
            assert_eq!(code, StatusCode::FORBIDDEN, "{path}");
        }
        let (code, _) = call_here(
            hub.clone(),
            "GET",
            "/api/import/backup",
            None,
            String::new(),
        )
        .await;
        assert!(code.is_success());

        let (code, done) = call_here(hub.clone(), "POST", "/api/import", me, body.clone()).await;
        assert!(code.is_success(), "{done}");
        let settings = hub.settings.as_ref().unwrap().public();
        assert_eq!(
            (settings.language.as_deref(), settings.lan),
            (Some("es"), false)
        );
        assert_eq!(hub.screens.as_ref().unwrap().list().unwrap().len(), 1);
        let (_, backup) = call_here(
            hub.clone(),
            "GET",
            "/api/import/backup",
            None,
            String::new(),
        )
        .await;
        assert!(
            backup.contains("\"atMs\":") && !backup.contains("null"),
            "{backup}"
        );

        let (code, _) = call_here(hub.clone(), "POST", "/api/import/undo", me, String::new()).await;
        assert!(code.is_success());
        assert_eq!(hub.settings.as_ref().unwrap().public().language, None);
        assert!(hub.screens.as_ref().unwrap().list().unwrap().is_empty());

        // A newer file: refused, with why.
        let newer =
            serde_json::json!({ "file": { "format": "stardashboard-export", "schemaVersion": 9 } });
        let (code, why) =
            call_here(hub, "POST", "/api/import/preview", me, newer.to_string()).await;
        assert_eq!(code, StatusCode::BAD_REQUEST);
        assert!(why.contains("plus récente"), "{why}");
    }

    fn with_screens(dir: &std::path::Path) -> AppState {
        let mut hub = state();
        hub.screens = Some(std::sync::Arc::new(screens::ScreenStore::new(
            dir.to_path_buf(),
        )));
        hub
    }

    async fn call(
        state: AppState,
        method: &str,
        path: &str,
        origin: Option<&str>,
        body: String,
    ) -> (StatusCode, String) {
        let mut request = Request::builder()
            .method(method)
            .uri(path)
            .header(header::HOST, "127.0.0.1:2943")
            .header(header::CONTENT_TYPE, "application/json");
        if let Some(origin) = origin {
            request = request.header(header::ORIGIN, origin);
        }
        let response = router(state)
            .oneshot(request.body(Body::from(body)).unwrap())
            .await
            .unwrap();
        let status = response.status();
        let body = axum::body::to_bytes(response.into_body(), usize::MAX)
            .await
            .unwrap();
        (status, String::from_utf8_lossy(&body).into_owned())
    }

    fn screen_json(id: &str) -> String {
        serde_json::json!({
            "schemaVersion": 1, "id": id, "name": "Test", "grid": { "columns": 4, "rows": 2 },
            "widgets": [{ "type": "ship", "x": 0, "y": 0, "w": 4, "h": 1 }]
        })
        .to_string()
    }

    #[tokio::test]
    async fn the_screens_api_saves_lists_and_deletes() {
        let dir = tempfile::tempdir().unwrap();
        let hub = with_screens(dir.path());
        let me = Some("http://127.0.0.1:2943");
        assert_eq!(
            call(hub.clone(), "GET", "/api/screens", None, String::new()).await,
            (StatusCode::OK, "[]".into())
        );
        let (code, _) = call(
            hub.clone(),
            "PUT",
            "/api/screens/mon-ecran",
            me,
            screen_json("mon-ecran"),
        )
        .await;
        assert_eq!(code, StatusCode::NO_CONTENT);
        assert!(dir.path().join("mon-ecran.json").exists());
        let (code, body) = call(hub.clone(), "GET", "/api/screens", None, String::new()).await;
        assert_eq!(code, StatusCode::OK);
        assert!(body.contains("\"mon-ecran\""));
        let (code, _) = call(
            hub.clone(),
            "DELETE",
            "/api/screens/mon-ecran",
            me,
            String::new(),
        )
        .await;
        assert_eq!(code, StatusCode::NO_CONTENT);
        let (code, _) = call(hub, "DELETE", "/api/screens/mon-ecran", me, String::new()).await;
        assert_eq!(code, StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn the_screens_api_refuses_other_sites_invalid_screens_and_big_bodies() {
        let dir = tempfile::tempdir().unwrap();
        let hub = with_screens(dir.path());
        let (code, _) = call(
            hub.clone(),
            "PUT",
            "/api/screens/x",
            Some("https://evil.example"),
            screen_json("x"),
        )
        .await;
        assert_eq!(code, StatusCode::FORBIDDEN);
        let (code, _) = call(
            hub.clone(),
            "DELETE",
            "/api/screens/x",
            Some("https://evil.example"),
            String::new(),
        )
        .await;
        assert_eq!(code, StatusCode::FORBIDDEN);

        let (code, body) = call(hub.clone(), "PUT", "/api/screens/x", None, screen_json("y")).await;
        assert_eq!(code, StatusCode::BAD_REQUEST);
        assert!(body.contains("errors"));
        let (code, _) = call(hub.clone(), "PUT", "/api/screens/x", None, "{ nope".into()).await;
        assert_eq!(code, StatusCode::BAD_REQUEST);
        let big = format!("{{\"name\": \"{}\"}}", "a".repeat(screens::MAX_BYTES + 1));
        let (code, _) = call(hub, "PUT", "/api/screens/x", None, big).await;
        assert_eq!(code, StatusCode::PAYLOAD_TOO_LARGE);
        assert!(std::fs::read_dir(dir.path()).map_or(true, |mut d| d.next().is_none()));
    }

    #[tokio::test]
    async fn the_play_time_is_changed_only_from_the_dashboard_on_this_pc() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("playtime.json");
        let store = std::sync::Arc::new(crate::playtime::PlayStore::open(path.clone()));
        let with_store = |lan: bool| {
            let mut hub = state_with(lan);
            hub.playtime = Some(store.clone());
            hub
        };
        let hub = with_store(false);
        let me = Some("http://127.0.0.1:2943");
        let hours = |h: f64| serde_json::json!({ "startHours": h }).to_string();
        let (code, _) = call_here(
            hub.clone(),
            "PUT",
            "/api/playtime",
            Some("https://evil.example"),
            hours(10.0),
        )
        .await;
        assert_eq!(code, StatusCode::FORBIDDEN);
        let (code, _) = call_here(
            hub.clone(),
            "POST",
            "/api/playtime/reset",
            Some("https://evil.example"),
            r#"{"total":true,"history":true}"#.into(),
        )
        .await;
        assert_eq!(code, StatusCode::FORBIDDEN);
        // From another device of the local network (`--lan`).
        let peer = SocketAddr::new("192.168.1.30".parse().unwrap(), 50000);
        let (code, _) = send(
            with_store(true),
            Request::put("/api/playtime")
                .header(header::HOST, "127.0.0.1:2943")
                .extension(axum::extract::ConnectInfo(peer)),
        )
        .await;
        assert_eq!(code, StatusCode::FORBIDDEN);
        assert!(!path.exists());
        let (code, _) = call_here(hub.clone(), "PUT", "/api/playtime", me, hours(-3.0)).await;
        assert_eq!(code, StatusCode::BAD_REQUEST);
        let (code, body) = call_here(hub.clone(), "PUT", "/api/playtime", me, hours(120.5)).await;
        assert_eq!(code, StatusCode::OK);
        assert!(body.contains("\"totalSeconds\":433800"));
        assert!(path.exists());
        let (code, body) = call_here(
            hub.clone(),
            "POST",
            "/api/playtime/reset",
            me,
            r#"{"total":true,"history":false}"#.into(),
        )
        .await;
        assert_eq!(code, StatusCode::OK);
        assert!(body.contains("\"totalSeconds\":0"));
        let (code, body) = call_here(hub, "GET", "/api/playtime", None, String::new()).await;
        assert_eq!(code, StatusCode::OK);
        assert!(body.contains("\"sessions\":[]"));
    }

    /// `call` from this PC (a loopback peer).
    async fn call_here(
        state: AppState,
        method: &str,
        path: &str,
        origin: Option<&str>,
        body: String,
    ) -> (StatusCode, String) {
        let peer = SocketAddr::new(std::net::Ipv4Addr::LOCALHOST.into(), 50000);
        let mut request = Request::builder()
            .method(method)
            .uri(path)
            .header(header::HOST, "127.0.0.1:2943")
            .header(header::CONTENT_TYPE, "application/json")
            .extension(axum::extract::ConnectInfo(peer));
        if let Some(origin) = origin {
            request = request.header(header::ORIGIN, origin);
        }
        let response = router(state)
            .oneshot(request.body(Body::from(body)).unwrap())
            .await
            .unwrap();
        let status = response.status();
        let body = axum::body::to_bytes(response.into_body(), usize::MAX)
            .await
            .unwrap();
        (status, String::from_utf8_lossy(&body).into_owned())
    }

    #[tokio::test]
    async fn the_screens_api_needs_a_store() {
        let (code, _) = call(state(), "GET", "/api/screens", None, String::new()).await;
        assert_eq!(code, StatusCode::SERVICE_UNAVAILABLE);
    }

    #[tokio::test]
    async fn a_passphrase_typed_in_the_dashboard_goes_to_the_bridge() {
        let got = std::sync::Arc::new(std::sync::Mutex::new(None::<String>));
        let mut hub = state();
        let sink = got.clone();
        hub.on_passphrase = Some(std::sync::Arc::new(move |p| {
            *sink.lock().unwrap() = Some(p)
        }));
        let me = Some("http://127.0.0.1:2943");
        let body = |p: &str| serde_json::json!({ "passphrase": p }).to_string();

        let (code, _) = call(
            hub.clone(),
            "POST",
            "/api/passphrase",
            Some("https://evil.example"),
            body("pilot-vanguard-missile"),
        )
        .await;
        assert_eq!(code, StatusCode::FORBIDDEN);
        let (code, text) = call(hub.clone(), "POST", "/api/passphrase", me, body("  ")).await;
        assert_eq!(
            (code, text.contains("vide")),
            (StatusCode::BAD_REQUEST, true)
        );
        let (code, _) = call(hub.clone(), "POST", "/api/passphrase", me, body("été")).await;
        assert_eq!(code, StatusCode::BAD_REQUEST);
        assert_eq!(*got.lock().unwrap(), None);

        let (code, text) = call(
            hub,
            "POST",
            "/api/passphrase",
            me,
            body(" pilot-vanguard-missile \n"),
        )
        .await;
        assert_eq!(code, StatusCode::ACCEPTED);
        assert!(
            !text.contains("pilot"),
            "the answer never repeats the passphrase"
        );
        assert_eq!(
            got.lock().unwrap().as_deref(),
            Some("pilot-vanguard-missile")
        );

        let (code, _) = call(
            state(),
            "POST",
            "/api/passphrase",
            me,
            body("pilot-vanguard-missile"),
        )
        .await;
        assert_eq!(code, StatusCode::CONFLICT);
    }
}
