# schemas

Schémas JSON partagés entre le pont et l'interface :

- format des écrans (`schemaVersion`, grille, widgets, thème, règles d'activation) ;
- messages WebSocket (`hello`, `status`, `snapshot`, `delta`).

Ils servent à la validation stricte à l'import (Zod côté web, serde côté Rust) et à la migration
entre versions de schéma.
