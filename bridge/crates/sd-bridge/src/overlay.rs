//! The in-game overlay (lot 9).
//!
//! A separate window, never anything inside the game's process (Easy Anti-Cheat): transparent,
//! borderless, always on top, click-through (`WS_EX_LAYERED | WS_EX_TRANSPARENT`), never focused
//! (`WS_EX_NOACTIVATE`), out of the taskbar and Alt-Tab (`WS_EX_TOOLWINDOW`). It covers the screen
//! of the Star Citizen window and shows the page `#/overlay` of the local bridge in WebView2 (wry on
//! a tao window), read only. Star Citizen must run in borderless windowed mode: no external window
//! shows over a game in exclusive full screen.
//!
//! [`measure`] (a button of the overlay editor) compares the game's frame rate (`game.debug.fps`)
//! with and without the overlay, in alternate phases.

#![cfg_attr(not(windows), allow(dead_code))]

use std::time::Duration;

use tokio::sync::watch;
use tracing::{info, warn};

use crate::hub::Snapshot;

/// What the overlay's window is told.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Command {
    Show,
    Hide,
    /// Enters (`true`) or leaves the edit mode: the overlay takes the mouse, to move its widgets.
    Edit(bool),
}

/// The running overlay.
pub struct Overlay {
    #[cfg(windows)]
    proxy: tao::event_loop::EventLoopProxy<Command>,
}

impl Overlay {
    /// Shows or hides the overlay; `false` when its window is gone.
    pub fn set(&self, command: Command) -> bool {
        #[cfg(windows)]
        {
            self.proxy.send_event(command).is_ok()
        }
        #[cfg(not(windows))]
        {
            let _ = command;
            false
        }
    }
}

/// Opens the overlay on its own thread, showing `url`, shown at once or hidden.
///
/// # Errors
/// Why it could not open (no WebView2 Runtime, not on Windows…).
pub fn start(url: String, visible: bool) -> Result<Overlay, String> {
    #[cfg(windows)]
    {
        windows::start(url, visible)
    }
    #[cfg(not(windows))]
    {
        let _ = (url, visible);
        Err("l'overlay n'existe que sous Windows".to_owned())
    }
}

/// The overlay as the settings and the icon's menu see it: shown or hidden, opened on first use
/// and opened again if its window is gone.
pub struct Host {
    url: String,
    state: std::sync::Mutex<HostState>,
}

#[derive(Default)]
struct HostState {
    overlay: Option<Overlay>,
    shown: bool,
    editing: bool,
    error: Option<String>,
}

impl Host {
    #[must_use]
    pub fn new(url: String) -> Self {
        Self {
            url,
            state: std::sync::Mutex::default(),
        }
    }

    fn state(&self) -> std::sync::MutexGuard<'_, HostState> {
        self.state
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner)
    }

    /// Shows or hides the overlay; `false` when it could not open (see [`Host::error`]). Opening
    /// it waits for WebView2: call it off the async threads.
    pub fn set_shown(&self, shown: bool) -> bool {
        let mut state = self.state();
        let command = if shown { Command::Show } else { Command::Hide };
        if state.overlay.as_ref().is_some_and(|o| o.set(command)) {
            state.shown = shown;
            state.editing &= shown;
            state.error = None;
            return true;
        }
        state.overlay = None;
        state.editing = false;
        if !shown {
            state.shown = false;
            return true;
        }
        match start(self.url.clone(), true) {
            Ok(overlay) => {
                state.overlay = Some(overlay);
                state.shown = true;
                state.error = None;
                true
            }
            Err(err) => {
                warn!("no overlay: {err}");
                state.shown = false;
                state.error = Some(err);
                false
            }
        }
    }

    /// Enters or leaves the edit mode, showing the overlay first; `false` when it could not open.
    pub fn set_editing(&self, editing: bool) -> bool {
        if editing && !self.shown() && !self.set_shown(true) {
            return false;
        }
        let mut state = self.state();
        if state
            .overlay
            .as_ref()
            .is_some_and(|o| o.set(Command::Edit(editing)))
        {
            state.editing = editing;
            return true;
        }
        state.editing = false;
        !editing
    }

    /// The overlay is in edit mode.
    #[must_use]
    pub fn editing(&self) -> bool {
        self.state().editing
    }

    /// The overlay is shown.
    #[must_use]
    pub fn shown(&self) -> bool {
        self.state().shown
    }

    /// Why the overlay could not open, the last time it was asked to.
    #[must_use]
    pub fn error(&self) -> Option<String> {
        self.state().error.clone()
    }
}

