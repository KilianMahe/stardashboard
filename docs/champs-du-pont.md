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

Le statut du pont (`status`) indique aussi `stale: true` quand le jeu est connecté mais n'envoie plus
de trame depuis 2 s.
