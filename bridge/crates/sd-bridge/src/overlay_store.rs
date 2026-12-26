//! The layout of the in-game overlay, in `%APPDATA%\StarDashboard\overlay.json`: widgets placed in
//! % of the game's screen, each with its opacity and the contexts it shows in. The default layout
//! is built into the web app and never written here: a layout saved by the player is never
//! overwritten by an update.
//!
//! The layout is made in the dashboard's editor, never by hand. It is checked before it is
//! written: its structure (strict, like the web app's Zod schema, which checks the widgets in
//! detail), its size, no widget with buttons (the overlay is read only) and no text that could be
//! markup.

use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};

use serde::Deserialize;
use serde_json::{Map, Value};

use crate::screens::{WIDGET_TYPES, check_text};

/// Version of the overlay format (`schemaVersion`).
pub const SCHEMA_VERSION: u64 = 1;
/// Largest layout accepted.
pub const MAX_BYTES: usize = 64 * 1024;
const MAX_ITEMS: usize = 32;
/// The contexts an item can be shown in (the dashboard's views).
const CONTEXTS: [&str; 4] = ["on_foot", "pilot", "crew", "mining"];
/// Widgets with buttons: never in the overlay.
pub const WITH_BUTTONS: [&str; 4] = ["actions", "powercontrols", "flight", "switches"];

#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
struct Doc {
    schema_version: Value,
    #[serde(default)]
    units: Option<Value>,
    name: String,
    hide_when_disconnected: bool,
    /// Frames of the widgets: background and border (shown when left out).
    #[serde(default)]
    background: Option<bool>,
    /// The overlay's own style (ticket 639); left out: the style of the whole app.
    #[serde(default)]
    style: Option<String>,
    items: Vec<Item>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Item {
    widget: Map<String, Value>,
    x: f64,
    y: f64,
    w: f64,
    h: f64,
    opacity: f64,
    /// Size of the text and drawings in the box: 0.5 to 2 (1 when left out).
    #[serde(default)]
    scale: Option<f64>,
    /// Its frame's background: left out, the layout's setting.
    #[serde(default)]
    background: Option<bool>,
    show: Vec<String>,
}

/// Checks a layout. The errors are in French, at most 20.
///
/// # Errors
/// The reasons the layout is refused.
pub fn validate(value: &Value) -> Result<(), Vec<String>> {
    let mut errors = Vec::new();
    check_text(value, "(overlay)", 0, &mut errors);
    let doc: Doc = match serde_json::from_value(value.clone()) {
        Ok(doc) => doc,
        Err(err) => {
            errors.push(format!("structure invalide : {err}"));
            return Err(errors);
        }
    };
    if doc.schema_version.as_u64() != Some(SCHEMA_VERSION) {
        errors.push(format!("schemaVersion : {SCHEMA_VERSION} attendu"));
    }
    if doc
        .units
        .as_ref()
        .is_some_and(|u| u.as_u64() != Some(crate::screens::UNITS_REVISION))
    {
        errors.push(format!(
            "units : {} attendu",
            crate::screens::UNITS_REVISION
        ));
    }
    if doc.name.trim().is_empty() || doc.name.chars().count() > 40 {
        errors.push("name : de 1 à 40 caractères".into());
    }
    // Booleans: their type is the whole check.
    let _ = (doc.hide_when_disconnected, doc.background);
    if doc
        .style
        .as_deref()
        .is_some_and(|id| !crate::settings::valid_style(id))
    {
        errors.push("style : identifiant de style invalide".into());
    }
    if doc.items.len() > MAX_ITEMS {
        errors.push(format!("items : {MAX_ITEMS} au plus"));
    }
    for (i, item) in doc.items.iter().enumerate() {
        let at = format!("items.{i}");
        let _ = item.background;
        match item.widget.get("type").and_then(Value::as_str) {
            Some(kind) if WITH_BUTTONS.contains(&kind) => {
                errors.push(format!("{at} : widget à boutons refusé ({kind})"));
            }
            Some(kind) if WIDGET_TYPES.contains(&kind) => {}
            _ => errors.push(format!("{at} : type de widget inconnu")),
        }
        crate::screens::check_when(&item.widget, &format!("{at}.widget"), &mut errors);
        crate::screens::check_formats(&item.widget, &format!("{at}.widget"), &mut errors);
        let inside = |v: f64| (0.0..=100.0).contains(&v);
        let size = |v: f64| (2.0..=100.0).contains(&v);
        if !(inside(item.x) && inside(item.y) && size(item.w) && size(item.h))
            || item.x + item.w > 100.0
            || item.y + item.h > 100.0
        {
            errors.push(format!("{at} : position ou taille hors de l'écran"));
        }
        if !(0.2..=1.0).contains(&item.opacity) {
            errors.push(format!("{at} : opacité entre 0,2 et 1"));
        }
        if item
            .scale
            .is_some_and(|scale| !(0.5..=2.0).contains(&scale))
        {
            errors.push(format!("{at} : échelle entre 0,5 et 2"));
        }
        if item.show.len() > CONTEXTS.len()
            || item.show.iter().any(|c| !CONTEXTS.contains(&c.as_str()))
        {
            errors.push(format!("{at} : contexte d'affichage inconnu"));
        }
    }
    errors.truncate(20);
    if errors.is_empty() {
        Ok(())
    } else {
        Err(errors)
    }
}

/// Why a layout could not be saved.
#[derive(Debug)]
pub enum StoreError {
    Invalid(Vec<String>),
    Io(std::io::Error),
}

impl From<std::io::Error> for StoreError {
    fn from(err: std::io::Error) -> Self {
        Self::Io(err)
    }
}

/// The overlay's layout file, and a number that changes each time it is saved (the overlay page
/// loads the layout again when it does).
#[derive(Debug)]
pub struct OverlayStore {
    path: PathBuf,
    revision: AtomicU64,
}

impl OverlayStore {
    #[must_use]
    pub fn new(path: PathBuf) -> Self {
        Self {
            path,
            revision: AtomicU64::new(0),
        }
    }

