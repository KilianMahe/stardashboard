//! Play time (ticket 483): the time spent in game, per launch of the game and in total.
//!
//! The game gives no play time: the bridge measures it, only while it runs. Only the time in game
//! counts (`GAME_STATE_IN_GAME`, pause menu included), not the main menu nor the loading screens.
//! One launch of the game is one session: a telemetry cut, a 30k, a trip to the menu or a restart
//! of the bridge while the game runs keep the same session.
//!
//! A launch is told from the next one by the game's process id, read from the list of processes
//! (no handle is ever opened on the game's process), and by the frame sequence of the telemetry,
//! which restarts at each launch. Durations come from a monotonic clock, each step capped, so that
//! neither a sleep of the PC nor a change of its clock adds time.
//!
//! Kept in `playtime.json` next to the settings, replaced in one step; a file that cannot be read
//! is set aside (`playtime.unreadable-<time>.json`), never overwritten. In `--demo` and `--replay`
//! nothing is written.

use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::Duration;

use serde::{Deserialize, Serialize};
use tracing::{info, warn};

/// Version of `playtime.json`.
pub const SCHEMA_VERSION: u32 = 1;
/// Longest time one step of the clock adds: a sleep of the PC adds nothing more.
pub const MAX_STEP: Duration = Duration::from_secs(2);
/// How often the file is written while time is counted.
pub const SAVE_EVERY: Duration = Duration::from_secs(30);
/// Sessions kept, the oldest dropped first.
pub const MAX_SESSIONS: usize = 10_000;
/// A gap in the clock longer than this starts a new period in game.
const SPAN_GAP_MS: i64 = 5_000;
/// Hours played before, at most.
pub const MAX_START_HOURS: f64 = 100_000.0;

/// What `playtime.json` holds.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct PlayData {
    pub schema_version: u32,
    /// Time played before StarDashboard, typed by the player, in seconds.
    pub start_seconds: u64,
    /// Time in game measured since the total was last reset, in milliseconds.
    pub measured_ms: u64,
    /// The sessions with time in game, oldest first.
    pub sessions: Vec<Session>,
    /// The launch of the game seen last.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub launch: Option<Launch>,
    /// Time in game found in the game's logs and not measured by the bridge, since the total was
    /// last reset, in milliseconds. Only ever grows, by the synchronisation.
    #[serde(default)]
    pub imported_ms: u64,
    /// The total was reset then: the logs give only what was played after.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub sync_from_ms: Option<i64>,
    /// The game's log files as last read: only new or changed ones are read again.
    #[serde(default)]
    pub log_files: std::collections::BTreeMap<String, crate::gamelogs::FileMark>,
    /// The last synchronisation with the game's logs.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub last_sync: Option<Sync>,
    /// The first dated line of the game's logs read, UTC ms: the history starts there.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub logs_first_ms: Option<i64>,
}

/// A synchronisation with the game's logs.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Sync {
    /// When, UTC ms.
    pub at_ms: i64,
    /// Time added, ms.
    pub added_ms: u64,
    /// Log files found, and those that could not be read.
    pub files: usize,
    pub unreadable: usize,
}

impl Default for PlayData {
    fn default() -> Self {
        Self {
            schema_version: SCHEMA_VERSION,
            start_seconds: 0,
            measured_ms: 0,
            sessions: Vec::new(),
            launch: None,
            imported_ms: 0,
            sync_from_ms: None,
            log_files: std::collections::BTreeMap::new(),
            last_sync: None,
            logs_first_ms: None,
        }
    }
}

/// One launch of the game, with time in game.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Session {
    /// When the time in game started, in UTC milliseconds since the Unix epoch.
    pub start_ms: i64,
    /// Time in game, in milliseconds.
    pub ms: u64,
    /// The shard played last in this session.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub shard: Option<String>,
    /// Found in the game's logs only, not measured by the bridge.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub imported: bool,
    /// The launch's log (its first dated line, UTC ms), once matched with the logs.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub launch_ms: Option<i64>,
    /// Time in game found in the logs and not measured by the bridge, ms (part of `ms`).
    #[serde(default, skip_serializing_if = "is_zero")]
    pub added_ms: u64,
    /// Out of the history the player sees (history cleared); still known, so as not to be counted
    /// again from the logs.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub hidden: bool,
    /// The periods in game, UTC ms: for the statistics by hour.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub spans: Vec<[i64; 2]>,
}

#[allow(clippy::trivially_copy_pass_by_ref)]
fn is_zero(n: &u64) -> bool {
    *n == 0
}

impl Session {
    /// Time in game measured by the bridge, ms.
    #[must_use]
    pub fn measured_ms(&self) -> u64 {
        self.ms.saturating_sub(self.added_ms)
    }

    /// The period this session covers, UTC ms.
    pub fn period(&self) -> (i64, i64) {
        let end = self.spans.last().map_or(
            self.start_ms
                .saturating_add(i64::try_from(self.ms).unwrap_or(0)),
            |span| span[1],
        );
        (self.start_ms, end.max(self.start_ms))
    }
}

/// The launch of the game being followed.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Launch {
    /// The game's process id, when it was found.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub pid: Option<u32>,
    /// The last frame sequence seen: it only grows while the game runs.
    pub sequence: u64,
    /// Time in game of this launch, in milliseconds.
    pub ms: u64,
    /// The last of [`PlayData::sessions`] is this launch's.
    pub in_history: bool,
}

/// What a telemetry frame says, for the play time.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Seen {
    /// The game is in game (`GAME_STATE_IN_GAME`), pause menu included.
    pub in_game: bool,
    /// The frame's sequence number.
    pub sequence: u64,
    /// The game's clock, in UTC milliseconds (0: unknown).
    pub game_time_ms: i64,
    /// The shard, when the game gives it.
    pub shard: Option<String>,
}

/// The play time, step by step.
#[derive(Debug, Default)]
pub struct PlayClock {
    data: PlayData,
    last: Option<Duration>,
    dirty: bool,
}

impl PlayClock {
    #[must_use]
    pub fn new(data: PlayData) -> Self {
        Self {
            data,
            last: None,
            dirty: false,
        }
    }

    #[must_use]
    pub fn data(&self) -> &PlayData {
        &self.data
    }

