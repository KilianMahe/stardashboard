# Changelog

Toutes les évolutions notables de StarDashboard. Format inspiré de
[Keep a Changelog](https://keepachangelog.com/fr/1.1.0/), versions selon [SemVer](https://semver.org/lang/fr/).

Projet indépendant et non officiel, ni approuvé ni soutenu par Roberts Space Industries ou Cloud Imperium Games.

## [Unreleased]

## [1.2.1] - 2026-12-22

Correctifs de l'overlay en jeu.

### Corrections

- Overlay : il ne revenait pas quand le jeu était relancé sans relancer StarDashboard. Le lanceur du
  jeu (`StarCitizen_Launcher.exe`) ouvre d'abord une fenêtre « Star Citizen » qu'il cache ensuite
  sans la fermer ; l'overlay suivait cette fenêtre, jamais au premier plan. Il reconnaît maintenant
  la vraie fenêtre du jeu (classe CryENGINE, visible) et la cherche à nouveau dès qu'elle disparaît.
  Vérifié en jeu.
- Overlay : au démarrage de Windows, quand WebView2 met plus de 20 s à s'ouvrir, une fenêtre
  d'overlay restait affichée sans pouvoir être masquée, à côté d'une seconde. Le délai passe à 60 s,
  et une fenêtre ouverte trop tard se ferme (pas encore vérifié en jeu).
- Journaux : les changements d'état du jeu (menu, chargement, en jeu) et de la fenêtre du jeu suivie
  par l'overlay y sont notés.

## [1.2.0] - 2026-12-22

L'overlay en jeu et des widgets plus souples : ligne Session avec la VRAM, plusieurs données par
widget, en-tête masquable, affichage seulement en quantum. Le masquage de l'overlay au menu principal
est vérifié en jeu ; son effet sur les FPS du jeu n'a pas encore été mesuré.

### Overlay en jeu (lot 9)

- Widgets du tableau de bord par-dessus le jeu (Windows, mode fenêtré sans bordure) : lecture seule,
  transparent aux clics, rien d'injecté dans le jeu, affiché seulement quand le jeu est au premier plan.
- Tout se règle dans l'éditeur, onglet « Overlay en jeu » : widgets, emplacements et tailles à la
  souris, opacité, échelle, contextes (à pied, pilote, équipage, opérateur), raccourcis
  (`Ctrl+Shift+F10`, `Ctrl+Shift+F11`), import et export, mesure de l'effet sur les FPS.
- Overlay en ultra-large (21:9) : la taille du texte suit la hauteur de l'écran, plus rien n'est
  rogné ; le rendu en 16:9 ne change pas. Une courbe trop basse pour son graphique montre seulement
  sa valeur, entière et centrée.
- Nouvel overlay par défaut (celui de Kilian), sans cadre : courbe du solde en bas à droite,
  boucliers et coque puis carburants en haut en vol et en minage, ligne Session en haut, carte de
  saut quantique à droite pendant un saut. L'overlay reste désactivé à l'installation, et un
  overlay déjà enregistré n'est pas remplacé.
- Voyage quantique : la destination n'est plus affichée (le jeu ne l'envoie pas) ; la carte
  montre l'état, la distance, l'arrivée, la calibration et le spool. Le champ `qt_dest` reste
  proposé dans l'éditeur, si le jeu le remplit un jour.
- Montants en aUEC : séparateur de milliers selon la langue (dès 4 chiffres, aussi en espagnol et
  en portugais) et espace insécable avant « aUEC », par exemple « 1 234 567 aUEC », partout.
- Le logo StarDash en haut de l'interface ramène au tableau de bord, sur son dernier écran, depuis
  toutes les pages. Avec des modifications non enregistrées dans un éditeur, il demande d'abord.
- Overlay : réglage « Fond des widgets » (affiché ou sans fond) pour tous les widgets, modifiable
  widget par widget. Sans fond, le cadre et sa bordure disparaissent, une ombre légère garde le
  texte et les jauges lisibles. Indépendant de l'opacité, inclus dans l'import et l'export.
- L'overlay ne s'affiche pas au menu principal du jeu ni pendant les chargements : il revient seul
  une fois en jeu (état de session de la télémétrie, changement retenu après 1 s). Le mode édition
  reste utilisable au menu.

### Session : shard et heures

- La shard, l'heure de l'univers et l'heure du PC se choisissent dans le widget « Valeur », pour les
  écrans comme pour l'overlay.
- Nouveau widget « Session », pour les écrans et l'overlay : une ligne avec, au choix et dans
  l'ordre voulu, la shard, l'heure du PC, l'heure de l'univers, le ping, les FPS du PC et du
  serveur, colorés comme la barre du haut. Le texte s'adapte à la taille du widget sans être coupé.