    #[must_use]
    pub fn path(&self) -> &Path {
        &self.path
    }

    /// Changes each time the layout is saved or reset.
    #[must_use]
    pub fn revision(&self) -> u64 {
        self.revision.load(Ordering::Relaxed)
    }

    /// The saved layout, as stored (the web app checks it again); `None` when there is none, or
    /// when the file cannot be read (the default layout is then used).
    #[must_use]
    pub fn get(&self) -> Option<Value> {
        let bytes = std::fs::read(&self.path).ok()?;
        if bytes.len() > MAX_BYTES {
            tracing::warn!(file = %self.path.display(), "overlay layout too big, ignored");
            return None;
        }
        match serde_json::from_slice(&bytes) {
            Ok(value) => Some(value),
            Err(_) => {
                tracing::warn!(file = %self.path.display(), "unreadable overlay layout, ignored");
                None
            }
        }
    }

    /// Writes the layout, after checking it. The file is replaced in one step.
    ///
    /// # Errors
    /// An invalid layout, or a write error.
    pub fn put(&self, layout: &Value) -> Result<(), StoreError> {
        validate(layout).map_err(StoreError::Invalid)?;
        let bytes = serde_json::to_vec_pretty(layout).map_err(std::io::Error::other)?;
        if bytes.len() > MAX_BYTES {
            return Err(StoreError::Invalid(vec![format!(
                "overlay trop gros ({} Kio au plus)",
                MAX_BYTES / 1024
            )]));
        }
        if let Some(dir) = self.path.parent() {
            std::fs::create_dir_all(dir)?;
        }
        let tmp = self.path.with_extension("json.tmp");
        std::fs::write(&tmp, bytes)?;
        std::fs::rename(&tmp, &self.path)?;
        self.revision.fetch_add(1, Ordering::Relaxed);
        Ok(())
    }

