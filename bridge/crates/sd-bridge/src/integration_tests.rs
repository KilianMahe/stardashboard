//! End-to-end tests of the bridge against the SDK's mock telemetry service: game connection,
//! WebSocket protocol, reconnection and a refused passphrase.

use std::net::{Ipv4Addr, SocketAddr};
use std::time::Duration;

use futures_util::{SinkExt, StreamExt};
use sc_telemetry_client::Passphrase;
use sc_telemetry_mock::{AfterFrames, MockServer, sample_frames};
use sd_core::protocol::PassphraseSource;
use serde_json::Value;
use tokio::net::TcpStream;
use tokio::sync::oneshot;
use tokio::time::timeout;
use tokio_tungstenite::tungstenite::Message;
use tokio_tungstenite::{MaybeTlsStream, WebSocketStream, connect_async};

use crate::app::{App, Game};
use crate::demo;

const PASSPHRASE: &str = "integration-test-passphrase";
const WAIT: Duration = Duration::from_secs(10);

type Socket = WebSocketStream<MaybeTlsStream<TcpStream>>;

/// A bridge on a free loopback port, stopped when dropped.
struct Bridge {
    addr: SocketAddr,
    _stop: oneshot::Sender<()>,
}

async fn bridge(game: Game) -> Bridge {
    let listen = SocketAddr::from((Ipv4Addr::LOCALHOST, 0));
    let app = App::start(game, listen, false)
        .await
        .expect("bridge starts");
    let addr = app.addr;
    let (stop, stopped) = oneshot::channel::<()>();
    tokio::spawn(app.serve(async {
        let _ = stopped.await;
    }));
    Bridge { addr, _stop: stop }
}

fn real_game(mock: &MockServer, passphrase: &str) -> Game {
    Game::Real {
        addr: mock.addr().to_string(),
        source: PassphraseSource::Environment,
        passphrase: Passphrase::parse(passphrase).unwrap(),
    }
}

async fn connect(bridge: &Bridge) -> Socket {
    let (socket, _) = connect_async(format!("ws://{}/ws", bridge.addr))
        .await
        .expect("WebSocket handshake");
    socket
}

/// The next JSON message from the bridge.
async fn next(socket: &mut Socket) -> Value {
    loop {
        let message = timeout(WAIT, socket.next())
            .await
            .expect("a message in time")
            .expect("the socket stays open")
            .expect("a valid frame");
        if message.is_text() {
            return serde_json::from_str(message.to_text().unwrap()).expect("JSON message");
        }
    }
}

/// Reads messages until one matches, and returns it.
async fn until(socket: &mut Socket, what: &str, matches: impl Fn(&Value) -> bool) -> Value {
    timeout(WAIT, async {
        loop {
            let message = next(socket).await;
            if matches(&message) {
                return message;
            }
        }
    })
    .await
    .unwrap_or_else(|_| panic!("no {what} in time"))
}

fn is_status(game: &'static str) -> impl Fn(&Value) -> bool {
    move |message| message["type"] == "status" && message["game"] == game
}

#[tokio::test]
async fn a_browser_gets_hello_status_snapshot_then_deltas() {
    let mock = MockServer::builder()
        .frames(sample_frames(200))
        .interval(Duration::from_millis(20))
        .passphrase(PASSPHRASE)
        .start()
        .await;
    let bridge = bridge(real_game(&mock, PASSPHRASE)).await;
    let mut socket = connect(&bridge).await;

    let hello = next(&mut socket).await;
    assert_eq!(hello["type"], "hello");
    assert_eq!(hello["protocol"], sd_core::protocol::PROTOCOL_VERSION);
    assert_eq!(next(&mut socket).await["type"], "status");
    assert_eq!(next(&mut socket).await["type"], "snapshot");

    until(&mut socket, "connected status", is_status("connected")).await;
    let delta = until(&mut socket, "heart rate delta", |message| {
        message["type"] == "delta" && message["changed"]["heart_rate"].is_object()
    })
    .await;
    let first = delta["seq"].as_u64().unwrap();
    let later = until(&mut socket, "a later delta", |message| {
        message["type"] == "delta"
    })
    .await;
    assert!(
        later["seq"].as_u64().unwrap() > first,
        "sequence numbers grow"
    );
}

