//! Finds the telemetry passphrase that the game saved in the player profile.
//!
//! The game keeps it in `<channel>\USER\Client\<n>\Profiles\default\attributes.xml`, in the
//! `GameTelemetryPassphrase` attribute, for each channel (`LIVE`, `PTU`, `EPTU`). The file is only
//! read, never written. The passphrase is never logged nor displayed.

use std::fs;
use std::io::{self, BufRead, IsTerminal, Write};
use std::path::{Path, PathBuf};
use std::time::SystemTime;

use quick_xml::events::{BytesStart, Event};
use quick_xml::{Reader, XmlVersion};
use sc_telemetry_client::Passphrase;

/// Default install folder of the game, holding one folder per channel.
pub const DEFAULT_INSTALL_DIR: &str = r"C:\Program Files\Roberts Space Industries\StarCitizen";

/// Channels searched, in this order when two profiles have the same date.
pub const CHANNELS: [&str; 3] = ["LIVE", "PTU", "EPTU"];

/// Environment variable read when no profile holds a passphrase.
pub const PASSPHRASE_ENV: &str = "SD_TELEMETRY_PASSPHRASE";

const PASSPHRASE_ATTRIBUTE: &str = "GameTelemetryPassphrase";

/// Where the passphrase came from.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Origin {
    /// A player profile of this channel.
    Profile { channel: String, file: PathBuf },
    /// The [`PASSPHRASE_ENV`] environment variable.
    Environment,
    /// Typed by the player in the console.
    Console,
    /// Typed by the player in the dashboard; given to the restarted bridge in [`INTERFACE_ENV`].
    Interface,
    /// Typed in the dashboard earlier and kept, encrypted, in the settings.
    Saved,
}

/// A passphrase and where it came from. `Debug` never shows the passphrase.
#[derive(Debug, Clone)]
pub struct Found {
    pub passphrase: Passphrase,
    pub origin: Origin,
}

/// What one profile file says about the passphrase.
#[derive(Debug, PartialEq, Eq)]
pub enum Lookup {
    Found(Passphrase),
    Missing,
    Invalid,
}

/// Why no passphrase was found in the profiles.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Miss {
    /// No channel folder with a profile.
    NoProfile,
    /// Profiles exist, but none holds a passphrase: turn on Game Telemetry in the game options.
    NoPassphrase,
    /// A profile holds a passphrase that is not valid printable ASCII.
    Invalid,
}

impl std::fmt::Display for Miss {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(match self {
            Self::NoProfile => "no Star Citizen player profile found",
            Self::NoPassphrase => {
                "no telemetry passphrase in the player profiles: turn on Game Telemetry in \
                 Options > Comms, FOIP, VR & Head Tracking"
            }
            Self::Invalid => "the passphrase saved in the player profile is not valid",
        })
    }
}

/// Reads the passphrase row of a profile's XML. Malformed XML reads as missing.
#[must_use]
pub fn passphrase_in(xml: &str) -> Lookup {
    let mut reader = Reader::from_str(xml);
    loop {
        match reader.read_event() {
            Ok(Event::Start(tag) | Event::Empty(tag)) if tag.name().as_ref() == "Attr" => {
                if let Some(lookup) = passphrase_row(&tag) {
                    return lookup;
                }
            }
            Ok(Event::Eof) | Err(_) => return Lookup::Missing,
            Ok(_) => {}
        }
    }
}

fn passphrase_row(tag: &BytesStart<'_>) -> Option<Lookup> {
    let name = tag.try_get_attribute("name").ok()??;
    if name.value.as_ref() != PASSPHRASE_ATTRIBUTE {
        return None;
    }
    let Ok(Some(value)) = tag.try_get_attribute("value") else {
        return Some(Lookup::Missing);
    };
    let Ok(value) = value.normalized_value(XmlVersion::Implicit1_0) else {
        return Some(Lookup::Invalid);
    };
    Some(match Passphrase::parse(&value) {
        Ok(Some(passphrase)) => Lookup::Found(passphrase),
        Ok(None) => Lookup::Missing,
        Err(_) => Lookup::Invalid,
    })
}

/// The channel folders of an install folder that exist, in [`CHANNELS`] order.
#[must_use]
pub fn channel_roots(install_dir: &Path) -> Vec<PathBuf> {
    CHANNELS
        .iter()
        .filter_map(|channel| child(install_dir, channel))
        .filter(|root| root.is_dir())
        .collect()
}

