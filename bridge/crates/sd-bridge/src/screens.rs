//! The player's screens, one JSON file each in `%APPDATA%\StarDashboard\screens\`. The default
//! screens are built into the web app and never written here: a player screen is saved apart, so
//! an update never overwrites it.
//!
//! Every screen is checked before it is written: its structure (strict, like the web app's Zod
//! schema, which checks the details), its size, and no text that could be markup.

use std::collections::BTreeMap;
use std::path::{Path, PathBuf};
use std::time::SystemTime;

use serde::Deserialize;
use serde_json::{Map, Value};

/// Version of the screen format the bridge stores (`schemaVersion`).
pub const SCHEMA_VERSION: u64 = 1;
/// Largest screen file accepted.
pub const MAX_BYTES: usize = 64 * 1024;
/// At most this many player screens.
pub const MAX_SCREENS: usize = 200;

const MAX_GRID: u64 = 24;
const MAX_WIDGETS: usize = 64;
const MAX_DEPTH: usize = 8;

/// The widget types of the format (`schemas/screen.schema.json`).
pub const WIDGET_TYPES: [&str; 31] = [
    "vitals",
    "biometrics",
    "ship",
    "power",
    "journal",
    "fuel",
    "airdata",
    "attitude",
    "pilot",
    "powercontrols",
    "flight",
    "helmet",
    "defense",
    "conditions",
    "readout",
    "bar",
    "ring",
    "tape",
    "compass",
    "vario",
    "gmeter",
    "lamps",
    "shields",
    "weapons",
    "location",
    "contract",
    "quantum",
    "curve",
    "switches",
    "actions",
    "session",
];

const VIEWS: [&str; 4] = ["on_foot", "pilot", "crew", "mining"];

const THEME_COLORS: [&str; 13] = [
    "accent",
    "ok",
    "warning",
    "danger",
    "critical",
    "background",
    "glow",
    "panel",
    "panelBottom",
    "line",
    "text",
    "label",
    "dim",
];

#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
struct Doc {
    schema_version: Value,
    id: String,
    name: String,
    view: Option<String>,
    theme: Option<BTreeMap<String, String>>,
    grid: Grid,
    widgets: Vec<Map<String, Value>>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Grid {
    columns: u64,
    rows: u64,
}

/// Whether `id` is a valid screen identifier: it is also the file name.
#[must_use]
pub fn valid_id(id: &str) -> bool {
    let bytes = id.as_bytes();
    (1..=48).contains(&bytes.len())
        && (bytes[0].is_ascii_lowercase() || bytes[0].is_ascii_digit())
        && bytes
            .iter()
            .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || *b == b'-')
}

fn hex_color(value: &str) -> bool {
    let digits = value.strip_prefix('#').unwrap_or_default();
    matches!(digits.len(), 3 | 6 | 8) && digits.bytes().all(|b| b.is_ascii_hexdigit())
}

/// Text anywhere in the screen: no markup, no control character, not too deep.
pub(crate) fn check_text(value: &Value, path: &str, depth: usize, errors: &mut Vec<String>) {
    if depth > MAX_DEPTH {
        errors.push(format!("{path} : imbrication trop profonde"));
        return;
    }
    match value {
        Value::String(text) => {
            if text.contains(['<', '>']) || text.chars().any(char::is_control) {
                errors.push(format!(
                    "{path} : texte refusé (balises ou caractères de contrôle)"
                ));
            }
        }
        Value::Array(items) => {
            for (i, item) in items.iter().enumerate() {
                check_text(item, &format!("{path}.{i}"), depth + 1, errors);
            }
        }
        Value::Object(map) => {
            for (key, item) in map {
                if key.contains(['<', '>']) || key.chars().any(char::is_control) {
                    errors.push(format!("{path} : clé refusée"));
                }
                check_text(item, &format!("{path}.{key}"), depth + 1, errors);
            }
        }
        _ => {}
    }
}

fn int(widget: &Map<String, Value>, key: &str) -> Option<u64> {
    widget.get(key).and_then(Value::as_u64)
}

