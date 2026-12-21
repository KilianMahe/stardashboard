# Confidentialité

[English](privacy.md) · **Français**

**StarDashboard ne collecte, n'envoie ni ne stocke aucune donnée hors de votre PC.** Il n'y a ni
compte, ni statistiques d'usage, ni rapport d'erreur automatique, ni publicité, ni service en ligne
de l'auteur.

## Ce que l'application lit

- La télémétrie que Star Citizen publie sur votre PC (`127.0.0.1:2942`), quand vous l'activez dans
  les options du jeu : état du personnage et du vaisseau, lieu, contrat suivi, solde, shard…
- Votre profil de jeu (`attributes.xml`), en lecture seule, pour y trouver la passphrase de la
  télémétrie.

Elle ne lit ni la mémoire du jeu, ni ses autres fichiers, ni rien d'autre sur votre PC.

## Où vont ces données

Seulement dans votre navigateur, par le pont local qui n'écoute que sur `127.0.0.1`. Si vous activez
**Réseau local**, les appareils de votre réseau peuvent aussi ouvrir le tableau de bord ; rien ne
sort pour autant vers Internet.

L'application ne se connecte à aucun serveur sur Internet : pas même pour chercher une mise à jour.

## Ce qui est stocké sur votre PC

| Quoi | Où | Contenu |
| --- | --- | --- |
| Vos écrans | `%APPDATA%\StarDashboard\screens` | La disposition de vos écrans (JSON), aucune donnée de jeu. |
| Votre overlay | `%APPDATA%\StarDashboard\overlay.json` | La disposition de l'overlay en jeu (JSON), aucune donnée de jeu. |
| Fenêtre de l'overlay | `%LOCALAPPDATA%\StarDashboard\WebView2` | Les données de la fenêtre de l'overlay (Microsoft WebView2), qui n'affiche que la page locale `127.0.0.1`. |
| Vos réglages | `%APPDATA%\StarDashboard\settings.json` | Port, réseau local, écran de chaque vue, langue, liens, overlay affiché et ses raccourcis ; la passphrase, si vous avez demandé à la garder, **chiffrée** avec la protection de données de Windows (DPAPI) pour votre seul compte. |
| Les journaux | `%LOCALAPPDATA%\StarDashboard\logs` | Ce que fait le pont (connexion, erreurs). Jamais la passphrase. 14 jours gardés, puis effacés. |
| Démarrer avec Windows | Clé Run de votre compte | Le chemin de `sd-bridge.exe`, seulement si vous cochez l'option. |
| Navigateur | Stockage local du site `127.0.0.1` | Vue choisie (AUTO ou manuelle). |

Un enregistrement fait avec `--record` contient ce que le jeu envoie (nom du personnage, lieu…) :
il reste dans le fichier que vous avez choisi.

Pour tout effacer : quittez l'application, puis supprimez `%APPDATA%\StarDashboard`,
`%LOCALAPPDATA%\StarDashboard` et le dossier de l'application.

## Une question ou un problème

- **Question, bug, idée** : les *Issues* du dépôt GitHub du projet.
- **Question de confidentialité ou faille de sécurité** : le signalement privé de GitHub (voir
  [SECURITY.fr.md](../SECURITY.fr.md)). Il n'est visible que de vous et du mainteneur.

> Projet indépendant et non officiel. Il n'est ni approuvé ni soutenu par Roberts Space Industries
> ou Cloud Imperium Games.
