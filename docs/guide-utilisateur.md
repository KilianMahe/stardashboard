# Guide utilisateur

StarDashboard affiche, dans un navigateur, des écrans multifonctions (MFD) nourris par la télémétrie
officielle de **Star Citizen**. Un petit programme Windows, le **pont** (`sd-bridge.exe`), lit cette
télémétrie sur votre PC et sert le tableau de bord à <http://127.0.0.1:2943>.

> Projet indépendant et non officiel. Il n'est ni approuvé ni soutenu par Roberts Space Industries
> ou Cloud Imperium Games. Gratuit, sans publicité, sans compte.

## Avant d'installer

- **Ce que fait l'outil** : il lit la télémétrie que le jeu publie sur votre PC (santé, vaisseau,
  puissance, lieu, contrat…) et l'affiche. Avec votre accord dans les options du jeu, il peut aussi
  envoyer au jeu les actions que vous cliquez (train, portes, puissance, demandes ATC…).
- **Ce qu'il ne fait pas** : il ne lit ni la mémoire ni les fichiers du jeu (sauf votre profil, en
  lecture seule, pour y trouver la passphrase de la télémétrie). Il ne déclenche jamais d'action tout
  seul : un clic = une action, sans macro ni automatisme.
- **Vos données** : elles restent sur votre PC. Le pont n'écoute que sur `127.0.0.1` (votre machine)
  et n'envoie rien à aucun serveur, ni à l'auteur du projet ni à des tiers. Il n'y a ni compte, ni
  statistiques d'usage, ni publicité.
- **Ce qu'il écrit sur votre PC** :
  - vos écrans : `%APPDATA%\StarDashboard\screens` ;
  - vos réglages : `%APPDATA%\StarDashboard\settings.json` (une passphrase gardée y est chiffrée pour
    votre compte Windows) ;
  - ses journaux : `%LOCALAPPDATA%\StarDashboard\logs` (14 jours gardés, jamais la passphrase) ;
  - « Démarrer avec Windows », si vous le cochez : une valeur `StarDashboard` sous la clé Run de votre
    compte.
- **Limites** : l'affichage dépend de ce que le jeu publie, qui peut changer à chaque patch. Certaines
  données (ping, images par seconde) demandent une option du jeu en plus.

## Installer

1. Téléchargez `stardashboard-<version>-windows-x64.zip` depuis la page des releases du projet et, si
   vous le souhaitez, vérifiez son empreinte avec `SHA256SUMS`.
2. Décompressez l'archive où vous voulez. Rien d'autre à installer.
3. Windows peut afficher « Windows a protégé votre ordinateur » au premier lancement : l'exe n'est pas
   signé. **Informations complémentaires**, puis **Exécuter quand même**.

Pour désinstaller : décochez « Démarrer avec Windows » dans le menu de l'icône, quittez, supprimez le
dossier de l'archive, et si vous le voulez `%APPDATA%\StarDashboard` et
`%LOCALAPPDATA%\StarDashboard`.

## Activer la télémétrie dans le jeu

Elle est désactivée par défaut. Dans le jeu : **Options > Comms, FOIP, VR & Head Tracking**, tout en
bas :

| Option | Valeur | Pour |
| --- | --- | --- |
| Game Telemetry | Yes | tout le tableau de bord |
| Game Telemetry Actions | Yes | les boutons d'action (facultatif) |
| Game Telemetry Debug Info | Yes | ping et images par seconde (facultatif) |
| Local Services Access | Local Only | laisser ainsi : le pont tourne sur le même PC |

## Premier lancement

Double-cliquez sur `sd-bridge.exe`. Aucune fenêtre de console ne s'ouvre : le tableau de bord s'ouvre
dans votre navigateur et une icône apparaît près de l'heure, dans la zone de notification (peut-être
sous la flèche ^ des icônes cachées).

- **Icône verte** : connecté au jeu.
- **Orange** : en attente du jeu (lancez-le, ou attendez la fin du chargement).
- **Rouge** : erreur, par exemple passphrase refusée. L'info-bulle dit laquelle.

