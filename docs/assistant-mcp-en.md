# Configuration assistant (MCP)

[Français](assistant-mcp.md)

StarDashboard can be set up by an AI assistant that speaks the Model Context Protocol (MCP): an MCP
client of your choice, installed on your PC. The assistant can create and change your screens,
choose the screen of each view and lay out the in-game overlay, when you ask it to.

## What the assistant can and cannot do

It can:

- read and change your screens, the screen chosen for each view and the overlay layout;
- read the catalog: the widget types and their options, the names of the data and actions.

It can never:

- see a value of the game: game state, play time, statistics, history, handle, shard, export,
  logs, passphrase;
- trigger a game action, through any tool;
- delete the last screen or a default screen, change the port or the local network, show the
  overlay.

This holds by construction: the part of StarDashboard that answers the assistant only receives the
screens, the overlay, the screen of each view and fixed catalogs. Tests fail if a game value or an
action ever became reachable.

**Action buttons.** The assistant may place an action button on a screen (for example "Lights").
A button only acts when **you** click it, like any StarDashboard button. Each button added is
flagged in the tool's answer and in the journal of the Settings. Links (web addresses) are refused
unless they start with `https://` and are flagged the same way; no widget has a link today.

**What goes to the AI provider.** What the assistant reads (your screens, the overlay, the names of
the data and actions) is sent to the provider of the AI model you use, like the rest of your
conversation with it. No game value is part of it.

## Turning the assistant on

1. Start StarDashboard.
2. Open **Settings**, section **AI assistant (MCP)**, tick **Turn on the configuration assistant**.
   It is off by default, and can only be turned on from the PC where StarDashboard runs.
3. Copy the configuration shown into your MCP client's. It looks like this:

```json
{
  "mcpServers": {
    "stardashboard": {
      "command": "C:\\Path\\to\\StarDashboard\\sd-bridge.exe",
      "args": ["mcp"]
    }
  }
}
```

4. Restart your MCP client. It starts `sd-bridge.exe mcp`, which passes its requests to the
   StarDashboard already running.

The configuration holds no secret: `sd-bridge.exe mcp` reads the assistant's token itself. If your
client keeps its configuration another way (file, interface), use the same program and the same
`mcp` argument. If StarDashboard uses another port or settings file, add `"--port", "2944"` or
`"--settings", "C:\\…\\settings.json"` to `args`.

StarDashboard must be running: the tool never starts it. When it is not, each tool answers with a
clear message.

## The tools

| Tool | What it does |
| --- | --- |
| `list_screens` | The screens (yours and the default ones), their revision, the screen of each view. |
| `get_screen` | One screen (JSON) and its revision. |
| `save_screen` | Creates or replaces a screen, checked as in the editor. |
| `delete_screen` | Deletes one of your screens (never a default one nor the last one). |
| `set_view_screen` | Chooses the screen of a view (`on_foot`, `pilot`, `crew`, `mining`), or the default one. |
| `get_overlay` | The overlay layout and its revision. |
| `save_overlay` | Saves the overlay layout, checked as in its editor. Does not show it. |
| `list_widget_types` | The widget types and their options. |
| `list_data` | The data: names (fr, en), theme, type, unit, range, states, warning limits, description, "to be confirmed" flag. Never a value. Filter by theme and search. |
| `list_actions` | The catalog of actions, with name, theme and description (nothing is triggered). Filter by theme and search. |
| `list_widget_models` | The editor's ready-made widgets (alerts with their conditions, common readings), named and described. |
| `get_guide` | How it works: the 4 views and how they switch, quantum, the overlay (hidden at the menu), how a screen's view, `set_view_screen`, `show` and `when` (contexts and conditions on the data) fit together, the grid, recommended sizes, one complete screen and overlay example. |
| `undo_last_change` | Undoes the assistant's last change. |

**What the assistant knows.** Only fixed descriptions, made from the same source as the data
documentation and the editor (a test fails if they diverge): never a game value, nor the current
view, nor whether a display condition holds. The connection instructions invite it to read
`get_guide` first.

**Revisions and conflicts.** To write, the assistant gives the revision it read (`"none"` for a new
screen, or to replace a default screen with your copy, as the editor does). If the screen or the
overlay changed since, for example in the editor, the write is refused: it must read again. An open
editor shows "The AI assistant changed the configuration" with a **Reload** button; your unsaved
changes are never lost without confirmation.

## Journal and undo

Before each change, StarDashboard saves the previous state in `%APPDATA%\StarDashboard\backups`
(`mcp-….json`, the last 20). The Settings list these changes, with the buttons and links added.

**Undo the assistant's last change** reverts it. If you changed the same thing since, the interface
asks you to confirm before overwriting your change; the `undo_last_change` tool always refuses in
that case.

## Security

- Off by default; you turn it on and off in the Settings.
- Only from this PC (`127.0.0.1`), never over the local network, even with `--lan`, and never from
  a web page.
- A token of its own (256 bits), separate from the game's passphrase, never written to the logs,
  compared in constant time. **Renew the token** makes the old one useless.
- The token is encrypted for your Windows account (DPAPI) in `%APPDATA%\StarDashboard\mcp-token`.
  This does not protect it from a program running under the same Windows account: such a program
  can read it. If in doubt, renew it or turn the assistant off.
- Request size and number of changes are limited (30 per minute).
