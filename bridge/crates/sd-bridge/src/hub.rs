//! Turns telemetry frames into the messages of the WebSocket protocol and shares them with every
//! browser.
//!
//! The publisher reads the newest frame at most [`MAX_RATE_HZ`] times a second, reads every field
//! of the SDK's catalog, and publishes a `delta` when a field changed. A browser that connects gets
//! the current `snapshot`, then the deltas that follow it.

use std::collections::BTreeMap;
use std::sync::Arc;
use std::time::Duration;

use sd_core::context::ContextTracker;
use tokio::time::Instant;

use sc_field_catalog::{FIELDS, Surface, Value, format};
use sc_telemetry_client::ContractLatch;
use sc_telemetry_client::stream::{
    ActionsReceiver, ChannelReceiver, ConnectionStatus, ContractReceiver, FrameReceiver,
    StatusReceiver,
};
use sc_telemetry_proto::v1::{GameDebugInfo, GameState, TelemetryStreamResponse};
use sd_core::protocol::{
    BridgeStatus, FieldValue, GameStatus, MAX_RATE_HZ, STALE_AFTER_MS, ServerMessage, diff,
};
use serde_json::json;
use tokio::sync::{broadcast, watch};
use tokio::time::MissedTickBehavior;

/// Field values by field id.
pub type Fields = BTreeMap<String, FieldValue>;

/// The state every browser starts from: the fields and the `seq` of the last message that
/// changed them.
#[derive(Debug, Clone, Default)]
pub struct Snapshot {
    pub seq: u64,
    pub fields: Arc<Fields>,
}

impl Snapshot {
    /// The `snapshot` message.
    #[must_use]
    pub fn message(&self) -> ServerMessage {
        ServerMessage::Snapshot {
            seq: self.seq,
            fields: (*self.fields).clone(),
        }
    }
}

/// A message to forward to every browser, already serialized.
#[derive(Debug, Clone)]
pub struct Event {
    /// `seq` of a `delta`, `None` for a `status`.
    pub seq: Option<u64>,
    pub json: Arc<str>,
}

/// What the publisher shares with the web server.
#[derive(Clone)]
pub struct Hub {
    pub status: watch::Receiver<BridgeStatus>,
    pub snapshot: watch::Receiver<Snapshot>,
    pub events: broadcast::Sender<Event>,
    /// The game's live channel and allowlist, to trigger actions. `None` without a passphrase.
    pub game: Option<GameLink>,
    /// The player's screens (`/api/screens`). `None`: the API answers 503.
    pub screens: Option<Arc<crate::screens::ScreenStore>>,
    /// Takes a passphrase typed in the dashboard (checked, trimmed). `None`: not accepted here.
    pub on_passphrase: Option<Arc<dyn Fn(String) + Send + Sync>>,
    /// The player's settings (`/api/settings`). `None`: the API answers 503.
    pub settings: Option<Arc<crate::settings::SettingsStore>>,
    /// Restarts the bridge to apply the settings (`POST /api/restart`).
    pub on_restart: Option<Arc<dyn Fn() + Send + Sync>>,
    /// The in-game overlay, shown or hidden by the settings. `None`: no overlay here.
    pub overlay: Option<Arc<crate::overlay::Host>>,
    /// The overlay's layout (`/api/overlay`). `None`: the API answers 503.
    pub overlay_store: Option<Arc<crate::overlay_store::OverlayStore>>,
    /// The overlay's global shortcuts. `None`: none here.
    pub hotkeys: Option<Arc<crate::hotkeys::Hotkeys>>,
    /// The overlay's frame rate measure (`/api/overlay/bench`).
    pub bench: Arc<crate::overlay::Bench>,
    /// The play time (`/api/playtime`). `None`: the API answers 503.
    pub playtime: Option<Arc<crate::playtime::PlayStore>>,
    /// The configuration assistant (`/api/mcp/*`), with its own state. `None`: no such routes.
    pub mcp: Option<Arc<crate::mcp_config::McpConfig>>,
}

