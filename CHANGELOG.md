# Changelog

Toutes les évolutions notables de StarDashboard. Format inspiré de
[Keep a Changelog](https://keepachangelog.com/fr/1.1.0/), versions selon [SemVer](https://semver.org/lang/fr/).

Projet indépendant et non officiel, ni approuvé ni soutenu par Roberts Space Industries ou Cloud Imperium Games.

## [Unreleased]

## [1.5.0] - 2026-12-26

Des styles pour toute l'application, Glace et Ambre, qui redessinent chaque widget et chaque page,
avec un style par écran, pour l'overlay ou selon le constructeur du vaisseau, et un widget prêt à
l'emploi qui donne l'altitude en atmosphère. Restent à confirmer : la condition « En atmosphère »
n'est vérifiée qu'en mode démo, pas encore en jeu (lune sans atmosphère, hangar de station, près du
sol) ; le style selon le constructeur n'est vérifié qu'avec le vaisseau de la démo ; les jauges de
saut ne sont vérifiées que sur un saut simulé ; l'alerte missile n'a pas encore été vue en jeu ;
l'assistant MCP n'a pas été essayé avec une vraie IA ; les heures tirées des journaux du jeu sont une
estimation ; l'effet de l'overlay sur les FPS du jeu n'est pas mesuré ; le correctif de l'overlay
lent à démarrer est vérifié par des tests automatiques, pas encore en jeu.

### Ajouts

- Widget prêt à l'emploi **Altitude en atmosphère** (thème Vol, écrans et overlay) et nouvelle
  condition d'affichage **En atmosphère** : en vaisseau, dans une atmosphère, d'après la densité de
  l'air au vaisseau, avec 3 s de délai à la limite pour ne pas clignoter (ticket 648).
- Styles de l'application : **Classique** (le style actuel, par défaut, inchangé), **Glace** (verre
  gris-bleu, traits cyan, angles coupés, en-têtes hachurés, jauges en blocs, police Oxanium) et
  **Ambre** (terminal ambre, cadres droits doublés, bandeaux inversés, jauges graduées, trame, police
  Share Tech Mono). Choix dans Réglages > Style avec un aperçu, et un style propre à l'overlay dans
  son éditeur (version allégée sur le jeu). Cette première étape couvre les cadres, les jauges, les
  valeurs, les tuiles, la Session et l'alerte missile ; les autres widgets suivent. Dans Glace et
  Ambre, une valeur en alerte a aussi un signe. Chaque style est une déclaration dans un seul
  fichier ; la marche pour en ajouter un est dans `docs/styles.md` (ticket 639).
- Style propre à un écran, dans l'éditeur (Thème de l'écran > Style de l'écran) : le bandeau du haut
  et les autres écrans gardent le style de l'application, les couleurs du thème de l'écran restent
  prioritaires. Exporté et importé avec l'écran, réglable par l'assistant MCP (ticket 644).
- Style selon le constructeur du vaisseau (Réglages > Style), désactivé par défaut : une liste à vous
  associe un style à chaque constructeur, le constructeur actuel est proposé ; à pied, le style de
  l'application revient, sans clignotement. L'ordre de priorité des styles est rappelé dans les
  Réglages (ticket 645).
- Glace et Ambre redessinent tous les widgets et toutes les pages, pas seulement leurs couleurs :
  boutons et interrupteurs (angles coupés, double trait, état actif hachuré ou en vidéo inverse),
  voyants carrés ou en losange, traits du cap, des bandes, du variomètre et de la silhouette,
  courbes en marches ou sans remplissage, pastilles, marques et traits sous les textes, onglets et
  champs des Réglages, des Statistiques, des éditeurs, des modales et de la galerie. Un test parcourt
  chaque style et chaque sorte de widget (ticket 646).

### Documentation

- README (anglais et français) à jour avec les styles et l'altitude en atmosphère, captures de la
  vue Pilote en Glace et en Ambre.

## [1.4.0] - 2026-12-24

