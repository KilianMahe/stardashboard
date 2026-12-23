# Données et actions

> Document généré depuis le catalogue de StarDashboard (catalogue de champs du SDK Star Citizen, tag sc-5.0.4, et champs ajoutés par le pont) : ne pas le modifier à la main. `pnpm docs:data` (dossier `web`) le refait ; un test échoue s'il n'est plus à jour.

Les **données** sont les valeurs que les widgets peuvent afficher. Dans l'éditeur, elles sont rangées par thème comme ici, et la recherche porte sur le nom traduit, le nom anglais, l'identifiant et l'unité, sans tenir compte des accents.

**À confirmer** : sens ou unité pas encore vérifiés en jeu.

## Données

### Vol

| Nom | Nom anglais | Identifiant | Unité | Type | Action liée | Description |
| --- | --- | --- | --- | --- | --- | --- |
| Altitude | Altitude | `alt` | m | nombre |  | Altitude au-dessus du niveau de la mer, seulement près d'une planète. |
| Altitude radar | Radar Altitude | `radar_alt` | m | nombre |  | Hauteur au-dessus du sol juste en dessous. |
| Boost enclenché | Boost Engaged | `boost_engaged` |  | oui / non |  | Le pilote utilise la postcombustion. |
| Cap | Heading | `heading` | ° | nombre |  | Cap au compas, de 0 à 360°. |
| Carburant hydrogène | Hydrogen Fuel | `h2_fuel` | % | proportion |  | Niveau de carburant hydrogène. |
| Densité atmosphérique | Atmospheric Density | `atmo_density` | kg/m³ | nombre |  | Densité de l'atmosphère à la position du vaisseau. |
| Facteur de charge (G) | G-Force | `g_current` | G | nombre |  | Facteur de charge actuel. |
| Facteur de charge max atteint | Peak G-Force | `g_max` | G | nombre |  | Facteur de charge maximal atteint (pic), pas une limite : le G-mètre le marque sur son échelle de −10 à +10 G. Le schéma du SDK parle de « valeur maximale possible », mais le jeu donne le pic atteint. |
| Posé | Landed | `is_landed` |  | oui / non |  | Le véhicule est posé sur une surface. |
| Propulseurs VTOL | VTOL Thrusters | `vtol` |  | état (RETRACTED, DEPLOYING, DEPLOYED, RETRACTING) | `v_vtol_toggle` | Position des propulseurs VTOL. |
| Puissance du boost | Boost Output | `boost_output` | % | proportion |  | Poussée du boost seul, en % (le jeu envoie 0 à 1). |
| Réserve de boost | Boost Reserves | `boost_reserves` | % | proportion |  | Réserve de boost restante, en % (le jeu envoie 0 à 1). |
| Réserve de boost critique | Boost Reserves Critical | `boost_critical` |  | oui / non |  | Réserve sous le seuil critique : le boost se coupe et ne repart qu'une fois rechargé. |
| Train d'atterrissage | Landing Gear | `gear` |  | état (RETRACTED, DEPLOYING, DEPLOYED, RETRACTING) | `v_toggle_landing_system` | État du train d'atterrissage (rentré, en sortie, sorti…). |
| Transformation | Transformation | `transformation` |  | état (RETRACTED, DEPLOYING, DEPLOYED, RETRACTING) | `v_transform_deploy` / `v_transform_retract` | État de transformation du véhicule (changement de configuration). |
| Vitesse | Speed | `speed` | km/h | nombre |  | Vitesse actuelle (le jeu la donne en m/s, affichée en km/h). |
| Vitesse verticale | Vertical Speed | `vsi` | m/s | nombre |  | Vitesse de montée (positive) ou de descente (négative). |

### Assistances de vol (IFCS)

