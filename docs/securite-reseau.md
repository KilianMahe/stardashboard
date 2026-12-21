# Pont et réseau

Le pont `sd-bridge` sert le tableau de bord et la télémétrie du jeu. Par défaut, il n'est joignable
que depuis le PC du joueur.

## Par défaut : boucle locale

- Écoute sur `127.0.0.1:2943` (port modifiable avec `--port`).
- Les requêtes dont l'en-tête `Host` n'est pas `localhost`, `127.0.0.1` ou `[::1]` sont refusées
  (403) : une page web ne peut pas atteindre le pont par *DNS rebinding*.
- La poignée de main WebSocket `/ws` est refusée si son en-tête `Origin` n'est pas le tableau de bord
  lui-même : un autre site ouvert dans le navigateur ne peut pas lire la télémétrie.

## `--lan` : ouverture au réseau local

```
sd-bridge --lan
```

- Écoute sur `0.0.0.0:2943` : une tablette ou un autre PC du réseau peut afficher le tableau de bord
  avec `http://<adresse du PC>:2943/`.
- Au démarrage, le pont affiche un avertissement : **tout appareil du réseau peut alors lire la
  télémétrie**. À n'utiliser que sur un réseau de confiance, jamais sur un réseau public.
- Le contrôle de `Host` est levé ; le contrôle d'`Origin` du WebSocket reste actif.
- `GET /api/status` renvoie `"lan": true`, et l'interface peut l'indiquer.
- Le pare-feu Windows demandera l'autorisation au premier lancement avec `--lan`.
- Les réglages (`PUT /api/settings`) et le redémarrage (`POST /api/restart`) ne sont acceptés que
  d'une connexion venue du PC lui-même (127.0.0.1 ou ::1) : un appareil du réseau les voit
  (`"canChange": false`) mais reçoit 403 s'il essaie de les changer.
- Seule exception : la langue (`PUT /api/settings/language`), qu'une tablette peut changer. Elle ne
  modifie que les textes affichés.

Le pont n'envoie rien vers Internet, avec ou sans `--lan`.

## Développement

Avec `pnpm dev`, l'interface est servie par Vite sur `127.0.0.1:5173`, qui relaie `/api` et `/ws` vers le
pont (`127.0.0.1:2943`). Le pont refuse un WebSocket dont l'`Origin` n'est pas lui-même : le proxy de
`web/vite.config.ts` vérifie d'abord que la page vient de `127.0.0.1:5173` ou `localhost:5173`, puis
présente l'origine du pont. Vite seul ne vérifie pas l'origine des WebSocket.

## Actions du jeu

Le navigateur peut demander au pont une action du jeu (`trigger`), seulement quand le joueur clique sur
un bouton : un clic, un message, une action. Le pont :

- ne déclenche que les actions de la liste blanche que le jeu lui donne (`status.actions`) ;
- refuse une deuxième demande d'un même navigateur tant que la première n'a pas répondu, ou moins de
  150 ms après elle (`too_fast`) : un clic n'est jamais plus rapide ;
- ne déclenche jamais rien de lui-même : ni répétition, ni minuterie, ni réaction aux données du jeu ;
- journalise chaque action déclenchée (son nom et la réponse du jeu).
