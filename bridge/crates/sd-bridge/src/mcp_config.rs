//! The configuration assistant (ticket 494): an AI client, through the `sd-bridge mcp` relay
//! (see `mcp`), reads and changes the player's screens, the overlay layout and the screen of each
//! view. Nothing else.
//!
//! Isolation, by construction: this module only receives the screens, the overlay layout, the
//! map of screens per view (a trait, not the settings) and static catalogs. It never receives the
//! game state, the play time, the settings, the logs, the passphrase nor the game link, so no tool
//! can read a value of the game or trigger a game action. The test `sees_nothing_of_the_game`
//! reads this file and fails if it ever names them; the demo-bridge test checks the answers.
//!
//! Access: off by default, turned on in the Settings. Only from this PC (loopback peer), never
//! from a web page (no `Origin`), with its own token (256 bits, sealed for this Windows user,
//! compared in constant time, never logged), at a limited rate. Each change is backed up first
//! and can be undone, but an undo never overwrites a later change made by the player.

use std::collections::BTreeMap;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, Instant};

use axum::extract::{DefaultBodyLimit, State};
use axum::http::{HeaderMap, StatusCode, header};
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use axum::{Json, Router};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

use crate::overlay_store::{self, OverlayStore};
use crate::screens::{self, ScreenStore, StoreError};

/// Largest request to the assistant's routes.
pub const MAX_BYTES: usize = 160 * 1024;
/// At most this many calls, and this many changes, per minute.
const MAX_CALLS_PER_MINUTE: usize = 120;
const MAX_WRITES_PER_MINUTE: usize = 30;
/// Changes kept in the journal, each with its backup.
const MAX_CHANGES: usize = 20;
/// The revision of something that does not exist (a new screen, the default overlay).
pub const NONE: &str = "none";

/// The default screens (`screens/*.json`), read only: the assistant copies them under the same id
/// to change them, as the editor does.
const DEFAULT_SCREENS: [&str; 4] = [
    include_str!("../../../../screens/on-foot.json"),
    include_str!("../../../../screens/pilot.json"),
    include_str!("../../../../screens/crew.json"),
    include_str!("../../../../screens/mining.json"),
];
const SCREEN_SCHEMA: &str = include_str!("../../../../schemas/screen.schema.json");
const OVERLAY_SCHEMA: &str = include_str!("../../../../schemas/overlay.schema.json");

/// The screen chosen for each view (`on_foot`, `pilot`, `crew`, `mining`): all the assistant may
/// see and change of the settings.
pub trait ViewScreens: Send + Sync {
    fn get(&self) -> BTreeMap<String, String>;
    /// Sets (`Some`) or clears (`None`) the screen of a view.
    ///
    /// # Errors
    /// The reasons, in French.
    fn set(&self, view: &str, screen: Option<&str>) -> Result<(), Vec<String>>;
}

/// What a change touched.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum Target {
    Screen { id: String },
    Overlay,
    View { view: String },
}

/// One change made by the assistant, with what was there before (its backup).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Change {
    pub at_ms: i64,
    pub tool: String,
    pub target: Target,
    /// The state before: the player's screen, the saved layout or the view's screen id;
    /// `None` when there was none.
    pub before: Option<Value>,
    /// The revision just after the change: an undo checks nothing changed since.
    pub after: String,
    /// Action buttons and widgets with buttons that the change added.
    #[serde(default)]
    pub added_buttons: Vec<String>,
    /// Links (https only) that the change added.
    #[serde(default)]
    pub links: Vec<String>,
    #[serde(default)]
    pub undone: bool,
}

/// Why a call or a change is refused.
#[derive(Debug)]
pub struct Refusal {
    pub code: StatusCode,
    pub errors: Vec<String>,
}

impl Refusal {
    fn new(code: StatusCode, message: impl Into<String>) -> Self {
        Self {
            code,
            errors: vec![message.into()],
        }
    }

    fn invalid(errors: Vec<String>) -> Self {
        Self {
            code: StatusCode::BAD_REQUEST,
            errors,
        }
    }
}

impl IntoResponse for Refusal {
    fn into_response(self) -> Response {
        (self.code, Json(json!({ "errors": self.errors }))).into_response()
    }
}

/// The assistant's side of the bridge.
pub struct McpConfig {
    screens: Arc<ScreenStore>,
    overlay: Arc<OverlayStore>,
    views: Arc<dyn ViewScreens>,
    /// Folder of `mcp.json`, `mcp-token` and `backups`: next to the settings.
    dir: PathBuf,
    enabled: AtomicBool,
    token: Mutex<Option<[u8; 32]>>,
    calls: Mutex<Vec<Instant>>,
    writes: Mutex<Vec<Instant>>,
    /// One change at a time.
    writing: Mutex<()>,
    /// Counts the changes (assistant and undo): the editors reload when it moves.
    changes: AtomicU64,
}

#[derive(Default, Serialize, Deserialize)]
struct Saved {
    enabled: bool,
}

impl McpConfig {
    /// The assistant's side, with its state read from `dir` (off when nothing is saved).
    #[must_use]
    pub fn new(
        screens: Arc<ScreenStore>,
        overlay: Arc<OverlayStore>,
        views: Arc<dyn ViewScreens>,
        dir: PathBuf,
    ) -> Self {
        let saved: Saved = std::fs::read(dir.join("mcp.json"))
            .ok()
            .and_then(|bytes| serde_json::from_slice(&bytes).ok())
            .unwrap_or_default();
        let token = read_token(&dir);
        Self {
            screens,
            overlay,
            views,
            enabled: AtomicBool::new(saved.enabled && token.is_some()),
            token: Mutex::new(token),
            dir,
            calls: Mutex::new(Vec::new()),
            writes: Mutex::new(Vec::new()),
            writing: Mutex::new(()),
            changes: AtomicU64::new(0),
        }
    }

    #[must_use]
    pub fn enabled(&self) -> bool {
        self.enabled.load(Ordering::Relaxed)
    }

    /// Turns the assistant on (a token is made when there is none) or off.
    ///
    /// # Errors
    /// The state or the token cannot be saved.
    pub fn set_enabled(&self, enabled: bool) -> Result<(), Refusal> {
        // A token removed from the disk is made again: the relay reads it there.
        if enabled && (lock(&self.token).is_none() || !token_path(&self.dir).exists()) {
            self.new_token()?;
        }
        write_file(
            &self.dir.join("mcp.json"),
            &serde_json::to_vec_pretty(&Saved { enabled }).unwrap_or_default(),
        )
        .map_err(|_| Refusal::new(StatusCode::INTERNAL_SERVER_ERROR, "écriture impossible"))?;
        self.enabled.store(enabled, Ordering::Relaxed);
        Ok(())
    }

    /// A new token: the old one no longer works.
    ///
    /// # Errors
    /// The token cannot be sealed or saved.
    pub fn new_token(&self) -> Result<(), Refusal> {
        let mut bytes = [0u8; 32];
        getrandom::fill(&mut bytes)
            .map_err(|_| Refusal::new(StatusCode::INTERNAL_SERVER_ERROR, "aléa indisponible"))?;
        let sealed = seal(&hex(&bytes)).ok_or_else(|| {
            Refusal::new(
                StatusCode::INTERNAL_SERVER_ERROR,
                "jeton impossible à protéger",
            )
        })?;
        write_file(&token_path(&self.dir), sealed.as_bytes())
            .map_err(|_| Refusal::new(StatusCode::INTERNAL_SERVER_ERROR, "écriture impossible"))?;
        *lock(&self.token) = Some(bytes);
        Ok(())
    }

    /// Whether `authorization` (`Bearer <hex>`) carries the token, compared in constant time.
    fn authorized(&self, authorization: Option<&str>) -> bool {
        let Some(token) = *lock(&self.token) else {
            return false;
        };
        let given = authorization
            .and_then(|value| value.strip_prefix("Bearer "))
            .and_then(unhex)
            .unwrap_or_default();
        same_bytes(&given, &token)
    }

    /// The number of changes so far (assistant and undo).
    #[must_use]
    pub fn changes(&self) -> u64 {
        self.changes.load(Ordering::Relaxed)
    }

    fn backups(&self) -> PathBuf {
        self.dir.join("backups")
    }

    /// The journal, newest first.
    #[must_use]
    pub fn journal(&self) -> Vec<Change> {
        list_changes(&self.backups())
            .into_iter()
            .rev()
            .filter_map(|(_, path)| read_change(&path))
            .collect()
    }

