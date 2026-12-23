# Data and actions

> Document made from the StarDashboard catalog (field catalog of the Star Citizen SDK, tag sc-5.0.4, and fields added by the bridge): do not edit it by hand. `pnpm docs:data` (folder `web`) makes it again; a test fails when it is out of date.

The **data** are the values widgets can show. In the editor they are grouped by theme as here, and the search looks at the translated name, the English name, the identifier and the unit, without minding accents.

**To be confirmed**: meaning or unit not yet checked in game.

## Data

### Flight

| Name | English name | Identifier | Unit | Type | Linked action | Description |
| --- | --- | --- | --- | --- | --- | --- |
| Altitude | Altitude | `alt` | m | number |  | Altitude above sea level, only near a planet. |
| Atmospheric Density | Atmospheric Density | `atmo_density` | kg/m³ | number |  | Atmospheric density at the ship's position. |
| Boost Engaged | Boost Engaged | `boost_engaged` |  | yes / no |  | The pilot is using the afterburner. |
| Boost Output | Boost Output | `boost_output` | % | ratio |  | Thrust of the boost alone, in % (the game sends 0 to 1). |
| Boost Reserves | Boost Reserves | `boost_reserves` | % | ratio |  | Remaining boost reserves, in % (the game sends 0 to 1). |
| Boost Reserves Critical | Boost Reserves Critical | `boost_critical` |  | yes / no |  | Reserves below the critical threshold: the boost stops and restarts only once refilled. |
| G-Force | G-Force | `g_current` | G | number |  | Current G-force. |
| Heading | Heading | `heading` | ° | number |  | Compass heading, 0 to 360°. |
| Hydrogen Fuel | Hydrogen Fuel | `h2_fuel` | % | ratio |  | Hydrogen fuel level. |
| Landed | Landed | `is_landed` |  | yes / no |  | The vehicle rests on a surface. |
| Landing Gear | Landing Gear | `gear` |  | state (RETRACTED, DEPLOYING, DEPLOYED, RETRACTING) | `v_toggle_landing_system` | Landing gear state (retracted, deploying, deployed…). |
| Peak G-Force | Peak G-Force | `g_max` | G | number |  | Peak G-force reached, not a limit: the G-meter marks it on its −10 to +10 G scale. The SDK schema says "maximum possible value", but the game gives the peak reached. |
| Radar Altitude | Radar Altitude | `radar_alt` | m | number |  | Height above the ground right below. |
| Speed | Speed | `speed` | km/h | number |  | Current speed (given in m/s by the game, shown in km/h). |
| Transformation | Transformation | `transformation` |  | state (RETRACTED, DEPLOYING, DEPLOYED, RETRACTING) | `v_transform_deploy` / `v_transform_retract` | Vehicle transformation state (configuration change). |
| Vertical Speed | Vertical Speed | `vsi` | m/s | number |  | Rate of climb (positive) or descent (negative). |
| VTOL Thrusters | VTOL Thrusters | `vtol` |  | state (RETRACTED, DEPLOYING, DEPLOYED, RETRACTING) | `v_vtol_toggle` | VTOL thrusters position. |

### Flight assists (IFCS)

