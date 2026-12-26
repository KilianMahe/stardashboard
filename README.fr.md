# StarDashboard

[English](README.md) · **Français**

Tableau de bord MFD (écrans multifonctions) pour **Star Citizen**, à afficher dans un navigateur sur
un écran secondaire, une tablette ou un second PC. Il lit la télémétrie officielle du jeu, sur votre
machine, et adapte son affichage à ce que vous faites.

![Vue Pilote](docs/captures/pilote-1920x1080.png)

## Ce que fait StarDashboard

- **Quatre vues qui basculent seules** selon la situation du joueur, avec un anti-rebond pour éviter
  le clignotement :
  - **À pied** : santé, pouls, faim, soif, silhouette biométrique, environnement (oxygène,
    température, gravité), casque, effets et conditions, lieu, contrat suivi, solde.
  - **Pilote** : vaisseau et mode maître (NAV, SCM, quantique), vitesse, altitudes, vitesse
    verticale, cap et facteur G, armement et contre-mesures, boucliers et coque, saut quantique,
    carburant hydrogène et quantique, alarmes, état de vos vitaux et de votre contrat.
  - **Équipage / tourelle** et **Opérateur / minage** : les données utiles au poste occupé.
- **Boutons d'action, un clic = une action** : puissance (vaisseau, moteurs, boucliers, armes), mode
  de vol et réglages IFCS, train, VTOL, feux, portes, demandes ATC (hangar et zone cargo), casque.
  Rien n'est jamais déclenché tout seul : pas de macro, pas d'automatisme.
- **Barre d'état** : shard (toujours en entier), heure de l'univers, ping, images par seconde du client
  et du serveur par défaut. Avec le crayon de la barre (souris dessus), celui du panneau Session ou
  dans les réglages, vous choisissez ce que montrent la barre et le panneau Session, dans votre ordre,
  et les blocs du panneau à masquer ; la même chose sur le PC et la tablette. Rien n'est coupé : si
  tout ne tient pas, le texte rétrécit, puis les dernières infos laissent la place à « +N ».
- **Six langues** : français, anglais, espagnol, portugais, allemand et italien. Celle du navigateur par
  défaut, ou celle choisie dans les réglages ; le menu de l'icône et les notifications Windows la suivent.
- **Sur une tablette** : le tableau de bord tient dans la fenêtre sans défilement, l'adresse du PC
  s'affiche avec un QR code, et en plein écran la tablette ne se met pas en veille.
- **Raccourcis** : `1` à `4` choisissent la vue, `A` ou `0` revient au mode automatique, `F` passe en
  plein écran, `S` ouvre le panneau Session. Le menu ☰ (en haut à droite) ouvre les autres pages ; le
  menu ⚙ regroupe les réglages rapides (réseau local, langue, liens vers des sites ouverts dans un
  nouvel onglet).
- **Éditeur d'écrans** (menu ☰ en haut à droite, « Éditeur ») : ajoutez, déplacez et réglez les widgets,
  personnalisez une copie des écrans par défaut. Vos écrans sont enregistrés dans
  `%APPDATA%\StarDashboard\screens` et ne sont jamais écrasés par une mise à jour.
- **Des widgets à votre goût**, sur les écrans comme dans l'overlay : une ligne **Session** (shard,
  ping, images par seconde du client et du serveur, mémoire vidéo du jeu, heure de l'univers et du
  PC, chacune au choix et dans l'ordre voulu) ; plusieurs données dans un widget (valeurs, jauges,
  courbes), côte à côte ou les unes sous les autres ; un en-tête masquable ; et des widgets affichés
  seulement pendant un saut quantique ou dans certains contextes.
- **Des widgets faciles à régler** : sélectionnez un widget et cliquez sur son crayon. Une seule
  fenêtre réunit tous ses réglages (données, apparence, conditions) avec un aperçu à la taille réelle
  qui suit chaque changement, des valeurs d'exemple pour voir seuils et couleurs même sans le jeu, et
  les boutons **Dupliquer** et **Supprimer** (avec **Annuler**).
- **Libellés et formats d'affichage** : chaque donnée d'un widget peut avoir son libellé. La distance
  quantique passe seule de m à km, Mm et Gm, et l'arrivée de secondes à « 2 min 05 » puis « 1 h 12 » ;
  vous pouvez aussi choisir une unité fixe et ses décimales (altitude, vitesse et vitesse verticale
  aussi). Seul le texte change : seuils et conditions restent dans l'unité de la donnée.
- **Jauges de saut quantique** qui vont de pleines à vides pendant un saut (distance restante et
  arrivée), le pont retenant la valeur du début de chaque saut. Vérifié sur un saut simulé
  seulement, pas encore en jeu.