/// Every client's default profile file under a channel folder.
#[must_use]
pub fn profile_files(root: &Path) -> Vec<PathBuf> {
    let Some(clients) = child(root, "USER").and_then(|user| child(&user, "Client")) else {
        return Vec::new();
    };
    let Ok(entries) = fs::read_dir(clients) else {
        return Vec::new();
    };
    let mut files: Vec<PathBuf> = entries
        .flatten()
        .filter_map(|client| {
            let profiles = child(&client.path(), "Profiles")?;
            let file = child(&child(&profiles, "default")?, "attributes.xml")?;
            file.is_file().then_some(file)
        })
        .collect();
    files.sort();
    files
}

/// Case-insensitive lookup of a folder entry, as Windows paths are.
fn child(dir: &Path, name: &str) -> Option<PathBuf> {
    fs::read_dir(dir)
        .ok()?
        .flatten()
        .find(|entry| {
            entry
                .file_name()
                .to_string_lossy()
                .eq_ignore_ascii_case(name)
        })
        .map(|entry| entry.path())
}

fn modified(file: &Path) -> Option<SystemTime> {
    fs::metadata(file).and_then(|meta| meta.modified()).ok()
}

/// Searches the profiles of every channel. The most recently modified profile with a valid
/// passphrase wins: it is the one of the channel played last.
pub fn lookup_in(roots: &[PathBuf]) -> Result<Found, Miss> {
    let mut saw_profile = false;
    let mut saw_invalid = false;
    let mut best: Option<(Option<SystemTime>, Found)> = None;
    for root in roots {
        let channel = root
            .file_name()
            .map(|name| name.to_string_lossy().into_owned())
            .unwrap_or_default();
        for file in profile_files(root) {
            let Ok(xml) = fs::read_to_string(&file) else {
                continue;
            };
            saw_profile = true;
            match passphrase_in(&xml) {
                Lookup::Found(passphrase) => {
                    let date = modified(&file);
                    if best.as_ref().is_none_or(|(best_date, _)| date > *best_date) {
                        let origin = Origin::Profile {
                            channel: channel.clone(),
                            file,
                        };
                        best = Some((date, Found { passphrase, origin }));
                    }
                }
                Lookup::Invalid => saw_invalid = true,
                Lookup::Missing => {}
            }
        }
    }
    match (best, saw_profile, saw_invalid) {
        (Some((_, found)), _, _) => Ok(found),
        (None, false, _) => Err(Miss::NoProfile),
        (None, true, true) => Err(Miss::Invalid),
        (None, true, false) => Err(Miss::NoPassphrase),
    }
}

/// Internal: the passphrase typed in the dashboard, given by the bridge to itself when it restarts
/// to use it. Never logged, never on the command line.
pub const INTERFACE_ENV: &str = "STARDASHBOARD_UI_PASSPHRASE";

/// The passphrase typed in the dashboard, after a restart.
#[must_use]
pub fn from_interface() -> Option<Found> {
    let value = std::env::var(INTERFACE_ENV).ok()?;
    let passphrase = Passphrase::parse(&value).ok()??;
    Some(Found {
        passphrase,
        origin: Origin::Interface,
    })
}

/// Reads the passphrase from [`PASSPHRASE_ENV`], if set and valid.
#[must_use]
pub fn from_env() -> Option<Found> {
    let value = std::env::var(PASSPHRASE_ENV).ok()?;
    let passphrase = Passphrase::parse(&value).ok()??;
    Some(Found {
        passphrase,
        origin: Origin::Environment,
    })
}

/// Asks the player to paste the passphrase, when the console is interactive.
pub fn from_console() -> Option<Found> {
    let stdin = io::stdin();
    if !stdin.is_terminal() {
        return None;
    }
    loop {
        print!(
            "Paste the Game Telemetry Passphrase (Options > Comms, FOIP, VR & Head Tracking), \
             or press Enter to skip: "
        );
        io::stdout().flush().ok()?;
        let mut line = String::new();
        stdin.lock().read_line(&mut line).ok()?;
        match Passphrase::parse(&line) {
            Ok(Some(passphrase)) => {
                return Some(Found {
                    passphrase,
                    origin: Origin::Console,
                });
            }
            Ok(None) => return None,
            Err(error) => println!("{error}"),
        }
    }
}

