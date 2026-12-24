//! Demo mode: the SDK's mock telemetry service plays a scripted session, so the dashboard can be
//! developed and shown without the game.
//!
//! The scenario lasts [`CYCLE`] and walks through every view: on foot, pilot (take-off, flight to
//! space, quantum travel), mining, turret, then back on foot. Names are generic, never game assets.
//! At the end the stream closes and the bridge reconnects, which also shows a short reconnection.

use std::f32::consts::TAU;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use sc_telemetry_mock::{AfterFrames, MockServer};
use sc_telemetry_proto::v1::{
    ActorContract, ActorCrewRole, ActorEnvironment, ActorFrame, ActorLocation,
    ActorLocomotionState, ActorOperatorMode, ActorState, ActorVitals, Availability,
    ContractDetails, ContractObjective, Countermeasures, EventsFrame, FrameHeader, GameDebugInfo,
    GameEvent, GameFrame, GameState, Gauge, LocationName, NetworkStats, QuantumTravelState,
    ServerPerformance, TelemetryStreamResponse, TurretFrame, VehicleAnnunciator,
    VehicleComponentDeploymentState, VehicleFlight, VehicleFlightInstruments,
    VehicleFlightSettings, VehicleFlightState, VehicleFrame, VehicleMasterMode,
    VehicleMasterModeState, VehiclePowerState, VehicleQuantumTravel, VehicleShields, VehicleState,
    VehicleThrusterBoost, VehicleType, VideoMemory, WeaponState, WeaponsFrame,
    countermeasures::CountermeasureType, game_event::GameEventType,
    vehicle_annunciator::AnnunciatorState,
};

/// Gap between two frames of the scenario.
pub const INTERVAL: Duration = Duration::from_millis(100);

/// Length of the scenario.
pub const CYCLE: Duration = Duration::from_secs(360);

/// A running demo game: the mock service and the passphrase it expects.
pub struct DemoGame {
    /// Keeps the mock service alive.
    pub server: MockServer,
    /// The passphrase the mock expects, made up for this run.
    pub passphrase: String,
}

/// Starts the mock telemetry service on a free loopback port with the demo scenario.
pub async fn start() -> DemoGame {
    start_with(scenario(), INTERVAL).await
}

/// Starts the mock telemetry service playing `frames` in a loop, `interval` apart.
pub async fn start_with(frames: Vec<TelemetryStreamResponse>, interval: Duration) -> DemoGame {
    let passphrase = format!("demo-{:x}", now_ms());
    let server = MockServer::builder()
        .frames(frames)
        .interval(interval)
        .after_frames(AfterFrames::EndStream)
        .actions(actions().into_iter().map(|action| (action, "demo")))
        .passphrase(passphrase.clone())
        .start()
        .await;
    DemoGame { server, passphrase }
}

/// Game actions with no field of their own, offered by the game and used by the default screens.
pub const STANDALONE_ACTIONS: [&str; 10] = [
    "v_atc_request",
    "v_atc_loading_area_request",
    "v_open_all_doors",
    "v_close_all_doors",
    "v_lock_all_doors",
    "v_unlock_all_doors",
    "v_master_mode_set_nav",
    "v_master_mode_set_scm",
    "v_set_quantum_mode",
    "toggleEquipHelmet",
];

/// The game actions of the field catalog and the standalone ones: the demo game accepts them all,
/// and changes nothing.
#[must_use]
pub fn actions() -> Vec<&'static str> {
    let mut actions: Vec<&'static str> = sc_field_catalog::FIELDS
        .iter()
        .flat_map(|def| match def.access {
            sc_field_catalog::Access::ReadOnly => vec![],
            sc_field_catalog::Access::Toggle { action, .. } => vec![action],
            sc_field_catalog::Access::Cycle { forward, back } => vec![forward, back],
        })
        .chain(STANDALONE_ACTIONS)
        .collect();
    actions.sort_unstable();
    actions.dedup();
    actions
}

/// What the player does at a moment of the scenario.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Phase {
    OnFoot,
    Boarding,
    TakeOff,
    Climb,
    Quantum,
    Mining,
    Turret,
    Eva,
}