    /// Runs a tool of the whitelist.
    ///
    /// # Errors
    /// An unknown tool, bad arguments, a conflict or a refused change.
    pub fn call(&self, tool: &str, arguments: &Value) -> Result<Value, Refusal> {
        let text = |key: &str| arguments.get(key).and_then(Value::as_str);
        match tool {
            "list_screens" => Ok(self.list_screens()),
            "get_screen" => self.get_screen(text("id").unwrap_or_default()),
            "save_screen" => {
                self.limit_writes()?;
                self.save_screen(
                    arguments.get("screen").unwrap_or(&Value::Null),
                    text("baseRevision"),
                )
            }
            "delete_screen" => {
                self.limit_writes()?;
                self.delete_screen(text("id").unwrap_or_default(), text("baseRevision"))
            }
            "set_view_screen" => {
                self.limit_writes()?;
                self.set_view_screen(text("view").unwrap_or_default(), text("screenId"))
            }
            "get_overlay" => Ok(self.get_overlay()),
            "save_overlay" => {
                self.limit_writes()?;
                self.save_overlay(
                    arguments.get("layout").unwrap_or(&Value::Null),
                    text("baseRevision"),
                )
            }
            "list_widget_types" => Ok(widget_types()),
            "list_data" => Ok(data_catalog(text("theme"), text("search"))),
            "list_actions" => Ok(action_catalog(text("theme"), text("search"))),
            "get_guide" => Ok(guide()),
            "list_widget_models" => Ok(json!({
                "models": parsed(MODELS_JSON),
                "note": "Ready-made widgets of the editors' gallery: place one with x, y, w, h (and a title). Those with onOverlay false hold buttons and are refused on the overlay.",
            })),
            "undo_last_change" => {
                self.limit_writes()?;
                self.undo(false).map(|change| {
                    json!({ "undone": change.tool, "target": change.target, "atMs": change.at_ms })
                })
            }
            _ => Err(Refusal::new(StatusCode::NOT_FOUND, "outil inconnu")),
        }
    }

    fn limit_calls(&self) -> Result<(), Refusal> {
        limit(&self.calls, MAX_CALLS_PER_MINUTE)
    }

    fn limit_writes(&self) -> Result<(), Refusal> {
        limit(&self.writes, MAX_WRITES_PER_MINUTE)
    }

    // --- Reading ---------------------------------------------------------------------------

    fn player_screens(&self) -> Vec<Value> {
        self.screens.list().unwrap_or_default()
    }

    fn player_screen(&self, id: &str) -> Option<Value> {
        self.player_screens()
            .into_iter()
            .find(|screen| screen.get("id").and_then(Value::as_str) == Some(id))
    }

    fn list_screens(&self) -> Value {
        let player = self.player_screens();
        let mut list: Vec<Value> = player
            .iter()
            .map(|screen| summary(screen, false, &revision(Some(screen))))
            .collect();
        for screen in defaults() {
            let id = screen.get("id").and_then(Value::as_str).unwrap_or_default();
            if !player
                .iter()
                .any(|p| p.get("id").and_then(Value::as_str) == Some(id))
            {
                list.push(summary(&screen, true, NONE));
            }
        }
        json!({
            "screens": list,
            "viewScreens": self.views.get(),
            "note": "A default screen is read only: save a screen with its id (baseRevision \"none\") to replace it, as the editor does.",
        })
    }

    fn get_screen(&self, id: &str) -> Result<Value, Refusal> {
        if let Some(screen) = self.player_screen(id) {
            let revision = revision(Some(&screen));
            let screen = screens::in_units_of_now(&screen);
            return Ok(json!({ "screen": screen, "revision": revision, "default": false }));
        }
        defaults()
            .into_iter()
            .find(|screen| screen.get("id").and_then(Value::as_str) == Some(id))
            .map(|screen| json!({ "screen": screen, "revision": NONE, "default": true }))
            .ok_or_else(|| Refusal::new(StatusCode::NOT_FOUND, "écran introuvable"))
    }

    fn get_overlay(&self) -> Value {
        let saved = self.overlay.get();
        let revision = revision(saved.as_ref());
        let layout = screens::in_units_of_now(&saved.clone().unwrap_or_else(default_overlay));
        json!({ "layout": layout, "saved": saved.is_some(), "revision": revision })
    }

    // --- Changes ---------------------------------------------------------------------------

    fn state(&self, target: &Target) -> Option<Value> {
        match target {
            Target::Screen { id } => self.player_screen(id),
            Target::Overlay => self.overlay.get(),
            Target::View { view } => self.views.get().get(view).cloned().map(Value::String),
        }
    }

    /// Checks the revision the assistant read is still the current one.
    fn check_base(&self, target: &Target, base: Option<&str>) -> Result<Option<Value>, Refusal> {
        let before = self.state(target);
        let now = revision(before.as_ref());
        match base {
            None => Err(Refusal::invalid(vec![
                "baseRevision : la révision lue est obligatoire (\"none\" pour un nouvel écran)"
                    .into(),
            ])),
            Some(base) if base != now => Err(Refusal::new(
                StatusCode::CONFLICT,
                "conflit : modifié depuis la lecture (peut-être dans l'éditeur). Relisez puis réessayez.",
            )),
            Some(_) => Ok(before),
        }
    }

    fn save_screen(&self, screen: &Value, base: Option<&str>) -> Result<Value, Refusal> {
        let _writing = lock(&self.writing);
        let screen = &with_units(screen);
        let id = screen
            .get("id")
            .and_then(Value::as_str)
            .unwrap_or_default()
            .to_owned();
        if !screens::valid_id(&id) {
            return Err(Refusal::invalid(vec![
                "screen.id : lettres minuscules, chiffres et tirets, 48 au plus".into(),
            ]));
        }
        check_screen(screen)?;
        let links = links(screen)?;
        let target = Target::Screen { id: id.clone() };
        let before = self.check_base(&target, base)?;
        let added = added_buttons(before.as_ref(), screen);
        self.screens.put(&id, screen).map_err(|err| match err {
            StoreError::Invalid(list) => Refusal::invalid(list),
            StoreError::Full => Refusal::new(StatusCode::CONFLICT, "trop d'écrans enregistrés"),
            StoreError::NotFound | StoreError::Io(_) => {
                Refusal::new(StatusCode::INTERNAL_SERVER_ERROR, "écriture impossible")
            }
        })?;
        let after = revision(Some(screen));
        self.record(
            "save_screen",
            target,
            before,
            &after,
            added.clone(),
            links.clone(),
        );
        Ok(json!({
            "saved": id,
            "revision": after,
            "addedButtons": added,
            "links": links,
            "notice": flagged_notice(&added, &links),
        }))
    }

    fn delete_screen(&self, id: &str, base: Option<&str>) -> Result<Value, Refusal> {
        let _writing = lock(&self.writing);
        let target = Target::Screen { id: id.to_owned() };
        if self.player_screen(id).is_none() {
            return Err(if defaults().iter().any(|s| s["id"] == id) {
                Refusal::new(
                    StatusCode::CONFLICT,
                    "écran par défaut : il ne se supprime pas",
                )
            } else {
                Refusal::new(StatusCode::NOT_FOUND, "écran introuvable")
            });
        }
        let player = self.player_screens();
        let others = player.iter().filter(|s| s["id"] != id).count()
            + defaults()
                .iter()
                .filter(|d| !player.iter().any(|p| p["id"] == d["id"]))
                .count();
        if others == 0 {
            return Err(Refusal::new(
                StatusCode::CONFLICT,
                "c'est le dernier écran : il ne se supprime pas",
            ));
        }
        let before = self.check_base(&target, base)?;
        self.screens.delete(id).map_err(|_| {
            Refusal::new(StatusCode::INTERNAL_SERVER_ERROR, "suppression impossible")
        })?;
        self.record("delete_screen", target, before, NONE, vec![], vec![]);
        Ok(json!({ "deleted": id }))
    }

    fn set_view_screen(&self, view: &str, screen: Option<&str>) -> Result<Value, Refusal> {
        let _writing = lock(&self.writing);
        if !["on_foot", "pilot", "crew", "mining"].contains(&view) {
            return Err(Refusal::invalid(vec![
                "view : on_foot, pilot, crew ou mining".into(),
            ]));
        }
        if let Some(id) = screen
            && self.player_screen(id).is_none()
            && !defaults().iter().any(|s| s["id"] == id)
        {
            return Err(Refusal::new(StatusCode::NOT_FOUND, "écran introuvable"));
        }
        let target = Target::View {
            view: view.to_owned(),
        };
        let before = self.state(&target);
        self.views.set(view, screen).map_err(Refusal::invalid)?;
        let after = revision(screen.map(|id| Value::String(id.to_owned())).as_ref());
        self.record("set_view_screen", target, before, &after, vec![], vec![]);
        Ok(json!({ "view": view, "screenId": screen }))
    }

