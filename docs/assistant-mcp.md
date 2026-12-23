# Assistant de configuration (MCP)

[English](assistant-mcp-en.md)

StarDashboard peut être configuré par un assistant IA qui parle le protocole MCP (Model Context
Protocol) : un client MCP de votre choix, installé sur votre PC. L'assistant peut créer et modifier
vos écrans, choisir l'écran de chaque vue et disposer l'overlay en jeu, à votre demande.

## Ce que l'assistant peut faire, et ne peut pas faire

Il peut :

- lire et modifier vos écrans, l'écran choisi pour chaque vue et la disposition de l'overlay ;
- lire le catalogue : les types de widgets et leurs options, les noms des données et des actions.

Il ne peut jamais :

- voir une valeur du jeu : état du jeu, heures de jeu, statistiques, historique, pseudo, shard,
  export, journaux, passphrase ;
- déclencher une action du jeu, par aucun outil ;
- supprimer le dernier écran ou un écran par défaut, changer le port ou le réseau local, afficher
  l'overlay.

C'est garanti par construction : la partie de StarDashboard qui répond à l'assistant ne reçoit que
les écrans, l'overlay, l'écran de chaque vue et des catalogues fixes. Des tests échouent si une
valeur du jeu ou une action devenait accessible.

**Boutons d'action.** L'assistant peut placer un bouton d'action sur un écran (par exemple
« Feux »). Un bouton n'agit que lorsque **vous** cliquez dessus, comme tout bouton de StarDashboard.
Chaque bouton ajouté est signalé dans la réponse de l'outil et dans le journal des Réglages. Les
liens (adresses web) sont refusés s'ils ne commencent pas par `https://` et sont signalés de la même
façon ; aucun widget n'a de lien aujourd'hui.

**Ce qui part chez le fournisseur de l'IA.** Ce que lit l'assistant (vos écrans, l'overlay, les noms
des données et des actions) est envoyé au fournisseur du modèle d'IA que vous utilisez, comme le
reste de votre conversation avec lui. Aucune valeur du jeu n'en fait partie.

## Activer l'assistant

1. Lancez StarDashboard.
2. Ouvrez **Réglages**, section **Assistant IA (MCP)**, cochez **Activer l'assistant de
   configuration**. C'est désactivé par défaut, et seulement possible depuis le PC où tourne
   StarDashboard.
3. Copiez la configuration affichée dans celle de votre client MCP. Elle a cette forme :

```json
{
  "mcpServers": {
    "stardashboard": {
      "command": "C:\\Chemin\\vers\\StarDashboard\\sd-bridge.exe",
      "args": ["mcp"]
    }
  }
}
```

4. Redémarrez votre client MCP. Il lance `sd-bridge.exe mcp`, qui transmet ses demandes à
   StarDashboard déjà lancé.

La configuration ne contient aucun secret : `sd-bridge.exe mcp` lit lui-même le jeton de
l'assistant. Si votre client range sa configuration autrement (fichier, interface), reprenez le même
programme et le même argument `mcp`. Si StarDashboard utilise un autre port ou un autre fichier de
réglages, ajoutez `"--port", "2944"` ou `"--settings", "C:\\…\\settings.json"` à `args`.

StarDashboard doit être lancé : l'outil ne le démarre jamais lui-même. S'il ne l'est pas, chaque
outil répond un message clair.

## Les outils

| Outil | Rôle |
| --- | --- |
| `list_screens` | Les écrans (les vôtres et ceux par défaut), leur révision, l'écran de chaque vue. |
| `get_screen` | Un écran (JSON) et sa révision. |
| `save_screen` | Crée ou remplace un écran, vérifié comme dans l'éditeur. |
| `delete_screen` | Supprime un de vos écrans (jamais un écran par défaut ni le dernier). |
| `set_view_screen` | Choisit l'écran d'une vue (`on_foot`, `pilot`, `crew`, `mining`), ou l'écran par défaut. |
| `get_overlay` | La disposition de l'overlay et sa révision. |
| `save_overlay` | Enregistre la disposition de l'overlay, vérifiée comme dans son éditeur. Ne l'affiche pas. |
| `list_widget_types` | Les types de widgets et leurs options. |
| `list_data` | Les données : noms (fr, en), thème, type, unité, plage, états, seuils d'alerte, description, « à confirmer ». Jamais de valeur. Filtre par thème et recherche. |
| `list_actions` | Le catalogue des actions, avec nom, thème et description (rien n'est déclenché). Filtre par thème et recherche. |
| `list_widget_models` | Les widgets prêts à l'emploi de l'éditeur (alertes avec leurs conditions, lectures courantes), nommés et décrits. |
| `get_guide` | Le fonctionnement : les 4 vues et leur bascule, le quantum, l'overlay (masqué au menu), le lien entre la vue d'un écran, `set_view_screen`, `show` et `when` (contextes et conditions sur les données), la grille, les tailles conseillées, un exemple complet d'écran et d'overlay. |
| `undo_last_change` | Annule la dernière modification de l'assistant. |

**Ce que l'assistant sait.** Seulement des descriptions fixes, faites depuis la même source que
la documentation des données et l'éditeur (un test échoue si elles divergent) : jamais une
valeur du jeu, ni la vue en cours, ni si une condition d'affichage est remplie. Les instructions
de connexion l'invitent à lire `get_guide` d'abord.

**Révisions et conflits.** Pour écrire, l'assistant donne la révision qu'il a lue (`"none"` pour un
nouvel écran, ou pour remplacer un écran par défaut par votre copie, comme le fait l'éditeur). Si
l'écran ou l'overlay a changé depuis, par exemple dans l'éditeur, l'écriture est refusée : il doit
relire. Un éditeur ouvert affiche « L'assistant IA a modifié la configuration » avec un bouton
**Recharger** ; vos modifications non enregistrées ne sont jamais perdues sans confirmation.

## Journal et annulation

Avant chaque modification, StarDashboard sauvegarde l'état précédent dans
`%APPDATA%\StarDashboard\backups` (`mcp-….json`, les 20 dernières). Les Réglages listent ces
modifications, avec les boutons et liens ajoutés.

**Annuler la dernière modification de l'assistant** la défait. Si vous avez modifié la même chose
depuis, l'interface vous demande de confirmer avant d'écraser votre modification ; l'outil
`undo_last_change`, lui, refuse toujours dans ce cas.

## Sécurité

- Désactivé par défaut ; vous l'activez et le désactivez dans les Réglages.
- Seulement depuis ce PC (`127.0.0.1`), jamais par le réseau local, même avec `--lan`, et jamais
  depuis une page web.
- Un jeton à lui (256 bits), différent de la passphrase du jeu, jamais écrit dans les journaux,
  comparé en temps constant. **Renouveler le jeton** rend l'ancien inutilisable.
- Le jeton est chiffré pour votre compte Windows (DPAPI) dans `%APPDATA%\StarDashboard\mcp-token`.
  Cela ne protège pas contre un programme lancé sous le même compte Windows : il peut le lire.
  En cas de doute, renouvelez-le ou désactivez l'assistant.
- Taille des demandes et nombre de modifications limités (30 par minute).
