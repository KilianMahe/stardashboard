# Format des écrans

Un écran de StarDashboard est un fichier JSON : une grille et les widgets placés dessus. L'éditeur
(lien « éditeur » en bas du tableau de bord) l'écrit pour vous ; ce document sert à lire, partager ou
écrire un écran à la main.

Le schéma complet est [`schemas/screen.schema.json`](../schemas/screen.schema.json) (JSON Schema
2020-12). Il est vérifié contre le validateur de l'interface à chaque test : les deux disent la même
chose.

## Exemple

```json
{
  "schemaVersion": 1,
  "id": "mon-pilote",
  "name": "Mon pilote",
  "view": "pilot",
  "theme": { "accent": "#ff8800" },
  "grid": { "columns": 12, "rows": 8 },
  "widgets": [
    { "type": "airdata", "x": 0, "y": 0, "w": 4, "h": 4, "title": "Vitesse et altitude", "icon": "gauge" },
    { "type": "readout", "x": 4, "y": 0, "w": 2, "h": 1, "field": "health", "label": "Santé", "size": "lg",
      "low": { "warning": 50, "danger": 25 } },
    { "type": "actions", "x": 0, "y": 6, "w": 6, "h": 2, "columns": 3,
      "buttons": [
        { "action": "v_toggle_landing_system", "label": "Train" },
        { "action": "v_atc_request", "label": "Demande hangar", "tone": "accent" }
      ] }
  ]
}
```

## L'écran

| Clé | Contenu |
| --- | --- |
| `schemaVersion` | Version du format : `1`. Un fichier d'une version plus ancienne est mis à jour à l'import ; une version plus récente que l'application est refusée. |
| `id` | Identifiant : minuscules, chiffres et tirets, 48 caractères au plus. Un écran importé avec l'`id` d'un écran existant le remplace, après confirmation. |
| `name` | Nom affiché, 40 caractères au plus. |
| `view` | Vue où l'écran s'affiche en mode automatique : `on_foot` (à pied), `pilot`, `crew` (équipage / tourelle) ou `mining` (opérateur). Facultatif. La page Réglages peut choisir un autre écran pour chaque vue. |
| `theme` | Couleurs de l'écran, en `#rrggbb` : `accent`, `ok`, `warning`, `danger`, `critical`, `background`, `glow`, `panel`, `panelBottom`, `line`, `text`, `label`, `dim`. Toutes facultatives ; les autres gardent le thème par défaut. |
| `grid` | Nombre de colonnes et de lignes, de 1 à 24 chacun. |
| `widgets` | Les widgets, 64 au plus. |

## Les widgets

Chaque widget a un `type` et une place sur la grille : `x` et `y` (case en haut à gauche, à partir
de 0), `w` et `h` (largeur et hauteur en cases). Il ne doit pas dépasser de la grille. Options
communes, toutes facultatives :

- `title` : titre du panneau autour du widget (sans titre, pas de panneau) ;
- `icon` : icône avant le titre, prise dans la liste fixe des icônes de l'application ;
- `tone` : couleur du panneau, `accent`, `ok`, `warn` ou `danger` ;
- `hideHeader` : `true` pour garder le cadre du panneau sans sa ligne de titre (le contenu prend sa
  place) ;
- `when` : conditions d'affichage, parmi `quantum` (saut quantique : alignement et voyage),
  `on_foot`, `pilot`, `crew`, `mining` (contexte détecté). Le widget s'affiche quand l'une est
  remplie ; sans `when`, toujours. Masqué, il laisse sa place vide.

### Données

Ces widgets affichent un champ de la télémétrie, nommé par son identifiant (`field`). La page
« champs » du tableau de bord liste tous les champs et leur valeur en direct. En plus des champs
du jeu : `sd.shard` (shard), `sd.universe_time` (heure de l'univers) et `sd.local_time` (heure du
PC).