Des libellés et des formats d'affichage par donnée, des jauges de saut quantique qui se vident pendant
le saut, le choix des infos de la barre du haut et du panneau Session, et un nouvel overlay par
défaut. Restent à confirmer : les jauges de saut ne sont vérifiées que sur un saut simulé ; l'alerte
missile n'a pas encore été vue en jeu ; l'assistant MCP n'a pas été essayé avec une vraie IA ; les
heures tirées des journaux du jeu sont une estimation ; l'effet de l'overlay sur les FPS du jeu n'est
pas mesuré ; le correctif de l'overlay lent à démarrer est vérifié par des tests automatiques, pas
encore en jeu.

### Ajouts

- Libellé de chaque donnée dans la fenêtre de réglages (onglet Données) : jauges, valeurs, courbes et
  tuiles, y compris la première donnée d'un widget qui en a plusieurs. Vide, le nom par défaut est
  montré en grisé ; un libellé long passe à la ligne au lieu d'être coupé (ticket 620).
- Format d'affichage de chaque donnée : unité automatique (m, km, Mm, Gm ; s, « 2 min 05 »,
  « 1 h 12 ») ou fixe, décimales, seuils de passage réglables, sans clignotement près d'un seuil.
  Automatique par défaut pour la distance et l'arrivée quantiques, aussi dans la carte Voyage
  quantique ; proposé aussi pour l'altitude, l'altitude radar, la vitesse et la vitesse verticale.
  Seul le texte change : seuils et conditions restent dans l'unité de la donnée (ticket 621).
- Jauges de la distance et de l'arrivée quantiques : pleines au début du saut, vides à l'arrivée.
  Le pont retient la valeur du début du saut (champs `sd.qt_dist_start`, `sd.qt_eta_start`). Modèle
  « Progression du saut » dans la galerie. Pour une donnée sans maximum donné par le jeu, la
  fenêtre de réglages demande d'en saisir un ; le cap se compte sur 360° (ticket 621).

- Choix des infos du bandeau du haut et du panneau Session, chacun sa liste et son ordre, comme le
  widget Session ; blocs du panneau masquables, sauf la télémétrie. Par le crayon du bandeau (à la
  souris), celui du panneau, ou les Réglages. Gardé par le pont, inclus dans l'export et l'import.
  Si tout ne tient pas, le texte rétrécit puis les dernières infos laissent place à « +N »
  (ticket 622).

### Modifications

- Nouvel overlay par défaut, repris de l'overlay actuel de Kilian : la carte de saut quantique laisse
  la place aux jauges de distance et d'arrivée, et s'y ajoutent l'alerte missile entrant, la réserve
  de boost pendant un boost, la température extérieure et la gravité, et les temps de jeu dans la
  ligne Session. Un overlay déjà enregistré ne change pas ; l'overlay reste désactivé à
  l'installation (ticket 632).

- Le panneau Session (touche S) ne montre plus l'historique du temps de jeu. Les données ne
  changent pas : elles restent dans la page Statistiques, l'export et l'import (ticket 631).
  Un fichier du temps de jeu illisible, mis de côté, est signalé sur la page Statistiques et dans
  les Réglages, à côté des heures (ticket 634).

### Corrections

- Les jauges de la distance et de l'arrivée quantiques restaient à 0 : le jeu n'en donne pas le
  maximum (ticket 621).

### Documentation

- README (anglais et français) à jour avec les nouveautés de la 1.4.0.

## [1.3.0] - 2026-12-23