| Nom | Nom anglais | Identifiant | Unité | Type | Action liée | Description |
| --- | --- | --- | --- | --- | --- | --- |
| Assistance de proximité | Proximity Assist | `ifcs_prox_assist` |  | absent / inactif / actif | `v_ifcs_proximity_assist_toggle` | Ralentit le vaisseau quand une collision est possible. |
| Assistance de proximité (atterrissage) | Proximity Assist (Landing) | `ifcs_prox_assist_landing` |  | absent / inactif / actif |  | Assistance de proximité réglée pour l'atterrissage ; aucune action du jeu ne la bascule ici. |
| Assistance de stabilité | Stability Assist | `ifcs_stability` |  | absent / inactif / actif | `v_ifcs_stability_toggle` | L'IFCS stabilise les vitesses. |
| Cœur de l'IFCS | IFCS Core | `ifcs_core` |  | absent / inactif / actif | `v_ifcs_core_toggle` | Fonctions de base de l'IFCS (stabilisation en rotation…). |
| Compensation de gravité | Gravity Compensation | `ifcs_gravity_comp` |  | absent / inactif / actif | `v_ifcs_gravity_compensation_toggle` | Les propulseurs compensent la gravité. |
| Compensation du vent | Wind Compensation | `ifcs_wind_comp` |  | absent / inactif / actif | `v_ifcs_wind_compensation_toggle` | Les propulseurs compensent le vent. |
| Comportement de commande | Command Behaviour | `ifcs_command_behaviour` |  | absent / inactif / actif | `v_ifcs_command_toggle` | Les gouvernes s'ajustent pour garder l'attitude stable. |
| Frein spatial avec boost | Spacebrake Engages Boost | `ifcs_spacebrake_boost` |  | oui / non |  | Le frein spatial enclenche aussi la postcombustion. |
| G-Safe | G-Safe | `ifcs_g_safe` |  | absent / inactif / actif | `v_ifcs_toggle_gforce_safety` | Limite les manœuvres pour éviter le voile noir ou rouge. |
| G-Safe coupé par le boost | G-Safe Disabled By Boost | `ifcs_g_safe_boost_off` |  | oui / non |  | Le G-Safe se coupe pendant le boost. |
| Limiteur de vitesse | Speed Limiter | `ifcs_speed_limiter` |  | absent / inactif / actif | `v_ifcs_speed_limiter_toggle` | Plafonne la vitesse à la limite choisie par le pilote. |
| Précision du manche (ESP) | Enhanced Stick Precision | `ifcs_esp` |  | absent / inactif / actif | `v_ifcs_toggle_esp` | L'IFCS aide à rester sur la cible en combat. |
| Régulateur de vitesse | Cruise Control | `ifcs_cruise` |  | absent / inactif / actif | `v_ifcs_throttle_swap_mode` | Garde la vitesse actuelle sans maintenir les gaz. |
| Vol découplé | Decoupled Flight Mode | `ifcs_coupled` |  | absent / inactif / actif | `v_ifcs_vector_decoupling_toggle` | Vol couplé ou découplé. Couplé : l'IFCS gère la poussée pour tenir la vitesse voulue ; découplé : la poussée suit directement les commandes. |

### Voyage quantique

| Nom | Nom anglais | Identifiant | Unité | Type | Action liée | Description |
| --- | --- | --- | --- | --- | --- | --- |
| Arrivée quantique dans | Quantum Arrival In | `qt_eta` | s | nombre |  | Temps avant l'arrivée, seulement pendant le voyage. |
| Calibrage quantique | Quantum Calibration | `qt_calib` | % | proportion |  | Calibrage vers la destination. |
| Carburant quantique | Quantum Fuel | `qt_fuel` | % | proportion |  | Niveau de carburant quantique ; absent quand le véhicule n'en a pas. |
| Charge du moteur quantique | Quantum Spool | `qt_spool` | % | proportion |  | Charge du moteur quantique. |
| Destination quantique | Quantum Destination | `qt_dest` |  | texte |  | Nom de la destination, tel que le joueur le voit. |
| Distance quantique restante | Quantum Distance Left | `qt_dist` | m | nombre |  | Distance restante jusqu'à l'arrivée, seulement pendant le voyage. |
| Voyage quantique | Quantum Travel | `qt_state` |  | état (OFF, IDLE, ALIGNING, TRAVELING, COOLDOWN) |  | Étape du voyage quantique (au repos, charge, calibrage, en voyage…). |

### Vaisseau

| Nom | Nom anglais | Identifiant | Unité | Type | Action liée | Description |
| --- | --- | --- | --- | --- | --- | --- |
| Classe du véhicule | Vehicle Class | `veh_class` |  | texte |  | Nom interne de la classe du véhicule. |
| Constructeur | Manufacturer | `veh_manufacturer` |  | texte |  | Constructeur du véhicule ; vide s'il n'y en a pas. |
| Feux extérieurs | Exterior Lights | `lights` |  | oui / non | `v_lights` | Feux extérieurs allumés. |
| Mode principal | Master Mode | `master_mode` |  | état (NAVIGATION, SCM, STEALTH) |  | Mode principal du vaisseau (NAV, SCM…). |
| Mode principal prêt | Master Mode Spooled | `master_spooled` |  | oui / non |  | Faux tant que le vaisseau passe encore dans le mode choisi. |
| Nom du véhicule | Vehicle Name | `veh_name` |  | texte |  | Nom affiché du véhicule. |
| Portes | Doors | `doors_open` |  | état (OPENED, CLOSED) | `v_toggle_all_doors` | Portes du véhicule ouvertes ou fermées. |
| Type de véhicule | Vehicle Type | `veh_type` |  | état (SPACESHIP, GROUND, GRAVLEV, BOAT) |  | Type : vaisseau, terrestre, gravlev, bateau. |
| Verrouillage des portes | Door Locks | `doors_lock` |  | état (UNLOCKED, LOCKED) | `v_toggle_all_doorlocks` | Portes du véhicule verrouillées ou non. |