/// What the web server needs to trigger a game action.
#[derive(Clone)]
pub struct GameLink {
    pub channel: ChannelReceiver,
    pub actions: ActionsReceiver,
}

/// The sending half of the hub, owned by the publisher tasks.
pub struct HubWriter {
    status: watch::Sender<BridgeStatus>,
    snapshot: watch::Sender<Snapshot>,
    events: broadcast::Sender<Event>,
    /// The play time, added to the fields (`sd.play_session`, `sd.play_total`).
    pub playtime: std::sync::OnceLock<Arc<crate::playtime::PlayStore>>,
}

/// Creates a hub with this initial status and no field.
#[must_use]
pub fn hub(status: BridgeStatus) -> (HubWriter, Hub) {
    let (status_tx, status_rx) = watch::channel(status);
    let (snapshot_tx, snapshot_rx) = watch::channel(Snapshot::default());
    let (events, _) = broadcast::channel(256);
    (
        HubWriter {
            status: status_tx,
            snapshot: snapshot_tx,
            events: events.clone(),
            playtime: std::sync::OnceLock::new(),
        },
        Hub {
            status: status_rx,
            snapshot: snapshot_rx,
            events,
            game: None,
            screens: None,
            on_passphrase: None,
            settings: None,
            on_restart: None,
            overlay: None,
            overlay_store: None,
            hotkeys: None,
            bench: Arc::default(),
            playtime: None,
            mcp: None,
        },
    )
}

impl HubWriter {
    /// Replaces the fields; publishes a `delta` when something changed.
    pub fn publish_fields(&self, fields: Fields) {
        let current = self.snapshot.borrow().clone();
        // The game's state (menu, loading, in game): the overlay hides itself out of the game.
        let state = |fields: &Fields| fields.get("sd.game_state").map(|field| field.text.clone());
        if state(&current.fields) != state(&fields) {
            tracing::info!(
                game_state = state(&fields).as_deref().unwrap_or("-"),
                "game state"
            );
        }
        let seq = current.seq + 1;
        let Some(delta) = diff(seq, &current.fields, &fields) else {
            return;
        };
        self.snapshot.send_replace(Snapshot {
            seq,
            fields: Arc::new(fields),
        });
        let _ = self.events.send(Event {
            seq: Some(seq),
            json: delta.to_json().into(),
        });
    }

    /// Changes the status; publishes a `status` when it changed.
    pub fn update_status(&self, edit: impl FnOnce(&mut BridgeStatus)) {
        let changed = self.status.send_if_modified(|status| {
            let before = status.clone();
            edit(status);
            *status != before
        });
        if changed {
            let message = ServerMessage::Status(self.status.borrow().clone());
            let _ = self.events.send(Event {
                seq: None,
                json: message.to_json().into(),
            });
        }
    }
}

/// Reads every catalog field out of a frame, plus the bridge's own fields (`sd.*`).
#[must_use]
pub fn read_fields(frame: &TelemetryStreamResponse) -> Fields {
    let mut fields: Fields = FIELDS
        .iter()
        .filter_map(|def| {
            let value = def.read(frame)?;
            Some((
                def.id.to_owned(),
                FieldValue {
                    value: value_json(value),
                    text: format(def, value, Surface::Title),
                },
            ))
        })
        .collect();
    read_extra_fields(frame, &mut fields);
    fields
}

/// `sd.view` and `sd.environment`: the dashboard view that fits the player, and atmosphere or
/// space for a ship, debounced by `tracker` (`now_ms`: any steady clock).
pub fn insert_context(tracker: &mut ContextTracker, now_ms: u64, fields: &mut Fields) {
    let context = tracker.update(now_ms, sd_core::context::detect(fields));
    let Some(context) = context else {
        return;
    };
    let view = context.view.as_str();
    fields.insert(
        "sd.view".to_owned(),
        FieldValue {
            value: json!(view),
            text: view.to_owned(),
        },
    );
    if let Some(environment) = context.environment {
        let environment = environment.as_str();
        fields.insert(
            "sd.environment".to_owned(),
            FieldValue {
                value: json!(environment),
                text: environment.to_owned(),
            },
        );
    }
}