    /// One step: `now` from a monotonic clock, `wall_ms` the PC's clock (only to date a session
    /// when the game gives no time), `seen` the newest frame (`None`: no session with the game),
    /// `pid` the game's process. Returns `true` when a new launch of the game was seen.
    pub fn tick(
        &mut self,
        now: Duration,
        wall_ms: i64,
        seen: Option<&Seen>,
        pid: Option<u32>,
    ) -> bool {
        let step = self
            .last
            .map_or(Duration::ZERO, |last| now.saturating_sub(last))
            .min(MAX_STEP);
        let Some(seen) = seen else {
            // No session with the game: nothing counted, and the next frame starts again from 0.
            self.last = None;
            return false;
        };
        self.last = Some(now);
        let new_launch = self.data.launch.as_ref().is_none_or(|launch| {
            let other_process = matches!((pid, launch.pid), (Some(a), Some(b)) if a != b);
            other_process || seen.sequence < launch.sequence
        });
        if new_launch {
            info!(pid, "play time: new launch of the game");
            self.data.launch = Some(Launch {
                pid,
                sequence: seen.sequence,
                ms: 0,
                in_history: false,
            });
            self.dirty = true;
        }
        let Some(launch) = self.data.launch.as_mut() else {
            return new_launch;
        };
        launch.sequence = seen.sequence;
        if launch.pid.is_none() && pid.is_some() {
            launch.pid = pid;
            self.dirty = true;
        }
        let ms = u64::try_from(step.as_millis()).unwrap_or(u64::MAX);
        if seen.in_game && ms > 0 {
            if !launch.in_history {
                let at = if seen.game_time_ms > 0 {
                    seen.game_time_ms
                } else {
                    wall_ms
                };
                self.data.sessions.push(Session {
                    start_ms: at.saturating_sub(i64::try_from(ms).unwrap_or(0)),
                    ms: 0,
                    shard: None,
                    imported: false,
                    launch_ms: None,
                    added_ms: 0,
                    hidden: false,
                    spans: Vec::new(),
                });
                launch.in_history = true;
                let extra = self.data.sessions.len().saturating_sub(MAX_SESSIONS);
                self.data.sessions.drain(..extra);
            }
            launch.ms = launch.ms.saturating_add(ms);
            let at = if seen.game_time_ms > 0 {
                seen.game_time_ms
            } else {
                wall_ms
            };
            if let Some(session) = self.data.sessions.last_mut() {
                session.ms = session.ms.saturating_add(ms);
                let step = i64::try_from(ms).unwrap_or(0);
                match session.spans.last_mut() {
                    Some(span) if at >= span[1] && at - span[1] <= step + SPAN_GAP_MS => {
                        span[1] = at
                    }
                    _ => session.spans.push([at.saturating_sub(step), at]),
                }
                if seen.shard.is_some() {
                    session.shard.clone_from(&seen.shard);
                }
            }
            self.data.measured_ms = self.data.measured_ms.saturating_add(ms);
            self.dirty = true;
        }
        new_launch
    }

    /// Time in game of the launch followed, in milliseconds.
    #[must_use]
    pub fn session_ms(&self) -> u64 {
        self.data.launch.as_ref().map_or(0, |launch| launch.ms)
    }

    /// Hours played before, time found in the game's logs and time measured, in milliseconds.
    #[must_use]
    pub fn total_ms(&self) -> u64 {
        self.data
            .start_seconds
            .saturating_mul(1000)
            .saturating_add(self.data.imported_ms)
            .saturating_add(self.data.measured_ms)
    }

    /// Sets the time played before StarDashboard.
    pub fn set_start_seconds(&mut self, seconds: u64) {
        self.data.start_seconds = seconds;
        self.dirty = true;
    }

    /// Adds what the game's logs hold and is not known yet: a launch played without the bridge
    /// becomes a session, a launch the bridge measured only in part is completed. Only adds:
    /// nothing known is ever taken back or shortened. Done again, it adds nothing. Returns the
    /// time added, ms. `running`: the game runs now (its launch is left to the bridge).
    pub fn sync(&mut self, found: &[crate::gamelogs::LogSession], running: bool) -> u64 {
        let current = self
            .data
            .launch
            .as_ref()
            .is_some_and(|launch| running && launch.in_history)
            .then(|| self.data.sessions.len().saturating_sub(1));
        let mut added_total: u64 = 0;
        let mut new = Vec::new();
        for log in found {
            // After a reset of the total, only what was played after it.
            let spans: Vec<[i64; 2]> = match self.data.sync_from_ms {
                Some(from) => log
                    .spans
                    .iter()
                    .filter(|span| span[1] > from)
                    .map(|span| [span[0].max(from), span[1]])
                    .collect(),
                None => log.spans.clone(),
            };
            let ms = crate::gamelogs::spans_ms(&spans);
            if ms == 0 {
                continue;
            }
            let (log_start, log_end) = (log.start_ms, log.end_ms);
            let known = self
                .data
                .sessions
                .iter()
                .position(|session| session.launch_ms == Some(log.first_line_ms))
                .or_else(|| {
                    self.data.sessions.iter().position(|session| {
                        let (start, end) = session.period();
                        !session.imported
                            && session.launch_ms.is_none()
                            && start < log_end
                            && log_start < end
                    })
                });
            match known {
                // The session being played: its own measure goes on.
                Some(i) if Some(i) == current => {}
                Some(i) => {
                    let session = &mut self.data.sessions[i];
                    session.launch_ms = Some(log.first_line_ms);
                    let want = ms.saturating_sub(session.measured_ms());
                    if want > session.added_ms {
                        let more = want - session.added_ms;
                        added_total = added_total.saturating_add(more);
                        session.added_ms = want;
                        session.ms = session.ms.saturating_add(more);
                        if crate::gamelogs::spans_ms(&spans)
                            > crate::gamelogs::spans_ms(&session.spans)
                        {
                            session.spans.clone_from(&spans);
                        }
                    }
                    if session.shard.is_none() {
                        session.shard.clone_from(&log.shard);
                    }
                }
                None => {
                    added_total = added_total.saturating_add(ms);
                    new.push(Session {
                        start_ms: spans.first().map_or(log.start_ms, |span| span[0]),
                        ms,
                        shard: log.shard.clone(),
                        imported: true,
                        launch_ms: Some(log.first_line_ms),
                        added_ms: ms,
                        hidden: false,
                        spans,
                    });
                }
            }
        }
        if !new.is_empty() {
            // The session being played stays last.
            let playing = current.map(|i| self.data.sessions.remove(i));
            self.data.sessions.extend(new);
            self.data.sessions.sort_by_key(|session| session.start_ms);
            self.data.sessions.extend(playing);
            if !running && let Some(launch) = self.data.launch.as_mut() {
                // The game is closed: its launch is over, and may no longer be the last session.
                launch.in_history = false;
            }
            let extra = self.data.sessions.len().saturating_sub(MAX_SESSIONS);
            self.data.sessions.drain(..extra);
        }
        if added_total > 0 {
            self.data.imported_ms = self.data.imported_ms.saturating_add(added_total);
            self.dirty = true;
        }
        added_total
    }

    /// Forgets what came from the logs, to read them all again: the time measured by the bridge,
    /// and the hours typed, stay. Also forgets the date of a reset of the total.
    pub fn forget_logs(&mut self) {
        self.data.sessions.retain(|session| !session.imported);
        for session in &mut self.data.sessions {
            session.ms = session.measured_ms();
            session.added_ms = 0;
            session.launch_ms = None;
        }
        self.data.measured_ms = self.data.sessions.iter().map(|session| session.ms).sum();
        self.data.imported_ms = 0;
        self.data.sync_from_ms = None;
        self.data.log_files.clear();
        self.dirty = true;
    }

