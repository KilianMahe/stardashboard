//! Command line of the bridge.

use std::net::{IpAddr, Ipv4Addr, SocketAddr};
use std::path::PathBuf;

use clap::Parser;

use crate::passphrase::DEFAULT_INSTALL_DIR;

/// StarDashboard bridge: Star Citizen telemetry to a browser dashboard.
///
/// Unofficial and independent: neither endorsed nor supported by Roberts Space Industries or
/// Cloud Imperium Games.
#[derive(Debug, Clone, Parser)]
#[command(version, about)]
pub struct Cli {
    /// Port of the dashboard (http://127.0.0.1:<port>).
    #[arg(long, default_value_t = 2943)]
    pub port: u16,

    /// Address of the game's telemetry service.
    #[arg(long, default_value = "127.0.0.1:2942")]
    pub game_addr: String,

    /// Star Citizen install folder, holding LIVE, PTU and EPTU.
    #[arg(long, default_value = DEFAULT_INSTALL_DIR)]
    pub game_dir: PathBuf,

    /// Open the dashboard to the local network (listen on 0.0.0.0). Off by default: any device on
    /// the network can then read the telemetry. Only on a trusted network.
    #[arg(long)]
    pub lan: bool,

    /// Demo mode: plays a scripted session from the SDK mock instead of connecting to the game.
    #[arg(long, conflicts_with = "replay")]
    pub demo: bool,

    /// Records the game's frames to this file (SDK capture format), to replay them later. The
    /// file holds what the game sends (player name, location…): keep it to yourself.
    #[arg(long, value_name = "FILE")]
    pub record: Option<PathBuf>,

    /// Plays back a capture file recorded with --record, in a loop, instead of the game.
    #[arg(long, value_name = "FILE")]
    pub replay: Option<PathBuf>,

    /// Folder of the player's screens (default: %APPDATA%\StarDashboard\screens).
    #[arg(long, value_name = "DIR")]
    pub screens_dir: Option<PathBuf>,

    /// Shows the logs in a console window (release builds have none; logs are always written to
    /// %LOCALAPPDATA%\StarDashboard\logs).
    #[arg(long)]
    pub console: bool,

    /// Started with Windows: does not open the dashboard in the browser.
    #[arg(long, hide = true)]
    pub autostart: bool,

    /// Shows the in-game overlay at start: a transparent, click-through window over the game's
    /// screen, read only. Star Citizen must run in borderless windowed mode.
    #[arg(long)]
    pub overlay: bool,

    /// The settings file (default: %APPDATA%\StarDashboard\settings.json).
    #[arg(long, value_name = "FILE")]
    pub settings: Option<PathBuf>,

    /// The passphrase kept in the settings (decrypted), never from the command line.
    #[arg(skip)]
    pub saved_passphrase: Option<String>,
}

impl Cli {
    /// The settings file.
    #[must_use]
    pub fn settings_file(&self) -> PathBuf {
        self.settings
            .clone()
            .unwrap_or_else(crate::settings::SettingsFile::default_path)
    }

    /// Folder of the player's screens.
    #[must_use]
    pub fn screens_dir(&self) -> PathBuf {
        self.screens_dir
            .clone()
            .unwrap_or_else(crate::screens::ScreenStore::default_dir)
    }

    /// Address the web server binds to: loopback, or every interface with `--lan`.
    #[must_use]
    pub fn listen_addr(&self) -> SocketAddr {
        let ip = if self.lan {
            Ipv4Addr::UNSPECIFIED
        } else {
            Ipv4Addr::LOCALHOST
        };
        SocketAddr::new(IpAddr::V4(ip), self.port)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn defaults_listen_on_loopback_2943() {
        let cli = Cli::parse_from(["sd-bridge"]);
        assert_eq!(cli.listen_addr(), "127.0.0.1:2943".parse().unwrap());
        assert_eq!(cli.game_addr, "127.0.0.1:2942");
        assert!(!cli.lan);
    }

    #[test]
    fn demo_and_replay_exclude_each_other() {
        assert!(Cli::try_parse_from(["sd-bridge", "--demo", "--replay", "a.capture"]).is_err());
        let cli = Cli::parse_from(["sd-bridge", "--record", "session.capture"]);
        assert_eq!(cli.record, Some(PathBuf::from("session.capture")));
    }

    #[test]
    fn lan_listens_on_every_interface() {
        let cli = Cli::parse_from(["sd-bridge", "--lan", "--port", "8080"]);
        assert_eq!(cli.listen_addr(), "0.0.0.0:8080".parse().unwrap());
    }
}