/// Fields the SDK catalog leaves out and the dashboard needs, under ids that start with `sd.`:
/// the game's state (`FRONT_END`, `LOADING`, `IN_GAME`), whether its menu is open, and its mode.
fn read_extra_fields(frame: &TelemetryStreamResponse, fields: &mut Fields) {
    read_location_path(frame, fields);
    read_weapons(frame, fields);
    let Some(game) = frame.game.as_ref() else {
        return;
    };
    let state = GameState::try_from(game.state).unwrap_or(GameState::Unspecified);
    let name = state
        .as_str_name()
        .strip_prefix("GAME_STATE_")
        .unwrap_or("UNSPECIFIED");
    fields.insert(
        "sd.game_state".to_owned(),
        FieldValue {
            value: json!({ "ordinal": game.state, "name": name }),
            text: name.replace('_', " "),
        },
    );
    fields.insert(
        "sd.menu_open".to_owned(),
        FieldValue {
            value: json!(game.menu_open),
            text: if game.menu_open { "ON" } else { "OFF" }.to_owned(),
        },
    );
    if !game.game_mode.is_empty() {
        fields.insert(
            "sd.game_mode".to_owned(),
            FieldValue {
                value: json!(game.game_mode),
                text: game.game_mode.clone(),
            },
        );
    }
    if let Some(debug) = game.debug.as_ref() {
        read_session(debug, fields);
    }
}

/// Session fields the catalog does not read: shard, universe clock and server frame statistics.
/// The game sends them only while `server.game.telemetry.debug.displayinfo` is on.
fn read_session(debug: &GameDebugInfo, fields: &mut Fields) {
    let mut put = |id: &str, value: serde_json::Value, text: String| {
        fields.insert(id.to_owned(), FieldValue { value, text });
    };
    let shard = debug.shard_name.as_ref().or(debug.shard_id.as_ref());
    if let Some(shard) = shard {
        put("sd.shard", json!(shard), shard.clone());
    }
    if let Some(id) = debug.shard_id.as_ref() {
        put("sd.shard_id", json!(id), id.clone());
    }
    if debug.universe_time_unix_ms > 0 {
        let ms = debug.universe_time_unix_ms;
        let day = ms.rem_euclid(86_400_000) / 1000;
        put(
            "sd.universe_time",
            json!(ms),
            format!("{:02}:{:02}", day / 3600, day % 3600 / 60),
        );
    }
    if let Some(vram) = debug.vram.as_ref() {
        // The game's own video memory, out of the budget the driver gives it, in GB (GiB).
        let used = f64::from(vram.used_mb) / 1024.0;
        let budget = f64::from(vram.budget_mb) / 1024.0;
        put(
            "sd.vram",
            json!({ "current": used, "max": (vram.budget_mb > 0).then_some(budget) }),
            format!("{used:.1} / {budget:.1} GB"),
        );
        if vram.budget_mb > 0 {
            let percent = used / budget * 100.0;
            put("sd.vram_percent", json!(percent), format!("{percent:.0} %"));
        }
    }
    if let Some(server) = debug.server.as_ref() {
        put(
            "sd.server_frame_max",
            finite(server.max_frame_time_ms),
            format!("{:.1} ms", server.max_frame_time_ms),
        );
        put(
            "sd.server_hitches",
            json!(server.hitch_count),
            server.hitch_count.to_string(),
        );
    }
    if let Some(network) = debug.network.as_ref() {
        put(
            "sd.net_in",
            json!(network.bits_per_second_in),
            format!(
                "{:.0} kbit/s",
                f64::from(network.bits_per_second_in) / 1000.0
            ),
        );
        put(
            "sd.net_out",
            json!(network.bits_per_second_out),
            format!(
                "{:.0} kbit/s",
                f64::from(network.bits_per_second_out) / 1000.0
            ),
        );
    }
}