    fn save_overlay(&self, layout: &Value, base: Option<&str>) -> Result<Value, Refusal> {
        let _writing = lock(&self.writing);
        let layout = &with_units(layout);
        check_overlay(layout)?;
        let links = links(layout)?;
        let before = self.check_base(&Target::Overlay, base)?;
        self.overlay.put(layout).map_err(|err| match err {
            overlay_store::StoreError::Invalid(list) => Refusal::invalid(list),
            overlay_store::StoreError::Io(_) => {
                Refusal::new(StatusCode::INTERNAL_SERVER_ERROR, "écriture impossible")
            }
        })?;
        let after = revision(Some(layout));
        self.record(
            "save_overlay",
            Target::Overlay,
            before,
            &after,
            vec![],
            links.clone(),
        );
        Ok(json!({
            "saved": "overlay",
            "revision": after,
            "links": links,
            "notice": "The overlay is not turned on by this: only the player turns it on.",
        }))
    }

    /// Writes the change to the journal (its backup). A journal that cannot be written is logged
    /// without any content.
    fn record(
        &self,
        tool: &str,
        target: Target,
        before: Option<Value>,
        after: &str,
        added_buttons: Vec<String>,
        links: Vec<String>,
    ) {
        let change = Change {
            at_ms: now_ms(),
            tool: tool.to_owned(),
            target,
            before,
            after: after.to_owned(),
            added_buttons,
            links,
            undone: false,
        };
        if let Err(err) = write_change(&self.backups(), &change) {
            tracing::error!("assistant journal not written: {err}");
        }
        self.changes.fetch_add(1, Ordering::Relaxed);
        tracing::info!(tool, "configuration changed by the assistant");
    }

    /// Undoes the last change of the assistant. Refused when what it changed was changed again
    /// since, unless `force` (the player confirmed in the interface; never from a tool).
    ///
    /// # Errors
    /// Nothing to undo, a later change (409), or a write error.
    pub fn undo(&self, force: bool) -> Result<Change, Refusal> {
        let _writing = lock(&self.writing);
        let dir = self.backups();
        let (path, mut change) = list_changes(&dir)
            .into_iter()
            .rev()
            .find_map(|(_, path)| {
                read_change(&path)
                    .filter(|c| !c.undone)
                    .map(|change| (path, change))
            })
            .ok_or_else(|| Refusal::new(StatusCode::NOT_FOUND, "aucune modification à annuler"))?;
        if !force && revision(self.state(&change.target).as_ref()) != change.after {
            return Err(Refusal::new(
                StatusCode::CONFLICT,
                "modifié depuis par l'utilisateur : annulation refusée pour ne pas écraser son travail",
            ));
        }
        let failed = |_| Refusal::new(StatusCode::INTERNAL_SERVER_ERROR, "restauration impossible");
        match (&change.target, &change.before) {
            (Target::Screen { id }, Some(screen)) => {
                self.screens.put(id, screen).map_err(|_| {
                    Refusal::new(StatusCode::INTERNAL_SERVER_ERROR, "restauration impossible")
                })?
            }
            (Target::Screen { id }, None) => match self.screens.delete(id) {
                Ok(()) | Err(StoreError::NotFound) => {}
                Err(_) => {
                    return Err(Refusal::new(
                        StatusCode::INTERNAL_SERVER_ERROR,
                        "restauration impossible",
                    ));
                }
            },
            (Target::Overlay, Some(layout)) => self.overlay.put(layout).map_err(|_| {
                Refusal::new(StatusCode::INTERNAL_SERVER_ERROR, "restauration impossible")
            })?,
            (Target::Overlay, None) => self.overlay.reset().map_err(failed)?,
            (Target::View { view }, before) => self
                .views
                .set(view, before.as_ref().and_then(Value::as_str))
                .map_err(Refusal::invalid)?,
        }
        change.undone = true;
        let bytes = serde_json::to_vec_pretty(&change).unwrap_or_default();
        if let Err(err) = write_file(&path, &bytes) {
            tracing::error!("assistant journal not updated: {err}");
        }
        self.changes.fetch_add(1, Ordering::Relaxed);
        Ok(change)
    }
}

/// The assistant writes its limits in the units shown now (its guide says so): marked with them, so
/// that the dashboard never converts them as an older file's (ticket 510).
fn with_units(doc: &Value) -> Value {
    let mut doc = doc.clone();
    if let Some(map) = doc.as_object_mut() {
        map.entry("units").or_insert(json!(screens::UNITS_REVISION));
    }
    doc
}

fn lock<T>(mutex: &Mutex<T>) -> std::sync::MutexGuard<'_, T> {
    mutex
        .lock()
        .unwrap_or_else(std::sync::PoisonError::into_inner)
}

fn limit(times: &Mutex<Vec<Instant>>, max: usize) -> Result<(), Refusal> {
    let mut times = lock(times);
    let now = Instant::now();
    times.retain(|at| now.duration_since(*at) < Duration::from_secs(60));
    if times.len() >= max {
        return Err(Refusal::new(
            StatusCode::TOO_MANY_REQUESTS,
            "trop de demandes : attendez une minute",
        ));
    }
    times.push(now);
    Ok(())
}

fn now_ms() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |d| i64::try_from(d.as_millis()).unwrap_or(i64::MAX))
}

fn summary(screen: &Value, default: bool, revision: &str) -> Value {
    json!({
        "id": screen.get("id"),
        "name": screen.get("name"),
        "view": screen.get("view"),
        "widgets": screen.get("widgets").and_then(Value::as_array).map_or(0, Vec::len),
        "default": default,
        "revision": revision,
    })
}

fn defaults() -> Vec<Value> {
    DEFAULT_SCREENS
        .iter()
        .filter_map(|text| serde_json::from_str(text).ok())
        .collect()
}

fn default_overlay() -> Value {
    serde_json::from_str(include_str!("../../../../schemas/overlay.default.json"))
        .unwrap_or(Value::Null)
}

/// A revision: a stable hash of the content (FNV-1a), or `"none"`.
#[must_use]
pub fn revision(value: Option<&Value>) -> String {
    let Some(value) = value else {
        return NONE.to_owned();
    };
    let mut hash: u64 = 0xcbf2_9ce4_8422_2325;
    for byte in serde_json::to_vec(value).unwrap_or_default() {
        hash ^= u64::from(byte);
        hash = hash.wrapping_mul(0x0000_0100_0000_01b3);
    }
    format!("{hash:016x}")
}

// --- Validation: the editor's rules ----------------------------------------------------------

fn schema(
    text: &'static str,
    cell: &'static OnceLock<Option<jsonschema::Validator>>,
) -> Option<&'static jsonschema::Validator> {
    cell.get_or_init(|| {
        let schema: Value = serde_json::from_str(text).ok()?;
        jsonschema::validator_for(&schema).ok()
    })
    .as_ref()
}

fn schema_errors(validator: Option<&jsonschema::Validator>, value: &Value) -> Vec<String> {
    let Some(validator) = validator else {
        return vec!["schéma indisponible".into()];
    };
    validator
        .iter_errors(value)
        .take(20)
        .map(|err| {
            let mut text = format!("{} : {err}", err.instance_path());
            if text.chars().count() > 240 {
                text = text.chars().take(240).collect::<String>() + "…";
            }
            text
        })
        .collect()
}

/// The checks of the editor: the JSON schema made from its rules, then the bridge's own.
fn check_screen(screen: &Value) -> Result<(), Refusal> {
    static CELL: OnceLock<Option<jsonschema::Validator>> = OnceLock::new();
    let mut errors = schema_errors(schema(SCREEN_SCHEMA, &CELL), screen);
    if let Err(more) = screens::validate(screen) {
        errors.extend(more);
    }
    if errors.is_empty() {
        Ok(())
    } else {
        errors.truncate(20);
        Err(Refusal::invalid(errors))
    }
}

fn check_overlay(layout: &Value) -> Result<(), Refusal> {
    static CELL: OnceLock<Option<jsonschema::Validator>> = OnceLock::new();
    let mut errors = schema_errors(schema(OVERLAY_SCHEMA, &CELL), layout);
    if let Err(more) = overlay_store::validate(layout) {
        errors.extend(more);
    }
    if errors.is_empty() {
        Ok(())
    } else {
        errors.truncate(20);
        Err(Refusal::invalid(errors))
    }
}

