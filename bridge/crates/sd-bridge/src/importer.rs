//! Import of a file made by "Export my data" (ticket 492). The file is not trusted: its size is
//! limited, every part is checked before anything is written, a newer format is refused, unknown
//! fields are left out and reported. An import never changes the port, the local network nor the
//! passphrase. The state before the import is saved first (same format), and can be put back.

use std::collections::BTreeSet;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};

use crate::export::{Export, FORMAT, SCHEMA_VERSION};

/// The largest file taken (a long history with its periods in game stays far below).
pub const MAX_BYTES: usize = 8 * 1024 * 1024;
/// Screens in one file, at most.
const MAX_SCREENS: usize = 200;
/// Backups kept before imports, the oldest deleted first.
const MAX_BACKUPS: usize = 10;
/// A session longer than this is refused (two days).
const MAX_SESSION_MS: u64 = 48 * 3_600_000;
/// Dates taken: 2000 to 2100, UTC ms.
const DATES: std::ops::RangeInclusive<i64> = 946_684_800_000..=4_102_444_800_000;

const TOP: &[&str] = &[
    "format",
    "schemaVersion",
    "appVersion",
    "exportedAtMs",
    "settings",
    "screens",
    "overlay",
    "playTime",
];
const SETTINGS: &[&str] = &[
    "port",
    "lan",
    "screens",
    "links",
    "language",
    "overlay",
    "overlayKeys",
    "session",
    "appearance",
];
const PLAY: &[&str] = &[
    "startSeconds",
    "measuredMs",
    "importedMs",
    "syncFromMs",
    "sessions",
];
const SESSION: &[&str] = &[
    "startMs", "ms", "shard", "imported", "launchMs", "addedMs", "hidden", "spans",
];

/// A file read and checked: nothing written yet.
#[derive(Debug, Clone)]
pub struct Parsed {
    pub app_version: Option<String>,
    pub exported_at_ms: Option<i64>,
    pub settings: Option<FileSettings>,
    pub screens: Option<Vec<Value>>,
    /// `Some(None)`: the default overlay.
    pub overlay: Option<Option<Value>>,
    pub play_time: Option<FilePlayTime>,
    /// Fields of the file left out, by their path.
    pub ignored: Vec<String>,
}

/// The settings of a file: what an import may change.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FileSettings {
    #[serde(default)]
    pub port: Option<u16>,
    #[serde(default)]
    pub lan: Option<bool>,
    #[serde(default)]
    pub screens: std::collections::BTreeMap<String, String>,
    #[serde(default)]
    pub links: Option<Vec<crate::settings::Link>>,
    #[serde(default)]
    pub language: Option<String>,
    #[serde(default)]
    pub overlay: Option<bool>,
    #[serde(default)]
    pub overlay_keys: Option<crate::hotkeys::Keys>,
    #[serde(default)]
    pub session: Option<crate::settings::SessionDisplay>,
    #[serde(default)]
    pub appearance: Option<crate::settings::Appearance>,
}

/// The play time of a file.
pub type FilePlayTime = crate::playtime::PlayTotals;

/// Leaves out the fields not in `known`, and reports them under `path`.
fn keep_known(
    object: &mut Map<String, Value>,
    known: &[&str],
    path: &str,
    ignored: &mut BTreeSet<String>,
) {
    let unknown: Vec<String> = object
        .keys()
        .filter(|key| !known.contains(&key.as_str()))
        .cloned()
        .collect();
    for key in unknown {
        object.remove(&key);
        let key: String = key.chars().filter(|c| !c.is_control()).take(40).collect();
        ignored.insert(format!("{path}{key}"));
    }
}

