# Overlay en jeu : étude de faisabilité et prototype

Lot 9, ticket 454. Décisions de Kilian (21/12/2026) :
- le jeu tourne en fenêtré sans bordure ;
- l'overlay s'affiche uniquement sur l'écran du jeu ;
- il est en lecture seule, sans aucun bouton.

## Principe

L'overlay est une **fenêtre séparée** posée par-dessus Star Citizen. Rien n'est injecté dans le
processus du jeu : pas de DLL, pas de hook DirectX, pas de lecture de sa mémoire. Easy Anti-Cheat
n'a donc rien à voir.

La fenêtre a les propriétés suivantes :

| Propriété | Comment |
| --- | --- |
| Transparente, sans bordure | fenêtre tao `with_transparent`, WebView2 au fond transparent |
| Toujours au premier plan | `WS_EX_TOPMOST`, réaffirmé toutes les 2 s |
| Laisse passer les clics | `WS_EX_LAYERED` + `WS_EX_TRANSPARENT` (`set_ignore_cursor_events`) |
| Ne prend jamais le focus | `WS_EX_NOACTIVATE`, affichage par `SW_SHOWNOACTIVATE` |
| Absente de la barre des tâches et d'Alt-Tab | `WS_EX_TOOLWINDOW`, sans `WS_EX_APPWINDOW` |
| Sur l'écran du jeu | fenêtre visible titrée « Star Citizen » (le jeu ajoute une espace à la fin du titre ; `EnumWindows`), puis `MonitorFromWindow` ; suivi toutes les 2 s, écran principal sans le jeu |

Elle affiche la page `#/overlay` du pont local (`127.0.0.1`), qui reçoit les données par le même
WebSocket que le tableau de bord. Les widgets Svelte existants sont réutilisés tels quels. Les
widgets à boutons sont exclus, et le port d'actions de la page refuse tout : l'overlay ne déclenche
jamais d'action du jeu.

**Limite.** En plein écran exclusif, aucune fenêtre externe ne s'affiche par-dessus le jeu. Le mode
fenêtré sans bordure est obligatoire. Ce sera écrit dans le guide (ticket 462).

## Choix de la technologie

| Option | Pour | Contre |
| --- | --- | --- |
| **tao + wry dans le pont** (retenue) | Briques de Tauri, éprouvées pour les fenêtres transparentes et click-through ; réutilise WebView2, déjà présent sur Windows 10 et 11 ; un seul exe ; les widgets Svelte servent tels quels | +0,6 Mo d'exe ; WebView2 coûte de la mémoire |
| Tauri complet | Même rendu | Impose sa structure d'application (configuration, bundler, IPC) à un pont déjà construit sur axum et tray-icon ; beaucoup plus lourd pour une seule fenêtre |
| Win32 + WebView2 direct (webview2-com) | Contrôle total | Beaucoup de code COM non sûr à écrire et à maintenir pour refaire ce que wry fait déjà |
| Rendu natif (Direct2D, egui…) | Le plus léger | Il faudrait réécrire chaque widget : on perd l'éditeur, les thèmes et les six langues |

Retenu : `tao` 0.38 et `wry` 0.58, sur un thread `overlay` du pont, à côté de l'icône de la zone de
notification. Les licences sont MIT / Apache-2.0 (`cargo deny` est vert). Les données de WebView2
vont dans `%LOCALAPPDATA%\StarDashboard\WebView2`.

## Prototype

