# Changelog

Toutes les évolutions notables de StarDashboard. Format inspiré de
[Keep a Changelog](https://keepachangelog.com/fr/1.1.0/), versions selon [SemVer](https://semver.org/lang/fr/).

Projet indépendant et non officiel, ni approuvé ni soutenu par Roberts Space Industries ou Cloud Imperium Games.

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