| Name | English name | Identifier | Unit | Type | Linked action | Description |
| --- | --- | --- | --- | --- | --- | --- |
| Command Behaviour | Command Behaviour | `ifcs_command_behaviour` |  | absent / inactive / active | `v_ifcs_command_toggle` | Control surfaces adjust to keep the attitude stable. |
| Cruise Control | Cruise Control | `ifcs_cruise` |  | absent / inactive / active | `v_ifcs_throttle_swap_mode` | Holds the current velocity without sustained throttle. |
| Decoupled Flight Mode | Decoupled Flight Mode | `ifcs_coupled` |  | absent / inactive / active | `v_ifcs_vector_decoupling_toggle` | Coupled or decoupled flight. Coupled: IFCS manages thrust to hold the wanted velocity; decoupled: thrust follows the inputs directly. |
| Enhanced Stick Precision | Enhanced Stick Precision | `ifcs_esp` |  | absent / inactive / active | `v_ifcs_toggle_esp` | IFCS helps staying on target in a dogfight. |
| G-Safe | G-Safe | `ifcs_g_safe` |  | absent / inactive / active | `v_ifcs_toggle_gforce_safety` | Limits maneuvers to prevent blackout or redout. |
| G-Safe Disabled By Boost | G-Safe Disabled By Boost | `ifcs_g_safe_boost_off` |  | yes / no |  | G-Safe turns off while boosting. |
| Gravity Compensation | Gravity Compensation | `ifcs_gravity_comp` |  | absent / inactive / active | `v_ifcs_gravity_compensation_toggle` | Thrusters counteract gravity. |
| IFCS Core | IFCS Core | `ifcs_core` |  | absent / inactive / active | `v_ifcs_core_toggle` | Core IFCS functions (rotational stabilization…). |
| Proximity Assist | Proximity Assist | `ifcs_prox_assist` |  | absent / inactive / active | `v_ifcs_proximity_assist_toggle` | Slows the ship down when a collision is possible. |
| Proximity Assist (Landing) | Proximity Assist (Landing) | `ifcs_prox_assist_landing` |  | absent / inactive / active |  | Proximity assist tuned for landing; no game action toggles it here. |
| Spacebrake Engages Boost | Spacebrake Engages Boost | `ifcs_spacebrake_boost` |  | yes / no |  | The spacebrake also engages the afterburner. |
| Speed Limiter | Speed Limiter | `ifcs_speed_limiter` |  | absent / inactive / active | `v_ifcs_speed_limiter_toggle` | Caps velocity to the pilot's limit. |
| Stability Assist | Stability Assist | `ifcs_stability` |  | absent / inactive / active | `v_ifcs_stability_toggle` | IFCS keeps velocities stable. |
| Wind Compensation | Wind Compensation | `ifcs_wind_comp` |  | absent / inactive / active | `v_ifcs_wind_compensation_toggle` | Thrusters counteract the wind. |

### Quantum travel

| Name | English name | Identifier | Unit | Type | Linked action | Description |
| --- | --- | --- | --- | --- | --- | --- |
| Quantum Arrival In | Quantum Arrival In | `qt_eta` | s | number |  | Time to arrival, only while traveling. |
| Quantum Calibration | Quantum Calibration | `qt_calib` | % | ratio |  | Calibration toward the destination. |
| Quantum Destination | Quantum Destination | `qt_dest` |  | text |  | Destination name, as the player sees it. |
| Quantum Distance Left | Quantum Distance Left | `qt_dist` | m | number |  | Distance left to arrival, only while traveling. |
| Quantum Fuel | Quantum Fuel | `qt_fuel` | % | ratio |  | Quantum fuel level; absent when the vehicle has none. |
| Quantum Spool | Quantum Spool | `qt_spool` | % | ratio |  | Quantum drive spool progress. |
| Quantum Travel | Quantum Travel | `qt_state` |  | state (OFF, IDLE, ALIGNING, TRAVELING, COOLDOWN) |  | Quantum travel step (idle, spooling, calibrating, traveling…). |

### Ship

