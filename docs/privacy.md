# Privacy

**English** · [Français](confidentialite.md)

**StarDashboard does not collect, send or store any data outside your PC.** There is no account, no
usage statistics, no automatic error report, no advertising and no online service of the author.

## What the application reads

- The telemetry Star Citizen publishes on your PC (`127.0.0.1:2942`), when you enable it in the
  game options: state of the character and the ship, location, tracked contract, balance, shard…
- Your game profile (`attributes.xml`), read only, to find the telemetry passphrase in it.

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
| Your settings | `%APPDATA%\StarDashboard\settings.json` | Port, local network, screen of each view, language, links, overlay shown and its shortcuts; the passphrase, if you asked to keep it, **encrypted** with Windows data protection (DPAPI) for your account only. |
| The logs | `%LOCALAPPDATA%\StarDashboard\logs` | What the bridge does (connection, errors). Never the passphrase. Kept 14 days, then deleted. |
| Start with Windows | Run key of your account | The path of `sd-bridge.exe`, only if you tick the option. |
| Browser | Local storage of the `127.0.0.1` site | The chosen view (AUTO or manual). |

A recording made with `--record` holds what the game sends (character name, location…): it stays
in the file you chose.

To erase everything: quit the application, then delete `%APPDATA%\StarDashboard`,
`%LOCALAPPDATA%\StarDashboard` and the application's folder.

## A question or a problem

- **Questions, bugs, ideas**: the *Issues* of the project's GitHub repository.
- **Privacy question or security flaw**: GitHub's private reporting (see
  [SECURITY.md](../SECURITY.md)). It is only visible to you and the maintainer.

> Unofficial and independent project. It is neither endorsed nor supported by Roberts Space
> Industries or Cloud Imperium Games.
