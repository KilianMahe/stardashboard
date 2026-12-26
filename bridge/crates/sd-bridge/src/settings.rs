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
    /// Links to web sites, opened in a new tab by the dashboard; `None`: the default list.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub links: Option<Vec<Link>>,
    /// The language of the dashboard and of the icon (`fr`, `en`…); `None`: that of the browser
    /// (dashboard) or of Windows (icon).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub language: Option<String>,
    /// The in-game overlay is shown.
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub overlay: bool,
    /// The overlay's global shortcuts; `None`: the default ones.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub overlay_keys: Option<crate::hotkeys::Keys>,
    /// What the top bar strip and the Session panel show; `None`: as by default.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub session: Option<SessionDisplay>,
    /// How the dashboard and the overlay look; `None`: as by default.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub appearance: Option<Appearance>,
}

/// How the dashboard and the overlay look (ticket 639): the style of the whole app.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase", deny_unknown_fields)]
pub struct Appearance {
    /// The style's id; empty: the default style. The dashboard knows the styles: an id it does not
    /// know shows as the default style.
    #[serde(skip_serializing_if = "String::is_empty")]
    pub style: String,
    /// Whether the style follows the ship's manufacturer (ticket 645); off by default.
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub by_maker: bool,
    /// The player's own list: a style for each manufacturer, as the game names it. Empty by
    /// default: no manufacturer name is shipped.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub makers: Vec<MakerStyle>,
}

/// A manufacturer and its style.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct MakerStyle {
    pub maker: String,
    pub style: String,
}

/// At most this many manufacturers in the list.
pub const MAX_MAKERS: usize = 32;

/// Whether `id` may name a style: 1 to 32 lowercase letters, digits or dashes.
#[must_use]
pub fn valid_style(id: &str) -> bool {
    (1..=32).contains(&id.len())
        && id
            .bytes()
            .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
}

impl Appearance {
    /// Why it is refused, if it is.
    fn errors(&self) -> Vec<String> {
        let mut errors = Vec::new();
        if !self.style.is_empty() && !valid_style(&self.style) {
            errors.push("appearance.style : identifiant de style invalide".to_owned());
        }
        if self.makers.len() > MAX_MAKERS {
            errors.push(format!(
                "appearance.makers : {MAX_MAKERS} constructeurs au plus"
            ));
        }
        for (i, entry) in self.makers.iter().enumerate() {
            let name = entry.maker.trim();
            if name.is_empty()
                || name.chars().count() > 64
                || name.contains(['<', '>'])
                || name.chars().any(char::is_control)
            {
                errors.push(format!(
                    "appearance.makers.{i}.maker : 1 à 64 caractères, sans balise"
                ));
            }
            if !valid_style(&entry.style) {
                errors.push(format!(
                    "appearance.makers.{i}.style : identifiant de style invalide"
                ));
            }
        }
        errors
    }
}

/// The session values the strip and the panel may show (as the Session widget).
pub const SESSION_ENTRIES: [&str; 9] = [
    "shard",
    "localTime",
    "universeTime",
    "ping",
    "fps",
    "serverFps",
    "vram",
    "playSession",
    "playTotal",
];

/// The blocks of the Session panel that may be hidden (the connection block always shows).
pub const SESSION_BLOCKS: [&str; 4] = ["session", "server", "network", "client"];
/// Blocks the panel no longer has: still accepted in a saved setting, which stays valid.
const RETIRED_BLOCKS: [&str; 1] = ["history"];

/// What the top bar strip and the Session panel show, the same on the PC and the tablet.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase", deny_unknown_fields)]
pub struct SessionDisplay {
    /// The values of the strip, in order; `None`: the default ones.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub strip: Option<Vec<String>>,
    /// Values shown first in the panel, in order; `None`: none.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub panel: Option<Vec<String>>,
    /// Blocks of the panel hidden.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub hide: Vec<String>,
}