/// Checks a screen. The errors are in French, at most 20.
///
/// # Errors
/// The reasons the screen is refused.
pub fn validate(value: &Value) -> Result<(), Vec<String>> {
    let mut errors = Vec::new();
    check_text(value, "(écran)", 0, &mut errors);
    let doc: Doc = match serde_json::from_value(value.clone()) {
        Ok(doc) => doc,
        Err(err) => {
            errors.push(format!("structure invalide : {err}"));
            return Err(errors);
        }
    };
    if doc.schema_version.as_u64() != Some(SCHEMA_VERSION) {
        errors.push(format!("schemaVersion : version {SCHEMA_VERSION} attendue"));
    }
    if !valid_id(&doc.id) {
        errors.push("id : lettres minuscules, chiffres et tirets, 48 au plus".into());
    }
    if doc.name.is_empty() || doc.name.chars().count() > 40 {
        errors.push("name : 1 à 40 caractères".into());
    }
    if let Some(view) = &doc.view
        && !VIEWS.contains(&view.as_str())
    {
        errors.push(format!("view : vue inconnue « {view} »"));
    }
    for (name, color) in doc.theme.iter().flatten() {
        if !THEME_COLORS.contains(&name.as_str()) {
            errors.push(format!("theme.{name} : couleur inconnue"));
        } else if !hex_color(color) {
            errors.push(format!("theme.{name} : couleur hexadécimale attendue"));
        }
    }
    let (columns, rows) = (doc.grid.columns, doc.grid.rows);
    if !(1..=MAX_GRID).contains(&columns) || !(1..=MAX_GRID).contains(&rows) {
        errors.push(format!("grid : 1 à {MAX_GRID} colonnes et lignes"));
    }
    if doc.widgets.len() > MAX_WIDGETS {
        errors.push(format!("widgets : {MAX_WIDGETS} au plus"));
    }
    for (i, widget) in doc.widgets.iter().enumerate() {
        let kind = widget
            .get("type")
            .and_then(Value::as_str)
            .unwrap_or_default();
        if !WIDGET_TYPES.contains(&kind) {
            errors.push(format!("widgets.{i}.type : widget inconnu « {kind} »"));
        }
        match (
            int(widget, "x"),
            int(widget, "y"),
            int(widget, "w"),
            int(widget, "h"),
        ) {
            (Some(x), Some(y), Some(w), Some(h)) if w >= 1 && h >= 1 => {
                if x + w > columns || y + h > rows {
                    errors.push(format!("widgets.{i} : le widget dépasse de la grille"));
                }
            }
            _ => errors.push(format!(
                "widgets.{i} : position x, y, w, h entière attendue"
            )),
        }
    }
    errors.truncate(20);
    if errors.is_empty() {
        Ok(())
    } else {
        Err(errors)
    }
}

/// Why a store operation failed.
#[derive(Debug)]
pub enum StoreError {
    Invalid(Vec<String>),
    NotFound,
    Full,
    Io(std::io::Error),
}

impl From<std::io::Error> for StoreError {
    fn from(err: std::io::Error) -> Self {
        Self::Io(err)
    }
}

/// The folder of the player's screens.
#[derive(Debug, Clone)]
pub struct ScreenStore {
    dir: PathBuf,
}

impl ScreenStore {
    #[must_use]
    pub fn new(dir: PathBuf) -> Self {
        Self { dir }
    }

    #[must_use]
    pub fn dir(&self) -> &Path {
        &self.dir
    }

    /// The default folder: `%APPDATA%\StarDashboard\screens` (else `$XDG_CONFIG_HOME` or
    /// `~/.config` on other systems, for development).
    #[must_use]
    pub fn default_dir() -> PathBuf {
        let base = std::env::var_os("APPDATA")
            .or_else(|| std::env::var_os("XDG_CONFIG_HOME"))
            .map(PathBuf::from)
            .or_else(|| std::env::var_os("HOME").map(|home| PathBuf::from(home).join(".config")))
            .unwrap_or_else(|| PathBuf::from("."));
        base.join("StarDashboard").join("screens")
    }

