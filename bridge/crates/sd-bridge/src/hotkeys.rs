//! Global keyboard shortcuts of the overlay (lot 9, ticket 460): show or hide it, and enter or
//! leave its edit mode, without leaving the game.
//!
//! Windows' `RegisterHotKey`, on a thread of their own: the shortcut only changes how the overlay
//! is shown. Nothing is sent to the game, no game action is triggered, and the game's keys are
//! never read: Windows only tells the bridge when one of its own combinations is pressed.
//! A combination another application already holds is refused, and reported to the dashboard.

#![cfg_attr(not(windows), allow(dead_code))]

use serde::{Deserialize, Serialize};

/// What a shortcut does.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Action {
    /// Shows or hides the overlay.
    Toggle,
    /// Enters or leaves the overlay's edit mode (the overlay then takes the mouse).
    Edit,
}

/// The combinations, as the dashboard writes them: `Ctrl+Shift+F10`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Keys {
    pub toggle: String,
    pub edit: String,
}

impl Default for Keys {
    /// Combinations the game hardly uses.
    fn default() -> Self {
        Self {
            toggle: "Ctrl+Shift+F10".to_owned(),
            edit: "Ctrl+Shift+F11".to_owned(),
        }
    }
}

impl Keys {
    /// Why these combinations are refused, if they are.
    #[must_use]
    pub fn errors(&self) -> Vec<String> {
        let mut errors = Vec::new();
        let toggle = parse(&self.toggle);
        let edit = parse(&self.edit);
        if let Err(err) = &toggle {
            errors.push(format!("raccourci afficher / masquer : {err}"));
        }
        if let Err(err) = &edit {
            errors.push(format!("raccourci mode édition : {err}"));
        }
        if let (Ok(a), Ok(b)) = (toggle, edit)
            && a == b
        {
            errors.push("les deux raccourcis sont identiques".to_owned());
        }
        errors
    }
}

/// A combination: Windows modifier flags (`MOD_ALT` 1, `MOD_CONTROL` 2, `MOD_SHIFT` 4, `MOD_WIN` 8)
/// and a virtual-key code.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Combo {
    pub modifiers: u32,
    pub key: u32,
}

const ALT: u32 = 1;
const CONTROL: u32 = 2;
const SHIFT: u32 = 4;
const WIN: u32 = 8;

/// The virtual-key code of a key name, as the dashboard writes it.
fn key_code(name: &str) -> Option<u32> {
    let upper = name.to_ascii_uppercase();
    let mut chars = upper.chars();
    if let (Some(c), None) = (chars.next(), chars.next())
        && (c.is_ascii_uppercase() || c.is_ascii_digit())
    {
        return Some(u32::from(c));
    }
    if let Some(n) = upper.strip_prefix('F').and_then(|n| n.parse::<u32>().ok())
        && (1..=24).contains(&n)
    {
        return Some(0x70 + n - 1);
    }
    if let Some(n) = upper
        .strip_prefix("NUM")
        .and_then(|n| n.parse::<u32>().ok())
        && n <= 9
    {
        return Some(0x60 + n);
    }
    Some(match upper.as_str() {
        "INSERT" => 0x2D,
        "DELETE" => 0x2E,
        "HOME" => 0x24,
        "END" => 0x23,
        "PAGEUP" => 0x21,
        "PAGEDOWN" => 0x22,
        "PAUSE" => 0x13,
        "SCROLLLOCK" => 0x91,
        _ => return None,
    })
}

/// Reads a combination such as `Ctrl+Shift+F10`: modifiers (Ctrl, Alt, Shift, Win) then one key (a
/// letter, a digit, F1 to F24, Num0 to Num9, Insert, Delete, Home, End, PageUp, PageDown, Pause,
/// ScrollLock). At least one modifier, except for F13 to F24, Pause and ScrollLock.
///
/// # Errors
/// Why it is refused, in French.
pub fn parse(text: &str) -> Result<Combo, String> {
    let parts: Vec<&str> = text.split('+').map(str::trim).collect();
    let Some((key, modifiers)) = parts.split_last() else {
        return Err("combinaison vide".to_owned());
    };
    let mut flags = 0;
    for part in modifiers {
        let flag = match part.to_ascii_lowercase().as_str() {
            "ctrl" => CONTROL,
            "alt" => ALT,
            "shift" => SHIFT,
            "win" => WIN,
            _ => return Err(format!("modificateur inconnu : {}", short(part))),
        };
        if flags & flag != 0 {
            return Err(format!("modificateur en double : {}", short(part)));
        }
        flags |= flag;
    }
    let code = key_code(key).ok_or_else(|| format!("touche inconnue : {}", short(key)))?;
    let alone = (0x7C..=0x87).contains(&code) || code == 0x13 || code == 0x91;
    if flags == 0 && !alone {
        return Err("ajoutez Ctrl, Alt, Shift ou Win".to_owned());
    }
    Ok(Combo {
        modifiers: flags,
        key: code,
    })
}