/// Start of each phase, in seconds.
const PHASES: [(f32, Phase); 8] = [
    (0.0, Phase::OnFoot),
    (45.0, Phase::Boarding),
    (60.0, Phase::TakeOff),
    (90.0, Phase::Climb),
    (150.0, Phase::Quantum),
    (210.0, Phase::Mining),
    (280.0, Phase::Turret),
    (330.0, Phase::Eva),
];

fn phase_at(t: f32) -> (Phase, f32) {
    let (start, phase) = PHASES
        .iter()
        .rev()
        .find(|(start, _)| t >= *start)
        .copied()
        .unwrap_or(PHASES[0]);
    (phase, t - start)
}

/// Every frame of the scenario.
#[must_use]
pub fn scenario() -> Vec<TelemetryStreamResponse> {
    let count = (CYCLE.as_millis() / INTERVAL.as_millis()) as u64;
    let start_ms = now_ms();
    let mut previous = None;
    (0..count)
        .map(|index| {
            #[allow(clippy::cast_precision_loss)]
            let t = index as f32 * INTERVAL.as_secs_f32();
            let (phase, _) = phase_at(t);
            let event = match (previous, phase) {
                (Some(Phase::OnFoot), Phase::Boarding) => Some(GameEventType::ActorEnterSeat),
                (Some(Phase::Turret), Phase::Eva) => Some(GameEventType::ActorLeaveSeat),
                _ => None,
            };
            previous = Some(phase);
            #[allow(clippy::cast_possible_wrap)]
            let game_time = start_ms + (index * INTERVAL.as_millis() as u64) as i64;
            frame(index, t, game_time, event)
        })
        .collect()
}