impl SessionDisplay {
    /// Why it is refused, if it is: known values and blocks, each once.
    fn errors(&self) -> Vec<String> {
        let mut errors = Vec::new();
        for (name, list) in [("strip", &self.strip), ("panel", &self.panel)] {
            let list = list.as_deref().unwrap_or_default();
            for entry in list {
                if !SESSION_ENTRIES.contains(&entry.as_str()) {
                    errors.push(format!("session.{name} : info inconnue « {entry} »"));
                }
            }
            if (1..list.len()).any(|i| list[..i].contains(&list[i])) {
                errors.push(format!("session.{name} : info en double"));
            }
        }
        for block in &self.hide {
            if !SESSION_BLOCKS.contains(&block.as_str())
                && !RETIRED_BLOCKS.contains(&block.as_str())
            {
                errors.push(format!("session.hide : bloc inconnu « {block} »"));
            }
        }
        if (1..self.hide.len()).any(|i| self.hide[..i].contains(&self.hide[i])) {
            errors.push("session.hide : bloc en double".to_owned());
        }
        errors
    }
}

/// The configuration assistant sees and changes the screen of each view, nothing else.
impl crate::mcp_config::ViewScreens for SettingsStore {
    fn get(&self) -> BTreeMap<String, String> {
        self.public().screens
    }

    fn set(&self, view: &str, screen: Option<&str>) -> Result<(), Vec<String>> {
        self.change(|settings| {
            match screen {
                Some(id) => settings.screens.insert(view.to_owned(), id.to_owned()),
                None => settings.screens.remove(view),
            };
            Ok(())
        })
    }
}

/// A link to a web site, in the dashboard's settings menu. The bridge never opens it: only the
/// browser does, when the player clicks it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Link {
    pub name: String,
    pub url: String,
}

/// At most this many links, names of at most `MAX_LINK_NAME` characters and addresses of at most
/// `MAX_LINK_URL`.
pub const MAX_LINKS: usize = 20;
pub const MAX_LINK_NAME: usize = 40;
pub const MAX_LINK_URL: usize = 300;

/// The links the dashboard offers until the player changes them.
#[must_use]
pub fn default_links() -> Vec<Link> {
    [
        (
            "Roberts Space Industries",
            "https://robertsspaceindustries.com/",
        ),
        (
            "Spectrum",
            "https://robertsspaceindustries.com/spectrum/community/SC",
        ),
        ("Erkul", "https://www.erkul.games/"),
        ("UEX", "https://uexcorp.space/"),
        ("SC Trade Tools", "https://sc-trade.tools/"),
    ]
    .into_iter()
    .map(|(name, url)| Link {
        name: name.to_owned(),
        url: url.to_owned(),
    })
    .collect()
}