#[tokio::test]
async fn deltas_are_capped_at_20_hz() {
    // The mock sends 200 frames per second, each one different.
    let mock = MockServer::builder()
        .frames(sample_frames(2_000))
        .interval(Duration::from_millis(5))
        .passphrase(PASSPHRASE)
        .start()
        .await;
    let bridge = bridge(real_game(&mock, PASSPHRASE)).await;
    let mut socket = connect(&bridge).await;
    until(&mut socket, "first delta", |message| {
        message["type"] == "delta"
    })
    .await;

    let mut deltas = 0;
    let window = tokio::time::sleep(Duration::from_secs(1));
    tokio::pin!(window);
    loop {
        tokio::select! {
            () = &mut window => break,
            message = next(&mut socket) => {
                if message["type"] == "delta" {
                    deltas += 1;
                }
            }
        }
    }
    assert!((5..=21).contains(&deltas), "{deltas} deltas in one second");
}

#[tokio::test]
async fn the_bridge_reconnects_when_the_stream_ends() {
    let mock = MockServer::builder()
        .frames(sample_frames(10))
        .interval(Duration::from_millis(20))
        .after_frames(AfterFrames::EndStream)
        .passphrase(PASSPHRASE)
        .start()
        .await;
    let bridge = bridge(real_game(&mock, PASSPHRASE)).await;
    let mut socket = connect(&bridge).await;

    until(&mut socket, "connected status", is_status("connected")).await;
    until(
        &mut socket,
        "disconnected status",
        is_status("disconnected"),
    )
    .await;
    until(&mut socket, "connected again", is_status("connected")).await;
    let counters = mock.wait_for_stream_opens(2, WAIT).await;
    assert!(counters.stream_opens >= 2);
}

#[tokio::test]
async fn the_bridge_reconnects_after_a_stream_error() {
    let mock = MockServer::builder()
        .frames(sample_frames(10))
        .interval(Duration::from_millis(20))
        .after_frames(AfterFrames::Abort {
            code: tonic::Code::Unavailable,
            message: "test outage".to_owned(),
        })
        .passphrase(PASSPHRASE)
        .start()
        .await;
    let bridge = bridge(real_game(&mock, PASSPHRASE)).await;
    let mut socket = connect(&bridge).await;

    until(&mut socket, "connected status", is_status("connected")).await;
    let down = until(
        &mut socket,
        "disconnected status",
        is_status("disconnected"),
    )
    .await;
    assert!(
        down["last_error"].is_string(),
        "the error is reported: {down}"
    );
    until(&mut socket, "connected again", is_status("connected")).await;
}

#[tokio::test]
async fn a_refused_passphrase_is_reported_and_not_retried() {
    let mock = MockServer::builder()
        .frames(sample_frames(10))
        .passphrase(PASSPHRASE)
        .start()
        .await;
    let bridge = bridge(real_game(&mock, "wrong-passphrase")).await;
    let mut socket = connect(&bridge).await;

    until(
        &mut socket,
        "unauthenticated status",
        is_status("unauthenticated"),
    )
    .await;
    let status: Value = http_status(&bridge).await;
    assert_eq!(status["game"], "unauthenticated");
    // No retry with the same passphrase: the game throttles them.
    tokio::time::sleep(Duration::from_millis(1_500)).await;
    let opens = mock.counters().stream_opens;
    tokio::time::sleep(Duration::from_millis(1_500)).await;
    assert_eq!(mock.counters().stream_opens, opens);
}

