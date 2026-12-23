//! Writes the web app's field catalog, `web/src/lib/catalog.gen.ts`, from the SDK's field catalog
//! (`fields.toml`, compiled into `sc-field-catalog`).
//!
//! ```text
//! cargo run -p sd-bridge --example gen_catalog            # writes the file
//! cargo run -p sd-bridge --example gen_catalog -- --check # fails if the file is out of date
//! ```

use std::path::PathBuf;
use std::process::ExitCode;

use sc_field_catalog::{Access, FIELDS, FieldDef, Kind, Limits, Shape, Source};
use serde_json::{Map, Value, json};

fn main() -> ExitCode {
    let check = std::env::args().any(|arg| arg == "--check");
    let path =
        PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../../web/src/lib/catalog.gen.ts");
    let generated = render();
    if check {
        let current = std::fs::read_to_string(&path).unwrap_or_default();
        if current.replace("\r\n", "\n") == generated {
            println!("{} is up to date ({} fields)", path.display(), FIELDS.len());
            return ExitCode::SUCCESS;
        }
        eprintln!(
            "{} is out of date: run `cargo run -p sd-bridge --example gen_catalog`",
            path.display()
        );
        return ExitCode::FAILURE;
    }
    if let Err(err) = std::fs::write(&path, generated) {
        eprintln!("cannot write {}: {err}", path.display());
        return ExitCode::FAILURE;
    }
    println!("wrote {} ({} fields)", path.display(), FIELDS.len());
    ExitCode::SUCCESS
}

fn render() -> String {
    let mut out = String::from(HEADER);
    out.push_str("export const FIELDS = [\n");
    for def in FIELDS {
        let entry = serde_json::to_string(&field(def)).expect("JSON");
        out.push_str("  ");
        out.push_str(&entry);
        out.push_str(",\n");
    }
    out.push_str("] as const satisfies readonly FieldDef[]\n\n");
    out.push_str("/** Identifier of a field of the catalog. */\n");
    out.push_str("export type FieldId = (typeof FIELDS)[number]['id']\n");
    out
}

fn field(def: &FieldDef) -> Value {
    let mut entry = Map::new();
    entry.insert("id".into(), json!(def.id));
    match def.source {
        Source::Path(path) => entry.insert("path".into(), json!(path)),
        Source::Extract(name) => entry.insert("extract".into(), json!(name)),
    };
    entry.insert("label".into(), json!(def.label));
    entry.insert(
        "longLabel".into(),
        json!(def.long_label.unwrap_or(def.label)),
    );
    let percent = PERCENT.contains(&def.id);
    if let Some(unit) = def.unit.or(percent.then_some("%")) {
        entry.insert("unit".into(), json!(unit));
    }
    entry.insert("kind".into(), json!(kind(def.kind)));
    entry.insert("shape".into(), json!(shape(def.shape)));
    if let Some(states) = def.states() {
        let states: Vec<Value> = states
            .iter()
            .map(|state| json!({ "ordinal": state.ordinal, "name": state.name }))
            .collect();
        entry.insert("states".into(), Value::Array(states));
    }
    entry.insert("access".into(), access(def.access));
    if percent {
        entry.insert("precision".into(), json!(0));
        entry.insert("multiply".into(), json!(100.0));
    } else {
        if let Some(precision) = def.precision {
            entry.insert("precision".into(), json!(precision));
        }
        if let Some(transform) = def.transform {
            entry.insert("multiply".into(), json!(transform.multiply));
        }
    }
    if let Some(limits) = limits(&def.low) {
        entry.insert("low".into(), limits);
    }
    if let Some(limits) = limits(&def.high) {
        entry.insert("high".into(), limits);
    }
    Value::Object(entry)
}

/// Proportions from 0 to 1 that the SDK's catalog leaves without a unit, shown in % like the fuel
/// and the shields (ticket 510). Saved screens convert their limits once (`web/src/lib/units.ts`).
const PERCENT: [&str; 2] = ["boost_reserves", "boost_output"];

fn kind(kind: Kind) -> &'static str {
    match kind {
        Kind::Scalar => "scalar",
        Kind::Ratio01 => "ratio01",
        Kind::Gauge => "gauge",
        Kind::Enum => "enum",
        Kind::Bool => "bool",
        Kind::Count => "count",
    }
}

fn shape(shape: Shape) -> &'static str {
    match shape {
        Shape::F32 | Shape::I32 | Shape::I64 | Shape::U32 => "number",
        Shape::Bool => "bool",
        Shape::Str => "string",
        Shape::Enum(_) => "enum",
        Shape::Gauge => "gauge",
        Shape::Availability => "availability",
    }
}

fn access(access: Access) -> Value {
    match access {
        Access::ReadOnly => json!({ "kind": "readOnly" }),
        Access::Toggle { action, invert } => {
            json!({ "kind": "toggle", "action": action, "invert": invert })
        }
        Access::Cycle { forward, back } => {
            json!({ "kind": "cycle", "forward": forward, "back": back })
        }
    }
}

fn limits(limits: &Limits) -> Option<Value> {
    if limits.is_empty() {
        return None;
    }
    let mut map = Map::new();
    for (name, value) in [
        ("warning", limits.warning),
        ("danger", limits.danger),
        ("critical", limits.critical),
    ] {
        if let Some(value) = value {
            map.insert(name.into(), json!(value));
        }
    }
    Some(Value::Object(map))
}

const HEADER: &str = "\
// Generated by `cargo run -p sd-bridge --example gen_catalog`: do not edit.
//
// Derived from the field catalog of the Star Citizen SDK (`fields.toml`, tag sc-5.0.4), under the
// Star Citizen Developer Terms (bridge/vendor/starcitizen-sdk/LICENSE). Display text and units come
// formatted from the bridge; this file gives the web app each field's labels, kind, shape, enum
// states, game action, scale (`multiply`: raw value to the unit shown) and default thresholds.

/** Thresholds in the unit shown: `low` trips at or below, `high` at or above. */
export interface Limits {
  warning?: number
  danger?: number
  critical?: number
}

/** A game action that mirrors the field, if any. */
export type FieldAccess =
  | { kind: 'readOnly' }
  | { kind: 'toggle'; action: string; invert: boolean }
  | { kind: 'cycle'; forward: string; back: string }

export interface FieldDef {
  id: string
  /** Proto path rooted at the stream frame, or the name of a hand-written extractor. */
  path?: string
  extract?: string
  /** Short label, 8 characters at most. */
  label: string
  longLabel: string
  unit?: string
  kind: 'scalar' | 'ratio01' | 'gauge' | 'enum' | 'bool' | 'count'
  shape: 'number' | 'bool' | 'string' | 'enum' | 'gauge' | 'availability'
  states?: readonly { ordinal: number; name: string }[]
  access: FieldAccess
  precision?: number
  multiply?: number
  low?: Limits
  high?: Limits
}

";