/// At most 16 characters of an unknown name, for an error message.
fn short(text: &str) -> String {
    text.chars().take(16).collect()
}

/// The shortcuts as Windows took them: for each, `None` when it works, or why it does not.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize)]
pub struct Status {
    pub toggle: Option<String>,
    pub edit: Option<String>,
}

/// The shortcuts' thread.
pub struct Hotkeys {
    #[cfg(windows)]
    inner: windows::Thread,
    status: std::sync::Mutex<Status>,
}

impl Hotkeys {
    /// Starts the thread that waits for the shortcuts; `on` runs on it when one is pressed.
    ///
    /// # Errors
    /// The thread could not start, or not on Windows.
    pub fn start(on: impl Fn(Action) + Send + 'static) -> Result<Self, String> {
        #[cfg(windows)]
        {
            Ok(Self {
                inner: windows::Thread::start(on)?,
                status: std::sync::Mutex::default(),
            })
        }
        #[cfg(not(windows))]
        {
            let _ = on;
            Err("raccourcis globaux seulement sous Windows".to_owned())
        }
    }

    /// Registers these combinations in place of the previous ones, and keeps how it went.
    pub fn apply(&self, keys: &Keys) -> Status {
        let status = self.register(keys);
        *self
            .status
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner) = status.clone();
        status
    }

    #[cfg(windows)]
    fn register(&self, keys: &Keys) -> Status {
        let (toggle, edit) = (parse(&keys.toggle), parse(&keys.edit));
        let taken = self
            .inner
            .register([toggle.clone().ok(), edit.clone().ok()]);
        let outcome = |parsed: Result<Combo, String>, ok: bool| match parsed {
            Err(err) => Some(err),
            Ok(_) if !ok => Some("déjà prise par une autre application".to_owned()),
            Ok(_) => None,
        };
        Status {
            toggle: outcome(toggle, taken[0]),
            edit: outcome(edit, taken[1]),
        }
    }

    #[cfg(not(windows))]
    fn register(&self, keys: &Keys) -> Status {
        let _ = keys;
        Status::default()
    }

    /// How the last combinations went.
    #[must_use]
    pub fn status(&self) -> Status {
        self.status
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner)
            .clone()
    }
}

#[cfg(windows)]
mod windows {
    use std::sync::mpsc;
    use std::time::Duration;