    fn path(&self, id: &str) -> PathBuf {
        self.dir.join(format!("{id}.json"))
    }

    /// Every stored screen, most recently saved first, as stored (the web app validates them
    /// again and sets aside the ones that no longer pass). Unreadable files are skipped.
    ///
    /// # Errors
    /// When the folder exists but cannot be read.
    pub fn list(&self) -> std::io::Result<Vec<Value>> {
        let entries = match std::fs::read_dir(&self.dir) {
            Ok(entries) => entries,
            Err(err) if err.kind() == std::io::ErrorKind::NotFound => return Ok(vec![]),
            Err(err) => return Err(err),
        };
        let mut screens: Vec<(SystemTime, Value)> = Vec::new();
        for entry in entries.flatten() {
            let path = entry.path();
            let id = path
                .file_stem()
                .and_then(|s| s.to_str())
                .unwrap_or_default();
            if path.extension().is_none_or(|ext| ext != "json") || !valid_id(id) {
                continue;
            }
            let Ok(meta) = entry.metadata() else { continue };
            if meta.len() > MAX_BYTES as u64 {
                tracing::warn!(file = %path.display(), "screen file too big, skipped");
                continue;
            }
            match std::fs::read(&path).map(|bytes| serde_json::from_slice::<Value>(&bytes)) {
                Ok(Ok(value)) => {
                    screens.push((meta.modified().unwrap_or(SystemTime::UNIX_EPOCH), value))
                }
                _ => tracing::warn!(file = %path.display(), "unreadable screen file, skipped"),
            }
        }
        screens.sort_by(|a, b| b.0.cmp(&a.0));
        Ok(screens.into_iter().map(|(_, value)| value).collect())
    }

    /// Writes a screen under `id`, after checking it. The file is replaced in one step.
    ///
    /// # Errors
    /// An invalid screen, an `id` that differs from the screen's, too many screens, or a write
    /// error.
    pub fn put(&self, id: &str, screen: &Value) -> Result<(), StoreError> {
        validate(screen).map_err(StoreError::Invalid)?;
        if screen.get("id").and_then(Value::as_str) != Some(id) {
            return Err(StoreError::Invalid(vec![
                "id : différent de l'adresse de l'écran".into(),
            ]));
        }
        let path = self.path(id);
        if !path.exists() && self.list()?.len() >= MAX_SCREENS {
            return Err(StoreError::Full);
        }
        let bytes = serde_json::to_vec_pretty(screen).map_err(std::io::Error::other)?;
        if bytes.len() > MAX_BYTES {
            return Err(StoreError::Invalid(vec![format!(
                "écran trop gros ({} Kio au plus)",
                MAX_BYTES / 1024
            )]));
        }
        std::fs::create_dir_all(&self.dir)?;
        let tmp = self.dir.join(format!(".{id}.json.tmp"));
        std::fs::write(&tmp, bytes)?;
        std::fs::rename(&tmp, &path)?;
        Ok(())
    }