/// The game's window as the overlay sees it.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct GameWindow {
    /// The game is open.
    pub found: bool,
    /// The game has the keyboard (or the overlay itself has it).
    pub front: bool,
    /// The game is minimised.
    pub minimized: bool,
}

/// Whether the overlay's window is on the screen: the player wants it, and the game is open, in
/// front and not minimised. In edit mode it stays, to finish moving the widgets.
#[must_use]
pub fn on_screen(shown: bool, editing: bool, game: GameWindow) -> bool {
    shown && (editing || (game.found && game.front && !game.minimized))
}

/// Whether a window title is the game's: Star Citizen titles its window "Star Citizen ", with a
/// trailing space.
#[must_use]
pub fn is_game_title(title: &str) -> bool {
    title.trim() == "Star Citizen"
}

/// The game's frame rate in these fields, when the game sends it.
#[must_use]
pub fn fps(snapshot: &Snapshot) -> Option<f64> {
    snapshot
        .fields
        .get("fps")
        .and_then(|field| field.value.as_f64())
        .filter(|fps| fps.is_finite() && *fps > 0.0)
}

/// The frame rates read during one phase of the measure.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct Phase {
    pub shown: bool,
    pub samples: Vec<f64>,
}

impl Phase {
    /// Mean of the samples.
    #[must_use]
    pub fn mean(&self) -> Option<f64> {
        mean(&self.samples)
    }
}

fn mean(samples: &[f64]) -> Option<f64> {
    #[allow(clippy::cast_precision_loss)]
    (!samples.is_empty()).then(|| samples.iter().sum::<f64>() / samples.len() as f64)
}

fn samples(phases: &[Phase], shown: bool) -> Vec<f64> {
    phases
        .iter()
        .filter(|phase| phase.shown == shown)
        .flat_map(|phase| phase.samples.iter().copied())
        .collect()
}

/// Mean frame rate without and with the overlay, over all the phases.
#[must_use]
pub fn summary(phases: &[Phase]) -> (Option<f64>, Option<f64>) {
    (mean(&samples(phases, false)), mean(&samples(phases, true)))
}

/// The "1 % low" without and with the overlay: the frame rate that 99 % of the samples (one a
/// second) reach.
#[must_use]
pub fn lows(phases: &[Phase]) -> (Option<f64>, Option<f64>) {
    let low = |mut all: Vec<f64>| -> Option<f64> {
        all.sort_by(f64::total_cmp);
        let index = all.len() / 100;
        all.get(index).copied()
    };
    (low(samples(phases, false)), low(samples(phases, true)))
}

/// The first seconds of a phase, left out (the change settles).
const SETTLE: Duration = Duration::from_secs(5);
const CYCLES: usize = 3;

/// Where the frame rate measure is, as the dashboard shows it (`/api/overlay/bench`).
#[derive(Debug, Clone, Default, PartialEq, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BenchState {
    pub running: bool,
    /// The cycle under way (1 to `cycles`), and whether the overlay is shown in it.
    pub cycle: usize,
    pub cycles: usize,
    pub with_overlay: bool,
    pub phase_seconds: u64,
    /// The mean frame rates, without and with the overlay, once done.
    pub without: Option<f64>,
    pub with: Option<f64>,
    /// The "1 % low" frame rates, without and with the overlay.
    pub without_low: Option<f64>,
    pub with_low: Option<f64>,
    /// Why it stopped without a result.
    pub error: Option<String>,
}

/// The frame rate measure: one at a time.
#[derive(Default)]
pub struct Bench {
    state: std::sync::Mutex<BenchState>,
}

impl Bench {
    fn lock(&self) -> std::sync::MutexGuard<'_, BenchState> {
        self.state
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner)
    }

    #[must_use]
    pub fn state(&self) -> BenchState {
        self.lock().clone()
    }

    /// Marks a measure as started; `false` when one is already running.
    pub fn begin(&self, phase_seconds: u64) -> bool {
        let mut state = self.lock();
        if state.running {
            return false;
        }
        *state = BenchState {
            running: true,
            cycle: 1,
            cycles: CYCLES,
            phase_seconds,
            ..BenchState::default()
        };
        true
    }
}