    /// Adds the sessions of an imported file: a session already known (same launch, same start, or
    /// periods that overlap) only gets longer, never shorter; a new one is added. Importing the same
    /// file again adds nothing. Into an empty play time, the file is taken as it is (counters and
    /// date of reset too). `start_seconds`: the hours typed to keep. `skip_before_reset`: leaves
    /// out the sessions that ended before the reset of the total.
    pub fn merge(
        &mut self,
        file: &PlayTotals,
        start_seconds: u64,
        skip_before_reset: bool,
    ) -> Merge {
        let mut merge = Merge::default();
        if self.data.start_seconds != start_seconds {
            self.data.start_seconds = start_seconds;
            self.dirty = true;
        }
        let empty = self.data.sessions.is_empty()
            && self.data.measured_ms == 0
            && self.data.imported_ms == 0;
        if empty {
            let mut sessions = file.sessions.clone();
            sessions.sort_by_key(|session| session.start_ms);
            merge.new_sessions = sessions.len();
            merge.added_ms = file.measured_ms.saturating_add(file.imported_ms);
            self.data.sessions = sessions;
            self.data.measured_ms = file.measured_ms;
            self.data.imported_ms = file.imported_ms;
            self.data.sync_from_ms = file.sync_from_ms;
            self.dirty = true;
            return merge;
        }
        let current = self
            .data
            .launch
            .as_ref()
            .is_some_and(|launch| launch.in_history)
            .then(|| self.data.sessions.len().saturating_sub(1));
        let mut new = Vec::new();
        for f in &file.sessions {
            let (f_start, f_end) = f.period();
            if skip_before_reset && self.data.sync_from_ms.is_some_and(|from| f_end <= from) {
                merge.skipped_before_reset += 1;
                continue;
            }
            let known = self.data.sessions.iter().position(|e| {
                let (start, end) = e.period();
                (f.launch_ms.is_some() && e.launch_ms == f.launch_ms)
                    || e.start_ms == f.start_ms
                    || (start < f_end && f_start < end)
            });
            match known {
                Some(i) if Some(i) == current => {}
                Some(i) => {
                    let e = &mut self.data.sessions[i];
                    if f.ms > e.ms {
                        let more = f.ms - e.ms;
                        e.ms = f.ms;
                        e.added_ms = e.added_ms.saturating_add(more);
                        if crate::gamelogs::spans_ms(&f.spans) > crate::gamelogs::spans_ms(&e.spans)
                        {
                            e.spans.clone_from(&f.spans);
                        }
                        self.data.imported_ms = self.data.imported_ms.saturating_add(more);
                        merge.added_ms = merge.added_ms.saturating_add(more);
                        merge.completed += 1;
                        self.dirty = true;
                    }
                    if e.launch_ms.is_none() {
                        e.launch_ms = f.launch_ms;
                    }
                    if e.shard.is_none() {
                        e.shard.clone_from(&f.shard);
                    }
                }
                None => {
                    self.data.measured_ms = self.data.measured_ms.saturating_add(f.measured_ms());
                    self.data.imported_ms = self.data.imported_ms.saturating_add(f.added_ms);
                    merge.added_ms = merge.added_ms.saturating_add(f.ms);
                    merge.new_sessions += 1;
                    new.push(f.clone());
                }
            }
        }
        if !new.is_empty() {
            let playing = current.map(|i| self.data.sessions.remove(i));
            self.data.sessions.extend(new);
            self.data.sessions.sort_by_key(|session| session.start_ms);
            self.data.sessions.extend(playing);
            let extra = self.data.sessions.len().saturating_sub(MAX_SESSIONS);
            self.data.sessions.drain(..extra);
            self.dirty = true;
        }
        merge
    }

    /// Puts back a play time saved before an import: hours, counters, date of reset, sessions.
    /// What the bridge knows of the game's logs and of the launch being followed stays.
    pub fn restore(&mut self, saved: &PlayTotals) {
        self.data.start_seconds = saved.start_seconds;
        self.data.measured_ms = saved.measured_ms;
        self.data.imported_ms = saved.imported_ms;
        self.data.sync_from_ms = saved.sync_from_ms;
        self.data.sessions.clone_from(&saved.sessions);
        if let Some(launch) = self.data.launch.as_mut() {
            launch.in_history = false;
        }
        self.dirty = true;
    }

    /// Resets the total (time measured and time played before) and/or the history. The session
    /// being played stays in the history, from now on.
    pub fn reset(&mut self, total: bool, history: bool) {
        if total {
            self.data.start_seconds = 0;
            self.data.measured_ms = 0;
            self.data.imported_ms = 0;
            self.data.sync_from_ms = Some(now_ms());
        }
        if history {
            let current = self
                .data
                .launch
                .as_ref()
                .is_some_and(|launch| launch.in_history)
                .then(|| self.data.sessions.len().saturating_sub(1));
            // Still known (not counted again from the logs), but out of the history.
            for (i, session) in self.data.sessions.iter_mut().enumerate() {
                session.hidden = Some(i) != current;
            }
        }
        self.dirty = true;
    }
}

/// The play time as exported and imported: hours typed, counters, date of reset, sessions.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PlayTotals {
    #[serde(default)]
    pub start_seconds: u64,
    #[serde(default)]
    pub measured_ms: u64,
    #[serde(default)]
    pub imported_ms: u64,
    #[serde(default)]
    pub sync_from_ms: Option<i64>,
    #[serde(default)]
    pub sessions: Vec<Session>,
}

/// What an import of a play time did.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Merge {
    pub new_sessions: usize,
    pub completed: usize,
    pub added_ms: u64,
    pub skipped_before_reset: usize,
}

/// The play time, kept in a file (or only in memory in `--demo` and `--replay`).
pub struct PlayStore {
    path: Option<PathBuf>,
    /// The LIVE channel folder of the game, where its logs are.
    logs: Option<PathBuf>,
    state: Mutex<StoreState>,
}

struct StoreState {
    clock: PlayClock,
    saved_at: Option<Duration>,
    notice: Option<String>,
}

/// What `/api/playtime` answers.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct View {
    /// Hours played before StarDashboard.
    pub start_hours: f64,
    /// Time in game of the current launch, in seconds.
    pub session_seconds: u64,
    /// Hours played before plus the time measured, in seconds.
    pub total_seconds: u64,
    /// The sessions, newest first.
    pub sessions: Vec<SessionView>,
    /// The data is kept in a file (`false` in demo and replay).
    pub saved: bool,
    /// The file could not be read and was set aside under this name.
    pub set_aside: Option<String>,
    /// The time found in the game's logs (not measured by the bridge), in seconds.
    pub imported_seconds: u64,
    /// The sessions found only in the logs, and the period they cover (UTC ms).
    pub imported_sessions: usize,
    pub imported_first_ms: Option<i64>,
    pub imported_last_ms: Option<i64>,
    /// The total was reset then: only what was played after counts (UTC ms).
    pub sync_from_ms: Option<i64>,
    /// The last synchronisation with the game's logs.
    pub last_sync: Option<Sync>,
    /// The game's logs can be read here.
    pub logs: bool,
    /// The history starts then (first game log read, or first session), UTC ms.
    pub data_from_ms: Option<i64>,
}

