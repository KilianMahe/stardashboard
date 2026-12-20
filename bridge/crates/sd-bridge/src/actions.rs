//! Game actions: the bridge fires one only when a browser asks, and a browser asks only when the
//! player clicks a button. One click, one message, one action: nothing here repeats, schedules or
//! reacts to telemetry.

use sc_telemetry_client::trigger_game_action;
use sc_telemetry_proto::v1::TriggerGameActionStatus;
use sd_core::protocol::ActionStatus;
use tracing::{info, warn};

use crate::hub::GameLink;

/// Fires `action` once, if the game has a session and lists the action in its allowlist.
pub async fn trigger(game: Option<&GameLink>, action: &str) -> ActionStatus {
    let Some(game) = game else {
        return ActionStatus::NoGame;
    };
    let Some(link) = game.channel.borrow().clone() else {
        return ActionStatus::NoGame;
    };
    let allowed = game
        .actions
        .borrow()
        .as_deref()
        .is_some_and(|list| list.iter().any(|allowed| allowed.action_name == action));
    if !allowed {
        return ActionStatus::NotAllowed;
    }
    let status = match trigger_game_action(&link, action, None).await {
        Ok(status) => from_game(status),
        Err(error) => {
            warn!(action, %error, "game action failed");
            ActionStatus::Failed
        }
    };
    info!(action, ?status, "game action triggered by a click");
    status
}

fn from_game(status: TriggerGameActionStatus) -> ActionStatus {
    match status {
        TriggerGameActionStatus::Ok => ActionStatus::Ok,
        TriggerGameActionStatus::UnknownAction => ActionStatus::UnknownAction,
        TriggerGameActionStatus::MapInactive => ActionStatus::MapInactive,
        TriggerGameActionStatus::RateLimited => ActionStatus::RateLimited,
        TriggerGameActionStatus::Filtered => ActionStatus::Filtered,
        TriggerGameActionStatus::Unspecified
        | TriggerGameActionStatus::Failed
        | TriggerGameActionStatus::HoldNotAllowed => ActionStatus::Failed,
    }
}
