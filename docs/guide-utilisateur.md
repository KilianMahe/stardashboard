# Guide utilisateur

StarDashboard affiche, dans un navigateur, des écrans multifonctions (MFD) nourris par la télémétrie
officielle de **Star Citizen**. Un petit programme Windows, le **pont** (`sd-bridge.exe`), lit cette
télémétrie sur votre PC et sert le tableau de bord à <http://127.0.0.1:2943>.

> Projet indépendant et non officiel. Il n'est ni approuvé ni soutenu par Roberts Space Industries
> ou Cloud Imperium Games. Gratuit, sans publicité, sans compte.

## Avant d'installer

- **Ce que fait l'outil** : il lit la télémétrie que le jeu publie sur votre PC (santé, vaisseau,
  puissance, lieu, contrat…) et l'affiche. Avec votre accord dans les options du jeu, il peut aussi
  envoyer au jeu les actions que vous cliquez (train, portes, puissance, demandes ATC…).
- **Ce qu'il ne fait pas** : il ne lit ni la mémoire ni les fichiers du jeu (sauf votre profil, en
  lecture seule, pour y trouver la passphrase de la télémétrie). Il ne déclenche jamais d'action tout
  seul : un clic = une action, sans macro ni automatisme.
- **Vos données** : elles restent sur votre PC. Le pont n'écoute que sur `127.0.0.1` (votre machine)
  et n'envoie rien à aucun serveur, ni à l'auteur du projet ni à des tiers. Il n'y a ni compte, ni
  statistiques d'usage, ni publicité.
- **Ce qu'il écrit sur votre PC** :
  - vos écrans : `%APPDATA%\StarDashboard\screens` ;
  - vos réglages : `%APPDATA%\StarDashboard\settings.json` (une passphrase gardée y est chiffrée pour
    votre compte Windows) ;
  - ses journaux : `%LOCALAPPDATA%\StarDashboard\logs` (14 jours gardés, jamais la passphrase) ;
  - « Démarrer avec Windows », si vous le cochez : une valeur `StarDashboard` sous la clé Run de votre
    compte.
- **Limites** : l'affichage dépend de ce que le jeu publie, qui peut changer à chaque patch. Certaines
  données (ping, images par seconde) demandent une option du jeu en plus.

## Installer

1. Téléchargez `stardashboard-<version>-windows-x64.zip` depuis la page des releases du projet et, si
   vous le souhaitez, vérifiez son empreinte avec `SHA256SUMS`.
2. Décompressez l'archive où vous voulez. Rien d'autre à installer.
3. Windows peut afficher « Windows a protégé votre ordinateur » au premier lancement : l'exe n'est pas
   signé. **Informations complémentaires**, puis **Exécuter quand même**.

Pour désinstaller : décochez « Démarrer avec Windows » dans le menu de l'icône, quittez, supprimez le
dossier de l'archive, et si vous le voulez `%APPDATA%\StarDashboard` et
`%LOCALAPPDATA%\StarDashboard`.

## Activer la télémétrie dans le jeu

Elle est désactivée par défaut. Dans le jeu : **Options > Comms, FOIP, VR & Head Tracking**, tout en
bas :

| Option | Valeur | Pour |
| --- | --- | --- |
| Game Telemetry | Yes | tout le tableau de bord |
| Game Telemetry Actions | Yes | les boutons d'action (facultatif) |
| Game Telemetry Debug Info | Yes | ping et images par seconde (facultatif) |
| Local Services Access | Local Only | laisser ainsi : le pont tourne sur le même PC |

## Premier lancement

Double-cliquez sur `sd-bridge.exe`. Aucune fenêtre de console ne s'ouvre : le tableau de bord s'ouvre
dans votre navigateur et une icône apparaît près de l'heure, dans la zone de notification (peut-être
sous la flèche ^ des icônes cachées).

- **Icône verte** : connecté au jeu.
- **Orange** : en attente du jeu (lancez-le, ou attendez la fin du chargement).
- **Rouge** : erreur, par exemple passphrase refusée. L'info-bulle dit laquelle.

