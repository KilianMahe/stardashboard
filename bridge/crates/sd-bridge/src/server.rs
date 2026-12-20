//! Web server of the bridge: the embedded dashboard, the status page, the status API and the
//! WebSocket (`/ws`).

use std::net::SocketAddr;

use axum::Router;
use axum::extract::ws::{Message, WebSocket, WebSocketUpgrade};
use axum::extract::{Request, State};
use axum::http::{HeaderMap, StatusCode, Uri, header};
use axum::middleware::{self, Next};
use axum::response::{Html, IntoResponse, Json, Response};
use axum::routing::get;
use std::time::Duration;

use sd_core::protocol::{BridgeStatus, ClientMessage, MIN_TRIGGER_GAP_MS, ServerMessage};
use tokio::net::TcpListener;
use tokio::sync::broadcast::error::RecvError;
use tokio::sync::mpsc;
use tokio::time::Instant;

use crate::hub::Hub;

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
    Router::new()
        .route("/api/status", get(api_status))
        .route("/status", get(status_page))
        .route("/ws", get(ws_upgrade))
        .fallback(get(asset))
        .layer(middleware::from_fn_with_state(state.clone(), guard_host))
        .with_state(state)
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
    axum::serve(listener, router(state))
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
fn same_origin(headers: &HeaderMap) -> bool {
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
                    let Ok(ClientMessage::Trigger { request, action }) = serde_json::from_str(&text) else {
                        continue;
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
}