### Coque et boucliers

| Nom | Nom anglais | Identifiant | Unité | Type | Action liée | Description |
| --- | --- | --- | --- | --- | --- | --- |
| Bouclier arrière | Back Shield | `shield_back` | % | proportion |  | Bouclier arrière ; sans donnée si le vaisseau n'a pas cette face. |
| Bouclier avant | Front Shield | `shield_front` | % | proportion |  | Bouclier avant ; sans donnée si le vaisseau n'a pas cette face. |
| Bouclier droit | Right Shield | `shield_right` | % | proportion |  | Bouclier droit ; sans donnée si le vaisseau n'a pas cette face. |
| Bouclier gauche | Left Shield | `shield_left` | % | proportion |  | Bouclier gauche ; sans donnée si le vaisseau n'a pas cette face. |
| État de la coque | Hull Health | `hull` | % | proportion |  | Santé globale du vaisseau (1 = intact). |
| Niveau des boucliers | Shield Level | `shields` | % | proportion |  | Niveau global des boucliers. |

### Alimentation

| Nom | Nom anglais | Identifiant | Unité | Type | Action liée | Description |
| --- | --- | --- | --- | --- | --- | --- |
| Alimentation des armes | Weapons Power | `pwr_weapons` |  | oui / non | `v_power_toggle_weapons` | Armes alimentées. |
| Capteurs | Sensors | `pwr_sensors` |  | oui / non |  | Radar et capteurs alimentés. |
| Émetteurs de boucliers | Shield Emitters | `pwr_shield_emitters` |  | oui / non |  | Émetteurs de boucliers alimentés. |
| Générateurs | Powerplants | `pwr_plants` |  | oui / non |  | Générateurs (réacteurs) alimentés. |
| Générateurs de boucliers | Shield Generators | `pwr_shields` |  | oui / non | `v_power_toggle_shields` | Générateurs de boucliers alimentés. |
| Générateurs de gravité | Gravity Generators | `pwr_gravity_gen` |  | oui / non |  | Générateurs de gravité alimentés. |
| Moteurs | Engines | `pwr_engines` |  | oui / non | `v_power_toggle_thrusters` | Moteurs principaux alimentés. |
| Refroidisseurs | Coolers | `pwr_coolers` |  | oui / non |  | Refroidisseurs alimentés. |
| Support de vie | Life Support | `pwr_life_support` |  | oui / non |  | Support de vie alimenté. |
| Tous les systèmes alimentés | All Power Systems | `pwr_all` |  | oui / non | `v_power_toggle` | Calcul du SDK : à on seulement quand les 9 groupes d'alimentation le sont. Un seul groupe éteint, par exemple le générateur de gravité, suffit à le garder à off, même vaisseau en marche. L'interrupteur « Énergie » affiche donc un état déduit : allumé dès qu'un groupe est alimenté, comme le widget Alimentation. (à confirmer) |

### Voyants d'alerte