#[allow(clippy::too_many_lines)]
fn frame(
    sequence: u64,
    t: f32,
    game_time_ms: i64,
    event: Option<GameEventType>,
) -> TelemetryStreamResponse {
    let (phase, local) = phase_at(t);
    let wave = |period: f32| (t * TAU / period).sin();
    let seated = matches!(
        phase,
        Phase::Boarding
            | Phase::TakeOff
            | Phase::Climb
            | Phase::Quantum
            | Phase::Mining
            | Phase::Turret
    );
    let in_space = matches!(
        phase,
        Phase::Quantum | Phase::Mining | Phase::Turret | Phase::Eva
    );

    let locomotion = match phase {
        Phase::OnFoot => ActorLocomotionState::OnFoot,
        Phase::Eva => ActorLocomotionState::Eva,
        _ => ActorLocomotionState::Seated,
    };
    let (crew_role, operator_mode, seat) = match phase {
        Phase::OnFoot | Phase::Eva => (ActorCrewRole::Unspecified, None, ""),
        Phase::Boarding => (
            ActorCrewRole::Pilot,
            Some(ActorOperatorMode::Inactive),
            "Pilote",
        ),
        Phase::TakeOff | Phase::Climb => (
            ActorCrewRole::Pilot,
            Some(ActorOperatorMode::Flight),
            "Pilote",
        ),
        Phase::Quantum => (
            ActorCrewRole::Pilot,
            Some(ActorOperatorMode::QuantumNavigation),
            "Pilote",
        ),
        Phase::Mining => (
            ActorCrewRole::Pilot,
            Some(ActorOperatorMode::Mining),
            "Pilote",
        ),
        Phase::Turret => (
            ActorCrewRole::Gunner,
            Some(ActorOperatorMode::Turret),
            "Tourelle dorsale",
        ),
    };

    let place = |id: &str, name: &str| LocationName {
        id: id.to_owned(),
        display_name: name.to_owned(),
    };
    let mut hierarchy = vec![place("demo-system", "Système Démo")];
    if in_space {
        hierarchy.push(place("demo-belt", "Ceinture Démo"));
    } else {
        hierarchy.push(place("demo-planet", "Planète Démo"));
        hierarchy.push(place("demo-port", "Spatioport Démo"));
    }

    let oxygen = if phase == Phase::Eva {
        1.0 - local * 0.008
    } else {
        1.0
    };
    let actor = ActorFrame {
        vitals: Some(ActorVitals {
            health: Some(gauge(
                if phase == Phase::Turret { 82.0 } else { 100.0 },
                100.0,
            )),
            // A 0–1 saturation, shown in percent by the catalog.
            oxygen: Some(gauge(oxygen, 1.0)),
            hunger: Some(gauge(80.0 - t / 30.0, 100.0)),
            thirst: Some(gauge(75.0 - t / 25.0, 100.0)),
            body_temperature: Some(gauge(36.8 + 0.2 * wave(40.0), 40.0)),
            heart_rate: match phase {
                Phase::Turret => 105.0,
                Phase::Eva => 92.0,
                _ => 72.0,
            } + 4.0 * wave(7.0),
            gravity: if in_space { 0.0 } else { 0.98 },
            // In atmospheres (1.0 = sea level); the catalog multiplies by 1013.25 for hPa.
            pressure: if in_space && !seated { 0.0 } else { 1.0 },
            intoxication_level: 0,
        }),
        state: Some(ActorState {
            locomotion: locomotion.into(),
            crew_role: crew_role.into(),
            seat_name: seat.to_owned(),
            uec_balance: 123_456_789 + if t > 270.0 { 18_400 } else { 0 },
            operator_mode: operator_mode.map(Into::into),
            location: Some(ActorLocation {
                hierarchy,
                jurisdiction: (!in_space).then(|| place("demo-jurisdiction", "Juridiction Démo")),
                armistice_zone: phase == Phase::OnFoot,
            }),
            tracked_contract: Some(ActorContract {
                revision: if t > 270.0 { 2 } else { 1 },
                details: Some(ContractDetails {
                    contract_id: "demo-contract".to_owned(),
                    title: "Livraison de minerai (démo)".to_owned(),
                    giver_name: "Coopérative Démo".to_owned(),
                    current_objective: Some(ContractObjective {
                        text: if t > 270.0 {
                            "Retourner au spatioport".to_owned()
                        } else {
                            "Extraire 4 SCU de minerai".to_owned()
                        },
                    }),
                    objectives_completed: u32::from(t > 270.0),
                    objectives_total: 2,
                    ends_at_unix_ms: Some(game_time_ms + 3_600_000),
                }),
            }),
            crime_stat: 0,
            player_name: "Pilote Démo".to_owned(),
        }),
        environment: Some(ActorEnvironment {
            external_temperature: if in_space {
                -270.0
            } else {
                18.0 + 3.0 * wave(120.0)
            },
            ambient_radiation_rate: if in_space { 0.02 } else { 0.0 },
            breathable_atmosphere: !in_space,
        }),
    };

    let vehicle = (phase != Phase::OnFoot).then(|| vehicle(phase, local, t, wave(9.0)));
    let weapons = matches!(
        phase,
        Phase::Climb | Phase::Quantum | Phase::Mining | Phase::Turret
    )
    .then(|| weapons(phase));

    TelemetryStreamResponse {
        header: Some(FrameHeader {
            sequence,
            game_time_unix_ms: game_time_ms,
        }),
        vehicle,
        weapons,
        events: event.map(|kind| EventsFrame {
            events: vec![GameEvent {
                r#type: kind.into(),
            }],
        }),
        actor: Some(actor),
        force_feedback: None,
        turret: (phase == Phase::Turret).then_some(TurretFrame {
            light_amplification: false,
        }),
        game: Some(GameFrame {
            // A short loading screen at the start, and the menu open for a few seconds on foot.
            state: if t < 3.0 {
                GameState::Loading
            } else {
                GameState::InGame
            }
            .into(),
            menu_open: (35.0..40.0).contains(&t),
            game_mode: "Démo".to_owned(),
            debug: Some(GameDebugInfo {
                fps: 60.0 + 5.0 * wave(11.0),
                frame_time_ms: 16.7,
                main_thread_ms: 11.0 + wave(5.0),
                render_thread_ms: 9.0,
                gpu_ms: Some(12.5),
                // A 12 GB card, the use rising and falling with the scenes.
                vram: Some(VideoMemory {
                    #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
                    used_mb: (8_400.0 + 1_600.0 * wave(47.0)) as u32,
                    budget_mb: 12_288,
                }),
                network: Some(NetworkStats {
                    ping_ms: 38.0 + 6.0 * wave(13.0),
                    packet_loss_percent: 0.0,
                    bits_per_second_in: 400_000,
                    bits_per_second_out: 90_000,
                }),
                server: Some(ServerPerformance {
                    fps: 30.0 + 3.0 * wave(17.0),
                    min_frame_time_ms: 28.0,
                    max_frame_time_ms: 41.0 + 4.0 * wave(7.0),
                    hitch_count: 2,
                }),
                universe_time_unix_ms: game_time_ms,
                shard_id: Some("demo_eu_042".to_owned()),
                shard_name: Some("pub_euw1b_13456789_100".to_owned()),
            }),
        }),
    }
}

