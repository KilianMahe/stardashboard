//! The player's context, read from the fields the bridge publishes: which view of the dashboard
//! fits (on foot, pilot, crew / turret, mining) and whether the ship is in an atmosphere.

use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};

use crate::protocol::FieldValue;

/// Field values by field id, as the bridge publishes them.
pub type Fields = BTreeMap<String, FieldValue>;

/// A view of the dashboard.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum View {
    /// On foot or in EVA.
    OnFoot,
    /// In the pilot seat.
    Pilot,
    /// In a crew seat or a turret.
    Crew,
    /// At the controls of a mining, salvage or scanning tool.
    Mining,
}

impl View {
    /// Every view, in the order of the dashboard's tabs.
    pub const ALL: [Self; 4] = [Self::OnFoot, Self::Pilot, Self::Crew, Self::Mining];

    /// The name used in JSON and in field values.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::OnFoot => "on_foot",
            Self::Pilot => "pilot",
            Self::Crew => "crew",
            Self::Mining => "mining",
        }
    }
}

/// Where the ship flies.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Environment {
    Atmosphere,
    Space,
}

impl Environment {
    /// The name used in JSON and in field values.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Atmosphere => "atmosphere",
            Self::Space => "space",
        }
    }
}

/// What the fields say about the player, before any debounce.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Context {
    pub view: View,
    /// `None` on foot, or when the ship reports no atmospheric density.
    pub environment: Option<Environment>,
}

/// Air density above which the ship is in an atmosphere, in kg/m³. Low orbit reads around 0;
/// the thinnest atmospheres of the game are well above this.
pub const ATMOSPHERE_DENSITY: f64 = 0.001;

/// Name of an enum field's state (`ON_FOOT`, `PILOT`…), if the field is there.
fn state<'a>(fields: &'a Fields, id: &str) -> Option<&'a str> {
    fields.get(id)?.value.get("name")?.as_str()
}

fn number(fields: &Fields, id: &str) -> Option<f64> {
    fields.get(id)?.value.as_f64()
}

/// The view that fits the player's situation, or `None` while the game says nothing about the
/// player (menus, loading, no session).
#[must_use]
pub fn detect(fields: &Fields) -> Option<Context> {
    let locomotion = state(fields, "locomotion")?;
    let view = match locomotion {
        "ON_FOOT" | "EVA" => View::OnFoot,
        "SEATED" => seated_view(fields),
        _ => return None,
    };
    let environment = if view == View::OnFoot {
        None
    } else {
        number(fields, "atmo_density").map(|density| {
            if density > ATMOSPHERE_DENSITY {
                Environment::Atmosphere
            } else {
                Environment::Space
            }
        })
    };
    Some(Context { view, environment })
}

/// The view for a seated player: the operator mode first (a pilot who starts mining sees the
/// mining view), then the crew role.
fn seated_view(fields: &Fields) -> View {
    match state(fields, "operator_mode") {
        Some("MINING" | "SALVAGE" | "SCANNING") => return View::Mining,
        Some("TURRET") => return View::Crew,
        _ => {}
    }
    match state(fields, "crew_role") {
        Some("GUNNER" | "CREW") => View::Crew,
        // A seat with no role yet (just sat down) is most often the pilot's.
        _ => View::Pilot,
    }
}

/// How long a new view must hold before the dashboard switches to it, in milliseconds.
pub const VIEW_DEBOUNCE_MS: u64 = 1_000;

/// How long a ship must stay in (or out of) an atmosphere before the dashboard says so: crossing
/// the edge of an atmosphere flickers.
pub const ENVIRONMENT_DEBOUNCE_MS: u64 = 3_000;

/// A value that changes only once a new value has held for `delay_ms`.
#[derive(Debug, Clone)]
pub struct Debounced<T> {
    delay_ms: u64,
    current: Option<T>,
    candidate: Option<(T, u64)>,
}

impl<T: Copy + PartialEq> Debounced<T> {
    #[must_use]
    pub const fn new(delay_ms: u64) -> Self {
        Self {
            delay_ms,
            current: None,
            candidate: None,
        }
    }

    /// Takes the value seen at `now_ms` and returns the debounced value. The first value is taken
    /// at once. `None` (nothing seen) keeps the current value.
    pub fn update(&mut self, now_ms: u64, seen: Option<T>) -> Option<T> {
        let Some(seen) = seen else {
            self.candidate = None;
            return self.current;
        };
        match self.current {
            None => self.current = Some(seen),
            Some(current) if current == seen => self.candidate = None,
            Some(_) => match self.candidate {
                Some((candidate, since)) if candidate == seen => {
                    if now_ms.saturating_sub(since) >= self.delay_ms {
                        self.current = Some(seen);
                        self.candidate = None;
                    }
                }
                _ => self.candidate = Some((seen, now_ms)),
            },
        }
        self.current
    }

    #[must_use]
    pub const fn current(&self) -> Option<T> {
        self.current
    }
}

/// The player's context, debounced: the view after [`VIEW_DEBOUNCE_MS`], atmosphere and space
/// after [`ENVIRONMENT_DEBOUNCE_MS`].
#[derive(Debug, Clone)]
pub struct ContextTracker {
    view: Debounced<View>,
    environment: Debounced<Environment>,
}