/// Why a link is refused, if it is.
fn link_error(link: &Link) -> Option<String> {
    let name = link.name.trim();
    if name.is_empty() || name.chars().count() > MAX_LINK_NAME {
        return Some(format!("lien : un nom de 1 à {MAX_LINK_NAME} caractères"));
    }
    let url = link.url.trim();
    let host = url
        .strip_prefix("https://")
        .map(|rest| rest.split('/').next().unwrap_or_default());
    let valid = url.len() <= MAX_LINK_URL
        && !url
            .chars()
            .any(|c| c.is_whitespace() || c.is_control() || c == '"' || c == '<' || c == '>')
        && host.is_some_and(|host| !host.is_empty() && !host.contains('@'));
    (!valid).then(|| format!("lien {name} : une adresse https:// valide"))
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
    /// The links; left out by the dashboard when it does not change them.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub links: Option<Vec<Link>>,
    /// The language; `None`: automatic.
    #[serde(default)]
    pub language: Option<String>,
    /// The in-game overlay is shown; left out by a dashboard that does not change it.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub overlay: Option<bool>,
    /// The overlay's global shortcuts; left out by a dashboard that does not change them.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub overlay_keys: Option<crate::hotkeys::Keys>,
    /// What the strip and the Session panel show; left out by a dashboard that does not change it.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub session: Option<SessionDisplay>,
    /// How the dashboard and the overlay look; left out by a dashboard that does not change it.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub appearance: Option<Appearance>,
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
            links: Some(self.links.clone().unwrap_or_else(default_links)),
            language: self.language.clone(),
            overlay: Some(self.overlay),
            overlay_keys: Some(self.keys()),
            session: Some(self.session.clone().unwrap_or_default()),
            appearance: Some(self.appearance.clone().unwrap_or_default()),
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
        if let Some(links) = &public.links {
            if links.len() > MAX_LINKS {
                errors.push(format!("liens : {MAX_LINKS} au plus"));
            }
            errors.extend(links.iter().filter_map(link_error));
        }
        if let Some(error) = language_error(public.language.as_deref()) {
            errors.push(error);
        }
        if let Some(keys) = &public.overlay_keys {
            errors.extend(keys.errors());
        }
        if let Some(session) = &public.session {
            errors.extend(session.errors());
        }
        if let Some(appearance) = &public.appearance {
            errors.extend(appearance.errors());
        }
        if !errors.is_empty() {
            return Err(errors);
        }
        if let Some(links) = &public.links {
            let links: Vec<Link> = links
                .iter()
                .map(|link| Link {
                    name: link.name.trim().to_owned(),
                    url: link.url.trim().to_owned(),
                })
                .collect();
            self.links = (links != default_links()).then_some(links);
        }
        self.port = (public.port != DEFAULT_PORT).then_some(public.port);
        self.lan = public.lan;
        self.screens = public.screens.clone();
        self.language.clone_from(&public.language);
        if let Some(overlay) = public.overlay {
            self.overlay = overlay;
        }
        if let Some(keys) = &public.overlay_keys {
            let keys = crate::hotkeys::Keys {
                toggle: keys.toggle.trim().to_owned(),
                edit: keys.edit.trim().to_owned(),
            };
            self.overlay_keys = (keys != crate::hotkeys::Keys::default()).then_some(keys);
        }
        if let Some(session) = &public.session {
            self.session = (*session != SessionDisplay::default()).then(|| session.clone());
        }
        if let Some(appearance) = &public.appearance {
            self.appearance = (*appearance != Appearance::default()).then(|| appearance.clone());
        }
        Ok(())
    }

    /// The overlay's shortcuts: the player's, or the default ones.
    #[must_use]
    pub fn keys(&self) -> crate::hotkeys::Keys {
        self.overlay_keys.clone().unwrap_or_default()
    }

    /// Changes only the language (`None`: automatic).
    ///
    /// # Errors
    /// An unknown language.
    pub fn set_language(&mut self, language: Option<&str>) -> Result<(), Vec<String>> {
        if let Some(error) = language_error(language) {
            return Err(vec![error]);
        }
        self.language = language.map(str::to_owned);
        Ok(())
    }
}