#[tokio::test]
async fn without_a_passphrase_the_bridge_does_not_connect() {
    let mock = MockServer::builder().passphrase(PASSPHRASE).start().await;
    let bridge = bridge(Game::Real {
        addr: mock.addr().to_string(),
        source: PassphraseSource::Missing,
        passphrase: None,
    })
    .await;
    let mut socket = connect(&bridge).await;
    assert_eq!(next(&mut socket).await["type"], "hello");
    let status = next(&mut socket).await;
    assert_eq!(status["game"], "no_passphrase");
    assert_eq!(status["passphrase"]["kind"], "missing");
    tokio::time::sleep(Duration::from_millis(500)).await;
    assert_eq!(mock.counters().stream_opens, 0);
}

#[tokio::test]
async fn the_demo_loops_without_the_reconnect_backoff() {
    let server = MockServer::builder()
        .frames(sample_frames(5))
        .interval(Duration::from_millis(20))
        .after_frames(AfterFrames::EndStream)
        .passphrase(PASSPHRASE)
        .start()
        .await;
    let started = std::time::Instant::now();
    let game = Game::Demo(demo::DemoGame {
        server,
        passphrase: PASSPHRASE.to_owned(),
    });
    let app = App::start(game, SocketAddr::from((Ipv4Addr::LOCALHOST, 0)), false)
        .await
        .expect("bridge starts");
    let counters = app
        .demo_server()
        .expect("demo mode")
        .wait_for_stream_opens(4, WAIT)
        .await;
    assert!(counters.stream_opens >= 4);
    // Four 100 ms sessions; with the client's backoff (1 s, then 2 s) it would take over 3 s.
    let elapsed = started.elapsed();
    assert!(
        elapsed < Duration::from_millis(1500),
        "4 sessions took {elapsed:?}"
    );
}

#[tokio::test]
async fn demo_mode_streams_the_scenario() {
    let bridge = bridge(Game::Demo(demo::start().await)).await;
    let mut socket = connect(&bridge).await;
    let status = until(&mut socket, "connected status", is_status("connected")).await;
    assert_eq!(status["demo"], true);
    assert_eq!(status["passphrase"]["kind"], "demo");
    until(&mut socket, "on-foot locomotion", |message| {
        let fields = match message["type"].as_str() {
            Some("snapshot") => &message["fields"],
            Some("delta") => &message["changed"],
            _ => return false,
        };
        fields["locomotion"]["value"]["name"].is_string()
    })
    .await;
}

/// `GET /api/status` over a plain TCP connection.
async fn http_status(bridge: &Bridge) -> Value {
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    let mut stream = TcpStream::connect(bridge.addr).await.unwrap();
    let request = format!(
        "GET /api/status HTTP/1.1\r\nHost: {}\r\nConnection: close\r\n\r\n",
        bridge.addr
    );
    stream.write_all(request.as_bytes()).await.unwrap();
    let mut response = String::new();
    stream.read_to_string(&mut response).await.unwrap();
    let body = response.split("\r\n\r\n").nth(1).expect("a body");
    serde_json::from_str(body).expect("JSON status")
}

async fn trigger(socket: &mut Socket, request: u32, action: &str) {
    let message = serde_json::json!({ "type": "trigger", "request": request, "action": action });
    socket
        .send(Message::text(message.to_string()))
        .await
        .expect("trigger sent");
}

fn is_result(request: u32) -> impl Fn(&Value) -> bool {
    move |message| message["type"] == "action_result" && message["request"] == request
}

async fn game_with_actions() -> (MockServer, Bridge, Socket) {
    let mock = MockServer::builder()
        .frames(sample_frames(3))
        .after_frames(AfterFrames::Freeze)
        .actions([
            ("v_lights", "vehicle"),
            ("v_toggle_landing_system", "vehicle"),
        ])
        .passphrase(PASSPHRASE)
        .start()
        .await;
    let bridge = bridge(real_game(&mock, PASSPHRASE)).await;
    let mut socket = connect(&bridge).await;
    until(&mut socket, "the allowlist in the status", |message| {
        message["type"] == "status" && message["actions"].as_array().is_some_and(|a| a.len() == 2)
    })
    .await;
    (mock, bridge, socket)
}