impl Default for ContextTracker {
    fn default() -> Self {
        Self {
            view: Debounced::new(VIEW_DEBOUNCE_MS),
            environment: Debounced::new(ENVIRONMENT_DEBOUNCE_MS),
        }
    }
}

impl ContextTracker {
    /// Takes the context detected at `now_ms` and returns the one to show.
    pub fn update(&mut self, now_ms: u64, detected: Option<Context>) -> Option<Context> {
        let view = self
            .view
            .update(now_ms, detected.map(|context| context.view))?;
        let environment = if view == View::OnFoot {
            None
        } else {
            self.environment
                .update(now_ms, detected.and_then(|context| context.environment))
        };
        Some(Context { view, environment })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn enumeration(name: &str) -> FieldValue {
        FieldValue {
            value: json!({ "ordinal": 1, "name": name }),
            text: name.to_owned(),
        }
    }

    fn fields(pairs: &[(&str, FieldValue)]) -> Fields {
        pairs
            .iter()
            .map(|(id, value)| ((*id).to_owned(), value.clone()))
            .collect()
    }

    fn density(value: f64) -> FieldValue {
        FieldValue {
            value: json!(value),
            text: String::new(),
        }
    }

    #[test]
    fn on_foot_and_eva_are_the_on_foot_view() {
        for locomotion in ["ON_FOOT", "EVA"] {
            let context = detect(&fields(&[("locomotion", enumeration(locomotion))])).unwrap();
            assert_eq!(context.view, View::OnFoot);
            assert_eq!(context.environment, None);
        }
    }

    #[test]
    fn a_seat_follows_the_operator_mode_then_the_role() {
        let seated = |role: &str, mode: &str| {
            detect(&fields(&[
                ("locomotion", enumeration("SEATED")),
                ("crew_role", enumeration(role)),
                ("operator_mode", enumeration(mode)),
            ]))
            .unwrap()
            .view
        };
        assert_eq!(seated("PILOT", "FLIGHT"), View::Pilot);
        assert_eq!(seated("PILOT", "MINING"), View::Mining);
        assert_eq!(seated("PILOT", "SALVAGE"), View::Mining);
        assert_eq!(seated("GUNNER", "COMBAT"), View::Crew);
        assert_eq!(seated("CREW", "INACTIVE"), View::Crew);
        assert_eq!(seated("PILOT", "TURRET"), View::Crew);
        assert_eq!(seated("UNSPECIFIED", "UNSPECIFIED"), View::Pilot);
    }

    #[test]
    fn the_air_density_tells_atmosphere_from_space() {
        let flying = |d: f64| {
            detect(&fields(&[
                ("locomotion", enumeration("SEATED")),
                ("atmo_density", density(d)),
            ]))
            .unwrap()
            .environment
        };
        assert_eq!(flying(1.2), Some(Environment::Atmosphere));
        assert_eq!(flying(0.0), Some(Environment::Space));
    }

    #[test]
    fn nothing_is_detected_without_the_player() {
        assert_eq!(detect(&Fields::new()), None);
        assert_eq!(
            detect(&fields(&[("locomotion", enumeration("UNSPECIFIED"))])),
            None
        );
    }

    #[test]
    fn a_new_value_must_hold_for_the_delay() {
        let mut view = Debounced::new(1_000);
        assert_eq!(view.update(0, Some(View::OnFoot)), Some(View::OnFoot));
        assert_eq!(view.update(100, Some(View::Pilot)), Some(View::OnFoot));
        assert_eq!(view.update(900, Some(View::Pilot)), Some(View::OnFoot));
        assert_eq!(view.update(1_100, Some(View::Pilot)), Some(View::Pilot));
    }

    #[test]
    fn a_blip_does_not_switch() {
        let mut view = Debounced::new(1_000);
        view.update(0, Some(View::Pilot));
        view.update(100, Some(View::Crew));
        view.update(200, Some(View::Pilot));
        assert_eq!(view.update(1_500, Some(View::Crew)), Some(View::Pilot));
        assert_eq!(view.update(2_499, Some(View::Crew)), Some(View::Pilot));
        assert_eq!(view.update(2_500, Some(View::Crew)), Some(View::Crew));
    }

    #[test]
    fn nothing_seen_keeps_the_view() {
        let mut view = Debounced::new(1_000);
        view.update(0, Some(View::Mining));
        assert_eq!(view.update(5_000, None), Some(View::Mining));
    }

    #[test]
    fn the_tracker_waits_longer_for_atmosphere_changes() {
        let pilot = |environment| {
            Some(Context {
                view: View::Pilot,
                environment: Some(environment),
            })
        };
        let mut tracker = ContextTracker::default();
        tracker.update(0, pilot(Environment::Atmosphere));
        let at = |tracker: &mut ContextTracker, ms| {
            tracker
                .update(ms, pilot(Environment::Space))
                .and_then(|c| c.environment)
        };
        assert_eq!(at(&mut tracker, 100), Some(Environment::Atmosphere));
        assert_eq!(at(&mut tracker, 2_000), Some(Environment::Atmosphere));
        assert_eq!(at(&mut tracker, 3_100), Some(Environment::Space));
    }
}
