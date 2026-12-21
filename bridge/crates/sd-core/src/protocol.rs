//! Messages the bridge sends to the browser over the WebSocket (`/ws`), as JSON.
//!
//! On connection the browser receives `hello`, `status` and `snapshot`, then a `delta` each time
//! fields change, at most [`MAX_RATE_HZ`] times a second, and a `status` each time the
//! connection state changes.
//!
//! The browser sends a `trigger` when the player clicks an action button: one click, one
//! message, one game action. The bridge answers with an `action_result`.

use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};

/// Version of this protocol. Bumped on every incompatible change.
pub const PROTOCOL_VERSION: u32 = 1;

/// Highest rate of `delta` messages.
pub const MAX_RATE_HZ: u32 = 20;

/// One message from the bridge to the browser.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum ServerMessage {
    /// First message: who is talking.
    Hello {
        app: String,
        version: String,
        protocol: u32,
    },
    /// State of the bridge and of its connection to the game.
    Status(BridgeStatus),
    /// Every field that currently has a value.
    Snapshot {
        seq: u64,
        fields: BTreeMap<String, FieldValue>,
    },
    /// Fields that changed since the previous `snapshot` or `delta`, and fields that lost their
    /// value. `seq` follows the previous message's `seq` by one.
    Delta {
        seq: u64,
        changed: BTreeMap<String, FieldValue>,
        removed: Vec<String>,
    },
    /// Outcome of a `trigger`.
    ActionResult {
        /// The `request` of the `trigger` this answers.
        request: u32,
        action: String,
        status: ActionStatus,
    },
}

/// One message from the browser to the bridge.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum ClientMessage {
    /// Fire one game action, because the player clicked its button.
    Trigger {
        /// Chosen by the browser, echoed in the `action_result`.
        request: u32,
        action: String,
    },
    /// Size of the browser window, in CSS pixels, for the logs: what a tablet really shows.
    Viewport {
        width: u32,
        height: u32,
        /// Device pixel ratio, in percent (150 for 1.5).
        scale: u32,
        /// Short browser and system name, such as "Chrome · Android".
        agent: String,
    },
    /// How the dashboard keeps the screen on in full screen, for the logs: a tablet that still
    /// sleeps. `mode`: off, wake-lock, video or failed.
    KeepAwake {
        mode: String,
        detail: String,
        agent: String,
    },
}

/// Longest text kept from the `detail` of a `keep_awake` message.
pub const MAX_DETAIL_LEN: usize = 120;

/// Longest browser name kept from a `viewport` message.
pub const MAX_AGENT_LEN: usize = 48;

/// Least time between two triggers of one browser: a click is never faster.
pub const MIN_TRIGGER_GAP_MS: u64 = 150;

/// Outcome of a game action.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ActionStatus {
    /// The game fired the action.
    Ok,
    /// The bridge is not connected to the game.
    NoGame,
    /// The action is not in the game's allowlist.
    NotAllowed,
    /// Two triggers closer than [`MIN_TRIGGER_GAP_MS`], or one still in flight.
    TooFast,
    /// The game answered: unknown action.
    UnknownAction,
    /// The game answered: the action map is not active (wrong seat or mode).
    MapInactive,
    /// The game answered: triggered too recently.
    RateLimited,
    /// The game answered: blocked for now (menu, cutscene, incapacitated).
    Filtered,
    /// The game refused it, or the call failed.
    Failed,
}

impl ServerMessage {
    /// The `hello` message of this build.
    #[must_use]
    pub fn hello() -> Self {
        Self::Hello {
            app: crate::APP_NAME.to_owned(),
            version: crate::VERSION.to_owned(),
            protocol: PROTOCOL_VERSION,
        }
    }

    /// The message as JSON text.
    ///
    /// # Panics
    ///
    /// Never: every message serializes.
    #[must_use]
    pub fn to_json(&self) -> String {
        serde_json::to_string(self).expect("server messages always serialize")
    }
}

/// A field value: the raw value from the frame and the text to display, formatted by the SDK's
/// field catalog.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct FieldValue {
    /// Number, boolean, string, or an object for enums (`ordinal`, `name`), gauges (`current`,
    /// `max`) and availabilities (`enabled`, `active`).
    pub value: serde_json::Value,
    /// Display text, with its unit.
    pub text: String,
}

/// State of the bridge, sent in `status` and served on `/api/status`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct BridgeStatus {
    pub game: GameStatus,
    /// Last connection error, in English, for the player.
    pub last_error: Option<String>,
    pub passphrase: PassphraseSource,
    /// The bridge accepts connections from the local network.
    pub lan: bool,
    /// The bridge is connected to the SDK's mock server instead of the game.
    pub demo: bool,
    /// Connected, but no frame came from the game for [`STALE_AFTER_MS`]: the values shown are old.
    #[serde(default)]
    pub stale: bool,
    /// Actions the game lets the dashboard trigger now (its allowlist), empty without a session.
    #[serde(default)]
    pub actions: Vec<String>,
}

/// Time without a frame after which a connected game is reported as `stale`.
pub const STALE_AFTER_MS: u64 = 2_000;