/// `sd.weapons`: each weapon of the ship, with its power, readiness and preset membership.
fn read_weapons(frame: &TelemetryStreamResponse, fields: &mut Fields) {
    let Some(weapons) = frame.weapons.as_ref() else {
        return;
    };
    let list: Vec<serde_json::Value> = weapons
        .weapons
        .iter()
        .map(|weapon| {
            json!({
                "name": weapon.name,
                "powered": weapon.is_powered,
                "ready": weapon.ready_to_fire,
                "preset": weapon.contained_in_preset,
            })
        })
        .collect();
    let ready = weapons.weapons.iter().filter(|w| w.ready_to_fire).count();
    fields.insert(
        "sd.weapons".to_owned(),
        FieldValue {
            value: serde_json::Value::Array(list),
            text: format!("{ready}/{}", weapons.weapons.len()),
        },
    );
}

fn value_json(value: Value<'_>) -> serde_json::Value {
    match value {
        Value::F32(v) => finite(v),
        Value::Bool(v) => json!(v),
        Value::I32(v) => json!(v),
        Value::I64(v) => json!(v),
        Value::U32(v) => json!(v),
        Value::Str(v) => json!(v),
        Value::Enum { ordinal, name } => json!({ "ordinal": ordinal, "name": name }),
        Value::Gauge { current, max } => json!({ "current": finite(current), "max": finite(max) }),
        Value::Availability { enabled, active } => json!({ "enabled": enabled, "active": active }),
    }
}

/// JSON has no NaN nor infinity: they become `null`.
fn finite(value: f32) -> serde_json::Value {
    if value.is_finite() {
        json!(value)
    } else {
        serde_json::Value::Null
    }
}

/// `sd.location_path`: the whole location hierarchy, outermost first, joined with ` › `.
fn read_location_path(frame: &TelemetryStreamResponse, fields: &mut Fields) {
    let names: Vec<&str> = frame
        .actor
        .as_ref()
        .and_then(|actor| actor.state.as_ref())
        .and_then(|state| state.location.as_ref())
        .map(|location| {
            location
                .hierarchy
                .iter()
                .map(|place| place.display_name.as_str())
                .filter(|name| !name.is_empty())
                .collect()
        })
        .unwrap_or_default();
    if names.is_empty() {
        return;
    }
    let path = names.join(" › ");
    fields.insert(
        "sd.location_path".to_owned(),
        FieldValue {
            value: json!(path),
            text: path,
        },
    );
}

/// The tracked contract as `sd.contract_*` fields: title, giver, current objective, progress
/// (a gauge of objectives completed) and the time limit in Unix milliseconds.
pub fn read_contract_fields(latch: &ContractLatch, fields: &mut Fields) {
    let Some(details) = latch
        .current()
        .and_then(|contract| contract.details.as_deref())
    else {
        return;
    };
    let mut text = |id: &str, value: &str| {
        if !value.is_empty() {
            fields.insert(
                id.to_owned(),
                FieldValue {
                    value: json!(value),
                    text: value.to_owned(),
                },
            );
        }
    };
    text("sd.contract_title", &details.title);
    text("sd.contract_giver", &details.giver_name);
    if let Some(objective) = &details.current_objective {
        text("sd.contract_objective", &objective.text);
    }
    fields.insert(
        "sd.contract_progress".to_owned(),
        FieldValue {
            value: json!({ "current": details.objectives_completed, "max": details.objectives_total }),
            text: format!("{}/{}", details.objectives_completed, details.objectives_total),
        },
    );
    if let Some(ends_at) = details.ends_at_unix_ms.filter(|ms: &i64| *ms > 0) {
        fields.insert(
            "sd.contract_ends_at".to_owned(),
            FieldValue {
                value: json!(ends_at),
                text: ends_at.to_string(),
            },
        );
    }
}