#[allow(clippy::too_many_lines)]
fn vehicle(phase: Phase, local: f32, t: f32, wobble: f32) -> VehicleFrame {
    let landed = matches!(phase, Phase::Boarding | Phase::Eva);
    let powered = phase != Phase::Eva && !(phase == Phase::Boarding && local < 5.0);
    let (speed, altitude, density) = match phase {
        Phase::Boarding | Phase::Eva => (0.0, 0.0, 1.0),
        Phase::TakeOff => (local * 4.0, local * 30.0, 1.0 - local / 60.0),
        Phase::Climb => (
            120.0 + local * 15.0,
            900.0 + local * local * 20.0,
            (0.5 - local / 120.0).max(0.0),
        ),
        Phase::Quantum => (if local > 20.0 { 2.0e8 } else { 900.0 }, 0.0, 0.0),
        Phase::Mining => (2.0 + wobble, 0.0, 0.0),
        Phase::Turret => (180.0 + 40.0 * wobble, 0.0, 0.0),
        Phase::OnFoot => (0.0, 0.0, 1.0),
    };
    let atmosphere =
        matches!(phase, Phase::Boarding | Phase::TakeOff | Phase::Climb) && density > 0.0;
    let gear = if matches!(phase, Phase::Boarding | Phase::Eva)
        || (phase == Phase::TakeOff && local < 10.0)
    {
        VehicleComponentDeploymentState::Deployed
    } else if phase == Phase::TakeOff && local < 14.0 {
        VehicleComponentDeploymentState::Retracting
    } else {
        VehicleComponentDeploymentState::Retracted
    };
    let quantum_state = match phase {
        Phase::Quantum if local < 8.0 => QuantumTravelState::Idle,
        Phase::Quantum if local < 20.0 => QuantumTravelState::Aligning,
        Phase::Quantum if local < 52.0 => QuantumTravelState::Traveling,
        Phase::Quantum => QuantumTravelState::Cooldown,
        _ if powered => QuantumTravelState::Idle,
        _ => QuantumTravelState::Off,
    };
    let traveling = quantum_state == QuantumTravelState::Traveling;
    let shields = if phase == Phase::Turret {
        (0.55 + 0.25 * wobble).clamp(0.0, 1.0)
    } else if powered {
        1.0
    } else {
        0.0
    };
    // An incoming missile now and then in the turret phase, for the "Incoming missile" widget.
    let missile = if phase == Phase::Turret && wobble < -0.6 {
        AnnunciatorState::MajorFlashing
    } else if powered {
        AnnunciatorState::Nominal
    } else {
        AnnunciatorState::Off
    };
    let hit = if phase == Phase::Turret && wobble > 0.6 {
        AnnunciatorState::MajorFlashing
    } else if powered {
        AnnunciatorState::Nominal
    } else {
        AnnunciatorState::Off
    };
    let nominal = if powered {
        AnnunciatorState::Nominal
    } else {
        AnnunciatorState::Off
    };
    let on = |active: bool| Availability {
        enabled: true,
        active,
    };

    VehicleFrame {
        state: Some(VehicleState {
            name: "Vaisseau Démo".to_owned(),
            class_name: "demo_ship".to_owned(),
            manufacturer: "Chantier Démo".to_owned(),
            r#type: VehicleType::Spaceship.into(),
            lights_enabled: powered && !in_space_phase(phase),
            doors: None,
            annunciators: Some(VehicleAnnunciator {
                pwr: nominal.into(),
                wpn: nominal.into(),
                thr: nominal.into(),
                shld: if phase == Phase::Turret && shields < 0.4 {
                    AnnunciatorState::MinorOn
                } else {
                    nominal
                }
                .into(),
                cool: nominal.into(),
                qdrv: nominal.into(),
                radr: nominal.into(),
                prox: if phase == Phase::Mining {
                    AnnunciatorState::MinorFlashing
                } else {
                    nominal
                }
                .into(),
                hit: hit.into(),
                misl: missile.into(),
            }),
            flight: Some(VehicleFlight {
                state: Some(VehicleFlightState {
                    is_landed: landed,
                    gear: Some(gear.into()),
                    vtol: None,
                    transformation: None,
                }),
                settings: Some(VehicleFlightSettings {
                    ifcs_coupled: Some(on(true)),
                    ifcs_esp: Some(on(true)),
                    ifcs_gravity_compensation: Some(on(atmosphere)),
                    ifcs_g_safe: Some(on(true)),
                    ifcs_cruise_mode: Some(on(phase == Phase::Climb && local > 40.0)),
                    ifcs_speed_limiter: Some(on(true)),
                    ifcs_proximity_assist: Some(on(true)),
                    ifcs_proximity_assist_landing: Some(on(landed)),
                    ifcs_stability: Some(on(true)),
                    ifcs_core: Some(on(powered)),
                    ..VehicleFlightSettings::default()
                }),
                instruments: Some(VehicleFlightInstruments {
                    speed,
                    hydrogen_fuel: (1.0 - t / 900.0).clamp(0.0, 1.0),
                    quantum_fuel: Some(if t > 202.0 { 0.62 } else { 0.95 }),
                    g_meter: Some(gauge(1.0 + 0.6 * wobble.abs(), 9.0)),
                    boost: Some(VehicleThrusterBoost {
                        engaged: phase == Phase::Climb && local < 20.0,
                        output: 0.0,
                        reserves: if phase == Phase::Climb { 0.6 } else { 1.0 },
                        critical: false,
                    }),
                    altitude: atmosphere.then_some(altitude),
                    radar_altitude: if atmosphere {
                        altitude.min(5_000.0)
                    } else {
                        0.0
                    },
                    vertical_speed_indicator: match phase {
                        Phase::TakeOff => 30.0,
                        Phase::Climb => 40.0 * local,
                        _ => 0.0,
                    },
                    atmospheric_density: density,
                    heading: (t * 3.0) % 360.0,
                }),
            }),
            power: Some(VehiclePowerState {
                powerplants: powered,
                engines: powered,
                weapons: powered,
                coolers: powered,
                life_support: powered,
                gravity_generators: powered,
                sensors: powered,
                shield_generators: powered,
                shield_emitters: powered,
            }),
            shields: Some(VehicleShields {
                level: shields,
                faces: vec![shields, shields * 0.9, shields, shields * 0.8],
            }),
            health: Some(if phase == Phase::Turret { 0.86 } else { 1.0 }),
            master_mode: Some(VehicleMasterModeState {
                mode: match phase {
                    Phase::Turret => VehicleMasterMode::Scm,
                    _ => VehicleMasterMode::Navigation,
                }
                .into(),
                spooled: powered,
            }),
            quantum_travel: Some(VehicleQuantumTravel {
                state: quantum_state.into(),
                spool_ratio: if phase == Phase::Quantum {
                    (local / 20.0).min(1.0)
                } else {
                    0.0
                },
                calibration_ratio: if phase == Phase::Quantum {
                    (local / 16.0).min(1.0)
                } else {
                    0.0
                },
                // The game does not send the destination: neither does the demo.
                destination: None,
                // Like the game: the arrival time first grows while the drive speeds up.
                eta_seconds: traveling.then_some(if local < 22.0 {
                    12.0 + local
                } else {
                    34.0 * (52.0 - local) / 30.0
                }),
                remaining_distance_m: traveling.then(|| f64::from(52.0 - local) * 2.0e8),
            }),
        }),
    }
}

