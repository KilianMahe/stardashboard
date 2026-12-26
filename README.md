# StarDashboard

**English** · [Français](README.fr.md)

MFD-style dashboard (multi-function displays) for **Star Citizen**, shown in a browser on a second
screen, a tablet or another PC. It reads the game's official telemetry, on your own computer, and
adapts what it shows to what you are doing.

> **Unofficial and independent.** StarDashboard is a free fan project. It is neither endorsed nor
> supported by Roberts Space Industries or Cloud Imperium Games.

![Pilot view](docs/captures/en/pilot-1920x1080.png)

## What StarDashboard does

- **Four views that switch by themselves** depending on what the player is doing, with a debounce
  so they do not flicker:
  - **On foot**: health, pulse, hunger, thirst, biometric silhouette, environment (oxygen,
    temperature, gravity), helmet, effects and conditions, location, tracked contract, balance.
  - **Pilot**: ship and master mode (NAV, SCM, quantum), speed, altitudes, vertical speed, heading
    and G-force, weapons and countermeasures, shields and hull, quantum jump, hydrogen and quantum
    fuel, boost, alarms, your vitals and your contract.
  - **Crew / turret** and **Operator / mining**: the data that matters at the seat you occupy.
- **Action buttons, one click = one action**: power (ship, engines, shields, weapons), flight mode
  and IFCS settings, landing gear, VTOL, lights, doors, ATC requests (hangar and cargo area),
  helmet. Nothing is ever triggered on its own: no macro, no automation.
- **Status bar**: shard (always shown in full), universe time, ping, client and server frame rates by
  default. With the pencil of the bar (mouse over it), of the Session panel or in the settings, you
  choose what the bar and the Session panel show, in your order, and which blocks of the panel to
  hide; the same on the PC and the tablet. Nothing is cut: when it does not all fit, the text gets
  smaller, then the last values give way to “+N”.
- **Six languages**: English, French, Spanish, Portuguese, German and Italian. The browser's language
  by default, or the one chosen in the settings; the tray icon menu and Windows notifications follow it.
- **On a tablet**: the dashboard fits the window without scrolling, the PC's address is shown with a
  QR code, and in full screen the tablet does not go to sleep.
- **Shortcuts**: `1` to `4` pick a view, `A` or `0` goes back to automatic, `F` toggles full screen,
  `S` opens the Session panel. The ☰ menu (top right) opens the other pages; the ⚙ menu holds the
  quick settings (local network, language, links to web sites opened in a new tab).
- **Screen editor** (☰ menu, "Editor"): add, move and set up widgets, customise a copy of the default
  screens. Your screens are saved in `%APPDATA%\StarDashboard\screens` and are never overwritten by
  an update.
- **Widgets to your taste**, on the screens and in the overlay: a **Session** line (shard, ping,
  client and server frame rates, the game's video memory, universe and PC time, each one optional
  and in the order you like); several data in one widget (values, gauges, curves), side by side or
  stacked; a header you can hide; and widgets shown only during a quantum jump or in some contexts.
- **Easy widget settings**: select a widget and click its pencil. One window holds all its settings
  (data, appearance, conditions) with a true-to-size preview that follows every change, example
  values to see thresholds and colours even without the game, and the **Duplicate** and **Delete**
  buttons (with **Undo**).
- **Labels and display formats**: every data item of a widget can have its own label. The quantum
  distance switches by itself between m, km, Mm and Gm, and the arrival time between seconds,
  “2 min 05” and “1 h 12”; you may also pick a fixed unit and its decimals (altitude, speed and
  vertical speed too). Only the text changes: thresholds and conditions keep the data's unit.
- **Quantum jump gauges** that go from full to empty during a jump (distance left and arrival
  time), the bridge keeping the start value of each jump. Checked on a simulated jump only, not yet
  in game.
- **Display conditions** on the game's data: show a widget only when shields are under 30 %, while
  the landing gear is down… One or several conditions, all or at least one. A condition only shows
  or hides a widget: it never triggers a game action. **In atmosphere** shows a widget only in a ship
  inside an atmosphere, from the air density at the ship, with a 3 s delay at its edge so that it
  does not flicker.
