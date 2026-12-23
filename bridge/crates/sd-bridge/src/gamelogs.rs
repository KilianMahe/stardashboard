//! Play time found in the game's own logs (ticket 487): `Game.log` and `logbackups\*.log` of the
//! LIVE channel, one file per launch of the game.
//!
//! Read only, line by line; only the times, and the shard, are kept. In game: from the end of a
//! loading into the universe (`<Context Establisher Done>` with game rules other than
//! `SC_Frontend`) to the next loading screen, the return to the main menu, the end of the game
//! (`<SystemQuit>`) or, after a crash, the file's last dated line. The pause menu is not in the
//! logs: it counts, as in the bridge's own measure. An estimate, to a few minutes a session.

use std::collections::BTreeMap;
use std::io::BufRead;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

/// What one log file says: one launch of the game.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LogSession {
    /// The first dated line of the file, UTC ms: tells a file from a copy of it.
    pub first_line_ms: i64,
    /// When the time in game started, UTC ms.
    pub start_ms: i64,
    /// The last moment in game, UTC ms.
    pub end_ms: i64,
    /// Time in game, ms.
    pub ms: u64,
    /// The last shard joined.
    pub shard: Option<String>,
    /// The periods in game, UTC ms.
    pub spans: Vec<[i64; 2]>,
}

/// A date at the start of a line, `<2026-12-23T08:50:05.727Z>`, as UTC ms.
fn line_time(line: &str) -> Option<i64> {
    let rest = line.strip_prefix('<')?;
    let end = rest.find('>')?;
    parse_utc(&rest[..end])
}

/// `YYYY-MM-DDTHH:MM:SS[.fff]Z` as UTC ms since the Unix epoch.
fn parse_utc(text: &str) -> Option<i64> {
    let text = text.strip_suffix('Z')?;
    let (date, time) = text.split_once('T')?;
    let mut d = date.split('-').map(str::parse::<i64>);
    let (y, mo, da) = (d.next()?.ok()?, d.next()?.ok()?, d.next()?.ok()?);
    let (hms, frac) = time.split_once('.').unwrap_or((time, ""));
    let mut t = hms.split(':').map(str::parse::<i64>);
    let (h, mi, s) = (t.next()?.ok()?, t.next()?.ok()?, t.next()?.ok()?);
    if !(1..=12).contains(&mo) || !(1..=31).contains(&da) || h > 23 || mi > 59 || s > 60 {
        return None;
    }
    let ms = frac
        .get(..frac.len().min(3))
        .filter(|f| !f.is_empty())
        .and_then(|f| f.parse::<i64>().ok())
        .map_or(0, |f| {
            f * 10_i64.pow(3 - u32::try_from(frac.len().min(3)).unwrap_or(3))
        });
    Some(((days_from_civil(y, mo, da) * 24 + h) * 60 + mi) * 60_000 + s * 1000 + ms)
}

/// Days since 1970-01-01 (Howard Hinnant's algorithm).
fn days_from_civil(y: i64, m: i64, d: i64) -> i64 {
    let y = if m <= 2 { y - 1 } else { y };
    let era = y.div_euclid(400);
    let yoe = y - era * 400;
    let doy = (153 * (if m > 2 { m - 3 } else { m + 9 }) + 2) / 5 + d - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146_097 + doe - 719_468
}

fn quoted<'a>(line: &'a str, key: &str) -> Option<&'a str> {
    let start = line.find(key)? + key.len();
    let rest = &line[start..];
    Some(&rest[..rest.find(['"', ']'])?])
}

/// Reads one log, line by line. `None` when it has no time in game.
///
/// # Errors
/// A read error.
pub fn read_log(reader: impl BufRead) -> std::io::Result<Option<LogSession>> {
    let mut first_line = None;
    let mut last_line = 0;
    let mut since: Option<i64> = None;
    let mut start = None;
    let mut end = 0;
    let mut spans: Vec<[i64; 2]> = Vec::new();
    let mut shard = None;
    let mut stop = |at: i64, since: &mut Option<i64>, end: &mut i64| {
        if let Some(from) = since.take()
            && at > from
        {
            spans.push([from, at]);
            *end = at;
        }
    };
    for line in reader.split(b'\n') {
        let line = line?;
        // Lines are mostly ASCII; a broken byte only spoils its own line.
        let line = String::from_utf8_lossy(&line);
        let Some(at) = line_time(&line) else {
            continue;
        };
        first_line.get_or_insert(at);
        last_line = at;
        if line.contains("<Context Establisher Done>") {
            if since.is_none()
                && quoted(&line, "gamerules=\"").is_some_and(|rules| rules != "SC_Frontend")
            {
                since = Some(at);
                start.get_or_insert(at);
            }
        } else if line.contains("<Join PU>") {
            stop(at, &mut since, &mut end);
            if let Some(name) = quoted(&line, "shard[") {
                shard = Some(name.to_owned());
            }
        } else if line.contains("[CGlobalGameUI::OpenLoadingScreen] Started")
            || line.contains("Requesting game mode Frontend")
            || line.contains("<SystemQuit>")
        {
            stop(at, &mut since, &mut end);
        }
    }
    // Ended by a crash: in game until the last dated line.
    stop(last_line, &mut since, &mut end);
    let ms = spans_ms(&spans);
    Ok(match (first_line, start) {
        (Some(first_line_ms), Some(start_ms)) if ms > 0 => Some(LogSession {
            first_line_ms,
            start_ms,
            end_ms: end,
            ms,
            shard,
            spans,
        }),
        _ => None,
    })
}