- `sd-bridge.exe --overlay` ouvre l'overlay au démarrage ; c'est aussi un réglage du tableau de
  bord (éditeur, onglet « Overlay en jeu », ou menu de l'icône).
- La mesure des FPS est un bouton de l'éditeur de l'overlay, « Impact sur les FPS » (ticket 462 ;
  l'option `--overlay-bench` et les scripts `.cmd` du prototype ont disparu). Elle alterne 3 fois
  l'overlay masqué puis affiché, par phases de 20 à 120 s (30 s par défaut). Elle lit la fréquence d'images du jeu (`game.debug.fps`) chaque seconde,
  sans compter les 5 premières secondes de chaque phase. La moyenne de chaque phase est écrite dans les
  journaux (`overlay bench`), et le résultat (FPS sans, avec, écart) s'affiche dans l'éditeur. La télémétrie
  « Game Telemetry Debug Info » doit être activée dans le jeu.

Le format JSON, l'éditeur, les règles d'affichage et les raccourcis sont arrivés avec les tickets
456 à 460.

## Menu principal et chargements (ticket 472)

Signal retenu : l'état de session de la télémétrie, `game.state` (`GameFrame`, présent dans chaque
trame), que le pont publie en `sd.game_state` : `FRONT_END` (menu principal ou pas de session),
`LOADING` (écran de chargement), `IN_GAME`. L'overlay ne montre ses widgets qu'en `IN_GAME`. Un
changement doit durer 1 s pour compter (pas de clignotement sur une trame isolée), et sans donnée
l'overlay garde son dernier état. Le menu pause (`menu_open`) ne masque pas l'overlay.

Aucun enregistrement du menu principal n'existe dans le dépôt : la valeur `FRONT_END` au menu vient
de la documentation du SDK (`types.proto`) et reste à confirmer en jeu.

## Mesures

Sur le PC de développement (16 threads, écran 3840 × 2160 à 125 %), en mode démo (20 mises à jour
par seconde), overlay affiché :

| Mesure | Valeur |
| --- | --- |
| Processeur, pont + WebView2 (7 processus) | 12 % d'un cœur, soit 0,7 % du PC |
| Mémoire privée, pont + WebView2 | 318 Mo, dont 25 Mo pour le pont |
| Taille de l'exe (release) | 8,9 Mo au lieu de 8,2 Mo |
| Mécanisme du banc (démo, phases de 20 s) | sans 59,9 fps, avec 60,3 fps : les FPS de la démo sont simulés, ce test ne vérifie que le banc |

### Protocole de mesure en jeu (ticket 463)

1. Jeu en fenêtré sans bordure, « Game Telemetry Debug Info » activé, overlay avec sa disposition
   habituelle.
2. Toujours le même lieu et les mêmes réglages graphiques, par exemple debout dans un hangar,
   caméra immobile.
3. Dans l'éditeur de l'overlay, section « Impact sur les FPS » : phases de 60 s, puis **Mesurer**.
   La mesure fait 3 cycles, 60 s sans overlay puis 60 s avec. Les 5 premières secondes de chaque
   phase ne comptent pas, et les FPS sont relevés une fois par seconde.
4. Sans bouger, revenir au jeu (Alt+Tab) : l'overlay ne s'affiche que quand le jeu est au premier
   plan.
5. Relever le résultat : FPS moyen et « 1 % low », sans et avec l'overlay.
6. Pendant une phase avec overlay, relever dans le Gestionnaire des tâches le processeur et la
   mémoire de `sd-bridge.exe` et des processus « Microsoft Edge WebView2 » qui en dépendent.

La mesure est réussie s'il n'y a pas de baisse de FPS mesurable, c'est-à-dire un écart inférieur
au bruit d'une mesure à l'autre (environ 1 à 2 %). Sinon, la piste suivante est de limiter la
fréquence de rafraîchissement de la page de l'overlay. Elle reçoit aujourd'hui les mises à jour du
pont à 20 Hz au plus ; masquée, elle ne dessine plus rien.

| En jeu | Sans overlay | Avec overlay | Écart | 1 % low sans / avec | Processeur, mémoire |
| --- | --- | --- | --- | --- | --- |
| À compléter par Kilian | | | | | |

## Pistes pour la suite

- Limiter la fréquence de rafraîchissement de l'overlay si la mesure en jeu le demande
  (ticket 463).
- Mettre l'overlay en pause quand le jeu n'a pas le premier plan ou n'est pas lancé : fait (ticket 461).

## Essai en jeu (21/12/2026)

Kilian a validé l'affichage en jeu, en fenêtré sans bordure : « ça fonctionne ». Le journal de
l'essai montre `game_found=false`. La fenêtre du jeu s'appelle « Star Citizen » suivi d'une espace,
et le prototype cherchait le titre exact. L'overlay s'est donc placé sur l'écran principal, qui est
aussi celui du jeu. C'est corrigé : le titre est comparé sans les espaces de fin. La mesure des FPS
en jeu n'a pas encore été faite.

## Raccourcis globaux (ticket 460)

Deux raccourcis marchent pendant le jeu. On les choisit dans l'éditeur, onglet « Overlay en jeu », section « Raccourcis » : un clic sur le raccourci, puis la combinaison au clavier.

| Raccourci | Par défaut | Effet |
| --- | --- | --- |
| Afficher / masquer | `Ctrl+Shift+F10` | Affiche ou masque l'overlay. Le choix est gardé au prochain démarrage. |
| Mode édition | `Ctrl+Shift+F11` | L'overlay prend la souris : les widgets se déplacent et se redimensionnent directement sur le jeu. Un second appui enregistre la disposition et rend la souris au jeu. |

- **Fonctionnement** : Windows `RegisterHotKey`, sur un fil dédié du pont. Windows prévient le pont seulement quand l'une de ses deux combinaisons est pressée. Le pont ne lit jamais les autres touches, n'envoie rien au jeu et ne déclenche aucune action du jeu.
- **Combinaisons acceptées** : Ctrl, Alt, Maj ou Win, suivis d'une lettre, d'un chiffre, de F1 à F24, d'une touche du pavé numérique, d'Inser, Suppr, Début, Fin, Page préc. ou Page suiv. Sans modificateur, seules F13 à F24, Pause et Arrêt défil sont acceptées.
- **Conflits** :
  - les deux raccourcis ne peuvent pas être identiques ;
  - une combinaison déjà prise par une autre application est refusée par Windows, et l'éditeur l'indique sous le raccourci ;
  - « Raccourcis par défaut » rétablit les valeurs d'origine.

## Écran du jeu et mise à l'échelle (ticket 461)

- **Écran** : l'overlay couvre l'écran de la fenêtre Star Citizen (`MonitorFromWindow`). Il suit la fenêtre si elle passe sur un autre écran ou si sa taille change. La fenêtre du jeu est vérifiée toutes les 500 ms ; tant qu'elle n'est pas ouverte, elle est recherchée toutes les 2 s.
- **Affichage** : l'overlay n'est à l'écran que si le joueur l'a activé et que le jeu est ouvert, au premier plan et pas réduit. Il disparaît pendant un Alt+Tab et quand le jeu est fermé, puis revient de lui-même. En mode édition, il reste affiché. Masqué, il n'est plus dessiné du tout : il ne coûte rien.
- **Mise à l'échelle Windows** : le processus est « Per-Monitor DPI aware v2 » (réglé par tao). La fenêtre prend donc la taille de l'écran en pixels physiques. La page est dessinée comme sur un écran de 1920 px de large, puis agrandie à la largeur de l'écran en pixels CSS. Les positions sont en % : la disposition est la même à toute résolution et à toute échelle.

Sur un écran 1920 × 1080, le widget Vitaux par défaut commence à 1 536 px physiques du bord gauche, à 100 %, 125 % et 150 % :

| 100 % | 125 % | 150 % |
| --- | --- | --- |
| ![Overlay à 100 %](captures/overlay/overlay-dpi-100.png) | ![Overlay à 125 %](captures/overlay/overlay-dpi-125.png) | ![Overlay à 150 %](captures/overlay/overlay-dpi-150.png) |