Le pont trouve seul la passphrase de la télémétrie dans votre profil de jeu. S'il ne la trouve pas,
ou si le jeu la refuse, le tableau de bord vous la demande et une notification Windows vous prévient.
Copiez-la depuis les options du jeu, collez-la, et cochez « La garder sur ce PC » pour ne plus avoir
à la saisir.

Déplacez l'onglet du navigateur sur votre écran secondaire et passez en plein écran avec `F`.
En plein écran, l'écran reste allumé (utile sur une tablette) : le tableau de bord le demande au
navigateur, ou joue en boucle une vidéo muette, presque transparente, derrière le tableau de bord quand
le navigateur refuse (page ouverte en `http://` depuis la tablette). Une icône de soleil près du bouton
plein écran le signale, une fois la vidéo vérifiée. Si le navigateur bloque la vidéo (Brave : bouclier,
Lecture automatique), un message l'indique : autorisez la lecture automatique pour ce site.

### Menu de l'icône

Clic gauche : ouvre le tableau de bord. Clic droit :

- **Ouvrir le tableau de bord** ;
- **État** : ce que fait le pont ;
- **Démarrer avec Windows** : le pont démarre avec votre session, sans ouvrir le navigateur ;
- **Réseau local** : ouvre le tableau de bord aux autres appareils (voir plus bas) ;
- **Overlay en jeu** : affiche ou masque l'overlay (voir plus bas) ;
- **Modifier l'overlay…** : ouvre l'éditeur de l'overlay ;
- **Ouvrir les journaux** ;
- **Quitter**.

Relancer `sd-bridge.exe` alors qu'il tourne déjà ouvre simplement le tableau de bord.

## Le tableau de bord

Quatre vues, qui basculent seules selon ce que vous faites (avec un court délai pour éviter le
clignotement) :

- **À pied** : vitaux, biométrie, environnement, casque, conditions, lieu, contrat, solde ;
- **Pilote** : vaisseau, vitesse et altitudes, cap, armement, défense, saut quantique, carburant,
  puissance, alarmes, mode de vol ;
- **Équipage / tourelle** et **Opérateur / minage** : les données du poste occupé.

Cliquer sur une vue la fixe ; **AUTO** revient au choix automatique.

