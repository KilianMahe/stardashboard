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
use serde_json::{Map, Value, json};

/// Revision of the shown units (`units`, ticket 510): older files leave it out and the dashboard
/// converts their limits once when it reads them (`web/src/lib/units.ts`).
pub const UNITS_REVISION: u64 = 2;

/// Fields whose shown value was multiplied since the files without `units`, and by how much: the
/// same list as `RESCALED` in `web/src/lib/units.ts`.
const RESCALED: [(&str, f64); 2] = [("boost_reserves", 100.0), ("boost_output", 100.0)];

fn rescaled(field: Option<&Value>) -> Option<f64> {
    let field = field?.as_str()?;
    RESCALED
        .iter()
        .find(|(id, _)| *id == field)
        .map(|(_, f)| *f)
}

fn scale(value: &mut Value, factor: f64) {
    if let Some(n) = value.as_f64() {
        // 0.3 × 100 without the float noise.
        let scaled = format!("{:.12}", n * factor)
            .parse::<f64>()
            .unwrap_or(n * factor);
        *value = json!(scaled);
    }
}

/// A widget in the units shown now, as the dashboard reads it (`migrateWidget`).
fn migrate_widget(widget: &mut Value) {
    if let Some(rules) = widget.get_mut("when").and_then(Value::as_array_mut) {
        for rule in rules {
            if let Some(factor) = rescaled(rule.get("field")) {
                for key in ["value", "to"] {
                    if let Some(v) = rule.get_mut(key) {
                        scale(v, factor);
                    }
                }
            }
        }
    }
    if let Some(factor) = rescaled(widget.get("field")) {
        for key in ["min", "max"] {
            if let Some(v) = widget.get_mut(key) {
                scale(v, factor);
            }
        }
        for key in ["low", "high"] {
            if let Some(limits) = widget.get_mut(key).and_then(Value::as_object_mut) {
                limits.values_mut().for_each(|v| scale(v, factor));
            }
        }
    }
}

/// A screen (`widgets`) or an overlay (`items[].widget`) without the units mark, in the units
/// shown now and marked, as the dashboard reads it: what the assistant reads too (ticket 510).
#[must_use]
pub fn in_units_of_now(doc: &Value) -> Value {
    let mut doc = doc.clone();
    if doc.get("units").is_some() || !doc.is_object() {
        return doc;
    }
    if let Some(widgets) = doc.get_mut("widgets").and_then(Value::as_array_mut) {
        widgets.iter_mut().for_each(migrate_widget);
    }
    if let Some(items) = doc.get_mut("items").and_then(Value::as_array_mut) {
        for item in items {
            if let Some(widget) = item.get_mut("widget") {
                migrate_widget(widget);
            }
        }
    }
    doc["units"] = json!(UNITS_REVISION);
    doc
}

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
pub const WIDGET_TYPES: [&str; 32] = [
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
    "missile",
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
    #[serde(default)]
    units: Option<Value>,
    id: String,
    name: String,
    view: Option<String>,
    theme: Option<BTreeMap<String, String>>,
    /// The screen's own style (ticket 644); absent: the app's style.
    style: Option<String>,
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

/// The contexts a widget's `when` may name (the quantum jump, the atmosphere, then the views).
const CONTEXTS: [&str; 6] = [
    "quantum",
    "atmosphere",
    "on_foot",
    "pilot",
    "crew",
    "mining",
];
/// Operators of a condition on the data: on numbers, then on states, texts and yes / no.
const NUMBER_OPS: [&str; 5] = ["above", "below", "between", "equal", "notEqual"];
const STATE_OPS: [&str; 2] = ["is", "isNot"];
const MAX_RULES: usize = 8;
const MAX_RULE_VALUES: usize = 16;

/// Checks a widget's `when` and `whenMode`: known contexts once each, at most [`MAX_RULES`]
/// conditions on the data, each with an operator and the values it needs. The web app checks the
/// rest (the field exists, the operator suits it).
/// Display format of one data (`format`): a unit of the data's own kind, 0 to 4 decimals, and
/// in `auto` the steps of the larger units. Only the text changes (as in `web/src/lib/widgets/units.ts`).
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Format {
    unit: Option<String>,
    decimals: Option<u8>,
    from: Option<BTreeMap<String, f64>>,
}

/// The units of a field that has others than its own, and whether they may follow the value.
fn format_units(field: &str) -> Option<(&'static [&'static str], bool)> {
    match field {
        "qt_dist" | "alt" | "radar_alt" => Some((&["m", "km", "Mm", "Gm"], true)),
        "qt_eta" => Some((&["s", "min", "h"], true)),
        "speed" | "vsi" => Some((&["m/s", "km/h"], false)),
        _ => None,
    }
}

