# Changelog

Toutes les évolutions notables de StarDashboard. Format inspiré de
[Keep a Changelog](https://keepachangelog.com/fr/1.1.0/), versions selon [SemVer](https://semver.org/lang/fr/).

Projet indépendant et non officiel, ni approuvé ni soutenu par Roberts Space Industries ou Cloud Imperium Games.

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