/// Reads a file of "Export my data" (its size is limited by the request), and checks all of it.
///
/// # Errors
/// The reasons, in French.
pub fn parse_value(value: Value) -> Result<Parsed, Vec<String>> {
    let Value::Object(mut top) = value else {
        return Err(vec![
            "ce fichier n'est pas un export StarDashboard".to_owned(),
        ]);
    };
    if top.get("format").and_then(Value::as_str) != Some(FORMAT) {
        return Err(vec![
            "ce fichier n'est pas un export StarDashboard".to_owned(),
        ]);
    }
    match top.get("schemaVersion").and_then(Value::as_u64) {
        Some(v) if v == u64::from(SCHEMA_VERSION) => {}
        Some(v) if v > u64::from(SCHEMA_VERSION) => {
            return Err(vec![format!(
                "fichier fait par une version plus récente de StarDashboard (format {v}) : mettez StarDashboard à jour pour l'importer"
            )]);
        }
        _ => return Err(vec!["version du fichier invalide".to_owned()]),
    }
    let mut ignored = BTreeSet::new();
    keep_known(&mut top, TOP, "", &mut ignored);
    let mut errors = Vec::new();

    let settings = match top.remove("settings") {
        None | Some(Value::Null) => None,
        Some(Value::Object(mut object)) => {
            keep_known(&mut object, SETTINGS, "settings.", &mut ignored);
            match serde_json::from_value::<FileSettings>(Value::Object(object)) {
                Ok(settings) => Some(settings),
                Err(err) => {
                    errors.push(format!("réglages : {err}"));
                    None
                }
            }
        }
        Some(_) => {
            errors.push("réglages : un objet est attendu".to_owned());
            None
        }
    };

    let screens = match top.remove("screens") {
        None | Some(Value::Null) => None,
        Some(Value::Array(list)) if list.len() > MAX_SCREENS => {
            errors.push(format!("écrans : {MAX_SCREENS} au plus"));
            None
        }
        Some(Value::Array(list)) => {
            let mut ids = BTreeSet::new();
            for (i, screen) in list.iter().enumerate() {
                let id = screen.get("id").and_then(Value::as_str).unwrap_or_default();
                if !crate::screens::valid_id(id) {
                    errors.push(format!("écran {}: identifiant invalide", i + 1));
                } else if !ids.insert(id.to_owned()) {
                    errors.push(format!("écran {id} : en double"));
                }
                if let Err(list) = crate::screens::validate(screen) {
                    errors.extend(
                        list.into_iter()
                            .take(5)
                            .map(|e| format!("écran {}: {e}", i + 1)),
                    );
                }
            }
            Some(list)
        }
        Some(_) => {
            errors.push("écrans : une liste est attendue".to_owned());
            None
        }
    };

    let overlay = match top.remove("overlay") {
        None => None,
        Some(Value::Null) => Some(None),
        Some(layout) => {
            if let Err(list) = crate::overlay_store::validate(&layout) {
                errors.extend(list.into_iter().take(5).map(|e| format!("overlay : {e}")));
            }
            Some(Some(layout))
        }
    };

    let play_time = match top.remove("playTime") {
        None | Some(Value::Null) => None,
        Some(Value::Object(mut object)) => {
            keep_known(&mut object, PLAY, "playTime.", &mut ignored);
            if let Some(Value::Array(sessions)) = object.get_mut("sessions") {
                if sessions.len() > crate::playtime::MAX_SESSIONS {
                    errors.push(format!(
                        "temps de jeu : {} sessions au plus",
                        crate::playtime::MAX_SESSIONS
                    ));
                }
                for session in sessions.iter_mut() {
                    if let Value::Object(fields) = session {
                        keep_known(fields, SESSION, "playTime.sessions[].", &mut ignored);
                    }
                }
            }
            match serde_json::from_value::<FilePlayTime>(Value::Object(object)) {
                Ok(play) => {
                    errors.extend(play_errors(&play));
                    Some(play)
                }
                Err(err) => {
                    errors.push(format!("temps de jeu : {err}"));
                    None
                }
            }
        }
        Some(_) => {
            errors.push("temps de jeu : un objet est attendu".to_owned());
            None
        }
    };
    if !errors.is_empty() {
        errors.truncate(20);
        return Err(errors);
    }
    Ok(Parsed {
        app_version: top
            .get("appVersion")
            .and_then(Value::as_str)
            .map(|v| v.chars().take(20).collect()),
        exported_at_ms: top.get("exportedAtMs").and_then(Value::as_i64),
        settings,
        screens,
        overlay,
        play_time,
        ignored: ignored.into_iter().collect(),
    })
}

/// What is wrong in a play time.
fn play_errors(play: &FilePlayTime) -> Vec<String> {
    let mut errors = Vec::new();
    #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
    let max_start = (crate::playtime::MAX_START_HOURS * 3600.0) as u64;
    if play.start_seconds > max_start {
        errors.push("temps de jeu : heures déjà jouées trop grandes".to_owned());
    }
    if play.sync_from_ms.is_some_and(|at| !DATES.contains(&at)) {
        errors.push("temps de jeu : date de remise à zéro invalide".to_owned());
    }
    for (i, session) in play.sessions.iter().enumerate() {
        let n = i + 1;
        let bad = !DATES.contains(&session.start_ms)
            || session.ms > MAX_SESSION_MS
            || session.added_ms > session.ms
            || session.shard.as_ref().is_some_and(|shard| shard.len() > 80)
            || session
                .spans
                .iter()
                .any(|[from, to]| from >= to || !DATES.contains(from) || !DATES.contains(to))
            || session.spans.windows(2).any(|w| w[0][1] > w[1][0]);
        if bad {
            errors.push(format!("temps de jeu : session {n} invalide"));
            if errors.len() >= 5 {
                break;
            }
        }
    }
    errors
}

/// Where the backups before an import go: `backups` next to the settings.
#[must_use]
pub fn backups_dir(settings_file: &Path) -> PathBuf {
    settings_file
        .parent()
        .map_or_else(|| PathBuf::from("backups"), |dir| dir.join("backups"))
}

/// A backup made before an import: the state then, and the screens the import added (to remove
/// them when going back).
#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Backup {
    pub before: Value,
    pub added_screens: Vec<String>,
}

/// Writes a backup in one step; keeps the newest ones only.
///
/// # Errors
/// A write error.
pub fn write_backup(dir: &Path, at_ms: i64, backup: &Backup) -> std::io::Result<PathBuf> {
    std::fs::create_dir_all(dir)?;
    let path = dir.join(format!("before-import-{at_ms}.json"));
    let tmp = path.with_extension("json.tmp");
    std::fs::write(
        &tmp,
        serde_json::to_vec_pretty(backup).map_err(std::io::Error::other)?,
    )?;
    std::fs::rename(&tmp, &path)?;
    let mut all = list_backups(dir);
    while all.len() > MAX_BACKUPS {
        let (_, oldest) = all.remove(0);
        let _ = std::fs::remove_file(oldest);
    }
    Ok(path)
}