fn in_space_phase(phase: Phase) -> bool {
    matches!(phase, Phase::Quantum | Phase::Mining | Phase::Turret)
}

fn weapons(phase: Phase) -> WeaponsFrame {
    let armed = matches!(phase, Phase::Climb | Phase::Turret);
    let weapon = |name: &str, preset: bool| WeaponState {
        name: name.to_owned(),
        is_powered: phase != Phase::Boarding,
        ready_to_fire: armed && preset,
        contained_in_preset: preset,
    };
    WeaponsFrame {
        settings: None,
        preset_index: 0,
        preset_name: "Groupe 1".to_owned(),
        weapons: vec![
            weapon("Canon laser A", true),
            weapon("Canon laser B", true),
            weapon("Répéteur balistique", true),
            weapon("Lance-missiles", false),
        ],
        countermeasures: vec![
            Countermeasures {
                r#type: CountermeasureType::Decoy.into(),
                amount: if phase == Phase::Turret { 12 } else { 16 },
            },
            Countermeasures {
                r#type: CountermeasureType::Noise.into(),
                amount: 8,
            },
        ],
    }
}

fn gauge(current: f32, max: f32) -> Gauge {
    Gauge { current, max }
}

fn now_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |since| {
            i64::try_from(since.as_millis()).unwrap_or(i64::MAX)
        })
}