    use tracing::{info, warn};
    use windows_sys::Win32::System::Threading::GetCurrentThreadId;
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{
        MOD_NOREPEAT, RegisterHotKey, UnregisterHotKey,
    };
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetMessageW, MSG, PM_NOREMOVE, PeekMessageW, PostThreadMessageW, WM_APP, WM_HOTKEY,
    };

    use super::{Action, Combo};

    /// Asks the thread to register new combinations.
    const WM_REGISTER: u32 = WM_APP + 1;

    type Request = ([Option<Combo>; 2], mpsc::Sender<[bool; 2]>);

    pub struct Thread {
        id: u32,
        requests: mpsc::Sender<Request>,
    }

    impl Thread {
        pub fn start(on: impl Fn(Action) + Send + 'static) -> Result<Self, String> {
            let (requests, incoming) = mpsc::channel::<Request>();
            let (ready, started) = mpsc::channel();
            std::thread::Builder::new()
                .name("hotkeys".into())
                .spawn(move || run(&on, &incoming, &ready))
                .map_err(|err| err.to_string())?;
            let id = started
                .recv_timeout(Duration::from_secs(5))
                .map_err(|_| "le fil des raccourcis ne démarre pas".to_owned())?;
            Ok(Self { id, requests })
        }

        /// Registers the two combinations; whether Windows took each one.
        #[allow(unsafe_code)]
        pub fn register(&self, combos: [Option<Combo>; 2]) -> [bool; 2] {
            let (tx, rx) = mpsc::channel();
            if self.requests.send((combos, tx)).is_err() {
                return [false; 2];
            }
            // SAFETY: wakes the shortcuts' thread, which has a message queue (see `run`).
            unsafe { PostThreadMessageW(self.id, WM_REGISTER, 0, 0) };
            rx.recv_timeout(Duration::from_secs(5))
                .unwrap_or([false; 2])
        }
    }

    #[allow(unsafe_code)]
    fn run(on: &dyn Fn(Action), requests: &mpsc::Receiver<Request>, ready: &mpsc::Sender<u32>) {
        // SAFETY: plain Win32 calls on this thread's own message queue.
        unsafe {
            let mut msg: MSG = std::mem::zeroed();
            // Makes the queue, so that the first request is not lost.
            PeekMessageW(&raw mut msg, std::ptr::null_mut(), 0, 0, PM_NOREMOVE);
            let _ = ready.send(GetCurrentThreadId());
            while GetMessageW(&raw mut msg, std::ptr::null_mut(), 0, 0) > 0 {
                match msg.message {
                    WM_HOTKEY => match msg.wParam {
                        1 => on(Action::Toggle),
                        2 => on(Action::Edit),
                        _ => {}
                    },
                    WM_REGISTER => {
                        while let Ok((combos, answer)) = requests.try_recv() {
                            let mut taken = [false; 2];
                            for (i, combo) in combos.iter().enumerate() {
                                let id = i32::try_from(i + 1).unwrap_or(1);
                                UnregisterHotKey(std::ptr::null_mut(), id);
                                if let Some(combo) = combo {
                                    taken[i] = RegisterHotKey(
                                        std::ptr::null_mut(),
                                        id,
                                        combo.modifiers | MOD_NOREPEAT,
                                        combo.key,
                                    ) != 0;
                                    if !taken[i] {
                                        warn!(id, "overlay shortcut taken by another application");
                                    }
                                }
                            }
                            info!(toggle = taken[0], edit = taken[1], "overlay shortcuts");
                            let _ = answer.send(taken);
                        }
                    }
                    _ => {}
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_combinations() {
        assert_eq!(
            parse("Ctrl+Shift+F10"),
            Ok(Combo {
                modifiers: CONTROL | SHIFT,
                key: 0x79
            })
        );
        assert_eq!(
            parse("alt + o").map(|c| (c.modifiers, c.key)),
            Ok((ALT, 0x4F))
        );
        assert_eq!(parse("Win+Num5").map(|c| c.key), Ok(0x65));
        assert_eq!(parse("Ctrl+7").map(|c| c.key), Ok(0x37));
        assert_eq!(parse("Ctrl+PageDown").map(|c| c.key), Ok(0x22));
        assert_eq!(parse("F13").map(|c| c.modifiers), Ok(0));
        assert_eq!(parse("Pause").map(|c| c.key), Ok(0x13));
    }

    #[test]
    fn refuses_what_windows_cannot_take() {
        assert!(parse("").unwrap_err().contains("inconnue"));
        assert!(parse("F10").unwrap_err().contains("Ctrl"));
        assert!(parse("O").unwrap_err().contains("Ctrl"));
        assert!(parse("Ctrl+Ctrl+O").unwrap_err().contains("double"));
        assert!(parse("Hyper+O").unwrap_err().contains("modificateur"));
        assert!(parse("Ctrl+F25").unwrap_err().contains("touche"));
        assert!(parse("Ctrl+Space").unwrap_err().contains("touche"));
        assert!(parse("Ctrl+").unwrap_err().contains("touche"));
    }

    #[test]
    fn checks_both_shortcuts() {
        assert!(Keys::default().errors().is_empty());
        let same = Keys {
            toggle: "Ctrl+O".to_owned(),
            edit: "ctrl+o".to_owned(),
        };
        assert_eq!(same.errors(), ["les deux raccourcis sont identiques"]);
        let wrong = Keys {
            toggle: "O".to_owned(),
            edit: "Ctrl+?".to_owned(),
        };
        assert_eq!(wrong.errors().len(), 2);
    }
}
