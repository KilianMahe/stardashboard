//! Frame recorder (`--record`): writes the game's frames to a capture file in the SDK's format,
//! which `--replay` and the tests play back. The file stays on this machine; it holds what the
//! game sends (player name, location, contract…), never the passphrase.

use std::fs::File;
use std::io::{BufWriter, Write};
use std::path::Path;

use sc_telemetry_client::stream::FrameReceiver;
use sc_telemetry_mock::capture;
use tracing::{info, warn};

/// Creates (or truncates) the capture file.
pub fn create(path: &Path) -> std::io::Result<BufWriter<File>> {
    File::create(path).map(BufWriter::new)
}

/// Appends each new frame to `out` until the frame channel closes or a write fails. Frames come
/// from the same channel as the dashboard: when frames arrive faster than the recorder writes,
/// it keeps the newest.
pub async fn run(mut out: impl Write + Send, mut frames: FrameReceiver) {
    let mut count: u64 = 0;
    while frames.changed().await.is_ok() {
        let Some(frame) = frames.borrow_and_update().clone() else {
            continue;
        };
        if let Err(error) = capture::write_frame(&mut out, &frame).and_then(|()| out.flush()) {
            warn!(%error, "frame recorder stopped");
            return;
        }
        count += 1;
        if count.is_power_of_two() && count >= 1024 {
            info!(frames = count, "frames recorded");
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use sc_telemetry_mock::sample_frames;
    use tokio::sync::watch;

    #[tokio::test]
    async fn records_frames_in_the_sdk_capture_format() {
        let (tx, rx) = watch::channel(None);
        let path = std::env::temp_dir().join(format!("sd-recorder-{}.capture", std::process::id()));
        let task = tokio::spawn(run(create(&path).unwrap(), rx));
        let frames = sample_frames(3);
        for frame in &frames {
            tx.send_replace(Some(frame.clone()));
            tokio::task::yield_now().await;
            tokio::time::sleep(std::time::Duration::from_millis(5)).await;
        }
        tx.send_replace(None);
        drop(tx);
        task.await.unwrap();
        let read = capture::read_file(&path).unwrap();
        std::fs::remove_file(&path).ok();
        assert_eq!(read, frames);
    }
}