/// The backups, oldest first: (date UTC ms, file).
#[must_use]
pub fn list_backups(dir: &Path) -> Vec<(i64, PathBuf)> {
    let mut all: Vec<(i64, PathBuf)> = std::fs::read_dir(dir)
        .map(|entries| {
            entries
                .flatten()
                .filter_map(|entry| {
                    let name = entry.file_name().to_string_lossy().into_owned();
                    let at = name
                        .strip_prefix("before-import-")?
                        .strip_suffix(".json")?
                        .parse()
                        .ok()?;
                    Some((at, entry.path()))
                })
                .collect()
        })
        .unwrap_or_default();
    all.sort();
    all
}

/// The newest backup, read.
#[must_use]
pub fn latest_backup(dir: &Path) -> Option<(i64, PathBuf, Backup)> {
    let (at, path) = list_backups(dir).pop()?;
    let bytes = std::fs::read(&path).ok()?;
    let backup = serde_json::from_slice(&bytes).ok()?;
    Some((at, path, backup))
}

/// The current state, as a file of "Export my data".
#[must_use]
pub fn snapshot(export: &Export) -> Value {
    serde_json::to_value(export).unwrap_or(Value::Null)
}

/// What to import, chosen by the player in the preview.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Choices {
    #[serde(default = "yes")]
    pub settings: bool,
    #[serde(default = "yes")]
    pub screens: bool,
    #[serde(default = "yes")]
    pub overlay: bool,
    #[serde(default = "yes")]
    pub play_time: bool,
    /// The hours typed to keep when the file's differ: `true` the file's.
    #[serde(default)]
    pub start_hours_from_file: bool,
    /// Add the sessions of the file that ended before the reset of the total.
    #[serde(default)]
    pub before_reset: bool,
}

fn yes() -> bool {
    true
}

impl Default for Choices {
    fn default() -> Self {
        Self {
            settings: true,
            screens: true,
            overlay: true,
            play_time: true,
            start_hours_from_file: false,
            before_reset: false,
        }
    }
}

/// A screen, by its id and name.
#[derive(Debug, Clone, Serialize)]
pub struct Named {
    pub id: String,
    pub name: String,
}

