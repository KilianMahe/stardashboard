# Styles du tableau de bord et de l'overlay

Un style change l'allure de toute l'application : couleurs, cadres, police, jauges, en-têtes,
effets. Il ne change ni la disposition ni la taille des widgets. Trois styles existent :

| Style       | Id        | Allure                                                                          | Police (OFL)        |
| ----------- | --------- | ------------------------------------------------------------------------------- | ------------------- |
| Classique   | `classic` | Le style d'origine, par défaut : bleu nuit, angles arrondis, jauges pleines     | Saira Condensed, Rajdhani |
| Glace       | `glace`   | Verre gris-bleu, traits cyan, angles coupés, en-têtes hachurés, jauges en blocs | Oxanium             |
| Ambre       | `ambre`   | Terminal ambre, cadres droits doublés, bandeaux inversés, jauges graduées, trame | Share Tech Mono     |

Tout est dessiné par le projet en CSS : aucune image, icône, texture ni police du jeu. Les styles
s'inspirent de l'ambiance de cockpits ; ils ne reprennent ni leur disposition ni leurs libellés, et
aucun nom de constructeur n'est livré.

## Où se choisit le style

- **Réglages > Style** : le style de toute l'application, avec un aperçu de chaque style.
- **Réglages > Style selon le constructeur du vaisseau** : désactivé par défaut. Une liste à vous
  (aucun nom n'est livré) associe un style à un constructeur, tel que le jeu le nomme ; le bouton
  « Le reprendre » remplit le nom du vaisseau actuel. En vaisseau, ce style remplace celui de
  l'application ; à pied, le style de l'application revient. Le nom est comparé sans tenir compte des
  majuscules ni des espaces, et un blanc de moins de 3 s dans les données ne change pas le style.
  La vue détectée suit déjà l'anti-rebond du pont : pas de clignotement.
- **Éditeur d'écran > Thème de l'écran > Style de l'écran** : une exception pour un écran seul ; le
  bandeau du haut et les autres écrans gardent le style de l'application.
- **Éditeur de l'overlay > Style de l'overlay** : « Comme l'application » ou un style à lui. Sur le
  jeu, le style est dessiné en version allégée (sans texture, lueur réduite).
- Les couleurs déjà réglées sur un écran (son `theme`) restent prioritaires sur celles du style.

Ordre de priorité, du plus fort au plus faible (rappelé dans les Réglages) : couleurs du thème de
l'écran, style de l'écran, style de l'overlay (pour l'overlay), style du constructeur (en vaisseau,
si activé), style de l'application.

Le choix est gardé par le pont : `appearance.style`, `appearance.byMaker` et `appearance.makers` dans `settings.json` (exporté et importé avec les
réglages), `style` dans un écran et `style` dans la disposition de l'overlay. Un id inconnu (style d'une version plus
récente) s'affiche dans le style par défaut ; il reste valide.

## Comment un style est fait

Un style est une déclaration TypeScript, sans code : `web/src/lib/styles/<id>.ts`. Le type
`StyleDef` (`web/src/lib/styles/types.ts`) décrit chaque valeur :

- `colors` : les couleurs (accent, ok, alerte, danger, critique, fonds, lignes, textes) ;
- `font` : police du texte, des nombres, facteur d'espacement des libellés et facteur de taille du
  texte (une police plus large est un peu plus petite, pour que les textes tiennent dans les widgets) ;
- `frame` : rayon des angles, angles coupés, texture au-dessus du fond, ombre (double trait…) ;
- `header` : bandeau du titre (hachures, vidéo inverse…), sa couleur, son biseau, la marque ;
- `gauge` : épaisseur, blocs ou graduations des barres, trait et blocs des anneaux ;
- `glow`, `valueGlow` : lueur des remplissages et des valeurs ;
- `rule` : traits entre les lignes (pleins, tirets) ;
- `alertSigns` : signe devant une valeur en alerte, pour ne pas dire l'alerte par la couleur seule ;
- `alert` : remplissage de l'alerte missile ;
- `control` : cadre des boutons, interrupteurs, champs et onglets (trait, double trait), angle
  coupé, et leur état actif : remplissage (jusqu'à la vidéo inverse), texture, barre latérale ;
- `lamp` et `chip` : forme des voyants (rond, carré, losange) et des pastilles d'état ;
- `lines` : épaisseur et tirets des traits dessinés (cap, bandes, variomètre, silhouette, boucliers) ;
- `curve` : épaisseur, remplissage sous la courbe et tracé en marches ;
- `edge` : trait sous les blocs de texte (valeurs, lignes du journal, noms) ;
- `bullet` : marque devant les libellés ;
- `overlay` : valeurs allégées pour l'overlay.

`styleVars` (`web/src/lib/styles/index.ts`) traduit ces valeurs en variables CSS (`--sd-…`). Les
widgets ne lisent que ces variables, avec pour valeur de repli celle du style classique : aucun
widget ne connaît les styles. Les valeurs sont du CSS simple (sans `var()`), pour que les couleurs
du thème d'un écran, posées plus près des widgets, gardent la priorité.

## Ajouter un style

1. Copier `web/src/lib/styles/glace.ts` en `web/src/lib/styles/<id>.ts` (id : minuscules, chiffres,
   tirets) et changer ses valeurs, son nom et sa description dans les six langues.
2. Si le style a sa police : l'ajouter avec `pnpm add @fontsource/<police>` (licence SIL OFL
   seulement) et l'importer en tête du fichier du style.
3. L'ajouter à la liste `STYLES` de `web/src/lib/styles/index.ts`.
4. `pnpm test` vérifie le nouveau style : toutes les valeurs, noms et descriptions dans les six
   langues, contraste d'au moins 4,5 pour 1 des textes et des couleurs d'alerte, alertes distinctes
   de l'accent, signe d'alerte, version allégée pour l'overlay, police sous licence OFL, et que
   chaque variable posée est lue par un widget.
5. Ajouter le style à la liste des tests de mise en page (`web/e2e/layout.spec.ts`) : rien ne doit
   être coupé aux huit tailles d'écran, sa police pouvant être plus large.
6. L'ajouter à `web/e2e/styles-widgets.spec.ts` : ce test pose chaque sorte de widget de l'éditeur
   (page `#/dev/widgets`) et échoue si un widget n'est que recoloré (même forme que le style
   classique, couleurs et polices mises à part) ou si le style coupe un texte que le classique montre
   en entier.

Le pont n'a rien à changer : il accepte tout id bien formé.

## Coût de l'overlay

Les styles n'ajoutent ni filtre coûteux ni animation : angles coupés par `clip-path`, blocs et
graduations par des dégradés et des masques CSS. Mesuré sur la page de l'overlay (disposition par
défaut, 1920 × 1080, données de démo, 3 mesures de 15 s) : le temps du fil principal reste le même
dans les trois styles (10 à 27 ms par seconde selon la mesure, sans écart entre les styles).
