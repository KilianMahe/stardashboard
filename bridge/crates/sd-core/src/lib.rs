//! StarDashboard core logic, shared by the bridge and its tests.
//!
//! This crate holds the code that does not depend on the network or the game:
//! protocol types, context detection and screen schema handling.

pub mod context;
pub mod protocol;

/// Application name, as shown to the user.
pub const APP_NAME: &str = "StarDashboard";

/// Version of the crate, taken from the workspace at compile time.
pub const VERSION: &str = env!("CARGO_PKG_VERSION");

/// Default address the bridge listens on: loopback only.
pub const DEFAULT_LISTEN_ADDR: &str = "127.0.0.1:2943";

/// Address of the game's local telemetry gRPC service.
pub const GAME_TELEMETRY_ADDR: &str = "127.0.0.1:2942";

/// Returns the banner printed by the bridge at startup.
#[must_use]
pub fn banner() -> String {
    format!("{APP_NAME} bridge v{VERSION} (unofficial, not affiliated with Cloud Imperium Games)")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn banner_mentions_name_version_and_disclaimer() {
        let banner = banner();
        assert!(banner.starts_with(APP_NAME));
        assert!(banner.contains(VERSION));
        assert!(banner.contains("unofficial"));
    }

    #[test]
    fn default_listen_addr_is_loopback() {
        assert!(DEFAULT_LISTEN_ADDR.starts_with("127.0.0.1:"));
    }
}