/// Connection between the bridge and the game's telemetry service.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum GameStatus {
    /// No passphrase: the bridge does not try to connect.
    NoPassphrase,
    Disconnected,
    Connecting,
    Connected,
    /// The game refused the passphrase. The bridge stops trying until it gets a new one.
    Unauthenticated,
}

/// Where the bridge got the passphrase from. Never the passphrase itself.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum PassphraseSource {
    Missing,
    Profile {
        channel: String,
    },
    Environment,
    Console,
    /// Typed by the player in the dashboard.
    Interface,
    /// Typed in the dashboard earlier and kept, encrypted, on this PC.
    Saved,
    Demo,
}

/// Builds the `delta` between two field maps, or `None` when nothing changed.
#[must_use]
pub fn diff(
    seq: u64,
    before: &BTreeMap<String, FieldValue>,
    after: &BTreeMap<String, FieldValue>,
) -> Option<ServerMessage> {
    let changed: BTreeMap<String, FieldValue> = after
        .iter()
        .filter(|(id, value)| before.get(*id) != Some(value))
        .map(|(id, value)| (id.clone(), value.clone()))
        .collect();
    let removed: Vec<String> = before
        .keys()
        .filter(|id| !after.contains_key(*id))
        .cloned()
        .collect();
    (!changed.is_empty() || !removed.is_empty()).then_some(ServerMessage::Delta {
        seq,
        changed,
        removed,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn value(number: f64, text: &str) -> FieldValue {
        FieldValue {
            value: json!(number),
            text: text.to_owned(),
        }
    }

    #[test]
    fn messages_are_tagged_by_type() {
        let hello = serde_json::to_value(ServerMessage::hello()).unwrap();
        assert_eq!(hello["type"], "hello");
        assert_eq!(hello["protocol"], PROTOCOL_VERSION);

        let status = ServerMessage::Status(BridgeStatus {
            game: GameStatus::Connected,
            last_error: None,
            passphrase: PassphraseSource::Profile {
                channel: "LIVE".to_owned(),
            },
            lan: false,
            demo: false,
            stale: false,
            actions: vec![],
        });
        let status = serde_json::to_value(status).unwrap();
        assert_eq!(status["type"], "status");
        assert_eq!(status["game"], "connected");
        assert_eq!(status["passphrase"]["kind"], "profile");
        assert_eq!(status["passphrase"]["channel"], "LIVE");
    }

    #[test]
    fn triggers_and_results_round_trip() {
        let trigger: ClientMessage =
            serde_json::from_str(r#"{"type":"trigger","request":3,"action":"v_lights"}"#).unwrap();
        assert_eq!(
            trigger,
            ClientMessage::Trigger {
                request: 3,
                action: "v_lights".to_owned()
            }
        );
        let result = ServerMessage::ActionResult {
            request: 3,
            action: "v_lights".to_owned(),
            status: ActionStatus::NotAllowed,
        };
        let json = serde_json::to_value(result).unwrap();
        assert_eq!(json["type"], "action_result");
        assert_eq!(json["status"], "not_allowed");
        assert!(serde_json::from_str::<ClientMessage>(r#"{"type":"macro"}"#).is_err());
    }

    #[test]
    fn the_browser_tells_its_window_size() {
        let viewport: ClientMessage = serde_json::from_str(
            r#"{"type":"viewport","width":1280,"height":736,"scale":150,"agent":"Chrome · Android"}"#,
        )
        .unwrap();
        assert_eq!(
            viewport,
            ClientMessage::Viewport {
                width: 1280,
                height: 736,
                scale: 150,
                agent: "Chrome · Android".to_owned()
            }
        );
    }

    #[test]
    fn reads_the_keep_awake_report() {
        let text = r#"{"type":"keep_awake","mode":"failed","detail":"video refused: NotAllowedError","agent":"Chrome · Android"}"#;
        assert_eq!(
            serde_json::from_str::<ClientMessage>(text).unwrap(),
            ClientMessage::KeepAwake {
                mode: "failed".to_owned(),
                detail: "video refused: NotAllowedError".to_owned(),
                agent: "Chrome · Android".to_owned()
            }
        );
    }

    #[test]
    fn diff_lists_changed_and_removed_fields() {
        let before = BTreeMap::from([
            ("speed".to_owned(), value(10.0, "10 m/s")),
            ("alt".to_owned(), value(5.0, "5 m")),
            ("heart_rate".to_owned(), value(80.0, "80 BPM")),
        ]);
        let after = BTreeMap::from([
            ("speed".to_owned(), value(12.0, "12 m/s")),
            ("heart_rate".to_owned(), value(80.0, "80 BPM")),
            ("g_force".to_owned(), value(1.0, "1 G")),
        ]);
        let Some(ServerMessage::Delta {
            seq,
            changed,
            removed,
        }) = diff(7, &before, &after)
        else {
            panic!("fields changed");
        };
        assert_eq!(seq, 7);
        assert_eq!(
            changed.keys().collect::<Vec<_>>(),
            ["g_force", "speed"].iter().collect::<Vec<_>>()
        );
        assert_eq!(removed, ["alt"]);
    }

    #[test]
    fn no_delta_without_change() {
        let fields = BTreeMap::from([("speed".to_owned(), value(10.0, "10 m/s"))]);
        assert_eq!(diff(1, &fields, &fields), None);
    }
}