Le pont trouve seul la passphrase de la télémétrie dans votre profil de jeu. S'il ne la trouve pas,
ou si le jeu la refuse, le tableau de bord vous la demande et une notification Windows vous prévient.
Copiez-la depuis les options du jeu, collez-la, et cochez « La garder sur ce PC » pour ne plus avoir
à la saisir.

Déplacez l'onglet du navigateur sur votre écran secondaire et passez en plein écran avec `F`.
En plein écran, l'écran reste allumé (utile sur une tablette) : le tableau de bord le demande au
navigateur, ou joue en boucle une vidéo muette, presque transparente, derrière le tableau de bord quand
le navigateur refuse (page ouverte en `http://` depuis la tablette). Une icône de soleil près du bouton
plein écran le signale, une fois la vidéo vérifiée. Si le navigateur bloque la vidéo (Brave : bouclier,
Lecture automatique), un message l'indique : autorisez la lecture automatique pour ce site.

### Menu de l'icône

Clic gauche : ouvre le tableau de bord. Clic droit :

- **Ouvrir le tableau de bord** ;
- **État** : ce que fait le pont ;
- **Démarrer avec Windows** : le pont démarre avec votre session, sans ouvrir le navigateur ;
- **Réseau local** : ouvre le tableau de bord aux autres appareils (voir plus bas) ;
- **Overlay en jeu** : affiche ou masque l'overlay (voir plus bas) ;
- **Modifier l'overlay…** : ouvre l'éditeur de l'overlay ;
- **Ouvrir les journaux** ;
- **Quitter**.

Relancer `sd-bridge.exe` alors qu'il tourne déjà ouvre simplement le tableau de bord.

## Le tableau de bord

Quatre vues, qui basculent seules selon ce que vous faites (avec un court délai pour éviter le
clignotement) :

- **À pied** : vitaux, biométrie, environnement, casque, conditions, lieu, contrat, solde ;
- **Pilote** : vaisseau, vitesse et altitudes, cap, armement, défense, saut quantique, carburant,
  puissance, alarmes, mode de vol ;
- **Équipage / tourelle** et **Opérateur / minage** : les données du poste occupé.

Cliquer sur une vue la fixe ; **AUTO** revient au choix automatique.