fn check_format(owner: &Map<String, Value>, path: &str, errors: &mut Vec<String>) {
    let Some(value) = owner.get("format") else {
        return;
    };
    let field = owner
        .get("field")
        .and_then(Value::as_str)
        .unwrap_or_default();
    let Some((units, auto)) = format_units(field) else {
        errors.push(format!(
            "{path}.format : pas d'autre unité pour « {field} »"
        ));
        return;
    };
    let format: Format = match serde_json::from_value(value.clone()) {
        Ok(format) => format,
        Err(err) => {
            errors.push(format!("{path}.format : {err}"));
            return;
        }
    };
    if let Some(unit) = &format.unit
        && !(units.contains(&unit.as_str()) || (auto && unit == "auto"))
    {
        errors.push(format!("{path}.format.unit : unité « {unit} » non prévue"));
    }
    if format.decimals.is_some_and(|d| d > 4) {
        errors.push(format!("{path}.format.decimals : 0 à 4"));
    }
    for (unit, from) in format.from.iter().flatten() {
        if !auto || !units[1..].contains(&unit.as_str()) {
            errors.push(format!("{path}.format.from.{unit} : unité non prévue"));
        } else if !(*from > 0.0 && *from <= 100_000.0) {
            errors.push(format!(
                "{path}.format.from.{unit} : nombre positif attendu"
            ));
        }
    }
}

/// The display formats of a widget: its own and those of its other data (`more`, `items`).
pub(crate) fn check_formats(widget: &Map<String, Value>, path: &str, errors: &mut Vec<String>) {
    check_format(widget, path, errors);
    for key in ["more", "items"] {
        for (i, item) in widget
            .get(key)
            .and_then(Value::as_array)
            .into_iter()
            .flatten()
            .enumerate()
        {
            if let Some(item) = item.as_object() {
                check_format(item, &format!("{path}.{key}.{i}"), errors);
            }
        }
    }
}

pub(crate) fn check_when(widget: &Map<String, Value>, path: &str, errors: &mut Vec<String>) {
    if let Some(mode) = widget.get("whenMode")
        && !matches!(mode.as_str(), Some("all" | "any"))
    {
        errors.push(format!("{path}.whenMode : « all » ou « any » attendu"));
    }
    let Some(when) = widget.get("when") else {
        return;
    };
    let Some(list) = when.as_array().filter(|l| !l.is_empty()) else {
        errors.push(format!("{path}.when : liste non vide attendue"));
        return;
    };
    let mut contexts = Vec::new();
    let mut rules = 0;
    for (i, condition) in list.iter().enumerate() {
        let at = format!("{path}.when.{i}");
        match condition {
            Value::String(context) if CONTEXTS.contains(&context.as_str()) => {
                if contexts.contains(context) {
                    errors.push(format!("{at} : contexte en double"));
                }
                contexts.push(context.clone());
            }
            Value::Object(rule) => {
                rules += 1;
                check_rule(rule, &at, errors);
            }
            _ => errors.push(format!("{at} : condition inconnue")),
        }
    }
    if rules > MAX_RULES {
        errors.push(format!(
            "{path}.when : {MAX_RULES} conditions sur les données au plus"
        ));
    }
}