| Name | English name | Identifier | Unit | Type | Linked action | Description |
| --- | --- | --- | --- | --- | --- | --- |
| Door Locks | Door Locks | `doors_lock` |  | state (UNLOCKED, LOCKED) | `v_toggle_all_doorlocks` | Vehicle doors locked or not. |
| Doors | Doors | `doors_open` |  | state (OPENED, CLOSED) | `v_toggle_all_doors` | Vehicle doors open or closed. |
| Exterior Lights | Exterior Lights | `lights` |  | yes / no | `v_lights` | External lights on. |
| Manufacturer | Manufacturer | `veh_manufacturer` |  | text |  | Vehicle manufacturer; empty when none. |
| Master Mode | Master Mode | `master_mode` |  | state (NAVIGATION, SCM, STEALTH) |  | Ship master mode (NAV, SCM…). |
| Master Mode Spooled | Master Mode Spooled | `master_spooled` |  | yes / no |  | False while the ship is still spooling into the mode. |
| Vehicle Class | Vehicle Class | `veh_class` |  | text |  | Internal class name of the vehicle. |
| Vehicle Name | Vehicle Name | `veh_name` |  | text |  | Display name of the vehicle. |
| Vehicle Type | Vehicle Type | `veh_type` |  | state (SPACESHIP, GROUND, GRAVLEV, BOAT) |  | Type: spaceship, ground, gravlev, boat. |

### Hull and shields

| Name | English name | Identifier | Unit | Type | Linked action | Description |
| --- | --- | --- | --- | --- | --- | --- |
| Back Shield | Back Shield | `shield_back` | % | ratio |  | Back shield; no data when the ship has no such face. |
| Front Shield | Front Shield | `shield_front` | % | ratio |  | Front shield; no data when the ship has no such face. |
| Hull Health | Hull Health | `hull` | % | ratio |  | Overall ship health (1 = undamaged). |
| Left Shield | Left Shield | `shield_left` | % | ratio |  | Left shield; no data when the ship has no such face. |
| Right Shield | Right Shield | `shield_right` | % | ratio |  | Right shield; no data when the ship has no such face. |
| Shield Level | Shield Level | `shields` | % | ratio |  | Overall shield level. |

### Power

| Name | English name | Identifier | Unit | Type | Linked action | Description |
| --- | --- | --- | --- | --- | --- | --- |
| All Power Systems | All Power Systems | `pwr_all` |  | yes / no | `v_power_toggle` | Computed by the SDK: on only when all 9 power groups are. A single group off, the gravity generator for instance, keeps it off, even on a running ship. The « Énergie » switch therefore shows a derived state: on as soon as one group is powered, like the Power widget. (to be confirmed) |
| Coolers | Coolers | `pwr_coolers` |  | yes / no |  | Coolers powered. |
| Engines | Engines | `pwr_engines` |  | yes / no | `v_power_toggle_thrusters` | Main engines powered. |
| Gravity Generators | Gravity Generators | `pwr_gravity_gen` |  | yes / no |  | Gravity generators powered. |
| Life Support | Life Support | `pwr_life_support` |  | yes / no |  | Life support powered. |
| Powerplants | Powerplants | `pwr_plants` |  | yes / no |  | Powerplants powered. |
| Sensors | Sensors | `pwr_sensors` |  | yes / no |  | Radar and sensors powered. |
| Shield Emitters | Shield Emitters | `pwr_shield_emitters` |  | yes / no |  | Shield emitters powered. |
| Shield Generators | Shield Generators | `pwr_shields` |  | yes / no | `v_power_toggle_shields` | Shield generators powered. |
| Weapons Power | Weapons Power | `pwr_weapons` |  | yes / no | `v_power_toggle_weapons` | Weapons powered. |

### Warning lights