/// Measures the game's frame rate with and without the overlay: `CYCLES` times, a phase hidden
/// then a phase shown, `phase_length` each. The overlay is shown or hidden as the player had it
/// afterwards. Started by a click in the editor (`Bench::begin` first); the result goes to the
/// dashboard and the logs.
pub async fn measure(
    host: std::sync::Arc<Host>,
    bench: std::sync::Arc<Bench>,
    snapshot: watch::Receiver<Snapshot>,
    phase_length: Duration,
) {
    info!(
        "overlay bench: {CYCLES} cycles of {} s without then {} s with the overlay",
        phase_length.as_secs(),
        phase_length.as_secs()
    );
    let was_shown = host.shown();
    let set = |shown: bool| {
        let host = host.clone();
        tokio::task::spawn_blocking(move || host.set_shown(shown))
    };
    let mut phases = Vec::new();
    let mut error = None;
    'cycles: for cycle in 1..=CYCLES {
        for shown in [false, true] {
            {
                let mut state = bench.lock();
                state.cycle = cycle;
                state.with_overlay = shown;
            }
            if !set(shown).await.unwrap_or(false) {
                error = Some(
                    host.error()
                        .unwrap_or_else(|| "l'overlay ne s'ouvre pas".to_owned()),
                );
                break 'cycles;
            }
            tokio::time::sleep(SETTLE).await;
            let mut phase = Phase {
                shown,
                samples: Vec::new(),
            };
            let mut tick = tokio::time::interval(Duration::from_secs(1));
            for _ in 0..phase_length.saturating_sub(SETTLE).as_secs() {
                tick.tick().await;
                if let Some(fps) = fps(&snapshot.borrow()) {
                    phase.samples.push(fps);
                }
            }
            info!(
                cycle,
                overlay = shown,
                samples = phase.samples.len(),
                mean = phase.mean().map(|m| format!("{m:.1}")),
                "overlay bench phase"
            );
            phases.push(phase);
        }
    }
    let _ = set(was_shown).await;
    let (without, with) = summary(&phases);
    if error.is_none() && (without.is_none() || with.is_none()) {
        error = Some(
            "aucune mesure de FPS du jeu : activez « Game Telemetry Debug Info » dans le jeu"
                .to_owned(),
        );
    }
    match (&error, without, with) {
        (None, Some(without), Some(with)) => info!(
            without = format!("{without:.1}"),
            with = format!("{with:.1}"),
            change = format!("{:+.1} %", (with - without) / without * 100.0),
            "overlay bench result (fps)"
        ),
        _ => warn!(error = error.as_deref(), "overlay bench: no result"),
    }
    let mut state = bench.lock();
    state.running = false;
    state.without = without;
    state.with = with;
    (state.without_low, state.with_low) = lows(&phases);
    state.error = error;
}

#[cfg(windows)]
mod windows {
    use std::time::{Duration, Instant};