/// Finds the passphrase: player profiles of the install folder, then the environment variable,
/// then the console. Returns why the profiles had none when every source failed.
pub fn find(install_dir: &Path, saved: Option<&str>) -> Result<Found, Miss> {
    // Typed in the dashboard: replaces the profile's (it may be the one the game refused).
    if let Some(found) = from_interface() {
        return Ok(found);
    }
    if let Some(passphrase) = saved.and_then(|text| Passphrase::parse(text).ok().flatten()) {
        return Ok(Found {
            passphrase,
            origin: Origin::Saved,
        });
    }
    let miss = match lookup_in(&channel_roots(install_dir)) {
        Ok(found) => return Ok(found),
        Err(miss) => miss,
    };
    from_env().or_else(from_console).ok_or(miss)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Duration;

    const FAKE: &str = "pilot-vanguard-missile";

    fn parsed(text: &str) -> Passphrase {
        Passphrase::parse(text).expect("valid").expect("not empty")
    }

    fn attributes(rows: &str) -> String {
        format!("<Attributes Version=\"35\">\n {rows}\n</Attributes>\n")
    }

    fn write_profile(install: &Path, channel: &str, client: &str, xml: &str) -> PathBuf {
        let dir = install
            .join(channel)
            .join("USER")
            .join("Client")
            .join(client)
            .join("Profiles")
            .join("default");
        fs::create_dir_all(&dir).expect("temp dir is writable");
        let file = dir.join("attributes.xml");
        fs::write(&file, xml).expect("temp file is writable");
        file
    }

    fn row(value: &str) -> String {
        attributes(&format!(
            "<Attr name=\"Other\" value=\"1\"/><Attr name=\"GameTelemetryPassphrase\" value=\"{value}\"/>"
        ))
    }

    #[test]
    fn reads_the_passphrase_row() {
        let Lookup::Found(passphrase) = passphrase_in(&row(FAKE)) else {
            panic!("the row holds a passphrase");
        };
        assert_eq!(passphrase, parsed(FAKE));
    }

    #[test]
    fn missing_empty_and_invalid_rows() {
        assert_eq!(
            passphrase_in(&attributes("<Attr name=\"Other\" value=\"x\"/>")),
            Lookup::Missing
        );
        assert_eq!(passphrase_in(&row("   ")), Lookup::Missing);
        assert_eq!(passphrase_in(&row("pilot-é")), Lookup::Invalid);
        assert_eq!(
            passphrase_in("<Attributes><Attr name=\"Game"),
            Lookup::Missing
        );
    }

    #[test]
    fn debug_never_shows_the_passphrase() {
        let Lookup::Found(passphrase) = passphrase_in(&row(FAKE)) else {
            panic!("the row holds a passphrase");
        };
        let found = Found {
            passphrase,
            origin: Origin::Environment,
        };
        assert!(!format!("{found:?}").contains(FAKE));
    }

    #[test]
    fn finds_profiles_case_insensitively_in_each_channel() {
        let install = tempfile::tempdir().expect("temp dir");
        write_profile(install.path(), "LIVE", "0", &row(FAKE));
        write_profile(install.path(), "ptu", "0", &row("other"));
        let roots = channel_roots(install.path());
        assert_eq!(roots.len(), 2);
        assert_eq!(profile_files(&roots[0]).len(), 1);
    }

    #[test]
    fn the_newest_profile_wins() {
        let install = tempfile::tempdir().expect("temp dir");
        let live = write_profile(install.path(), "LIVE", "0", &row("live-passphrase"));
        std::thread::sleep(Duration::from_millis(50));
        let ptu = write_profile(install.path(), "PTU", "0", &row("ptu-passphrase"));
        assert!(modified(&ptu) >= modified(&live));

        let found = lookup_in(&channel_roots(install.path())).expect("a passphrase");
        assert_eq!(found.passphrase, parsed("ptu-passphrase"));
        assert!(matches!(found.origin, Origin::Profile { ref channel, .. } if channel == "PTU"));
    }

    #[test]
    fn reports_why_nothing_was_found() {
        let empty = tempfile::tempdir().expect("temp dir");
        assert_eq!(
            lookup_in(&channel_roots(empty.path())).unwrap_err(),
            Miss::NoProfile
        );

        let no_row = tempfile::tempdir().expect("temp dir");
        write_profile(no_row.path(), "LIVE", "0", &attributes(""));
        assert_eq!(
            lookup_in(&channel_roots(no_row.path())).unwrap_err(),
            Miss::NoPassphrase
        );

        let invalid = tempfile::tempdir().expect("temp dir");
        write_profile(invalid.path(), "LIVE", "0", &row("pilot-é"));
        assert_eq!(
            lookup_in(&channel_roots(invalid.path())).unwrap_err(),
            Miss::Invalid
        );
    }
}