    /// Back to the default layout: the saved one is deleted.
    ///
    /// # Errors
    /// A file system error.
    pub fn reset(&self) -> std::io::Result<()> {
        match std::fs::remove_file(&self.path) {
            Ok(()) => {}
            Err(err) if err.kind() == std::io::ErrorKind::NotFound => {}
            Err(err) => return Err(err),
        }
        self.revision.fetch_add(1, Ordering::Relaxed);
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    fn layout() -> Value {
        json!({
            "schemaVersion": 1,
            "name": "Overlay",
            "hideWhenDisconnected": true,
            "items": [{
                "widget": { "type": "airdata", "x": 0, "y": 0, "w": 1, "h": 1, "title": "Vitesse" },
                "x": 80, "y": 20, "w": 18, "h": 18, "opacity": 0.9, "show": ["pilot"]
            }]
        })
    }

    #[test]
    fn accepts_a_layout() {
        assert_eq!(validate(&layout()), Ok(()));
        // Widgets without a frame: for all of them, or one by one.
        let mut bare = layout();
        bare["background"] = json!(false);
        bare["items"][0]["background"] = json!(true);
        assert_eq!(validate(&bare), Ok(()));
        bare["background"] = json!("no");
        assert!(validate(&bare).is_err());
        // Its own style: an id, checked by its form (the web app knows the styles).
        let mut styled = layout();
        styled["style"] = json!("ambre");
        assert_eq!(validate(&styled), Ok(()));
        styled["style"] = json!("Ambre !");
        assert!(validate(&styled).unwrap_err()[0].contains("style"));
    }

    #[test]
    fn accepts_the_default_layout_of_the_web_app() {
        // Written by the web app's tests: the layout until the player makes one.
        let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("../../../schemas/overlay.default.json");
        let text = std::fs::read_to_string(path).expect("schemas/overlay.default.json");
        let value: Value = serde_json::from_str(&text).expect("JSON");
        assert_eq!(validate(&value), Ok(()));
    }

    #[test]
    fn refuses_what_the_overlay_must_not_hold() {
        let refused = |edit: &dyn Fn(&mut Value)| {
            let mut value = layout();
            edit(&mut value);
            validate(&value).unwrap_err()
        };
        assert!(refused(&|v| v["extra"] = json!(1))[0].contains("structure"));
        assert!(
            refused(&|v| v["items"][0]["widget"]["type"] = json!("actions"))[0].contains("boutons")
        );
        assert!(
            refused(&|v| v["items"][0]["widget"]["type"] = json!("nope"))[0].contains("inconnu")
        );
        assert!(refused(&|v| v["items"][0]["x"] = json!(90))[0].contains("hors de l'écran"));
        assert!(refused(&|v| v["items"][0]["opacity"] = json!(0))[0].contains("opacité"));
        assert!(refused(&|v| v["items"][0]["scale"] = json!(3))[0].contains("échelle"));
        assert!(refused(&|v| v["items"][0]["show"] = json!(["space"]))[0].contains("contexte"));
        assert!(refused(&|v| v["name"] = json!("<b>x</b>"))[0].contains("balises"));
        assert!(refused(&|v| v["schemaVersion"] = json!(2))[0].contains("schemaVersion"));
    }

    #[test]
    fn saves_reads_and_resets() {
        let dir = tempfile::tempdir().unwrap();
        let store = OverlayStore::new(dir.path().join("overlay.json"));
        assert_eq!(store.get(), None);
        store.put(&layout()).unwrap();
        assert_eq!(store.get(), Some(layout()));
        assert_eq!(store.revision(), 1);
        let mut bad = layout();
        bad["items"][0]["widget"]["type"] = json!("switches");
        assert!(matches!(store.put(&bad), Err(StoreError::Invalid(_))));
        assert_eq!(
            store.get(),
            Some(layout()),
            "a refused layout leaves the saved one"
        );
        store.reset().unwrap();
        assert_eq!(store.get(), None);
        assert_eq!(store.revision(), 2);
    }
}