    use tao::dpi::{PhysicalPosition, PhysicalSize};
    use tao::event::{Event, StartCause};
    use tao::event_loop::{ControlFlow, EventLoopBuilder};
    use tao::platform::windows::{
        EventLoopBuilderExtWindows, WindowBuilderExtWindows, WindowExtWindows,
    };
    use tao::window::WindowBuilder;
    use tracing::info;
    use windows_sys::Win32::Foundation::{HWND, LPARAM};
    use windows_sys::Win32::Graphics::Gdi::{
        GetMonitorInfoW, MONITOR_DEFAULTTOPRIMARY, MONITORINFO, MonitorFromWindow,
    };
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        EnumWindows, GWL_EXSTYLE, GetForegroundWindow, GetWindowLongPtrW, GetWindowTextW,
        HWND_TOPMOST, IsIconic, IsWindow, IsWindowVisible, SW_HIDE, SW_SHOWNOACTIVATE,
        SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SetWindowLongPtrW, SetWindowPos, ShowWindow,
        WS_EX_APPWINDOW, WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW,
    };
    use windows_sys::core::BOOL;
    use wry::{WebContext, WebViewBuilder};

    use super::{Command, GameWindow, Overlay};

    /// How often the overlay checks the game's window: in front, on which screen.
    const FOLLOW: Duration = Duration::from_millis(500);
    /// How often the game's window is looked for while it is not open.
    const LOOK_FOR_GAME: Duration = Duration::from_secs(2);

    /// Keeps the first visible window titled as the game's (`lparam`: where to write it).
    #[allow(unsafe_code)]
    unsafe extern "system" fn look(hwnd: HWND, lparam: LPARAM) -> BOOL {
        let mut text = [0u16; 64];
        // SAFETY: a window handle given by EnumWindows and a buffer of the length passed.
        let len = unsafe { GetWindowTextW(hwnd, text.as_mut_ptr(), 64) };
        let title = String::from_utf16_lossy(&text[..usize::try_from(len).unwrap_or(0)]);
        // SAFETY: as above.
        if super::is_game_title(&title) && unsafe { IsWindowVisible(hwnd) } != 0 {
            // SAFETY: `lparam` is the address of the HWND that `game_window` passed.
            unsafe { *(lparam as *mut HWND) = hwnd };
            return 0;
        }
        1
    }

    /// The game's window, if it is open.
    #[allow(unsafe_code)]
    fn game_window() -> HWND {
        let mut found: HWND = std::ptr::null_mut();
        // SAFETY: `look` only writes a HWND to the address given, which lives through the call.
        unsafe { EnumWindows(Some(look), &raw mut found as LPARAM) };
        found
    }

    /// The screen of `game` (the main screen without it): left, top, width, height in physical
    /// pixels (the process is Per-Monitor DPI aware v2, set by tao).
    #[allow(unsafe_code)]
    fn game_screen(game: HWND) -> (i32, i32, u32, u32) {
        // SAFETY: plain Win32 calls with an initialised struct;
        // nothing is read from or written to the game's process.
        unsafe {
            let monitor = MonitorFromWindow(game, MONITOR_DEFAULTTOPRIMARY);
            let mut info: MONITORINFO = std::mem::zeroed();
            info.cbSize = u32::try_from(std::mem::size_of::<MONITORINFO>()).unwrap_or(0);
            GetMonitorInfoW(monitor, &raw mut info);
            let r = info.rcMonitor;
            let size = |a: i32, b: i32| u32::try_from(b - a).unwrap_or(0);
            (r.left, r.top, size(r.left, r.right), size(r.top, r.bottom))
        }
    }

    /// The game's window now: open, in front, minimised. `overlay`: the overlay's own window.
    #[allow(unsafe_code)]
    fn game_state(game: HWND, overlay: HWND) -> GameWindow {
        if game.is_null() {
            return GameWindow::default();
        }
        // SAFETY: plain Win32 queries on window handles; nothing is sent to the game's window.
        unsafe {
            let front = GetForegroundWindow();
            GameWindow {
                found: IsWindow(game) != 0,
                front: front == game || front == overlay,
                minimized: IsIconic(game) != 0,
            }
        }
    }

    pub fn start(url: String, visible: bool) -> Result<Overlay, String> {
        let (tx, rx) = std::sync::mpsc::channel();
        let spawned = std::thread::Builder::new()
            .name("overlay".into())
            .spawn(move || run(&url, visible, &tx));
        if let Err(err) = spawned {
            return Err(err.to_string());
        }
        match rx.recv_timeout(Duration::from_secs(20)) {
            Ok(Ok(proxy)) => Ok(Overlay { proxy }),
            Ok(Err(err)) => Err(err),
            Err(_) => Err("la fenêtre de l'overlay ne s'est pas ouverte".to_owned()),
        }
    }

    type Ready = std::sync::mpsc::Sender<Result<tao::event_loop::EventLoopProxy<Command>, String>>;

    #[allow(unsafe_code, clippy::too_many_lines)]
    fn run(url: &str, visible: bool, ready: &Ready) {
        let mut builder = EventLoopBuilder::<Command>::with_user_event();
        builder.with_any_thread(true);
        let event_loop = builder.build();
        let mut game = game_window();
        let (x, y, w, h) = game_screen(game);
        let found = !game.is_null();
        let window = match WindowBuilder::new()
            .with_title("StarDashboard overlay")
            .with_decorations(false)
            .with_transparent(true)
            .with_always_on_top(true)
            .with_skip_taskbar(true)
            .with_focused(false)
            .with_resizable(false)
            .with_undecorated_shadow(false)
            .with_visible(false)
            .with_position(PhysicalPosition::new(x, y))
            .with_inner_size(PhysicalSize::new(w, h))
            .build(&event_loop)
        {
            Ok(window) => window,
            Err(err) => {
                let _ = ready.send(Err(err.to_string()));
                return;
            }
        };
        // Click-through: every click goes to the game under the overlay.
        if let Err(err) = window.set_ignore_cursor_events(true) {
            let _ = ready.send(Err(err.to_string()));
            return;
        }
        let hwnd = window.hwnd() as HWND;
        // SAFETY: the overlay's own window, made above on this thread.
        unsafe {
            let style = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
            SetWindowLongPtrW(
                hwnd,
                GWL_EXSTYLE,
                (style & !(WS_EX_APPWINDOW as isize))
                    | (WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW) as isize,
            );
        }
        let data = std::env::var_os("LOCALAPPDATA").map(|dir| {
            std::path::PathBuf::from(dir)
                .join("StarDashboard")
                .join("WebView2")
        });
        let mut context = WebContext::new(data);
        let webview = match WebViewBuilder::new_with_web_context(&mut context)
            .with_url(url)
            .with_transparent(true)
            .with_devtools(false)
            .with_hotkeys_zoom(false)
            .with_visible(visible)
            .build(&window)
        {
            Ok(webview) => webview,
            Err(err) => {
                let _ = ready.send(Err(format!(
                    "WebView2 ne démarre pas ({err}). Le runtime WebView2 de Microsoft est-il installé ?"
                )));
                return;
            }
        };
        info!(
            left = x,
            top = y,
            width = w,
            height = h,
            game_found = found,
            "overlay window on the game's screen"
        );
        let mut shown = visible;
        let mut editing = false;
        let mut present = false;
        let mut looked = Instant::now();
        let mut screen = (x, y, w, h);
        let place = move |webview: &wry::WebView,
                          present: &mut bool,
                          shown: bool,
                          editing: bool,
                          game: GameWindow| {
            let now = super::on_screen(shown, editing, game);
            if now != *present {
                *present = now;
                // Hidden, the page stops drawing: nothing is spent while the game is away.
                let _ = webview.set_visible(now);
                // SAFETY: the overlay's own window; SW_SHOWNOACTIVATE never takes the focus from the game.
                unsafe { ShowWindow(hwnd, if now { SW_SHOWNOACTIVATE } else { SW_HIDE }) };
                info!(
                    on_screen = now,
                    game_found = game.found,
                    game_in_front = game.front,
                    "overlay"
                );
            }
            if now {
                // SAFETY: the overlay's own window; no move, no size, no focus.
                unsafe {
                    SetWindowPos(
                        hwnd,
                        HWND_TOPMOST,
                        0,
                        0,
                        0,
                        0,
                        SWP_NOACTIVATE | SWP_NOMOVE | SWP_NOSIZE,
                    );
                }
            }
        };
        let edit_event = |on: bool| {
            format!("window.dispatchEvent(new CustomEvent('sd-overlay-edit', {{ detail: {on} }}))")
        };
        let _ = ready.send(Ok(event_loop.create_proxy()));
        event_loop.run(move |event, _, control_flow| {
            let _ = &context;
            match event {
                Event::UserEvent(command) => {
                    match command {
                        Command::Edit(on) => {
                            editing = on && shown;
                            info!(editing, "overlay");
                        }
                        Command::Show | Command::Hide => {
                            shown = command == Command::Show;
                            editing &= shown;
                            info!(shown, "overlay");
                        }
                    }
                    // Takes the mouse to move the widgets, or gives it back to the game.
                    let _ = window.set_ignore_cursor_events(!editing);
                    let _ = webview.evaluate_script(&edit_event(editing));
                    place(
                        &webview,
                        &mut present,
                        shown,
                        editing,
                        game_state(game, hwnd),
                    );
                }
                Event::NewEvents(StartCause::ResumeTimeReached { .. } | StartCause::Init) => {
                    let mut state = game_state(game, hwnd);
                    if !state.found && looked.elapsed() >= LOOK_FOR_GAME {
                        looked = Instant::now();
                        game = game_window();
                        state = game_state(game, hwnd);
                    }
                    // Follows the game to its screen.
                    if state.found {
                        let now = game_screen(game);
                        if now != screen {
                            screen = now;
                            window.set_outer_position(PhysicalPosition::new(now.0, now.1));
                            window.set_inner_size(PhysicalSize::new(now.2, now.3));
                            info!(
                                left = now.0,
                                top = now.1,
                                width = now.2,
                                height = now.3,
                                "overlay moved to the game's screen"
                            );
                        }
                    }
                    place(&webview, &mut present, shown, editing, state);
                    *control_flow = ControlFlow::WaitUntil(Instant::now() + FOLLOW);
                }
                _ => {}
            }
        });
    }
}

