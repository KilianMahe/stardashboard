//! The bridge assembled: game connection (or demo), hub and web server.

use std::net::SocketAddr;
use std::sync::Arc;

use sc_telemetry_client::stream::{ConnectionStatus, StatusReceiver};
use sc_telemetry_client::{GameTask, Passphrase, stream};
use sd_core::protocol::{BridgeStatus, GameStatus, PassphraseSource};
use tokio::net::TcpListener;
use tracing::{info, warn};

use crate::{cli, demo, hub, passphrase, server};

/// Where the telemetry comes from.
pub enum Game {
    /// The game's telemetry service, with the passphrase found for it (if any).
    Real {
        /// Address of the game's telemetry service.
        addr: String,
        /// Where the passphrase came from.
        source: PassphraseSource,
        /// The passphrase; `None` when none was found.
        passphrase: Option<Passphrase>,
    },
    /// The SDK mock playing the demo scenario.
    Demo(demo::DemoGame),
}

impl Game {
    /// The game named on the command line: the demo, or the real game with the passphrase
    /// found in the player profile, the environment or the console.
    ///
    /// # Errors
    ///
    /// The capture file of `--replay` cannot be read.
    pub async fn from_cli(cli: &cli::Cli) -> Result<Self, String> {
        if let Some(path) = &cli.replay {
            let frames = sc_telemetry_mock::capture::read_file(path)
                .map_err(|error| format!("cannot replay {}: {error}", path.display()))?;
            if frames.is_empty() {
                return Err(format!("{} holds no frame", path.display()));
            }
            info!(file = %path.display(), frames = frames.len(), "replay mode: playing a recorded session in a loop");
            return Ok(Self::Demo(demo::start_with(frames, REPLAY_INTERVAL).await));
        }
        if cli.demo {
            let game = demo::start().await;
            info!(
                addr = %game.server.addr(),
                "demo mode: scripted telemetry from the SDK mock, {} s loop",
                demo::CYCLE.as_secs()
            );
            return Ok(Self::Demo(game));
        }
        let (source, passphrase) = find_passphrase(cli);
        Ok(Self::Real {
            addr: cli.game_addr.clone(),
            source,
            passphrase,
        })
    }
}

/// Gap between replayed frames: the game's own cadence (the capture has no timestamps).
const REPLAY_INTERVAL: std::time::Duration = std::time::Duration::from_millis(20);

/// A running bridge.
pub struct App {
    /// Address the web server listens on.
    pub addr: SocketAddr,
    listener: TcpListener,
    hub: hub::Hub,
    game_task: Option<Arc<GameTask>>,
    demo: Option<demo::DemoGame>,
    frames: Option<stream::FrameReceiver>,
    writer: Arc<hub::HubWriter>,
}

impl App {
    /// Binds the web server on `listen` and starts reading the game's telemetry.
    pub async fn start(game: Game, listen: SocketAddr, lan: bool) -> std::io::Result<Self> {
        let listener = server::bind(listen).await?;
        let addr = listener.local_addr()?;
        let (game_addr, source, passphrase, demo) = match game {
            Game::Real {
                addr,
                source,
                passphrase,
            } => (addr, source, passphrase, None),
            Game::Demo(game) => (
                game.server.addr().to_string(),
                PassphraseSource::Demo,
                Passphrase::parse(&game.passphrase).ok().flatten(),
                Some(game),
            ),
        };
        let (writer, hub) = hub::hub(BridgeStatus {
            game: if passphrase.is_some() {
                GameStatus::Disconnected
            } else {
                GameStatus::NoPassphrase
            },
            last_error: None,
            passphrase: source,
            lan,
            demo: demo.is_some(),
            stale: false,
            actions: vec![],
        });
        let mut hub = hub;
        let writer = Arc::new(writer);
        let mut frames = None;
        let game_task = passphrase.map(|passphrase| {
            let (senders, receivers) = stream::channels();
            let task = stream::spawn(
                stream::Dial {
                    addr: game_addr.clone(),
                    passphrase: Some(passphrase),
                    after_rejection: false,
                    fast_until: None,
                },
                senders,
            );
            let task = Arc::new(task);
            tokio::spawn(hub::run_fields(
                writer.clone(),
                receivers.frames.clone(),
                receivers.contract.clone(),
            ));
            frames = Some(receivers.frames.clone());
            tokio::spawn(hub::run_status(writer.clone(), receivers.status.clone()));
            tokio::spawn(hub::run_actions(writer.clone(), receivers.actions.clone()));
            hub.game = Some(hub::GameLink {
                channel: receivers.channel.clone(),
                actions: receivers.actions.clone(),
            });
            if demo.is_some() {
                tokio::spawn(loop_demo(Arc::clone(&task), receivers.status.clone()));
            }
            info!(addr = %game_addr, "connecting to the game's telemetry service");
            task
        });
        Ok(Self {
            addr,
            listener,
            hub,
            game_task,
            demo,
            frames,
            writer,
        })
    }

    /// The demo's mock service, for tests.
    #[cfg(test)]
    pub(crate) fn demo_server(&self) -> Option<&sc_telemetry_mock::MockServer> {
        self.demo.as_ref().map(|game| &game.server)
    }

    /// Records every frame to the capture file at `path`, from now on.
    ///
    /// # Errors
    ///
    /// The file cannot be created.
    pub fn record(&self, path: &std::path::Path) -> std::io::Result<()> {
        let Some(frames) = self.frames.clone() else {
            warn!("--record: no game connection to record (no passphrase)");
            return Ok(());
        };
        let out = crate::recorder::create(path)?;
        info!(file = %path.display(), "recording the game's frames");
        tokio::spawn(crate::recorder::run(out, frames));
        Ok(())
    }