- **Conditions d'affichage** sur les données du jeu : un widget visible seulement quand les
  boucliers passent sous 30 %, quand le train est sorti… Une ou plusieurs conditions, toutes ou au
  moins une. Une condition ne fait qu'afficher ou masquer un widget : elle ne déclenche jamais
  d'action du jeu. **En atmosphère** n'affiche un widget qu'en vaisseau dans une atmosphère,
  d'après la densité de l'air au vaisseau, avec 3 s de délai à la limite pour ne pas clignoter.
- **Styles** : **Classique** (l'allure d'origine, par défaut), **Glace** (verre gris-bleu, traits
  cyan, angles coupés, jauges en blocs) et **Ambre** (terminal ambre, cadres droits doublés,
  bandeaux inversés, jauges graduées). Chaque widget, bouton, voyant, onglet et page est redessiné
  dans le style, pas seulement recoloré ; la disposition des écrans ne change pas. Un style pour
  toute l'application dans les réglages, un par écran dans l'éditeur, un pour l'overlay, et au
  choix un par constructeur de vaisseau, selon une liste à vous. Les styles sont des créations du
  projet, avec des polices libres (SIL OFL).
- **Widgets prêts à l'emploi** : 25 modèles dans l'éditeur d'écrans et celui de l'overlay, par
  thème et avec une recherche : des alertes visibles seulement si besoin (boucliers, coque,
  carburants, faim, soif, oxygène, santé, surchauffe, missile entrant, boost) et des lectures
  courantes (vitesse et altitude, altitude en atmosphère, voyage quantique, besoins vitaux, environnement, temps de jeu,
  réseau, images par seconde…).
- **Temps de jeu et statistiques** : StarDashboard compte le temps passé en jeu (menu pause compris,
  sans le menu principal ni les chargements), par session, et ajoute à chaque lancement les parties
  jouées sans lui, lues dans les journaux du jeu sur votre PC (une estimation). Une page
  **Statistiques** montre les chiffres clés, un calendrier des jours joués (heatmap), le temps par
  jour de la semaine et par heure, et par mois. Vous pouvez saisir les heures déjà jouées.
- **Export et import de vos données** : un fichier avec vos écrans, l'overlay, vos réglages et votre
  temps de jeu, à garder ou à reprendre sur un autre PC. L'import montre d'abord ce qui va changer,
  sauvegarde l'état actuel et peut être annulé.
- **Assistant de configuration (MCP)**, désactivé par défaut : un assistant IA de votre choix,
  installé sur votre PC, peut régler vos écrans et l'overlay quand vous le lui demandez. Il ne voit
  jamais une valeur du jeu et ne peut jamais déclencher d'action du jeu. Ce qu'il lit (vos
  dispositions et les noms des données) part chez le fournisseur de l'IA que vous utilisez. Voir
  [Assistant de configuration](docs/assistant-mcp.md).
- **Widget « Missile entrant »** : affiché seulement pendant l'alerte de missile entrant du jeu. Pas
  encore vérifié en jeu.
- **Overlay en jeu** (Windows, jeu en mode **fenêtré sans bordure**) : des widgets de votre choix
  par-dessus le jeu, chacun affiché à pied, en pilote, en tourelle ou en minage, comme vous le
  décidez. Lecture seule, transparent aux clics : c'est une fenêtre transparente à part, rien n'est
  injecté dans le jeu. Il se masque au menu principal du jeu (vérifié en jeu), et aussi pendant les
  chargements, d'après l'état de session de la télémétrie. Tout se règle dans le
  tableau de bord (menu ☰, « Éditeur », onglet « Overlay en jeu ») : widgets, emplacements et tailles
  à la souris, opacité, échelle, contextes, widgets avec ou sans fond, raccourcis (`Ctrl+Shift+F10`
  affiche ou masque, `Ctrl+Shift+F11` déplace les widgets sur le jeu), import et export, et un outil
  pour mesurer son effet sur les FPS du jeu sur votre PC (cet effet n'a pas encore été mesuré par le
  projet). Le menu de l'icône l'affiche ou le masque. Il est désactivé tant que vous ne l'activez
  pas ; une disposition prête à l'emploi est fournie (solde, boucliers et coque, carburants, ligne
  Session avec les temps de jeu, alerte missile entrant, jauges du saut quantique, réserve de boost
  pendant un boost, température extérieure et gravité). Une disposition enregistrée n'est jamais
  remplacée.
- **Vos données restent chez vous** : le pont n'écoute que sur `127.0.0.1` et n'envoie rien vers
  aucun serveur ([confidentialité](docs/confidentialite.md)).
- **Chaque donnée et chaque action documentées**, par thème, avec une recherche partout où on les
  choisit dans les éditeurs : [données et actions](docs/donnees-et-actions.md)
  ([English](docs/data-and-actions.md)). Les pourcentages (carburants, coque, boucliers, boost)
  s'affichent de 0 à 100 %, la pression en hPa.

