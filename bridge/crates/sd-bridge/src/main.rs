//! StarDashboard local bridge.
//!
//! Connects to the game's telemetry service (or, with `--demo`, to the SDK mock playing a scripted
//! session), serves the dashboard and the status page on `127.0.0.1:2943` (or the local network
//! with `--lan`), and pushes the telemetry to the browser over the WebSocket `/ws`.

mod actions;
mod app;
mod cli;
mod demo;
mod hub;
#[cfg(test)]
mod integration_tests;
mod passphrase;
mod recorder;
mod server;

use std::process::ExitCode;

use clap::Parser;
use tracing::{error, info, warn};

#[tokio::main]
async fn main() -> ExitCode {
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env().unwrap_or_else(|_| "info".into()),
        )
        .init();
    let cli = cli::Cli::parse();
    info!("{}", sd_core::banner());

    let game = match app::Game::from_cli(&cli).await {
        Ok(game) => game,
        Err(err) => {
            error!("{err}");
            return ExitCode::FAILURE;
        }
    };
    let listen = cli.listen_addr();
    let app = match app::App::start(game, listen, cli.lan).await {
        Ok(app) => app,
        Err(err) => {
            error!(addr = %listen, "cannot listen: {err}");
            return ExitCode::FAILURE;
        }
    };
    if let Some(path) = &cli.record
        && let Err(err) = app.record(path)
    {
        error!(file = %path.display(), "cannot record: {err}");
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
    let shutdown = async {
        let _ = tokio::signal::ctrl_c().await;
        info!("stopping");
    };
    match app.serve(shutdown).await {
        Ok(()) => ExitCode::SUCCESS,
        Err(err) => {
            error!("server error: {err}");
            ExitCode::FAILURE
        }
    }
}