| Name | English name | Identifier | Unit | Type | Linked action | Description |
| --- | --- | --- | --- | --- | --- | --- |
| Cooling Annunciator | Cooling Annunciator | `ann_cool` |  | state (NOMINAL, OFF, MINOR_FLASHING, MINOR_ON, MAJOR_FLASHING, MAJOR_ON) |  | Cooling light. |
| Hit Annunciator | Hit Annunciator | `ann_hit` |  | state (NOMINAL, OFF, MINOR_FLASHING, MINOR_ON, MAJOR_FLASHING, MAJOR_ON) |  | Incoming projectile hit. |
| Missile Annunciator | Missile Annunciator | `ann_misl` |  | state (NOMINAL, OFF, MINOR_FLASHING, MINOR_ON, MAJOR_FLASHING, MAJOR_ON) |  | Incoming missile warning. Neither a count nor a distance. |
| Power Annunciator | Power Annunciator | `ann_pwr` |  | state (NOMINAL, OFF, MINOR_FLASHING, MINOR_ON, MAJOR_FLASHING, MAJOR_ON) |  | Power system light (nominal, off, minor or major alert, steady or flashing). |
| Proximity Annunciator | Proximity Annunciator | `ann_prox` |  | state (NOMINAL, OFF, MINOR_FLASHING, MINOR_ON, MAJOR_FLASHING, MAJOR_ON) |  | Proximity alert. |
| Quantum Drive Annunciator | Quantum Drive Annunciator | `ann_qdrv` |  | state (NOMINAL, OFF, MINOR_FLASHING, MINOR_ON, MAJOR_FLASHING, MAJOR_ON) |  | Quantum drive light. |
| Radar Annunciator | Radar Annunciator | `ann_radr` |  | state (NOMINAL, OFF, MINOR_FLASHING, MINOR_ON, MAJOR_FLASHING, MAJOR_ON) |  | Radar and sensors light. |
| Shields Annunciator | Shields Annunciator | `ann_shld` |  | state (NOMINAL, OFF, MINOR_FLASHING, MINOR_ON, MAJOR_FLASHING, MAJOR_ON) |  | Shields light. |
| Thrusters Annunciator | Thrusters Annunciator | `ann_thr` |  | state (NOMINAL, OFF, MINOR_FLASHING, MINOR_ON, MAJOR_FLASHING, MAJOR_ON) |  | Thrusters light. |
| Weapons Annunciator | Weapons Annunciator | `ann_wpn` |  | state (NOMINAL, OFF, MINOR_FLASHING, MINOR_ON, MAJOR_FLASHING, MAJOR_ON) |  | Weapon system light. |

### Weapons

| Name | English name | Identifier | Unit | Type | Linked action | Description |
| --- | --- | --- | --- | --- | --- | --- |
| Active Weapon Preset | Active Weapon Preset | `wpn_preset_name` |  | text |  | Name of the active weapon group. |
| Decoy Charges | Decoy Charges | `wpn_decoys` |  | whole number |  | Decoy charges (against infrared-guided missiles). |
| Fading Pips | Fading Pips | `wpn_pip_fade` |  | yes / no | `v_weapon_pip_fade_toggle` | Indicators fade with the hit probability. |
| Lag Pips | Lag Pips | `wpn_lag_pip` |  | yes / no | `v_weapon_pip_toggle_lead_lag` | Lead indicators accounting for the target's velocity. |
| Magnified Weapon UI | Magnified Weapon UI | `wpn_magnified` |  | yes / no | `v_weapon_ui_scale_toggle` | Magnified weapon UI. |
| Noise Charges | Noise Charges | `wpn_noise` |  | whole number |  | Noise charges (against radar-guided missiles). |
| Precision Aiming Lines | Precision Aiming Lines | `wpn_prec_lines` |  | yes / no | `v_weapon_pip_prec_line_toggle` | Precision aiming lines on the HUD. |
| Single Pip Mode | Single Pip Mode | `wpn_single_pip` |  | yes / no | `v_weapon_pip_combination_type_toggle` | One combined lead indicator for all weapons. |
| Staggered Fire | Staggered Fire | `wpn_stagger` |  | yes / no | `v_weapon_staggered_fire_toggle` | Weapons of a group fire one after the other. |
| Weapon Gimbals | Weapon Gimbals | `wpn_gimbal` |  | yes / no | `v_weapon_gimbals_state_toggle` | Gimbals locked: weapons fixed forward, aiming follows the nose. |
| Weapons Installed | Weapons Installed | `wpn_total_count` |  | whole number |  | Number of weapons installed. |
| Weapons Ready To Fire | Weapons Ready To Fire | `wpn_ready_count` |  | whole number |  | Number of weapons ready to fire. |

### Display and vision