#[cfg(test)]
mod tests {
    use std::collections::BTreeMap;
    use std::sync::Arc;

    use sd_core::protocol::FieldValue;

    use super::*;

    fn snapshot(fps: serde_json::Value) -> Snapshot {
        let mut fields = BTreeMap::new();
        fields.insert(
            "fps".to_owned(),
            FieldValue {
                value: fps,
                text: String::new(),
            },
        );
        Snapshot {
            seq: 1,
            fields: Arc::new(fields),
        }
    }

    #[test]
    fn reads_the_game_frame_rate() {
        assert_eq!(fps(&snapshot(serde_json::json!(58.5))), Some(58.5));
        assert_eq!(fps(&snapshot(serde_json::json!(0))), None);
        assert_eq!(fps(&snapshot(serde_json::json!("x"))), None);
        assert_eq!(fps(&Snapshot::default()), None);
    }

    #[test]
    fn hides_an_overlay_never_opened() {
        let host = Host::new("http://127.0.0.1:2943/#/overlay".to_owned());
        assert!(host.set_shown(false));
        assert!(!host.shown());
        assert_eq!(host.error(), None);
    }

    #[test]
    fn knows_the_game_window() {
        assert!(is_game_title("Star Citizen "));
        assert!(is_game_title("Star Citizen"));
        assert!(!is_game_title("RSI Launcher"));
        assert!(!is_game_title("Star Citizen - Wiki"));
    }

