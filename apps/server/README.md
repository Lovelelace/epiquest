# @epiquest/server

API HTTP et temps réel du produit, avec [NestJS](https://nestjs.com) et
[Socket.IO](https://socket.io). Le serveur fait autorité : jets de dés, actions de combat et
permissions sont calculés et vérifiés ici (règles SEC-01 à SEC-03).

## Organisation

```text
src/
├── features/          un dossier par feature (voir features/README.md)
│   ├── auth/          comptes, sessions en cookie et limite de tentatives (/auth/...)
│   ├── dice/          jets de dés libres, lancés par le serveur, et leur historique (/dice/rolls)
│   ├── srd/           consultation des données du SRD (GET /srd/...)
│   └── table/         synchronisation MJ / joueurs : salles Socket.IO, projection pour les joueurs
├── shared/
│   ├── config/        lecture et validation des variables d'environnement
│   ├── database/      connexion Drizzle (jeton DATABASE), fournie par @epiquest/db
│   ├── health/        GET /health
│   └── realtime/      adaptateur Socket.IO (CORS) et passerelle de test ping/pong
├── app.module.ts      module racine : importe les modules partagés et ceux des features
└── main.ts            démarrage
```

## Commandes

| Commande                                      | Rôle                                                                        |
| --------------------------------------------- | --------------------------------------------------------------------------- |
| `pnpm --filter @epiquest/server dev`          | Serveur en mode watch sur http://localhost:3000                             |
| `pnpm --filter @epiquest/server test`         | Tests (Vitest + SWC pour les décorateurs)                                   |
| `pnpm --filter @epiquest/server build`        | Compile vers `dist/`                                                        |
| `pnpm --filter @epiquest/server start`        | Lance la version compilée                                                   |
| `pnpm --filter @epiquest/server measure:sync` | Mesure le délai de synchronisation (voir `docs/mesures/synchronisation.md`) |

Variables d'environnement : `PORT`, `DATABASE_URL`, `WEB_ORIGIN`, `COOKIE_INSECURE` (voir
`.env.example`).

## Routes

Les réponses sont validées par les contrats de `@epiquest/schemas`. Les erreurs ont la forme
`{ code, message, details? }`.

### `GET /health`

Répond `{ "status": "ok" }`.

### Comptes et sessions

Choix détaillés dans l'ADR 0005. Contrats : `registerRequestSchema`, `loginRequestSchema` et
`accountSchema` dans `@epiquest/schemas`.

| Route                 | Rôle                                                                  |
| --------------------- | --------------------------------------------------------------------- |
| `POST /auth/register` | Crée un compte `{ email, displayName, password }` et ouvre sa session |
| `POST /auth/login`    | Ouvre une session `{ email, password }`                               |
| `POST /auth/logout`   | Ferme la session et efface le cookie (`204`, même sans session)       |
| `GET /auth/me`        | Compte de la session ouverte `{ id, email, displayName }`, ou `401`   |

La session tient dans le cookie `epiquest_session` (`HttpOnly`, `Secure`, `SameSite=Lax`,
30 jours) : le web appelle l'API avec `credentials: "include"`. Erreurs : `INVALID_CREDENTIALS`
(`401`, même réponse pour une adresse inconnue), `UNAUTHENTICATED` (`401`), `EMAIL_TAKEN`
(`409`), `TOO_MANY_ATTEMPTS` (`429`, avec `Retry-After`) au-delà de 10 connexions par adresse
e-mail ou 30 par IP en 15 minutes, ou de 5 inscriptions par IP en une heure.

### Consultation du SRD

Données publiques en lecture seule. `<entité>` vaut `species`, `classes`, `subclasses`,
`backgrounds`, `spells`, `items`, `monsters` ou `conditions`.

| Route                      | Rôle                                                     |
| -------------------------- | -------------------------------------------------------- |
| `GET /srd/<entité>`        | Liste paginée : `{ items, page, pageSize, total }`       |
| `GET /srd/<entité>/<slug>` | Détail : résumé, `description` et `data` (entrée source) |
| `GET /srd/version`         | Version du SRD importée (dépôt, tag, commit, date)       |

Paramètres des listes :

| Paramètre                                  | Entités                | Rôle                                                                           |
| ------------------------------------------ | ---------------------- | ------------------------------------------------------------------------------ |
| `q`                                        | toutes                 | Recherche plein texte (nom et description) ou début du nom, tri par pertinence |
| `page`                                     | toutes                 | Numéro de page, à partir de 1 (défaut 1)                                       |
| `pageSize`                                 | toutes                 | Entrées par page, de 1 à 100 (défaut 20)                                       |
| `class`                                    | `spells`, `subclasses` | Slug de la classe (`wizard`)                                                   |
| `level`                                    | `spells`               | Niveau, de 0 (sort mineur) à 9                                                 |
| `school`                                   | `spells`               | École (`evocation`)                                                            |
| `kind`                                     | `items`                | `equipment` ou `magic_item`                                                    |
| `category`                                 | `items`                | Catégorie (`weapon`, `armor`…)                                                 |
| `rarity`                                   | `items`                | Rareté (`rare`, `very rare`…)                                                  |
| `type`                                     | `monsters`             | Type de créature (`humanoid`)                                                  |
| `size`                                     | `monsters`             | Taille (`tiny` à `gargantuan`)                                                 |
| `minChallengeRating`, `maxChallengeRating` | `monsters`             | Bornes du facteur de puissance (1/4 = `0.25`)                                  |

Exemple : `GET /srd/spells?class=wizard&level=3&q=fire`.

Codes d'erreur : `INVALID_QUERY` (400, paramètre invalide, détail par champ dans `details`),
`SRD_ENTITY_NOT_FOUND` (404, entité inconnue), `SRD_ENTRY_NOT_FOUND` (404, slug inconnu),
`SRD_NOT_IMPORTED` (404, version demandée avant tout import).

### Jets de dés

| Route                                       | Rôle                                                                                                                                                                  |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /dice/rolls`                          | Lance un jet et l'enregistre dans l'historique                                                                                                                        |
| `GET /dice/rolls?limit=20&before=<curseur>` | Historique page par page, du plus récent au plus ancien : `{ rolls, nextCursor }` (`limit` de 1 à 100, 20 par défaut ; `before` = `nextCursor` de la page précédente) |

`POST /dice/rolls` lance un jet avec le moteur de dés de `@epiquest/rules`. Le serveur tire les
dés lui-même avec `crypto.randomInt` (SEC-01, SEC-02) : le client n'envoie que l'expression.

```json
{ "expression": "2d20kh1 + 5", "label": "Attaque à l'épée" }
```

Réponse `201` : `{ id, expression, label, total, groups, detail, rolledAt }`, par exemple
`"detail": "2d20kh1 [(5), 7] + 5 = 12"`. Le libellé est facultatif (100 caractères au plus) et
renvoyé tel quel : l'interface doit l'échapper à l'affichage. Contrats : `diceRollRequestSchema`
et `diceRollSchema` dans `@epiquest/schemas`. La notation et le détail des champs sont décrits
dans [docs/technique/des.md](../../docs/technique/des.md).

Erreurs (400) : `INVALID_INPUT` si la demande ne respecte pas le contrat, sinon le code du moteur
(`INVALID_DIE_SIZE`, `DIVISION_BY_ZERO`…), avec la position en cause dans `details.span` pour la
surligner dans la saisie.

L'historique (table `dice_rolls`) n'est pas encore rattaché à une campagne ni à un joueur : ces
notions n'existent pas encore en base. Les jets refusés ne sont pas enregistrés.

`GET /dice/rolls` renvoie `{ rolls, nextCursor }` (contrat `diceRollsPageSchema`). Pour la page
suivante, passer `nextCursor` en `before` ; il vaut `null` à la dernière page. Un curseur qui n'est
pas un identifiant de jet est refusé (`INVALID_INPUT`), un curseur inconnu aussi
(`UNKNOWN_CURSOR`).

Les probabilités n'ont pas de route : le web et le mobile les calculent eux-mêmes avec
`diceProbabilities` de `@epiquest/rules`.

## Table en temps réel

Chaque connexion Socket.IO s'identifie dans le handshake (`auth: { userId }`), puis rejoint la
salle de sa campagne et de son public avec `table:join` : `campaign:<id>:gm` ou
`campaign:<id>:players`. La salle du MJ reçoit l'état complet (`table:state`), celle des joueurs
la vue projetée par `projectForPlayers` (`table:player-view`), seule fonction qui décide de ce que
voient les joueurs (SEC-09). Les contrats sont dans `@epiquest/schemas` (`src/table.ts`).

Les actions du MJ (`table:move-token`, `table:set-fog`, `table:set-token-visibility`,
`table:set-hit-points`, `table:roll`) sont validées, refusées à toute connexion qui n'est pas
dans la salle du MJ, appliquées par des fonctions pures (`table-actions.ts`), puis diffusées :
état complet au MJ, vue projetée aux joueurs, seulement si ce qu'ils voient a changé (un jet
secret ou un jeton caché déplacé ne leur envoie rien). Les jets sont tirés par le serveur.

`table:roll` reçoit `{ campaignId, label, expression, visibility }` et lance l'expression avec le
moteur de dés (`EngineDiceRoller`, interface `DiceRoller`), comme `POST /dice/rolls` : toute la
notation est acceptée (`2d20kh1 + 5`, `4d6kh3`, `2d6ro2`…). Le jet rangé dans l'historique de la
table a les mêmes champs (`expression`, `groups`, `detail`), plus sa visibilité. Une expression
invalide est refusée (`INVALID_DICE_NOTATION`) avec le message du moteur. L'accusé de
réception d'un jet accepté porte le jet tiré : `{ ok: true, roll }`.

Les joueurs lancent avec `table:player-roll` : `{ campaignId, label, expression }`. Le jet est
toujours public et diffusé à tous ; il est refusé à une connexion qui n'a pas rejoint la table de
cette campagne ou dont l'utilisateur n'en fait plus partie. Chaque jet porte son auteur
(`author : { id, name }`), dont le nom vient de l'annuaire de la campagne (`nameOf`).

Provisoire, en attendant les features comptes et campagnes, puis cartes et brouillard :

- l'identité n'est pas vérifiée : l'annuaire de démonstration (`DemoCampaignMembership`) connaît
  une campagne `5e0c4a3b-2d1f-4e6a-9b8c-7d6e5f4a3b2c`, son MJ `demo-gm` (« MJ ») et deux joueurs
  `demo-player-1` et `demo-player-2` (« Joueur 1 », « Joueur 2 ») ;
- l'état de la table est gardé en mémoire (`InMemoryTableStateStore`) et repart de la carte de
  démonstration à chaque redémarrage ;
