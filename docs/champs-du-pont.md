# Champs ajoutés par le pont

Le pont envoie tous les champs du catalogue du SDK (`fields.toml`) et quelques champs à lui, préfixés
`sd.`, pour ce que le catalogue ne donne pas. La page `#/debug` les affiche tous.

| Champ                  | Valeur                                         | Source                                  |
| ---------------------- | ---------------------------------------------- | --------------------------------------- |
| `sd.game_state`        | état `FRONT_END`, `LOADING`, `IN_GAME`         | `game.state`                            |
| `sd.menu_open`         | booléen, menu du jeu ouvert                    | `game.menu_open`                        |
| `sd.game_mode`         | texte, mode de jeu                             | `game.game_mode`                        |
| `sd.location_path`     | texte, lieux du plus large au plus proche, ` › ` | `actor.state.location.hierarchy`      |
| `sd.contract_title`    | texte, titre du contrat suivi                  | contrat suivi (gardé entre les trames)  |
| `sd.contract_giver`    | texte, donneur du contrat                      | idem                                    |
| `sd.contract_objective`| texte, objectif en cours                       | idem                                    |
| `sd.contract_progress` | jauge `{current, max}` des objectifs terminés  | idem                                    |
| `sd.contract_ends_at`  | nombre, fin du contrat en ms Unix (UTC)        | idem                                    |
| `sd.view`              | vue du tableau de bord : `on_foot`, `pilot`, `crew`, `mining` | locomotion, rôle, mode opérateur |
| `sd.environment`       | `atmosphere` ou `space` (à bord seulement)     | densité de l'air (`atmo_density`)      |
| `sd.shard`             | texte, nom de la shard (ou son identifiant)    | `game.debug` (télémétrie de debug)      |
| `sd.universe_time`     | heure de l'univers, texte `HH:MM` (UTC), valeur en ms Unix | `game.debug` (télémétrie de debug) |
| `sd.vram`              | mémoire vidéo du jeu seul, jauge en Go : utilisée (y compris reléguée en mémoire système) sur le budget du pilote | `game.debug.vram` |
| `sd.vram_percent`      | la même en % du budget (alerte à 85 et 95 %)   | `game.debug.vram`                       |
| `sd.play_session`      | temps en jeu de ce lancement du jeu, en secondes (`2 h 05`) | mesuré par le pont (`game.state`, `header.sequence`) |
| `sd.play_total`        | heures déjà jouées + temps mesuré, en secondes | mesuré par le pont, `playtime.json`     |
| `sd.qt_dist_start`     | distance quantique restante au début du saut, en m (plus grande valeur vue depuis le début du saut ; absente hors saut) : maximum des jauges de `qt_dist` | retenu par le pont (`qt_dist`) |
| `sd.qt_eta_start`      | arrivée quantique au début du saut, en s (plus grande valeur vue : elle remonte pendant l'accélération ; absente hors saut) : maximum des jauges de `qt_eta` | retenu par le pont (`qt_eta`) |

`sd.local_time` (heure du PC, texte `HH:MM` au format de la langue, valeur en minutes depuis minuit)
n'est pas envoyé par le pont : le navigateur le calcule chaque seconde. Avec `sd.shard` et
`sd.universe_time`, il fait partie des champs proposés dans l'éditeur (widget « Valeur », écrans et
overlay). Shard et heure de l'univers n'arrivent que si « Game Telemetry Debug Info » est activé dans
le jeu.

Le statut du pont (`status`) indique aussi `stale: true` quand le jeu est connecté mais n'envoie plus
de trame depuis 2 s.