/// The links of a screen or layout (keys `url`, `href`, `link`): https only. No widget has one
/// today; the rule is here for the day one does.
fn links(value: &Value) -> Result<Vec<String>, Refusal> {
    fn walk(value: &Value, found: &mut Vec<String>, refused: &mut bool) {
        match value {
            Value::Object(map) => {
                for (key, item) in map {
                    if let (true, Value::String(url)) =
                        (matches!(key.as_str(), "url" | "href" | "link"), item)
                    {
                        if url.starts_with("https://") {
                            found.push(url.clone());
                        } else {
                            *refused = true;
                        }
                    }
                    walk(item, found, refused);
                }
            }
            Value::Array(items) => items.iter().for_each(|item| walk(item, found, refused)),
            _ => {}
        }
    }
    let (mut found, mut refused) = (Vec::new(), false);
    walk(value, &mut found, &mut refused);
    if refused {
        return Err(Refusal::invalid(vec![
            "lien refusé : https:// seulement".into(),
        ]));
    }
    Ok(found)
}

/// The buttons of a screen, one line each: an action button (`action « label »`) or a widget
/// with buttons (`widget type`).
fn buttons(screen: Option<&Value>) -> Vec<String> {
    let mut list = Vec::new();
    for widget in screen
        .and_then(|s| s.get("widgets"))
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
    {
        let kind = widget
            .get("type")
            .and_then(Value::as_str)
            .unwrap_or_default();
        if kind == "actions" {
            for button in widget
                .get("buttons")
                .and_then(Value::as_array)
                .into_iter()
                .flatten()
            {
                list.push(format!(
                    "{} « {} »",
                    button
                        .get("action")
                        .and_then(Value::as_str)
                        .unwrap_or_default(),
                    button
                        .get("label")
                        .and_then(Value::as_str)
                        .unwrap_or_default()
                ));
            }
        } else if overlay_store::WITH_BUTTONS.contains(&kind) {
            list.push(format!("widget {kind}"));
        }
    }
    list
}

/// The buttons in `after` that were not in `before` (counted: a second copy is new too).
fn added_buttons(before: Option<&Value>, after: &Value) -> Vec<String> {
    let mut old = buttons(before);
    let mut added = Vec::new();
    for button in buttons(Some(after)) {
        if let Some(at) = old.iter().position(|b| *b == button) {
            old.remove(at);
        } else {
            added.push(button);
        }
    }
    added
}

fn flagged_notice(added: &[String], links: &[String]) -> Option<&'static str> {
    (!added.is_empty() || !links.is_empty()).then_some(
        "Flagged to the player: the buttons and links added are listed in the StarDashboard settings. A button only acts when the player clicks it.",
    )
}

// --- Catalogs (static: no value of the game) --------------------------------------------------

fn widget_types() -> Value {
    let schema: Value = serde_json::from_str(SCREEN_SCHEMA).unwrap_or(Value::Null);
    let list: Vec<Value> = schema["properties"]["widgets"]["items"]["oneOf"]
        .as_array()
        .into_iter()
        .flatten()
        .map(|option| {
            let kind = option["properties"]["type"]["const"].clone();
            let on_overlay = kind
                .as_str()
                .is_some_and(|k| !overlay_store::WITH_BUTTONS.contains(&k));
            let mut options = option["properties"].clone();
            if let Some(map) = options.as_object_mut() {
                map.remove("type");
            }
            json!({
                "type": kind,
                "onOverlay": on_overlay,
                "required": option["required"],
                "options": options,
            })
        })
        .collect();
    json!({
        "widgetTypes": list,
        "$defs": schema["$defs"],
        "note": "x, y, w, h are grid cells (the screen's grid). The \"missile\" widget only shows during the game's incoming missile warning. Widgets with buttons are refused on the overlay. \"when\" lists contexts (one of them must hold) then conditions on the game's data ($defs.DataCondition: numbers above, below, between, equal, notEqual a value; states, texts and yes / no \"is\" or \"isNot\" some values), all of them or at least one with \"whenMode\": \"any\". Absent data meets no condition. Conditions only show or hide a widget and never act on the game; their state now is never given here.",
    })
}

// What the assistant learns, made by the web app from the same catalog, descriptions and rules as
// the documentation and the editor (`web/src/lib/mcpContext.ts`, `pnpm docs:data`). Static
// descriptions only: never a value nor the current view.
const DATA_JSON: &str = include_str!("mcp/data.json");
const ACTIONS_JSON: &str = include_str!("mcp/actions.json");
const GUIDE_JSON: &str = include_str!("mcp/guide.json");
const MODELS_JSON: &str = include_str!("mcp/models.json");

fn parsed(text: &str) -> Value {
    serde_json::from_str(text).unwrap_or(Value::Null)
}

/// Text without accents nor case, like the web app's search (`fold`), for the letters of the
/// catalog's languages.
fn fold(text: &str) -> String {
    text.to_lowercase()
        .chars()
        .map(|c| match c {
            'à' | 'á' | 'â' | 'ã' | 'ä' => 'a',
            'ç' => 'c',
            'è' | 'é' | 'ê' | 'ë' => 'e',
            'ì' | 'í' | 'î' | 'ï' => 'i',
            'ñ' => 'n',
            'ò' | 'ó' | 'ô' | 'õ' | 'ö' => 'o',
            'ù' | 'ú' | 'û' | 'ü' => 'u',
            other => other,
        })
        .collect()
}

/// The entries of a catalog in this theme and holding every word of the search, without their
/// search text.
fn filtered(text: &str, theme: Option<&str>, search: Option<&str>) -> Vec<Value> {
    let words: Vec<String> = search
        .map(|s| fold(s).split_whitespace().map(str::to_owned).collect())
        .unwrap_or_default();
    let Value::Array(all) = parsed(text) else {
        return Vec::new();
    };
    all.into_iter()
        .filter(|entry| theme.is_none_or(|t| t.is_empty() || entry["theme"] == t))
        .filter(|entry| {
            let haystack = entry["search"].as_str().unwrap_or_default();
            words.iter().all(|w| haystack.contains(w.as_str()))
        })
        .map(|mut entry| {
            if let Some(map) = entry.as_object_mut() {
                map.remove("search");
            }
            entry
        })
        .collect()
}

fn data_catalog(theme: Option<&str>, search: Option<&str>) -> Value {
    json!({
        "data": filtered(DATA_JSON, theme, search),
        "note": "Descriptions of the data only: their values are never given here. Numbers are in the unit shown (conditions compare in it). Prefer data without \"unsure\". get_guide explains views, conditions and grid rules.",
    })
}

fn action_catalog(theme: Option<&str>, search: Option<&str>) -> Value {
    json!({
        "actions": filtered(ACTIONS_JSON, theme, search),
        "note": "The catalog only, not the actions the running game offers. Nothing here acts on the game: a button placed on a screen acts only when the player clicks it.",
    })
}

fn guide() -> Value {
    parsed(GUIDE_JSON)
}

// --- Journal and backups ---------------------------------------------------------------------