fn named(screen: &Value) -> Named {
    let text = |key: &str| {
        screen
            .get(key)
            .and_then(Value::as_str)
            .unwrap_or_default()
            .chars()
            .take(60)
            .collect()
    };
    Named {
        id: text("id"),
        name: text("name"),
    }
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SettingsPreview {
    /// What would change: `language`, `links`, `screens`, `overlay`, `overlayKeys`.
    pub changes: Vec<&'static str>,
    /// In the file, different here, and never imported: `port`, `lan`.
    pub not_imported: Vec<&'static str>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScreensPreview {
    pub added: Vec<Named>,
    pub replaced: Vec<Named>,
    /// Only on this PC: kept.
    pub kept: Vec<Named>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OverlayPreview {
    /// The file has the default overlay.
    pub default: bool,
    pub changes: bool,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlayPreview {
    /// Sessions in the file.
    pub sessions: usize,
    pub merge: crate::playtime::Merge,
    pub total_seconds: u64,
    pub total_after_seconds: u64,
    pub start_hours_file: f64,
    pub start_hours_here: f64,
    /// The reset of the total here (UTC ms), and the file's sessions that ended before it.
    pub sync_from_ms: Option<i64>,
    pub before_reset: usize,
}

/// What an import would do.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Preview {
    pub app_version: Option<String>,
    pub exported_at_ms: Option<i64>,
    pub settings: Option<SettingsPreview>,
    pub screens: Option<ScreensPreview>,
    pub overlay: Option<OverlayPreview>,
    pub play_time: Option<PlayPreview>,
    /// Fields of the file left out.
    pub ignored: Vec<String>,
}

/// The settings a file gives: the port and the local network stay those of this PC.
fn settings_of(file: &FileSettings, here: &crate::settings::Public) -> crate::settings::Public {
    crate::settings::Public {
        port: here.port,
        lan: here.lan,
        screens: file.screens.clone(),
        passphrase_saved: here.passphrase_saved,
        links: file
            .links
            .clone()
            .or_else(|| Some(crate::settings::default_links())),
        language: file.language.clone(),
        overlay: file.overlay.or(here.overlay),
        overlay_keys: file
            .overlay_keys
            .clone()
            .or_else(|| here.overlay_keys.clone()),
        session: file.session.clone().or_else(|| here.session.clone()),
        appearance: file.appearance.clone().or_else(|| here.appearance.clone()),
    }
}

fn settings_preview(file: &FileSettings, here: &crate::settings::Public) -> SettingsPreview {
    let next = settings_of(file, here);
    let mut changes = Vec::new();
    if next.language != here.language {
        changes.push("language");
    }
    if next.links != here.links {
        changes.push("links");
    }
    if next.screens != here.screens {
        changes.push("screens");
    }
    if next.overlay != here.overlay {
        changes.push("overlay");
    }
    if next.overlay_keys != here.overlay_keys {
        changes.push("overlayKeys");
    }
    if next.session != here.session {
        changes.push("session");
    }
    if next.appearance != here.appearance {
        changes.push("appearance");
    }
    let mut not_imported = Vec::new();
    if file.port.is_some_and(|port| port != here.port) {
        not_imported.push("port");
    }
    if file.lan.is_some_and(|lan| lan != here.lan) {
        not_imported.push("lan");
    }
    SettingsPreview {
        changes,
        not_imported,
    }
}

fn local_screens(hub: &crate::hub::Hub) -> Vec<Value> {
    hub.screens
        .as_ref()
        .and_then(|store| store.list().ok())
        .unwrap_or_default()
}

fn start_seconds(file: &FilePlayTime, here: &FilePlayTime, choices: &Choices) -> u64 {
    // Nothing typed here: the file's hours are taken.
    if choices.start_hours_from_file || here.start_seconds == 0 {
        file.start_seconds
    } else {
        here.start_seconds
    }
}

/// What importing `parsed` with `choices` would do: nothing is written.
#[must_use]
pub fn preview(hub: &crate::hub::Hub, parsed: &Parsed, choices: &Choices) -> Preview {
    let here_settings = hub.settings.as_ref().map(|store| store.public());
    let local = local_screens(hub);
    let screens = parsed.screens.as_ref().map(|list| {
        let ids: BTreeSet<&str> = list.iter().filter_map(|s| s.get("id")?.as_str()).collect();
        let here: BTreeSet<&str> = local.iter().filter_map(|s| s.get("id")?.as_str()).collect();
        ScreensPreview {
            added: list
                .iter()
                .filter(|s| {
                    s.get("id")
                        .and_then(Value::as_str)
                        .is_some_and(|id| !here.contains(id))
                })
                .map(named)
                .collect(),
            replaced: list
                .iter()
                .filter(|s| {
                    s.get("id")
                        .and_then(Value::as_str)
                        .is_some_and(|id| here.contains(id))
                })
                .map(named)
                .collect(),
            kept: local
                .iter()
                .filter(|s| {
                    s.get("id")
                        .and_then(Value::as_str)
                        .is_some_and(|id| !ids.contains(id))
                })
                .map(named)
                .collect(),
        }
    });
    let overlay = parsed.overlay.as_ref().map(|layout| {
        let here = hub.overlay_store.as_ref().and_then(|store| store.get());
        OverlayPreview {
            default: layout.is_none(),
            changes: *layout != here,
        }
    });
    let play_time = match (&parsed.play_time, &hub.playtime) {
        (Some(file), Some(store)) => {
            let here = store.totals();
            let start = start_seconds(file, &here, choices);
            let (merge, after) = store.merge_preview(file, start, !choices.before_reset);
            let before_reset = here.sync_from_ms.map_or(0, |from| {
                file.sessions
                    .iter()
                    .filter(|s| s.period().1 <= from)
                    .count()
            });
            #[allow(clippy::cast_precision_loss)]
            Some(PlayPreview {
                sessions: file.sessions.len(),
                merge,
                total_seconds: store.view().total_seconds,
                total_after_seconds: after,
                start_hours_file: file.start_seconds as f64 / 3600.0,
                start_hours_here: here.start_seconds as f64 / 3600.0,
                sync_from_ms: here.sync_from_ms,
                before_reset,
            })
        }
        _ => None,
    };
    Preview {
        app_version: parsed.app_version.clone(),
        exported_at_ms: parsed.exported_at_ms,
        settings: match (&parsed.settings, &here_settings) {
            (Some(file), Some(here)) => Some(settings_preview(file, here)),
            _ => None,
        },
        screens,
        overlay,
        play_time,
        ignored: parsed.ignored.clone(),
    }
}

/// What an import changed, for the side effects (overlay shown, shortcuts).
#[derive(Debug, Default)]
pub struct Applied {
    pub settings: Option<crate::settings::Public>,
    pub screens: usize,
    pub play: Option<crate::playtime::Merge>,
}

/// Writes the parts chosen, after a backup of everything; all or nothing: on a failure, what was
/// already written is put back.
///
/// # Errors
/// The reasons, in French.
pub fn apply(
    hub: &crate::hub::Hub,
    parsed: &Parsed,
    choices: &Choices,
    backups: &Path,
    now_ms: i64,
) -> Result<Applied, Vec<String>> {
    // Everything checked before the first write.
    let here_settings = hub.settings.as_ref().map(|store| store.public());
    let next_settings = match (&parsed.settings, &here_settings, choices.settings) {
        (Some(file), Some(here), true) => {
            let next = settings_of(file, here);
            let mut check = crate::settings::Settings::default();
            check.update(&next)?;
            Some(next)
        }
        _ => None,
    };
    let local: BTreeSet<String> = local_screens(hub)
        .iter()
        .filter_map(|s| Some(s.get("id")?.as_str()?.to_owned()))
        .collect();
    let added_screens: Vec<String> = parsed
        .screens
        .iter()
        .flatten()
        .filter(|_| choices.screens)
        .filter_map(|s| s.get("id")?.as_str().map(str::to_owned))
        .filter(|id| !local.contains(id))
        .collect();
    let backup = Backup {
        before: snapshot(&crate::export::gather(hub, now_ms)),
        added_screens,
    };
    let path = write_backup(backups, now_ms, &backup).map_err(|err| {
        tracing::error!("cannot save the backup before the import: {err}");
        vec!["sauvegarde impossible avant l'import : rien n'a été importé".to_owned()]
    })?;
    tracing::info!(file = %path.file_name().unwrap_or_default().to_string_lossy(), "backup before an import");
    let mut applied = Applied::default();
    let result = (|| -> Result<(), Vec<String>> {
        if let (Some(next), Some(store)) = (&next_settings, &hub.settings) {
            store.change(|settings| settings.update(next))?;
            applied.settings = Some(next.clone());
        }
        if let (Some(list), Some(store), true) = (&parsed.screens, &hub.screens, choices.screens) {
            for screen in list {
                let id = screen.get("id").and_then(Value::as_str).unwrap_or_default();
                store
                    .put(id, screen)
                    .map_err(|err| vec![format!("écran {id} : {}", screen_error(&err))])?;
                applied.screens += 1;
            }
        }
        if let (Some(layout), Some(store), true) =
            (&parsed.overlay, &hub.overlay_store, choices.overlay)
        {
            match layout {
                Some(layout) => store
                    .put(layout)
                    .map_err(|err| vec![format!("overlay : {}", overlay_error(&err))])?,
                None => store
                    .reset()
                    .map_err(|err| vec![format!("overlay : {err}")])?,
            }
        }
        if let (Some(file), Some(store), true) =
            (&parsed.play_time, &hub.playtime, choices.play_time)
        {
            let start = start_seconds(file, &store.totals(), choices);
            applied.play = Some(store.merge(file, start, !choices.before_reset));
        }
        Ok(())
    })();
    match result {
        Ok(()) => Ok(applied),
        Err(errors) => {
            tracing::error!("import failed, the state before is put back");
            if let Err(more) = restore(hub, &backup) {
                tracing::error!(
                    "cannot put back the state before the import: {}",
                    more.join(", ")
                );
            }
            Err(errors)
        }
    }
}

/// Puts back the state saved in `backup`: settings (but the port, the local network and the
/// passphrase), screens (removing those the import added), overlay, play time.
///
/// # Errors
/// The reasons, in French.
pub fn restore(
    hub: &crate::hub::Hub,
    backup: &Backup,
) -> Result<Option<crate::settings::Public>, Vec<String>> {
    let parsed = parse_value(backup.before.clone())?;
    let mut errors = Vec::new();
    let mut settings = None;
    if let (Some(file), Some(store)) = (&parsed.settings, &hub.settings) {
        let next = settings_of(file, &store.public());
        match store.change(|s| s.update(&next)) {
            Ok(()) => settings = Some(next),
            Err(list) => errors.extend(list),
        }
    }
    if let Some(store) = &hub.screens {
        let before: BTreeSet<&str> = parsed
            .screens
            .iter()
            .flatten()
            .filter_map(|s| s.get("id")?.as_str())
            .collect();
        for id in backup
            .added_screens
            .iter()
            .filter(|id| !before.contains(id.as_str()))
        {
            if let Err(err) = store.delete(id)
                && !matches!(err, crate::screens::StoreError::NotFound)
            {
                errors.push(format!("écran {id} : {}", screen_error(&err)));
            }
        }
        for screen in parsed.screens.iter().flatten() {
            let id = screen.get("id").and_then(Value::as_str).unwrap_or_default();
            if let Err(err) = store.put(id, screen) {
                errors.push(format!("écran {id} : {}", screen_error(&err)));
            }
        }
    }
    if let Some(store) = &hub.overlay_store {
        let done = match parsed.overlay.clone().flatten() {
            Some(layout) => store.put(&layout).map_err(|err| overlay_error(&err)),
            None => store.reset().map_err(|err| err.to_string()),
        };
        if let Err(err) = done {
            errors.push(format!("overlay : {err}"));
        }
    }
    if let (Some(saved), Some(store)) = (&parsed.play_time, &hub.playtime) {
        store.restore(saved);
    }
    if errors.is_empty() {
        Ok(settings)
    } else {
        Err(errors)
    }
}

/// Goes back to the state before the last import; that backup is then kept as `undone-….json`.
///
/// # Errors
/// No backup, or the reasons, in French.
pub fn undo(
    hub: &crate::hub::Hub,
    backups: &Path,
) -> Result<Option<crate::settings::Public>, Vec<String>> {
    let Some((at, path, backup)) = latest_backup(backups) else {
        return Err(vec!["aucun import à annuler".to_owned()]);
    };
    let settings = restore(hub, &backup)?;
    let _ = std::fs::rename(&path, backups.join(format!("undone-{at}.json")));
    tracing::info!(at, "import undone");
    Ok(settings)
}

fn screen_error(err: &crate::screens::StoreError) -> String {
    match err {
        crate::screens::StoreError::Invalid(list) => list.join(" ; "),
        crate::screens::StoreError::NotFound => "introuvable".to_owned(),
        crate::screens::StoreError::Full => "trop d'écrans".to_owned(),
        crate::screens::StoreError::Io(_) => "écriture impossible".to_owned(),
    }
}

fn overlay_error(err: &crate::overlay_store::StoreError) -> String {
    match err {
        crate::overlay_store::StoreError::Invalid(list) => list.join(" ; "),
        crate::overlay_store::StoreError::Io(_) => "écriture impossible".to_owned(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use sd_core::protocol::{BridgeStatus, GameStatus, PassphraseSource};
    use serde_json::json;

    const DAY: i64 = 86_400_000;
    const NOW: i64 = 20_000 * DAY;

    /// A bridge with its stores in `dir` (made-up data only).
    fn hub_in(dir: &Path, play: crate::playtime::PlayStore) -> crate::hub::Hub {
        let (_writer, mut hub) = crate::hub::hub(BridgeStatus {
            game: GameStatus::Disconnected,
            last_error: None,
            passphrase: PassphraseSource::Profile {
                channel: "LIVE".to_owned(),
            },
            lan: false,
            demo: false,
            stale: false,
            actions: vec![],
        });
        hub.screens = Some(std::sync::Arc::new(crate::screens::ScreenStore::new(
            dir.join("screens"),
        )));
        let file = crate::settings::SettingsFile::new(dir.join("settings.json"));
        let settings = file.load();
        hub.settings = Some(std::sync::Arc::new(crate::settings::SettingsStore::new(
            file,
            settings,
            (2943, false),
        )));
        hub.overlay_store = Some(std::sync::Arc::new(
            crate::overlay_store::OverlayStore::new(dir.join("overlay.json")),
        ));
        hub.playtime = Some(std::sync::Arc::new(play));
        hub
    }

    fn screen(id: &str, name: &str) -> Value {
        json!({
            "schemaVersion": 1, "id": id, "name": name, "view": "pilot",
            "grid": { "columns": 12, "rows": 8 }, "widgets": []
        })
    }

    fn overlay() -> Value {
        json!({
            "schemaVersion": 1, "name": "Overlay", "hideWhenDisconnected": true,
            "items": [{
                "widget": { "type": "airdata", "x": 0, "y": 0, "w": 1, "h": 1, "title": "Vitesse" },
                "x": 80, "y": 20, "w": 18, "h": 18, "opacity": 0.9, "show": ["pilot"]
            }]
        })
    }

    /// A player's PC with data in every part.
    fn filled(dir: &Path) -> crate::hub::Hub {
        let hub = hub_in(
            dir,
            crate::playtime::PlayStore::open(dir.join("playtime.json")),
        );
        let settings = hub.settings.as_ref().unwrap();
        let mut public = settings.public();
        public.language = Some("de".to_owned());
        public.screens.insert("pilot".to_owned(), "mine".to_owned());
        settings.change(|s| s.update(&public)).unwrap();
        let screens = hub.screens.as_ref().unwrap();
        screens.put("mine", &screen("mine", "Mine")).unwrap();
        screens.put("second", &screen("second", "Second")).unwrap();
        hub.overlay_store.as_ref().unwrap().put(&overlay()).unwrap();
        let demo = crate::playtime::PlayStore::demo(NOW).totals();
        hub.playtime
            .as_ref()
            .unwrap()
            .merge(&demo, demo.start_seconds, false);
        hub
    }

    fn exported(hub: &crate::hub::Hub) -> Value {
        let mut value = snapshot(&crate::export::gather(hub, NOW));
        // Screens in a fixed order: the store lists them by date.
        if let Some(list) = value["screens"].as_array_mut() {
            list.sort_by_key(|s| s["id"].as_str().unwrap_or_default().to_owned());
        }
        value
    }

    #[test]
    fn export_then_import_on_an_empty_pc_gives_the_same_state_and_twice_changes_nothing() {
        let (a, b) = (tempfile::tempdir().unwrap(), tempfile::tempdir().unwrap());
        let from = filled(a.path());
        let file = exported(&from);
        let to = hub_in(
            b.path(),
            crate::playtime::PlayStore::open(b.path().join("playtime.json")),
        );
        let parsed = parse_value(file.clone()).unwrap();
        assert!(parsed.ignored.is_empty());
        let first = preview(&to, &parsed, &Choices::default());
        assert_eq!(first.screens.as_ref().unwrap().added.len(), 2);
        assert!(
            first
                .settings
                .as_ref()
                .unwrap()
                .changes
                .contains(&"language")
        );
        apply(
            &to,
            &parsed,
            &Choices::default(),
            &b.path().join("backups"),
            NOW,
        )
        .unwrap();
        assert_eq!(exported(&to), file);
        // Once more: nothing more.
        let again = preview(&to, &parsed, &Choices::default());
        let play = again.play_time.unwrap();
        assert_eq!((play.merge.new_sessions, play.merge.added_ms), (0, 0));
        assert_eq!(play.total_seconds, play.total_after_seconds);
        apply(
            &to,
            &parsed,
            &Choices::default(),
            &b.path().join("backups"),
            NOW + 1,
        )
        .unwrap();
        assert_eq!(exported(&to), file);
    }

    #[test]
    fn hours_are_only_added_without_counting_a_session_twice() {
        let (a, b) = (tempfile::tempdir().unwrap(), tempfile::tempdir().unwrap());
        let file = exported(&filled(a.path()));
        let parsed = parse_value(file).unwrap();
        let sessions = parsed.play_time.as_ref().unwrap().sessions.clone();
        // This PC knows the last session of the file, shorter, and one of its own.
        let here = crate::playtime::PlayStore::open(b.path().join("playtime.json"));
        let mut known = sessions.last().unwrap().clone();
        let full = known.ms;
        known.ms /= 2;
        known.spans.truncate(1);
        let own = crate::playtime::Session {
            start_ms: NOW + DAY,
            ms: 3_600_000,
            spans: vec![[NOW + DAY, NOW + DAY + 3_600_000]],
            ..known.clone()
        };
        let mine = crate::playtime::PlayTotals {
            start_seconds: 50 * 3600,
            measured_ms: known.ms + own.ms,
            imported_ms: 0,
            sync_from_ms: None,
            sessions: vec![known, own],
        };
        here.merge(&mine, mine.start_seconds, false);
        let to = hub_in(b.path(), here);
        let before = to.playtime.as_ref().unwrap().view().total_seconds;
        // The hours typed differ: this PC's are kept unless the file's are chosen.
        let p = preview(&to, &parsed, &Choices::default())
            .play_time
            .unwrap();
        assert!(
            (p.start_hours_here - 50.0).abs() < 1e-9 && (p.start_hours_file - 120.0).abs() < 1e-9
        );
        assert_eq!(p.merge.new_sessions, sessions.len() - 1);
        assert_eq!(p.merge.completed, 1);
        let added: u64 = sessions[..sessions.len() - 1]
            .iter()
            .map(|s| s.ms)
            .sum::<u64>()
            + (full - full / 2);
        assert_eq!(p.merge.added_ms, added);
        apply(
            &to,
            &parsed,
            &Choices::default(),
            &b.path().join("backups"),
            NOW,
        )
        .unwrap();
        let after = to.playtime.as_ref().unwrap();
        assert_eq!(after.view().total_seconds, before + added / 1000);
        assert_eq!(after.totals().sessions.len(), sessions.len() + 1);
        assert_eq!(after.totals().start_seconds, 50 * 3600);
        let total = after.view().total_seconds;
        apply(
            &to,
            &parsed,
            &Choices::default(),
            &b.path().join("backups"),
            NOW + 1,
        )
        .unwrap();
        assert_eq!(to.playtime.as_ref().unwrap().view().total_seconds, total);
        let file_hours = Choices {
            start_hours_from_file: true,
            ..Choices::default()
        };
        apply(
            &to,
            &parsed,
            &file_hours,
            &b.path().join("backups"),
            NOW + 2,
        )
        .unwrap();
        assert_eq!(
            to.playtime.as_ref().unwrap().totals().start_seconds,
            120 * 3600
        );
    }

    #[test]
    fn the_reset_of_the_total_here_leaves_out_older_sessions_unless_chosen() {
        let (a, b) = (tempfile::tempdir().unwrap(), tempfile::tempdir().unwrap());
        let parsed = parse_value(exported(&filled(a.path()))).unwrap();
        let here = crate::playtime::PlayStore::open(b.path().join("playtime.json"));
        let one = crate::playtime::Session {
            start_ms: NOW + DAY,
            ms: 60_000,
            shard: None,
            imported: false,
            launch_ms: None,
            added_ms: 0,
            hidden: false,
            spans: vec![],
        };
        here.merge(
            &crate::playtime::PlayTotals {
                start_seconds: 0,
                measured_ms: 60_000,
                imported_ms: 0,
                sync_from_ms: Some(NOW),
                sessions: vec![one],
            },
            0,
            false,
        );
        let to = hub_in(b.path(), here);
        let p = preview(&to, &parsed, &Choices::default())
            .play_time
            .unwrap();
        assert_eq!(p.before_reset, p.sessions);
        assert_eq!(p.merge.skipped_before_reset, p.sessions);
        assert_eq!(p.merge.new_sessions, 0);
        let p = preview(
            &to,
            &parsed,
            &Choices {
                before_reset: true,
                ..Choices::default()
            },
        )
        .play_time
        .unwrap();
        assert_eq!(p.merge.new_sessions, p.sessions);
    }

    #[test]
    fn never_imports_the_port_the_local_network_nor_the_passphrase() {
        let dir = tempfile::tempdir().unwrap();
        let to = hub_in(dir.path(), crate::playtime::PlayStore::in_memory());
        to.settings
            .as_ref()
            .unwrap()
            .change(|s| {
                s.passphrase = Some("SEALED".to_owned());
                Ok(())
            })
            .unwrap();
        let file = json!({
            "format": FORMAT, "schemaVersion": 1,
            "settings": { "port": 9999, "lan": true, "screens": {}, "language": "it", "passphrase": "x", "passphraseSaved": false }
        });
        let parsed = parse_value(file).unwrap();
        assert_eq!(
            parsed.ignored,
            vec!["settings.passphrase", "settings.passphraseSaved"]
        );
        let p = preview(&to, &parsed, &Choices::default());
        assert_eq!(p.settings.unwrap().not_imported, vec!["port", "lan"]);
        apply(
            &to,
            &parsed,
            &Choices::default(),
            &dir.path().join("backups"),
            NOW,
        )
        .unwrap();
        let public = to.settings.as_ref().unwrap().public();
        assert_eq!(
            (public.port, public.lan, public.passphrase_saved),
            (2943, false, true)
        );
        assert_eq!(public.language.as_deref(), Some("it"));
        // The backup holds no passphrase either.
        let (_, path, _) = latest_backup(&dir.path().join("backups")).unwrap();
        assert!(!std::fs::read_to_string(path).unwrap().contains("SEALED"));
    }

    #[test]
    fn refuses_what_is_not_an_export_or_is_broken_and_reports_unknown_fields() {
        let refused = |file: Value| parse_value(file).unwrap_err().join(" | ");
        assert!(refused(json!([1])).contains("pas un export"));
        assert!(
            refused(json!({ "format": "other", "schemaVersion": 1 })).contains("pas un export")
        );
        assert!(
            refused(json!({ "format": FORMAT, "schemaVersion": 2 }))
                .contains("mettez StarDashboard à jour")
        );
        assert!(
            refused(
                json!({ "format": FORMAT, "schemaVersion": 1, "screens": [screen("../x", "X")] })
            )
            .contains("identifiant invalide")
        );
        assert!(refused(json!({ "format": FORMAT, "schemaVersion": 1, "screens": [screen("a", "A"), screen("a", "B")] })).contains("en double"));
        assert!(refused(json!({ "format": FORMAT, "schemaVersion": 1, "screens": [screen("a", "<img src=x onerror=alert(1)>")] })).contains("écran 1"));
        assert!(
            refused(
                json!({ "format": FORMAT, "schemaVersion": 1, "overlay": { "schemaVersion": 1 } })
            )
            .contains("overlay")
        );
        assert!(refused(json!({ "format": FORMAT, "schemaVersion": 1, "playTime": { "sessions": [{ "startMs": 1, "ms": 10 }] } })).contains("session 1"));
        assert!(refused(json!({ "format": FORMAT, "schemaVersion": 1, "playTime": { "sessions": [{ "startMs": NOW, "ms": 10, "spans": [[NOW + 5, NOW]] }] } })).contains("session 1"));
        let parsed = parse_value(json!({
            "format": FORMAT, "schemaVersion": 1, "extra": 1,
            "playTime": { "sessions": [{ "startMs": NOW, "ms": 10, "note": "x" }], "more": true }
        }))
        .unwrap();
        assert_eq!(
            parsed.ignored,
            vec!["extra", "playTime.more", "playTime.sessions[].note"]
        );
    }

    #[test]
    fn keeps_the_screens_only_on_this_pc_and_undo_puts_everything_back() {
        let (a, b) = (tempfile::tempdir().unwrap(), tempfile::tempdir().unwrap());
        let parsed = parse_value(exported(&filled(a.path()))).unwrap();
        let to = hub_in(
            b.path(),
            crate::playtime::PlayStore::open(b.path().join("playtime.json")),
        );
        let screens = to.screens.as_ref().unwrap();
        screens.put("local", &screen("local", "Local")).unwrap();
        screens.put("mine", &screen("mine", "Old")).unwrap();
        let before = exported(&to);
        let p = preview(&to, &parsed, &Choices::default()).screens.unwrap();
        assert_eq!(
            p.kept.iter().map(|s| s.id.as_str()).collect::<Vec<_>>(),
            ["local"]
        );
        assert_eq!(
            p.replaced
                .iter()
                .map(|s| s.name.as_str())
                .collect::<Vec<_>>(),
            ["Mine"]
        );
        assert_eq!(
            p.added.iter().map(|s| s.id.as_str()).collect::<Vec<_>>(),
            ["second"]
        );
        let backups = b.path().join("backups");
        apply(&to, &parsed, &Choices::default(), &backups, NOW).unwrap();
        assert_eq!(screens.list().unwrap().len(), 3);
        assert!(latest_backup(&backups).is_some());
        undo(&to, &backups).unwrap();
        assert_eq!(exported(&to), before);
        assert!(latest_backup(&backups).is_none());
        assert!(undo(&to, &backups).is_err());
    }

    #[test]
    fn only_the_parts_chosen_are_imported() {
        let (a, b) = (tempfile::tempdir().unwrap(), tempfile::tempdir().unwrap());
        let parsed = parse_value(exported(&filled(a.path()))).unwrap();
        let to = hub_in(b.path(), crate::playtime::PlayStore::in_memory());
        let only_screens = Choices {
            settings: false,
            overlay: false,
            play_time: false,
            ..Choices::default()
        };
        apply(&to, &parsed, &only_screens, &b.path().join("backups"), NOW).unwrap();
        assert_eq!(to.screens.as_ref().unwrap().list().unwrap().len(), 2);
        assert_eq!(to.settings.as_ref().unwrap().public().language, None);
        assert!(to.overlay_store.as_ref().unwrap().get().is_none());
        assert!(to.playtime.as_ref().unwrap().totals().sessions.is_empty());
    }

    #[test]
    fn a_failure_on_the_way_puts_back_what_was_written() {
        let (a, b) = (tempfile::tempdir().unwrap(), tempfile::tempdir().unwrap());
        let parsed = parse_value(exported(&filled(a.path()))).unwrap();
        let to = hub_in(b.path(), crate::playtime::PlayStore::in_memory());
        // The screens folder is a file: the screens cannot be written, after the settings were.
        std::fs::write(b.path().join("screens"), "not a folder").unwrap();
        let errors = apply(
            &to,
            &parsed,
            &Choices::default(),
            &b.path().join("backups"),
            NOW,
        )
        .unwrap_err();
        assert!(errors.join(" ").contains("écran"), "{errors:?}");
        assert_eq!(to.settings.as_ref().unwrap().public().language, None);
        assert!(to.overlay_store.as_ref().unwrap().get().is_none());
        assert!(to.playtime.as_ref().unwrap().totals().sessions.is_empty());
    }
}
