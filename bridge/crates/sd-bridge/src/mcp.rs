//! `sd-bridge mcp`: the relay an AI client starts to configure StarDashboard (ticket 494).
//!
//! A Model Context Protocol server on stdin / stdout (JSON-RPC, one message per line). It knows
//! the tools of `mcp_config` and passes each call to the bridge already running on this PC
//! (`127.0.0.1`, `/api/mcp/call`), with the token it reads itself (sealed for this Windows user).
//! It never starts the bridge, never prints the token, and writes nothing but the protocol on
//! stdout.

use std::io::{BufRead, Read, Write};
use std::net::{Ipv4Addr, SocketAddr, TcpStream};
use std::path::PathBuf;
use std::process::ExitCode;
use std::time::Duration;

use serde_json::{Value, json};

/// The protocol versions this relay speaks, newest first.
const VERSIONS: [&str; 4] = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const TIMEOUT: Duration = Duration::from_secs(10);
/// Largest answer read from the bridge.
const MAX_ANSWER: u64 = 4 * 1024 * 1024;

const NOT_RUNNING: &str = "StarDashboard n'est pas lancé sur ce PC (ou pas sur ce port). Lancez-le, puis réessayez : cet outil ne le démarre jamais lui-même. / StarDashboard is not running on this PC: start it, then try again.";
const NOT_ENABLED: &str = "L'assistant de configuration n'est pas activé : activez-le dans StarDashboard, Réglages, Assistant IA. / The configuration assistant is off: turn it on in StarDashboard's settings.";

/// Where the bridge listens and the token.
pub(crate) struct Target {
    pub(crate) port: u16,
    pub(crate) dir: PathBuf,
}

/// Runs the relay until stdin closes. `args`: `--settings <file>`, `--port <port>`.
pub fn run(args: Vec<String>) -> ExitCode {
    let mut settings = None;
    let mut port = None;
    let mut args = args.into_iter();
    while let Some(arg) = args.next() {
        match arg.as_str() {
            "--settings" => settings = args.next().map(PathBuf::from),
            "--port" => port = args.next().and_then(|p| p.parse().ok()),
            _ => {
                eprintln!("sd-bridge mcp: option inconnue {arg}");
                return ExitCode::FAILURE;
            }
        }
    }
    let file = crate::settings::SettingsFile::new(
        settings.unwrap_or_else(crate::settings::SettingsFile::default_path),
    );
    let target = Target {
        port: port.unwrap_or_else(|| file.load().port.unwrap_or(crate::settings::DEFAULT_PORT)),
        dir: file
            .path()
            .parent()
            .map_or_else(|| ".".into(), std::path::Path::to_path_buf),
    };
    let stdin = std::io::stdin();
    let mut out = std::io::stdout();
    for line in stdin.lock().lines() {
        let Ok(line) = line else { break };
        if line.trim().is_empty() {
            continue;
        }
        if let Some(answer) = answer(&line, &target)
            && writeln!(out, "{answer}")
                .and_then(|()| out.flush())
                .is_err()
        {
            break;
        }
    }
    ExitCode::SUCCESS
}