/// Publishes the newest frame's fields, at most [`MAX_RATE_HZ`] times a second, until the frame
/// channel closes. Marks the status `stale` while a session gives no frame for [`STALE_AFTER_MS`].
pub async fn run_fields(
    writer: Arc<HubWriter>,
    mut frames: FrameReceiver,
    mut contract: ContractReceiver,
) {
    let mut tick = tokio::time::interval(Duration::from_millis(1000 / u64::from(MAX_RATE_HZ)));
    tick.set_missed_tick_behavior(MissedTickBehavior::Skip);
    let stale_after = Duration::from_millis(STALE_AFTER_MS);
    let mut last_frame = Instant::now();
    let started = Instant::now();
    let mut context = ContextTracker::default();
    let mut quantum = QuantumStarts::default();
    loop {
        tick.tick().await;
        let contract_changed = contract.has_changed().unwrap_or(false);
        match frames.has_changed() {
            Ok(true) => {
                last_frame = Instant::now();
                writer.update_status(|status| status.stale = false);
            }
            Ok(false) => {
                let waiting = frames.borrow().is_some() && last_frame.elapsed() >= stale_after;
                writer.update_status(|status| status.stale = waiting);
                if !contract_changed {
                    continue;
                }
            }
            Err(_) => return,
        }
        let mut fields = frames
            .borrow_and_update()
            .as_ref()
            .map(read_fields)
            .unwrap_or_default();
        if !fields.is_empty() {
            read_contract_fields(&contract.borrow_and_update(), &mut fields);
            let now_ms = u64::try_from(started.elapsed().as_millis()).unwrap_or(u64::MAX);
            insert_context(&mut context, now_ms, &mut fields);
            quantum.insert(&mut fields);
            if let Some(playtime) = writer.playtime.get() {
                insert_playtime(playtime, &mut fields);
            }
        }
        writer.publish_fields(fields);
    }
}

/// The quantum distance and time left at the start of the jump, kept by the bridge so that every
/// page (one opened during the jump too) fills its gauges from the same start. The game gives
/// them only while travelling and never their total: the start is the largest value seen since
/// they appeared (the arrival time grows while the drive speeds up); it goes when they go (jump
/// over, cut short, or the next one). Started during a jump: from the first value seen.
#[derive(Debug, Default)]
pub struct QuantumStarts {
    distance: Option<f64>,
    eta: Option<f64>,
}

impl QuantumStarts {
    pub fn insert(&mut self, fields: &mut Fields) {
        for (id, start_id, start) in [
            ("qt_dist", "sd.qt_dist_start", &mut self.distance),
            ("qt_eta", "sd.qt_eta_start", &mut self.eta),
        ] {
            let value = fields
                .get(id)
                .and_then(|f| f.value.as_f64())
                .filter(|v| v.is_finite() && *v >= 0.0);
            *start = value.map(|v| start.map_or(v, |s: f64| s.max(v)));
            if let Some(start) = *start {
                fields.insert(
                    start_id.to_owned(),
                    FieldValue {
                        value: json!(start),
                        text: format!("{start:.0}"),
                    },
                );
            }
        }
    }
}

/// The play time of this launch and in total, in seconds (`2 h 05`).
fn insert_playtime(playtime: &crate::playtime::PlayStore, fields: &mut Fields) {
    let (session, total) = playtime.seconds();
    for (id, seconds) in [("sd.play_session", session), ("sd.play_total", total)] {
        fields.insert(
            id.to_owned(),
            FieldValue {
                value: json!(seconds),
                text: crate::playtime::text(seconds),
            },
        );
    }
}

