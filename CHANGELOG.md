# Changelog

Toutes les évolutions notables sont consignées ici. Le format suit
[Keep a Changelog](https://keepachangelog.com/fr/1.1.0/) et le projet respecte le
[versionnage sémantique](https://semver.org/lang/fr/).

## [Non publié]

### Ajouté

- Connexion et inscription sur le site (`/connexion`, `/inscription`) : formulaires libellés et utilisables au clavier, erreurs en français reliées à chaque champ et annoncées aux lecteurs d'écran, option « Afficher le mot de passe ». Le menu affiche le nom du compte connecté et un bouton « Se déconnecter » ; l'accueil propose « Mes parties » une fois connecté.
- Comptes utilisateurs côté API (ADR 0005) : inscription, connexion, déconnexion et compte connecté (`/auth/register`, `/auth/login`, `/auth/logout`, `/auth/me`). Mots de passe hachés avec argon2id, session de 30 jours dans un cookie `HttpOnly`, `Secure`, `SameSite=Lax`, limite de tentatives de connexion et d'inscription.
- Menu principal sur toutes les pages web : sections Parties, Personnages, Dés, Bestiaire, Rencontres, Cartes, Combat et Règles, plus Se connecter et Créer un compte ; section courante signalée, menu repliable sur petit écran, lien d'évitement « Aller au contenu ». Nouvelle page d'accueil qui présente chaque section, page `/parties` (campagne de démonstration, vue MJ et vue joueurs) et page `/personnages`. Les features pas encore faites ont une page « Bientôt disponible » qui renvoie vers leur issue.
- Murs sur la carte de la table (ADR 0004) : le MJ pose ou retire un mur au clic (côté de case le plus proche, mode « murs ») ou au clavier (zone de cases et côté), message `table:set-walls`. Un mur bloque le pas d'un jeton vers la case voisine, et un déplacement plus long sans chemin libre. La vue joueurs ne reçoit que les murs qui bordent une case révélée. Liste des murs en texte sur les deux vues ; murs de démonstration autour des ruines.
- Avantage et désavantage sur les jets de la fiche de personnage (tests, sauvegardes, compétences, attaques, initiative), pour un jet à la fois.
- Jets des joueurs depuis la vue joueurs (`table:player-roll`) : lanceur de dés 3D, jets toujours publics, résultat diffusé en direct au MJ et aux autres joueurs, avec une annonce pour les lecteurs d'écran.
- Auteur de chaque jet de la table, affiché dans le journal des jets (« Joueur 1 · Initiative (1d20) : 14 »).
- Probabilités du jet composé sur la page `/des` : barres ou courbe selon la taille du jet, chance d'atteindre une valeur (CA, DD) avec la zone colorée, info-bulle au survol et tableau des valeurs ; calcul dans un Web Worker.
- Historique des jets sur la page `/des` : tiroir « Historique » par-dessus le plateau, 20 jets puis « Voir plus », détail dé par dé et bouton « Relancer ce jet » qui remet le jet dans la palette.
- Historique des jets de dés page par page (`GET /dice/rolls?limit=20&before=<curseur>`, réponse `{ rolls, nextCursor }`), sans saut ni doublon même pour des jets au même instant.
- Lanceur de dés en plein écran (`/des`, lien sur l'accueil) : palette de dés (d4 à d100), bonus de -30 à +30, avantage et désavantage sur un d20 seul ; les dés roulent sur un plateau 3D et s'arrêtent sur les valeurs tirées par le serveur, sans qu'aucune face ne trahisse le résultat ; total en grand et détail dé par dé, annoncés aux lecteurs d'écran ; « réduire les animations » respecté.
- Bruitage des dés sur le plateau (chocs sur le tapis, contre le bois et entre dés, synchronisés avec l'animation), avec un bouton pour le couper.
- Lanceur de dés réutilisable dans d'autres vues (`DiceRoller`, `DiceTray`, `DicePalette`, `RollResult` dans `@/features/dice`).
- Jets de dés côté serveur (`POST /dice/rolls`) : le serveur tire les dés avec un générateur sûr et enregistre chaque jet dans l'historique (table `dice_rolls`) ; erreurs du moteur renvoyées avec leur code et leur position.
- Moteur de dés (`@epiquest/rules`) : notation (`2d6 + 3`, `4d6kh3`, `2d20kl1`, `2d6ro2`, parenthèses, multiplication et division), erreurs précises avec leur position, jet complet avec le détail de chaque dé, et probabilités exactes (ou simulées au-delà d'un budget de calcul).
- Table en temps réel : vue MJ et vue joueurs en lecture seule dans une seconde fenêtre, sur la campagne de démonstration.
- Commandes du MJ synchronisées avec la vue joueurs : déplacements, brouillard, visibilité des jetons, PV (état approximatif pour les joueurs), jets publics et secrets.
- Export de la fiche de personnage en PDF balisé (`GET /characters/:id/sheet.pdf`, lien « Exporter la fiche en PDF » sur la fiche) : statistiques, sauvegardes, compétences, attaques, sorts, capacités, inventaire, argent et notes ; texte sélectionnable, titres et listes balisés, langue et titre déclarés, attribution CC BY 4.0 du SRD.
- Montée de niveau du niveau 2 au niveau 5 (`GET` et `POST /characters/:id/level-up`) : PV à la moyenne ou tirés par le serveur, sous-classe, augmentation de caractéristique (+2 ou +1/+1), expertise, nouveaux sorts mineurs et sorts ; choix validés par le moteur au nouveau niveau, montée historisée. Formulaire sur la fiche.
- Vie du personnage : dégâts, soins et PV temporaires, repos court (dés de vie tirés par le serveur) et long, inventaire avec poids porté et encombrement recalculés, argent avec rendu de monnaie, notes ; chaque modification est enregistrée et historisée (`POST /characters/:id/actions`, `GET /characters/:id/history`).
- Fiche de personnage interactive (`/personnages/[id]`) : un clic ou Entrée sur une compétence, une sauvegarde, une caractéristique, l'initiative ou une attaque lance le jet côté serveur (`POST /characters/:id/rolls`) ; visibilité publique, privée ou cachée ; résultat annoncé aux lecteurs d'écran.
- Assistant de création : étapes compétences (et expertise), équipement de départ, sorts, récapitulatif avec les statistiques du moteur ; création refusée par le serveur si une règle n'est pas respectée. Documentation utilisateur : `docs/utilisateur/creer-un-personnage.md`.
- Assistant de création : étape des caractéristiques (achat de points avec budget restant, tableau standard, 4d6 tiré par le serveur), bonus d'espèce affichés ; options de création résolues depuis le SRD (`GET /character-drafts/:id/options`).
- Assistant de création de personnage (web) : choix de l'espèce et de la sous-espèce, de la classe et de l'historique avec leur détail ; brouillon sauvegardé côté serveur (`/character-drafts`).
- Contrats partagés du personnage (`@epiquest/schemas`) : brouillon de création, options de création, fiche, jets, actions de vie du personnage et montée de niveau.
- Moteur de personnage (`@epiquest/rules`) : calcul des statistiques dérivées (caractéristiques, maîtrise, sauvegardes, compétences, CA, PV, emplacements de sorts, vitesse, encombrement).
- API de consultation du SRD (`GET /srd/<entité>`, `GET /srd/<entité>/<slug>`, `GET /srd/version`) : pagination, recherche plein texte et filtres par entité.
- Conversion automatique des attaques de monstres du SRD vers le format des effets pendant l'import (527 attaques sur 534), avec rapport des attaques non converties.
- Format des effets de jeu (attaque, sauvegarde, dégâts, soins, état, modificateur) en schémas zod dans `@epiquest/schemas`, ADR 0003.
- Import du SRD 5.1 (`pnpm --filter @epiquest/db srd:import`) : source figée dans le dépôt, validée, rejouable sans doublon, version importée enregistrée en base. Lancé automatiquement par Docker Compose.
- Base de données : tables des entités du SRD 5.1 (espèces, classes, sous-classes, historiques, sorts, objets, monstres, états) avec recherche plein texte.
- Squelettes des applications : `apps/server` (NestJS, Socket.IO, `GET /health`), `apps/web` (Next.js App Router, Tailwind), `apps/mobile` (Expo Router, Android), `apps/db` (Drizzle, migration initiale, script de migration).
- Paquet `@epiquest/schemas` : contrats zod partagés.
- Docker Compose : service `migrate` (migrations automatiques), API et web exposés en mode watch sur les ports 3000 et 3001.
- ADR 0002 : stack des applications et rangement du code par feature.
- Monorepo pnpm + Turborepo, TypeScript strict, ESLint, Prettier.
- Hooks Git : lint-staged et commitlint (Conventional Commits).
- Pipelines CI (PR vers `develop` et `main`) et CD (push sur `main`).
- Paquet `@epiquest/rules` : modificateur de caractéristique et bonus de maîtrise, avec tests.
- Docker : `Dockerfile` multi-étapes (dev, build) et `compose.yaml` (PostgreSQL 16 + conteneur de dev), build de l'image vérifié en CI.
- Mode watch : `docker compose watch` (sources synchronisées, rebuild et tests relancés à chaque modification) et `pnpm dev` en local.
- Fichiers de projet : README, CONTRIBUTING, code de conduite, licence, mentions SRD, modèles.

### Modifié

- Jets de la table (MJ) lancés par le moteur de dés : toute la notation (`2d20kh1 + 5`, `4d6kh3`, `2d6ro2`…), détail de chaque dé dans le journal des jets, message précis pour une expression invalide. Le message `table:roll` envoie `expression` au lieu de `notation`.
- Vue MJ : le formulaire de jet est remplacé par le lanceur de dés 3D (palette, plateau, probabilités), avec le choix entre jet public et jet secret.
- Jets de la fiche de personnage lancés par le moteur de dés : détail de chaque dé (`1d20 [11] + 5 = 16`), dégâts dans toute la notation. La réponse de `POST /characters/:id/rolls` donne `groups` et `detail` au lieu de `dice` et `modifier` ; les jets enregistrés dans l'ancien format sont supprimés (migration `0008`).
- Tirage 4d6 de la création de personnage lancé par le moteur de dés (`4d6kh3`).
- Les dés des effets du SRD (`diceNotationSchema`) sont validés par l'analyseur du moteur de dés.