fn check_rule(rule: &Map<String, Value>, at: &str, errors: &mut Vec<String>) {
    if rule
        .keys()
        .any(|k| !matches!(k.as_str(), "field" | "op" | "value" | "to" | "values"))
    {
        errors.push(format!("{at} : clé inconnue"));
    }
    let field = rule
        .get("field")
        .and_then(Value::as_str)
        .unwrap_or_default();
    if field.is_empty() || field.len() > 64 {
        errors.push(format!("{at}.field : donnée attendue"));
    }
    let op = rule.get("op").and_then(Value::as_str).unwrap_or_default();
    let number = |key: &str| rule.get(key).is_some_and(Value::is_number);
    if NUMBER_OPS.contains(&op) {
        if !number("value") || (op == "between") != number("to") || rule.contains_key("values") {
            errors.push(format!("{at} : valeur attendue (deux pour « between »)"));
        }
    } else if STATE_OPS.contains(&op) {
        let values = rule.get("values").and_then(Value::as_array);
        let fine = values.is_some_and(|v| {
            (1..=MAX_RULE_VALUES).contains(&v.len())
                && v.iter().all(|x| {
                    x.as_str()
                        .is_some_and(|s| !s.is_empty() && s.chars().count() <= 64)
                })
        });
        if !fine || rule.contains_key("value") || rule.contains_key("to") {
            errors.push(format!(
                "{at}.values : 1 à {MAX_RULE_VALUES} valeurs attendues"
            ));
        }
    } else {
        errors.push(format!("{at}.op : opérateur inconnu « {op} »"));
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
    if doc
        .units
        .as_ref()
        .is_some_and(|u| u.as_u64() != Some(UNITS_REVISION))
    {
        errors.push(format!("units : {UNITS_REVISION} attendu"));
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
    if doc
        .style
        .as_deref()
        .is_some_and(|id| !crate::settings::valid_style(id))
    {
        errors.push("style : identifiant de style invalide".into());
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
        check_when(widget, &format!("widgets.{i}"), &mut errors);
        check_formats(widget, &format!("widgets.{i}"), &mut errors);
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
    fn checks_the_display_formats() {
        let with = |field: &str, format: Value| {
            let mut s = screen("formats");
            s["widgets"][0]["field"] = json!(field);
            s["widgets"][0]["format"] = format.clone();
            s["widgets"][0]["more"] = json!([{ "field": field, "format": format }]);
            validate(&s)
        };
        assert_eq!(
            with("qt_dist", json!({ "unit": "auto", "from": { "Mm": 5 } })),
            Ok(())
        );
        assert_eq!(
            with("qt_eta", json!({ "unit": "min", "decimals": 2 })),
            Ok(())
        );
        assert_eq!(with("speed", json!({ "unit": "m/s" })), Ok(()));
        for (field, format) in [
            ("hull", json!({ "unit": "auto" })),
            ("qt_dist", json!({ "unit": "min" })),
            ("speed", json!({ "unit": "auto" })),
            ("qt_dist", json!({ "decimals": 5 })),
            ("qt_dist", json!({ "from": { "m": 2 } })),
            ("qt_dist", json!({ "from": { "km": 0 } })),
            ("qt_dist", json!({ "unit": "km", "color": "red" })),
        ] {
            assert!(with(field, format.clone()).is_err(), "{field} {format}");
        }
    }

    #[test]
    fn checks_the_conditions_of_a_widget() {
        let with = |when: Value, mode: Option<&str>| {
            let mut s = screen("conditions");
            s["widgets"][0]["when"] = when;
            if let Some(mode) = mode {
                s["widgets"][0]["whenMode"] = json!(mode);
            }
            validate(&s)
        };
        // The contexts as before, and conditions on the data.
        assert_eq!(with(json!(["quantum", "pilot"]), None), Ok(()));
        assert_eq!(with(json!(["atmosphere"]), None), Ok(()));
        assert_eq!(
            with(
                json!([
                    "pilot",
                    { "field": "shields", "op": "below", "value": 30 },
                    { "field": "h2_fuel", "op": "between", "value": 10, "to": 20 },
                    { "field": "gear", "op": "is", "values": ["DEPLOYED", "DEPLOYING"] }
                ]),
                Some("any")
            ),
            Ok(())
        );
        for bad in [
            json!([]),
            json!(["pilot", "pilot"]),
            json!(["flying"]),
            json!([{ "field": "shields", "op": "below" }]),
            json!([{ "field": "shields", "op": "between", "value": 1 }]),
            json!([{ "field": "gear", "op": "is", "values": [] }]),
            json!([{ "field": "gear", "op": "is", "value": 1, "values": ["DEPLOYED"] }]),
            json!([{ "field": "gear", "op": "matches", "values": ["x"] }]),
            json!([{ "field": "gear", "op": "is", "values": ["x"], "then": "v_lights" }]),
            json!([{ "field": "", "op": "above", "value": 1 }]),
        ] {
            assert!(with(bad.clone(), None).is_err(), "{bad}");
        }
        let nine: Vec<Value> = (0..9)
            .map(|i| json!({ "field": "shields", "op": "above", "value": i }))
            .collect();
        assert!(with(Value::Array(nine), None).is_err());
        assert!(with(json!(["pilot"]), Some("some")).is_err());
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

        // An older file reads in the units of now, once (as web/src/lib/units.ts).
        let mut old = screen("x");
        old["widgets"][0] = json!({ "type": "bar", "x": 0, "y": 0, "w": 1, "h": 1, "field": "boost_output",
            "max": 1, "low": { "warning": 0.3 },
            "when": [{ "field": "boost_reserves", "op": "between", "value": 0.3, "to": 0.7 }, "pilot"] });
        let now = in_units_of_now(&old);
        assert_eq!(now["units"], json!(UNITS_REVISION));
        assert_eq!(now["widgets"][0]["max"], json!(100.0));
        assert_eq!(now["widgets"][0]["low"]["warning"], json!(30.0));
        assert_eq!(now["widgets"][0]["when"][0]["to"], json!(70.0));
        assert_eq!(in_units_of_now(&now), now);

        // The units mark (ticket 510): left out (an older file) or the current one.
        let mut marked = screen("x");
        marked["units"] = json!(UNITS_REVISION);
        assert!(validate(&marked).is_ok());
        marked["units"] = json!(3);
        assert!(validate(&marked).unwrap_err()[0].starts_with("units"));

        let mut bad = screen("x");
        bad["theme"] = json!({ "accent": "red; background: url(x)" });
        assert!(validate(&bad).unwrap_err()[0].contains("hexadécimale"));

        let mut bad = screen("x");
        bad["style"] = json!("<b>");
        assert!(validate(&bad).unwrap_err()[0].contains("style"));
        let mut good = screen("x");
        good["style"] = json!("ambre");
        assert!(validate(&good).is_ok());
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
