# Confidentialité

[English](privacy.md) · **Français**

**StarDashboard ne collecte, n'envoie ni ne stocke aucune donnée hors de votre PC.** Il n'y a ni
compte, ni statistiques d'usage, ni rapport d'erreur automatique, ni publicité, ni service en ligne
de l'auteur.
Seule exception, à votre choix : si vous activez l'assistant de configuration (MCP, désactivé par
défaut), le client d'IA que vous avez installé envoie ce qu'il lit (vos écrans, l'overlay, les noms
des données et des actions ; jamais une valeur du jeu) au fournisseur de son modèle d'IA.

## Ce que l'application lit

- La télémétrie que Star Citizen publie sur votre PC (`127.0.0.1:2942`), quand vous l'activez dans
  les options du jeu : état du personnage et du vaisseau, lieu, contrat suivi, solde, shard…
- Votre profil de jeu (`attributes.xml`), en lecture seule, pour y trouver la passphrase de la
  télémétrie.
- Les journaux du jeu du canal LIVE (`Game.log` et `logbackups`), en lecture seule, pour le temps
  de jeu (voir plus bas).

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
| Votre temps de jeu | `%APPDATA%\StarDashboard\playtime.json` | Heures déjà jouées saisies, temps mesuré, temps trouvé dans les journaux du jeu, et pour chaque session : date, durée en jeu, périodes en jeu (pour les statistiques), shard, origine (mesurée ou journaux). Les statistiques sont calculées dans le navigateur, depuis ce fichier. Aucune autre donnée de jeu. Un fichier illisible est mis de côté (`playtime.unreadable-….json`), jamais effacé. |
| Vos réglages | `%APPDATA%\StarDashboard\settings.json` | Port, réseau local, écran de chaque vue, langue, liens, overlay affiché et ses raccourcis ; la passphrase, si vous avez demandé à la garder, **chiffrée** avec la protection de données de Windows (DPAPI) pour votre seul compte. |
| Sauvegardes | `%APPDATA%\StarDashboard\backups` | L'état d'avant un import (les 10 dernières) et d'avant chaque modification de l'assistant (les 20 dernières), sans la passphrase. |
| Assistant (MCP) | `%APPDATA%\StarDashboard\mcp.json`, `mcp-token` | S'il est activé, le journal de ses modifications et son jeton chiffré pour votre compte Windows (DPAPI). Seulement si vous l'activez. |
| Les journaux | `%LOCALAPPDATA%\StarDashboard\logs` | Ce que fait le pont (connexion, erreurs). Jamais la passphrase. 14 jours gardés, puis effacés. |
| Démarrer avec Windows | Clé Run de votre compte | Le chemin de `sd-bridge.exe`, seulement si vous cochez l'option. |
| Navigateur | Stockage local du site `127.0.0.1` | Vue choisie (AUTO ou manuelle). |

**Journaux du jeu.** Pour ajouter au temps total les parties jouées sans lui, StarDashboard lit, en lecture seule, les journaux du jeu du canal LIVE : `Game.log` et le dossier `logbackups`. Il le fait à chaque lancement, en arrière-plan, en ne relisant que les fichiers nouveaux ou modifiés (il garde leur nom, leur taille et leur date), et quand vous cliquez « Tout relire depuis les journaux du jeu ». Il n'en garde que les heures d'entrée et de sortie du jeu et le nom de la shard. Il ne modifie jamais ces fichiers et n'envoie rien hors du PC.

Un enregistrement fait avec `--record` contient ce que le jeu envoie (nom du personnage, lieu…) :
il reste dans le fichier que vous avez choisi.

Pour tout effacer : quittez l'application, puis supprimez `%APPDATA%\StarDashboard`,
`%LOCALAPPDATA%\StarDashboard` et le dossier de l'application.

**Export de vos données.** Le bouton « Exporter mes données » des Réglages enregistre, là où votre
navigateur range ses téléchargements, un fichier avec vos écrans, l'overlay, vos réglages et votre
temps de jeu (heures et historique des sessions, avec leurs shards). Il ne contient jamais la
passphrase, les journaux ni aucun chemin de votre PC. Ce fichier ne quitte votre PC que si vous le
copiez vous-même ailleurs. L'export n'est possible que depuis le PC où tourne StarDashboard.

**Import de vos données.** « Importer mes données » lit un tel fichier dans le navigateur puis dans
StarDashboard, sur ce PC seulement ; rien n'est envoyé ailleurs. Avant d'écrire, StarDashboard
sauvegarde l'état actuel dans `%APPDATA%\StarDashboard\backups` (les 10 dernières sauvegardes, même
format que l'export, sans passphrase), pour pouvoir annuler l'import.

**Assistant de configuration (MCP).** Désactivé par défaut. Une fois activé dans les Réglages, un
assistant IA lancé sur votre PC peut lire et modifier vos écrans, l'écran de chaque vue et l'overlay,
et lire les noms des données et des actions ; jamais une valeur du jeu, vos heures, vos statistiques,
vos journaux ni la passphrase. Ce qu'il lit est envoyé au fournisseur de l'IA que vous utilisez. Son
jeton est dans `%APPDATA%\StarDashboard\mcp-token`, chiffré pour votre compte Windows (DPAPI) ; ses
modifications sont sauvegardées avant d'être faites dans `%APPDATA%\StarDashboard\backups`
(`mcp-….json`, les 20 dernières). Voir [Assistant de configuration](assistant-mcp.md).

## Une question ou un problème

- **Question, bug, idée** : les *Issues* du dépôt GitHub du projet.
- **Question de confidentialité ou faille de sécurité** : le signalement privé de GitHub (voir
  [SECURITY.fr.md](../SECURITY.fr.md)). Il n'est visible que de vous et du mainteneur.

> Projet indépendant et non officiel. Il n'est ni approuvé ni soutenu par Roberts Space Industries
> ou Cloud Imperium Games.