    /// The in-game overlay, shown or hidden by the settings.
    pub fn set_overlay(&mut self, overlay: Arc<crate::overlay::Host>) {
        self.hub.overlay = Some(overlay);
    }

    /// The overlay's global shortcuts, registered again when the settings change them.
    pub fn set_hotkeys(&mut self, hotkeys: Arc<crate::hotkeys::Hotkeys>) {
        self.hub.hotkeys = Some(hotkeys);
    }

    /// The overlay's layout file (`/api/overlay`).
    pub fn set_overlay_store(&mut self, store: crate::overlay_store::OverlayStore) {
        self.hub.overlay_store = Some(Arc::new(store));
    }

    /// Measures the play time into `store` (`/api/playtime`, `sd.play_*`). `look_for_process`:
    /// the game's process is looked for (not in demo nor replay).
    pub fn set_playtime(
        &mut self,
        store: crate::playtime::PlayStore,
        look_for_process: bool,
    ) -> Arc<crate::playtime::PlayStore> {
        let store = Arc::new(store);
        self.hub.playtime = Some(store.clone());
        let _ = self.writer.playtime.set(store.clone());
        if let Some(frames) = self.frames.clone() {
            tokio::spawn(crate::playtime::run(
                store.clone(),
                frames,
                look_for_process,
            ));
        }
        store
    }

    /// The bridge's status, as it changes.
    #[must_use]
    pub fn status(&self) -> tokio::sync::watch::Receiver<sd_core::protocol::BridgeStatus> {
        self.hub.status.clone()
    }

    /// The player's settings (`/api/settings`) and how to restart to apply them.
    pub fn set_settings(
        &mut self,
        store: Arc<crate::settings::SettingsStore>,
        restart: impl Fn() + Send + Sync + 'static,
    ) {
        self.hub.settings = Some(store);
        self.hub.on_restart = Some(Arc::new(restart));
    }

    /// Accepts a passphrase typed in the dashboard (`POST /api/passphrase`).
    pub fn on_passphrase(&mut self, take: impl Fn(String) + Send + Sync + 'static) {
        self.hub.on_passphrase = Some(Arc::new(take));
    }

    /// The configuration assistant: the screens, the overlay layout and the screens of the views,
    /// nothing else. Needs the screens and the overlay layout set before.
    pub fn set_mcp(
        &mut self,
        views: Arc<dyn crate::mcp_config::ViewScreens>,
        dir: std::path::PathBuf,
    ) -> Option<Arc<crate::mcp_config::McpConfig>> {
        let (screens, overlay) = (self.hub.screens.clone()?, self.hub.overlay_store.clone()?);
        let mcp = Arc::new(crate::mcp_config::McpConfig::new(
            screens, overlay, views, dir,
        ));
        self.hub.mcp = Some(mcp.clone());
        Some(mcp)
    }

    /// Where the player's screens are kept (`/api/screens`).
    pub fn set_screens(&mut self, store: crate::screens::ScreenStore) {
        self.hub.screens = Some(Arc::new(store));
    }

    /// Serves until `shutdown` completes, then stops reading the game.
    pub async fn serve(
        self,
        shutdown: impl Future<Output = ()> + Send + 'static,
    ) -> std::io::Result<()> {
        let served = server::serve(self.listener, self.hub, shutdown).await;
        if let Some(task) = self.game_task {
            task.abort();
        }
        if let Some(game) = self.demo {
            game.server.shutdown().await;
        }
        served
    }
}

/// The demo scenario ends its stream after its last frame. Asks for a redial as soon as each session
/// starts, so the next one follows without the client's backoff and the loop shows no gap.
async fn loop_demo(task: Arc<GameTask>, mut status: StatusReceiver) {
    loop {
        if matches!(*status.borrow_and_update(), ConnectionStatus::Connected) {
            task.reconnect_now();
        }
        if status.changed().await.is_err() {
            return;
        }
    }
}

/// The passphrase and where it came from. The passphrase is never logged.
fn find_passphrase(cli: &cli::Cli) -> (PassphraseSource, Option<Passphrase>) {
    match passphrase::find(&cli.game_dir, cli.saved_passphrase.as_deref()) {
        Ok(found) => {
            let source = match found.origin {
                passphrase::Origin::Profile { channel, file } => {
                    info!(%channel, file = %file.display(), "telemetry passphrase found in the player profile");
                    PassphraseSource::Profile { channel }
                }
                passphrase::Origin::Environment => {
                    info!(
                        "telemetry passphrase read from {}",
                        passphrase::PASSPHRASE_ENV
                    );
                    PassphraseSource::Environment
                }
                passphrase::Origin::Console => PassphraseSource::Console,
                passphrase::Origin::Saved => {
                    info!("telemetry passphrase kept from the dashboard");
                    PassphraseSource::Saved
                }
                passphrase::Origin::Interface => {
                    info!("telemetry passphrase typed in the dashboard");
                    PassphraseSource::Interface
                }
            };
            (source, Some(found.passphrase))
        }
        Err(miss) => {
            warn!(
                "no telemetry passphrase: {miss}. Set {} or paste it at startup.",
                passphrase::PASSPHRASE_ENV
            );
            (PassphraseSource::Missing, None)
        }
    }
}