/// The answer to one message; `None` for a notification.
pub(crate) fn answer(line: &str, target: &Target) -> Option<Value> {
    let Ok(message) = serde_json::from_str::<Value>(line) else {
        return Some(error(&Value::Null, -32700, "parse error"));
    };
    let id = message.get("id").cloned()?;
    let method = message
        .get("method")
        .and_then(Value::as_str)
        .unwrap_or_default();
    let params = message.get("params").cloned().unwrap_or(Value::Null);
    Some(match method {
        "initialize" => {
            let asked = params
                .get("protocolVersion")
                .and_then(Value::as_str)
                .unwrap_or_default();
            let version = VERSIONS
                .iter()
                .find(|v| **v == asked)
                .unwrap_or(&VERSIONS[0]);
            result(
                &id,
                json!({
                    "protocolVersion": version,
                    "capabilities": { "tools": {} },
                    "serverInfo": { "name": "stardashboard-config", "version": env!("CARGO_PKG_VERSION") },
                    "instructions": "Configures the StarDashboard screens and in-game overlay layout. It cannot read any game value nor trigger any game action. Read before you write (get_screen / get_overlay give the revision to pass back). Action buttons you add are flagged to the player and only act when the player clicks them. Start with get_guide: the views and how they switch, when a widget shows (contexts and conditions on the data), grid rules, sizes and examples; list_data and list_actions describe the data and actions.",
                }),
            )
        }
        "ping" => result(&id, json!({})),
        "tools/list" => result(&id, json!({ "tools": crate::mcp_config::tool_list() })),
        "tools/call" => {
            let name = params
                .get("name")
                .and_then(Value::as_str)
                .unwrap_or_default();
            let arguments = params.get("arguments").cloned().unwrap_or(json!({}));
            let (text, is_error) = match call(target, name, &arguments) {
                Ok(value) => (
                    serde_json::to_string_pretty(&value).unwrap_or_default(),
                    false,
                ),
                Err(message) => (message, true),
            };
            result(
                &id,
                json!({ "content": [{ "type": "text", "text": text }], "isError": is_error }),
            )
        }
        _ => error(&id, -32601, "method not found"),
    })
}

fn result(id: &Value, result: Value) -> Value {
    json!({ "jsonrpc": "2.0", "id": id, "result": result })
}

fn error(id: &Value, code: i64, message: &str) -> Value {
    json!({ "jsonrpc": "2.0", "id": id, "error": { "code": code, "message": message } })
}

/// One tool call to the running bridge.
fn call(target: &Target, tool: &str, arguments: &Value) -> Result<Value, String> {
    let token = crate::mcp_config::read_token_text(&target.dir).ok_or(NOT_ENABLED)?;
    let body = json!({ "tool": tool, "arguments": arguments }).to_string();
    let addr = SocketAddr::from((Ipv4Addr::LOCALHOST, target.port));
    let (status, answer) = post(addr, &token, &body).map_err(|_| NOT_RUNNING.to_owned())?;
    let answer: Value = serde_json::from_slice(&answer).unwrap_or(Value::Null);
    if status == 200 {
        return Ok(answer.get("result").cloned().unwrap_or(Value::Null));
    }
    let errors: Vec<String> = answer
        .get("errors")
        .and_then(Value::as_array)
        .map(|list| {
            list.iter()
                .filter_map(Value::as_str)
                .map(str::to_owned)
                .collect()
        })
        .unwrap_or_default();
    Err(match status {
        401 => "jeton refusé : il a été renouvelé ou l'assistant a été réactivé. Redémarrez le client IA. / Token refused: restart the AI client.".to_owned(),
        403 if errors.iter().any(|e| e.contains("désactivé")) => NOT_ENABLED.to_owned(),
        _ if errors.is_empty() => format!("refusé ({status})"),
        _ => errors.join("\n"),
    })
}

/// `POST /api/mcp/call` over HTTP/1.1. The token goes in the header only.
pub(crate) fn post(addr: SocketAddr, token: &str, body: &str) -> std::io::Result<(u16, Vec<u8>)> {
    let mut stream = TcpStream::connect_timeout(&addr, TIMEOUT)?;
    stream.set_read_timeout(Some(TIMEOUT))?;
    stream.set_write_timeout(Some(TIMEOUT))?;
    write!(
        stream,
        "POST /api/mcp/call HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nAuthorization: Bearer {token}\r\nContent-Type: application/json\r\nContent-Length: {length}\r\nConnection: close\r\n\r\n{body}",
        port = addr.port(),
        length = body.len(),
    )?;
    let mut raw = Vec::new();
    stream.take(MAX_ANSWER).read_to_end(&mut raw)?;
    parse_response(&raw).ok_or_else(|| std::io::Error::other("bad answer"))
}

