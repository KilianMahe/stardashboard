//! The player's settings, in `%APPDATA%\StarDashboard\settings.json`: the dashboard's port, the
//! local network option, a passphrase typed by hand (encrypted for this Windows user) and the
//! screen chosen for each view. The command line wins over them.

use std::collections::BTreeMap;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

/// The views a screen can be chosen for.
pub const VIEWS: [&str; 4] = ["on_foot", "pilot", "crew", "mining"];

/// What is saved.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase", deny_unknown_fields)]
pub struct Settings {
    /// Port of the dashboard; `None`: 2943.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub port: Option<u16>,
    /// Open to the local network.
    pub lan: bool,
    /// The passphrase typed by hand, encrypted with Windows DPAPI for this user (base64). Never
    /// sent to the browser.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub passphrase: Option<String>,
    /// The screen shown for each view, by screen id; a view not listed takes its default.
    pub screens: BTreeMap<String, String>,
}

/// What the dashboard sees and changes: the settings without the passphrase.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Public {
    pub port: u16,
    pub lan: bool,
    pub screens: BTreeMap<String, String>,
    /// A passphrase typed by hand is saved (read only).
    #[serde(default)]
    pub passphrase_saved: bool,
}

/// The default port of the dashboard.
pub const DEFAULT_PORT: u16 = 2943;

impl Settings {
    #[must_use]
    pub fn public(&self) -> Public {
        Public {
            port: self.port.unwrap_or(DEFAULT_PORT),
            lan: self.lan,
            screens: self.screens.clone(),
            passphrase_saved: self.passphrase.is_some(),
        }
    }

    /// Takes the dashboard's changes. Checks them first.
    ///
    /// # Errors
    /// The reasons, in French.
    pub fn update(&mut self, public: &Public) -> Result<(), Vec<String>> {
        let mut errors = Vec::new();
        if public.port < 1024 {
            errors.push("port : entre 1024 et 65535".to_owned());
        }
        for (view, id) in &public.screens {
            if !VIEWS.contains(&view.as_str()) {
                errors.push(format!("vue inconnue : {view}"));
            }
            if !crate::screens::valid_id(id) {
                errors.push(format!("écran de la vue {view} : identifiant invalide"));
            }
        }
        if !errors.is_empty() {
            return Err(errors);
        }
        self.port = (public.port != DEFAULT_PORT).then_some(public.port);
        self.lan = public.lan;
        self.screens = public.screens.clone();
        Ok(())
    }
}

/// The settings file.
#[derive(Debug, Clone)]
pub struct SettingsFile {
    path: PathBuf,
}

impl SettingsFile {
    #[must_use]
    pub fn new(path: PathBuf) -> Self {
        Self { path }
    }

    /// `%APPDATA%\StarDashboard\settings.json`, next to the screens folder.
    #[must_use]
    pub fn default_path() -> PathBuf {
        crate::screens::ScreenStore::default_dir()
            .parent()
            .map_or_else(
                || PathBuf::from("settings.json"),
                |dir| dir.join("settings.json"),
            )
    }

    #[must_use]
    pub fn path(&self) -> &Path {
        &self.path
    }

    /// The saved settings; the defaults when there are none or they cannot be read (logged).
    #[must_use]
    pub fn load(&self) -> Settings {
        match std::fs::read(&self.path) {
            Ok(bytes) => serde_json::from_slice(&bytes).unwrap_or_else(|err| {
                tracing::warn!(file = %self.path.display(), "settings ignored: {err}");
                Settings::default()
            }),
            Err(_) => Settings::default(),
        }
    }

    /// Writes the settings, replacing the file in one step.
    ///
    /// # Errors
    /// A write error.
    pub fn save(&self, settings: &Settings) -> std::io::Result<()> {
        if let Some(dir) = self.path.parent() {
            std::fs::create_dir_all(dir)?;
        }
        let tmp = self.path.with_extension("json.tmp");
        std::fs::write(
            &tmp,
            serde_json::to_vec_pretty(settings).map_err(std::io::Error::other)?,
        )?;
        std::fs::rename(&tmp, &self.path)
    }
}

