//! The bridge as a desktop application on Windows: an icon in the notification area, near the
//! clock, with its state and a menu; one instance at a time; start with Windows. Elsewhere
//! (development on Linux) none of this exists and the bridge runs as before.

// Elsewhere the menu, the icon and its helpers are only built for the tests.
#![cfg_attr(not(windows), allow(dead_code))]

use crate::i18n::{Lang, Text, t};
use std::sync::{Arc, Mutex};

use sd_core::protocol::{BridgeStatus, GameStatus};
use tokio::sync::Notify;

/// What the menu asked the bridge to do when it stops.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub enum Exit {
    /// Quit.
    #[default]
    Quit,
    /// Start again with these arguments (the local network option changed).
    Restart(Vec<String>),
}

/// Shared between the icon's thread and the bridge: the menu stops the bridge through it.
#[derive(Clone, Default)]
pub struct Control {
    pub stop: Arc<Notify>,
    pub exit: Arc<Mutex<Exit>>,
    /// A passphrase typed in the dashboard, for the restarted bridge. Never logged.
    pub passphrase: Arc<Mutex<Option<String>>>,
    /// The settings, saved by the menu (local network).
    pub settings: Option<Arc<crate::settings::SettingsStore>>,
    /// The in-game overlay, shown or hidden by the menu.
    pub overlay: Option<Arc<crate::overlay::Host>>,
}

impl Control {
    pub fn request(&self, exit: Exit) {
        *self
            .exit
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner) = exit;
        self.stop.notify_one();
    }

    /// Restarts the bridge with the same arguments to use this passphrase.
    pub fn restart_with_passphrase(&self, passphrase: String) {
        *self
            .passphrase
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner) = Some(passphrase);
        self.restart();
    }

    /// Restarts the bridge, to apply the settings.
    pub fn restart(&self) {
        let args: Vec<String> = std::env::args().skip(1).collect();
        self.request(Exit::Restart(restart_args(&args)));
    }

    /// The passphrase to give to the restarted bridge.
    #[must_use]
    pub fn take_passphrase(&self) -> Option<String> {
        self.passphrase
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner)
            .take()
    }

    #[must_use]
    pub fn exit(&self) -> Exit {
        self.exit
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner)
            .clone()
    }
}

/// The state the icon shows.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Tone {
    Ok,
    Waiting,
    Error,
}

/// The icon's colour and text for a status.
#[must_use]
pub fn describe(status: &BridgeStatus, lang: Lang) -> (Tone, String) {
    let (tone, text) = match status.game {
        GameStatus::Connected if status.stale => (Tone::Waiting, Text::ConnectedNoData),
        GameStatus::Connected => (Tone::Ok, Text::Connected),
        GameStatus::Connecting | GameStatus::Disconnected => (Tone::Waiting, Text::WaitingForGame),
        GameStatus::NoPassphrase => (Tone::Error, Text::NoPassphrase),
        GameStatus::Unauthenticated => (Tone::Error, Text::PassphraseRefused),
    };
    let mut text = t(lang, text).to_owned();
    if text.starts_with(char::is_uppercase) && lang != Lang::De {
        text = text.to_lowercase();
    }
    if status.demo {
        text = format!("{text} ({})", t(lang, Text::Demo));
    }
    (tone, text)
}

/// The arguments to start again with: those of this start, without the port and local network
/// options, which then come from the settings.
#[must_use]
pub fn restart_args(args: &[String]) -> Vec<String> {
    let mut kept = Vec::new();
    let mut skip = false;
    for arg in args {
        if std::mem::take(&mut skip) {
            continue;
        }
        match arg.as_str() {
            "--lan" | "--autostart" => {}
            "--port" => skip = true,
            _ if arg.starts_with("--port=") => {}
            _ => kept.push(arg.clone()),
        }
    }
    kept
}