#[tokio::test]
async fn a_click_triggers_one_allowlisted_action() {
    let (mock, _bridge, mut socket) = game_with_actions().await;
    trigger(&mut socket, 1, "v_lights").await;
    let result = until(&mut socket, "the action result", is_result(1)).await;
    assert_eq!(result["status"], "ok");
    assert_eq!(result["action"], "v_lights");
    let calls = mock.wait_for_trigger_calls(1, WAIT).await;
    assert_eq!(calls, ["v_lights"]);
}

#[tokio::test]
async fn an_action_outside_the_allowlist_is_refused() {
    let (mock, _bridge, mut socket) = game_with_actions().await;
    trigger(&mut socket, 7, "v_self_destruct").await;
    let result = until(&mut socket, "the action result", is_result(7)).await;
    assert_eq!(result["status"], "not_allowed");
    assert!(mock.counters().trigger_calls.is_empty());
}

#[tokio::test]
async fn triggers_faster_than_a_click_are_refused() {
    let (mock, _bridge, mut socket) = game_with_actions().await;
    trigger(&mut socket, 1, "v_lights").await;
    trigger(&mut socket, 2, "v_lights").await;
    // The two results may come in either order: wait for both.
    let mut second = None;
    let mut first = None;
    while first.is_none() || second.is_none() {
        let result = until(&mut socket, "both results", |m| {
            is_result(1)(m) || is_result(2)(m)
        })
        .await;
        if result["request"] == 2 {
            second = Some(result);
        } else {
            first = Some(result);
        }
    }
    assert_eq!(second.unwrap()["status"], "too_fast");
    assert_eq!(first.unwrap()["status"], "ok");
    tokio::time::sleep(Duration::from_millis(200)).await;
    assert_eq!(mock.counters().trigger_calls.len(), 1);
}

#[tokio::test]
async fn the_recorder_writes_the_game_frames() {
    let mock = MockServer::builder()
        .frames(sample_frames(20))
        .interval(Duration::from_millis(20))
        .after_frames(AfterFrames::Freeze)
        .passphrase(PASSPHRASE)
        .start()
        .await;
    let path = std::env::temp_dir().join(format!("sd-record-{}.capture", std::process::id()));
    let app = App::start(
        real_game(&mock, PASSPHRASE),
        SocketAddr::from((Ipv4Addr::LOCALHOST, 0)),
        false,
    )
    .await
    .expect("bridge starts");
    app.record(&path).expect("capture file created");
    mock.wait_for_frames_sent(20, WAIT).await;
    tokio::time::sleep(Duration::from_millis(200)).await;
    let recorded = sc_telemetry_mock::capture::read_file(&path).expect("a valid capture");
    std::fs::remove_file(&path).ok();
    assert!(!recorded.is_empty());
    assert!(
        recorded
            .iter()
            .all(|frame| sample_frames(20).contains(frame))
    );
}