    /// Deletes the screen `id`.
    ///
    /// # Errors
    /// `NotFound` when there is none, or a file system error.
    pub fn delete(&self, id: &str) -> Result<(), StoreError> {
        if !valid_id(id) {
            return Err(StoreError::NotFound);
        }
        match std::fs::remove_file(self.path(id)) {
            Ok(()) => Ok(()),
            Err(err) if err.kind() == std::io::ErrorKind::NotFound => Err(StoreError::NotFound),
            Err(err) => Err(err.into()),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn screen(id: &str) -> Value {
        json!({
            "schemaVersion": 1,
            "id": id,
            "name": "Mon écran",
            "view": "pilot",
            "theme": { "accent": "#ff8800" },
            "grid": { "columns": 12, "rows": 8 },
            "widgets": [{ "type": "readout", "x": 0, "y": 0, "w": 2, "h": 1, "field": "speed", "title": "Vitesse" }]
        })
    }

    #[test]
    fn accepts_a_valid_screen_and_every_default_screen() {
        assert_eq!(validate(&screen("mon-ecran")), Ok(()));
        let dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../screens");
        for entry in std::fs::read_dir(dir).unwrap() {
            let path = entry.unwrap().path();
            if path.extension().is_none_or(|ext| ext != "json") {
                continue;
            }
            let value: Value = serde_json::from_slice(&std::fs::read(&path).unwrap()).unwrap();
            assert_eq!(validate(&value), Ok(()), "{}", path.display());
        }
    }

    #[test]
    fn knows_the_widget_types_of_the_json_schema() {
        let path =
            Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../schemas/screen.schema.json");
        let schema: Value = serde_json::from_slice(&std::fs::read(path).unwrap()).unwrap();
        let items = &schema["properties"]["widgets"]["items"];
        let options = items.get("oneOf").or_else(|| items.get("anyOf")).unwrap();
        let mut types: Vec<&str> = options
            .as_array()
            .unwrap()
            .iter()
            .map(|o| o["properties"]["type"]["const"].as_str().unwrap())
            .collect();
        let mut ours = WIDGET_TYPES.to_vec();
        types.sort_unstable();
        ours.sort_unstable();
        assert_eq!(types, ours);
    }

    #[test]
    fn refuses_markup_unknown_keys_and_bad_places() {
        let mut bad = screen("x");
        bad["name"] = json!("<script>alert(1)</script>");
        assert!(validate(&bad).unwrap_err()[0].contains("texte refusé"));

        let mut bad = screen("x");
        bad["script"] = json!("x");
        assert!(validate(&bad).unwrap_err()[0].contains("structure invalide"));

        let mut bad = screen("x");
        bad["widgets"][0]["x"] = json!(11);
        assert!(validate(&bad).unwrap_err()[0].contains("dépasse"));

        let mut bad = screen("x");
        bad["widgets"][0]["type"] = json!("iframe");
        assert!(validate(&bad).unwrap_err()[0].contains("widget inconnu"));

        let mut bad = screen("Pas-Valide");
        bad["schemaVersion"] = json!(2);
        let errors = validate(&bad).unwrap_err();
        assert!(errors.iter().any(|e| e.starts_with("schemaVersion")));
        assert!(errors.iter().any(|e| e.starts_with("id")));

        let mut bad = screen("x");
        bad["theme"] = json!({ "accent": "red; background: url(x)" });
        assert!(validate(&bad).unwrap_err()[0].contains("hexadécimale"));
    }

    #[test]
    fn stores_lists_and_deletes_screens() {
        let dir = tempfile::tempdir().unwrap();
        let store = ScreenStore::new(dir.path().join("screens"));
        assert!(store.list().unwrap().is_empty());

        store.put("un", &screen("un")).unwrap();
        std::thread::sleep(std::time::Duration::from_millis(20));
        store.put("deux", &screen("deux")).unwrap();
        let ids: Vec<_> = store
            .list()
            .unwrap()
            .iter()
            .map(|s| s["id"].as_str().unwrap().to_owned())
            .collect();
        assert_eq!(ids, ["deux", "un"]);

        assert!(matches!(
            store.put("autre", &screen("un")),
            Err(StoreError::Invalid(_))
        ));
        assert!(matches!(
            store.put("../x", &screen("../x")),
            Err(StoreError::Invalid(_))
        ));

        store.delete("un").unwrap();
        assert!(matches!(store.delete("un"), Err(StoreError::NotFound)));
        assert!(matches!(
            store.delete("../secret"),
            Err(StoreError::NotFound)
        ));
        assert_eq!(store.list().unwrap().len(), 1);
    }

    #[test]
    fn skips_files_that_are_not_screens() {
        let dir = tempfile::tempdir().unwrap();
        std::fs::write(dir.path().join("broken.json"), b"{ nope").unwrap();
        std::fs::write(dir.path().join("notes.txt"), b"x").unwrap();
        std::fs::write(dir.path().join("Bad Name.json"), b"{}").unwrap();
        let store = ScreenStore::new(dir.path().to_path_buf());
        assert!(store.list().unwrap().is_empty());
    }
}