| `type` | Widget | Options |
| --- | --- | --- |
| `readout` | Valeur | `field`, `label`, `symbol` (icône), `size` (`sm`, `md`, `lg`), `precision` (0 à 4 décimales), seuils |
| `bar` | Jauge barre | `field`, `label`, `orientation` (`horizontal`, `vertical`), `min`, `max`, seuils |
| `ring` | Jauge circulaire | `field`, `label`, `size` (48 à 320 px), `min`, `max`, seuils |
| `curve` | Courbe | `field`, `label`, `window` (5 à 600 s), `min`, `max`, `color` |
| `tape` | Ruban | `field`, `label`, `step`, `majorEvery`, `span`, `side` (`left`, `right`) |
| `lamps` | Voyants | `preset` (`annunciators`, `power`) ou `fields` (32 au plus), `columns` |
**Plusieurs données** : `readout`, `bar` et `ring` acceptent `more`, jusqu'à 5 données de plus
(`field`, `label`, `min`, `max`, seuils), et `direction` (`horizontal` par défaut, ou `vertical`).
`curve` accepte `more`, jusqu'à 3 courbes de plus (`field`, `label`, `color`), superposées sur le
même graphique. `vitals` accepte aussi `direction`. Les écrans faits avant restent valides tels
quels : sans `more`, le widget montre son seul `field`.

| `type` | Widget | Options |
| --- | --- | --- |
| `session` | Session | `entries` : ce qui s'affiche et dans quel ordre, parmi `shard`, `localTime` (heure du PC), `universeTime` (heure de l'univers), `ping`, `fps` (FPS du PC), `serverFps` ; sans `entries` : `shard`, `localTime`, `ping`, `fps`, `serverFps` |

**Seuils** : `low` et `high`, chacun avec `warning`, `danger` et `critical` (nombres). Sous un seuil
`low` ou au-dessus d'un seuil `high`, la valeur prend la couleur du niveau atteint.

### Joueur

`vitals` (vitaux : `items`, de 1 à 6 champs avec `field`, `label`, `icon`, `min`, `max` et seuils),
`biometrics` (biométrie), `conditions` (conditions et effets), `helmet` (casque), `pilot` (bloc
pilote), `location` (lieu), `contract` (contrat suivi), `journal`.

### Vaisseau

`ship` (en-tête vaisseau), `airdata` (vitesse et altitude), `attitude` (cap et facteur G),
`compass` (compas, `field` facultatif), `vario` (`field` et `range` facultatifs), `gmeter` (G-mètre,
`range` facultatif), `defense`, `shields` (boucliers), `weapons` (armement), `fuel` (carburant),
`quantum` (saut quantique), `power` (puissance par groupe).

Sans option propre : ils lisent eux-mêmes leurs champs.

### Commandes

Ces widgets déclenchent des actions du jeu, **une par clic** du joueur. Aucune action n'est jamais
déclenchée par une mise à jour de données.

| `type` | Widget | Options |
| --- | --- | --- |
| `powercontrols` | Commande puissance | aucune |
| `flight` | Mode de vol | aucune |
| `switches` | Interrupteurs | `fields` : de 1 à 16 champs commutables du jeu, `labels` (libellé par champ), `columns` |
| `actions` | Boutons d'action | `buttons` : de 1 à 16 boutons, `columns` |

Un bouton d'action a une `action` (nom d'action du jeu, par exemple `v_toggle_landing_system`), un
`label`, un `tone` facultatif (`accent`, `warn`, `danger`) et un `lit` facultatif qui l'allume quand
un champ est dans un état donné : `{ "field": "…", "state": "ON" }`. Un bouton dont l'action n'est pas
proposée par le jeu à ce moment reste grisé.

## Ce qui est refusé à l'import

L'import refuse le fichier entier, en disant pourquoi, si :

- il dépasse 64 Kio ;
- une clé est inconnue, ou un widget, une icône, un champ ou une vue n'existe pas ;
- un texte contient `<`, `>` ou un caractère de contrôle ;
- une valeur sort de ses bornes ou un widget dépasse de la grille.

Un écran ne contient que des données : ni script, ni lien, ni image. Le pont refait les mêmes
vérifications avant d'enregistrer un écran.

## Où sont les écrans

- Écrans par défaut : livrés avec l'application (`screens/` dans les sources), jamais modifiés. Le
  premier changement dans l'éditeur en crée une copie personnelle.
- Vos écrans : `%APPDATA%\StarDashboard\screens`, un fichier par écran (`<id>.json`). Une mise à jour
  de StarDashboard ne les touche pas. Pour les sauvegarder, copiez ce dossier ou utilisez
  **Exporter** dans l'éditeur.