| Name | English name | Identifier | Unit | Type | Linked action | Description |
| --- | --- | --- | --- | --- | --- | --- |
| Advanced HUD (NAV) | Advanced HUD (NAV) | `hud_adv_nav` |  | yes / no |  | Advanced HUD elements in NAV mode. |
| Advanced HUD (SCM) | Advanced HUD (SCM) | `hud_adv_scm` |  | yes / no |  | Advanced HUD elements in SCM mode. |
| Advanced HUD Labels | Advanced HUD Labels | `hud_labels` |  | yes / no |  | Extra target and waypoint labels on the HUD. |
| Cockpit Light Amplification | Cockpit Light Amplification | `flight_light_amp` |  | yes / no |  | Night vision on the canopy and cockpit windows. |
| Course Prediction | Course Prediction | `course_prediction` |  | yes / no |  | Predicted flight path on the HUD (larger ships only). |
| Light Amplification | Light Amplification | `light_amp` |  | yes / no | `v_light_amplification_toggle` | Light amplification of the turret when there is one, else of the cockpit. |
| Turret Light Amplification | Turret Light Amplification | `turret_light_amp` |  | yes / no |  | Night vision on the turret canopy. |

### Health

| Name | English name | Identifier | Unit | Type | Linked action | Description |
| --- | --- | --- | --- | --- | --- | --- |
| Blood Oxygen | Blood Oxygen | `oxygen` | % | gauge |  | Blood oxygen saturation. |
| Body Temperature | Body Temperature | `body_temp` | ° | gauge |  | Core body temperature, in degrees Celsius. |
| Health | Health | `health` |  | gauge |  | Character health. |
| Heart Rate | Heart Rate | `heart_rate` | BPM | number |  | Beats per minute. |
| Hunger | Hunger | `hunger` |  | gauge |  | Satiety, from 0 to 100 (100: full). Decreases over time, refilled by eating; alert when low (30, 15, 5). |
| Intoxication Level | Intoxication Level | `intoxication` |  | whole number |  | 0 sober, 1 mildly intoxicated, 2 intoxicated, 3 overdosed. |
| Thirst | Thirst | `thirst` |  | gauge |  | Hydration, from 0 to 100 (100: quenched). Decreases over time, refilled by drinking; alert when low (30, 15, 5). |

### Player and seat

| Name | English name | Identifier | Unit | Type | Linked action | Description |
| --- | --- | --- | --- | --- | --- | --- |
| Crew Role | Crew Role | `crew_role` |  | state (PILOT, GUNNER, CREW) |  | Role within the vehicle (only seated). |
| Locomotion State | Locomotion State | `locomotion` |  | state (ON_FOOT, EVA, SEATED) |  | On foot, in EVA or seated. |
| Operator Mode | Operator Mode | `operator_mode` |  | state (INACTIVE, FLIGHT, COMBAT, TURRET, MISSILE, SCANNING, MINING, QUANTUM_NAVIGATION, REFUEL, SALVAGE) |  | Operator mode of the seat (guns, mining, missiles…, only seated). |
| Player Name | Player Name | `player_name` |  | text |  | Player handle; empty until the server sends it. |
| Seat Name | Seat Name | `seat_name` |  | text |  | Name of the seat taken (only seated). |
| UEC Balance | UEC Balance | `uec` | aUEC | whole number |  | UEC balance. |

### Place and law

| Name | English name | Identifier | Unit | Type | Linked action | Description |
| --- | --- | --- | --- | --- | --- | --- |
| Armistice Zone | Armistice Zone | `armistice_zone` |  | yes / no |  | The player is inside an armistice zone. |
| CrimeStat | CrimeStat | `crime_stat` |  | whole number |  | CrimeStat in the current jurisdiction, as on the HUD; 0 when none. |
| Jurisdiction | Jurisdiction | `jurisdiction` |  | text |  | Jurisdiction the player is in. |
| Location | Location | `location` |  | text |  | Nearest place. |
| Star System | Star System | `location_system` |  | text |  | Star system. |