/// Distance from (x, y) to the segment a-b.
fn segment(x: f32, y: f32, (ax, ay): (f32, f32), (bx, by): (f32, f32)) -> f32 {
    let (dx, dy) = (bx - ax, by - ay);
    let t = (((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)).clamp(0.0, 1.0);
    (x - ax - t * dx).hypot(y - ay - t * dy)
}

/// The application's logo (as in `assets/icon.ico`), on a 24-unit grid.
const OUTER: [(f32, f32); 6] = [
    (12.0, 2.0),
    (20.0, 7.0),
    (20.0, 17.0),
    (12.0, 22.0),
    (4.0, 17.0),
    (4.0, 7.0),
];
const INNER: [(f32, f32); 6] = [
    (12.0, 7.0),
    (16.0, 9.5),
    (16.0, 14.5),
    (12.0, 17.0),
    (8.0, 14.5),
    (8.0, 9.5),
];

/// A 32 × 32 RGBA picture of the icon: the logo's outer hexagon, and its inner one filled, in the
/// colour of the state. Drawn here: no image of the game.
#[must_use]
pub fn picture(tone: Tone) -> Vec<u8> {
    let (r, g, b) = match tone {
        Tone::Ok => (0x3d, 0xdc, 0x97),
        Tone::Waiting => (0xf5, 0xb0, 0x41),
        Tone::Error => (0xff, 0x5c, 0x5c),
    };
    let mut rgba = Vec::with_capacity(32 * 32 * 4);
    for py in 0..32_i16 {
        for px in 0..32_i16 {
            // 4 × 4 samples per pixel, on the 24-unit grid.
            let mut covered = 0_u16;
            for sy in 0..4_i16 {
                for sx in 0..4_i16 {
                    let x = (f32::from(px) + (f32::from(sx) + 0.5) / 4.0) * 0.75;
                    let y = (f32::from(py) + (f32::from(sy) + 0.5) / 4.0) * 0.75;
                    let edge = |points: &[(f32, f32); 6]| {
                        (0..6)
                            .map(|i| segment(x, y, points[i], points[(i + 1) % 6]))
                            .fold(f32::MAX, f32::min)
                    };
                    let inside_inner = (x - 12.0).abs() <= 4.0 && {
                        // Inside the inner hexagon: between its slanted edges.
                        let slope = (x - 12.0).abs() * 2.5 / 4.0;
                        y >= 7.0 + slope && y <= 17.0 - slope
                    };
                    if edge(&OUTER) <= 1.3 || inside_inner || edge(&INNER) <= 0.6 {
                        covered += 1;
                    }
                }
            }
            #[allow(clippy::cast_possible_truncation)]
            let alpha = (u32::from(covered) * 255 / 16) as u8;
            rgba.extend_from_slice(&[r, g, b, alpha]);
        }
    }
    rgba
}

#[cfg(windows)]
pub use windows::{claim_instance, open, start_icon};

#[cfg(not(windows))]
pub fn start_icon(
    _status: tokio::sync::watch::Receiver<BridgeStatus>,
    _url: String,
    _logs: Option<std::path::PathBuf>,
    _control: Control,
) {
}

/// Elsewhere: no single-instance rule.
#[cfg(not(windows))]
pub struct Instance;

#[cfg(not(windows))]
pub fn claim_instance(_port: u16) -> Option<Instance> {
    Some(Instance)
}

#[cfg(not(windows))]
pub fn open(_target: &str) {}

#[cfg(windows)]
#[allow(unsafe_code)]
mod windows {
    use std::path::PathBuf;

    use crate::i18n::{Lang, Text, t};
    use sd_core::protocol::BridgeStatus;
    use tokio::sync::watch;
    use tray_icon::menu::{CheckMenuItem, Menu, MenuEvent, MenuItem, PredefinedMenuItem};
    use tray_icon::{Icon, MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
    use windows_sys::Win32::Foundation::{CloseHandle, ERROR_ALREADY_EXISTS, GetLastError, HANDLE};
    use windows_sys::Win32::System::Registry::{
        HKEY_CURRENT_USER, REG_SZ, RRF_RT_REG_SZ, RegDeleteKeyValueW, RegGetValueW, RegSetKeyValueW,
    };
    use windows_sys::Win32::System::Threading::CreateMutexW;
    use windows_sys::Win32::UI::Shell::ShellExecuteW;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        DispatchMessageW, IDYES, MB_ICONWARNING, MB_YESNO, MSG, MessageBoxW,
        MsgWaitForMultipleObjects, PM_REMOVE, PeekMessageW, QS_ALLINPUT, SW_SHOWNORMAL,
        TranslateMessage, WM_QUIT,
    };

    use super::{Control, Exit, describe, picture};

    const RUN_KEY: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
    const RUN_VALUE: &str = "StarDashboard";

    fn wide(s: &str) -> Vec<u16> {
        s.encode_utf16().chain(Some(0)).collect()
    }

    /// Opens a web page or a folder with the user's default program.
    pub fn open(target: &str) {
        let (verb, target) = (wide("open"), wide(target));
        // SAFETY: NUL-terminated UTF-16 strings that live during the call; no window handle.
        unsafe {
            ShellExecuteW(
                std::ptr::null_mut(),
                verb.as_ptr(),
                target.as_ptr(),
                std::ptr::null(),
                std::ptr::null(),
                SW_SHOWNORMAL,
            );
        }
    }

    /// This bridge's claim on its port, given up when dropped.
    pub struct Instance(HANDLE);

    impl Drop for Instance {
        fn drop(&mut self) {
            // SAFETY: a handle from `CreateMutexW`, closed once.
            unsafe {
                CloseHandle(self.0);
            }
        }
    }

    /// One bridge per port: `None` when another one already runs on `port`.
    pub fn claim_instance(port: u16) -> Option<Instance> {
        let name = wide(&format!("Local\\StarDashboard-bridge-{port}"));
        // SAFETY: a NUL-terminated name; no security attributes. The handle is kept on purpose.
        let handle = unsafe { CreateMutexW(std::ptr::null(), 0, name.as_ptr()) };
        // SAFETY: reads the calling thread's last error.
        let exists = unsafe { GetLastError() } == ERROR_ALREADY_EXISTS;
        if handle.is_null() {
            return None;
        }
        let instance = Instance(handle);
        (!exists).then_some(instance)
    }

    fn autostart() -> bool {
        let (key, value) = (wide(RUN_KEY), wide(RUN_VALUE));
        let mut size = 0u32;
        // SAFETY: NUL-terminated strings; only asks for the size of the value.
        unsafe {
            RegGetValueW(
                HKEY_CURRENT_USER,
                key.as_ptr(),
                value.as_ptr(),
                RRF_RT_REG_SZ,
                std::ptr::null_mut(),
                std::ptr::null_mut(),
                &raw mut size,
            ) == 0
        }
    }

    /// Adds or removes the bridge from the user's programs started with Windows.
    fn set_autostart(on: bool) -> bool {
        let (key, value) = (wide(RUN_KEY), wide(RUN_VALUE));
        if !on {
            // SAFETY: NUL-terminated strings.
            let code =
                unsafe { RegDeleteKeyValueW(HKEY_CURRENT_USER, key.as_ptr(), value.as_ptr()) };
            return code == 0 || code == 2; // 2: already absent
        }
        let Ok(exe) = std::env::current_exe() else {
            return false;
        };
        let data = wide(&format!("\"{}\" --autostart", exe.display()));
        #[allow(clippy::cast_possible_truncation)]
        let bytes = (data.len() * 2) as u32;
        // SAFETY: NUL-terminated strings; `data` is `bytes` long and lives during the call.
        unsafe {
            RegSetKeyValueW(
                HKEY_CURRENT_USER,
                key.as_ptr(),
                value.as_ptr(),
                REG_SZ,
                data.as_ptr().cast(),
                bytes,
            ) == 0
        }
    }

    fn confirm(text: &str) -> bool {
        let (text, title) = (wide(text), wide("StarDashboard"));
        // SAFETY: NUL-terminated strings that live during the call.
        unsafe {
            MessageBoxW(
                std::ptr::null_mut(),
                text.as_ptr(),
                title.as_ptr(),
                MB_YESNO | MB_ICONWARNING,
            ) == IDYES
        }
    }

    /// Puts `text` on the clipboard. Answers whether it worked.
    fn copy(text: &str) -> bool {
        use windows_sys::Win32::Foundation::GlobalFree;
        use windows_sys::Win32::System::DataExchange::{
            CloseClipboard, EmptyClipboard, OpenClipboard, SetClipboardData,
        };
        use windows_sys::Win32::System::Memory::{
            GMEM_MOVEABLE, GlobalAlloc, GlobalLock, GlobalUnlock,
        };
        const CF_UNICODETEXT: u32 = 13;
        let data = wide(text);
        let bytes = data.len() * std::mem::size_of::<u16>();
        // SAFETY: the memory is allocated for `bytes`, filled while locked, then given to the
        // clipboard, which owns it once SetClipboardData succeeds; freed otherwise.
        unsafe {
            if OpenClipboard(std::ptr::null_mut()) == 0 {
                return false;
            }
            EmptyClipboard();
            let memory = GlobalAlloc(GMEM_MOVEABLE, bytes);
            let mut copied = false;
            if !memory.is_null() {
                let target = GlobalLock(memory).cast::<u16>();
                if !target.is_null() {
                    std::ptr::copy_nonoverlapping(data.as_ptr(), target, data.len());
                    GlobalUnlock(memory);
                    copied = !SetClipboardData(CF_UNICODETEXT, memory).is_null();
                }
                if !copied {
                    GlobalFree(memory);
                }
            }
            CloseClipboard();
            copied
        }
    }

    /// A Windows notification. Shown under PowerShell's name until an installer registers the
    /// application's own.
    fn notify(title: &str, text: &str) {
        let shown = tauri_winrt_notification::Toast::new(
            tauri_winrt_notification::Toast::POWERSHELL_APP_ID,
        )
        .title(&format!("StarDashboard : {title}"))
        .text1(text)
        .show();
        if let Err(err) = shown {
            tracing::warn!("no Windows notification: {err}");
        }
    }

    fn icon(tone: super::Tone) -> Option<Icon> {
        Icon::from_rgba(picture(tone), 32, 32).ok()
    }

    /// Starts the icon on its own thread (Windows wants the icon's messages read on the thread
    /// that made it).
    pub fn start_icon(
        status: watch::Receiver<BridgeStatus>,
        url: String,
        logs: Option<PathBuf>,
        control: Control,
    ) {
        let spawned = std::thread::Builder::new()
            .name("tray".into())
            .spawn(move || {
                if let Err(err) = run(status, &url, logs, &control) {
                    tracing::warn!("no notification area icon: {err}");
                }
            });
        if let Err(err) = spawned {
            tracing::warn!("no notification area icon: {err}");
        }
    }

    fn run(
        mut status: watch::Receiver<BridgeStatus>,
        url: &str,
        logs: Option<PathBuf>,
        control: &Control,
    ) -> Result<(), String> {
        // The language chosen in the dashboard, followed while the icon runs.
        let language = || {
            Lang::chosen(
                control
                    .settings
                    .as_ref()
                    .and_then(|store| store.public().language)
                    .as_deref(),
            )
        };
        let mut lang = language();
        let open_item = MenuItem::new(t(lang, Text::OpenDashboard), true, None);
        let state_item = MenuItem::new(
            format!("{} : {}", t(lang, Text::State), t(lang, Text::Starting)),
            false,
            None,
        );
        let autostart_item =
            CheckMenuItem::new(t(lang, Text::StartWithWindows), true, autostart(), None);
        let lan = status.borrow().lan;
        let lan_item = CheckMenuItem::new(t(lang, Text::LocalNetwork), true, lan, None);
        let logs_item = MenuItem::new(t(lang, Text::OpenLogs), logs.is_some(), None);
        let overlay_shown = || control.overlay.as_ref().is_some_and(|o| o.shown());
        let overlay_item = CheckMenuItem::new(
            t(lang, Text::Overlay),
            control.overlay.is_some(),
            overlay_shown(),
            None,
        );
        let overlay_edit_item = MenuItem::new(t(lang, Text::OverlayEditor), true, None);
        // With the local network open: where a tablet reaches the dashboard; a click copies it.
        let port = control.settings.as_ref().map_or(0, |store| store.running.0);
        let tablet_url = if lan {
            crate::lan::dashboard_urls(port).into_iter().next()
        } else {
            None
        };
        let address_text = |lang: Lang| {
            tablet_url.as_deref().map_or_else(String::new, |url| {
                format!(
                    "{} : {url} ({})",
                    t(lang, Text::Tablet),
                    t(lang, Text::Copy)
                )
            })
        };
        let address_item = MenuItem::new(address_text(lang), true, None);
        let quit_item = MenuItem::new(t(lang, Text::Quit), true, None);
        let menu = Menu::new();
        let separator = PredefinedMenuItem::separator();
        menu.append_items(&[
            &open_item,
            &state_item,
            &separator,
            &autostart_item,
            &lan_item,
            &overlay_item,
            &overlay_edit_item,
            &logs_item,
        ])
        .map_err(|e| e.to_string())?;
        if tablet_url.is_some() {
            menu.insert(&address_item, 5).map_err(|e| e.to_string())?;
        }
        menu.append_items(&[&PredefinedMenuItem::separator(), &quit_item])
            .map_err(|e| e.to_string())?;

        let (tone, text) = describe(&status.borrow_and_update(), lang);
        let tray = TrayIconBuilder::new()
            .with_menu(Box::new(menu))
            .with_menu_on_left_click(false)
            .with_tooltip(format!("StarDashboard : {text}"))
            .with_icon(icon(tone).ok_or("icon")?)
            .build()
            .map_err(|e| e.to_string())?;
        state_item.set_text(format!("{} : {text}", t(lang, Text::State)));
        let mut shown = (tone, text);
        let mut was_refused =
            status.borrow().game == sd_core::protocol::GameStatus::Unauthenticated;
        if was_refused {
            notify(
                t(lang, Text::PassphraseRefused),
                t(lang, Text::PassphraseRefusedHelp),
            );
        }

        loop {
            // Waits for a window message, at most 250 ms, to also follow the bridge's state.
            // SAFETY: no handle to wait on; then reads this thread's messages.
            unsafe {
                MsgWaitForMultipleObjects(0, std::ptr::null(), 0, 250, QS_ALLINPUT);
                let mut msg: MSG = std::mem::zeroed();
                while PeekMessageW(&raw mut msg, std::ptr::null_mut(), 0, 0, PM_REMOVE) != 0 {
                    if msg.message == WM_QUIT {
                        return Ok(());
                    }
                    TranslateMessage(&raw const msg);
                    DispatchMessageW(&raw const msg);
                }
            }

            // The language changed in the dashboard: every text again.
            let now_lang = language();
            let relabel = now_lang != lang;
            if relabel {
                lang = now_lang;
                open_item.set_text(t(lang, Text::OpenDashboard));
                autostart_item.set_text(t(lang, Text::StartWithWindows));
                lan_item.set_text(t(lang, Text::LocalNetwork));
                logs_item.set_text(t(lang, Text::OpenLogs));
                overlay_item.set_text(t(lang, Text::Overlay));
                overlay_edit_item.set_text(t(lang, Text::OverlayEditor));
                address_item.set_text(address_text(lang));
                quit_item.set_text(t(lang, Text::Quit));
            }

            if relabel || status.has_changed().unwrap_or(false) {
                let refused = status.borrow_and_update().game
                    == sd_core::protocol::GameStatus::Unauthenticated;
                if refused && !was_refused {
                    notify(
                        t(lang, Text::PassphraseRefused),
                        t(lang, Text::PassphraseRefusedHelp),
                    );
                }
                was_refused = refused;
                let now = describe(&status.borrow(), lang);
                if relabel || now != shown {
                    let _ = tray.set_icon(icon(now.0));
                    let _ = tray.set_tooltip(Some(format!("StarDashboard : {}", now.1)));
                    state_item.set_text(format!("{} : {}", t(lang, Text::State), now.1));
                    shown = now;
                }
            }

            // Shown or hidden from the dashboard's settings.
            if overlay_item.is_checked() != overlay_shown() {
                overlay_item.set_checked(overlay_shown());
            }

            while let Ok(event) = TrayIconEvent::receiver().try_recv() {
                if let TrayIconEvent::Click {
                    button: MouseButton::Left,
                    button_state: MouseButtonState::Up,
                    ..
                } = event
                {
                    open(url);
                }
            }

            while let Ok(event) = MenuEvent::receiver().try_recv() {
                let id = event.id();
                if id == open_item.id() || id == state_item.id() {
                    open(url);
                } else if id == overlay_edit_item.id() {
                    open(&format!("{url}#/editor/overlay"));
                } else if id == autostart_item.id() {
                    let wanted = autostart_item.is_checked();
                    if !set_autostart(wanted) {
                        tracing::warn!("cannot change the start with Windows");
                    }
                    autostart_item.set_checked(autostart());
                } else if id == lan_item.id() {
                    let wanted = lan_item.is_checked();
                    let ok = !wanted || confirm(t(lang, Text::LanConfirm));
                    let saved = ok
                        && control.settings.as_ref().is_some_and(|store| {
                            store
                                .change(|current| {
                                    current.lan = wanted;
                                    Ok(())
                                })
                                .is_ok()
                        });
                    if saved {
                        control.restart();
                    } else {
                        lan_item.set_checked(!wanted);
                    }
                } else if id == overlay_item.id() {
                    let wanted = overlay_item.is_checked();
                    if let Some(overlay) = &control.overlay {
                        if overlay.set_shown(wanted) {
                            if let Some(store) = &control.settings {
                                let _ = store.change(|current| {
                                    current.overlay = wanted;
                                    Ok(())
                                });
                            }
                        } else if let Some(err) = overlay.error() {
                            notify(t(lang, Text::OverlayUnavailable), &err);
                        }
                    }
                    overlay_item.set_checked(overlay_shown());
                } else if id == address_item.id() {
                    if let Some(url) = &tablet_url
                        && copy(url)
                    {
                        notify(t(lang, Text::AddressCopied), url);
                    }
                } else if id == logs_item.id() {
                    if let Some(dir) = &logs {
                        open(&dir.display().to_string());
                    }
                } else if id == quit_item.id() {
                    control.request(Exit::Quit);
                    return Ok(());
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use sd_core::protocol::PassphraseSource;

    fn status(game: GameStatus) -> BridgeStatus {
        BridgeStatus {
            game,
            last_error: None,
            passphrase: PassphraseSource::Missing,
            lan: false,
            demo: false,
            stale: false,
            actions: vec![],
        }
    }

    #[test]
    fn describes_the_state_for_the_icon() {
        assert_eq!(
            describe(&status(GameStatus::Connected), Lang::Fr),
            (Tone::Ok, "connecté au jeu".into())
        );
        assert_eq!(
            describe(&status(GameStatus::Connecting), Lang::Fr).0,
            Tone::Waiting
        );
        assert_eq!(
            describe(&status(GameStatus::Unauthenticated), Lang::Fr),
            (Tone::Error, "passphrase refusée par le jeu".into())
        );
        assert_eq!(
            describe(&status(GameStatus::Unauthenticated), Lang::De).1,
            "Passphrase vom Spiel abgelehnt"
        );
        let mut demo = status(GameStatus::Connected);
        demo.demo = true;
        demo.stale = true;
        assert_eq!(
            describe(&demo, Lang::Fr),
            (Tone::Waiting, "connecté, pas de données (démo)".into())
        );
        assert_eq!(describe(&demo, Lang::En).1, "connected, no data (demo)");
    }

    #[test]
    fn restarts_with_the_settings_port_and_network() {
        let args: Vec<String> = [
            "--demo",
            "--lan",
            "--port",
            "2950",
            "--autostart",
            "--port=1",
            "--console",
        ]
        .map(String::from)
        .to_vec();
        assert_eq!(restart_args(&args), ["--demo", "--console"]);
    }

    #[test]
    fn draws_the_logo() {
        let rgba = picture(Tone::Ok);
        assert_eq!(rgba.len(), 32 * 32 * 4);
        let alpha = |x: usize, y: usize| rgba[(y * 32 + x) * 4 + 3];
        assert_eq!(alpha(0, 0), 0); // corner: transparent
        assert_eq!(alpha(16, 16), 255); // filled inner hexagon
        assert_eq!(alpha(16, 3), 255); // outer hexagon
        assert_eq!(alpha(16, 6), 0); // between the hexagons
    }

    #[tokio::test]
    async fn the_menu_stops_the_bridge() {
        let control = Control::default();
        let waiting = control.stop.clone();
        control.request(Exit::Restart(vec!["--lan".into()]));
        waiting.notified().await;
        assert_eq!(control.exit(), Exit::Restart(vec!["--lan".into()]));
    }
}