/// The configuration assistant against a demo bridge, through the relay as an AI client uses it:
/// every tool answers, none gives a value of the game, none acts on the game.
#[tokio::test]
async fn the_assistant_sees_and_triggers_nothing_of_the_game() {
    use crate::mcp::{Target, answer};
    use std::sync::Arc;

    let dir = tempfile::tempdir().unwrap();
    // The demo's game, kept here to count the actions it receives.
    let demo = demo::start().await;
    let passphrase = demo.passphrase.clone();
    let listen = SocketAddr::from((Ipv4Addr::LOCALHOST, 0));
    let mut app = App::start(real_game(&demo.server, &passphrase), listen, false)
        .await
        .unwrap();
    app.set_screens(crate::screens::ScreenStore::new(dir.path().join("screens")));
    app.set_overlay_store(crate::overlay_store::OverlayStore::new(
        dir.path().join("overlay.json"),
    ));
    let file = crate::settings::SettingsFile::new(dir.path().join("settings.json"));
    let settings = Arc::new(crate::settings::SettingsStore::new(
        file,
        crate::settings::Settings::default(),
        (0, false),
    ));
    let mcp = app.set_mcp(settings, dir.path().to_owned()).unwrap();
    mcp.set_enabled(true).unwrap();
    let addr = app.addr;
    let mut status = app.status();
    let (stop, stopped) = oneshot::channel::<()>();
    tokio::spawn(app.serve(async {
        let _ = stopped.await;
    }));
    // The game data flows: the demo is connected.
    timeout(WAIT, async {
        while status.borrow_and_update().game != sd_core::protocol::GameStatus::Connected {
            status.changed().await.unwrap();
        }
    })
    .await
    .expect("demo connected");
    tokio::time::sleep(Duration::from_millis(500)).await;

    let target = Arc::new(Target {
        port: addr.port(),
        dir: dir.path().to_owned(),
    });
    let ask = |id: u32, name: &str, arguments: Value| {
        let target = target.clone();
        let line = serde_json::json!({ "jsonrpc": "2.0", "id": id, "method": "tools/call",
            "params": { "name": name, "arguments": arguments } })
        .to_string();
        async move {
            tokio::task::spawn_blocking(move || answer(&line, &target).unwrap())
                .await
                .unwrap()
        }
    };
    let mut answers = Vec::new();
    let list = ask(1, "list_screens", serde_json::json!({})).await;
    answers.push(list.to_string());
    let pilot = ask(2, "get_screen", serde_json::json!({ "id": "pilot" })).await;
    let text = pilot["result"]["content"][0]["text"].as_str().unwrap();
    let mut screen: Value = serde_json::from_str::<Value>(text).unwrap()["screen"].clone();
    answers.push(pilot.to_string());
    screen["name"] = "Pilote IA".into();
    let saved = ask(
        3,
        "save_screen",
        serde_json::json!({ "screen": screen, "baseRevision": "none" }),
    )
    .await;
    assert_eq!(saved["result"]["isError"], false, "{saved}");
    answers.push(saved.to_string());
    for (id, name, arguments) in [
        (4, "get_overlay", serde_json::json!({})),
        (5, "list_widget_types", serde_json::json!({})),
        (6, "list_data", serde_json::json!({})),
        (7, "list_actions", serde_json::json!({})),
        (
            8,
            "set_view_screen",
            serde_json::json!({ "view": "pilot", "screenId": "pilot" }),
        ),
        (
            9,
            "save_screen",
            serde_json::json!({ "screen": { "id": "x" }, "baseRevision": "none" }),
        ),
        (
            10,
            "delete_screen",
            serde_json::json!({ "id": "crew", "baseRevision": "none" }),
        ),
        (11, "trigger", serde_json::json!({ "action": "v_lights" })),
        (12, "get_fields", serde_json::json!({})),
        (13, "undo_last_change", serde_json::json!({})),
    ] {
        answers.push(ask(id, name, arguments).await.to_string());
    }
    let unknown = ask(14, "trigger", serde_json::json!({})).await;
    assert_eq!(unknown["result"]["isError"], true);
    // Straight to the route: a web page (Origin) and a wrong token are refused.
    let body = r#"{"tool":"list_screens","arguments":{}}"#;
    let wrong = tokio::task::spawn_blocking(move || {
        crate::mcp::post(addr, &"00".repeat(32), body).unwrap()
    })
    .await
    .unwrap();
    assert_eq!(wrong.0, 401);
    answers.push(String::from_utf8_lossy(&wrong.1).into_owned());

    let everything = answers.join("\n");
    for secret in [
        passphrase.as_str(),
        "Pilote Démo",
        "Vaisseau Démo",
        "Chantier Démo",
        "demo_eu_042",
        "pub_euw1b",
    ] {
        assert!(!everything.contains(secret), "an answer holds « {secret} »");
    }
    // The game's actions are on offer (the demo accepts them), and none was triggered.
    tokio::time::sleep(Duration::from_millis(300)).await;
    assert!(demo.server.counters().trigger_calls.is_empty());
    drop(stop);
}