- **Styles**: **Classic** (the original look, by default), **Ice** (blue-grey glass, cyan lines, cut
  corners, gauges in blocks) and **Amber** (amber terminal, double square frames, reversed title
  bands, graduated gauges). Every widget, button, light, tab and page is redrawn in the style, not
  only recoloured; the layout of the screens does not change. One style for the whole app in the
  settings, one per screen in the editor, one for the overlay, and optionally one per ship
  manufacturer, from a list of your own. The styles are original designs drawn by the project, with
  open fonts (SIL OFL).
- **Ready-made widgets**: 25 models in the screen and overlay editors, by theme and with a search:
  alerts shown only when needed (shields, hull, fuels, hunger, thirst, oxygen, health, overheating,
  incoming missile, boost) and common readings (speed and altitude, altitude in atmosphere, quantum travel, vitals,
  environment, play time, network, frame rate…).
- **Play time and statistics**: StarDashboard counts the time spent in the game (pause menu
  included, not the main menu nor loading screens), per session, and at each start adds the games
  played without it, read from the game's logs on your PC (an estimate). A **Statistics** page shows
  the key figures, a calendar heatmap of the days played, time by weekday and hour, and by month.
  You can type the hours you had already played.
- **Export and import of your data**: one file with your screens, the overlay, your settings and
  your play time, to keep or to move to another PC. The import shows what will change first, saves
  the current state and can be undone.
- **Configuration assistant (MCP)**, off by default: an AI assistant of your choice, installed on
  your PC, can set up your screens and the overlay when you ask it to. It never sees a game value
  and can never trigger a game action. What it reads (your layouts and the names of the data) goes
  to the provider of the AI you use. See [Configuration assistant](docs/assistant-mcp-en.md).
- **Incoming missile widget**: shown only while the game's incoming missile warning is on. Not yet
  checked in game.
- **In-game overlay** (Windows, the game in **borderless windowed** mode): widgets of your choice
  over the game, each shown on foot, while piloting, at a turret or mining, as you decide. Read only,
  click-through: it is a separate transparent window, nothing is injected into the game. It hides
  itself at the game's main menu (checked in game), and also during loading screens, going by the
  telemetry's session state. Everything is set up in the dashboard (☰ menu,
  "Editor", "In-game overlay" tab): widgets, places and sizes with the mouse, opacity, scale,
  contexts, widgets with or without their background, shortcuts (`Ctrl+Shift+F10` shows or hides it,
  `Ctrl+Shift+F11` moves the widgets over the game), import and export, and a tool to measure its
  effect on the game's FPS on your PC (that effect has not been measured by the project yet). The
  tray icon menu shows or hides it. It is off until you turn it on; a ready-made layout is provided
  (balance, shields and hull, fuels, Session line with the play times, incoming missile alert,
  quantum jump gauges, boost reserve while boosting, outside temperature and gravity). A layout you
  saved is never replaced.
- **Your data stays with you**: the bridge only listens on `127.0.0.1` and sends nothing to any
  server ([privacy](docs/privacy.md)).
- **Every data item and action documented**, by theme, with a search wherever you choose them in
  the editors: [data and actions](docs/data-and-actions.md) ([français](docs/donnees-et-actions.md)).
  Percentages (fuels, hull, shields, boost) are shown from 0 to 100 %, pressure in hPa.

## Screenshots

Taken in demo mode (simulated data).

| On foot                                                   | Crew / turret                                          |
| --------------------------------------------------------- | ------------------------------------------------------ |
| ![On foot view](docs/captures/en/on-foot-1920x1080.png)   | ![Crew view](docs/captures/en/crew-1920x1080.png)      |
| **Operator / mining**                                     | **Pilot**                                              |
| ![Operator view](docs/captures/en/operator-1920x1080.png) | ![Pilot view](docs/captures/en/pilot-1920x1080.png)    |