/// What reading all the game's logs again would give (`/api/playtime/import`).
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Preview {
    /// The total now, and after, in seconds.
    pub total_seconds: u64,
    pub total_after_seconds: u64,
    /// Launches found in the logs, and the period they cover (UTC ms).
    pub sessions: usize,
    pub first_ms: Option<i64>,
    pub last_ms: Option<i64>,
    pub files: usize,
    pub unreadable: Vec<String>,
    /// The total was reset: the logs from before the reset count again.
    pub undoes_reset: bool,
    /// Done (`true`), or only previewed.
    pub applied: bool,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionView {
    pub start_ms: i64,
    pub seconds: u64,
    pub shard: Option<String>,
    /// The session being played.
    pub current: bool,
    /// Found in the game's logs.
    pub imported: bool,
    /// Part of its time found in the game's logs: an estimate.
    pub estimated: bool,
    /// The periods in game, UTC ms.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub spans: Vec<[i64; 2]>,
}

impl PlayStore {
    /// Default place: next to the settings.
    #[must_use]
    pub fn file_next_to(settings: &Path) -> PathBuf {
        settings
            .parent()
            .map_or_else(|| "playtime.json".into(), |dir| dir.join("playtime.json"))
    }

    /// Kept in memory only (`--demo`, `--replay`).
    #[must_use]
    pub fn in_memory() -> Self {
        Self::with(None, PlayData::default(), None)
    }

    /// In memory, with a made-up history of about fourteen months up to `now_ms` (`--demo`):
    /// evenings, longer weekends, some nights past midnight, the oldest found in "logs".
    #[must_use]
    pub fn demo(now_ms: i64) -> Self {
        Self::with(None, demo_history(now_ms), None)
    }

    /// Reads `path`. A file that cannot be read is set aside, and play time starts again.
    #[must_use]
    pub fn open(path: PathBuf) -> Self {
        let (data, notice) = match std::fs::read(&path) {
            Err(err) if err.kind() == std::io::ErrorKind::NotFound => (PlayData::default(), None),
            Err(err) => {
                warn!(file = %path.display(), "cannot read the play time: {err}");
                (PlayData::default(), set_aside(&path))
            }
            Ok(bytes) => match serde_json::from_slice::<PlayData>(&bytes) {
                Ok(data) if data.schema_version == SCHEMA_VERSION => (data, None),
                Ok(data) => {
                    warn!(
                        version = data.schema_version,
                        "play time file of another version"
                    );
                    (PlayData::default(), set_aside(&path))
                }
                Err(err) => {
                    warn!(file = %path.display(), "unreadable play time file: {err}");
                    (PlayData::default(), set_aside(&path))
                }
            },
        };
        Self::with(Some(path), data, notice)
    }

    fn with(path: Option<PathBuf>, data: PlayData, notice: Option<String>) -> Self {
        Self {
            path,
            logs: None,
            state: Mutex::new(StoreState {
                clock: PlayClock::new(data),
                saved_at: None,
                notice,
            }),
        }
    }

    fn state(&self) -> std::sync::MutexGuard<'_, StoreState> {
        self.state
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner)
    }

    /// One step of the clock, then a write when it is time.
    pub fn tick(&self, now: Duration, wall_ms: i64, seen: Option<&Seen>, pid: Option<u32>) {
        let mut state = self.state();
        let new_launch = state.clock.tick(now, wall_ms, seen, pid);
        let due = state
            .saved_at
            .is_none_or(|at| now.saturating_sub(at) >= SAVE_EVERY);
        if state.clock.dirty && (due || new_launch) {
            state.saved_at = Some(now);
            self.write(&mut state);
        }
    }

    /// Writes now, if something changed.
    pub fn flush(&self) {
        let mut state = self.state();
        if state.clock.dirty {
            self.write(&mut state);
        }
    }

    fn write(&self, state: &mut StoreState) {
        state.clock.dirty = false;
        let Some(path) = &self.path else {
            return;
        };
        if let Err(err) = write_file(path, state.clock.data()) {
            warn!(file = %path.display(), "cannot save the play time: {err}");
            state.clock.dirty = true;
        }
    }

    /// The time in game of the current launch and the total, in seconds: `sd.play_session`,
    /// `sd.play_total`.
    #[must_use]
    pub fn seconds(&self) -> (u64, u64) {
        let state = self.state();
        (
            state.clock.session_ms() / 1000,
            state.clock.total_ms() / 1000,
        )
    }

    /// Sets the hours played before StarDashboard, and writes.
    ///
    /// # Errors
    /// Hours out of range.
    pub fn set_start_hours(&self, hours: f64) -> Result<(), String> {
        if !hours.is_finite() || !(0.0..=MAX_START_HOURS).contains(&hours) {
            return Err(format!("heures entre 0 et {MAX_START_HOURS}"));
        }
        // In range: at most 360 000 000 s, exact in f64.
        #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
        let seconds = (hours * 3600.0).round() as u64;
        let mut state = self.state();
        state.clock.set_start_seconds(seconds);
        self.write(&mut state);
        Ok(())
    }

    /// Where the game's logs are (the LIVE channel folder).
    #[must_use]
    pub fn with_logs(mut self, channel: Option<PathBuf>) -> Self {
        self.logs = channel;
        self
    }

    /// Adds what the game's logs hold and is not known yet (at each start, in the background):
    /// reads only the new or changed files.
    pub fn sync_logs(&self) {
        let Some(channel) = &self.logs else {
            return;
        };
        let known = self.state().clock.data().log_files.clone();
        let running = game_pid().is_some();
        let scan = crate::gamelogs::scan_changed(channel, running, &known);
        let mut state = self.state();
        let added = state.clock.sync(&scan.sessions, running);
        let data = &mut state.clock.data;
        // Files gone stay known: they never take time back.
        data.log_files.extend(scan.marks);
        if let Some(first) = scan.first_ms {
            data.logs_first_ms = Some(data.logs_first_ms.map_or(first, |known| known.min(first)));
        }
        data.last_sync = Some(Sync {
            at_ms: now_ms(),
            added_ms: added,
            files: scan.files,
            unreadable: scan.unreadable.len(),
        });
        state.clock.dirty = true;
        info!(
            added_minutes = added / 60_000,
            read = scan.sessions.len(),
            files = scan.files,
            unreadable = scan.unreadable.len(),
            "play time synchronised with the game's logs"
        );
        self.write(&mut state);
    }

    /// Reads all the game's logs again, forgetting what came from them before: what it would give,
    /// done when `apply`.
    ///
    /// # Errors
    /// No game logs here.
    pub fn rebuild_from_logs(&self, apply: bool) -> Result<Preview, String> {
        let Some(channel) = &self.logs else {
            return Err("journaux du jeu introuvables".to_owned());
        };
        let running = game_pid().is_some();
        let scan = crate::gamelogs::scan(channel, running);
        let mut state = self.state();
        let mut after = PlayClock::new(state.clock.data().clone());
        after.forget_logs();
        after.sync(&scan.sessions, running);
        after.data.log_files = scan.marks.clone();
        after.data.logs_first_ms = scan.first_ms;
        let preview = Preview {
            total_seconds: state.clock.total_ms() / 1000,
            total_after_seconds: after.total_ms() / 1000,
            sessions: scan.sessions.len(),
            first_ms: scan.first_ms,
            last_ms: scan.last_ms,
            files: scan.files,
            unreadable: scan.unreadable.clone(),
            undoes_reset: state.clock.data().sync_from_ms.is_some(),
            applied: apply,
        };
        if apply {
            after.data.last_sync = Some(Sync {
                at_ms: now_ms(),
                added_ms: after.data.imported_ms,
                files: scan.files,
                unreadable: scan.unreadable.len(),
            });
            after.dirty = true;
            after.last = state.clock.last;
            state.clock = after;
            info!(
                hours = state.clock.total_ms() / 3_600_000,
                "play time read again from the game's logs"
            );
            self.write(&mut state);
        }
        Ok(preview)
    }

    /// What an import of `file` would give (nothing written).
    #[must_use]
    pub fn merge_preview(
        &self,
        file: &PlayTotals,
        start_seconds: u64,
        skip_before_reset: bool,
    ) -> (Merge, u64) {
        let state = self.state();
        let mut clock = PlayClock::new(state.clock.data().clone());
        let merge = clock.merge(file, start_seconds, skip_before_reset);
        (merge, clock.total_ms() / 1000)
    }

    /// Imports `file`, and writes.
    pub fn merge(&self, file: &PlayTotals, start_seconds: u64, skip_before_reset: bool) -> Merge {
        let mut state = self.state();
        let merge = state.clock.merge(file, start_seconds, skip_before_reset);
        info!(
            sessions = merge.new_sessions,
            completed = merge.completed,
            "play time imported from a file"
        );
        self.write(&mut state);
        merge
    }

    /// Puts back a play time saved before an import, and writes.
    pub fn restore(&self, saved: &PlayTotals) {
        let mut state = self.state();
        state.clock.restore(saved);
        self.write(&mut state);
    }

    /// The play time as exported.
    #[must_use]
    pub fn totals(&self) -> PlayTotals {
        let data = self.data();
        PlayTotals {
            start_seconds: data.start_seconds,
            measured_ms: data.measured_ms,
            imported_ms: data.imported_ms,
            sync_from_ms: data.sync_from_ms,
            sessions: data.sessions,
        }
    }

    /// Resets the total and/or the history, and writes.
    pub fn reset(&self, total: bool, history: bool) {
        let mut state = self.state();
        state.clock.reset(total, history);
        info!(total, history, "play time reset");
        self.write(&mut state);
    }

    /// A copy of what is kept.
    #[must_use]
    pub fn data(&self) -> PlayData {
        self.state().clock.data().clone()
    }

    #[must_use]
    pub fn view(&self) -> View {
        let state = self.state();
        let data = state.clock.data();
        let open = data.launch.as_ref().is_some_and(|launch| launch.in_history);
        let last = data.sessions.len().saturating_sub(1);
        #[allow(clippy::cast_precision_loss)]
        let start_hours = data.start_seconds as f64 / 3600.0;
        View {
            start_hours,
            session_seconds: state.clock.session_ms() / 1000,
            total_seconds: state.clock.total_ms() / 1000,
            sessions: data
                .sessions
                .iter()
                .enumerate()
                .rev()
                .filter(|(_, session)| !session.hidden)
                .map(|(i, session)| SessionView {
                    start_ms: session.start_ms,
                    seconds: session.ms / 1000,
                    shard: session.shard.clone(),
                    current: open && i == last,
                    imported: session.imported,
                    estimated: session.added_ms > 0,
                    spans: session.spans.clone(),
                })
                .collect(),
            saved: self.path.is_some(),
            set_aside: state.notice.clone(),
            imported_seconds: data.imported_ms / 1000,
            imported_sessions: data.sessions.iter().filter(|s| s.added_ms > 0).count(),
            imported_first_ms: data
                .sessions
                .iter()
                .find(|s| s.added_ms > 0)
                .map(|s| s.start_ms),
            imported_last_ms: data
                .sessions
                .iter()
                .rev()
                .find(|s| s.added_ms > 0)
                .map(|s| s.period().1),
            sync_from_ms: data.sync_from_ms,
            last_sync: data.last_sync.clone(),
            logs: self.logs.is_some(),
            data_from_ms: match (
                data.logs_first_ms,
                data.sessions.iter().map(|s| s.start_ms).min(),
            ) {
                (Some(a), Some(b)) => Some(a.min(b)),
                (a, b) => a.or(b),
            },
        }
    }
}