/// The settings of the running bridge, shared with the web server and the icon.
#[derive(Debug)]
pub struct SettingsStore {
    file: SettingsFile,
    current: std::sync::Mutex<Settings>,
    /// The port and local network option the bridge runs with now.
    pub running: (u16, bool),
}

impl SettingsStore {
    #[must_use]
    pub fn new(file: SettingsFile, settings: Settings, running: (u16, bool)) -> Self {
        Self {
            file,
            current: std::sync::Mutex::new(settings),
            running,
        }
    }

    fn lock(&self) -> std::sync::MutexGuard<'_, Settings> {
        self.current
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner)
    }

    #[must_use]
    pub fn public(&self) -> Public {
        self.lock().public()
    }

    /// Whether the saved port or local network option differ from the running ones.
    #[must_use]
    pub fn restart_needed(&self) -> bool {
        let public = self.public();
        (public.port, public.lan) != self.running
    }

    /// Changes the settings with `change`, then saves them; nothing changes when `change` or the
    /// write fails.
    ///
    /// # Errors
    /// The reasons, in French.
    pub fn change(
        &self,
        change: impl FnOnce(&mut Settings) -> Result<(), Vec<String>>,
    ) -> Result<(), Vec<String>> {
        let mut current = self.lock();
        let mut next = current.clone();
        change(&mut next)?;
        self.file.save(&next).map_err(|err| {
            tracing::error!(file = %self.file.path().display(), "cannot save the settings: {err}");
            vec!["écriture impossible des réglages".to_owned()]
        })?;
        *current = next;
        Ok(())
    }

    /// Keeps a passphrase typed by hand (encrypted), or forgets it (`None`).
    ///
    /// # Errors
    /// When it cannot be encrypted or saved.
    pub fn keep_passphrase(&self, passphrase: Option<&str>) -> Result<(), Vec<String>> {
        let sealed = match passphrase {
            Some(text) => Some(
                secret::protect(text)
                    .ok_or_else(|| vec!["chiffrement impossible de la passphrase".to_owned()])?,
            ),
            None => None,
        };
        self.change(|settings| {
            settings.passphrase = sealed;
            Ok(())
        })
    }
}

/// The passphrase kept for this Windows user only (DPAPI): another user or another PC cannot read
/// it. Elsewhere, for development, it is not kept.
pub mod secret {
    #[cfg(windows)]
    pub use super::windows::{protect, unprotect};

    /// Not kept outside Windows.
    #[cfg(not(windows))]
    #[must_use]
    pub fn protect(_text: &str) -> Option<String> {
        None
    }

    #[cfg(not(windows))]
    #[must_use]
    pub fn unprotect(_sealed: &str) -> Option<String> {
        None
    }
}

#[cfg(windows)]
#[allow(unsafe_code)]
mod windows {
    use windows_sys::Win32::Foundation::LocalFree;
    use windows_sys::Win32::Security::Cryptography::{
        CRYPT_INTEGER_BLOB, CRYPTPROTECT_UI_FORBIDDEN, CryptProtectData, CryptUnprotectData,
    };

    fn hex(bytes: &[u8]) -> String {
        bytes.iter().map(|b| format!("{b:02x}")).collect()
    }

    fn unhex(text: &str) -> Option<Vec<u8>> {
        if !text.len().is_multiple_of(2) {
            return None;
        }
        (0..text.len())
            .step_by(2)
            .map(|i| u8::from_str_radix(text.get(i..i + 2)?, 16).ok())
            .collect()
    }

