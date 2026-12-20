# bridge

Pont local en Rust (tokio + axum), binaire `sd-bridge`.

- Se connecte au service gRPC de télémétrie de Star Citizen (`127.0.0.1:2942`), avec la passphrase
  lue dans `attributes.xml`.
- Sert l'interface web embarquée et pousse l'état au navigateur en WebSocket sur `127.0.0.1:2943`
  (`snapshot`, puis `delta` à 20 Hz maximum).
- Mode `--demo` : le serveur simulé du SDK joue une session scénarisée de 6 minutes en boucle (chargement, à pied, menu,
  décollage, vol, voyage quantique, minage, tourelle, EVA), sans le jeu ni passphrase du joueur.
- Reprend les crates `sc-telemetry-*` du SDK CIG, avec leur licence et une notice de modifications.

## Organisation

- `crates/sd-core` : logique sans réseau ni jeu (types, contexte, schémas), testée unitairement.
- `crates/sd-bridge` : binaire du pont.

La version de Rust est figée dans `rust-toolchain.toml`.

## Commandes

```
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
cargo run -p sd-bridge                 # avec le jeu
cargo run -p sd-bridge -- --demo       # sans le jeu
cargo run -p sd-bridge -- --help       # options (--port, --lan, --game-dir…)
```