| Nom | Nom anglais | Identifiant | Unité | Type | Action liée | Description |
| --- | --- | --- | --- | --- | --- | --- |
| Voyant alimentation | Power Annunciator | `ann_pwr` |  | état (NOMINAL, OFF, MINOR_FLASHING, MINOR_ON, MAJOR_FLASHING, MAJOR_ON) |  | Voyant du système d'alimentation (normal, éteint, alerte mineure ou majeure, fixe ou clignotante). |
| Voyant armes | Weapons Annunciator | `ann_wpn` |  | état (NOMINAL, OFF, MINOR_FLASHING, MINOR_ON, MAJOR_FLASHING, MAJOR_ON) |  | Voyant du système d'armes. |
| Voyant boucliers | Shields Annunciator | `ann_shld` |  | état (NOMINAL, OFF, MINOR_FLASHING, MINOR_ON, MAJOR_FLASHING, MAJOR_ON) |  | Voyant des boucliers. |
| Voyant impact | Hit Annunciator | `ann_hit` |  | état (NOMINAL, OFF, MINOR_FLASHING, MINOR_ON, MAJOR_FLASHING, MAJOR_ON) |  | Impact de projectile reçu. |
| Voyant missile | Missile Annunciator | `ann_misl` |  | état (NOMINAL, OFF, MINOR_FLASHING, MINOR_ON, MAJOR_FLASHING, MAJOR_ON) |  | Alerte de missile entrant. Ni nombre ni distance. |
| Voyant moteur quantique | Quantum Drive Annunciator | `ann_qdrv` |  | état (NOMINAL, OFF, MINOR_FLASHING, MINOR_ON, MAJOR_FLASHING, MAJOR_ON) |  | Voyant du moteur quantique. |
| Voyant propulseurs | Thrusters Annunciator | `ann_thr` |  | état (NOMINAL, OFF, MINOR_FLASHING, MINOR_ON, MAJOR_FLASHING, MAJOR_ON) |  | Voyant des propulseurs. |
| Voyant proximité | Proximity Annunciator | `ann_prox` |  | état (NOMINAL, OFF, MINOR_FLASHING, MINOR_ON, MAJOR_FLASHING, MAJOR_ON) |  | Alerte de proximité. |
| Voyant radar | Radar Annunciator | `ann_radr` |  | état (NOMINAL, OFF, MINOR_FLASHING, MINOR_ON, MAJOR_FLASHING, MAJOR_ON) |  | Voyant radar et capteurs. |
| Voyant refroidissement | Cooling Annunciator | `ann_cool` |  | état (NOMINAL, OFF, MINOR_FLASHING, MINOR_ON, MAJOR_FLASHING, MAJOR_ON) |  | Voyant du refroidissement. |

### Armes

| Nom | Nom anglais | Identifiant | Unité | Type | Action liée | Description |
| --- | --- | --- | --- | --- | --- | --- |
| Armes installées | Weapons Installed | `wpn_total_count` |  | nombre entier |  | Nombre d'armes installées. |
| Armes prêtes à tirer | Weapons Ready To Fire | `wpn_ready_count` |  | nombre entier |  | Nombre d'armes prêtes à tirer. |
| Brouilleurs restants | Noise Charges | `wpn_noise` |  | nombre entier |  | Charges de brouillage (contre les missiles radar). |
| Cardans des armes | Weapon Gimbals | `wpn_gimbal` |  | oui / non | `v_weapon_gimbals_state_toggle` | Cardans bloqués : armes fixes vers l'avant, la visée suit le nez. |
| Groupe d'armes actif | Active Weapon Preset | `wpn_preset_name` |  | texte |  | Nom du groupe d'armes actif. |
| Interface des armes agrandie | Magnified Weapon UI | `wpn_magnified` |  | oui / non | `v_weapon_ui_scale_toggle` | Interface des armes agrandie. |
| Leurres restants | Decoy Charges | `wpn_decoys` |  | nombre entier |  | Charges de leurres (contre les missiles infrarouges). |
| Lignes de visée de précision | Precision Aiming Lines | `wpn_prec_lines` |  | oui / non | `v_weapon_pip_prec_line_toggle` | Lignes de visée de précision sur le HUD. |
| Mode pip unique | Single Pip Mode | `wpn_single_pip` |  | oui / non | `v_weapon_pip_combination_type_toggle` | Un seul indicateur de visée pour toutes les armes. |
| Pips de retard | Lag Pips | `wpn_lag_pip` |  | oui / non | `v_weapon_pip_toggle_lead_lag` | Indicateurs de visée tenant compte de la vitesse de la cible. |
| Pips en fondu | Fading Pips | `wpn_pip_fade` |  | oui / non | `v_weapon_pip_fade_toggle` | Indicateurs qui s'estompent selon la probabilité de toucher. |
| Tir décalé | Staggered Fire | `wpn_stagger` |  | oui / non | `v_weapon_staggered_fire_toggle` | Les armes d'un groupe tirent l'une après l'autre. |

### Affichage et vision