/// A made-up history, the same for the same `now_ms` day.
fn demo_history(now_ms: i64) -> PlayData {
    const DAY: i64 = 86_400_000;
    const MIN: i64 = 60_000;
    let mut seed: u64 = 0x5EED_2026;
    let mut next = |below: u64| {
        seed = seed
            .wrapping_mul(6_364_136_223_846_793_005)
            .wrapping_add(1_442_695_040_888_963_407);
        (seed >> 33) % below.max(1)
    };
    let today = now_ms.div_euclid(DAY);
    let first = today - 430;
    let mut data = PlayData {
        start_seconds: 120 * 3600,
        logs_first_ms: Some(first * DAY + 7 * 3_600_000),
        ..PlayData::default()
    };
    // Days 1970-01-01 is a Thursday: 0 Monday … 6 Sunday.
    for day in first..today {
        let weekday = (day + 3).rem_euclid(7);
        let weekend = weekday >= 5;
        if next(100) >= if weekend { 75 } else { 45 } {
            continue;
        }
        // Evenings (local about UTC+1): 18 to 22 h, weekends from 14 h.
        let hour = if weekend { 13 + next(8) } else { 17 + next(5) };
        let start = day * DAY
            + i64::try_from(hour).unwrap_or(0) * 3_600_000
            + i64::try_from(next(60)).unwrap_or(0) * MIN;
        let mut length =
            i64::try_from(30 + next(if weekend { 300 } else { 180 })).unwrap_or(60) * MIN;
        let mut spans = Vec::new();
        let mut at = start;
        // One to three periods in game, with loadings or a trip to the menu between.
        let parts = 1 + next(3);
        for part in 0..parts {
            let piece = if part + 1 == parts {
                length
            } else {
                length / 2
            };
            spans.push([at, at + piece]);
            length -= piece;
            at += piece + i64::try_from(2 + next(10)).unwrap_or(5) * MIN;
        }
        let ms = crate::gamelogs::spans_ms(&spans);
        let imported = day < today - 120;
        data.sessions.push(Session {
            start_ms: start,
            ms,
            shard: Some(format!(
                "pub_euw1b_{:08}_{:03}",
                9_800_000 + day.rem_euclid(1000),
                next(200)
            )),
            imported,
            launch_ms: None,
            added_ms: if imported { ms } else { 0 },
            hidden: false,
            spans,
        });
        if imported {
            data.imported_ms += ms;
        } else {
            data.measured_ms += ms;
        }
    }
    data
}

/// The PC's clock, UTC ms.
pub fn now_ms() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |since| i64::try_from(since.as_millis()).unwrap_or(0))
}

/// Moves an unreadable file aside; its new name, or `None` when it could not be moved.
fn set_aside(path: &Path) -> Option<String> {
    let stamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |since| since.as_secs());
    let aside = path.with_file_name(format!("playtime.unreadable-{stamp}.json"));
    match std::fs::rename(path, &aside) {
        Ok(()) => {
            warn!(file = %aside.display(), "play time file set aside");
            aside
                .file_name()
                .map(|name| name.to_string_lossy().into_owned())
        }
        Err(err) => {
            warn!(file = %path.display(), "cannot set the play time file aside: {err}");
            None
        }
    }
}

