//! Logs and console. In release on Windows the bridge is a windowed program: no console window
//! opens. Its logs always go to `%LOCALAPPDATA%\StarDashboard\logs` (one file a day, the last 14
//! kept), and also to the console when there is one: in debug builds, when started from a
//! terminal, or with `--console`.

use std::path::PathBuf;

use tracing_appender::non_blocking::WorkerGuard;
use tracing_appender::rolling::{RollingFileAppender, Rotation};
use tracing_subscriber::layer::SubscriberExt;
use tracing_subscriber::util::SubscriberInitExt;
use tracing_subscriber::{EnvFilter, Layer, fmt};

/// Log files kept: two weeks.
const KEPT_FILES: usize = 14;

/// The folder of the log files: `%LOCALAPPDATA%\StarDashboard\logs` (elsewhere, for development,
/// `$XDG_STATE_HOME` or `~/.local/state`).
#[must_use]
pub fn log_dir() -> PathBuf {
    let base = std::env::var_os("LOCALAPPDATA")
        .or_else(|| std::env::var_os("XDG_STATE_HOME"))
        .map(PathBuf::from)
        .or_else(|| {
            std::env::var_os("HOME").map(|home| PathBuf::from(home).join(".local").join("state"))
        })
        .unwrap_or_else(std::env::temp_dir);
    base.join("StarDashboard").join("logs")
}

/// Where the logs go, and what keeps them written until the end.
pub struct Logging {
    /// Flushes the log file when dropped: keep it until the program ends.
    _guard: Option<WorkerGuard>,
    /// The log folder, when the log file could be opened.
    pub dir: Option<PathBuf>,
    /// Whether the logs are also shown in a console.
    pub console: bool,
}

/// Opens the console (when wanted and possible) and starts logging.
#[must_use]
pub fn init(want_console: bool) -> Logging {
    let console = console::open(want_console);
    let filter = || EnvFilter::try_from_default_env().unwrap_or_else(|_| "info".into());

    let dir = log_dir();
    let file = std::fs::create_dir_all(&dir)
        .map_err(|err| err.to_string())
        .and_then(|()| {
            RollingFileAppender::builder()
                .rotation(Rotation::DAILY)
                .filename_prefix("sd-bridge")
                .filename_suffix("log")
                .max_log_files(KEPT_FILES)
                .build(&dir)
                .map_err(|err| err.to_string())
        });
    let (file_layer, guard, file_error) = match file {
        Ok(appender) => {
            let (writer, guard) = tracing_appender::non_blocking(appender);
            let layer = fmt::layer()
                .with_ansi(false)
                .with_writer(writer)
                .with_filter(filter());
            (Some(layer), Some(guard), None)
        }
        Err(err) => (None, None, Some(err)),
    };
    let console_layer = console.then(|| {
        fmt::layer()
            .with_writer(std::io::stderr)
            .with_filter(filter())
    });
    tracing_subscriber::registry()
        .with(file_layer)
        .with(console_layer)
        .init();

    let previous = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |info| {
        tracing::error!("panic: {info}");
        previous(info);
    }));

    if let Some(err) = &file_error {
        tracing::warn!(dir = %dir.display(), "no log file: {err}");
    }
    Logging {
        _guard: guard,
        dir: file_error.is_none().then_some(dir),
        console,
    }
}

impl Logging {
    /// A startup error that stops the bridge: logged, and shown in a message box when there is no
    /// console to read it in.
    pub fn fatal(&self, message: &str) {
        tracing::error!("{message}");
        if !self.console {
            let place = self.dir.as_ref().map_or_else(String::new, |dir| {
                format!("\n\nJournaux : {}", dir.display())
            });
            console::message_box(&format!(
                "StarDashboard n'a pas pu démarrer.\n\n{message}{place}"
            ));
        }
    }
}

#[cfg(all(windows, not(debug_assertions)))]
#[allow(unsafe_code)]
mod console {
    use windows_sys::Win32::System::Console::{ATTACH_PARENT_PROCESS, AllocConsole, AttachConsole};
    use windows_sys::Win32::UI::WindowsAndMessaging::{MB_ICONERROR, MB_OK, MessageBoxW};

    /// A windowed program has no console: use the terminal it was started from, if any, or open
    /// one with `--console`.
    pub fn open(want: bool) -> bool {
        // SAFETY: plain Win32 calls with no pointer argument.
        unsafe { AttachConsole(ATTACH_PARENT_PROCESS) != 0 || (want && AllocConsole() != 0) }
    }

    pub fn message_box(text: &str) {
        let wide = |s: &str| s.encode_utf16().chain(Some(0)).collect::<Vec<u16>>();
        let (text, title) = (wide(text), wide("StarDashboard"));
        // SAFETY: both strings are NUL-terminated UTF-16 and live during the call.
        unsafe {
            MessageBoxW(
                std::ptr::null_mut(),
                text.as_ptr(),
                title.as_ptr(),
                MB_OK | MB_ICONERROR,
            );
        }
    }
}

#[cfg(not(all(windows, not(debug_assertions))))]
mod console {
    /// Debug builds and other systems keep their console.
    pub fn open(_want: bool) -> bool {
        true
    }

    pub fn message_box(_text: &str) {}
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn logs_under_the_user_local_data() {
        let dir = log_dir();
        assert!(dir.ends_with(PathBuf::from("StarDashboard").join("logs")));
    }
}