### Environment

| Name | English name | Identifier | Unit | Type | Linked action | Description |
| --- | --- | --- | --- | --- | --- | --- |
| Ambient Radiation | Ambient Radiation | `ambient_radiation` |  | number |  | Radiation exposure at the player's position; unit given neither by the schema nor by the game (0 outside irradiated areas). (to be confirmed) |
| Atmospheric Pressure | Atmospheric Pressure | `pressure` | hPa | number |  | Pressure around the player, in hPa: the game sends atmospheres (1 on the ground) and writes hPa (1013), confirmed in game. |
| Breathable Atmosphere | Breathable Atmosphere | `breathable` |  | yes / no |  | The air is breathable without a helmet. |
| External Temperature | External Temperature | `ext_temp` | °C | number |  | Apparent temperature outside the suit, in °C. |
| Local Gravity | Local Gravity | `gravity` | G | number |  | Local gravity (1 = Earth gravity). |

### Force feedback

| Name | English name | Identifier | Unit | Type | Linked action | Description |
| --- | --- | --- | --- | --- | --- | --- |
| Gunfire Recoil | Gunfire Recoil | `ff_gunfire` |  | ratio |  | Weapon fire recoil intensity (0 to 1). |
| Lateral Damping | Lateral Damping | `ff_lin_x_damp` |  | ratio |  | Damping proportional to movement speed (0 to 1). |
| Lateral Resistance | Lateral Resistance | `ff_lin_x_res` |  | ratio |  | Force opposing movement (0 none, 1 maximum). |
| Longitudinal Damping | Longitudinal Damping | `ff_lin_y_damp` |  | ratio |  | Damping proportional to movement speed (0 to 1). |
| Longitudinal Resistance | Longitudinal Resistance | `ff_lin_y_res` |  | ratio |  | Force opposing movement (0 none, 1 maximum). |
| Pitch Damping | Pitch Damping | `ff_ang_x_damp` |  | ratio |  | Damping proportional to movement speed (0 to 1). |
| Pitch Resistance | Pitch Resistance | `ff_ang_x_res` |  | ratio |  | Force opposing movement (0 none, 1 maximum). |
| Roll Damping | Roll Damping | `ff_ang_y_damp` |  | ratio |  | Damping proportional to movement speed (0 to 1). |
| Roll Resistance | Roll Resistance | `ff_ang_y_res` |  | ratio |  | Force opposing movement (0 none, 1 maximum). |
| Stick Shaker | Stick Shaker | `ff_stick_shaker` |  | ratio |  | Warning vibration (near stall or dangerous flight, 0 to 1). |
| Vertical Damping | Vertical Damping | `ff_lin_z_damp` |  | ratio |  | Damping proportional to movement speed (0 to 1). |
| Vertical Resistance | Vertical Resistance | `ff_lin_z_res` |  | ratio |  | Force opposing movement (0 none, 1 maximum). |
| Yaw Damping | Yaw Damping | `ff_ang_z_damp` |  | ratio |  | Damping proportional to movement speed (0 to 1). |
| Yaw Resistance | Yaw Resistance | `ff_ang_z_res` |  | ratio |  | Force opposing movement (0 none, 1 maximum). |

### Performance and network