/// The time in a list of periods, ms.
#[must_use]
pub fn spans_ms(spans: &[[i64; 2]]) -> u64 {
    spans
        .iter()
        .map(|[from, to]| u64::try_from(to.saturating_sub(*from)).unwrap_or(0))
        .sum()
}

/// A log file as last read: read again only when it changed.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct FileMark {
    pub size: u64,
    pub modified_ms: i64,
}

/// What the logs of a channel hold.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Scan {
    /// One per launch with time in game, oldest first, copies left out.
    #[serde(skip)]
    pub sessions: Vec<LogSession>,
    /// Log files read.
    pub files: usize,
    /// Files that could not be read (names only).
    pub unreadable: Vec<String>,
    /// The first and last dated lines of all the files, UTC ms.
    pub first_ms: Option<i64>,
    pub last_ms: Option<i64>,
    /// Each file read, as it was: to read only new or changed files next time.
    #[serde(skip)]
    pub marks: BTreeMap<String, FileMark>,
}

/// The LIVE channel folder of the install folder, when there is one.
#[must_use]
pub fn live_dir(install_dir: &Path) -> Option<PathBuf> {
    crate::passphrase::channel_roots(install_dir)
        .into_iter()
        .find(|root| {
            root.file_name()
                .is_some_and(|name| name.eq_ignore_ascii_case("LIVE"))
        })
}

/// Reads `Game.log` and `logbackups\*.log` of a channel folder. `skip_current`: leaves out
/// `Game.log`, the log of a game running now (its time is measured by the bridge).
#[must_use]
pub fn scan(channel: &Path, skip_current: bool) -> Scan {
    scan_changed(channel, skip_current, &BTreeMap::new())
}

fn mark_of(meta: &std::fs::Metadata) -> FileMark {
    FileMark {
        size: meta.len(),
        modified_ms: meta
            .modified()
            .ok()
            .and_then(|at| at.duration_since(std::time::UNIX_EPOCH).ok())
            .map_or(0, |since| i64::try_from(since.as_millis()).unwrap_or(0)),
    }
}

/// [`scan`], reading only the files that are new or changed since `known` (by name, size and
/// date). `Scan::marks` holds every file read without error, to keep for next time.
#[must_use]
pub fn scan_changed(
    channel: &Path,
    skip_current: bool,
    known: &BTreeMap<String, FileMark>,
) -> Scan {
    let mut files: Vec<(String, PathBuf)> = std::fs::read_dir(channel.join("logbackups"))
        .map(|dir| {
            dir.filter_map(Result::ok)
                .map(|entry| entry.path())
                .filter(|path| {
                    path.is_file()
                        && path
                            .extension()
                            .is_some_and(|ext| ext.eq_ignore_ascii_case("log"))
                })
                .filter_map(|path| {
                    let name = path.file_name()?.to_string_lossy().into_owned();
                    Some((format!("logbackups/{name}"), path))
                })
                .collect()
        })
        .unwrap_or_default();
    files.sort();
    let current = channel.join("Game.log");
    if !skip_current && current.is_file() {
        files.push(("Game.log".to_owned(), current));
    }
    let mut out = Scan {
        files: files.len(),
        ..Scan::default()
    };
    for (name, file) in &files {
        let Ok(meta) = std::fs::metadata(file) else {
            out.unreadable.push(name.clone());
            continue;
        };
        let mark = mark_of(&meta);
        if known.get(name) == Some(&mark) {
            out.marks.insert(name.clone(), mark);
            continue;
        }
        let read = std::fs::File::open(file)
            .map(std::io::BufReader::new)
            .and_then(|reader| read_log_bounds(reader, &mut out.first_ms, &mut out.last_ms));
        match read {
            Ok(session) => {
                out.marks.insert(name.clone(), mark);
                if let Some(session) = session
                    && !out
                        .sessions
                        .iter()
                        .any(|known| known.first_line_ms == session.first_line_ms)
                {
                    out.sessions.push(session);
                }
            }
            Err(err) => {
                tracing::warn!(file = %name, "game log not readable: {err}");
                out.unreadable.push(name.clone());
            }
        }
    }
    out.sessions.sort_by_key(|session| session.start_ms);
    out
}