/// The status and body of an HTTP/1.1 answer (plain or chunked).
fn parse_response(raw: &[u8]) -> Option<(u16, Vec<u8>)> {
    let split = raw.windows(4).position(|w| w == b"\r\n\r\n")?;
    let head = std::str::from_utf8(&raw[..split]).ok()?;
    let body = &raw[split + 4..];
    let status = head.split_whitespace().nth(1)?.parse().ok()?;
    let chunked = head.lines().any(|l| {
        l.to_ascii_lowercase().starts_with("transfer-encoding:")
            && l.to_ascii_lowercase().contains("chunked")
    });
    if !chunked {
        return Some((status, body.to_vec()));
    }
    let mut out = Vec::new();
    let mut rest = body;
    loop {
        let end = rest.windows(2).position(|w| w == b"\r\n")?;
        let size = usize::from_str_radix(
            std::str::from_utf8(&rest[..end])
                .ok()?
                .split(';')
                .next()?
                .trim(),
            16,
        )
        .ok()?;
        rest = &rest[end + 2..];
        if size == 0 {
            return Some((status, out));
        }
        out.extend_from_slice(rest.get(..size)?);
        rest = rest.get(size + 2..)?;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn nowhere() -> Target {
        // A port where nothing listens (taken, then freed).
        let port = std::net::TcpListener::bind((Ipv4Addr::LOCALHOST, 0))
            .unwrap()
            .local_addr()
            .unwrap()
            .port();
        Target {
            port,
            dir: tempfile::tempdir().unwrap().keep(),
        }
    }

    #[test]
    fn speaks_the_protocol() {
        let target = nowhere();
        let init = answer(
            r#"{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18"}}"#,
            &target,
        )
        .unwrap();
        assert_eq!(init["result"]["protocolVersion"], "2025-06-18");
        assert!(
            answer(
                r#"{"jsonrpc":"2.0","method":"notifications/initialized"}"#,
                &target
            )
            .is_none()
        );
        let list = answer(r#"{"jsonrpc":"2.0","id":2,"method":"tools/list"}"#, &target).unwrap();
        assert_eq!(list["result"]["tools"].as_array().unwrap().len(), 13);
        let unknown = answer(
            r#"{"jsonrpc":"2.0","id":3,"method":"resources/list"}"#,
            &target,
        )
        .unwrap();
        assert_eq!(unknown["error"]["code"], -32601);
    }

    #[test]
    fn says_so_when_off_or_when_the_bridge_is_not_running() {
        let target = nowhere();
        let call = r#"{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"list_screens","arguments":{}}}"#;
        let off = answer(call, &target).unwrap();
        assert_eq!(off["result"]["isError"], true);
        assert!(
            off["result"]["content"][0]["text"]
                .as_str()
                .unwrap()
                .contains("pas activé")
        );
        // A token, but no bridge: a clear message, and nothing started.
        std::fs::write(
            crate::mcp_config::token_path(&target.dir),
            if cfg!(windows) {
                crate::settings::secret::protect(&"ab".repeat(32)).unwrap()
            } else {
                format!("plain:{}", "ab".repeat(32))
            },
        )
        .unwrap();
        let away = answer(call, &target).unwrap();
        assert!(
            away["result"]["content"][0]["text"]
                .as_str()
                .unwrap()
                .contains("pas lancé")
        );
    }

    #[test]
    fn reads_plain_and_chunked_answers() {
        let plain = b"HTTP/1.1 200 OK\r\ncontent-length: 2\r\n\r\n{}";
        assert_eq!(parse_response(plain).unwrap(), (200, b"{}".to_vec()));
        let chunked = b"HTTP/1.1 409 Conflict\r\nTransfer-Encoding: chunked\r\n\r\n3\r\n{\"a\r\n4\r\n\":1}\r\n0\r\n\r\n";
        assert_eq!(
            parse_response(chunked).unwrap(),
            (409, b"{\"a\":1}".to_vec())
        );
    }
}