fn list_changes(dir: &Path) -> Vec<(i64, PathBuf)> {
    let mut all: Vec<(i64, PathBuf)> = std::fs::read_dir(dir)
        .map(|entries| {
            entries
                .flatten()
                .filter_map(|entry| {
                    let name = entry.file_name().to_string_lossy().into_owned();
                    let at = name
                        .strip_prefix("mcp-")?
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

fn read_change(path: &Path) -> Option<Change> {
    serde_json::from_slice(&std::fs::read(path).ok()?).ok()
}

fn write_change(dir: &Path, change: &Change) -> std::io::Result<()> {
    std::fs::create_dir_all(dir)?;
    // A new name even for two changes in the same millisecond.
    let mut at = change.at_ms;
    while dir.join(format!("mcp-{at}.json")).exists() {
        at += 1;
    }
    write_file(
        &dir.join(format!("mcp-{at}.json")),
        &serde_json::to_vec_pretty(change).map_err(std::io::Error::other)?,
    )?;
    let mut all = list_changes(dir);
    while all.len() > MAX_CHANGES {
        let (_, oldest) = all.remove(0);
        let _ = std::fs::remove_file(oldest);
    }
    Ok(())
}

fn write_file(path: &Path, bytes: &[u8]) -> std::io::Result<()> {
    if let Some(dir) = path.parent() {
        std::fs::create_dir_all(dir)?;
    }
    let tmp = path.with_extension("tmp");
    std::fs::write(&tmp, bytes)?;
    std::fs::rename(&tmp, path)
}

// --- Token -----------------------------------------------------------------------------------

/// The token's file, next to the settings.
#[must_use]
pub fn token_path(dir: &Path) -> PathBuf {
    dir.join("mcp-token")
}

/// The token, unsealed, as the relay sends it (hex).
#[must_use]
pub fn read_token_text(dir: &Path) -> Option<String> {
    let sealed = std::fs::read_to_string(token_path(dir)).ok()?;
    unseal(sealed.trim())
}

fn read_token(dir: &Path) -> Option<[u8; 32]> {
    unhex(&read_token_text(dir)?)?.try_into().ok()
}

/// Sealed for this Windows user (DPAPI). Elsewhere (development only) kept as is.
fn seal(text: &str) -> Option<String> {
    if cfg!(windows) {
        crate::settings::secret::protect(text)
    } else {
        Some(format!("plain:{text}"))
    }
}

fn unseal(sealed: &str) -> Option<String> {
    if cfg!(windows) {
        crate::settings::secret::unprotect(sealed)
    } else {
        sealed.strip_prefix("plain:").map(str::to_owned)
    }
}

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

fn unhex(text: &str) -> Option<Vec<u8>> {
    if !text.len().is_multiple_of(2) || !text.is_ascii() {
        return None;
    }
    (0..text.len())
        .step_by(2)
        .map(|i| u8::from_str_radix(&text[i..i + 2], 16).ok())
        .collect()
}

/// Equal bytes, in a time that does not depend on where they differ.
fn same_bytes(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() {
        return false;
    }
    let diff = a.iter().zip(b).fold(0u8, |acc, (x, y)| acc | (x ^ y));
    std::hint::black_box(diff) == 0
}

// --- Routes ----------------------------------------------------------------------------------

/// The assistant's routes, with their own state: never the game's.
pub fn routes(mcp: Arc<McpConfig>) -> Router {
    Router::new()
        .route(
            "/api/mcp/call",
            post(call_tool).layer(DefaultBodyLimit::max(MAX_BYTES)),
        )
        .route(
            "/api/mcp",
            get(get_state)
                .put(put_state)
                .layer(DefaultBodyLimit::max(1024)),
        )
        .route(
            "/api/mcp/token",
            post(renew_token).layer(DefaultBodyLimit::max(1024)),
        )
        .route(
            "/api/mcp/undo",
            post(undo_from_ui).layer(DefaultBodyLimit::max(1024)),
        )
        .route("/api/mcp/changes", get(get_changes))
        .with_state(mcp)
}

#[derive(Deserialize)]
struct Call {
    tool: String,
    #[serde(default)]
    arguments: Value,
}

/// A tool call from the relay: from this PC, not from a web page, with the token.
async fn call_tool(
    State(mcp): State<Arc<McpConfig>>,
    crate::server::FromThisPc(local): crate::server::FromThisPc,
    headers: HeaderMap,
    body: axum::body::Bytes,
) -> Response {
    if !local {
        return Refusal::new(StatusCode::FORBIDDEN, "seulement depuis ce PC").into_response();
    }
    if headers.contains_key(header::ORIGIN) {
        return Refusal::new(StatusCode::FORBIDDEN, "refusé depuis une page web").into_response();
    }
    if !mcp.enabled() {
        return Refusal::new(
            StatusCode::FORBIDDEN,
            "assistant désactivé : activez-le dans les Réglages de StarDashboard",
        )
        .into_response();
    }
    let authorization = headers
        .get(header::AUTHORIZATION)
        .and_then(|v| v.to_str().ok());
    if !mcp.authorized(authorization) {
        return Refusal::new(StatusCode::UNAUTHORIZED, "jeton refusé").into_response();
    }
    if let Err(refusal) = mcp.limit_calls() {
        return refusal.into_response();
    }
    let Ok(call) = serde_json::from_slice::<Call>(&body) else {
        return Refusal::new(StatusCode::BAD_REQUEST, "JSON invalide").into_response();
    };
    let mcp2 = mcp.clone();
    match tokio::task::spawn_blocking(move || mcp2.call(&call.tool, &call.arguments)).await {
        Ok(Ok(result)) => Json(json!({ "result": result })).into_response(),
        Ok(Err(refusal)) => refusal.into_response(),
        Err(_) => Refusal::new(StatusCode::INTERNAL_SERVER_ERROR, "erreur interne").into_response(),
    }
}

/// The interface's checks: from this PC, from the dashboard itself.
fn from_dashboard(local: bool, headers: &HeaderMap) -> Result<(), Refusal> {
    if !crate::server::same_origin(headers) {
        return Err(Refusal::new(StatusCode::FORBIDDEN, "origine refusée"));
    }
    if !local {
        return Err(Refusal::new(
            StatusCode::FORBIDDEN,
            "réglable seulement depuis le PC où tourne StarDashboard",
        ));
    }
    Ok(())
}

fn state_json(mcp: &McpConfig) -> Value {
    let journal: Vec<Value> = mcp
        .journal()
        .into_iter()
        .map(|change| {
            json!({
                "atMs": change.at_ms,
                "tool": change.tool,
                "target": change.target,
                "addedButtons": change.added_buttons,
                "links": change.links,
                "undone": change.undone,
            })
        })
        .collect();
    json!({
        "enabled": mcp.enabled(),
        "changes": mcp.changes(),
        "journal": journal,
        "command": std::env::current_exe().ok().map(|exe| exe.display().to_string()),
    })
}

async fn get_state(
    State(mcp): State<Arc<McpConfig>>,
    crate::server::FromThisPc(local): crate::server::FromThisPc,
    headers: HeaderMap,
) -> Response {
    if let Err(refusal) = from_dashboard(local, &headers) {
        return refusal.into_response();
    }
    Json(state_json(&mcp)).into_response()
}

#[derive(Deserialize)]
struct Enable {
    enabled: bool,
}

async fn put_state(
    State(mcp): State<Arc<McpConfig>>,
    crate::server::FromThisPc(local): crate::server::FromThisPc,
    headers: HeaderMap,
    body: axum::body::Bytes,
) -> Response {
    if let Err(refusal) = from_dashboard(local, &headers) {
        return refusal.into_response();
    }
    let Ok(Enable { enabled }) = serde_json::from_slice(&body) else {
        return Refusal::new(StatusCode::BAD_REQUEST, "JSON invalide").into_response();
    };
    match mcp.set_enabled(enabled) {
        Ok(()) => {
            tracing::info!(enabled, "configuration assistant");
            Json(state_json(&mcp)).into_response()
        }
        Err(refusal) => refusal.into_response(),
    }
}

async fn renew_token(
    State(mcp): State<Arc<McpConfig>>,
    crate::server::FromThisPc(local): crate::server::FromThisPc,
    headers: HeaderMap,
) -> Response {
    if let Err(refusal) = from_dashboard(local, &headers) {
        return refusal.into_response();
    }
    match mcp.new_token() {
        Ok(()) => {
            tracing::info!("assistant token renewed");
            Json(state_json(&mcp)).into_response()
        }
        Err(refusal) => refusal.into_response(),
    }
}

#[derive(Deserialize, Default)]
struct Undo {
    #[serde(default)]
    force: bool,
}

/// Undo from the interface: a later change of the player is only overwritten once confirmed.
async fn undo_from_ui(
    State(mcp): State<Arc<McpConfig>>,
    crate::server::FromThisPc(local): crate::server::FromThisPc,
    headers: HeaderMap,
    body: axum::body::Bytes,
) -> Response {
    if let Err(refusal) = from_dashboard(local, &headers) {
        return refusal.into_response();
    }
    let Undo { force } = serde_json::from_slice(&body).unwrap_or_default();
    match mcp.undo(force) {
        Ok(_) => Json(state_json(&mcp)).into_response(),
        Err(refusal) => refusal.into_response(),
    }
}

/// How many changes so far: the editors and the dashboard reload when it moves.
async fn get_changes(State(mcp): State<Arc<McpConfig>>, headers: HeaderMap) -> Response {
    if !crate::server::same_origin(&headers) {
        return Refusal::new(StatusCode::FORBIDDEN, "origine refusée").into_response();
    }
    Json(json!({ "changes": mcp.changes() })).into_response()
}

// --- Tool list, for the relay ------------------------------------------------------------------

/// The tools, as the MCP `tools/list` gives them. The whitelist: `McpConfig::call` knows no other.
#[must_use]
pub fn tool_list() -> Value {
    let none = json!({ "type": "object", "properties": {}, "additionalProperties": false });
    let themes: Vec<Value> = guide()["themes"]
        .as_array()
        .map(|list| list.iter().map(|t| t["id"].clone()).collect())
        .unwrap_or_default();
    let filter = json!({ "type": "object", "properties": { "theme": { "type": "string", "enum": themes }, "search": { "type": "string", "maxLength": 80 } }, "additionalProperties": false });
    let tool = |name: &str, description: &str, schema: Value| json!({ "name": name, "description": description, "inputSchema": schema });
    let revision = json!({ "type": "string", "description": "The revision read with get_screen / get_overlay, or \"none\" for a new one." });
    json!([
        tool(
            "list_screens",
            "Lists the dashboard screens (player's and default ones) with their revision, and the screen chosen for each view (on_foot, pilot, crew, mining).",
            none.clone()
        ),
        tool(
            "get_screen",
            "Reads one screen (JSON) and its revision.",
            json!({ "type": "object", "properties": { "id": { "type": "string" } }, "required": ["id"], "additionalProperties": false })
        ),
        tool(
            "save_screen",
            "Creates or replaces a screen, checked like in the editor. Needs the revision read before (\"none\" for a new screen or to replace a default one); refused if it changed since. Added action buttons are flagged to the player.",
            json!({ "type": "object", "properties": { "screen": { "type": "object" }, "baseRevision": revision.clone() }, "required": ["screen", "baseRevision"], "additionalProperties": false })
        ),
        tool(
            "delete_screen",
            "Deletes a screen of the player. Default screens and the last screen cannot be deleted.",
            json!({ "type": "object", "properties": { "id": { "type": "string" }, "baseRevision": revision.clone() }, "required": ["id", "baseRevision"], "additionalProperties": false })
        ),
        tool(
            "set_view_screen",
            "Chooses the screen shown for a view, or the default one with screenId null.",
            json!({ "type": "object", "properties": { "view": { "type": "string", "enum": ["on_foot", "pilot", "crew", "mining"] }, "screenId": { "type": ["string", "null"] } }, "required": ["view", "screenId"], "additionalProperties": false })
        ),
        tool(
            "get_overlay",
            "Reads the in-game overlay layout (positions in % of the screen) and its revision.",
            none.clone()
        ),
        tool(
            "save_overlay",
            "Saves the overlay layout, checked like in the overlay editor. Needs the revision read before. Does not turn the overlay on.",
            json!({ "type": "object", "properties": { "layout": { "type": "object" }, "baseRevision": revision }, "required": ["layout", "baseRevision"], "additionalProperties": false })
        ),
        tool(
            "list_widget_types",
            "The widget types and their options (JSON schema).",
            none.clone()
        ),
        tool(
            "list_data",
            "The game data a widget can show: names (fr, en), theme, type, unit, range, states, warning limits, description, unsure flag. Never a value. Filter by theme and search (words of the name, id or unit).",
            filter.clone()
        ),
        tool(
            "list_actions",
            "The catalog of game actions a button can carry, with names, theme and description (the game is never acted on). Filter by theme and search.",
            filter
        ),
        tool(
            "list_widget_models",
            "Ready-made widgets of the editors' gallery: alerts with their conditions (low shields, low fuel, hunger, thirst, overheating…) and common readings, named and described.",
            none.clone()
        ),
        tool(
            "get_guide",
            "How the dashboard works: the 4 views and how they switch, quantum, the overlay, how a screen's view, set_view_screen, an overlay item's show and a widget's when (contexts and conditions on the data) fit together, grid rules, recommended sizes, and one complete screen and overlay example. Read it first.",
            none.clone()
        ),
        tool(
            "undo_last_change",
            "Undoes the assistant's last change, unless the player changed the same thing since.",
            none
        ),
    ])
}

#[cfg(test)]
mod tests {
    use super::*;

    struct Views(Mutex<BTreeMap<String, String>>);

    impl ViewScreens for Views {
        fn get(&self) -> BTreeMap<String, String> {
            lock(&self.0).clone()
        }
        fn set(&self, view: &str, screen: Option<&str>) -> Result<(), Vec<String>> {
            let mut map = lock(&self.0);
            match screen {
                Some(id) => map.insert(view.to_owned(), id.to_owned()),
                None => map.remove(view),
            };
            Ok(())
        }
    }

    pub(crate) fn config(dir: &Path) -> Arc<McpConfig> {
        Arc::new(McpConfig::new(
            Arc::new(ScreenStore::new(dir.join("screens"))),
            Arc::new(OverlayStore::new(dir.join("overlay.json"))),
            Arc::new(Views(Mutex::new(BTreeMap::new()))),
            dir.to_owned(),
        ))
    }

    fn screen(id: &str) -> Value {
        json!({
            "schemaVersion": 1, "id": id, "name": "Essai", "grid": { "columns": 4, "rows": 2 },
            "widgets": [{ "type": "ship", "x": 0, "y": 0, "w": 4, "h": 1 }]
        })
    }

    fn save(mcp: &McpConfig, screen: &Value, base: &str) -> Result<Value, Refusal> {
        mcp.call(
            "save_screen",
            &json!({ "screen": screen, "baseRevision": base }),
        )
    }

    #[test]
    fn sees_nothing_of_the_game() {
        // The module names none of what holds a value of the game or acts on it.
        let source = include_str!("mcp_config.rs");
        // The code, without its comments (they may explain what it never receives).
        let code: String = source
            .split("#[cfg(test)]")
            .next()
            .unwrap()
            .lines()
            .filter(|line| !line.trim_start().starts_with("//"))
            .collect::<Vec<_>>()
            .join("\n");
        for word in [
            "hub",
            "Hub",
            "Snapshot",
            "GameLink",
            "game_link",
            "playtime",
            "PlayStore",
            "passphrase",
            "export",
            "gamelogs",
            "importer",
            "recorder",
            "actions::",
            "SettingsStore",
            "Settings {",
            "BridgeStatus",
            "FieldValue",
            "TelemetryStream",
            "trigger",
            "sc_telemetry",
            "status::",
        ] {
            assert!(!code.contains(word), "mcp_config names « {word} »");
        }
    }

    #[test]
    fn the_tools_are_a_closed_list() {
        let dir = tempfile::tempdir().unwrap();
        let mcp = config(dir.path());
        let names: Vec<String> = tool_list()
            .as_array()
            .unwrap()
            .iter()
            .map(|t| t["name"].as_str().unwrap().to_owned())
            .collect();
        assert_eq!(names.len(), 13);
        for name in [
            "trigger",
            "get_settings",
            "set_settings",
            "export",
            "status",
            "logs",
            "get_fields",
        ] {
            let refused = mcp.call(name, &json!({})).unwrap_err();
            assert_eq!(refused.code, StatusCode::NOT_FOUND, "{name}");
        }
    }

    #[test]
    fn saves_with_the_editor_rules_and_a_base_revision() {
        let dir = tempfile::tempdir().unwrap();
        let mcp = config(dir.path());
        // New screen: "none".
        let saved = save(&mcp, &screen("essai"), NONE).unwrap();
        let first = saved["revision"].as_str().unwrap().to_owned();
        // Stale revision: conflict.
        let mut changed = screen("essai");
        changed["name"] = json!("Autre");
        assert_eq!(
            save(&mcp, &changed, NONE).unwrap_err().code,
            StatusCode::CONFLICT
        );
        save(&mcp, &changed, &first).unwrap();
        // The editor's rules: unknown option, unknown field id pattern, outside the grid.
        let mut bad = screen("essai2");
        bad["widgets"][0]["colour"] = json!("red");
        assert!(save(&mcp, &bad, NONE).is_err());
        let mut bad = screen("essai2");
        bad["widgets"][0]["w"] = json!(9);
        assert!(save(&mcp, &bad, NONE).is_err());
        // Without a revision: refused.
        assert!(
            mcp.call("save_screen", &json!({ "screen": screen("x") }))
                .is_err()
        );
    }

    #[test]
    fn writes_conditions_on_the_data_and_never_learns_whether_they_hold() {
        let dir = tempfile::tempdir().unwrap();
        let mcp = config(dir.path());
        let mut with = screen("conditions");
        with["widgets"][0]["when"] = json!([
            "pilot",
            { "field": "shields", "op": "below", "value": 30 },
            { "field": "gear", "op": "is", "values": ["DEPLOYED"] }
        ]);
        with["widgets"][0]["whenMode"] = json!("any");
        let saved = save(&mcp, &with, NONE).unwrap();
        // The answer says what was saved, not whether the conditions hold now.
        let text = saved.to_string();
        assert!(!text.contains("met") && !text.contains("shown"), "{text}");
        let read = mcp
            .call("get_screen", &json!({ "id": "conditions" }))
            .unwrap();
        assert_eq!(read["screen"]["widgets"][0]["when"][1]["value"], json!(30));
        // Refused like in the editor: an action in a condition, a value missing.
        let mut bad = screen("conditions2");
        bad["widgets"][0]["when"] =
            json!([{ "field": "gear", "op": "is", "values": ["DEPLOYED"], "action": "v_lights" }]);
        assert!(save(&mcp, &bad, NONE).is_err());
        bad["widgets"][0]["when"] = json!([{ "field": "shields", "op": "between", "value": 1 }]);
        assert!(save(&mcp, &bad, NONE).is_err());
        // The widget types describe the conditions, with their shared definition.
        let types = mcp.call("list_widget_types", &json!({})).unwrap();
        assert!(types["$defs"]["DataCondition"].is_object());
    }

    #[test]
    fn flags_the_buttons_it_adds() {
        let dir = tempfile::tempdir().unwrap();
        let mcp = config(dir.path());
        let mut with = screen("boutons");
        with["widgets"][0] = json!({ "type": "actions", "x": 0, "y": 0, "w": 4, "h": 1,
            "buttons": [{ "action": "v_lights", "label": "Feux" }] });
        let saved = save(&mcp, &with, NONE).unwrap();
        assert_eq!(saved["addedButtons"], json!(["v_lights « Feux »"]));
        assert!(saved["notice"].is_string());
        assert_eq!(mcp.journal()[0].added_buttons, ["v_lights « Feux »"]);
        // Same buttons again: nothing new.
        let again = save(&mcp, &with, saved["revision"].as_str().unwrap()).unwrap();
        assert_eq!(again["addedButtons"], json!([]));
    }

    #[test]
    fn links_are_https_only_and_flagged() {
        assert!(links(&json!({ "a": { "url": "http://exemple.org" } })).is_err());
        assert!(links(&json!({ "a": { "href": "javascript:alert(1)" } })).is_err());
        assert_eq!(
            links(&json!({ "a": [{ "link": "https://exemple.org" }] })).unwrap(),
            ["https://exemple.org"]
        );
    }

    #[test]
    fn never_deletes_a_default_screen_and_keeps_the_view_map() {
        let dir = tempfile::tempdir().unwrap();
        let mcp = config(dir.path());
        assert_eq!(
            mcp.call(
                "delete_screen",
                &json!({ "id": "pilot", "baseRevision": NONE })
            )
            .unwrap_err()
            .code,
            StatusCode::CONFLICT
        );
        mcp.call(
            "set_view_screen",
            &json!({ "view": "pilot", "screenId": "crew" }),
        )
        .unwrap();
        assert_eq!(mcp.list_screens()["viewScreens"]["pilot"], "crew");
        assert!(
            mcp.call(
                "set_view_screen",
                &json!({ "view": "pilot", "screenId": "inconnu" })
            )
            .is_err()
        );
        assert!(
            mcp.call(
                "set_view_screen",
                &json!({ "view": "réseau", "screenId": "crew" })
            )
            .is_err()
        );
        mcp.call("undo_last_change", &json!({})).unwrap();
        assert!(mcp.list_screens()["viewScreens"].get("pilot").is_none());
    }

    #[test]
    fn undo_never_overwrites_a_later_change_of_the_player() {
        let dir = tempfile::tempdir().unwrap();
        let mcp = config(dir.path());
        save(&mcp, &screen("essai"), NONE).unwrap();
        // The player changes it in the editor.
        let mut theirs = screen("essai");
        theirs["name"] = json!("À moi");
        mcp.screens.put("essai", &theirs).unwrap();
        let refused = mcp.call("undo_last_change", &json!({})).unwrap_err();
        assert_eq!(refused.code, StatusCode::CONFLICT);
        assert_eq!(mcp.player_screen("essai").unwrap()["name"], "À moi");
        // From the interface, once confirmed: the screen the assistant created goes away.
        mcp.undo(true).unwrap();
        assert!(mcp.player_screen("essai").is_none());
        assert!(mcp.journal()[0].undone);
        assert_eq!(
            mcp.call("undo_last_change", &json!({})).unwrap_err().code,
            StatusCode::NOT_FOUND
        );
    }

    #[test]
    fn overlay_saved_checked_and_undone() {
        let dir = tempfile::tempdir().unwrap();
        let mcp = config(dir.path());
        let read = mcp.call("get_overlay", &json!({})).unwrap();
        assert_eq!(read["saved"], false);
        let mut layout = read["layout"].clone();
        layout["name"] = json!("Mon overlay");
        mcp.call(
            "save_overlay",
            &json!({ "layout": layout, "baseRevision": NONE }),
        )
        .unwrap();
        let mut bad = layout.clone();
        bad["items"] = json!([{ "widget": { "type": "actions", "x": 0, "y": 0, "w": 1, "h": 1,
            "buttons": [{ "action": "v_lights", "label": "Feux" }] },
            "x": 0, "y": 0, "w": 10, "h": 10, "opacity": 1, "show": [] }]);
        let base = mcp.call("get_overlay", &json!({})).unwrap()["revision"].clone();
        assert!(
            mcp.call(
                "save_overlay",
                &json!({ "layout": bad, "baseRevision": base })
            )
            .is_err()
        );
        mcp.call("undo_last_change", &json!({})).unwrap();
        assert!(mcp.overlay.get().is_none());
    }

    #[test]
    fn the_journal_keeps_twenty_changes() {
        let dir = tempfile::tempdir().unwrap();
        let mcp = config(dir.path());
        let mut base = NONE.to_owned();
        for i in 0..25 {
            let mut s = screen("essai");
            s["name"] = json!(format!("Essai {i}"));
            base = save(&mcp, &s, &base).unwrap()["revision"]
                .as_str()
                .unwrap()
                .to_owned();
        }
        assert_eq!(mcp.journal().len(), MAX_CHANGES);
    }

    #[test]
    fn the_catalogs_hold_no_value() {
        let types = widget_types();
        let list = types["widgetTypes"].as_array().unwrap();
        assert_eq!(list.len(), screens::WIDGET_TYPES.len());
        assert!(
            list.iter()
                .any(|t| t["type"] == "missile" && t["onOverlay"] == true)
        );
        assert!(
            list.iter()
                .any(|t| t["type"] == "actions" && t["onOverlay"] == false)
        );
        let data = data_catalog(None, None);
        assert!(
            data["data"]
                .as_array()
                .unwrap()
                .iter()
                .all(|d| d.get("value").is_none())
        );
        let actions = action_catalog(None, None);
        assert!(actions["actions"].as_array().unwrap().len() > 10);
    }

    #[test]
    fn describes_the_same_data_and_actions_as_the_bridge() {
        // The web app makes the files from its catalog: they must name the bridge's fields and actions.
        let data = data_catalog(None, None);
        let ids: Vec<&str> = data["data"]
            .as_array()
            .unwrap()
            .iter()
            .map(|d| d["id"].as_str().unwrap())
            .collect();
        let game: Vec<&str> = ids
            .iter()
            .copied()
            .filter(|id| !id.starts_with("sd."))
            .collect();
        let catalog: Vec<&str> = sc_field_catalog::FIELDS.iter().map(|def| def.id).collect();
        assert_eq!(game, catalog);
        assert!(ids.contains(&"sd.play_total") && ids.contains(&"sd.shard"));
        let mut known: Vec<&str> = sc_field_catalog::FIELDS
            .iter()
            .flat_map(|def| match def.access {
                sc_field_catalog::Access::ReadOnly => vec![],
                sc_field_catalog::Access::Toggle { action, .. } => vec![action],
                sc_field_catalog::Access::Cycle { forward, back } => vec![forward, back],
            })
            .chain(crate::demo::STANDALONE_ACTIONS.iter().copied())
            .collect();
        known.sort_unstable();
        known.dedup();
        let actions = action_catalog(None, None);
        let listed: Vec<&str> = actions["actions"]
            .as_array()
            .unwrap()
            .iter()
            .map(|a| a["action"].as_str().unwrap())
            .collect();
        assert_eq!(listed, known);
        // Each entry is described; the search text stays inside.
        for entry in data["data"].as_array().unwrap() {
            assert!(entry["description"]["en"].is_string(), "{entry}");
            assert!(entry.get("search").is_none() && entry.get("value").is_none());
        }
    }

    #[test]
    fn filters_the_data_by_theme_and_search() {
        let quantum = data_catalog(Some("quantum"), None);
        let list = quantum["data"].as_array().unwrap();
        assert!(!list.is_empty() && list.iter().all(|d| d["theme"] == "quantum"));
        // Accents and case do not matter; every word must be found.
        let found = data_catalog(None, Some("CARBURANT hydrogène"));
        let ids: Vec<&Value> = found["data"]
            .as_array()
            .unwrap()
            .iter()
            .map(|d| &d["id"])
            .collect();
        assert_eq!(ids, [&json!("h2_fuel")]);
        assert!(
            data_catalog(None, Some("zzz")).as_object().unwrap()["data"]
                .as_array()
                .unwrap()
                .is_empty()
        );
        let actions = action_catalog(None, Some("quantum"));
        assert!(
            actions["actions"]
                .as_array()
                .unwrap()
                .iter()
                .any(|a| a["action"] == "v_set_quantum_mode")
        );
    }

    #[test]
    fn the_guide_examples_save_like_any_screen_and_overlay() {
        let dir = tempfile::tempdir().unwrap();
        let mcp = config(dir.path());
        // Every ready-made widget saves on a screen; those without buttons on the overlay too.
        let models = mcp.call("list_widget_models", &json!({})).unwrap();
        let models = models["models"].as_array().unwrap();
        assert!(models.len() >= 20);
        let place = |m: &Value, y: usize| {
            let mut widget = m["widget"].clone();
            widget["x"] = json!(0);
            widget["y"] = json!(y);
            widget["w"] = json!(m["size"]["w"].as_u64().unwrap().min(12));
            widget["h"] = json!(1);
            widget
        };
        for (n, chunk) in models.chunks(20).enumerate() {
            let widgets: Vec<Value> = chunk.iter().enumerate().map(|(y, m)| place(m, y)).collect();
            let screen = json!({ "schemaVersion": 1, "id": format!("models-{n}"), "name": "Models", "grid": { "columns": 12, "rows": 24 }, "widgets": widgets });
            save(&mcp, &screen, NONE).unwrap();
        }
        let items: Vec<Value> = models
            .iter()
            .filter(|m| m["onOverlay"] == true)
            .map(|m| json!({ "widget": place(m, 0), "x": 0, "y": 0, "w": 20, "h": 10, "opacity": 1, "show": [] }))
            .collect();
        assert!(items.len() < models.len());
        let overlay = json!({ "schemaVersion": 1, "name": "Models", "hideWhenDisconnected": false, "items": items });
        let saved = mcp
            .call(
                "save_overlay",
                &json!({ "layout": overlay, "baseRevision": NONE }),
            )
            .unwrap();
        let revision = saved["revision"].as_str().unwrap().to_owned();
        let guide = mcp.call("get_guide", &json!({})).unwrap();
        assert_eq!(guide["views"]["list"].as_array().unwrap().len(), 4);
        save(&mcp, &guide["examples"]["screen"], NONE).unwrap();
        mcp.call(
            "save_overlay",
            &json!({ "layout": guide["examples"]["overlay"], "baseRevision": revision }),
        )
        .unwrap();
        // Rules only: no value of the game, no current view, nothing that acts.
        let mut rules = guide.clone();
        rules.as_object_mut().unwrap().remove("examples");
        let text = rules.to_string();
        for word in ["\"value\":", "\"current", "\"view\":", "\"met\""] {
            assert!(!text.contains(word), "{word}");
        }
    }

    #[test]
    fn the_token_is_compared_whole() {
        let dir = tempfile::tempdir().unwrap();
        let mcp = config(dir.path());
        assert!(!mcp.enabled());
        mcp.set_enabled(true).unwrap();
        let token = read_token_text(dir.path()).unwrap();
        assert_eq!(token.len(), 64);
        assert!(mcp.authorized(Some(&format!("Bearer {token}"))));
        assert!(!mcp.authorized(Some(&format!("Bearer {}", &token[..62]))));
        assert!(!mcp.authorized(Some(&token)));
        assert!(!mcp.authorized(None));
        // Renewed: the old one is refused.
        mcp.new_token().unwrap();
        assert!(!mcp.authorized(Some(&format!("Bearer {token}"))));
        // Kept on disk: on next start, on with the same token.
        let again = config(dir.path());
        assert!(again.enabled());
        assert!(again.authorized(Some(&format!(
            "Bearer {}",
            read_token_text(dir.path()).unwrap()
        ))));
    }

    #[test]
    fn limits_the_rate_of_changes() {
        let dir = tempfile::tempdir().unwrap();
        let mcp = config(dir.path());
        let mut refused = None;
        for _ in 0..=MAX_WRITES_PER_MINUTE {
            if let Err(r) = mcp.call("undo_last_change", &json!({}))
                && r.code == StatusCode::TOO_MANY_REQUESTS
            {
                refused = Some(r);
            }
        }
        assert!(refused.is_some());
    }

    async fn post_call(
        mcp: Arc<McpConfig>,
        peer: [u8; 4],
        origin: Option<&str>,
        token: Option<String>,
    ) -> StatusCode {
        use tower::ServiceExt;
        let mut request = axum::http::Request::builder()
            .method("POST")
            .uri("/api/mcp/call")
            .header(header::HOST, "127.0.0.1:2943")
            .extension(axum::extract::ConnectInfo(std::net::SocketAddr::from((
                peer, 50000,
            ))));
        if let Some(origin) = origin {
            request = request.header(header::ORIGIN, origin);
        }
        if let Some(token) = token {
            request = request.header(header::AUTHORIZATION, format!("Bearer {token}"));
        }
        let body = axum::body::Body::from(r#"{"tool":"list_screens","arguments":{}}"#);
        routes(mcp)
            .oneshot(request.body(body).unwrap())
            .await
            .unwrap()
            .status()
    }

    #[tokio::test]
    async fn the_route_is_for_the_relay_on_this_pc_only() {
        let dir = tempfile::tempdir().unwrap();
        let mcp = config(dir.path());
        // Off by default.
        assert_eq!(
            post_call(mcp.clone(), [127, 0, 0, 1], None, None).await,
            StatusCode::FORBIDDEN
        );
        mcp.set_enabled(true).unwrap();
        let token = read_token_text(dir.path());
        assert_eq!(
            post_call(mcp.clone(), [127, 0, 0, 1], None, token.clone()).await,
            StatusCode::OK
        );
        // From the local network, from a web page, without or with a wrong token: refused.
        assert_eq!(
            post_call(mcp.clone(), [192, 168, 1, 20], None, token.clone()).await,
            StatusCode::FORBIDDEN
        );
        assert_eq!(
            post_call(
                mcp.clone(),
                [127, 0, 0, 1],
                Some("http://127.0.0.1:2943"),
                token.clone()
            )
            .await,
            StatusCode::FORBIDDEN
        );
        assert_eq!(
            post_call(mcp.clone(), [127, 0, 0, 1], None, None).await,
            StatusCode::UNAUTHORIZED
        );
        assert_eq!(
            post_call(mcp.clone(), [127, 0, 0, 1], None, Some("ab".repeat(32))).await,
            StatusCode::UNAUTHORIZED
        );
        // Turned off again: refused even with the token.
        mcp.set_enabled(false).unwrap();
        assert_eq!(
            post_call(mcp, [127, 0, 0, 1], None, token).await,
            StatusCode::FORBIDDEN
        );
    }

    #[test]
    fn its_messages_hold_no_value() {
        // Every refusal is a fixed text or the checker's words about the sent JSON.
        let dir = tempfile::tempdir().unwrap();
        let mcp = config(dir.path());
        for (tool, arguments) in [
            ("get_screen", json!({ "id": "absent" })),
            (
                "delete_screen",
                json!({ "id": "absent", "baseRevision": NONE }),
            ),
            (
                "save_overlay",
                json!({ "layout": {}, "baseRevision": NONE }),
            ),
            ("undo_last_change", json!({})),
        ] {
            let refusal = mcp.call(tool, &arguments).unwrap_err();
            assert!(refusal.errors.iter().all(|e| e.len() < 400), "{tool}");
        }
    }
}