/// Writes `data` to `path` in one step (a temporary file, then a rename).
fn write_file(path: &Path, data: &PlayData) -> std::io::Result<()> {
    if let Some(dir) = path.parent() {
        std::fs::create_dir_all(dir)?;
    }
    let bytes = serde_json::to_vec_pretty(data).map_err(std::io::Error::other)?;
    let tmp = path.with_extension("json.tmp");
    std::fs::write(&tmp, bytes)?;
    std::fs::rename(&tmp, path)
}

/// The game's process id, from the list of processes: no handle is opened on the game's process.
#[cfg(windows)]
#[allow(unsafe_code)]
#[must_use]
pub fn game_pid() -> Option<u32> {
    use windows_sys::Win32::Foundation::{CloseHandle, INVALID_HANDLE_VALUE};
    use windows_sys::Win32::System::Diagnostics::ToolHelp::{
        CreateToolhelp32Snapshot, PROCESSENTRY32W, Process32FirstW, Process32NextW,
        TH32CS_SNAPPROCESS,
    };
    // SAFETY: a snapshot of the process list, read with an initialised entry and closed after;
    // nothing is opened on, read from nor sent to any process.
    unsafe {
        let snapshot = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
        if snapshot == INVALID_HANDLE_VALUE {
            return None;
        }
        let mut entry: PROCESSENTRY32W = std::mem::zeroed();
        entry.dwSize = u32::try_from(std::mem::size_of::<PROCESSENTRY32W>()).unwrap_or(0);
        let mut found = None;
        let mut more = Process32FirstW(snapshot, &raw mut entry) != 0;
        while more {
            let len = entry
                .szExeFile
                .iter()
                .position(|&c| c == 0)
                .unwrap_or(entry.szExeFile.len());
            if String::from_utf16_lossy(&entry.szExeFile[..len])
                .eq_ignore_ascii_case("StarCitizen.exe")
            {
                found = Some(entry.th32ProcessID);
                break;
            }
            more = Process32NextW(snapshot, &raw mut entry) != 0;
        }
        CloseHandle(snapshot);
        found
    }
}

#[cfg(not(windows))]
#[must_use]
pub fn game_pid() -> Option<u32> {
    None
}

/// Follows the frames while the bridge runs: one step a second, the game's process looked for
/// every 5 s (not in demo nor replay).
pub async fn run(
    store: std::sync::Arc<PlayStore>,
    frames: sc_telemetry_client::stream::FrameReceiver,
    look_for_process: bool,
) {
    let mut tick = tokio::time::interval(Duration::from_secs(1));
    tick.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
    let started = tokio::time::Instant::now();
    let mut pid = None;
    let mut looked: Option<Duration> = None;
    loop {
        tick.tick().await;
        let now = started.elapsed();
        let seen = frames.borrow().as_ref().map(seen_in);
        if look_for_process
            && seen.is_some()
            && looked.is_none_or(|at| now.saturating_sub(at) >= Duration::from_secs(5))
        {
            looked = Some(now);
            pid = tokio::task::spawn_blocking(game_pid).await.ok().flatten();
        }
        let wall_ms = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map_or(0, |since| i64::try_from(since.as_millis()).unwrap_or(0));
        store.tick(now, wall_ms, seen.as_ref(), pid);
        if frames.has_changed().is_err() {
            store.flush();
            return;
        }
    }
}

/// What a frame says for the play time.
#[must_use]
pub fn seen_in(frame: &sc_telemetry_proto::v1::TelemetryStreamResponse) -> Seen {
    use sc_telemetry_proto::v1::GameState;
    let game = frame.game.as_ref();
    let debug = game.and_then(|game| game.debug.as_ref());
    Seen {
        in_game: game.is_some_and(|game| game.state == GameState::InGame as i32),
        sequence: frame.header.as_ref().map_or(0, |header| header.sequence),
        game_time_ms: frame
            .header
            .as_ref()
            .map_or(0, |header| header.game_time_unix_ms),
        shard: debug.and_then(|debug| debug.shard_name.clone().or_else(|| debug.shard_id.clone())),
    }
}