| Nom | Nom anglais | Identifiant | Unité | Type | Action liée | Description |
| --- | --- | --- | --- | --- | --- | --- |
| Amplification de lumière | Light Amplification | `light_amp` |  | oui / non | `v_light_amplification_toggle` | Amplification de lumière de la tourelle si elle existe, sinon du cockpit. |
| Amplification de lumière de la tourelle | Turret Light Amplification | `turret_light_amp` |  | oui / non |  | Vision nocturne sur la verrière de la tourelle. |
| Amplification de lumière du cockpit | Cockpit Light Amplification | `flight_light_amp` |  | oui / non |  | Vision nocturne sur la verrière et les vitres du cockpit. |
| Étiquettes du HUD avancé | Advanced HUD Labels | `hud_labels` |  | oui / non |  | Étiquettes de cibles et de points de passage en plus sur le HUD. |
| HUD avancé (NAV) | Advanced HUD (NAV) | `hud_adv_nav` |  | oui / non |  | Éléments du HUD avancé en mode NAV. |
| HUD avancé (SCM) | Advanced HUD (SCM) | `hud_adv_scm` |  | oui / non |  | Éléments du HUD avancé en mode SCM. |
| Prédiction de trajectoire | Course Prediction | `course_prediction` |  | oui / non |  | Trajectoire prévue sur le HUD (grands vaisseaux seulement). |

### Santé

| Nom | Nom anglais | Identifiant | Unité | Type | Action liée | Description |
| --- | --- | --- | --- | --- | --- | --- |
| Faim | Hunger | `hunger` |  | jauge |  | Satiété, de 0 à 100 (100 : rassasié). Baisse avec le temps, remonte en mangeant ; alerte quand elle est basse (30, 15, 5). |
| Fréquence cardiaque | Heart Rate | `heart_rate` | BPM | nombre |  | Battements par minute. |
| Niveau d'intoxication | Intoxication Level | `intoxication` |  | nombre entier |  | 0 sobre, 1 légèrement intoxiqué, 2 intoxiqué, 3 overdose. |
| Oxygène sanguin | Blood Oxygen | `oxygen` | % | jauge |  | Saturation en oxygène du sang. |
| Santé | Health | `health` |  | jauge |  | Santé du personnage. |
| Soif | Thirst | `thirst` |  | jauge |  | Hydratation, de 0 à 100 (100 : désaltéré). Baisse avec le temps, remonte en buvant ; alerte quand elle est basse (30, 15, 5). |
| Température corporelle | Body Temperature | `body_temp` | ° | jauge |  | Température du corps, en degrés Celsius. |

### Joueur et poste

| Nom | Nom anglais | Identifiant | Unité | Type | Action liée | Description |
| --- | --- | --- | --- | --- | --- | --- |
| Déplacement | Locomotion State | `locomotion` |  | état (ON_FOOT, EVA, SEATED) |  | À pied, en EVA ou assis. |
| Mode opérateur | Operator Mode | `operator_mode` |  | état (INACTIVE, FLIGHT, COMBAT, TURRET, MISSILE, SCANNING, MINING, QUANTUM_NAVIGATION, REFUEL, SALVAGE) |  | Mode opérateur du siège (armes, minage, missiles…, seulement assis). |
| Nom du siège | Seat Name | `seat_name` |  | texte |  | Nom du siège occupé (seulement assis). |
| Pseudo du joueur | Player Name | `player_name` |  | texte |  | Pseudo du joueur ; vide tant que le serveur ne l'a pas envoyé. |
| Rôle d'équipage | Crew Role | `crew_role` |  | état (PILOT, GUNNER, CREW) |  | Rôle dans le véhicule (seulement assis). |
| Solde en UEC | UEC Balance | `uec` | aUEC | nombre entier |  | Solde en UEC. |

### Lieu et loi

| Nom | Nom anglais | Identifiant | Unité | Type | Action liée | Description |
| --- | --- | --- | --- | --- | --- | --- |
| CrimeStat | CrimeStat | `crime_stat` |  | nombre entier |  | CrimeStat dans la juridiction actuelle, comme sur le HUD ; 0 sans. |
| Juridiction | Jurisdiction | `jurisdiction` |  | texte |  | Juridiction où se trouve le joueur. |
| Lieu | Location | `location` |  | texte |  | Lieu le plus proche. |
| Système stellaire | Star System | `location_system` |  | texte |  | Système stellaire. |
| Zone d'armistice | Armistice Zone | `armistice_zone` |  | oui / non |  | Le joueur est dans une zone d'armistice. |

### Environnement