| Touche | Effet |
| --- | --- |
| `1` à `4` | Choisir la vue |
| `A` ou `0` | Revenir au mode automatique |
| `F` | Plein écran |
| `S` | Panneau Session (shard, heure de l'univers, ping, images par seconde, temps de jeu) |

### Infos de session du bandeau et du panneau

Le bandeau du haut et le panneau Session (touche `S`) montrent les infos que vous choisissez, parmi
celles du widget Session : shard, heure du PC, heure de l'univers, ping, FPS du PC, FPS du serveur,
VRAM, temps de session et temps total.

- **Où les choisir** : sur le PC, avec le crayon qui apparaît au coin du bandeau quand la souris le
  survole, avec le crayon du panneau Session, ou dans les **Réglages** (Infos de session). Cochez
  ce qui s'affiche ; les flèches changent l'ordre. Le réglage est gardé par le pont : la tablette
  montre la même chose (après rechargement de sa page). Il est protégé comme les autres réglages
  (seul le PC le change) et fait partie de l'export et de l'import.
- **Bandeau** : par défaut, shard, heure de l'univers, ping, FPS et FPS du serveur. Tout peut être
  décoché : le logo, le menu et l'état de connexion restent, et un petit bouton ouvre toujours le
  panneau. Si les infos cochées ne tiennent pas, rien n'est coupé : le texte rétrécit d'abord,
  puis les dernières infos de la liste laissent la place à « +N », et restent dans le panneau.
- **Panneau** : les infos cochées pour le panneau s'affichent en premier, sous « Mes infos ». Les
  autres blocs (session, serveur, réseau, PC) peuvent être masqués ; le
  bloc Télémétrie reste toujours affiché, car il sert à repérer un problème de connexion.

### Temps de jeu

StarDashboard mesure lui-même votre temps de jeu, car le jeu ne le donne pas. Le temps n'est compté que pendant que StarDashboard est ouvert.

- **Ce qui compte** : le temps en jeu, menu pause compris. Le menu principal et les chargements ne comptent pas.
- **Une session** va du lancement du jeu à sa fermeture. Si vous jouez deux fois dans la journée, une heure puis deux heures, vous avez deux sessions, d'une heure et de deux heures.
- **Ce qui ne crée pas de nouvelle session** : une coupure de la télémétrie, une 30k, un retour au menu sans fermer le jeu, ou une relance de StarDashboard pendant que le jeu tourne.
- **Le temps total** est la somme des heures déjà jouées, saisies dans les Réglages, et du temps mesuré.
- **À chaque lancement**, StarDashboard lit en arrière-plan les journaux du jeu (`Game.log` et `logbackups` du canal LIVE) et ajoute les parties jouées sans lui. Une partie qu'il a mesurée en partie (lancé en cours de jeu) est complétée, sans double compte. Il ne relit que les fichiers nouveaux ou modifiés, laisse de côté la partie en cours, et n'enlève jamais d'heures, même si des fichiers sont supprimés ou tronqués. C'est une estimation, à quelques minutes près par session. Les parties plus anciennes que ces journaux ne sont pas comptées.

Pour afficher ces compteurs, cochez **Temps de session** ou **Temps total** dans un widget **Session** de l'éditeur. Les widgets déjà faits ne changent pas. Les deux compteurs existent aussi comme données d'un widget **Valeur**, et ils peuvent s'afficher dans l'overlay.

### Statistiques

Si le fichier du temps de jeu est illisible, StarDashboard le met de côté et repart de zéro : un avertissement le signale sur la page **Statistiques** et dans les **Réglages**, à côté des heures.

La page **Statistiques** (menu ☰) montre votre temps de jeu à partir de l'historique des sessions, mesurées ou trouvées dans les journaux du jeu. Tout est calculé sur votre PC.

- **Chiffres clés** : temps total, 7 et 30 derniers jours, nombre de sessions, durée moyenne, plus longue session, jours joués et plus longue série de jours joués d'affilée.
- **Calendrier** : une case par jour, plus foncée quand vous avez joué plus longtemps (moins d'1 h, 1 à 2 h, 2 à 4 h, 4 h et plus). Une case vide entourée d'un trait plein est un jour sans jeu ; un trait pointillé signale un jour sans données, avant le premier journal du jeu. Par défaut les 12 derniers mois, ou une année choisie dans la liste **Période**.
- **Jour et heure** : quand vous jouez, par jour de la semaine et heure.
- **Par mois** : le temps de jeu de chaque mois de la période.

Survolez une case, ou donnez le focus au graphique et utilisez les flèches du clavier : la date, la durée et le nombre de sessions s'affichent sous le graphique. Une session qui passe minuit compte sur les deux jours, en heure locale, changements d'heure compris. Les heures saisies à la main comptent dans le total, mais pas dans les graphiques. Le temps trouvé dans les journaux du jeu est marqué « estimation ». La page tient sur l'écran sans défilement, y compris sur une tablette.

Les **boutons d'action** envoient une action au jeu à chaque clic. Un bouton grisé n'est pas proposé
par le jeu à ce moment (option « Game Telemetry Actions » désactivée, ou fonction absente du
vaisseau).

## Personnaliser les écrans

Depuis n'importe quelle page, le logo **StarDash** en haut à gauche ramène au tableau de bord, sur
son dernier écran. S'il reste des modifications non enregistrées, il demande avant de les perdre.

Menu du bandeau (icône ☰ en haut à droite), **Éditeur** :

- choisissez un écran à gauche ; un écran par défaut est copié dans vos écrans dès le premier
  changement, l'original reste disponible ;
- glissez un widget de la palette sur la grille, déplacez-le (lâché sur un autre, ils échangent leur
  place), réglez-le avec son crayon. La grille prend toute la largeur ; à gauche, sous la liste des
  écrans, **Couleurs de l'écran** règle le thème de tout l'écran (son nom, sa vue et sa grille sont
  dans la barre du haut) ;

  ![Éditeur d'écrans](captures/editeur-1920x1080.png)

- **Widgets prêts à l'emploi** : en haut de la palette, **Widgets prêts à l'emploi…** ouvre une
  fenêtre de modèles déjà réglés, par thème (ou **Alertes**), avec une recherche, un aperçu en
  direct et une courte description. Les alertes n'apparaissent que quand il le faut : boucliers
  sous 30 %, coque sous 50 %, hydrogène ou carburant quantique sous 25 %, faim ou soif sous 30,
  oxygène ou santé basse, surchauffe du vaisseau, température du corps anormale, missile entrant,
  boost en cours. **Altitude en atmosphère** (thème Vol) n'affiche l'altitude au-dessus du niveau
  de la mer qu'en vaisseau et dans l'atmosphère. **Ajouter** place le modèle : c'est ensuite un widget normal, modifiable avec le
  crayon (titre, données, conditions). Dans l'éditeur de l'overlay, les modèles à boutons ne sont
  pas proposés.
- **Crayon et fenêtre de réglages** : un widget sélectionné porte un bouton crayon en haut à
  gauche (aussi dans l'onglet Overlay en jeu). Touché ou cliqué, il ouvre une fenêtre avec tous les
  réglages du widget, en trois onglets (**Données**, **Apparence**, **Conditions**), à côté d'un
  aperçu en direct. **Valider** garde les changements, **Annuler** (ou Échap) remet le widget comme
  avant l'ouverture. Au clavier : sélectionnez le widget, puis Entrée. Glisser depuis le crayon
  déplace le widget, comme ailleurs sur lui. Tous les réglages sont dans cette fenêtre, position et
  taille en chiffres comprises (onglet **Apparence**) ; la fenêtre ne s'ouvre jamais sur le tableau
  de bord, où un clic déclenche une action.
  **Libellés** : dans l'onglet **Données**, chaque donnée du widget (jauge, valeur, courbe, tuile)
  a son propre libellé, 40 caractères au plus. Vide, le widget affiche le nom par défaut, montré en
  grisé dans le champ. Un libellé long passe à la ligne au lieu d'être coupé.
  **Affichage** : pour les données qui ont plusieurs unités (distance et arrivée quantiques,
  altitude, altitude radar, vitesse, vitesse verticale), le même onglet choisit l'unité affichée.
  **Automatique** fait suivre l'unité à la valeur : m, km, Mm, Gm pour une distance ; secondes,
  puis « 2 min 05 », puis « 1 h 12 » pour un temps. C'est le réglage par défaut de la distance et
  de l'arrivée quantiques ; les autres gardent leur unité habituelle. Une unité fixe se choisit dans
  la même liste, avec le nombre de **décimales**. Dans la partie repliée **Seuils de passage**,
  chaque unité plus grande a son seuil (1 par défaut : 1 km, 1 Mm, 1 min…) ; par exemple Gm à
  partir de 5 garde les Mm jusqu'à 5 Gm. Près d'un seuil, l'unité ne clignote pas : elle ne
  redescend qu'une fois la valeur nettement en dessous. Seul le texte change : bornes, seuils de
  couleur et conditions se saisissent toujours dans l'unité de la donnée, indiquée sous les seuils.
  **Jauges quantiques** : une jauge (barre ou anneau) de la distance ou de l'arrivée quantique est
  pleine au début du saut et vide à l'arrivée ; hors saut, elle est vide avec « — ». Le pont retient
  la valeur du début du saut, la même pour tous les écrans. Le jeu ne donne ces valeurs que pendant
  le voyage : pendant l'alignement et la mise en route, la jauge reste vide. Pour une donnée dont
  le jeu ne donne pas de maximum (vitesse, altitude…), la fenêtre demande d'en saisir un. Le modèle
  **Progression du saut** de la galerie montre les deux jauges.
  **L'aperçu** montre le widget à ses proportions réelles (sa place sur la grille, ou sa place sur un
  écran de jeu 1920 × 1080 pour l'overlay, avec son échelle, son opacité et son fond) et suit chaque
  réglage à l'instant. Il utilise des **valeurs d'exemple** (case sous l'aperçu, à
  décocher pour voir les valeurs du jeu), pour que les seuils, les bornes et les couleurs se voient.
  Les conditions ne le masquent jamais : la ligne sous l'aperçu dit quand le widget s'affiche et si
  c'est le cas maintenant. En bas à gauche : **Dupliquer** (une copie à la première place libre),
  **Supprimer** (la fenêtre se ferme ; le message « Widget supprimé » propose **Annuler** pour le
  remettre à l'identique, au même endroit, jusqu'au changement suivant) et, pour l'overlay,
  **Mettre devant**. Rien n'est enregistré avant **Enregistrer** ;
- **Messages** : ce qui vient d'être fait (« Écran enregistré », « Widget supprimé »…) s'affiche un
  instant en bas de la page, par-dessus, sans rien décaler ; une erreur reste jusqu'à ce que vous
  la fermiez (×) ;

  ![Fenêtre de réglages d'un widget](captures/editeur-widget-1920x1080.png)

- **Choisir une donnée ou une action** : les listes sont rangées par thème (vol, assistances,
  quantique, armes, santé…), avec les noms dans la langue de l'interface. Le champ **Rechercher**
  au-dessus filtre sur le nom traduit, le nom anglais, l'identifiant et l'unité, sans tenir compte
  des accents. Les actions viennent du jeu connecté ; sans le jeu, celles que la documentation
  connaît restent proposées. Chaque donnée et chaque action est décrite dans
  [donnees-et-actions.md](donnees-et-actions.md) ;
- **Masquer l'en-tête** (onglet **Apparence**, sous le titre) garde le cadre du widget sans sa ligne
  de titre : le contenu prend toute la place ;
- **Plusieurs données** : les widgets Valeur, Jauge barre, Jauge circulaire et Courbe montrent
  jusqu'à 6 données (4 courbes). Onglet **Données** de la fenêtre : **Ajouter une
  donnée**, les flèches pour l'ordre, **Retirer**. Dès la deuxième donnée, **Disposition des
  données** : côte à côte (horizontale) ou l'une sous l'autre (verticale), aussi pour les tuiles des vitaux. Les courbes
  se superposent sur le même graphique, chacune de sa couleur ;
- **Affichage** (onglet **Conditions** de la fenêtre du crayon) : rien de
  coché, le widget est toujours là ; cochez **En quantum** pour ne le voir que pendant un saut
  quantique, **En atmosphère** pour ne le voir qu'en vaisseau dans une atmosphère (d'après la
  densité de l'air au vaisseau, avec 3 s de délai à la limite de l'atmosphère pour ne pas
  clignoter), ou des contextes (à pied, pilote…). **Conditions sur les données** : **Ajouter une
  condition**, choisissez une donnée (celle du widget ou une autre, avec la recherche par thème),
  un opérateur et une valeur. Nombres : au-dessus, en dessous, entre, égal, différent (dans l'unité
  affichée, % pour les jauges). États et oui / non : cochez une ou plusieurs valeurs de la liste ;
  textes : valeurs séparées par « ; ». Avec plusieurs conditions, **Combinaison** : toutes, ou au
  moins une. Chaque condition dit si elle est remplie maintenant ; une donnée absente ne remplit
  pas sa condition. Exemple : une jauge de boucliers qui n'apparaît que sous 30 %. Une condition
  n'affiche ou ne masque que le widget, jamais une action du jeu, et un widget masqué n'a rien à
  cliquer. Pour éviter le clignotement autour d'une limite, il faut 0,5 s pour apparaître et 1,5 s
  pour disparaître.
  Masqué, il laisse sa place vide. Dans l'éditeur, il reste visible avec un badge qui rappelle sa
  condition. Dans l'overlay, les contextes se choisissent pour chaque widget plus haut, et
  **En quantum** et **En atmosphère** s'y ajoutent ;
- le widget **Missile entrant** (écrans et overlay) n'apparaît que pendant l'alerte de missile
  entrant du jeu, en orange (alerte mineure) ou en rouge (majeure), clignotant quand le voyant du
  jeu clignote. Il ne donne ni nombre de missiles ni distance : le jeu ne les envoie pas. Dans les
  éditeurs, il reste visible avec le badge « Pendant une alerte missile ». Ce signal reste à
  confirmer en jeu ;
- le widget **Session** affiche sur une ligne la shard, l'heure du PC, l'heure de l'univers, le
  ping, les FPS du PC et du serveur, et la VRAM (mémoire vidéo du jeu seul sur le budget que lui
  donne le pilote graphique, orange à 85 %, rouge à 95 %) : cochez dans sa fenêtre ce qu'il montre, les flèches
  changent l'ordre. Il existe aussi pour l'overlay. Le widget **Valeur** peut montrer la shard,
  l'heure du PC ou l'heure de l'univers seule. Shard, ping et FPS demandent « Game Telemetry Debug
  Info » dans le jeu ; sans elle, ils affichent « — » et l'info-bulle le rappelle ;
- **Exporter** enregistre l'écran dans un fichier JSON à partager ; **Importer** en charge un, après
  vérification stricte. Le format est décrit dans [format-ecran.md](format-ecran.md).

## Overlay en jeu

L'overlay affiche des widgets du tableau de bord **par-dessus le jeu**, sur l'écran de Star Citizen.

- **Mode fenêtré sans bordure obligatoire** : dans les options graphiques du jeu, choisissez
  « Fenêtré sans bordure ». Aucune fenêtre ne peut s'afficher par-dessus un jeu en plein écran
  exclusif.
- **Lecture seule** : l'overlay n'a aucun bouton et ne déclenche aucune action du jeu. Les clics le
  traversent et vont au jeu.
- **Rien n'est injecté dans le jeu** : c'est une fenêtre séparée, transparente, toujours au premier
  plan (Microsoft WebView2), compatible avec Easy Anti-Cheat.
- Il n'apparaît que quand le jeu est ouvert et au premier plan, et disparaît pendant un Alt+Tab.
- **Fond des widgets** (onglet Overlay en jeu) : décochez-le pour des widgets sans fond ni bordure,
  posés directement sur le jeu. Chaque widget peut faire autrement, dans sa fenêtre (onglet **Apparence**)
  (« Comme le réglage général », « Affiché », « Sans fond »). Une ombre légère garde le texte lisible.
- Il ne s'affiche pas au menu principal ni pendant les écrans de chargement : il revient seul une
  fois en jeu. Le mode édition (`Ctrl+Shift+F11`) montre quand même les widgets, pour les placer.

**Tout se règle dans le tableau de bord** : menu ☰, **Éditeur**, onglet **Overlay en jeu** (ou menu
de l'icône, **Modifier l'overlay…**) :

- **Afficher l'overlay sur le jeu** : l'active ou le désactive, et ce choix est gardé au prochain
  démarrage ;
- **Ajouter un widget** depuis la palette (les widgets à boutons n'y sont pas) ; le placer et le
  redimensionner à la souris sur l'aperçu de l'écran du jeu ;
- pour chaque widget, avec son crayon : position et taille en %, **opacité**, **échelle du
  contenu**, **contextes** (à pied, pilote, équipage, opérateur ; aucun coché : toujours affiché),
  titre, données, dans la même fenêtre que pour les écrans. À gauche, **Widgets de l'overlay**
  liste les widgets pour en choisir un ;
- **Aperçu** : choisit le contexte montré ; les widgets des autres contextes sont estompés ;
- **Enregistrer** : l'overlay du jeu se met à jour en quelques secondes ;
- **Exporter** / **Importer** un overlay en JSON, **Revenir à l'overlay par défaut** : la courbe du
  solde en bas à droite, boucliers, coque et carburants en haut (vol et minage), la ligne Session
  en haut avec les temps de jeu, l'alerte missile entrant à côté, les jauges du saut quantique
  (distance et arrivée) à droite pendant un saut, la réserve de boost à droite pendant un boost, la
  température extérieure et la gravité en bas ; sans cadre, sauf l'alerte missile ;
- **Raccourcis** : cliquez sur un raccourci puis tapez la combinaison. Par défaut :

  | Raccourci | Effet |
  | --- | --- |
  | `Ctrl+Shift+F10` | Afficher ou masquer l'overlay |
  | `Ctrl+Shift+F11` | Mode édition : déplacez et redimensionnez les widgets directement sur le jeu, puis le même raccourci enregistre et rend la souris au jeu |

  Les raccourcis ne font qu'afficher, masquer ou déplacer l'overlay : rien n'est envoyé au jeu.
- **Impact sur les FPS** : **Mesurer** compare les FPS du jeu sans puis avec l'overlay, trois fois.
  Restez immobile en jeu pendant la mesure, avec « Game Telemetry Debug Info » activé.

L'overlay a besoin du runtime Microsoft WebView2, présent sur Windows 10 et 11 à jour.

## Réglages

![Page Réglages](captures/reglages-1920x1080.png)

Menu du bandeau (icône ☰ en haut à droite), **Réglages** :

- **Langue** : français, anglais, espagnol, portugais, allemand ou italien ; « Automatique » prend
  celle du navigateur (le français si elle n'en fait pas partie). Appliquée tout de suite, sur le PC
  comme sur la tablette, et au menu de l'icône près de l'heure ;
- **Port du tableau de bord** (2943 par défaut) et **Ouvrir au réseau local** : appliqués en cliquant
  **Redémarrer le pont** après **Enregistrer** ; le tableau de bord suit le nouveau port ;
- **Écran de chaque vue** : « Automatique » prend l'écran prévu pour la vue, sinon celui choisi ;
- **Style** : l'allure de tout le tableau de bord et de l'overlay, avec un aperçu de chacun.
  **Classique** (par défaut), **Glace** (verre gris-bleu, traits cyan, angles coupés, jauges en
  blocs) ou **Ambre** (terminal ambre, cadres doublés, bandeaux inversés, jauges graduées). La
  disposition des écrans ne change pas, mais chaque widget, bouton, voyant, onglet et champ est
  redessiné dans le style ; une valeur en alerte a aussi un signe (▲, ◆) dans Glace et
  Ambre. L'overlay peut avoir son propre style (éditeur de l'overlay), dessiné en version allégée ;
  **Style selon le constructeur du vaisseau** (désactivé par défaut) associe un style à chaque
  constructeur de votre liste, à pied le style choisi revient ; un écran peut aussi avoir le sien
  (éditeur, **Thème de l'écran**) ; les couleurs déjà réglées sur un
  écran restent prioritaires. Enregistré à chaque choix ;
- **Liens** : les sites ouverts dans un nouvel onglet depuis les Paramètres ⚙ (RSI, Spectrum, Erkul,
  UEX, SC Trade Tools par défaut) ; ajoutez, renommez, déplacez ou retirez-les (adresses https://) ;
- **Temps de jeu** : vos heures déjà jouées, ajoutées au temps total (par exemple 120,5). Ces heures saisies sont celles d'avant le premier journal du jeu : elles s'ajoutent au total et la synchronisation ne les change jamais. Le bouton **Tout relire depuis les journaux du jeu** montre d'abord le total avant et après, puis relit tous les journaux présents après confirmation : un fichier supprimé ne compte plus, le temps mesuré et les heures saisies sont gardés. Deux boutons séparés remettent le **total** à zéro ou effacent l'**historique** des sessions. Après une remise à zéro du total, seules les parties jouées ensuite sont ajoutées depuis les journaux. Chacun dit ce qu'il efface et demande une confirmation, car l'effacement ne peut pas être annulé. En mode démo ou en relecture, rien n'est enregistré ;
- **Passphrase de télémétrie** : seulement si le pont ne la trouve pas.

Les options de la ligne de commande (`--port`, `--lan`…, voir le README) passent avant ces réglages.

L'icône ⚙ du bandeau ouvre les **Paramètres** rapides : le réseau local s'y ouvre ou s'y ferme
(le pont redémarre), avec un lien vers cette page. Les réglages ne se changent que depuis le PC où
tourne StarDashboard : sur une tablette, ils sont visibles mais grisés, sauf la **langue**, qui se
choisit aussi depuis la tablette.

**Mes données** : le bouton **Exporter mes données** enregistre un seul fichier
`stardashboard-data-AAAA-MM-JJ.json` avec vos écrans et leurs widgets, l'overlay, les réglages
(langue, liens, raccourcis, écran de chaque vue, style, port et réseau local) et le temps de jeu avec
l'historique des sessions. La passphrase, les journaux et les chemins de votre PC n'y sont jamais.
L'export ne se fait que depuis le PC où tourne StarDashboard, pas depuis une tablette. Le choix de
vue fait à la main est propre à chaque navigateur et n'est pas exporté.

Le bouton **Importer mes données** lit un fichier fait par l'export (sur ce PC ou un autre) et
montre d'abord ce qui changera, sans rien écrire : écrans ajoutés, remplacés et ceux qui n'existent
que sur ce PC (gardés), overlay, réglages, sessions et heures. Des cases choisissent ce qu'on
importe, puis **Importer** confirme.

- Écrans, overlay et réglages : ceux du fichier remplacent ceux du PC. Le port, le réseau local et
  la passphrase ne sont jamais importés.
- Temps de jeu : les heures sont seulement ajoutées. Une session déjà connue n'est pas comptée deux
  fois, et importer deux fois le même fichier ne change rien. Si les heures déjà jouées saisies à la
  main diffèrent, l'aperçu demande laquelle garder. Après une remise à zéro du total, les sessions
  plus anciennes du fichier ne sont ajoutées que si vous cochez la case.
- Un fichier d'une version plus récente de StarDashboard est refusé ; les champs inconnus sont
  ignorés et signalés.

Avant l'import, l'état actuel est sauvegardé dans `%APPDATA%\StarDashboard\backups`. **Annuler le
dernier import** le remet. L'import ne se fait que depuis le PC où tourne StarDashboard.

### Assistant IA (MCP)

Un assistant IA (client MCP) peut configurer pour vous les écrans, l'écran de chaque vue et
l'overlay. Désactivé par défaut : cochez **Activer l'assistant de configuration**, puis copiez la
configuration affichée dans votre client MCP. L'assistant ne voit aucune donnée du jeu et ne peut
déclencher aucune action ; les boutons qu'il ajoute sont signalés dans le journal, et **Annuler la
dernière modification de l'assistant** la défait (avec confirmation si vous avez modifié la même
chose depuis). Ce qu'il lit part chez le fournisseur de l'IA. Tout est expliqué dans
[Assistant de configuration](assistant-mcp.md).

## Tablette ou autre PC

Activez **Réseau local** (Paramètres ⚙ du bandeau, menu de l'icône ou page Réglages), acceptez l'avertissement et autorisez le
pare-feu Windows sur les **réseaux privés** quand il le demande. L'adresse à ouvrir sur l'autre
appareil, `http://<adresse IP du PC>:2943/`, s'affiche avec un QR code dans les Paramètres ⚙ et dans
la page Réglages ; le menu de l'icône près de l'heure la montre aussi et la copie d'un clic.

![Paramètres avec le réseau local ouvert](captures/parametres-1920x1080.png)

Tout appareil du réseau peut alors lire votre télémétrie et cliquer sur les boutons d'action : ne le
faites que chez vous, sur un réseau de confiance (détails dans [securite-reseau.md](securite-reseau.md)).

Sur une petite fenêtre (tablette : moins de 1280 px de large ou moins de 900 px de haut), tout le
tableau de bord est dessiné plus petit, pour garder la disposition des écrans : il tient dans la
fenêtre sans défilement et sans couper de widget. La page **champs** (`#/debug`) affiche la taille de
la fenêtre telle que le navigateur la voit ; le pont la note aussi dans ses journaux.

## Confidentialité et contact

StarDashboard ne collecte, n'envoie ni ne stocke aucune donnée hors de votre PC : détails dans
[confidentialite.md](confidentialite.md).

- Question, bug, idée : les *Issues* du dépôt GitHub du projet.
- Faille de sécurité ou question de confidentialité : le signalement privé de GitHub, décrit dans
  `SECURITY.fr.md`.

## En cas de problème

| Symptôme | Que faire |
| --- | --- |
| « En attente du pont local » | Le pont ne tourne pas : lancez `sd-bridge.exe`. |
| Icône orange, « en attente du jeu » | Lancez le jeu et vérifiez **Game Telemetry : Yes**. |
| « Passphrase introuvable » ou « refusée » | Copiez la passphrase depuis les options du jeu dans le tableau de bord. |
| Boutons grisés | Activez **Game Telemetry Actions** dans le jeu. |
| Ping et images par seconde absents | Activez **Game Telemetry Debug Info**. |
| Le port 2943 est déjà pris | Changez le port dans Réglages, ou lancez `sd-bridge.exe --port 2950`. |

Les journaux (menu de l'icône, **Ouvrir les journaux**) disent ce que fait le pont. Ils ne contiennent
jamais la passphrase ; relisez-les quand même avant de les partager (ils peuvent nommer votre
personnage ou votre position).