#[cfg(test)]
mod tests {
    use super::*;
    use sc_field_catalog::{FIELDS, Value};

    #[test]
    fn warns_of_an_incoming_missile_now_and_then() {
        let warned = scenario()
            .iter()
            .filter_map(|frame| {
                frame
                    .vehicle
                    .as_ref()?
                    .state
                    .as_ref()?
                    .annunciators
                    .as_ref()
            })
            .filter(|lights| lights.misl == i32::from(AnnunciatorState::MajorFlashing))
            .count();
        assert!(warned > 0 && warned < scenario().len() / 10, "{warned}");
    }

    #[test]
    fn offers_the_standalone_actions() {
        let offered = actions();
        for action in STANDALONE_ACTIONS {
            assert!(offered.contains(&action), "{action}");
        }
    }

    fn value_of(frame: &TelemetryStreamResponse, id: &str) -> Option<String> {
        let field = FIELDS.iter().find(|field| field.id == id)?;
        field.read(frame).map(|value| match value {
            Value::Enum { name, .. } => name.unwrap_or_default().to_owned(),
            other => format!("{other:?}"),
        })
    }

    #[test]
    fn the_scenario_lasts_one_cycle() {
        let frames = scenario();
        assert_eq!(frames.len(), 3600);
        assert_eq!(frames[10].header.as_ref().unwrap().sequence, 10);
    }

    #[test]
    fn the_scenario_visits_every_view() {
        let frames = scenario();
        let at = |seconds: usize| &frames[seconds * 10];
        let locomotion = |frame| value_of(frame, "locomotion");
        assert_ne!(
            locomotion(at(10)),
            locomotion(at(100)),
            "on foot then seated"
        );
        assert_ne!(locomotion(at(10)), locomotion(at(340)), "on foot then EVA");
        assert!(at(10).vehicle.is_none());
        assert!(at(100).vehicle.is_some());
        let mode =
            |frame: &TelemetryStreamResponse| frame.actor.as_ref()?.state.as_ref()?.operator_mode;
        assert_eq!(mode(at(100)), Some(ActorOperatorMode::Flight.into()));
        assert_eq!(mode(at(240)), Some(ActorOperatorMode::Mining.into()));
        assert_eq!(mode(at(300)), Some(ActorOperatorMode::Turret.into()));
    }

    #[test]
    fn values_stay_finite() {
        for frame in scenario().iter().step_by(7) {
            for field in FIELDS {
                if let Some(Value::F32(value)) = field.read(frame) {
                    assert!(value.is_finite(), "{}", field.id);
                }
            }
        }
    }
}
