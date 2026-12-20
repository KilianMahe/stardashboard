# StarDashboard

Tableau de bord MFD (écrans multifonctions) pour **Star Citizen**, affiché dans un navigateur sur un
écran secondaire. Il lit la télémétrie locale du jeu et s'adapte automatiquement à ce que fait le
joueur : à pied, aux commandes d'un vaisseau, en tourelle ou en minage.

> **Projet indépendant et non officiel, non affilié à Cloud Imperium Games.**
> Star Citizen®, Roberts Space Industries® et Cloud Imperium® sont des marques de Cloud Imperium
> Rights LLC et Cloud Imperium Rights Ltd. StarDashboard est gratuit et n'est ni approuvé ni soutenu
> par Cloud Imperium Games.
>
> This project is unofficial and independent. It is neither endorsed nor supported by Roberts Space
> Industries or Cloud Imperium Games.

## Statut

En développement, lot 0 (socle du dépôt et CI). Aucune version utilisable pour l'instant.

## But

- Afficher en temps réel les données de télémétrie du jeu dans un style MFD.
- Basculer automatiquement entre quatre vues : **À pied**, **Pilote**, **Équipage / tourelle**, **Minage**.
- Permettre de créer ses propres écrans dans un éditeur, puis de les exporter et de les importer en JSON.
- Déclencher des actions du jeu par un clic, sans aucune automatisation.

## Architecture

```
Star Citizen ── gRPC 127.0.0.1:2942 ──▶ pont Rust (sd-bridge) ── WebSocket 127.0.0.1:2943 ──▶ navigateur
```

- **Pont local en Rust** (tokio + axum) : se connecte au service gRPC de télémétrie du jeu, sert
  l'interface web embarquée et pousse l'état au navigateur en WebSocket (`snapshot`, puis `delta`
  à 20 Hz maximum). Il réutilise les crates `sc-telemetry-*` du SDK CIG.
- **Interface Svelte 5 + TypeScript + Vite** : widgets SVG style MFD, courbes uPlot, thèmes en
  variables CSS.
- **Écrans en JSON versionné** (`schemaVersion`), validés strictement à l'import.
- Le pont n'écoute que sur `127.0.0.1` par défaut. L'ouverture au réseau local (`--lan`) est
  désactivée par défaut et affiche un avertissement (voir [docs/securite-reseau.md](docs/securite-reseau.md)).
- Un mode `--demo` utilise le serveur simulé du SDK : tout se développe et se teste sans le jeu.
- `--record session.capture` enregistre les trames du jeu dans un fichier (format de capture du SDK) ;
  `--replay session.capture` les rejoue en boucle à la place du jeu. Le fichier reste sur votre
  machine et contient ce que le jeu envoie (nom du joueur, lieu, contrat) : ne le partagez pas sans
  le relire.

## Organisation du dépôt

| Dossier    | Contenu                                                        |
| ---------- | -------------------------------------------------------------- |
| `bridge/`  | Pont local en Rust (workspace cargo)                           |
| `web/`     | Interface Svelte 5 + TypeScript + Vite                         |
| `schemas/` | Schémas JSON des écrans et des messages WebSocket              |
| `screens/` | Écrans par défaut livrés avec l'application                    |
| `tools/`   | Scripts de développement, de CI et de génération               |
| `docs/`    | Documentation utilisateur et technique                         |

## Règles imposées par les conditions de CIG

StarDashboard respecte les conditions des développeurs tiers de Star Citizen. En résumé :

- **Aucun contenu de CIG** dans le dépôt ni dans les builds : ni icône, ni artwork, ni police.
  Seules des polices sous licence OFL et des icônes libres sont utilisées.
- **Un clic = une action** : une action du jeu n'est déclenchée que par un clic du joueur. Aucune
  macro, aucune automatisation, aucune action déclenchée par une mise à jour de données.
- **Les données restent sur la machine du joueur** : aucun envoi vers un serveur, aucune
  télémétrie externe.
- **Gratuit et non officiel** : le projet ne se présente jamais comme un produit de CIG.

## Contribuer

Voir [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

Au choix, sous l'une des deux licences suivantes :

- Licence Apache, version 2.0 ([LICENSE-APACHE](LICENSE-APACHE))
- Licence MIT ([LICENSE-MIT](LICENSE-MIT))

Sauf mention contraire, toute contribution soumise à ce projet est distribuée sous ces deux
licences, sans condition supplémentaire.

Les crates du SDK Star Citizen reprises dans `bridge/vendor/starcitizen-sdk` ne sont pas sous ces
licences : elles restent sous la Star Citizen Developer Terms and Licence de RSI, avec leur `NOTICE`
et la liste des modifications. Voir [docs/licence-cig.md](docs/licence-cig.md).