| Touche | Effet |
| --- | --- |
| `1` à `4` | Choisir la vue |
| `A` ou `0` | Revenir au mode automatique |
| `F` | Plein écran |
| `S` | Panneau Session (shard, heure de l'univers, ping, images par seconde) |

Les **boutons d'action** envoient une action au jeu à chaque clic. Un bouton grisé n'est pas proposé
par le jeu à ce moment (option « Game Telemetry Actions » désactivée, ou fonction absente du
vaisseau).

## Personnaliser les écrans

Depuis n'importe quelle page, le logo **StarDash** en haut à gauche ramène au tableau de bord, sur
son dernier écran. S'il reste des modifications non enregistrées, il demande avant de les perdre.

Menu du bandeau (icône ☰ en haut à droite), **Éditeur** :

- choisissez un écran à gauche ; un écran par défaut est copié dans vos écrans dès le premier
  changement, l'original reste disponible ;
- glissez un widget de la palette sur la grille, déplacez-le (lâché sur un autre, ils échangent leur
  place), réglez-le dans le panneau de droite ;
- **Masquer l'en-tête** (panneau de droite, sous le titre) garde le cadre du widget sans sa ligne
  de titre : le contenu prend toute la place ;
- **Plusieurs données** : les widgets Valeur, Jauge barre, Jauge circulaire et Courbe montrent
  jusqu'à 6 données (4 courbes). Dans le panneau de droite, section **Données** : **Ajouter une
  donnée**, les flèches pour l'ordre, **Retirer**. **Disposition des données** : côte à côte
  (horizontale) ou l'une sous l'autre (verticale), aussi pour les tuiles des vitaux. Les courbes
  se superposent sur le même graphique, chacune de sa couleur ;
- **Affichage** (panneau de droite) : rien de coché, le widget est toujours là ; cochez **En
  quantum** pour ne le voir que pendant un saut quantique, ou des contextes (à pied, pilote…).
  Masqué, il laisse sa place vide. Dans l'éditeur, il reste visible avec un badge qui rappelle sa
  condition. Dans l'overlay, les contextes se choisissent pour chaque widget plus haut, et
  **En quantum** s'y ajoute ;
- le widget **Session** affiche sur une ligne la shard, l'heure du PC, l'heure de l'univers, le
  ping, les FPS du PC et du serveur, et la VRAM (mémoire vidéo du jeu seul sur le budget que lui
  donne le pilote graphique, orange à 85 %, rouge à 95 %) : cochez dans le panneau de droite ce qu'il montre, les flèches
  changent l'ordre. Il existe aussi pour l'overlay. Le widget **Valeur** peut montrer la shard,
  l'heure du PC ou l'heure de l'univers seule. Shard, ping et FPS demandent « Game Telemetry Debug
  Info » dans le jeu ; sans elle, ils affichent « — » et l'info-bulle le rappelle ;
- **Exporter** enregistre l'écran dans un fichier JSON à partager ; **Importer** en charge un, après
  vérification stricte. Le format est décrit dans [format-ecran.md](format-ecran.md).

## Overlay en jeu

L'overlay affiche des widgets du tableau de bord **par-dessus le jeu**, sur l'écran de Star Citizen.

- **Mode fenêtré sans bordure obligatoire** : dans les options graphiques du jeu, choisissez
  « Fenêtré sans bordure ». Aucune fenêtre ne peut s'afficher par-dessus un jeu en plein écran
  exclusif.
- **Lecture seule** : l'overlay n'a aucun bouton et ne déclenche aucune action du jeu. Les clics le
  traversent et vont au jeu.
- **Rien n'est injecté dans le jeu** : c'est une fenêtre séparée, transparente, toujours au premier
  plan (Microsoft WebView2), compatible avec Easy Anti-Cheat.
- Il n'apparaît que quand le jeu est ouvert et au premier plan, et disparaît pendant un Alt+Tab.
- **Fond des widgets** (onglet Overlay en jeu) : décochez-le pour des widgets sans fond ni bordure,
  posés directement sur le jeu. Chaque widget peut faire autrement, dans son panneau de propriétés
  (« Comme le réglage général », « Affiché », « Sans fond »). Une ombre légère garde le texte lisible.
- Il ne s'affiche pas au menu principal ni pendant les écrans de chargement : il revient seul une
  fois en jeu. Le mode édition (`Ctrl+Shift+F11`) montre quand même les widgets, pour les placer.

**Tout se règle dans le tableau de bord** : menu ☰, **Éditeur**, onglet **Overlay en jeu** (ou menu
de l'icône, **Modifier l'overlay…**) :

- **Afficher l'overlay sur le jeu** : l'active ou le désactive, et ce choix est gardé au prochain
  démarrage ;
- **Ajouter un widget** depuis la palette (les widgets à boutons n'y sont pas) ; le placer et le
  redimensionner à la souris sur l'aperçu de l'écran du jeu ;
- pour chaque widget : position et taille en %, **opacité**, **échelle du contenu**, **contextes**
  (à pied, pilote, équipage, opérateur ; aucun coché : toujours affiché), titre, données ;
- **Aperçu** : choisit le contexte montré ; les widgets des autres contextes sont estompés ;
- **Enregistrer** : l'overlay du jeu se met à jour en quelques secondes ;
- **Exporter** / **Importer** un overlay en JSON, **Revenir à l'overlay par défaut** : la courbe du
  solde en bas à droite, boucliers, coque et carburants en haut (vol et minage), la ligne Session
  en haut, la carte de saut quantique à droite pendant un saut, sans cadre ;
- **Raccourcis** : cliquez sur un raccourci puis tapez la combinaison. Par défaut :

  | Raccourci | Effet |
  | --- | --- |
  | `Ctrl+Shift+F10` | Afficher ou masquer l'overlay |
  | `Ctrl+Shift+F11` | Mode édition : déplacez et redimensionnez les widgets directement sur le jeu, puis le même raccourci enregistre et rend la souris au jeu |

  Les raccourcis ne font qu'afficher, masquer ou déplacer l'overlay : rien n'est envoyé au jeu.
- **Impact sur les FPS** : **Mesurer** compare les FPS du jeu sans puis avec l'overlay, trois fois.
  Restez immobile en jeu pendant la mesure, avec « Game Telemetry Debug Info » activé.

L'overlay a besoin du runtime Microsoft WebView2, présent sur Windows 10 et 11 à jour.

## Réglages

![Page Réglages](captures/reglages-1920x1080.png)

Menu du bandeau (icône ☰ en haut à droite), **Réglages** :

- **Langue** : français, anglais, espagnol, portugais, allemand ou italien ; « Automatique » prend
  celle du navigateur (le français si elle n'en fait pas partie). Appliquée tout de suite, sur le PC
  comme sur la tablette, et au menu de l'icône près de l'heure ;
- **Port du tableau de bord** (2943 par défaut) et **Ouvrir au réseau local** : appliqués en cliquant
  **Redémarrer le pont** après **Enregistrer** ; le tableau de bord suit le nouveau port ;
- **Écran de chaque vue** : « Automatique » prend l'écran prévu pour la vue, sinon celui choisi ;
- **Liens** : les sites ouverts dans un nouvel onglet depuis les Paramètres ⚙ (RSI, Spectrum, Erkul,
  UEX, SC Trade Tools par défaut) ; ajoutez, renommez, déplacez ou retirez-les (adresses https://) ;
- **Passphrase de télémétrie** : seulement si le pont ne la trouve pas.

Les options de la ligne de commande (`--port`, `--lan`…, voir le README) passent avant ces réglages.

L'icône ⚙ du bandeau ouvre les **Paramètres** rapides : le réseau local s'y ouvre ou s'y ferme
(le pont redémarre), avec un lien vers cette page. Les réglages ne se changent que depuis le PC où
tourne StarDashboard : sur une tablette, ils sont visibles mais grisés, sauf la **langue**, qui se
choisit aussi depuis la tablette.

## Tablette ou autre PC

Activez **Réseau local** (Paramètres ⚙ du bandeau, menu de l'icône ou page Réglages), acceptez l'avertissement et autorisez le
pare-feu Windows sur les **réseaux privés** quand il le demande. L'adresse à ouvrir sur l'autre
appareil, `http://<adresse IP du PC>:2943/`, s'affiche avec un QR code dans les Paramètres ⚙ et dans
la page Réglages ; le menu de l'icône près de l'heure la montre aussi et la copie d'un clic.

![Paramètres avec le réseau local ouvert](captures/parametres-1920x1080.png)

Tout appareil du réseau peut alors lire votre télémétrie et cliquer sur les boutons d'action : ne le
faites que chez vous, sur un réseau de confiance (détails dans [securite-reseau.md](securite-reseau.md)).

Sur une petite fenêtre (tablette : moins de 1280 px de large ou moins de 900 px de haut), tout le
tableau de bord est dessiné plus petit, pour garder la disposition des écrans : il tient dans la
fenêtre sans défilement et sans couper de widget. La page **champs** (`#/debug`) affiche la taille de
la fenêtre telle que le navigateur la voit ; le pont la note aussi dans ses journaux.

## Confidentialité et contact

StarDashboard ne collecte, n'envoie ni ne stocke aucune donnée hors de votre PC : détails dans
[confidentialite.md](confidentialite.md).

- Question, bug, idée : les *Issues* du dépôt GitHub du projet.
- Faille de sécurité ou question de confidentialité : le signalement privé de GitHub, décrit dans
  `SECURITY.fr.md`.

## En cas de problème

| Symptôme | Que faire |
| --- | --- |
| « En attente du pont local » | Le pont ne tourne pas : lancez `sd-bridge.exe`. |
| Icône orange, « en attente du jeu » | Lancez le jeu et vérifiez **Game Telemetry : Yes**. |
| « Passphrase introuvable » ou « refusée » | Copiez la passphrase depuis les options du jeu dans le tableau de bord. |
| Boutons grisés | Activez **Game Telemetry Actions** dans le jeu. |
| Ping et images par seconde absents | Activez **Game Telemetry Debug Info**. |
| Le port 2943 est déjà pris | Changez le port dans Réglages, ou lancez `sd-bridge.exe --port 2950`. |

Les journaux (menu de l'icône, **Ouvrir les journaux**) disent ce que fait le pont. Ils ne contiennent
jamais la passphrase ; relisez-les quand même avant de les partager (ils peuvent nommer votre
personnage ou votre position).