    fn run(input: &[u8], seal: bool) -> Option<Vec<u8>> {
        let blob_in = CRYPT_INTEGER_BLOB {
            cbData: u32::try_from(input.len()).ok()?,
            pbData: input.as_ptr().cast_mut(),
        };
        let mut blob_out = CRYPT_INTEGER_BLOB {
            cbData: 0,
            pbData: std::ptr::null_mut(),
        };
        // SAFETY: `blob_in` points to `input`, alive during the call; no description, entropy or
        // prompt. Windows allocates `blob_out`, freed below with `LocalFree`.
        let ok = unsafe {
            if seal {
                CryptProtectData(
                    &raw const blob_in,
                    std::ptr::null(),
                    std::ptr::null(),
                    std::ptr::null(),
                    std::ptr::null(),
                    CRYPTPROTECT_UI_FORBIDDEN,
                    &raw mut blob_out,
                )
            } else {
                CryptUnprotectData(
                    &raw const blob_in,
                    std::ptr::null_mut(),
                    std::ptr::null(),
                    std::ptr::null(),
                    std::ptr::null(),
                    CRYPTPROTECT_UI_FORBIDDEN,
                    &raw mut blob_out,
                )
            }
        };
        if ok == 0 || blob_out.pbData.is_null() {
            return None;
        }
        // SAFETY: Windows returned `cbData` bytes at `pbData`; copied, then freed once.
        let out = unsafe {
            let out =
                std::slice::from_raw_parts(blob_out.pbData, blob_out.cbData as usize).to_vec();
            LocalFree(blob_out.pbData.cast());
            out
        };
        Some(out)
    }

    /// Encrypts `text` for this Windows user.
    #[must_use]
    pub fn protect(text: &str) -> Option<String> {
        run(text.as_bytes(), true).map(|bytes| hex(&bytes))
    }

    /// Decrypts what [`protect`] made, for the same Windows user.
    #[must_use]
    pub fn unprotect(sealed: &str) -> Option<String> {
        run(&unhex(sealed)?, false).and_then(|bytes| String::from_utf8(bytes).ok())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn saves_and_loads_the_settings() {
        let dir = tempfile::tempdir().unwrap();
        let file = SettingsFile::new(dir.path().join("sd").join("settings.json"));
        assert_eq!(file.load(), Settings::default());
        let mut settings = Settings::default();
        settings
            .update(&Public {
                port: 2950,
                lan: true,
                screens: [("pilot".to_owned(), "pilote-perso".to_owned())].into(),
                passphrase_saved: true,
            })
            .unwrap();
        assert_eq!(
            settings.passphrase, None,
            "the dashboard never sets the passphrase this way"
        );
        file.save(&settings).unwrap();
        assert_eq!(file.load(), settings);
        assert_eq!(file.load().public().port, 2950);
    }

    #[test]
    fn refuses_bad_settings_and_ignores_a_broken_file() {
        let mut settings = Settings::default();
        let bad = Public {
            port: 80,
            lan: false,
            screens: [("cockpit".to_owned(), "../x".to_owned())].into(),
            passphrase_saved: false,
        };
        assert_eq!(settings.update(&bad).unwrap_err().len(), 3);
        let dir = tempfile::tempdir().unwrap();
        std::fs::write(dir.path().join("settings.json"), b"{ \"port\": \"x\" }").unwrap();
        assert_eq!(
            SettingsFile::new(dir.path().join("settings.json")).load(),
            Settings::default()
        );
    }

    #[test]
    fn the_default_port_is_not_written() {
        let mut settings = Settings::default();
        settings
            .update(&Public {
                port: DEFAULT_PORT,
                lan: false,
                screens: BTreeMap::new(),
                passphrase_saved: false,
            })
            .unwrap();
        assert_eq!(
            serde_json::to_string(&settings).unwrap(),
            r#"{"lan":false,"screens":{}}"#
        );
    }

    #[cfg(windows)]
    #[test]
    fn keeps_the_passphrase_for_this_windows_user_only() {
        let sealed = secret::protect("pilot-vanguard-missile").unwrap();
        assert!(!sealed.contains("pilot"));
        assert_eq!(
            secret::unprotect(&sealed).as_deref(),
            Some("pilot-vanguard-missile")
        );
        assert_eq!(secret::unprotect("00ff"), None);
    }
}