| Nom | Nom anglais | Identifiant | Unité | Type | Action liée | Description |
| --- | --- | --- | --- | --- | --- | --- |
| Atmosphère respirable | Breathable Atmosphere | `breathable` |  | oui / non |  | L'air est respirable sans casque. |
| Gravité locale | Local Gravity | `gravity` | G | nombre |  | Gravité locale (1 = gravité terrestre). |
| Pression atmosphérique | Atmospheric Pressure | `pressure` | hPa | nombre |  | Pression autour du joueur, en hPa : le jeu envoie des atmosphères (1 au sol) et écrit des hPa (1013), confirmé en jeu. |
| Radiation ambiante | Ambient Radiation | `ambient_radiation` |  | nombre |  | Exposition aux radiations à la position du joueur ; unité non donnée par le schéma ni par le jeu (0 hors zone irradiée). (à confirmer) |
| Température extérieure | External Temperature | `ext_temp` | °C | nombre |  | Température ressentie hors de la combinaison, en °C. |

### Retour de force

| Nom | Nom anglais | Identifiant | Unité | Type | Action liée | Description |
| --- | --- | --- | --- | --- | --- | --- |
| Amortissement en lacet | Yaw Damping | `ff_ang_z_damp` |  | proportion |  | Amortissement proportionnel à la vitesse du mouvement (0 à 1). |
| Amortissement en roulis | Roll Damping | `ff_ang_y_damp` |  | proportion |  | Amortissement proportionnel à la vitesse du mouvement (0 à 1). |
| Amortissement en tangage | Pitch Damping | `ff_ang_x_damp` |  | proportion |  | Amortissement proportionnel à la vitesse du mouvement (0 à 1). |
| Amortissement latéral | Lateral Damping | `ff_lin_x_damp` |  | proportion |  | Amortissement proportionnel à la vitesse du mouvement (0 à 1). |
| Amortissement longitudinal | Longitudinal Damping | `ff_lin_y_damp` |  | proportion |  | Amortissement proportionnel à la vitesse du mouvement (0 à 1). |
| Amortissement vertical | Vertical Damping | `ff_lin_z_damp` |  | proportion |  | Amortissement proportionnel à la vitesse du mouvement (0 à 1). |
| Recul des armes | Gunfire Recoil | `ff_gunfire` |  | proportion |  | Intensité du recul des armes (0 à 1). |
| Résistance en lacet | Yaw Resistance | `ff_ang_z_res` |  | proportion |  | Force qui s'oppose au mouvement (0 aucune, 1 maximale). |
| Résistance en roulis | Roll Resistance | `ff_ang_y_res` |  | proportion |  | Force qui s'oppose au mouvement (0 aucune, 1 maximale). |
| Résistance en tangage | Pitch Resistance | `ff_ang_x_res` |  | proportion |  | Force qui s'oppose au mouvement (0 aucune, 1 maximale). |
| Résistance latérale | Lateral Resistance | `ff_lin_x_res` |  | proportion |  | Force qui s'oppose au mouvement (0 aucune, 1 maximale). |
| Résistance longitudinale | Longitudinal Resistance | `ff_lin_y_res` |  | proportion |  | Force qui s'oppose au mouvement (0 aucune, 1 maximale). |
| Résistance verticale | Vertical Resistance | `ff_lin_z_res` |  | proportion |  | Force qui s'oppose au mouvement (0 aucune, 1 maximale). |
| Vibreur de manche | Stick Shaker | `ff_stick_shaker` |  | proportion |  | Vibration d'alerte (décrochage proche ou vol dangereux, 0 à 1). |

### Performances et réseau

| Nom | Nom anglais | Identifiant | Unité | Type | Action liée | Description |
| --- | --- | --- | --- | --- | --- | --- |
| Images par seconde | Frame Rate | `fps` | fps | nombre |  | Images par seconde, d'après le temps d'image moyen. |
| Images par seconde du serveur | Server Frame Rate | `server_fps` | fps | nombre |  | Images par seconde moyennes du serveur. |
| Mémoire vidéo du jeu (% du budget) | Game video memory (% of budget) | `sd.vram_percent` | % | nombre |  | La même en % du budget (alerte à 85 et 95 %). |
| Mémoire vidéo du jeu (Go) | Game video memory (GB) | `sd.vram` | Go | jauge |  | Mémoire vidéo du jeu seul, en Go, sur le budget du pilote graphique. |
| Mémoire vidéo utilisée | Video Memory Used | `vram` | MB | nombre entier |  | Mémoire vidéo dédiée utilisée, y compris reléguée en mémoire système, en Mio. |
| Perte de paquets | Packet Loss | `packet_loss` | % | nombre |  | Paquets envoyés perdus récemment. |
| Ping | Ping | `ping` | ms | nombre |  | Aller-retour du dernier ping. |
| Temps d'image | Frame Time | `frame_ms` | ms | nombre |  | Temps d'image réel moyen. |
| Temps d'image GPU | GPU Frame Time | `gpu_ms` | ms | nombre |  | Temps d'image du GPU ; absent si le moteur de rendu n'en donne pas. |
| Temps du fil de rendu | Render Thread Time | `render_ms` | ms | nombre |  | Temps du fil de rendu. |
| Temps du fil principal | Main Thread Time | `main_ms` | ms | nombre |  | Temps du fil principal, sans l'attente du GPU. |