/// A duration as the bridge's text: `2 h 05`.
#[must_use]
pub fn text(seconds: u64) -> String {
    format!("{} h {:02}", seconds / 3600, seconds % 3600 / 60)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn frame(in_game: bool, sequence: u64) -> Seen {
        Seen {
            in_game,
            sequence,
            game_time_ms: 1_766_400_000_000,
            shard: Some("pub_euw1b".to_owned()),
        }
    }

    /// Frames a second from `from` to `from + seconds` (seconds of the monotonic clock).
    fn play(
        clock: &mut PlayClock,
        from: u64,
        seconds: u64,
        in_game: bool,
        seq: &mut u64,
        pid: Option<u32>,
    ) {
        for s in from..=from + seconds {
            *seq += 20;
            clock.tick(Duration::from_secs(s), 0, Some(&frame(in_game, *seq)), pid);
        }
    }

    #[test]
    fn two_launches_in_a_day_are_two_sessions() {
        let mut clock = PlayClock::default();
        let mut seq = 0;
        // 1 h in game, menu and loading not counted.
        play(&mut clock, 0, 120, false, &mut seq, Some(100));
        play(&mut clock, 120, 3600, true, &mut seq, Some(100));
        assert_eq!(clock.session_ms(), 3_600_000);
        // The game closes; three hours later it starts again, as a new process.
        clock.tick(Duration::from_secs(3721), 0, None, None);
        let mut seq = 0;
        play(
            &mut clock,
            3721 + 3 * 3600,
            2 * 3600,
            true,
            &mut seq,
            Some(200),
        );
        let data = clock.data();
        assert_eq!(data.sessions.len(), 2);
        assert_eq!(data.sessions[0].ms, 3_600_000);
        assert_eq!(data.sessions[1].ms, 7_200_000);
        assert_eq!(data.sessions[1].shard.as_deref(), Some("pub_euw1b"));
        assert_eq!(clock.session_ms(), 7_200_000);
        assert_eq!(clock.total_ms(), 10_800_000);
    }

    #[test]
    fn a_cut_a_trip_to_the_menu_or_a_restart_of_the_bridge_keep_the_session() {
        let mut clock = PlayClock::default();
        let mut seq = 0;
        play(&mut clock, 0, 60, true, &mut seq, Some(100));
        // Telemetry cut, then back: same process, the sequence went on.
        clock.tick(Duration::from_secs(61), 0, None, None);
        seq += 2000;
        play(&mut clock, 161, 10, false, &mut seq, Some(100));
        play(&mut clock, 171, 60, true, &mut seq, Some(100));
        assert_eq!(clock.data().sessions.len(), 1);
        // StarDashboard restarts while the game runs: a new clock on the saved data.
        let mut clock = PlayClock::new(clock.data().clone());
        play(&mut clock, 0, 60, true, &mut seq, Some(100));
        assert_eq!(clock.data().sessions.len(), 1);
        assert_eq!(clock.session_ms(), 180_000);
    }

    #[test]
    fn a_sequence_that_restarts_is_a_new_launch_without_process_id() {
        let mut clock = PlayClock::default();
        let mut seq = 50_000;
        play(&mut clock, 0, 10, true, &mut seq, None);
        clock.tick(Duration::from_secs(50), 0, None, None);
        let mut seq = 0;
        play(&mut clock, 100, 10, true, &mut seq, None);
        assert_eq!(clock.data().sessions.len(), 2);
    }

    #[test]
    fn a_launch_without_time_in_game_is_not_kept() {
        let mut clock = PlayClock::default();
        let mut seq = 0;
        play(&mut clock, 0, 300, false, &mut seq, Some(100));
        assert!(clock.data().sessions.is_empty());
        assert_eq!(clock.total_ms(), 0);
    }

    #[test]
    fn a_sleep_or_a_clock_change_adds_no_time() {
        let mut clock = PlayClock::default();
        clock.tick(Duration::from_secs(0), 0, Some(&frame(true, 1)), Some(1));
        // Eight hours asleep between two steps: at most one step of 2 s.
        clock.tick(
            Duration::from_secs(8 * 3600),
            0,
            Some(&frame(true, 2)),
            Some(1),
        );
        assert_eq!(clock.session_ms(), 2000);
        // The PC's clock goes back: the monotonic clock does not, and the wall clock is not used.
        clock.tick(
            Duration::from_secs(8 * 3600 + 1),
            -5_000_000,
            Some(&frame(true, 3)),
            Some(1),
        );
        assert_eq!(clock.session_ms(), 3000);
    }

    #[test]
    fn resets_the_total_and_the_history_apart() {
        let mut clock = PlayClock::default();
        clock.set_start_seconds(3600);
        let mut seq = 0;
        play(&mut clock, 0, 10, true, &mut seq, Some(1));
        clock.tick(Duration::from_secs(50), 0, None, None);
        let mut seq = 0;
        play(&mut clock, 100, 10, true, &mut seq, Some(2));
        assert_eq!(clock.total_ms(), 3_620_000);
        clock.reset(false, true);
        // The session being played stays in the history.
        let shown = |clock: &PlayClock| clock.data().sessions.iter().filter(|s| !s.hidden).count();
        assert_eq!(shown(&clock), 1);
        assert_eq!(clock.total_ms(), 3_620_000);
        clock.reset(true, false);
        assert_eq!(clock.total_ms(), 0);
        assert_eq!(shown(&clock), 1);
        assert_eq!(clock.session_ms(), 10_000);
    }

    #[test]
    fn keeps_the_file_and_sets_an_unreadable_one_aside() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("playtime.json");
        let store = PlayStore::open(path.clone());
        store.set_start_hours(12.5).unwrap();
        assert!(store.set_start_hours(-1.0).is_err());
        let mut seq = 0;
        for s in 0..5 {
            seq += 20;
            store.tick(Duration::from_secs(s), 0, Some(&frame(true, seq)), Some(7));
        }
        store.flush();
        let again = PlayStore::open(path.clone());
        assert_eq!(again.view().total_seconds, 12 * 3600 + 1800 + 4);
        assert_eq!(again.view().sessions.len(), 1);
        assert!(!dir.path().join("playtime.json.tmp").exists());
        // A damaged file: set aside, not lost, and the store starts again.
        std::fs::write(&path, b"{ broken").unwrap();
        let fresh = PlayStore::open(path.clone());
        let aside = fresh.view().set_aside.expect("set aside");
        assert!(dir.path().join(&aside).exists());
        assert_eq!(std::fs::read(dir.path().join(&aside)).unwrap(), b"{ broken");
        assert_eq!(fresh.view().total_seconds, 0);
    }

    #[test]
    fn in_memory_writes_nothing() {
        let store = PlayStore::in_memory();
        store.set_start_hours(1.0).unwrap();
        store.tick(Duration::ZERO, 0, Some(&frame(true, 1)), None);
        store.flush();
        assert!(!store.view().saved);
        assert_eq!(store.view().total_seconds, 3600);
    }

    fn logged(first_line_ms: i64, start_ms: i64, minutes: i64) -> crate::gamelogs::LogSession {
        crate::gamelogs::LogSession {
            first_line_ms,
            start_ms,
            end_ms: start_ms + minutes * 60_000,
            ms: u64::try_from(minutes * 60_000).unwrap(),
            shard: Some("test_shard".to_owned()),
            spans: vec![[start_ms, start_ms + minutes * 60_000]],
        }
    }

    const DAY: i64 = 86_400_000;
    const HOUR: u64 = 3_600_000;

    /// The bridge measures `seconds` of a launch whose game clock starts at `game_ms`.
    fn measure(clock: &mut PlayClock, game_ms: i64, from: u64, seconds: u64, pid: u32) {
        // The frame sequence goes on with the launch.
        let mut seq = from * 20;
        for s in from..=from + seconds {
            seq += 20;
            let seen = Seen {
                game_time_ms: game_ms + i64::try_from((s - from) * 1000).unwrap(),
                ..frame(true, seq)
            };
            clock.tick(Duration::from_secs(s), 0, Some(&seen), Some(pid));
        }
    }

    #[test]
    fn games_played_without_the_bridge_are_added_and_nothing_twice() {
        let mut clock = PlayClock::default();
        clock.set_start_seconds(50 * 3600);
        // The bridge measured a launch of 10 min at day 10.
        measure(&mut clock, 10 * DAY, 0, 600, 9);
        clock.tick(Duration::from_secs(700), 0, None, None);
        assert_eq!(clock.data().sessions[0].start_ms, 10 * DAY);
        let logs = vec![
            logged(DAY - 60_000, DAY, 60),
            logged(2 * DAY - 60_000, 2 * DAY, 120),
            // The launch the bridge measured: its log says 12 min, 2 more than measured.
            logged(10 * DAY - 120_000, 10 * DAY - 60_000, 12),
        ];
        assert_eq!(clock.sync(&logs, false), 3 * HOUR + 2 * 60_000);
        let data = clock.data();
        assert_eq!(data.sessions.len(), 3);
        assert!(data.sessions[0].imported && data.sessions[1].imported);
        assert!(!data.sessions[2].imported);
        assert_eq!(data.sessions[2].ms, 12 * 60_000);
        // The hours typed stay, and add up.
        assert_eq!(clock.total_ms(), 50 * HOUR + 3 * HOUR + 12 * 60_000);
        // Ten times: the same total.
        for _ in 0..10 {
            assert_eq!(clock.sync(&logs, false), 0);
        }
        assert_eq!(clock.total_ms(), 50 * HOUR + 3 * HOUR + 12 * 60_000);
        // A file deleted, another one cut short by a crash: nothing taken back.
        assert_eq!(clock.sync(&[logged(DAY - 60_000, DAY, 20)], false), 0);
        assert_eq!(clock.total_ms(), 50 * HOUR + 3 * HOUR + 12 * 60_000);
        // A file that grew (Game.log read during a game, then complete): only the difference.
        assert_eq!(
            clock.sync(&[logged(DAY - 60_000, DAY, 90)], false),
            30 * 60_000
        );
        assert_eq!(clock.data().sessions[0].ms, 90 * 60_000);
    }

    #[test]
    fn the_launch_being_played_is_left_to_the_bridge() {
        let mut clock = PlayClock::default();
        measure(&mut clock, 5 * DAY, 0, 60, 3);
        // Its log, read while the game runs: not taken.
        assert_eq!(
            clock.sync(&[logged(5 * DAY - 60_000, 5 * DAY - 30_000, 30)], true),
            0
        );
        assert_eq!(clock.session_ms(), 60_000);
        assert_eq!(clock.data().sessions.len(), 1);
        // An older game played without the bridge: added before it, the current one stays last.
        assert_eq!(clock.sync(&[logged(DAY, DAY, 30)], true), 30 * 60_000);
        assert!(clock.data().sessions[0].imported);
        measure(&mut clock, 5 * DAY + 61_000, 61, 10, 3);
        assert_eq!(clock.session_ms(), 71_000);
        assert_eq!(clock.data().sessions.last().unwrap().ms, 71_000);
    }

    #[test]
    fn after_a_reset_only_what_was_played_after_comes_back() {
        let mut clock = PlayClock::default();
        let logs = vec![logged(DAY, DAY, 60)];
        clock.sync(&logs, false);
        assert_eq!(clock.total_ms(), HOUR);
        clock.reset(true, false);
        assert_eq!(clock.total_ms(), 0);
        assert_eq!(clock.sync(&logs, false), 0);
        assert_eq!(clock.total_ms(), 0);
        let from = clock.data().sync_from_ms.unwrap();
        // A game after the reset counts; one across the reset, only its part after.
        assert_eq!(
            clock.sync(&[logged(from + 1000, from + 2000, 30)], false),
            30 * 60_000
        );
        let across = crate::gamelogs::LogSession {
            spans: vec![[from - 600_000, from + 600_000]],
            ..logged(from - 700_000, from - 600_000, 20)
        };
        assert_eq!(clock.sync(&[across], false), 600_000);
        // Read all again on purpose: the reset is forgotten.
        clock.forget_logs();
        clock.sync(&logs, false);
        assert_eq!(clock.total_ms(), HOUR);
    }

    #[test]
    fn a_cleared_history_still_knows_its_sessions() {
        let mut clock = PlayClock::default();
        let logs = vec![logged(DAY, DAY, 60), logged(2 * DAY, 2 * DAY, 60)];
        clock.sync(&logs, false);
        clock.reset(false, true);
        assert!(clock.data().sessions.iter().all(|s| s.hidden));
        assert_eq!(clock.sync(&logs, false), 0);
        assert_eq!(clock.total_ms(), 2 * HOUR);
    }

    #[test]
    fn keeps_the_periods_in_game_of_a_measured_session() {
        let mut clock = PlayClock::default();
        measure(&mut clock, DAY, 0, 60, 1);
        // Ten minutes in the menu (not in game), then again in game.
        let mut seq = 10_000;
        for s in 61..661 {
            seq += 20;
            clock.tick(
                Duration::from_secs(s),
                0,
                Some(&Seen {
                    game_time_ms: DAY + i64::try_from(s).unwrap() * 1000,
                    ..frame(false, seq)
                }),
                Some(1),
            );
        }
        for s in 661..=721 {
            seq += 20;
            clock.tick(
                Duration::from_secs(s),
                0,
                Some(&Seen {
                    game_time_ms: DAY + i64::try_from(s).unwrap() * 1000,
                    ..frame(true, seq)
                }),
                Some(1),
            );
        }
        let spans = &clock.data().sessions[0].spans;
        assert_eq!(spans.len(), 2);
        assert_eq!(spans[0], [DAY, DAY + 60_000]);
        assert_eq!(spans[1][1], DAY + 721_000);
        assert_eq!(crate::gamelogs::spans_ms(spans), clock.session_ms());
    }

    #[test]
    fn synchronises_with_the_files_and_reads_only_what_changed() {
        let dir = tempfile::tempdir().unwrap();
        let live = dir.path().join("LIVE");
        std::fs::create_dir_all(live.join("logbackups")).unwrap();
        let game = |day: u32, hours: u32| {
            format!(
                "<2026-01-{day:02}T10:00:00.000Z> Log started\n<2026-01-{day:02}T10:01:00.000Z> [Notice] <Context Establisher Done> gamerules=\"SC_Default\"\n<2026-01-{day:02}T{:02}:01:00.000Z> [Notice] <SystemQuit> q\n",
                10 + hours
            )
        };
        std::fs::write(live.join("logbackups").join("a.log"), game(11, 2)).unwrap();
        let path = dir.path().join("playtime.json");
        let store = PlayStore::open(path.clone()).with_logs(Some(live.clone()));
        store.sync_logs();
        assert_eq!(store.view().total_seconds, 2 * 3600);
        assert!(store.view().sessions[0].imported);
        // A game played without StarDashboard: added at the next start.
        std::fs::write(live.join("logbackups").join("b.log"), game(12, 1)).unwrap();
        let again = PlayStore::open(path.clone()).with_logs(Some(live.clone()));
        again.sync_logs();
        assert_eq!(again.view().total_seconds, 3 * 3600);
        // Files deleted: nothing taken back.
        std::fs::remove_file(live.join("logbackups").join("a.log")).unwrap();
        again.sync_logs();
        assert_eq!(again.view().total_seconds, 3 * 3600);
        // Read all again on purpose: a preview first, what is gone is gone.
        let preview = again.rebuild_from_logs(false).unwrap();
        assert_eq!(
            (
                preview.total_seconds,
                preview.total_after_seconds,
                preview.applied
            ),
            (3 * 3600, 3600, false)
        );
        assert_eq!(again.view().total_seconds, 3 * 3600);
        assert_eq!(
            again.rebuild_from_logs(true).unwrap().total_after_seconds,
            3600
        );
        assert_eq!(again.view().total_seconds, 3600);
        // No logs here: said so.
        assert!(PlayStore::in_memory().rebuild_from_logs(false).is_err());
    }

    #[test]
    fn the_demo_has_a_history_for_the_statistics() {
        let now = 20_000 * DAY + 12 * 3_600_000;
        let store = PlayStore::demo(now);
        let view = store.view();
        assert!(view.sessions.len() > 150, "{}", view.sessions.len());
        assert!(
            view.sessions.iter().any(|s| s.estimated) && view.sessions.iter().any(|s| !s.estimated)
        );
        assert!(
            view.sessions
                .iter()
                .all(|s| !s.spans.is_empty() && s.start_ms < now)
        );
        let sum: u64 = view.sessions.iter().map(|s| s.seconds).sum();
        assert!(view.total_seconds.abs_diff(120 * 3600 + sum) < view.sessions.len() as u64);
        assert!(
            view.data_from_ms
                .is_some_and(|from| from < view.sessions.last().unwrap().start_ms)
        );
        // The same every time.
        assert_eq!(
            PlayStore::demo(now).view().total_seconds,
            view.total_seconds
        );
    }

    #[test]
    fn the_text_of_a_duration() {
        assert_eq!(text(0), "0 h 00");
        assert_eq!(text(7500), "2 h 05");
        assert_eq!(text(1_000 * 3600 + 59), "1000 h 00");
    }
}