## Aperçus

Captures prises en mode démo (données simulées).

| À pied                                         | Équipage / tourelle                               |
| ---------------------------------------------- | ------------------------------------------------- |
| ![Vue À pied](docs/captures/a-pied-1920x1080.png) | ![Vue Équipage](docs/captures/equipage-1920x1080.png) |
| **Opérateur / minage**                         | **Pilote**                                        |
| ![Vue Opérateur](docs/captures/operateur-1920x1080.png) | ![Vue Pilote](docs/captures/pilote-1920x1080.png) |

Éditeur d'écrans : écrans et palette de widgets à gauche, grille au centre ; le crayon d'un widget
ouvre sa fenêtre de réglages avec un aperçu.

![Éditeur d'écrans et fenêtre de réglages d'un widget](docs/captures/editeur-widget-1920x1080.png)

Les widgets prêts à l'emploi, et les statistiques du temps de jeu (historique simulé de la démo).

![Widgets prêts à l'emploi](docs/captures/galerie-1920x1080.png)

![Statistiques du temps de jeu](docs/captures/statistiques-1920x1080.png)

La vue Pilote dans les styles Glace et Ambre.

![Vue Pilote, style Glace](docs/captures/pilote-glace-1920x1080.png)

![Vue Pilote, style Ambre](docs/captures/pilote-ambre-1920x1080.png)

## Installation

Le [guide utilisateur](docs/guide-utilisateur.md) détaille l'installation, l'icône près de l'heure,
les réglages et les problèmes courants. Le format des écrans est décrit dans
[docs/format-ecran.md](docs/format-ecran.md).


1. Téléchargez `stardashboard-<version>-windows-x64.zip` depuis la page
   [Releases](../../releases) et, si vous le souhaitez, vérifiez-le avec `SHA256SUMS`.
2. Décompressez l'archive où vous voulez : `sd-bridge.exe` n'a besoin d'aucune installation.
3. Activez la télémétrie dans Star Citizen (voir ci-dessous).
4. Lancez `sd-bridge.exe`, puis ouvrez <http://127.0.0.1:2943> dans un navigateur.

Le pont lit lui-même la passphrase de la télémétrie dans votre profil de jeu ; vous n'avez rien à
copier. Il se reconnecte seul quand le jeu redémarre. S'il ne la trouve pas, ou si le jeu la refuse,
le tableau de bord vous la demande (et une notification Windows vous prévient d'un refus) : elle
n'est envoyée qu'au pont local, jamais écrite dans les journaux.

### Activer la télémétrie dans le jeu

Le service de télémétrie est désactivé par défaut. Dans le jeu, ouvrez **Options > Comms, FOIP, VR &
Head Tracking**, tout en bas de la liste :

- **Game Telemetry** : **Yes** ;
- **Game Telemetry Actions** : **Yes**, pour que les boutons d'action fonctionnent (facultatif) ;
- **Game Telemetry Debug Info** : **Yes**, pour afficher ping et images par seconde (facultatif).

Ou ajoutez ces lignes au fichier `user.cfg` du dossier du jeu (par exemple `LIVE\user.cfg`) :

```
server.game.telemetry.enabled = 1
server.game.telemetry.trigger.actions.enabled = 1
server.game.telemetry.debug.displayinfo = 1
```

Laissez **Local Services Access** sur **Local Only** : le pont tourne sur le même PC que le jeu.

## Options du pont

```
sd-bridge.exe [options]
```

La page **Réglages** du tableau de bord (menu ☰ en haut à droite, ou `#/settings`) change le port, l'ouverture
au réseau local et l'écran de chaque vue, et peut garder une passphrase saisie à la main (chiffrée pour
votre compte Windows). Le port et le réseau local s'appliquent en redémarrant le pont depuis cette page.
Au démarrage, `--port` et `--lan` passent avant les réglages.


| Option              | Effet                                                                                     |
| ------------------- | ----------------------------------------------------------------------------------------- |
| `--demo`            | Joue une session simulée (à pied, vol, saut quantique, minage, tourelle) sans le jeu.     |
| `--port <port>`     | Port du tableau de bord (2943 par défaut).                                                |
| `--lan`             | Ouvre le tableau de bord au réseau local (tablette, autre PC). Désactivé par défaut.       |
| `--record <fichier>` | Enregistre les trames du jeu dans un fichier, pour les rejouer plus tard.                |
| `--replay <fichier>` | Rejoue en boucle un fichier enregistré avec `--record`, à la place du jeu.               |
| `--game-addr <adresse>` | Adresse du service de télémétrie du jeu (`127.0.0.1:2942` par défaut).                    |
| `--screens-dir <dossier>` | Dossier de vos écrans personnels (`%APPDATA%\StarDashboard\screens` par défaut). |
| `--settings <fichier>` | Fichier des réglages (`%APPDATA%\StarDashboard\settings.json` par défaut). |
| `--overlay` | Affiche l'overlay en jeu au démarrage (aussi réglable dans le tableau de bord). |
| `--console` | Affiche les journaux dans une console. Sans cette option, l'application ne montre pas de console ; ses journaux sont toujours écrits dans `%LOCALAPPDATA%\StarDashboard\logs` (un fichier par jour, 14 jours gardés). |
| `--game-dir <dossier>` | Dossier d'installation de Star Citizen, s'il n'est pas à l'emplacement par défaut.  |

`--lan` rend vos données lisibles par tout appareil du réseau : ne l'utilisez que chez vous, sur un
réseau de confiance (voir [docs/securite-reseau.md](docs/securite-reseau.md)). Un fichier
`--record` contient ce que le jeu envoie (nom du joueur, lieu, contrat) : ne le partagez pas sans
l'avoir relu.

## Compiler depuis les sources

Prérequis : Rust 1.93 (`rust-toolchain.toml`), Node.js 26 et pnpm, `protoc`.

```
cd web && pnpm install && pnpm build          # interface, embarquée ensuite dans le pont
cd ../bridge && cargo build --release -p sd-bridge
cargo run -p sd-bridge -- --demo              # http://127.0.0.1:2943 avec des données simulées
```

Tests : `cargo test` dans `bridge/`, `pnpm check && pnpm test` dans `web/`, `pnpm e2e` pour les tests
Playwright sur le pont en mode démo.

## Architecture

```
Star Citizen ── gRPC 127.0.0.1:2942 ──▶ pont Rust (sd-bridge) ── WebSocket 127.0.0.1:2943 ──▶ navigateur
```

- **Pont local en Rust** (tokio + axum) : se connecte au service de télémétrie du jeu, sert
  l'interface web embarquée et pousse l'état au navigateur en WebSocket (`snapshot`, puis `delta`
  à 20 Hz au plus). Il réutilise les crates `sc-telemetry-*` du SDK Star Citizen.
- **Interface Svelte 5 + TypeScript + Vite** : widgets SVG style MFD, courbes uPlot, thèmes en
  variables CSS, polices sous licence OFL et icônes Lucide.
- **Écrans en JSON versionné** (`schemaVersion`, schéma dans `schemas/`), validés strictement.

| Dossier    | Contenu                                           |
| ---------- | ------------------------------------------------- |
| `bridge/`  | Pont local en Rust (workspace cargo)              |
| `web/`     | Interface Svelte 5 + TypeScript + Vite            |
| `schemas/` | Schémas JSON des écrans et des messages WebSocket |
| `screens/` | Écrans par défaut                                 |
| `tools/`   | Scripts de génération et d'empaquetage            |
| `docs/`    | Documentation et captures                         |

## Règles respectées

StarDashboard suit les conditions des développeurs tiers de Star Citizen :

- **Aucun contenu de CIG** dans le dépôt ni dans les builds : ni icône, ni artwork, ni police.
- **Un clic = une action** : une action du jeu n'est déclenchée que par un clic du joueur, jamais
  par une macro ni par une mise à jour de données.
- **Les données restent sur la machine du joueur** : aucun envoi vers un serveur, aucune
  télémétrie externe.
- **Gratuit et non officiel.**

> **Projet indépendant et non officiel.** Star Citizen®, Roberts Space Industries® et Cloud
> Imperium® sont des marques de Cloud Imperium Rights LLC et Cloud Imperium Rights Ltd.
> StarDashboard est gratuit et n'est ni approuvé ni soutenu par Roberts Space Industries ou Cloud
> Imperium Games.
>
> This project is unofficial and independent. It is neither endorsed nor supported by Roberts Space
> Industries or Cloud Imperium Games.

## Développement

Le développement se fait sur un dépôt git privé. Ce dépôt GitHub reçoit le code publié et les
[releases](../../releases).

## Licence

Au choix, sous l'une des deux licences suivantes :

- Licence Apache, version 2.0 ([LICENSE-APACHE](LICENSE-APACHE))
- Licence MIT ([LICENSE-MIT](LICENSE-MIT))

Sauf mention contraire, toute contribution soumise à ce projet est distribuée sous ces deux
licences, sans condition supplémentaire.

Les crates du SDK Star Citizen reprises dans `bridge/vendor/starcitizen-sdk` ne sont pas sous ces
licences : elles restent sous la Star Citizen Developer Terms and Licence de RSI, avec leur `NOTICE`
et la liste des modifications. Voir [docs/licence-cig.md](docs/licence-cig.md).

## Support et sécurité

- Question, bug, idée : les *Issues* de ce dépôt.
- Faille de sécurité ou question de confidentialité : le signalement privé de GitHub, voir
  [SECURITY.fr.md](SECURITY.fr.md).