### Session et heure

| Nom | Nom anglais | Identifiant | Unité | Type | Action liée | Description |
| --- | --- | --- | --- | --- | --- | --- |
| Heure de l'univers (UTC) | Universe time (UTC) | `sd.universe_time` |  | texte |  | Heure de l'univers (UTC), avec « Game Telemetry Debug Info ». |
| Heure du PC | PC time | `sd.local_time` |  | texte |  | Heure du PC, calculée par le navigateur. |
| Shard | Shard | `sd.shard` |  | texte |  | Nom de la shard (ou son identifiant), avec « Game Telemetry Debug Info ». |
| Temps de session | Session time | `sd.play_session` |  | texte |  | Temps en jeu de ce lancement du jeu. |
| Temps total | Total time | `sd.play_total` |  | texte |  | Heures déjà jouées plus le temps mesuré. |

## Actions

Les **actions** sont des commandes du jeu qu'un bouton envoie, une par clic du joueur. Ce document couvre les actions liées à une donnée du catalogue et celles des écrans par défaut. **La liste réelle dépend du jeu en cours** : le jeu donne ses actions à la connexion, il peut en proposer d'autres (rangées dans « Autres actions du jeu » dans l'éditeur) ou ne pas proposer certaines de celles-ci. Une action acceptée par le jeu n'agit que si la situation le permet.

### Vol

| Nom | Identifiant | Donnée liée | Remarque |
| --- | --- | --- | --- |
| Basculer les propulseurs VTOL | `v_vtol_toggle` | Propulseurs VTOL (`vtol`) |  |
| Déployer la transformation | `v_transform_deploy` | Transformation (`transformation`) |  |
| Rentrer la transformation | `v_transform_retract` | Transformation (`transformation`) |  |
| Sortir ou rentrer le train | `v_toggle_landing_system` | Train d'atterrissage (`gear`) |  |

### Assistances de vol (IFCS)

| Nom | Identifiant | Donnée liée | Remarque |
| --- | --- | --- | --- |
| Basculer l'assistance de proximité | `v_ifcs_proximity_assist_toggle` | Assistance de proximité (`ifcs_prox_assist`) |  |
| Basculer l'assistance de stabilité | `v_ifcs_stability_toggle` | Assistance de stabilité (`ifcs_stability`) |  |
| Basculer la compensation de gravité | `v_ifcs_gravity_compensation_toggle` | Compensation de gravité (`ifcs_gravity_comp`) |  |
| Basculer la compensation du vent | `v_ifcs_wind_compensation_toggle` | Compensation du vent (`ifcs_wind_comp`) |  |
| Basculer la précision du manche (ESP) | `v_ifcs_toggle_esp` | Précision du manche (ESP) (`ifcs_esp`) |  |
| Basculer le cœur de l'IFCS | `v_ifcs_core_toggle` | Cœur de l'IFCS (`ifcs_core`) |  |
| Basculer le comportement de commande | `v_ifcs_command_toggle` | Comportement de commande (`ifcs_command_behaviour`) |  |
| Basculer le G-Safe | `v_ifcs_toggle_gforce_safety` | G-Safe (`ifcs_g_safe`) |  |
| Basculer le limiteur de vitesse | `v_ifcs_speed_limiter_toggle` | Limiteur de vitesse (`ifcs_speed_limiter`) |  |
| Basculer le régulateur de vitesse | `v_ifcs_throttle_swap_mode` | Régulateur de vitesse (`ifcs_cruise`) |  |
| Basculer le vol découplé | `v_ifcs_vector_decoupling_toggle` | Vol découplé (`ifcs_coupled`) |  |

### Voyage quantique

| Nom | Identifiant | Donnée liée | Remarque |
| --- | --- | --- | --- |
| Passer en mode quantique | `v_set_quantum_mode` |  | Passe en mode de vol quantique, pour les voyages quantiques : pas de bouclier ni d'armes, vitesse bien plus élevée. L'autre mode est SCM (vol normal : boucliers, armes, vitesse limitée). — utilisée par les écrans par défaut |

### Vaisseau

| Nom | Identifiant | Donnée liée | Remarque |
| --- | --- | --- | --- |
| Allumer ou éteindre les feux | `v_lights` | Feux extérieurs (`lights`) |  |
| Demander l'autorisation d'atterrir ou de décoller | `v_atc_request` |  | Le jeu accepte la demande mais n'agit que près d'une zone d'atterrissage contrôlée. — utilisée par les écrans par défaut |
| Demander une zone de chargement | `v_atc_loading_area_request` |  | Demande à l'ATC une zone de chargement : un emplacement où charger et décharger le vaisseau. — utilisée par les écrans par défaut |
| Déverrouiller toutes les portes | `v_unlock_all_doors` |  | utilisée par les écrans par défaut |
| Fermer toutes les portes | `v_close_all_doors` |  | utilisée par les écrans par défaut |
| Ouvrir ou fermer les portes | `v_toggle_all_doors` | Portes (`doors_open`) |  |
| Ouvrir toutes les portes | `v_open_all_doors` |  | utilisée par les écrans par défaut |
| Passer en mode NAV | `v_master_mode_set_nav` |  | utilisée par les écrans par défaut |
| Passer en mode SCM | `v_master_mode_set_scm` |  | utilisée par les écrans par défaut |
| Verrouiller ou déverrouiller les portes | `v_toggle_all_doorlocks` | Verrouillage des portes (`doors_lock`) |  |
| Verrouiller toutes les portes | `v_lock_all_doors` |  | utilisée par les écrans par défaut |

### Alimentation

| Nom | Identifiant | Donnée liée | Remarque |
| --- | --- | --- | --- |
| Basculer l'alimentation de tous les systèmes | `v_power_toggle` | Tous les systèmes alimentés (`pwr_all`) |  |
| Basculer l'alimentation des armes | `v_power_toggle_weapons` | Alimentation des armes (`pwr_weapons`) |  |
| Basculer l'alimentation des boucliers | `v_power_toggle_shields` | Générateurs de boucliers (`pwr_shields`) |  |
| Basculer l'alimentation des moteurs | `v_power_toggle_thrusters` | Moteurs (`pwr_engines`) |  |

### Armes

| Nom | Identifiant | Donnée liée | Remarque |
| --- | --- | --- | --- |
| Basculer l'interface des armes agrandie | `v_weapon_ui_scale_toggle` | Interface des armes agrandie (`wpn_magnified`) |  |
| Basculer le pip unique | `v_weapon_pip_combination_type_toggle` | Mode pip unique (`wpn_single_pip`) |  |
| Basculer le tir décalé | `v_weapon_staggered_fire_toggle` | Tir décalé (`wpn_stagger`) |  |
| Basculer les lignes de visée de précision | `v_weapon_pip_prec_line_toggle` | Lignes de visée de précision (`wpn_prec_lines`) |  |
| Basculer les pips d'avance ou de retard | `v_weapon_pip_toggle_lead_lag` | Pips de retard (`wpn_lag_pip`) |  |
| Basculer les pips en fondu | `v_weapon_pip_fade_toggle` | Pips en fondu (`wpn_pip_fade`) |  |
| Bloquer ou libérer les cardans | `v_weapon_gimbals_state_toggle` | Cardans des armes (`wpn_gimbal`) |  |

### Affichage et vision

| Nom | Identifiant | Donnée liée | Remarque |
| --- | --- | --- | --- |
| Basculer l'amplification de lumière | `v_light_amplification_toggle` | Amplification de lumière (`light_amp`) |  |

### Joueur et poste

| Nom | Identifiant | Donnée liée | Remarque |
| --- | --- | --- | --- |
| Mettre ou enlever le casque | `toggleEquipHelmet` |  | Met ou enlève le casque du personnage. — utilisée par les écrans par défaut |

## À confirmer

Éléments dont le sens ou l'unité restent à vérifier en jeu :

- Radiation ambiante (`ambient_radiation`) : Exposition aux radiations à la position du joueur ; unité non donnée par le schéma ni par le jeu (0 hors zone irradiée).
- Tous les systèmes alimentés (`pwr_all`) : Calcul du SDK : à on seulement quand les 9 groupes d'alimentation le sont. Un seul groupe éteint, par exemple le générateur de gravité, suffit à le garder à off, même vaisseau en marche. L'interrupteur « Énergie » affiche donc un état déduit : allumé dès qu'un groupe est alimenté, comme le widget Alimentation.
