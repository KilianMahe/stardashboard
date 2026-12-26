//! Export of the player's data (ticket 489): one versioned JSON file, made to be imported again
//! later. It holds the settings, the player's screens, the overlay and the play time. It never
//! holds the passphrase, a token, the logs, the game's log files read, nor a path of the PC.

use serde::Serialize;
use serde_json::Value;

/// What the file says it is, and its version.
pub const FORMAT: &str = "stardashboard-export";
pub const SCHEMA_VERSION: u32 = 1;

/// The exported file.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Export {
    pub format: &'static str,
    pub schema_version: u32,
    /// Version of StarDashboard that wrote it.
    pub app_version: &'static str,
    /// When, UTC ms.
    pub exported_at_ms: i64,
    /// The settings, as the dashboard reads and writes them (no passphrase).
    pub settings: Option<Settings>,
    /// The player's screens (the default ones are not exported).
    pub screens: Vec<Value>,
    /// The overlay's layout; `None`: the default one.
    pub overlay: Option<Value>,
    /// The play time and its history.
    pub play_time: Option<crate::playtime::PlayTotals>,
}

/// The settings kept in the file.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    pub port: u16,
    pub lan: bool,
    pub screens: std::collections::BTreeMap<String, String>,
    pub links: Option<Vec<crate::settings::Link>>,
    pub language: Option<String>,
    pub overlay: Option<bool>,
    pub overlay_keys: Option<crate::hotkeys::Keys>,
    pub session: Option<crate::settings::SessionDisplay>,
    pub appearance: Option<crate::settings::Appearance>,
}

impl From<crate::settings::Public> for Settings {
    fn from(public: crate::settings::Public) -> Self {
        // Everything but `passphrase_saved`: nothing about the passphrase.
        Self {
            port: public.port,
            lan: public.lan,
            screens: public.screens,
            links: public.links,
            language: public.language,
            overlay: public.overlay,
            overlay_keys: public.overlay_keys,
            session: public.session,
            appearance: public.appearance,
        }
    }
}

/// Gathers the data of the stores the bridge has.
#[must_use]
pub fn gather(hub: &crate::hub::Hub, now_ms: i64) -> Export {
    let screens = hub
        .screens
        .as_ref()
        .and_then(|store| match store.list() {
            Ok(list) => Some(list),
            Err(err) => {
                tracing::warn!("export: screens not readable: {err}");
                None
            }
        })
        .unwrap_or_default();
    Export {
        format: FORMAT,
        schema_version: SCHEMA_VERSION,
        app_version: env!("CARGO_PKG_VERSION"),
        exported_at_ms: now_ms,
        settings: hub.settings.as_ref().map(|store| store.public().into()),
        screens,
        overlay: hub.overlay_store.as_ref().and_then(|store| store.get()),
        play_time: hub.playtime.as_ref().map(|store| store.totals()),
    }
}