| Name | English name | Identifier | Unit | Type | Linked action | Description |
| --- | --- | --- | --- | --- | --- | --- |
| Frame Rate | Frame Rate | `fps` | fps | number |  | Frames per second, from the average frame time. |
| Frame Time | Frame Time | `frame_ms` | ms | number |  | Average real frame time. |
| Game video memory (% of budget) |  | `sd.vram_percent` | % | number |  | The same in % of the budget (alerts at 85 and 95%). |
| Game video memory (GB) |  | `sd.vram` | Go | gauge |  | Video memory of the game alone, in GB, out of the driver's budget. |
| GPU Frame Time | GPU Frame Time | `gpu_ms` | ms | number |  | GPU frame time; absent when the renderer gives none. |
| Main Thread Time | Main Thread Time | `main_ms` | ms | number |  | Main thread time, without waiting for the GPU. |
| Packet Loss | Packet Loss | `packet_loss` | % | number |  | Sent packets lost recently. |
| Ping | Ping | `ping` | ms | number |  | Round trip of the last ping. |
| Render Thread Time | Render Thread Time | `render_ms` | ms | number |  | Render thread time. |
| Server Frame Rate | Server Frame Rate | `server_fps` | fps | number |  | Mean server frames per second. |
| Video Memory Used | Video Memory Used | `vram` | MB | whole number |  | Dedicated video memory in use, including memory moved to system memory, in MiB. |

### Session and time

| Name | English name | Identifier | Unit | Type | Linked action | Description |
| --- | --- | --- | --- | --- | --- | --- |
| PC time |  | `sd.local_time` |  | text |  | PC time, computed by the browser. |
| Session time |  | `sd.play_session` |  | text |  | Time in game of this launch of the game. |
| Shard |  | `sd.shard` |  | text |  | Shard name (or identifier), with "Game Telemetry Debug Info". |
| Total time |  | `sd.play_total` |  | text |  | Hours played before plus the time measured. |
| Universe time (UTC) |  | `sd.universe_time` |  | text |  | Universe time (UTC), with "Game Telemetry Debug Info". |

## Actions

The **actions** are game commands a button sends, one per click of the player. This document covers the actions tied to a data item of the catalog and those of the default screens. **The real list depends on the running game**: the game gives its actions when it connects, it may offer others (grouped under "Other game actions" in the editor) or not offer some of these. An action the game accepts acts only when the situation allows it.

### Flight

| Name | Identifier | Linked data | Note |
| --- | --- | --- | --- |
| Deploy or retract the landing gear | `v_toggle_landing_system` | Landing Gear (`gear`) |  |
| Deploy the transformation | `v_transform_deploy` | Transformation (`transformation`) |  |
| Retract the transformation | `v_transform_retract` | Transformation (`transformation`) |  |
| Toggle VTOL thrusters | `v_vtol_toggle` | VTOL Thrusters (`vtol`) |  |

### Flight assists (IFCS)

| Name | Identifier | Linked data | Note |
| --- | --- | --- | --- |
| Toggle command behaviour | `v_ifcs_command_toggle` | Command Behaviour (`ifcs_command_behaviour`) |  |
| Toggle cruise control | `v_ifcs_throttle_swap_mode` | Cruise Control (`ifcs_cruise`) |  |
| Toggle decoupled flight | `v_ifcs_vector_decoupling_toggle` | Decoupled Flight Mode (`ifcs_coupled`) |  |
| Toggle enhanced stick precision (ESP) | `v_ifcs_toggle_esp` | Enhanced Stick Precision (`ifcs_esp`) |  |
| Toggle G-Safe | `v_ifcs_toggle_gforce_safety` | G-Safe (`ifcs_g_safe`) |  |
| Toggle gravity compensation | `v_ifcs_gravity_compensation_toggle` | Gravity Compensation (`ifcs_gravity_comp`) |  |
| Toggle IFCS core | `v_ifcs_core_toggle` | IFCS Core (`ifcs_core`) |  |
| Toggle proximity assist | `v_ifcs_proximity_assist_toggle` | Proximity Assist (`ifcs_prox_assist`) |  |
| Toggle speed limiter | `v_ifcs_speed_limiter_toggle` | Speed Limiter (`ifcs_speed_limiter`) |  |
| Toggle stability assist | `v_ifcs_stability_toggle` | Stability Assist (`ifcs_stability`) |  |
| Toggle wind compensation | `v_ifcs_wind_compensation_toggle` | Wind Compensation (`ifcs_wind_comp`) |  |

### Quantum travel