/// [`read_log`], also widening the period covered by the files.
fn read_log_bounds(
    reader: impl BufRead,
    first: &mut Option<i64>,
    last: &mut Option<i64>,
) -> std::io::Result<Option<LogSession>> {
    let session = read_log(reader)?;
    if let Some(session) = &session {
        *first = Some(first.map_or(session.first_line_ms, |f| f.min(session.first_line_ms)));
        *last = Some(last.map_or(session.end_ms, |l| l.max(session.end_ms)));
    }
    Ok(session)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A made-up log, as the game writes them (no real data).
    fn log(lines: &[&str]) -> Vec<u8> {
        lines.join("\r\n").into_bytes()
    }

    const BOOT: &str = "<2026-01-10T18:00:00.000Z> Log started on Sat Jan 10 18:00:00 2026";
    const MENU: &str = "<2026-01-10T18:00:30.000Z> Requesting game mode Frontend_Main/SC_Frontend";
    const MENU_DONE: &str = "<2026-01-10T18:00:31.000Z> [Notice] <Context Establisher Done> establisher=\"Network\" runningTime=1.0 map=\"megamap\" gamerules=\"SC_Frontend\"  [Team_Network]";
    const JOIN: &str = "<2026-01-10T18:01:00.000Z> [Notice] <Join PU> address[192.0.2.1] port[1] shard[test_shard_1] locationId[1] [Team_GameServices]";
    const LOADING: &str = "<2026-01-10T18:01:00.100Z> [CGlobalGameUI::OpenLoadingScreen] Started";
    const IN_GAME: &str = "<2026-01-10T18:02:00.000Z> [Notice] <Context Establisher Done> establisher=\"CReplicationModel\" runningTime=60.0 map=\"megamap\" gamerules=\"SC_Default\"  [Team_Network]";
    const IN_GAME_2: &str = "<2026-01-10T18:02:00.001Z> [Notice] <Context Establisher Done> establisher=\"Network\" runningTime=60.0 map=\"megamap\" gamerules=\"SC_Default\"  [Team_Network]";

    #[test]
    fn counts_from_the_end_of_loading_to_the_quit() {
        let bytes = log(&[
            BOOT,
            MENU,
            MENU_DONE,
            JOIN,
            LOADING,
            IN_GAME,
            IN_GAME_2,
            "<2026-01-10T19:02:00.000Z> [Notice] <SystemQuit> CSystem::Quit invoked",
            "<2026-01-10T19:02:00.001Z> System Fast Shutdown",
        ]);
        let session = read_log(&bytes[..]).unwrap().unwrap();
        assert_eq!(session.ms, 3_600_000);
        assert_eq!(
            session.start_ms,
            parse_utc("2026-01-10T18:02:00.000Z").unwrap()
        );
        assert_eq!(session.shard.as_deref(), Some("test_shard_1"));
    }

    #[test]
    fn leaves_out_the_menu_and_the_loading_screens_of_a_30k() {
        let bytes = log(&[
            BOOT,
            JOIN,
            LOADING,
            IN_GAME,
            // 30 minutes in game, then a 30k: a new shard, two minutes of loading.
            "<2026-01-10T18:32:00.000Z> [Notice] <Join PU> address[192.0.2.2] port[1] shard[test_shard_2] locationId[1]",
            "<2026-01-10T18:32:00.100Z> [CGlobalGameUI::OpenLoadingScreen] Started",
            "<2026-01-10T18:34:00.000Z> [Notice] <Context Establisher Done> establisher=\"Network\" gamerules=\"SC_Default\"",
            // Ten minutes, then back to the main menu for five minutes, then in game again.
            "<2026-01-10T18:44:00.000Z> Requesting game mode Frontend_Main/SC_Frontend",
            "<2026-01-10T18:45:00.000Z> [Notice] <Context Establisher Done> establisher=\"Network\" gamerules=\"SC_Frontend\"",
            "<2026-01-10T18:49:00.000Z> [CGlobalGameUI::OpenLoadingScreen] Started",
            "<2026-01-10T18:50:00.000Z> [Notice] <Context Establisher Done> establisher=\"Network\" gamerules=\"SC_Default\"",
            "<2026-01-10T19:00:00.000Z> [Notice] <SystemQuit> CSystem::Quit invoked",
        ]);
        let session = read_log(&bytes[..]).unwrap().unwrap();
        assert_eq!(session.ms, (30 + 10 + 10) * 60_000);
        assert_eq!(session.shard.as_deref(), Some("test_shard_2"));
    }

    #[test]
    fn a_crash_counts_until_the_last_dated_line() {
        let bytes = log(&[
            BOOT,
            JOIN,
            LOADING,
            IN_GAME,
            "<2026-01-10T18:12:00.000Z> [Notice] <Something> happened",
            "a line with no date",
            "<2026-01-10T18:2",
        ]);
        assert_eq!(read_log(&bytes[..]).unwrap().unwrap().ms, 10 * 60_000);
    }

    #[test]
    fn a_launch_that_never_reaches_the_universe_is_not_a_session() {
        let bytes = log(&[
            BOOT,
            MENU,
            MENU_DONE,
            "<2026-01-10T18:30:00.000Z> [Notice] <SystemQuit> quit",
        ]);
        assert_eq!(read_log(&bytes[..]).unwrap(), None);
        assert_eq!(read_log(&b""[..]).unwrap(), None);
    }

    #[test]
    fn reads_the_dates() {
        assert_eq!(parse_utc("1970-01-01T00:00:00Z"), Some(0));
        assert_eq!(parse_utc("1970-01-02T00:00:01.5Z"), Some(86_401_500));
        assert_eq!(
            parse_utc("2026-12-23T08:50:05.727Z"),
            Some(1_798_015_805_727)
        );
        assert_eq!(parse_utc("2026-13-23T08:50:05Z"), None);
        assert_eq!(parse_utc("nope"), None);
    }

    #[test]
    fn scans_a_channel_without_counting_a_copy_twice() {
        let dir = tempfile::tempdir().unwrap();
        let backups = dir.path().join("logbackups");
        std::fs::create_dir(&backups).unwrap();
        let one = log(&[
            BOOT,
            JOIN,
            LOADING,
            IN_GAME,
            "<2026-01-10T18:12:00.000Z> [Notice] <SystemQuit> q",
        ]);
        std::fs::write(backups.join("Game Build(1) 10 Jan 26 (18 12 00).log"), &one).unwrap();
        // The same launch, still as Game.log.
        std::fs::write(dir.path().join("Game.log"), &one).unwrap();
        let two = log(&[
            "<2026-01-11T10:00:00.000Z> Log started",
            "<2026-01-11T10:01:00.000Z> [Notice] <Context Establisher Done> gamerules=\"SC_Default\"",
            "<2026-01-11T10:31:00.000Z> [Notice] <SystemQuit> q",
        ]);
        std::fs::write(backups.join("Game Build(2) 11 Jan 26 (10 31 00).log"), &two).unwrap();
        std::fs::write(backups.join("notes.txt"), "not a log").unwrap();
        let scan = scan(dir.path(), false);
        assert_eq!(scan.files, 3);
        assert_eq!(scan.sessions.len(), 2);
        assert_eq!(scan.sessions.iter().map(|s| s.ms).sum::<u64>(), 40 * 60_000);
        assert!(scan.unreadable.is_empty());
        assert_eq!(scan.first_ms, parse_utc("2026-01-10T18:00:00Z"));
        // The game running now: its Game.log is left to the bridge's own measure.
        assert_eq!(super::scan(dir.path(), true).files, 2);
        // Read again with the marks: nothing changed, nothing read.
        let again = scan_changed(dir.path(), false, &scan.marks);
        assert!(again.sessions.is_empty());
        assert_eq!(again.marks, scan.marks);
        // A file that grew is read again.
        std::fs::write(
            backups.join("Game Build(2) 11 Jan 26 (10 31 00).log"),
            [two.as_slice(), b"\n<2026-01-11T10:32:00.000Z> x"].concat(),
        )
        .unwrap();
        assert_eq!(
            scan_changed(dir.path(), false, &scan.marks).sessions.len(),
            1
        );
    }

    #[test]
    fn finds_the_live_channel() {
        let dir = tempfile::tempdir().unwrap();
        std::fs::create_dir(dir.path().join("PTU")).unwrap();
        assert_eq!(live_dir(dir.path()), None);
        std::fs::create_dir(dir.path().join("LIVE")).unwrap();
        assert_eq!(live_dir(dir.path()), Some(dir.path().join("LIVE")));
    }
}
