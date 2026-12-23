# Privacy

**English** · [Français](confidentialite.md)

**StarDashboard does not collect, send or store any data outside your PC.** There is no account, no
usage statistics, no automatic error report, no advertising and no online service of the author.
The one exception is your own choice: if you turn on the configuration assistant (MCP, off by
default), the AI client you installed sends what it reads (your screens, the overlay, the names of
the data and actions; never a game value) to the provider of its AI model.

## What the application reads

- The telemetry Star Citizen publishes on your PC (`127.0.0.1:2942`), when you enable it in the
  game options: state of the character and the ship, location, tracked contract, balance, shard…
- Your game profile (`attributes.xml`), read only, to find the telemetry passphrase in it.
- The game's logs of the LIVE channel (`Game.log` and `logbackups`), read only, for the play time
  (see below).

It reads neither the game's memory, nor its other files, nor anything else on your PC.

## Where this data goes

Only to your browser, through the local bridge, which only listens on `127.0.0.1`. If you turn on
**Local network**, the devices of your network can open the dashboard too; nothing goes out to the
Internet even then.

The application connects to no server on the Internet: not even to look for an update.

## What is stored on your PC

| What | Where | Contents |
| --- | --- | --- |
| Your screens | `%APPDATA%\StarDashboard\screens` | The layout of your screens (JSON), no game data. |
| Your overlay | `%APPDATA%\StarDashboard\overlay.json` | The layout of the in-game overlay (JSON), no game data. |
| Overlay window | `%LOCALAPPDATA%\StarDashboard\WebView2` | The data of the overlay's window (Microsoft WebView2), which only shows the local page `127.0.0.1`. |
| Your play time | `%APPDATA%\StarDashboard\playtime.json` | Hours already played that you typed, time measured, time found in the game's logs, and for each session: date, time in game, periods in game (for the statistics), shard, origin (measured or logs). The statistics are computed in the browser, from this file. No other game data. A file that cannot be read is set aside (`playtime.unreadable-….json`), never erased. |
| Your settings | `%APPDATA%\StarDashboard\settings.json` | Port, local network, screen of each view, language, links, overlay shown and its shortcuts; the passphrase, if you asked to keep it, **encrypted** with Windows data protection (DPAPI) for your account only. |
| Backups | `%APPDATA%\StarDashboard\backups` | The state before an import (the last 10) and before each change of the assistant (the last 20), without the passphrase. |
| Assistant (MCP) | `%APPDATA%\StarDashboard\mcp.json`, `mcp-token` | Whether it is on, the journal of its changes, and its token encrypted for your Windows account (DPAPI). Only if you turn it on. |
| The logs | `%LOCALAPPDATA%\StarDashboard\logs` | What the bridge does (connection, errors). Never the passphrase. Kept 14 days, then deleted. |
| Start with Windows | Run key of your account | The path of `sd-bridge.exe`, only if you tick the option. |
| Browser | Local storage of the `127.0.0.1` site | The chosen view (AUTO or manual). |

**The game's logs.** To add the games played without it to the total play time, StarDashboard reads the game's logs of the LIVE channel, read only: `Game.log` and the `logbackups` folder. It does so at each start, in the background, reading again only new or changed files (it keeps their name, size and date), and when you click "Read all the game's logs again". It keeps only the times of entering and leaving the game and the shard's name. It never changes these files and sends nothing off the PC.

A recording made with `--record` holds what the game sends (character name, location…): it stays
in the file you chose.

To erase everything: quit the application, then delete `%APPDATA%\StarDashboard`,
`%LOCALAPPDATA%\StarDashboard` and the application's folder.

**Export of your data.** The "Export my data" button of the Settings saves, where your browser keeps
its downloads, a file with your screens, the overlay, your settings and your play time (hours and
history of the sessions, with their shards). It never holds the passphrase, the logs nor any path of
your PC. This file leaves your PC only if you copy it elsewhere yourself. The export is only possible
from the PC where StarDashboard runs.

**Import of your data.** "Import my data" reads such a file in the browser, then in StarDashboard, on
this PC only; nothing is sent elsewhere. Before writing, StarDashboard saves the current state in
`%APPDATA%\StarDashboard\backups` (the last 10 backups, same format as the export, without the
passphrase), so that the import can be undone.

**Configuration assistant (MCP).** Off by default. Once turned on in the Settings, an AI assistant
started on your PC can read and change your screens, the screen of each view and the overlay, and
read the names of the data and actions; never a game value, your hours, your statistics, your logs
nor the passphrase. What it reads is sent to the provider of the AI you use. Its token is in
`%APPDATA%\StarDashboard\mcp-token`, encrypted for your Windows account (DPAPI); its changes are
backed up before they are made in `%APPDATA%\StarDashboard\backups` (`mcp-….json`, the last 20).
See [Configuration assistant](assistant-mcp-en.md).

## A question or a problem

- **Questions, bugs, ideas**: the *Issues* of the project's GitHub repository.
- **Privacy question or security flaw**: GitHub's private reporting (see
  [SECURITY.md](../SECURITY.md)). It is only visible to you and the maintainer.

> Unofficial and independent project. It is neither endorsed nor supported by Roberts Space
> Industries or Cloud Imperium Games.
