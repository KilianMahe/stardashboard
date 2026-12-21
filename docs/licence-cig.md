# Obligations de la licence développeur Star Citizen

StarDashboard utilise les crates Rust du SDK Star Citizen (`bridge/vendor/starcitizen-sdk`, tag
`sc-5.0.4`), sous la **Star Citizen Developer Terms and Licence** de Roberts Space Industries (RSI).
Le mainteneur a accepté cette licence pour le projet le 19 décembre 2026. Ce document résume ce
qu'elle impose ; le texte qui fait foi est `bridge/vendor/starcitizen-sdk/LICENSE`.

Le code propre à StarDashboard reste sous `MIT OR Apache-2.0`. Les fichiers du SDK gardent leur
licence, leur `NOTICE` et la liste des modifications (`MODIFICATIONS.md`).

## Pour le projet

| Règle | Application dans StarDashboard |
| --- | --- |
| Usage réservé à Star Citizen, gratuit, non commercial | Aucun paiement, publicité, parrainage ni fonction payante. Dons possibles seulement selon la section 2 (bénéficiaire nommé, RSI ne les collecte ni ne les soutient, aucune contrepartie). |
| Licence et notices avec chaque copie, modifications indiquées | `LICENSE`, `NOTICE` et `MODIFICATIONS.md` dans `bridge/vendor/starcitizen-sdk`, et repris dans chaque archive de release (lot 7). |
| Nom et image de marque propres | Nom « StarDashboard », aucun logo ni nom de CIG dans le nom, l'icône ou la présentation. |
| Projet indépendant et non officiel | Mention dans le README, l'interface et chaque release : « This project is unofficial and independent. It is neither endorsed nor supported by Roberts Space Industries or Cloud Imperium Games. » |
| Aucun artwork ni icône de CIG | Rien de `assets/` du SDK n'est copié. Icônes et polices libres uniquement. |
| Interfaces désignées seulement | Uniquement le service gRPC de télémétrie et ses commandes documentées. Pas de lecture de mémoire, de fichiers du jeu (hors profil du joueur pour la passphrase, lu sans modification), ni de serveurs non officiels. |
| Le joueur contrôle chaque action | Un clic = une action. L'affichage peut se mettre à jour avec la télémétrie, mais une mise à jour ne déclenche jamais d'action. Aucune macro ni automatisation. |
| Données du joueur sur sa machine | Le pont n'écoute que sur `127.0.0.1` par défaut ; `--lan` reste un choix explicite du joueur. Aucun envoi vers un serveur, aucune télémétrie externe. |
| Passphrase | Jamais journalisée ni affichée en clair, jamais enregistrée en clair par StarDashboard. |
| Sécurité | Pas de secret dans le dépôt ni les builds, vulnérabilités corrigées rapidement, MFA sur les comptes d'administration. |

## Avant la première release publique (lot 7)

- **Information avant installation** : expliquer ce que fait l'outil, ses limites et l'usage des
  données (page de téléchargement et guide utilisateur).
- **Contact** : donner un contact de support et un contact pour la confidentialité. Fait : support par
  les Issues GitHub (modèles bug et idée), sécurité et confidentialité par le signalement privé de
  GitHub (`SECURITY.md`, en français dans `SECURITY.fr.md`), sans adresse e-mail. Information : `docs/guide-utilisateur.md` et
  `docs/confidentialite.md`, joints au zip Windows.

## En cas d'incident de sécurité

Signaler à RSI, en privé via RSI Support, **sous 24 heures** tout incident réel ou raisonnablement
suspecté qui met en danger les joueurs, RSI ou le jeu ; le contenir, garder les preuves, partager
les impacts connus sans identifiants actifs.

## Changements du SDK

Les schémas peuvent changer à chaque patch du jeu : relire `SCHEMAS.md` du SDK avant chaque release,
et suivre la vérification hebdomadaire (`sdk-check.yml`).

## Fichiers dérivés du SDK

- `web/src/lib/catalog.gen.ts` est généré depuis le catalogue de champs du SDK (`fields.toml`) par
  `cargo run -p sd-bridge --example gen_catalog`. Il reste soumis à la licence du SDK et le dit dans son
  en-tête. La CI vérifie qu'il est à jour.