/// Why a language is refused, if it is: only the six of the dashboard, by their code.
fn language_error(language: Option<&str>) -> Option<String> {
    language
        .filter(|code| !crate::i18n::CODES.contains(code))
        .map(|code| {
            format!(
                "langue inconnue : {}",
                code.chars().take(8).collect::<String>()
            )
        })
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

    /// The settings file.
    #[must_use]
    pub fn path(&self) -> &Path {
        self.file.path()
    }

    /// The overlay's shortcuts now.
    #[must_use]
    pub fn keys(&self) -> crate::hotkeys::Keys {
        self.lock().keys()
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
                links: None,
                language: None,
                overlay: None,
                overlay_keys: None,
                session: None,
                appearance: None,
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
            links: None,
            language: None,
            overlay: None,
            overlay_keys: None,
            session: None,
            appearance: None,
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
    fn keeps_the_overlay_unless_told() {
        let mut settings = Settings::default();
        let mut public = settings.public();
        public.overlay = Some(true);
        settings.update(&public).unwrap();
        assert!(settings.overlay);
        public.overlay = None;
        settings.update(&public).unwrap();
        assert!(
            settings.overlay,
            "a dashboard that leaves it out does not change it"
        );
        assert!(
            serde_json::to_string(&settings)
                .unwrap()
                .contains(r#""overlay":true"#)
        );
    }

    #[test]
    fn keeps_the_style() {
        let mut settings = Settings::default();
        let mut public = settings.public();
        assert_eq!(public.appearance, Some(Appearance::default()));
        public.appearance = Some(Appearance {
            style: "glace".to_owned(),
            ..Appearance::default()
        });
        settings.update(&public).unwrap();
        assert_eq!(settings.public().appearance.unwrap().style, "glace");
        public.appearance = None;
        settings.update(&public).unwrap();
        assert_eq!(
            settings.appearance.as_ref().map(|a| a.style.as_str()),
            Some("glace"),
            "left out: unchanged"
        );
        public.appearance = Some(Appearance::default());
        settings.update(&public).unwrap();
        assert_eq!(settings.appearance, None, "the default is not written");
        for bad in ["Glace", "a b", "<x>", &"a".repeat(33)] {
            public.appearance = Some(Appearance {
                style: bad.to_owned(),
                ..Appearance::default()
            });
            assert!(settings.update(&public).is_err(), "{bad}");
        }
        assert!(
            serde_json::from_str::<Appearance>(r#"{"style":"x","other":1}"#).is_err(),
            "unknown keys refused"
        );
    }

    #[test]
    fn keeps_the_styles_of_the_manufacturers() {
        let mut settings = Settings::default();
        let mut public = settings.public();
        let list = vec![MakerStyle {
            maker: "Chantier Démo".to_owned(),
            style: "ambre".to_owned(),
        }];
        public.appearance = Some(Appearance {
            by_maker: true,
            makers: list.clone(),
            ..Appearance::default()
        });
        settings.update(&public).unwrap();
        let kept = settings.public().appearance.unwrap();
        assert!(kept.by_maker);
        assert_eq!(kept.makers, list);
        let json = serde_json::to_value(&kept).unwrap();
        assert_eq!(json["byMaker"], true);
        assert_eq!(json["makers"][0]["maker"], "Chantier Démo");

        for (maker, style) in [("", "ambre"), ("<b>", "ambre"), ("Ok", "Ambre")] {
            public.appearance = Some(Appearance {
                makers: vec![MakerStyle {
                    maker: maker.to_owned(),
                    style: style.to_owned(),
                }],
                ..Appearance::default()
            });
            assert!(settings.update(&public).is_err(), "{maker} {style}");
        }
        public.appearance = Some(Appearance {
            makers: vec![list[0].clone(); MAX_MAKERS + 1],
            ..Appearance::default()
        });
        assert!(settings.update(&public).is_err(), "too many");
    }

    #[test]
    fn keeps_the_overlay_shortcuts() {
        let mut settings = Settings::default();
        let mut public = settings.public();
        assert_eq!(public.overlay_keys, Some(crate::hotkeys::Keys::default()));
        public.overlay_keys = Some(crate::hotkeys::Keys {
            toggle: " Alt+O ".to_owned(),
            edit: "Ctrl+Shift+F11".to_owned(),
        });
        settings.update(&public).unwrap();
        assert_eq!(settings.keys().toggle, "Alt+O");
        public.overlay_keys = None;
        settings.update(&public).unwrap();
        assert_eq!(settings.keys().toggle, "Alt+O", "left out: unchanged");
        public.overlay_keys = Some(crate::hotkeys::Keys::default());
        settings.update(&public).unwrap();
        assert_eq!(
            settings.overlay_keys, None,
            "the default ones are not written"
        );
        public.overlay_keys = Some(crate::hotkeys::Keys {
            toggle: "O".to_owned(),
            edit: "O".to_owned(),
        });
        assert!(settings.update(&public).is_err());
    }

    #[test]
    fn keeps_what_the_strip_and_the_panel_show() {
        let mut settings = Settings::default();
        let mut public = settings.public();
        assert_eq!(public.session, Some(SessionDisplay::default()));
        let chosen = SessionDisplay {
            strip: Some(vec!["fps".into(), "shard".into()]),
            panel: Some(vec![]),
            hide: vec!["history".into()],
        };
        public.session = Some(chosen.clone());
        settings.update(&public).unwrap();
        assert_eq!(settings.public().session, Some(chosen.clone()));
        public.session = None;
        settings.update(&public).unwrap();
        assert_eq!(settings.session, Some(chosen), "left out: unchanged");
        public.session = Some(SessionDisplay::default());
        settings.update(&public).unwrap();
        assert_eq!(settings.session, None, "the default is not written");
        for bad in [
            SessionDisplay {
                strip: Some(vec!["fps".into(), "fps".into()]),
                ..SessionDisplay::default()
            },
            SessionDisplay {
                panel: Some(vec!["password".into()]),
                ..SessionDisplay::default()
            },
            SessionDisplay {
                hide: vec!["telemetry".into()],
                ..SessionDisplay::default()
            },
        ] {
            public.session = Some(bad);
            assert!(settings.update(&public).is_err());
        }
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
                links: None,
                language: None,
                overlay: None,
                overlay_keys: None,
                session: None,
                appearance: None,
            })
            .unwrap();
        assert_eq!(
            serde_json::to_string(&settings).unwrap(),
            r#"{"lan":false,"screens":{}}"#
        );
    }

    #[test]
    fn keeps_the_links_checked_and_the_default_list_unwritten() {
        let mut settings = Settings::default();
        assert_eq!(settings.public().links, Some(default_links()));
        let with = |links: Vec<Link>| Public {
            port: DEFAULT_PORT,
            lan: false,
            screens: BTreeMap::new(),
            passphrase_saved: false,
            links: Some(links),
            language: None,
            overlay: None,
            overlay_keys: None,
            session: None,
            appearance: None,
        };
        let link = |name: &str, url: &str| Link {
            name: name.to_owned(),
            url: url.to_owned(),
        };
        settings
            .update(&with(vec![link(" Wiki ", "https://starcitizen.tools/ ")]))
            .unwrap();
        assert_eq!(
            settings.public().links,
            Some(vec![link("Wiki", "https://starcitizen.tools/")])
        );
        // Left out: kept.
        let mut kept = with(vec![]);
        kept.links = None;
        settings.update(&kept).unwrap();
        assert_eq!(settings.links.as_ref().map(Vec::len), Some(1));
        // Back to the defaults: not written.
        settings.update(&with(default_links())).unwrap();
        assert_eq!(settings.links, None);
        for bad in [
            link("", "https://a.example/"),
            link("Site", "http://a.example/"),
            link("Site", "javascript:alert(1)"),
            link("Site", "https://"),
            link("Site", "https://user@a.example/"),
            link("Site", "https://a.example/\" onclick=\"x"),
            link(&"x".repeat(41), "https://a.example/"),
        ] {
            assert!(
                settings.update(&with(vec![bad.clone()])).is_err(),
                "{bad:?}"
            );
        }
        let many = vec![link("Site", "https://a.example/"); MAX_LINKS + 1];
        assert!(settings.update(&with(many)).is_err());
    }

    #[test]
    fn keeps_one_of_the_six_languages_or_none() {
        let mut settings = Settings::default();
        assert_eq!(settings.public().language, None);
        settings.set_language(Some("de")).unwrap();
        assert_eq!(settings.public().language.as_deref(), Some("de"));
        assert!(settings.set_language(Some("nl")).is_err());
        assert!(settings.set_language(Some("de-DE")).is_err());
        assert_eq!(settings.language.as_deref(), Some("de"));
        let mut public = settings.public();
        public.language = Some("xx".into());
        assert!(settings.update(&public).is_err());
        public.language = None;
        settings.update(&public).unwrap();
        assert_eq!(settings.language, None);
        let text = serde_json::to_string(&settings).unwrap();
        assert!(!text.contains("language"), "{text}");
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