Screen editor: screens and widget palette on the left, grid in the middle; the pencil of a widget
opens its settings window with a preview.

![Screen editor with a widget's settings window](docs/captures/en/editor-widget-1920x1080.png)

Ready-made widgets, and the play time statistics (simulated history of the demo).

![Ready-made widgets](docs/captures/en/gallery-1920x1080.png)

![Play time statistics](docs/captures/en/statistics-1920x1080.png)

The pilot view in the Ice and Amber styles.

![Pilot view, Ice style](docs/captures/en/pilot-ice-1920x1080.png)

![Pilot view, Amber style](docs/captures/en/pilot-amber-1920x1080.png)

## Installation

The [user guide](docs/guide-utilisateur.md) (in French) covers installation, the tray icon, the
settings and common problems. The screen format is described in
[docs/format-ecran.md](docs/format-ecran.md) (in French).

1. Download `stardashboard-<version>-windows-x64.zip` from the [Releases](../../releases) page and,
   if you wish, check it against `SHA256SUMS`.
2. Unzip it wherever you like: `sd-bridge.exe` needs no installation.
3. Enable telemetry in Star Citizen (see below).
4. Start `sd-bridge.exe`, then open <http://127.0.0.1:2943> in a browser. The application has no
   console window: it lives in the notification area, next to the clock.

The bridge reads the telemetry passphrase from your game profile by itself; there is nothing to
copy. It reconnects on its own when the game restarts. If it cannot find the passphrase, or if the
game refuses it, the dashboard asks you for it (and a Windows notification tells you about a
refusal): it is only sent to the local bridge, and never written to the logs.

### Enable telemetry in the game

The telemetry service is off by default. In the game, open **Options > Comms, FOIP, VR & Head
Tracking**, at the very bottom of the list:

- **Game Telemetry**: **Yes**;
- **Game Telemetry Actions**: **Yes**, for the action buttons to work (optional);
- **Game Telemetry Debug Info**: **Yes**, to show ping and frame rates (optional).

Or add these lines to the `user.cfg` file of the game folder (for example `LIVE\user.cfg`):

```
server.game.telemetry.enabled = 1
server.game.telemetry.trigger.actions.enabled = 1
server.game.telemetry.debug.displayinfo = 1
```

Leave **Local Services Access** on **Local Only**: the bridge runs on the same PC as the game.

### On a tablet or another PC

Turn on **Local network** (⚙ menu of the dashboard, tray icon menu or Settings page), accept the
warning and allow `sd-bridge.exe` in the Windows firewall. The dashboard's address on your network
is then shown with a QR code: scan it with the tablet. Settings can only be changed from the PC
running StarDashboard, except the language.

## Bridge options

```
sd-bridge.exe [options]
```

The dashboard's **Settings** page (☰ menu, or `#/settings`) changes the port, the local network
option, the screen of each view, the language and the links, and can keep a passphrase typed by
hand (encrypted for your Windows account). The port and the local network option apply when the
bridge restarts from that page. At start, `--port` and `--lan` win over the settings.

| Option                    | Effect                                                                                     |
| ------------------------- | ------------------------------------------------------------------------------------------ |
| `--demo`                  | Plays a simulated session (on foot, flight, quantum jump, mining, turret) without the game. |
| `--port <port>`           | Port of the dashboard (2943 by default).                                                   |
| `--lan`                   | Opens the dashboard to the local network (tablet, other PC). Off by default.               |
| `--record <file>`         | Records the game's frames to a file, to replay them later.                                 |
| `--replay <file>`         | Replays a file recorded with `--record` in a loop, instead of the game.                    |
| `--game-addr <address>`   | Address of the game's telemetry service (`127.0.0.1:2942` by default).                      |
| `--screens-dir <folder>`  | Folder of your own screens (`%APPDATA%\StarDashboard\screens` by default).                 |
| `--settings <file>`       | Settings file (`%APPDATA%\StarDashboard\settings.json` by default).                        |
| `--overlay`               | Shows the in-game overlay at start (also a setting of the dashboard).                     |
| `--console`               | Shows the logs in a console. Without it there is no console; the logs are always written to `%LOCALAPPDATA%\StarDashboard\logs` (one file a day, 14 days kept). |
| `--game-dir <folder>`     | Star Citizen install folder, if it is not in the default place.                            |

`--lan` makes your data readable by any device on the network: only use it at home, on a trusted
network (see [docs/securite-reseau.md](docs/securite-reseau.md), in French). A `--record` file holds
what the game sends (player name, location, contract): do not share it without reading it first.

## Building from source

Requirements: Rust 1.93 (`rust-toolchain.toml`), Node.js 26 and pnpm, `protoc`.

```
cd web && pnpm install && pnpm build          # the interface, then embedded in the bridge
cd ../bridge && cargo build --release -p sd-bridge
cargo run -p sd-bridge -- --demo              # http://127.0.0.1:2943 with simulated data
```

Tests: `cargo test` in `bridge/`, `pnpm check && pnpm test` in `web/`, `pnpm e2e` for the Playwright
tests against the bridge in demo mode.

## Architecture

```
Star Citizen ── gRPC 127.0.0.1:2942 ──▶ Rust bridge (sd-bridge) ── WebSocket 127.0.0.1:2943 ──▶ browser
```

- **Local bridge in Rust** (tokio + axum): connects to the game's telemetry service, serves the
  embedded web interface and pushes the state to the browser over WebSocket (`snapshot`, then
  `delta` at 20 Hz at most). It reuses the `sc-telemetry-*` crates of the Star Citizen SDK.
- **Svelte 5 + TypeScript + Vite interface**: MFD-style SVG widgets, uPlot curves, themes in CSS
  variables, OFL-licensed fonts and Lucide icons, texts in `web/src/lib/i18n/<language>.json`.
- **Screens in versioned JSON** (`schemaVersion`, schema in `schemas/`), strictly validated.

| Folder     | Contents                                         |
| ---------- | ------------------------------------------------ |
| `bridge/`  | Local bridge in Rust (cargo workspace)           |
| `web/`     | Svelte 5 + TypeScript + Vite interface           |
| `schemas/` | JSON schemas of the screens and WebSocket messages |
| `screens/` | Default screens                                  |
| `tools/`   | Generation and packaging scripts                 |
| `docs/`    | Documentation (mostly in French) and screenshots |

## Rules followed

StarDashboard follows the Star Citizen third-party developer terms:

- **No CIG content** in the repository or the builds: no icon, no artwork, no font.
- **One click = one action**: a game action is only triggered by a click of the player, never by a
  macro or by a data update.
- **Data stays on the player's computer**: nothing is sent to any server, no external telemetry.
- **Free and unofficial.**

> **Unofficial and independent project.** Star Citizen®, Roberts Space Industries® and Cloud
> Imperium® are trademarks of Cloud Imperium Rights LLC and Cloud Imperium Rights Ltd.
> StarDashboard is free and is neither endorsed nor supported by Roberts Space Industries or Cloud
> Imperium Games.

## Development

Development happens on a private git repository. This GitHub repository receives the published code
and the [releases](../../releases).

## License

Licensed under either of:

- Apache License, Version 2.0 ([LICENSE-APACHE](LICENSE-APACHE))
- MIT license ([LICENSE-MIT](LICENSE-MIT))

at your option. Unless you explicitly state otherwise, any contribution submitted to this project
is dual licensed as above, without any additional terms or conditions.

The Star Citizen SDK crates in `bridge/vendor/starcitizen-sdk` are not under these licenses: they
remain under RSI's Star Citizen Developer Terms and Licence, with their `NOTICE` and the list of
changes. See [docs/licence-cig.md](docs/licence-cig.md) (in French).

## Support and security

- Questions, bugs, ideas: the *Issues* of this repository.
- Security flaw or privacy question: GitHub's private reporting, see [SECURITY.md](SECURITY.md).
