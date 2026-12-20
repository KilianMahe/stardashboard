# Modifications

This folder is a partial copy of the Star Citizen SDK by Cloud Imperium Games:

- Source: https://github.com/cig-oss/starcitizen-sdk
- Tag: `sc-5.0.4` (commit `6142464dc436238ea2b69ba714de5605272742ea`)
- Licence: Star Citizen Developer Terms and Licence, in [LICENSE](LICENSE). Recipients take their
  licence directly from RSI. See also [NOTICE](NOTICE) and [TRADEMARKS.md](TRADEMARKS.md).

StarDashboard is unofficial and independent. It is neither endorsed nor supported by Roberts Space
Industries or Cloud Imperium Games.

## Changes made by the StarDashboard contributors

| File | Change |
| --- | --- |
| `Cargo.toml` | Workspace reduced to the four crates below; the `tools/telemetry-viewer` exclusion and the original comments removed; header comment added. Packages, versions and dependencies unchanged. |
| `MODIFICATIONS.md` | Added (this file). |
| `README.md` | Added: short description of this folder. |

Copied without change: `crates/sc-telemetry-proto`, `crates/sc-telemetry-client`,
`crates/sc-telemetry-mock`, `crates/sc-field-catalog`, `LICENSE`, `NOTICE`, `TRADEMARKS.md`,
`SDK_VERSION.md`, `SCHEMAS.md`, `THIRD_PARTY_LICENSES.md`, `REUSE.toml`,
`docs/telemetry-service.md`, `docs/rust-crates.md`.

Not copied: the Telemetry Viewer (`tools/`), `assets/` (CIG artwork, not licensed for reuse),
`scripts/`, `THIRD_PARTY_NOTICES.txt` and the other repository files.

## Updating

To move to a new SDK tag, replace the copied files with those of the new tag, apply the changes in
the table again, update the tag and commit above, and run the bridge tests.