    #[test]
    fn shows_only_over_the_game_in_front() {
        let playing = GameWindow {
            found: true,
            front: true,
            minimized: false,
        };
        assert!(on_screen(true, false, playing));
        assert!(!on_screen(false, false, playing), "hidden by the player");
        assert!(
            !on_screen(true, false, GameWindow::default()),
            "game closed"
        );
        let behind = GameWindow {
            front: false,
            ..playing
        };
        assert!(!on_screen(true, false, behind), "another window in front");
        let minimized = GameWindow {
            minimized: true,
            ..playing
        };
        assert!(!on_screen(true, false, minimized));
        assert!(on_screen(true, true, behind), "kept in edit mode");
        assert!(!on_screen(false, true, playing));
    }

    #[test]
    fn measures_one_at_a_time() {
        let bench = Bench::default();
        assert!(!bench.state().running);
        assert!(bench.begin(30));
        let state = bench.state();
        assert!(state.running);
        assert_eq!((state.cycle, state.cycles, state.phase_seconds), (1, 3, 30));
        assert!(!bench.begin(60), "already running");
    }

    #[test]
    fn sums_up_the_phases() {
        let phases = [
            Phase {
                shown: false,
                samples: vec![60.0, 62.0],
            },
            Phase {
                shown: true,
                samples: vec![59.0, 61.0],
            },
            Phase {
                shown: false,
                samples: vec![64.0],
            },
            Phase {
                shown: true,
                samples: vec![],
            },
        ];
        assert_eq!(summary(&phases), (Some(62.0), Some(60.0)));
        assert_eq!(summary(&[]), (None, None));
        assert_eq!(lows(&phases), (Some(60.0), Some(59.0)));
        let many = [Phase {
            shown: true,
            samples: (0..200).map(f64::from).rev().collect(),
        }];
        assert_eq!(lows(&many), (None, Some(2.0)));
    }
}