- VRAM dans le widget Session (case à cocher, non cochée par défaut) : mémoire vidéo du jeu seul
  sur le budget que lui donne le pilote, « 8,2 / 12 Go », orange à 85 % du budget, rouge à 95 %.
  Aussi dans « Valeur » et les jauges (`sd.vram`, `sd.vram_percent`). Source : la télémétrie du jeu.

### Widgets

- « Masquer l'en-tête » : un widget garde son cadre sans sa ligne de titre, le contenu prend la
  place. Dans l'overlay, un widget sans titre n'a plus de ligne de titre vide.
- Condition d'affichage par widget : toujours, seulement en quantum, ou dans certains contextes
  (écrans et overlay). Masqué, il laisse sa place vide ; dans l'éditeur, un badge la rappelle.
- Plusieurs données dans un widget : Valeur, jauges barre et circulaire (6 au plus), courbes
  superposées (4 au plus). Ajout, ordre et retrait dans le panneau de propriétés, disposition
  horizontale ou verticale (tuiles des vitaux comprises). Les écrans existants restent valides.

### Documentation

- README (anglais et français) à jour : overlay en jeu, widget Session, widgets à plusieurs données.

## [1.1.1] - 2026-12-21

### Documentation en anglais

- README en anglais (page d'accueil GitHub), version française dans README.fr.md, avec un lien de
  bascule de langue en haut de chacun ; captures de l'interface en anglais.
- Page Confidentialité en anglais (docs/privacy.md) et SECURITY.md en anglais, avec leur version
  française à côté (docs/confidentialite.md, SECURITY.fr.md).
- Le zip Windows contient les deux langues (README, SECURITY, PRIVACY / CONFIDENTIALITE).

## [1.1.0] - 2026-12-21

Un tableau de bord plus pratique sur tablette et en six langues : menus dans le bandeau, adresse et QR
code pour la tablette, écran toujours allumé en plein écran, liens vers des sites.

### Ajouts

- Menu de navigation ☰ dans le bandeau du haut : tableau de bord, éditeur, réglages, champs, widgets.
- Paramètres ⚙ rapides dans le bandeau : réseau local, langue, liens. Les réglages ne se changent que
  depuis le PC où tourne StarDashboard (403 depuis un autre appareil), sauf la langue.
- Adresse du tableau de bord pour la tablette, avec un QR code, dans les Paramètres et le menu de
  l'icône (clic : copiée).
- Liens de raccourci vers des sites (RSI, Spectrum, Erkul, UEX, SC Trade Tools), ouverts dans un
  nouvel onglet, modifiables dans la page Réglages.
- En plein écran, l'écran reste allumé : verrou de veille du navigateur, sinon une vidéo muette en
  boucle (tablette en http://).
- Six langues : français, anglais, espagnol, portugais, allemand, italien. Par défaut celle du
  navigateur ; le menu de l'icône et les notifications Windows suivent la langue choisie.

### Corrections

- Le nom du shard s'affiche toujours en entier dans le bandeau.
- La vidéo anti-veille garde vraiment l'écran allumé sur Android (Chrome, Brave) : elle couvre la
  fenêtre derrière le tableau de bord, démarre dans le clic plein écran et est vérifiée toutes les 5 s ;
  message si le navigateur la bloque.

### CI

- Notes de release tirées du tag annoté, de la mention « unofficial and independent », du lien
  Confidentialité et de la section du CHANGELOG ; la release échoue si elles manquent.

## [1.0.0] - 2026-12-21

Une application de bureau : sans console, dans la zone de notification, avec un éditeur d'écrans,
une page de réglages et un affichage adapté aux tablettes.

### Application de bureau

- Lancement sans fenêtre de console ; `--console` pour voir les journaux. Journaux dans
  `%LOCALAPPDATA%\StarDashboard\logs`, un fichier par jour, 14 jours gardés.
- Icône dans la zone de notification, près de l'heure, de la couleur de l'état (connecté, en
  attente, erreur), avec un menu : ouvrir le tableau de bord, état, démarrer avec Windows, réseau
  local, journaux, quitter. Une seule instance : relancer l'exe ouvre le tableau de bord.
- Icône et informations de version de `sd-bridge.exe`, icône de l'onglet : le logo du projet.

### Passphrase et réglages

- La passphrase de la télémétrie est demandée par le tableau de bord quand le pont ne la trouve pas
  ou que le jeu la refuse ; une notification Windows signale un refus. Elle peut être gardée sur le
  PC, chiffrée pour le compte Windows, et n'est jamais journalisée.
- Page **Réglages** : port, réseau local (appliqués en redémarrant le pont depuis la page), écran de
  chaque vue, passphrase. Réglages dans `%APPDATA%\StarDashboard\settings.json`.

### Éditeur d'écrans

- Éditeur glisser-déposer : palette de widgets, grille, réglages du widget ; copie personnelle
  automatique d'un écran par défaut au premier changement ; glisser fluide, échange de place entre
  deux widgets.
- Écrans du joueur enregistrés par le pont dans `%APPDATA%\StarDashboard\screens`.
- Export et import d'écrans en JSON, validation stricte, migration de `schemaVersion`.

### Documentation, support et confidentialité

- Guide utilisateur, format des écrans, page Confidentialité ; joints au zip Windows.
- Support par les Issues GitHub (modèles bug et idée) ; sécurité et confidentialité par le
  signalement privé de GitHub (`SECURITY.md`).

### Vue Pilote

- Jauge de boost dans le widget Carburant : réserve en pourcentage et état (prêt, recharge, actif,
  critique).

### Actions du jeu

- Un bouton d'action affiche « Accepté par le jeu » quand le jeu accepte l'action ; les boutons ATC
  rappellent que la tour ne répond qu'à portée d'une station ou d'une ville.

### Tablette

- Sur une petite fenêtre (tablette), tout le tableau de bord est réduit pour tenir dans la fenêtre,
  sans défilement ni widget coupé ; vérifié de 960 × 520 à 2560 × 1440.
- La taille de la fenêtre du navigateur s'affiche dans la page champs et dans les journaux du pont.

### Qualité

- `cargo deny` (licences, avis RustSec, sources) et `pnpm audit` bloquants dans la CI.
- Tests Playwright de l'éditeur, de l'import / export et des réglages.

## [0.5.0] - 2026-12-20

Première version publique : un tableau de bord MFD pour Star Citizen, affiché dans un navigateur sur
un écran secondaire, alimenté par la télémétrie locale du jeu.

### Pont local (`sd-bridge.exe`)

- Connexion au service de télémétrie du jeu (`127.0.0.1:2942`), passphrase lue dans `attributes.xml`,
  reconnexion automatique ; crates du SDK Star Citizen `sc-5.0.4` (licence et notice conservées).
- Interface web embarquée et WebSocket `snapshot` / `delta` à 20 Hz sur `127.0.0.1:2943`.
- Option `--lan` (désactivée par défaut) avec avertissement et contrôle des en-têtes Host et Origin.
- Mode `--demo` : un scénario complet (à pied, embarquement, vol, saut quantique, minage, tourelle,
  EVA) pour tout essayer sans le jeu ; enregistrement (`--record`) et rejeu (`--replay`) de trames.
- Page d'état du pont (`/status`).
- La page est servie sans cache et l'interface se recharge d'elle-même quand le pont change de version.

### Interface

- Quatre vues qui suivent le joueur (À pied, Pilote, Équipage / tourelle, Opérateur / minage), avec
  anti-rebond ; choix manuel de la vue (touches 1 à 4) et plein écran.
- Thème MFD, polices OFL embarquées, icônes Lucide (ISC).
- **À pied** : vitaux, silhouette biométrique, besoins, environnement, conditions et effets, solde,
  casque (voyant « Casque requis » et bouton), position, contrat suivi, journal, courbe du pouls.
- **Pilote** : en-tête du vaisseau avec mode maître (NAV, SCM, furtif, quantique) ; vitesse, altitude,
  altitude radar et vitesse verticale ; cap et facteur G ; bloc Pilote (santé, pouls, faim, soif,
  contrat et objectif courant, solde) ; armement ; défense (boucliers par face et coque) ; saut
  quantique ; carburant hydrogène et quantique ; alarmes.
- **Commandes au clic** (un clic = une action, jamais d'automatisme) : puissance (vaisseau, moteurs,
  boucliers, armes) avec l'état réel des 9 groupes ; mode de vol (NAV, SCM, quantique) et réglages IFCS ;
  train, VTOL, feux ; portes (ouvrir, fermer, verrouiller, déverrouiller) ; demandes ATC ; casque.
- Barre du haut : shard, heure de l'univers, ping, FPS client et serveur ; panneau Session (touche S).
- Écrans au format JSON versionné (`schemaVersion`), validés strictement.
- Page de débogage des champs (`#/debug`) et galerie des widgets (`#/dev/widgets`).

### Distribution

- Archive Windows (pont et interface), archive des sources, `SHA256SUMS`, notices des licences tierces.