/// Mirrors the game's allowlist into `status.actions`, until the channel closes.
pub async fn run_actions(writer: Arc<HubWriter>, mut actions: ActionsReceiver) {
    loop {
        let names: Vec<String> = actions
            .borrow_and_update()
            .as_deref()
            .map(|list| {
                list.iter()
                    .map(|action| action.action_name.clone())
                    .collect()
            })
            .unwrap_or_default();
        writer.update_status(|status| status.actions = names);
        if actions.changed().await.is_err() {
            return;
        }
    }
}

/// Mirrors the SDK's connection status into the bridge status, until the channel closes.
pub async fn run_status(writer: Arc<HubWriter>, mut status: StatusReceiver) {
    loop {
        let (game, error) = match &*status.borrow_and_update() {
            ConnectionStatus::Disconnected { last_error } => {
                (GameStatus::Disconnected, last_error.clone())
            }
            ConnectionStatus::Connecting | ConnectionStatus::Stale => {
                (GameStatus::Connecting, None)
            }
            ConnectionStatus::Connected => (GameStatus::Connected, None),
            ConnectionStatus::Unauthenticated => (
                GameStatus::Unauthenticated,
                Some("the game refused the telemetry passphrase".to_owned()),
            ),
        };
        writer.update_status(|bridge| {
            bridge.game = game;
            if error.is_some() || game == GameStatus::Connected {
                bridge.last_error = error;
            }
        });
        if status.changed().await.is_err() {
            return;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use sc_telemetry_mock::sample_frames;
    use sd_core::protocol::PassphraseSource;

    fn status() -> BridgeStatus {
        BridgeStatus {
            game: GameStatus::Disconnected,
            last_error: None,
            passphrase: PassphraseSource::Demo,
            lan: false,
            demo: true,
            stale: false,
            actions: vec![],
        }
    }

    #[test]
    fn reads_catalog_fields_from_a_frame() {
        let frame = &sample_frames(1)[0];
        let fields = read_fields(frame);
        let heart_rate = fields
            .get("heart_rate")
            .expect("the sample has a heart rate");
        assert_eq!(heart_rate.value, json!(60.0));
        assert!(heart_rate.text.contains("60"));
    }

    #[test]
    fn publishes_a_delta_only_on_change() {
        let (writer, hub) = hub(status());
        let mut events = hub.events.subscribe();
        let frames = sample_frames(2);

        writer.publish_fields(read_fields(&frames[0]));
        writer.publish_fields(read_fields(&frames[0]));
        writer.publish_fields(read_fields(&frames[1]));

        let first = events.try_recv().unwrap();
        let second = events.try_recv().unwrap();
        assert!(
            events.try_recv().is_err(),
            "no delta for an unchanged frame"
        );
        assert_eq!(first.seq, Some(1));
        assert_eq!(second.seq, Some(2));
        assert_eq!(hub.snapshot.borrow().seq, 2);
        let delta: serde_json::Value = serde_json::from_str(&second.json).unwrap();
        assert_eq!(delta["type"], "delta");
        assert_eq!(delta["changed"]["heart_rate"]["value"], json!(61.0));
    }

    #[test]
    fn reads_the_game_state_and_menu() {
        let mut frame = sample_frames(1).remove(0);
        frame.game = Some(sc_telemetry_proto::v1::GameFrame {
            state: GameState::Loading.into(),
            menu_open: true,
            game_mode: "Demo".to_owned(),
            debug: None,
        });
        let fields = read_fields(&frame);
        assert_eq!(fields["sd.game_state"].value["name"], "LOADING");
        assert_eq!(fields["sd.menu_open"].value, json!(true));
        assert_eq!(fields["sd.game_mode"].text, "Demo");
        assert!(!read_fields(&sample_frames(1)[0]).contains_key("sd.game_state"));
    }

    #[tokio::test(start_paused = true)]
    async fn a_session_without_frames_turns_stale() {
        let (writer, hub) = hub(status());
        let (frames_tx, frames_rx) = watch::channel(None);
        let (_contract_tx, contract_rx) = watch::channel(ContractLatch::default());
        tokio::spawn(run_fields(Arc::new(writer), frames_rx, contract_rx));
        frames_tx.send_replace(Some(sample_frames(1).remove(0)));
        tokio::time::sleep(Duration::from_millis(500)).await;
        assert!(!hub.status.borrow().stale);
        tokio::time::sleep(Duration::from_millis(STALE_AFTER_MS)).await;
        assert!(hub.status.borrow().stale);
        frames_tx.send_replace(Some(sample_frames(2).remove(1)));
        tokio::time::sleep(Duration::from_millis(100)).await;
        assert!(!hub.status.borrow().stale);
        frames_tx.send_replace(None);
        tokio::time::sleep(Duration::from_millis(STALE_AFTER_MS * 2)).await;
        assert!(
            !hub.status.borrow().stale,
            "no session, nothing to be stale"
        );
    }

    #[test]
    fn reads_the_location_path_and_the_tracked_contract() {
        let frames = crate::demo::scenario();
        let frame = &frames[0];
        let fields = read_fields(frame);
        let path = fields["sd.location_path"].value.as_str().unwrap();
        assert!(path.starts_with("Système Démo › "), "{path}");

        let mut latch = ContractLatch::default();
        latch.absorb(frame);
        let mut fields = Fields::new();
        read_contract_fields(&latch, &mut fields);
        assert!(!fields["sd.contract_title"].text.is_empty());
        assert!(
            fields["sd.contract_progress"].value["max"]
                .as_u64()
                .unwrap()
                > 0
        );
        read_contract_fields(&ContractLatch::default(), &mut Fields::new());
    }

    #[test]
    fn the_demo_goes_through_every_view() {
        let mut views: Vec<String> = Vec::new();
        let mut tracker = ContextTracker::default();
        let step = u64::try_from(crate::demo::INTERVAL.as_millis()).unwrap();
        for (i, frame) in crate::demo::scenario().iter().enumerate() {
            let mut fields = read_fields(frame);
            insert_context(&mut tracker, i as u64 * step, &mut fields);
            if let Some(view) = fields.get("sd.view") {
                let view = view.text.clone();
                if views.last() != Some(&view) {
                    views.push(view);
                }
            }
        }
        assert_eq!(views, ["on_foot", "pilot", "mining", "crew", "on_foot"]);
    }

    /// Replays a capture through the field reader and the context tracker, as the bridge does,
    /// and returns the views shown, in order.
    fn views_of(frames: &[TelemetryStreamResponse], step_ms: u64) -> Vec<String> {
        let mut views: Vec<String> = Vec::new();
        let mut tracker = ContextTracker::default();
        for (i, frame) in frames.iter().enumerate() {
            let mut fields = read_fields(frame);
            insert_context(&mut tracker, i as u64 * step_ms, &mut fields);
            if let Some(view) = fields.get("sd.view")
                && views.last() != Some(&view.text)
            {
                views.push(view.text.clone());
            }
        }
        views
    }

    #[test]
    fn a_replayed_capture_gives_the_same_views() {
        let frames = crate::demo::scenario();
        let path = std::env::temp_dir().join(format!("sd-replay-{}.capture", std::process::id()));
        sc_telemetry_mock::capture::write_file(&path, &frames).unwrap();
        let replayed = sc_telemetry_mock::capture::read_file(&path).unwrap();
        std::fs::remove_file(&path).ok();
        assert_eq!(views_of(&replayed, 100), views_of(&frames, 100));
    }

    #[test]
    fn a_short_blip_does_not_switch_the_view() {
        // Ten frames of mining in the middle of a pilot session, shorter than the debounce.
        let frames = crate::demo::scenario();
        let pilot = frames[1000].clone();
        let mining = frames[2500].clone();
        let mut sequence = vec![pilot.clone(); 30];
        sequence.extend(std::iter::repeat_n(mining, 5));
        sequence.extend(std::iter::repeat_n(pilot, 30));
        assert_eq!(views_of(&sequence, 100), ["pilot"]);
    }

    #[test]
    fn reads_the_session() {
        let frame = crate::demo::scenario()
            .into_iter()
            .find(|frame| frame.game.as_ref().is_some_and(|g| g.debug.is_some()))
            .expect("a frame with debug info");
        let fields = read_fields(&frame);
        assert_eq!(fields["sd.shard"].text, "pub_euw1b_13456789_100");
        assert!(fields["sd.universe_time"].text.contains(':'));
        assert!(fields.contains_key("sd.server_hitches"));
        assert!(fields["sd.net_in"].text.ends_with("kbit/s"));
        let vram = &fields["sd.vram"];
        assert!(vram.value["current"].as_f64().unwrap() > 0.0);
        assert!((vram.value["max"].as_f64().unwrap() - 12.0).abs() < 1e-9);
        assert!(vram.text.ends_with(" / 12.0 GB"));
        assert!(fields["sd.vram_percent"].value.as_f64().unwrap() > 0.0);
    }

    #[test]
    fn keeps_the_start_of_each_quantum_jump() {
        let mut starts = QuantumStarts::default();
        let mut frame = |dist: Option<f64>, eta: Option<f64>| {
            let mut fields = Fields::new();
            for (id, v) in [("qt_dist", dist), ("qt_eta", eta)] {
                if let Some(v) = v {
                    fields.insert(
                        id.into(),
                        FieldValue {
                            value: json!(v),
                            text: String::new(),
                        },
                    );
                }
            }
            starts.insert(&mut fields);
            let get = |id: &str| fields.get(id).and_then(|f| f.value.as_f64());
            (get("sd.qt_dist_start"), get("sd.qt_eta_start"))
        };
        // Aligning and spooling: nothing yet.
        assert_eq!(frame(None, None), (None, None));
        // The jump: the first values are the start; the arrival time grows while speeding up.
        assert_eq!(frame(Some(1.0e10), Some(40.0)), (Some(1.0e10), Some(40.0)));
        assert_eq!(frame(Some(9.0e9), Some(45.0)), (Some(1.0e10), Some(45.0)));
        assert_eq!(frame(Some(5.0e9), Some(20.0)), (Some(1.0e10), Some(45.0)));
        assert_eq!(frame(Some(0.0), Some(0.0)), (Some(1.0e10), Some(45.0)));
        // Arrived (or cut short): gone; the next jump has its own start.
        assert_eq!(frame(None, None), (None, None));
        assert_eq!(frame(Some(2.0e9), Some(12.0)), (Some(2.0e9), Some(12.0)));
        // A jump right after, without a gap: a larger distance is a new start.
        assert_eq!(frame(Some(3.0e9), Some(15.0)), (Some(3.0e9), Some(15.0)));
    }

    #[test]
    fn lists_each_weapon() {
        let frame = crate::demo::scenario()
            .into_iter()
            .find(|frame| frame.weapons.is_some())
            .expect("a frame with weapons");
        let fields = read_fields(&frame);
        let weapons = &fields["sd.weapons"];
        assert_eq!(weapons.value[0]["name"], "Canon laser A");
        assert!(weapons.value[0].get("ready").is_some());
        assert!(weapons.text.ends_with("/4"));
    }

    #[test]
    fn publishes_status_changes() {
        let (writer, hub) = hub(status());
        let mut events = hub.events.subscribe();
        writer.update_status(|s| s.game = GameStatus::Disconnected);
        assert!(events.try_recv().is_err(), "unchanged status");
        writer.update_status(|s| s.game = GameStatus::Connected);
        let event = events.try_recv().unwrap();
        assert_eq!(event.seq, None);
        assert!(event.json.contains("\"connected\""));
    }
}