| Name | Identifier | Linked data | Note |
| --- | --- | --- | --- |
| Switch to quantum mode | `v_set_quantum_mode` |  | Switches to quantum flight mode, for quantum travel: no shields nor weapons, much higher speed. The other mode is SCM (normal flight: shields, weapons, limited speed). — used by the default screens |

### Ship

| Name | Identifier | Linked data | Note |
| --- | --- | --- | --- |
| Close all doors | `v_close_all_doors` |  | used by the default screens |
| Lock all doors | `v_lock_all_doors` |  | used by the default screens |
| Lock or unlock the doors | `v_toggle_all_doorlocks` | Door Locks (`doors_lock`) |  |
| Open all doors | `v_open_all_doors` |  | used by the default screens |
| Open or close the doors | `v_toggle_all_doors` | Doors (`doors_open`) |  |
| Request a loading area | `v_atc_loading_area_request` |  | Asks ATC for a loading area: a spot where the ship can be loaded and unloaded. — used by the default screens |
| Request landing or takeoff clearance | `v_atc_request` |  | The game accepts the request but acts only near a controlled landing zone. — used by the default screens |
| Switch to NAV mode | `v_master_mode_set_nav` |  | used by the default screens |
| Switch to SCM mode | `v_master_mode_set_scm` |  | used by the default screens |
| Turn the lights on or off | `v_lights` | Exterior Lights (`lights`) |  |
| Unlock all doors | `v_unlock_all_doors` |  | used by the default screens |

### Power

| Name | Identifier | Linked data | Note |
| --- | --- | --- | --- |
| Toggle engine power | `v_power_toggle_thrusters` | Engines (`pwr_engines`) |  |
| Toggle power to all systems | `v_power_toggle` | All Power Systems (`pwr_all`) |  |
| Toggle shield power | `v_power_toggle_shields` | Shield Generators (`pwr_shields`) |  |
| Toggle weapon power | `v_power_toggle_weapons` | Weapons Power (`pwr_weapons`) |  |

### Weapons

| Name | Identifier | Linked data | Note |
| --- | --- | --- | --- |
| Lock or free the gimbals | `v_weapon_gimbals_state_toggle` | Weapon Gimbals (`wpn_gimbal`) |  |
| Toggle fading pips | `v_weapon_pip_fade_toggle` | Fading Pips (`wpn_pip_fade`) |  |
| Toggle lead or lag pips | `v_weapon_pip_toggle_lead_lag` | Lag Pips (`wpn_lag_pip`) |  |
| Toggle precision aiming lines | `v_weapon_pip_prec_line_toggle` | Precision Aiming Lines (`wpn_prec_lines`) |  |
| Toggle staggered fire | `v_weapon_staggered_fire_toggle` | Staggered Fire (`wpn_stagger`) |  |
| Toggle the magnified weapon UI | `v_weapon_ui_scale_toggle` | Magnified Weapon UI (`wpn_magnified`) |  |
| Toggle the single pip | `v_weapon_pip_combination_type_toggle` | Single Pip Mode (`wpn_single_pip`) |  |

### Display and vision

| Name | Identifier | Linked data | Note |
| --- | --- | --- | --- |
| Toggle light amplification | `v_light_amplification_toggle` | Light Amplification (`light_amp`) |  |

### Player and seat

| Name | Identifier | Linked data | Note |
| --- | --- | --- | --- |
| Put on or take off the helmet | `toggleEquipHelmet` |  | Puts on or takes off the character's helmet. — used by the default screens |

## To be confirmed

Items whose meaning or unit are still to be checked in game:

- Ambient Radiation (`ambient_radiation`): Radiation exposure at the player's position; unit given neither by the schema nor by the game (0 outside irradiated areas).
- All Power Systems (`pwr_all`): Computed by the SDK: on only when all 9 power groups are. A single group off, the gravity generator for instance, keeps it off, even on a running ship. The « Énergie » switch therefore shows a derived state: on as soon as one group is powered, like the Power widget.
