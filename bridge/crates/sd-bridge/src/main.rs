//! StarDashboard local bridge.
//!
//! Connects to the game's telemetry service (or, with `--demo`, to the SDK mock playing a scripted
//! session), serves the dashboard and the status page on `127.0.0.1:2943` (or the local network
//! with `--lan`), and pushes the telemetry to the browser over the WebSocket `/ws`.
//!
//! In release on Windows it is a windowed program: no console window (see `logging`).

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod actions;
mod app;
mod cli;
mod demo;
mod desktop;
mod export;
mod gamelogs;
mod hotkeys;
mod hub;
mod i18n;
mod importer;
#[cfg(test)]
mod integration_tests;
mod lan;
mod logging;
mod mcp;
mod mcp_config;
mod overlay;
mod overlay_store;
mod passphrase;
mod playtime;
mod recorder;
mod screens;
mod server;
mod settings;

use std::process::ExitCode;

use clap::Parser;
use tracing::{error, info, warn};

#[tokio::main]
async fn main() -> ExitCode {
    // `sd-bridge mcp`: the configuration assistant's relay on stdin / stdout, nothing else.
    if std::env::args().nth(1).as_deref() == Some("mcp") {
        return mcp::run(std::env::args().skip(2).collect());
    }
    // The console first, so that `--help` and argument errors are seen.
    let logs = logging::init(std::env::args().any(|arg| arg == "--console"));
    let mut cli = cli::Cli::parse();
    // The player's settings; the command line wins over them.
    let settings_file = settings::SettingsFile::new(cli.settings_file());
    let saved = settings_file.load();
    let args: Vec<String> = std::env::args().skip(1).collect();
    if !args
        .iter()
        .any(|a| a == "--port" || a.starts_with("--port="))
    {
        cli.port = saved.port.unwrap_or(settings::DEFAULT_PORT);
    }
    cli.lan |= saved.lan;
    cli.saved_passphrase = saved
        .passphrase
        .as_deref()
        .and_then(settings::secret::unprotect);
    info!("{}", sd_core::banner());
    if let Some(dir) = &logs.dir {
        info!(dir = %dir.display(), "logs");
    }

    let listen = cli.listen_addr();
    let home = format!("http://127.0.0.1:{}/", listen.port());
    // One bridge per port: a second start opens the dashboard of the first one.
    let Some(instance) = desktop::claim_instance(listen.port()) else {
        info!(
            "already running on port {}: opening the dashboard",
            listen.port()
        );
        desktop::open(&home);
        return ExitCode::SUCCESS;
    };

    let game = match app::Game::from_cli(&cli).await {
        Ok(game) => game,
        Err(err) => {
            logs.fatal(&err.to_string());
            return ExitCode::FAILURE;
        }
    };
    let app = match app::App::start(game, listen, cli.lan).await {
        Ok(app) => app,
        Err(err) => {
            logs.fatal(&format!(
                "Impossible d'écouter sur {listen} : {err}. StarDashboard est peut-être déjà lancé."
            ));
            return ExitCode::FAILURE;
        }
    };
    let mut app = app;
    let screens_dir = cli.screens_dir();
    info!(dir = %screens_dir.display(), "player screens");
    app.set_screens(screens::ScreenStore::new(screens_dir));
    if let Some(path) = &cli.record
        && let Err(err) = app.record(path)
    {
        logs.fatal(&format!(
            "Impossible d'enregistrer dans {} : {err}",
            path.display()
        ));
        return ExitCode::FAILURE;
    }
    let addr = app.addr;
    if cli.lan {
        warn!(
            "--lan: the dashboard is open to the local network on port {}. Any device on this \
             network can read the telemetry. Use it only on a trusted network.",
            addr.port()
        );
        info!(
            "dashboard on http://<this PC>:{port}/ , status on http://127.0.0.1:{port}/status",
            port = addr.port()
        );
    } else {
        info!("dashboard on http://{addr}/ , status on http://{addr}/status");
    }
    let saved_overlay = saved.overlay;
    // The overlay's layout, next to the settings.
    let overlay_file = cli
        .settings_file()
        .parent()
        .map_or_else(|| "overlay.json".into(), |dir| dir.join("overlay.json"));
    app.set_overlay_store(overlay_store::OverlayStore::new(overlay_file));
    // The play time, next to the settings; only in memory in demo and replay.
    let simulated = cli.demo || cli.replay.is_some();
    let playtime = app.set_playtime(
        if cli.demo {
            playtime::PlayStore::demo(playtime::now_ms())
        } else if simulated {
            playtime::PlayStore::in_memory()
        } else {
            playtime::PlayStore::open(playtime::PlayStore::file_next_to(&cli.settings_file()))
                .with_logs(gamelogs::live_dir(&cli.game_dir))
        },
        !simulated,
    );
    // The game's own logs add the games played without StarDashboard (at each start, in the background).
    if !simulated {
        let playtime = playtime.clone();
        tokio::task::spawn_blocking(move || playtime.sync_logs());
    }
    let store = std::sync::Arc::new(settings::SettingsStore::new(
        settings_file,
        saved,
        (addr.port(), cli.lan),
    ));
    // The in-game overlay: shown at start when the settings or --overlay ask for it.
    let overlay_host = std::sync::Arc::new(overlay::Host::new(format!("{home}#/overlay")));
    let control = desktop::Control {
        settings: Some(store.clone()),
        overlay: Some(overlay_host.clone()),
        ..desktop::Control::default()
    };
    let _ = app.set_mcp(
        store.clone(),
        store
            .path()
            .parent()
            .map_or_else(|| ".".into(), std::path::Path::to_path_buf),
    );
    let store_for_keys = store.clone();
    {
        let control = control.clone();
        app.set_settings(store, move || control.restart());
    }
    if !cli.demo && cli.replay.is_none() {
        let control = control.clone();
        app.on_passphrase(move |passphrase| control.restart_with_passphrase(passphrase));
    }
    desktop::start_icon(
        app.status(),
        home.clone(),
        logs.dir.clone(),
        control.clone(),
    );
    {
        app.set_overlay(overlay_host.clone());
        // The overlay's shortcuts: they only show, hide or edit the overlay.
        let host = overlay_host.clone();
        let settings = store_for_keys.clone();
        match hotkeys::Hotkeys::start(move |action| match action {
            hotkeys::Action::Toggle => {
                let shown = !host.shown();
                if host.set_shown(shown) {
                    let _ = settings.change(|current| {
                        current.overlay = shown;
                        Ok(())
                    });
                }
            }
            hotkeys::Action::Edit => {
                host.set_editing(!host.editing());
            }
        }) {
            Ok(hotkeys) => {
                let hotkeys = std::sync::Arc::new(hotkeys);
                hotkeys.apply(&store_for_keys.keys());
                app.set_hotkeys(hotkeys);
            }
            Err(err) => warn!("no overlay shortcuts: {err}"),
        }
        if cli.overlay || saved_overlay {
            let host = overlay_host.clone();
            tokio::task::spawn_blocking(move || host.set_shown(true));
        }
    }
    // Started by hand (double-click), the dashboard opens; started with Windows, it waits.
    if !logs.console && !cli.autostart {
        desktop::open(&home);
    }
    let stop = control.stop.clone();
    let shutdown = async move {
        tokio::select! {
            _ = tokio::signal::ctrl_c() => {}
            () = stop.notified() => {}
        }
        info!("stopping");
    };
    let served = app.serve(shutdown).await;
    playtime.flush();
    // Releases the single-instance lock before a restart (nothing to release elsewhere).
    #[cfg_attr(not(windows), allow(clippy::drop_non_drop))]
    drop(instance);
    if let desktop::Exit::Restart(args) = control.exit() {
        info!("restarting");
        let started = std::env::current_exe().and_then(|exe| {
            let mut command = std::process::Command::new(exe);
            command.args(&args);
            if let Some(passphrase) = control.take_passphrase() {
                command.env(passphrase::INTERFACE_ENV, passphrase);
            }
            command.spawn()
        });
        if let Err(err) = started {
            logs.fatal(&format!("Impossible de redémarrer : {err}"));
            return ExitCode::FAILURE;
        }
    }
    match served {
        Ok(()) => ExitCode::SUCCESS,
        Err(err) => {
            error!("server error: {err}");
            ExitCode::FAILURE
        }
    }
}
