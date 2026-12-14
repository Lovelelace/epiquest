# 0005 — Comptes et sessions

- Statut : Proposée
- Date : 2026-12-14
- Issue : #94 (suivi : #93)

## Contexte

Jusqu'ici, personne ne se connecte : la table identifie un utilisateur par l'identifiant qu'il
envoie lui-même à la connexion Socket.IO (utilisateurs de démonstration), et les jets de la
fiche sont toujours vus « par le propriétaire ». Il faut des comptes pour rattacher campagnes,
personnages et droits (SEC-07) à une personne réelle.

Les specs imposent un hachage dédié (SEC-04), des sessions en cookie `HttpOnly`, `Secure`,
`SameSite` sans jeton dans `localStorage` (SEC-05), et une limite de tentatives (SEC-06). L'API
doit aussi rester utilisable par l'application mobile (#111).

## Options envisagées

**Hachage**

1. **argon2id** avec `@node-rs/argon2` : binaires précompilés (pas de compilation native dans
   l'image Docker), paramètres par défaut conformes aux recommandations OWASP (19 Mio, 2 passes).
2. **bcrypt** : éprouvé, mais limité à 72 octets de mot de passe et moins résistant aux GPU.
3. `crypto.argon2` de Node : seulement à partir de Node 24, alors que le projet cible Node 22.

**Sessions**

1. **Jeton opaque en base** : un jeton aléatoire de 32 octets dans un cookie ; la base n'en
   garde que l'empreinte SHA-256. Une session se révoque en supprimant sa ligne.
2. **JWT signé** sans état : pas de lecture en base, mais impossible à révoquer avant son
   expiration (déconnexion, mot de passe changé) sans liste noire, qui ramène une lecture en base.

## Décision

**argon2id** (`@node-rs/argon2`, paramètres par défaut) et **jeton opaque en base**.

- **Compte** : adresse e-mail (identifiant de connexion, stockée en minuscules, unique), nom
  affiché à la table, empreinte du mot de passe. Mot de passe de 10 à 128 caractères, sans règle
  de composition (recommandation NIST SP 800-63B).
- **Session** : table `sessions` (`id`, `user_id`, `token_hash`, `created_at`, `expires_at`).
  Durée de 30 jours, sans prolongation automatique. Le jeton en clair n'existe que dans le cookie.
- **Cookie** `epiquest_session` : `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`, `Max-Age`
  égal à la durée de la session. Chrome et Firefox acceptent un cookie `Secure` sur
  `http://localhost` ; pour un autre hôte en HTTP (développement seulement),
  `COOKIE_INSECURE=true` retire `Secure`.
- **Routes** : `POST /auth/register` (crée le compte et ouvre une session), `POST /auth/login`,
  `POST /auth/logout`, `GET /auth/me`. Les contrats sont dans `@epiquest/schemas`.
- **Erreurs** : une connexion refusée répond toujours `INVALID_CREDENTIALS`, que l'adresse
  existe ou non ; pour une adresse inconnue, le serveur vérifie quand même un mot de passe
  contre une empreinte factice, pour que le temps de réponse ne trahisse rien. L'inscription
  répond `EMAIL_TAKEN` pour une adresse déjà prise : on accepte qu'elle révèle qu'un compte existe.
- **Limite de tentatives** : 10 tentatives de connexion par adresse e-mail et 30 par adresse IP
  sur 15 minutes, 5 inscriptions par IP par heure. Compteurs en mémoire du serveur (une seule
  instance aujourd'hui) ; au-delà, `429 TOO_MANY_ATTEMPTS` avec `Retry-After`.
- **Mot de passe jamais journalisé** : ni dans les journaux, ni dans les détails d'erreur de
  validation (le champ `password` n'est jamais renvoyé).

## Conséquences

- Le web appelle l'API avec `credentials: "include"`. En local, `localhost:3001` et
  `localhost:3000` sont le même site : le cookie `SameSite=Lax` passe. En production, le web et
  l'API devront partager le même site (sous-domaines d'un même domaine), sinon il faudra revoir
  `SameSite`.
- `SameSite=Lax` et le CORS restreint à `WEB_ORIGIN` protègent les requêtes qui modifient l'état
  contre la falsification de requêtes intersites (CSRF) : aucune route d'écriture n'accepte de `GET`.
- Les compteurs de tentatives repartent de zéro au redémarrage et ne sont pas partagés entre
  plusieurs instances : à déplacer dans PostgreSQL ou Redis le jour où l'API passera à plusieurs
  instances.
- Le mobile pourra envoyer le même jeton dans un en-tête `Authorization: Bearer` (à décider avec
  #111) ; la table `sessions` ne change pas.
- La connexion Socket.IO de la table et les jets de la fiche liront l'utilisateur depuis la
  session dans des issues séparées. D'ici là, les utilisateurs de démonstration restent en place.
- `SESSION_SECRET` (`.env.example`) n'est pas utilisé : un jeton opaque n'a pas besoin de
  signature. On le retire.
- Derrière un proxy (déploiement), Express doit faire confiance au proxy (`trust proxy`) pour
  que la limite par adresse IP voie l'adresse du client et non celle du proxy.