Le temps de jeu et ses statistiques, l'export et l'import de vos données, des widgets plus faciles à
régler (crayon, aperçu, conditions d'affichage, galerie de modèles) et un assistant de configuration
par MCP. Restent à confirmer : l'alerte missile n'a pas encore été vue en jeu ; l'assistant MCP n'a
pas été essayé avec une vraie IA ; les heures tirées des journaux du jeu sont une estimation ; l'effet
de l'overlay sur les FPS du jeu n'est pas mesuré ; le correctif de l'overlay lent à démarrer est
vérifié par des tests automatiques, pas encore en jeu.

### Ajouts

- Fenêtre de réglages d'un widget, aperçu fidèle et éditeurs simplifiés (ticket 509) : l'aperçu montre le widget à ses proportions réelles (sa place sur la grille, ou sur un écran de jeu 1920 × 1080 pour l'overlay, avec échelle, opacité et fond) et suit chaque réglage ; valeurs d'exemple par défaut (une case montre celles du jeu), pour voir seuils, bornes et couleurs même à pied ou sans le jeu ; état des conditions sous l'aperçu, sans jamais le masquer. Boutons **Dupliquer**, **Supprimer** (avec **Annuler** pour remettre le widget au même endroit) et **Mettre devant** (overlay) dans la fenêtre. Le panneau de droite des deux éditeurs disparaît, la grille prend sa place : couleurs de l'écran et liste des widgets de l'overlay à gauche, tout le reste dans la fenêtre. Un test vérifie que chaque réglage de chaque widget change l'aperçu.

- Widgets prêts à l'emploi (ticket 506) : 24 modèles dans une fenêtre de l'éditeur d'écrans et de l'éditeur d'overlay (sans les modèles à boutons), par thème, avec recherche, aperçu en direct et description. Alertes (boucliers, coque, hydrogène, carburant quantique, faim, soif, oxygène, santé, surchauffe, température du corps, missile, boost) et lectures courantes (vitesse et altitude, approche, facteur de charge, saut quantique, voyage quantique, besoins vitaux, environnement, temps de jeu, réseau, images par seconde, train / VTOL / feux, contrôle aérien). Seulement des données confirmées, aucune connue pour rester vide. Un modèle ajouté est un widget normal. Lisibles par l'assistant MCP (`list_widget_models`).
- Assistant IA (MCP), contexte (ticket 508) : `list_data` et `list_actions` donnent noms français et anglais, thème, description, type, unité, plage, états, seuils et « à confirmer », champs du pont (`sd.*`) compris, filtrables par thème et recherche ; nouvel outil `get_guide` (vues et bascule, quantum, overlay, `view` / `set_view_screen` / `show` / `when` et conditions, grille, tailles conseillées, exemple d'écran et d'overlay validés). Faits depuis la même source que la documentation et l'éditeur, vérifiés par test. Toujours aucune valeur ni vue en cours.
- Conditions d'affichage sur les données du jeu (ticket 505), pour les écrans et l'overlay : une donnée (celle du widget ou une autre), un opérateur (au-dessus, en dessous, entre, égal, différent ; pour les états, textes et oui / non : l'une des valeurs ou aucune), une valeur ; plusieurs conditions : toutes ou au moins une. Extension du `when` existant (les écrans existants restent valides et inchangés), `whenMode` en plus. Donnée absente : condition non remplie, et l'éditeur l'indique en direct. 0,5 s pour apparaître, 1,5 s pour disparaître, contre le clignotement. Un widget masqué garde sa place sans rien de cliquable ; une condition ne déclenche jamais d'action. Validées dans le navigateur (Zod) et par le pont (serde), dans l'export, l'import et l'assistant MCP, qui écrit des conditions sans jamais savoir si elles sont remplies.
- Fenêtre de réglages d'un widget (ticket 504), dans l'éditeur d'écrans et l'éditeur d'overlay : le widget sélectionné porte un crayon (40 px, au doigt ou au clavier avec Entrée) qui ouvre tous ses réglages en trois onglets (Données, Apparence, Conditions) avec un aperçu en direct. « Annuler » ou Échap remet l'état d'avant, « Valider » le garde. Un glisser depuis le crayon déplace le widget.
- Interrupteur « Énergie » (écran Minage) en état déduit (ticket 507) : allumé dès qu'un groupe d'alimentation l'est, comme le widget Alimentation, avec « état déduit » dans l'info-bulle et « — » quand aucun groupe n'est connu. Le clic garde la même action du jeu. La donnée brute pwr_all, à on seulement quand les 9 groupes le sont, reste « à confirmer » dans la documentation.
- Temps de jeu (ticket 483). StarDashboard compte le temps en jeu, menu pause compris, sans le menu principal ni les chargements. Une session correspond à un lancement du jeu ; une coupure, une 30k ou une relance de StarDashboard ne créent pas de nouvelle session.
- Cases « Temps de session » et « Temps total » dans le widget Session, non cochées dans les widgets existants. Les deux compteurs sont aussi disponibles dans Valeur et dans l'overlay.
- Historique des sessions (date, durée, shard) dans le panneau Session.
- Dans les Réglages : saisie des heures déjà jouées, et remise à zéro du total ou de l'historique, chacune avec confirmation.
- Les données restent dans `%APPDATA%\StarDashboard\playtime.json`. Rien n'est écrit en mode démo ni en relecture.
- Temps de jeu synchronisé à chaque lancement avec les journaux du jeu (`Game.log` et `logbackups` du canal LIVE), lus en arrière-plan et en lecture seule : les parties jouées sans StarDashboard sont ajoutées, une partie mesurée en partie est complétée, sans double compte. Ajout seulement : un fichier supprimé ou tronqué n'enlève jamais d'heures. Seuls les fichiers nouveaux ou modifiés sont relus. Après une remise à zéro du total, seules les parties jouées ensuite sont ajoutées. Les heures saisies à la main s'ajoutent et ne sont jamais modifiées. Un bouton des Réglages relit tous les journaux, avec un aperçu et une confirmation. Les périodes en jeu de chaque session sont gardées pour les statistiques (ticket 487).
- Bouton « Exporter mes données » dans les Réglages (ticket 489) : un fichier JSON versionné (`stardashboard-export`, version 1) avec les écrans personnels, l'overlay, les réglages et le temps de jeu avec l'historique, prévu pour un import. Jamais la passphrase, les journaux ni un chemin du PC. Depuis le PC où tourne StarDashboard seulement.
- Page Statistiques (menu ☰, ticket 488) : chiffres clés (total, 7 et 30 derniers jours, sessions, durée moyenne, plus longue session, jours joués, plus longue série), calendrier des jours joués avec choix de l'année, temps par jour de la semaine et heure, et barres par mois. Détail au survol ou au clavier, en heure locale, sessions à cheval sur minuit réparties sur les deux jours. Les heures saisies comptent dans le total seulement ; le temps venu des journaux est marqué « estimation ». Une seule teinte, légende, sans défilement sur tablette. Historique simulé en mode démo.

- Bouton « Importer mes données » dans les Réglages (ticket 492) : aperçu de ce qui changera avant toute écriture, choix des parties à importer, puis confirmation. Écrans, overlay et réglages remplacés (les écrans présents seulement sur le PC sont gardés ; jamais le port, le réseau local ni la passphrase). Temps de jeu fusionné en ajout seulement, sans double compte : réimporter le même fichier ne change rien ; choix des heures saisies quand elles diffèrent et respect de la remise à zéro. Sauvegarde automatique avant l'import et bouton « Annuler le dernier import ». Écriture tout ou rien. Fichier limité à 8 Mio, vérifié par le pont et l'interface ; version plus récente refusée, champs inconnus signalés. Depuis le PC où tourne StarDashboard seulement.

- Données et actions rangées par thème avec une recherche (nom traduit, nom anglais, identifiant, unité, sans tenir compte des accents) partout où on les choisit, dans l'éditeur des écrans et de l'overlay (ticket 493). Noms des données et des actions traduits dans les six langues ; la page de debug cherche aussi sans accents et sur le nom anglais. Nouvelle documentation générée depuis le catalogue, en français et en anglais (`docs/donnees-et-actions.md`, `docs/data-and-actions.md`), vérifiée par les tests ; elle signale ce qui reste à confirmer en jeu.

- Widget « Missile entrant » pour les écrans et l'overlay (ticket 491) : visible seulement pendant l'alerte de missile entrant du jeu (voyant `ann_misl`), orange ou rouge selon l'alerte, clignotant comme le voyant ; toujours visible dans les éditeurs avec un badge. Ni nombre ni distance : le jeu ne les donne pas. Alerte simulée de temps en temps en mode démo (phase tourelle). À confirmer en jeu.

- Documentation : poussée du boost (boost_output, boost seul de 0 à 1) et facteur de charge maximal (g_max, pic atteint et non limite ; libellé « Facteur de charge max atteint ») confirmés. « Tous les systèmes alimentés » (pwr_all) expliqué : le SDK exige les 9 groupes, il reste donc éteint sur un vaisseau dont le générateur de gravité est coupé (ticket 503).
- Faim et soif lues de 0 à 100, 100 étant rassasié (confirmé par Kilian) : alerte quand elles sont basses (30, 15, 5), dans tous les widgets (ticket 500). Documentation de la faim, de la soif, de « Demander une zone de chargement » et de « Passer en mode quantique » complétée ; ces trois points ne sont plus « à confirmer ».

- Assistant de configuration (MCP, ticket 494) : `sd-bridge.exe mcp` permet à un client MCP de lire et modifier les écrans, l'écran de chaque vue et l'overlay, et de lire le catalogue (types de widgets, noms des données et des actions). Jamais une valeur du jeu ni une action du jeu, garanti par construction et vérifié par des tests. Désactivé par défaut, activé dans les Réglages ; seulement depuis ce PC, jamais par le réseau local ni depuis une page web ; jeton propre (DPAPI, renouvelable, comparé en temps constant) ; débit limité. Écriture avec la révision lue (conflit si l'éditeur a changé la même chose), mêmes vérifications que l'éditeur, sauvegarde avant chaque modification, journal dans les Réglages avec les boutons et liens ajoutés signalés, annulation qui n'écrase jamais une modification faite depuis sans confirmation. Les éditeurs ouverts proposent de recharger. Documentation en français et en anglais (`docs/assistant-mcp.md`, `docs/assistant-mcp-en.md`). Nouvelle dépendance `jsonschema` (MIT) pour vérifier avec les schémas de l'éditeur.

### Corrections

- Galerie de widgets : boutons et champ de recherche au style de l'application (ticket 513).
- Vitesse et altitude : en voyage quantique (720 000 000 km/h), le nombre et son unité sont réduits pour tenir dans la case au lieu d'être coupés (ticket 514).
- Messages par-dessus la page (ticket 511) : « Enregistré », « Widget supprimé » avec **Annuler**, export, import, réglages… s'affichent en bas au milieu, par-dessus le contenu, dans un seul composant pour toute l'application : la grille et les boutons Enregistrer / Annuler ne bougent plus. Ils partent seuls (4 s, 10 s avec un bouton) ; une erreur reste jusqu'à sa fermeture. Annoncés aux lecteurs d'écran. Les erreurs de validation et le bandeau « L'assistant IA a modifié la configuration » se superposent au haut de la grille au lieu de la pousser.

- Boost en % (ticket 510) : réserve et poussée du boost (`boost_reserves`, `boost_output`) s'affichent de 0 à 100 % au lieu de 0 à 1, partout (widgets, jauges, overlay, conditions, seuils, assistant MCP, documentation), par la même conversion que le carburant et la pression. Les écrans et overlays enregistrés avant gardent le même effet : leurs conditions, bornes et seuils sur le boost sont multipliés par 100 une seule fois, à la lecture (marque `units: 2`). Pression : 1013 hPa au sol, comme le texte du jeu (le jeu envoie 1 atmosphère), « à confirmer » retiré. Radiation ambiante : toujours sans unité connue.

- Éditeur de l'overlay : l'échelle du contenu ne changeait pas l'aperçu de la fenêtre de réglages (zoom fixe, proportions ignorées) (ticket 509).
- Courbe : une nouvelle couleur ou de nouvelles bornes (minimum, maximum) ne s'affichaient qu'après un rechargement de la page (ticket 509).

- Overlay : quand WebView2 met plus d'une minute à démarrer (StarDashboard lancé avec Windows, pendant le chargement du jeu), la fenêtre de l'overlay n'est plus abandonnée puis fermée : elle s'affiche dès qu'elle est prête, avec ce qui a été demandé entre-temps. Les journaux donnent la raison de chaque masquage de l'overlay. Vérifié par des tests automatiques, pas encore en jeu.

### Documentation

- README (anglais et français) à jour avec les nouveautés de la 1.3.0, nouvelles captures (fenêtre de
  réglages, galerie de widgets, statistiques) prises en mode démo.
- Confidentialité : les journaux du jeu lus en local, ce que l'assistant MCP envoie au fournisseur de
  l'IA, les sauvegardes et les fichiers de l'assistant.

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
