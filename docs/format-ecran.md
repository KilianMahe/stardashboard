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
| `units` | Révision des unités affichées : `2` (facultatif). Un fichier sans `units` date d'avant l'affichage du boost en % : à la lecture, les conditions, bornes et seuils de `boost_reserves` et `boost_output` sont multipliés par 100 (0,3 devient 30), pour garder le même effet ; le fichier lui-même n'est pas modifié avant le prochain enregistrement, qui ajoute `units: 2` : il n'est donc jamais converti deux fois. L'assistant MCP lit les écrans déjà convertis et écrit directement dans les unités affichées. Même règle pour l'overlay. |
| `id` | Identifiant : minuscules, chiffres et tirets, 48 caractères au plus. Un écran importé avec l'`id` d'un écran existant le remplace, après confirmation. |
| `name` | Nom affiché, 40 caractères au plus. |
| `view` | Vue où l'écran s'affiche en mode automatique : `on_foot` (à pied), `pilot`, `crew` (équipage / tourelle) ou `mining` (opérateur). Facultatif. La page Réglages peut choisir un autre écran pour chaque vue. |
| `theme` | Couleurs de l'écran, en `#rrggbb` : `accent`, `ok`, `warning`, `danger`, `critical`, `background`, `glow`, `panel`, `panelBottom`, `line`, `text`, `label`, `dim`. Toutes facultatives ; les autres gardent le thème par défaut. |
| `style` | Facultatif : style propre à cet écran (`classic`, `glace`, `ambre`, voir [styles.md](styles.md)). Absent ou inconnu : le style de l'application. Les couleurs de `theme` passent avant celles du style. |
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
- `when` : conditions d'affichage ; sans `when`, toujours. Masqué, le widget laisse sa place vide.
  - Contextes : `quantum` (saut quantique : alignement et voyage), `atmosphere` (en vaisseau,
    dans une atmosphère : densité de l'air au vaisseau au-dessus de 0,001 kg/m³, 3 s de délai à la
    limite), `on_foot`, `pilot`, `crew`, `mining` (contexte détecté), chacun une fois. Il suffit que l'un soit rempli.
  - Conditions sur les données (8 au plus), des objets
    `{ "field": "shields", "op": "below", "value": 30 }` :
    - nombres, dans l'unité affichée (% pour les proportions) : `above`, `below`, `equal`,
      `notEqual` avec `value`, `between` avec `value` et `to` (bornes comprises) ;
    - états, textes et oui / non : `is` (l'une des valeurs) ou `isNot` (aucune) avec `values`
      (1 à 16 textes : nom d'état du jeu comme `DEPLOYED`, `true` / `false` pour oui / non).
    Une donnée absente ne remplit jamais sa condition, `isNot` compris. Contextes et conditions
    s'ajoutent : il faut un contexte rempli (s'il y en a) **et** les conditions sur les données.
    Une condition ne fait qu'afficher ou masquer le widget : elle ne déclenche jamais d'action.
- `whenMode` : `all` (par défaut, toutes les conditions sur les données) ou `any` (au moins une).
  Sur le tableau de bord et l'overlay, un changement doit durer 0,5 s pour afficher le widget et
  1,5 s pour le masquer : une valeur qui oscille autour d'une limite ne le fait pas clignoter.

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
`quantum` (saut quantique), `power` (puissance par groupe), `missile` (« Missile entrant » : visible
seulement pendant l'alerte de missile entrant du jeu, voyant `ann_misl`, en plus de ses conditions
`when` ; ni nombre ni distance, le jeu ne les donne pas).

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
