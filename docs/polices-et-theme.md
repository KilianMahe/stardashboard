# Polices et thème

## Polices embarquées

Les polices sont dans l'interface (`web/dist`, puis dans l'exe du pont) : aucune requête vers Internet.

| Police          | Usage                     | Graisses        | Licence     | Paquet                         |
| --------------- | ------------------------- | --------------- | ----------- | ------------------------------ |
| Saira Condensed | Texte, libellés, boutons  | 400 à 700       | SIL OFL 1.1 | `@fontsource/saira-condensed`  |
| Rajdhani        | Valeurs numériques, heure | 500 à 700       | SIL OFL 1.1 | `@fontsource/rajdhani`         |
| Oxanium         | Style Glace               | 400 à 700       | SIL OFL 1.1 | `@fontsource/oxanium`          |
| Share Tech Mono | Style Ambre               | 400             | SIL OFL 1.1 | `@fontsource/share-tech-mono`  |

Seul le sous-ensemble latin est embarqué (le français y est). Aucune police de CIG ni du jeu.
Le texte de la licence OFL est dans chaque paquet (`node_modules/@fontsource/*/LICENSE`) ; il est
joint au zip Windows dans `licences/THIRD-PARTY-NOTICES.md`.

## Icônes

Les icônes viennent de [Lucide](https://lucide.dev) (`@lucide/svelte`, licence **ISC**), embarquées
dans l'interface. Seul un jeu fixe d'icônes est chargé (`web/src/lib/ui/icons.ts`) ; un écran JSON
ne peut nommer que celles-là (champ `icon` d'un panneau, `symbol` d'une valeur, `icon` d'une tuile
vitale). Chaque champ courant a une icône par défaut (`fieldIcon`).

La silhouette de la tuile « Biométrie » est dessinée pour le projet (formes SVG simples). Aucune
icône, aucun artwork ni logo de CIG ou du jeu.

## Icône de l'application

![Icône de StarDashboard](captures/icone-256.png)

Le logo du projet (deux hexagones emboîtés, celui du bandeau) est dessiné par le projet, à partir de
sa géométrie seule :

- `web/public/favicon.svg` : icône de l'onglet du navigateur ;
- `bridge/crates/sd-bridge/assets/icon.ico` (16 à 256 px) : icône de `sd-bridge.exe`, produite par
  `node tools/icon/make-icon.mjs` (qui écrit aussi l'aperçu `docs/captures/icone-256.png`) ;
- `bridge/crates/sd-bridge/build.rs` place cette icône et les informations de version (nom, version,
  mention « projet indépendant ») dans l'exe, sans compilateur de ressources ;
- l'icône de la zone de notification reprend le logo, dessiné par le pont dans la couleur de l'état
  (vert connecté, orange en attente, rouge erreur).

## Notices des composants tiers

`tools/release/notices.mjs` liste chaque crate compilée dans `sd-bridge.exe` et chaque paquet web
embarqué, avec le texte de sa licence ; le fichier est joint au zip Windows.

## Thème MFD par défaut

Les couleurs sont des variables CSS (`web/src/app.css`), reprises des maquettes :

| Couleur du thème | Variable       | Valeur    | Usage                            |
| ---------------- | -------------- | --------- | -------------------------------- |
| `accent`         | `--sd-accent`  | `#39b6ff` | Accent, sélection, jauges        |
| `ok`             | `--sd-ok`      | `#3ddc97` | État nominal, jeu connecté       |
| `warning`        | `--sd-warn`    | `#f5a524` | Alerte                           |
| `danger`         | `--sd-danger`  | `#ff5a6a` | Danger                           |
| `critical`       | `--sd-critical`| `#ff2d55` | Critique                         |
| `background`     | `--sd-bg`      | `#050b16` | Fond                             |
| `panel`          | `--sd-panel-top` | `#0c1b31` | Haut des panneaux              |
| `line`           | `--sd-line`    | `#1a3354` | Bordures                         |
| `text`           | `--sd-fg`      | `#e6f1ff` | Texte                            |

Ce sont les couleurs du style Classique, le style par défaut. Les autres styles (Glace, Ambre)
changent couleurs, cadres, police et jauges : voir [styles.md](styles.md).

Un écran peut remplacer ces couleurs dans son `theme` (`web/src/lib/theme.ts`). Seules des couleurs
hexadécimales sont acceptées : un écran importé ne peut pas injecter d'autre CSS.

Les animations (clignotement des alertes) s'arrêtent si le système demande moins d'animations.
