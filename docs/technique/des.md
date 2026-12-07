# Moteur de dés — notation

Cette page décrit la notation des dés acceptée par le produit et la façon dont elle est analysée.
Le code se trouve dans `packages/rules/src/dice/`. Ce sont des fonctions pures, sans aléatoire ni
accès réseau, utilisées par le serveur, le web et le mobile.

État actuel : **analyse de la notation** (parseur), **évaluation des jets**, modificateurs
**garder** (`kh`, `kl`) et **relancer une fois** (`ro`), et **probabilités** de toutes les
expressions.

## Notation acceptée

| Exemple         | Signification                                                     |
| --------------- | ----------------------------------------------------------------- |
| `2d6`           | 2 dés à 6 faces                                                   |
| `d20`           | 1 dé à 20 faces (le nombre de dés vaut 1)                         |
| `1d20 + 5`      | 1 dé à 20 faces, plus 5                                           |
| `1d8 + 1d6 - 2` | plusieurs groupes de dés dans une même expression                 |
| `4d6 * 100`     | multiplication                                                    |
| `1d6 / 2`       | division                                                          |
| `(1d6 + 2) * 2` | parenthèses                                                       |
| `-1d4`          | moins unaire                                                      |
| `2d20kh1`       | lancer 2d20, garder le plus haut (avantage)                       |
| `2d20kl1`       | lancer 2d20, garder le plus bas (désavantage)                     |
| `4d6kh3`        | lancer 4d6, garder les 3 plus hauts (caractéristiques)            |
| `2d20kh`        | sans nombre, un seul dé est gardé : `2d20kh1`                     |
| `2d6ro2`        | relancer une fois chaque dé qui fait 1 ou 2 (arme à deux mains)   |
| `1d20ro1`       | relancer une fois un 1 (trait Chanceux) ; `1d20ro` vaut `1d20ro1` |
| `2d20ro1kh1`    | relancer les 1, puis garder le plus haut (avantage avec Chanceux) |

Tolérance de saisie : les espaces (y compris tabulations et espaces insécables) sont ignorés, et
les majuscules valent les minuscules (`D`, `KH`, `KL`, `RO`).

Il n'existe pas de modificateur « écarter » (`dh`, `dl`) : `4d6kh3` s'écrit d'une seule façon.
Le raccourci `k` seul n'est pas accepté, pour toujours dire s'il s'agit des plus hauts ou des plus
bas. L'avantage et le désavantage n'ont pas de mot-clé dans la notation : l'interface propose un
bouton qui transforme `1d20` en `2d20kh1` ou `2d20kl1`.

Il n'existe ni dés explosifs ni relance à répétition : aucune règle de la 5e édition ne s'en sert.
`ro` relance **une seule fois**, et la nouvelle valeur est gardée même si elle est aussi faible.

## Grammaire

De la priorité la plus faible à la plus forte :

```text
expression = term { ("+" | "-") term }
term       = signed { ("*" | "/") signed }
signed     = [ "-" ] primary
primary    = dice | number | "(" expression ")"
dice       = [ number ] "d" number [ reroll ] [ keep ]
reroll     = "ro" [ number ]
keep       = ("kh" | "kl") [ number ]
number     = chiffre { chiffre }
```

- `*` et `/` passent avant `+` et `-` : `1 + 2 * 3` vaut `1 + (2 * 3)`.
- Les opérations d'une même priorité se lisent de gauche à droite : `10 - 2 - 3` vaut
  `(10 - 2) - 3`.
- Le moins unaire n'est accepté **qu'en tête d'expression ou juste après `(`**. `1d6--2` et
  `2*-1` sont refusés, pour éviter qu'une faute de frappe change le résultat en silence. Pour une
  valeur négative ailleurs, on écrit `2 * (-1)`.
- Il n'y a pas de plus unaire : `+3` est refusé.
- `kh` et `kl` ne s'appliquent qu'à un groupe de dés, juste après lui : `(2d20)kh1` et `3kh1` sont
  refusés. On garde au moins 1 dé, et au plus autant qu'on en lance.
- `ro` s'écrit avant `kh` ou `kl`, dans l'ordre où les choses se passent : on relance, puis on
  garde (`2d20ro1kh1`). La valeur de relance va de 1 au nombre de faces moins 1 : `1d6ro6`
  relancerait tous les dés.

## Limites

Définies dans `packages/rules/src/dice/limits.ts`. Elles protègent le serveur, qui lance les dés
pour toutes les parties, contre des jets démesurés.

| Constante               | Valeur                   | Rôle                                       |
| ----------------------- | ------------------------ | ------------------------------------------ |
| `DIE_SIZES`             | 4, 6, 8, 10, 12, 20, 100 | Dés autorisés : uniquement ceux du jeu     |
| `MAX_DICE_PER_GROUP`    | 100                      | Nombre de dés maximal dans un groupe       |
| `MAX_CONSTANT`          | 1 000                    | Plus grande constante (couvre `4d6 * 100`) |
| `MAX_EXPRESSION_LENGTH` | 200                      | Longueur maximale de la saisie             |

## Fonctionnement

L'analyse se fait en deux étapes :

1. **Tokenizer** (`tokenizer.ts`, interne au paquet) : découpe le texte en tokens (nombre, `d`,
   opérateurs, parenthèses), chacun avec sa position. Il refuse les caractères inconnus.
2. **Parseur** (`parser.ts`) : un parseur à descente récursive écrit à la main, avec une méthode
   par règle de la grammaire. Il construit l'arbre syntaxique (AST) et vérifie les limites.

### Arbre syntaxique

| Nœud     | Champs                                                                                                                                                                      | Exemple      |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| `dice`   | `count`, `sides`, `reroll` (absent sans relance ; sinon `threshold` et `span`), `keep` (absent sans modificateur ; sinon `mode` « highest » ou « lowest », `count`, `span`) | `2d20ro1kh1` |
| `number` | `value`                                                                                                                                                                     | `3`          |
| `binary` | `operator` (+ - \* /), `left`, `right`                                                                                                                                      | `1d6 + 3`    |
| `negate` | `operand`                                                                                                                                                                   | `-1d4`       |

Chaque nœud porte un `span` : sa position dans le texte saisi, sous la forme
`{ start, end }` (début inclus, fin exclue, à partir de 0). La position d'une sous-expression
entre parenthèses inclut ses parenthèses.

### Fonctions publiques

Exportées par `@epiquest/rules` :

- `parseDiceExpression(texte)` : renvoie l'arbre, ou lève une `DiceSyntaxError`.
- `rollDice(texte, rollDie)` : analyse, lance et met en forme un jet en une fois.
- `evaluateDiceExpression(arbre, rollDie)` : voir la section « Évaluation ».
- `formatDiceExpression(arbre)` : renvoie la forme canonique de l'expression, celle qui est
  enregistrée et affichée. `2D6+3` devient `2d6 + 3`, `d20` devient `1d20`, et seules les
  parenthèses nécessaires sont gardées. Relire la forme canonique redonne le même arbre.

## Erreurs

Toute erreur de saisie est une `DiceSyntaxError` avec :

- `code` : un code stable, que l'interface utilise pour traduire le message ;
- `message` : un message en français, utilisé par défaut et dans les logs ;
- `span` : la partie du texte en cause (positions à partir de 0), pour la surligner ;
- `details` : les valeurs utiles au message. Les positions qui y figurent commencent à 1, comme
  dans les messages.

| Code                            | Cas                                                | Exemple          | `details`                              |
| ------------------------------- | -------------------------------------------------- | ---------------- | -------------------------------------- |
| `EMPTY_EXPRESSION`              | Saisie vide ou faite d'espaces                     | `""`             | —                                      |
| `EXPRESSION_TOO_LONG`           | Plus de 200 caractères                             | —                | `length`, `max`                        |
| `UNEXPECTED_CHARACTER`          | Caractère inconnu                                  | `1d6#`           | `character`, `position`                |
| `UNEXPECTED_TOKEN`              | Élément mal placé (deux valeurs, deux opérateurs…) | `1d6 3`          | `token`, `position`                    |
| `UNEXPECTED_END`                | Expression incomplète                              | `1d6+`           | `after`                                |
| `MISSING_CLOSING_PARENTHESIS`   | Parenthèse ouverte jamais fermée                   | `(1d6`           | `position` (de la parenthèse ouvrante) |
| `UNMATCHED_CLOSING_PARENTHESIS` | Parenthèse fermante en trop                        | `1d6)`           | `position`                             |
| `MISSING_DIE_SIZE`              | `d` sans nombre de faces                           | `3d`             | `position`                             |
| `INVALID_DIE_SIZE`              | Dé qui n'existe pas dans le jeu                    | `2d7`            | `sides`, `allowed`, `position`         |
| `INVALID_DICE_COUNT`            | Zéro dé                                            | `0d6`            | `count`, `position`                    |
| `TOO_MANY_DICE`                 | Plus de 100 dés dans un groupe                     | `101d6`          | `count`, `max`                         |
| `NUMBER_TOO_LARGE`              | Constante supérieure à 1 000                       | `1d6+1001`       | `value`, `max`                         |
| `INVALID_MODIFIER`              | `k` sans `h` ni `l`, ou `r` sans `o`               | `4d6k3`, `2d6r2` | `modifier`, `position`                 |
| `INVALID_KEEP_COUNT`            | Garder 0 dé, ou plus de dés qu'on n'en lance       | `2d6kh3`         | `keep`, `dice`, `position`             |
| `INVALID_REROLL_THRESHOLD`      | Valeur de relance hors de 1 à faces moins 1        | `1d6ro6`         | `threshold`, `sides`, `position`       |

Exemple de message : pour `2d7`, « Le dé à 7 faces n'existe pas (position 3). Dés autorisés :
d4, d6, d8, d10, d12, d20, d100. »

La division par zéro n'est pas une erreur de syntaxe : elle est traitée à l'évaluation (voir plus bas).

## Évaluation

`evaluateDiceExpression(arbre, rollDie)` lance les dés d'un arbre déjà analysé et calcule le
total.

- **Tirage injecté** : `rollDie` est une fonction `(faces) => valeur` (type `RollDie`). Le
  serveur fournit un tirage sûr (`crypto.randomInt`, règle SEC-02) ; les tests utilisent
  `createSequenceRandom([3, 5])` (valeurs scriptées) ou `createSeededRandom(graine)` (suite
  prévisible). Une valeur impossible pour le dé (un 7 sur un d6) lève une `RangeError`.
- **Ordre des dés** : les dés sont lancés dans l'ordre du texte, de gauche à droite, même quand
  la priorité des opérations est différente (dans `1d4 + 1d6 * 2`, le d4 est lancé en premier).
- **Relancer une fois** (`ro`) : un dé dont la valeur est inférieure ou égale au seuil est
  relancé aussitôt, une seule fois. La nouvelle valeur remplace l'ancienne, même si elle est aussi
  faible.
- **Garder des dés** (`kh`, `kl`) : après les relances, tous les dés sont lancés, mais seuls les N plus hauts ou
  plus bas comptent dans le sous-total du groupe. À valeur égale, le dé tiré en premier est gardé
  en premier.
- **Division** : arrondie à l'entier inférieur, comme dans le jeu. `7 / 2` vaut 3, `-7 / 2`
  vaut -4.
- **Division par zéro** : erreur `DIVISION_BY_ZERO` au moment du jet, que le diviseur soit une
  constante (`1d6 / 0`) ou qu'il dépende des dés (`10 / (1d4 - 1)` quand le d4 fait 1).

Le résultat (`DiceEvaluation`) contient :

| Champ    | Contenu                                                                                                                                                                                                                                                                                                                                |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `total`  | Résultat du jet                                                                                                                                                                                                                                                                                                                        |
| `groups` | Un élément par groupe de dés, dans l'ordre du texte : `count`, `sides`, `rolls` (valeur finale de chaque dé, dans l'ordre du tirage), `rerolledFrom` (pour chaque dé, sa première valeur s'il a été relancé, sinon `null`), `kept` (pour chaque dé, s'il compte), `subtotal` (somme des dés gardés) et `span` (position dans le texte) |

### Jet complet

`rollDice(texte, rollDie)` enchaîne l'analyse, l'évaluation et la mise en forme. C'est la
fonction à utiliser pour lancer un jet saisi par un joueur ou par le MJ. Elle renvoie :

| Champ        | Contenu                                                     |
| ------------ | ----------------------------------------------------------- |
| `expression` | Forme canonique de l'expression : `2D6+3` devient `2d6 + 3` |
| `total`      | Résultat du jet                                             |
| `groups`     | Détail de chaque groupe de dés (voir plus haut)             |
| `detail`     | Texte lisible pour l'historique : `2d6 [3, 5] + 3 = 11`     |

Dans le texte de détail, les valeurs de chaque groupe sont écrites entre crochets juste après
lui, avec les mêmes parenthèses que la forme canonique : `(1d6 [5] + 2) * 2 = 14`. Les dés
écartés par `kh` ou `kl` sont écrits entre parenthèses, dans l'ordre du tirage :
`4d6kh3 [6, (1), 5, 4] = 15`. Un dé relancé est écrit avec sa première valeur, une flèche et sa
valeur finale : `2d6ro2 [1→5, 4] = 9`, ou `2d20ro1kh1 [12, (1→3)] = 12` quand il est aussi écarté. L'interface peut aussi les signaler à partir de `groups[].kept`,
par exemple en les barrant, avec un libellé « écarté » pour les lecteurs d'écran.

Elle lève une `DiceSyntaxError` si la saisie est invalide, et une `DiceEvaluationError` si le
jet est impossible.

### Erreur d'évaluation

Une erreur pendant le jet est une `DiceEvaluationError`, avec les mêmes champs qu'une
`DiceSyntaxError` (`code`, `message`, `span`, `details`).

| Code               | Cas                       | Exemple   | `details`             |
| ------------------ | ------------------------- | --------- | --------------------- |
| `DIVISION_BY_ZERO` | Un diviseur vaut 0 au jet | `1d6 / 0` | `divisor`, `position` |

Exemple de message : « Division par zéro : le diviseur « 0 » vaut 0 (position 5). »

## Probabilités

`diceProbabilities(arbre)` calcule, sans lancer de dés, ce qu'une expression peut donner. Le
web et le mobile peuvent l'appeler directement, sans passer par le serveur, par exemple pour
afficher le graphique des résultats possibles avant le jet.

| Champ                | Contenu                                                                                                              |
| -------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `min`, `max`         | Plus petit et plus grand résultat possible                                                                           |
| `mean`               | Moyenne des jets qui réussissent                                                                                     |
| `distribution`       | Chaque résultat possible, du plus petit au plus grand, avec sa probabilité parmi les jets qui réussissent (de 0 à 1) |
| `failureProbability` | Probabilité que le jet échoue par division par zéro (0 le plus souvent)                                              |
| `exact`              | `true` si le calcul est exact, `false` s'il vient d'une simulation                                                   |

### Calcul exact

- **Sommes** : la distribution d'un groupe de dés est obtenue par produit de convolution (en
  doublant le nombre de dés à chaque étape), et celles de deux sous-expressions reliées par `+` ou
  `-` sont combinées de la même façon.
- **Relance** (`ro`) : une face inférieure ou égale au seuil n'apparaît qu'après une relance
  (probabilité seuil / faces × 1 / faces) ; une face au-dessus apparaît du premier coup ou après
  une relance. Le reste du calcul est inchangé.
- **Dés gardés** (`kh`, `kl`) : programmation dynamique sur les faces, de la meilleure à la moins
  bonne. Pour chaque face, on compte combien des dés restants tombent dessus (coefficient
  binomial) ; les premiers dés rencontrés sont ceux qui sont gardés. Dès que le nombre de dés à
  garder est atteint, la somme gardée est connue.
- **Multiplication et division** : chaque paire de valeurs possibles est combinée, avec
  l'arrondi à l'entier inférieur pour la division.
- **Division par zéro** : les paires dont le diviseur vaut 0 sont retirées et comptent dans
  `failureProbability` (25 % pour `10 / (1d4 - 1)`). La distribution et la moyenne portent sur les
  jets qui réussissent. Si un diviseur vaut **toujours** 0 (`1d6 / 0`), aucun jet ne peut réussir :
  la fonction lève `DIVISION_BY_ZERO`, comme le jet lui-même.

Les tests comparent ces calculs à une énumération de tous les jets possibles, faite par
l'évaluateur lui-même, sur de petites expressions avec modificateurs, multiplications, divisions et
divisions par zéro.

### Garde-fou et simulation

Le coût de chaque étape est estimé **avant** de la calculer. Au-delà de 50 millions d'opérations
(`DEFAULT_MAX_OPERATIONS`, environ 200 ms), ou si une distribution s'étale sur plus d'un million de
valeurs, le calcul exact s'arrête et une **simulation** prend le relais :

- de 10 000 à 100 000 jets, pour au plus un million de dés lancés au total ;
- avec une graine fixe : une même expression donne toujours le même résultat ;
- `exact` vaut alors `false` : l'interface peut afficher « environ ». `min` et `max` sont les
  valeurs observées, pas forcément les extrêmes possibles.

Temps mesurés :

| Expression                                         | Méthode    | Temps         |
| -------------------------------------------------- | ---------- | ------------- |
| `2d6 + 5`, `4d6kh3`, `2d20ro1kh1`, `1d100 * 1d100` | exacte     | moins de 3 ms |
| `100d6`, `100d6kh50`, `50d20kh25`                  | exacte     | de 4 à 65 ms  |
| `100d100`                                          | exacte     | 145 ms        |
| `100d20kh50`, `50d100kh25`, `100d100kh50`          | simulation | 185 à 190 ms  |
| `100d100 + 100d100`, `(100d100) * (100d100)`       | simulation | 210 à 240 ms  |

L'écart entre simulation et calcul exact est faible : 772,09 contre 772,11 de moyenne pour
`100d20kh50`.

### Atteindre une valeur

`probabilityAtLeast(probabilités, valeur)` donne la probabilité qu'un jet atteigne une valeur ou
plus : chance de toucher une classe d'armure, de réussir un jet de sauvegarde contre un DD.

| Jet                     | Valeur | Probabilité |
| ----------------------- | ------ | ----------- |
| `1d20`                  | 11     | 50 %        |
| `1d20 + 5`              | 15     | 55 %        |
| `2d20kh1` (avantage)    | 11     | 75 %        |
| `2d20kl1` (désavantage) | 11     | 25 %        |

Un jet qui échoue par division par zéro n'atteint jamais la valeur : le résultat porte sur
l'ensemble des jets (50 % pour faire 5 ou plus sur `10 / (1d4 - 1)`). Si les probabilités viennent
d'une simulation (`exact: false`), le résultat est une estimation.

### Limite de précision

Une probabilité inférieure à 10⁻³⁰⁸ ne peut pas être représentée en JavaScript : le résultat
correspondant n'apparaît pas dans `distribution`. Pour un calcul exact, `min` et `max` restent
exacts, car ils viennent des bornes de la distribution (300 est possible sur
`100d20 + 100d20 + 100d20`, avec une probabilité d'environ 10⁻³⁹⁰), et les produits combinent
toujours les valeurs extrêmes.

## Serveur

Le serveur lance les jets avec `POST /dice/rolls` (module `apps/server/src/features/dice/`). Il
tire les dés lui-même avec `crypto.randomInt` et renvoie le résultat de `rollDice` : expression
canonique, total, groupes et détail, plus l'identifiant, le libellé et la date du jet. Chaque jet
est enregistré dans la table `dice_rolls`. L'historique n'est pas encore rattaché à une campagne
ni à un joueur. Une erreur du moteur est renvoyée en `400`, avec son code, son message et sa
position (`details.span`). Les routes sont décrites dans le README du serveur.

`GET /dice/rolls` renvoie l'historique page par page, du plus récent au plus ancien :
`{ rolls, nextCursor }`, `limit` jets par page (20 par défaut, 100 au plus). Pour la page suivante,
on passe `nextCursor` en `before` ; il vaut `null` à la dernière page. Le curseur est l'identifiant
du dernier jet de la page. Les jets sont triés par date puis par identifiant, et la reprise compare
les deux en base : deux jets tombés au même instant ne sont ni sautés ni répétés, même à la
microseconde près (une date JavaScript s'arrête à la milliseconde). Un curseur qui n'est pas un
identifiant est refusé (`INVALID_INPUT`), un curseur inconnu aussi (`UNKNOWN_CURSOR`).

### Table de jeu

Les jets de la table (`table:roll` pour le MJ, `table:player-roll` pour les joueurs) passent aussi par le moteur,
avec le même tirage sûr côté serveur. Ils gardent la même forme que les jets libres (expression
canonique, groupes de dés, détail), plus leur visibilité : `public`, ou `gm` pour un jet secret
qui n'est jamais envoyé aux joueurs. Ils restent dans l'historique de la table (50 derniers jets),
pas dans `dice_rolls` : cette table n'a pas encore de campagne ni de visibilité (#50), et un jet
secret n'y serait pas protégé.

Dans la vue MJ, le formulaire de jet est remplacé par le lanceur 3D (`GmDiceRoller`) : la même
palette et le même plateau que `/des`, plus le choix public ou secret. Sa fonction de lancer
(`rollAtTable`) envoie `table:roll` par la socket de la table au lieu de `POST /dice/rolls` ;
l'accusé de réception porte le jet tiré, que le plateau montre ensuite. Un refus du serveur est
affiché avec son message (`RollRefusedError`).

Les joueurs lancent aussi, depuis la vue joueurs (`PlayerDiceRoller`, `rollAsPlayer`), avec
`table:player-roll` : `{ campaignId, label, expression }`, sans visibilité, car un jet de joueur
est toujours public. Le joueur voit ses dés rouler sur son plateau ; le MJ et les autres joueurs
reçoivent le résultat dans le journal des jets, et une annonce pour les lecteurs d'écran. Chaque
jet de la table porte son auteur (`author : { id, name }`), affiché dans le journal (« Joueur 1 ·
Initiative (1d20) : 14 »). Le nom vient de l'annuaire de la campagne (`nameOf`) ; en attendant
les comptes (#50), l'annuaire de démonstration donne « MJ », « Joueur 1 » et « Joueur 2 ».

### Personnages

Les jets de personnage passent aussi par le moteur (`@epiquest/rules`) :

- `rollCheck(rollDie, modificateur, mode)` lance `1d20`, `2d20kh1` (avantage) ou `2d20kl1`
  (désavantage), plus le modificateur : tests, sauvegardes, compétences, attaques, initiative.
- `rollDamage(rollDie, dés, modificateur)` accepte toute la notation (`1d8`, `2d6 + 1d4`…) ; les
  dégâts ne descendent pas sous 0, et le détail le dit (`1d4 [1] - 3 = -2, dégâts ramenés à 0`).
- `rollAbilityScore(rollDie)` lance `4d6kh3` pour la création de personnage.
- `diceNotationSchema` (`@epiquest/schemas`), qui valide les dés des effets du SRD (dégâts,
  soins…), passe par `parseDiceExpression` : il accepte exactement ce que le moteur sait lancer.

Les jets de la fiche (`POST /characters/:id/rolls`, table `character_rolls`) ont le même format
que les autres : `expression`, `groups`, `detail`, `total`. La demande accepte `mode` (`normal`,
`advantage`, `disadvantage`), refusé sur des dégâts (`INVALID_ROLL`). Pour un jet caché, le joueur
reçoit `groups` vide et `detail` et `total` à `null`. La migration `0008` a supprimé les jets
enregistrés dans l'ancien format.

## Web

La page `/des` (`apps/web/src/features/dice/`) est un plateau de jeu en 3D. On choisit ses dés dans
une palette (d4, d6, d8, d10, d12, d20, d100), on règle un bonus de -30 à +30 et, avec un seul
d20, l'avantage ou le désavantage. Le bouton « Lancer les dés » envoie l'expression composée
(`2d20kh1 + 1d6 + 3`, par exemple) au serveur, et les dés roulent sur le plateau pendant qu'il
répond. Le composant `DiceRoller` reçoit la fonction de lancer en propriété, pour être réutilisé
dans d'autres vues (celle du MJ, par exemple) : il remplit le cadre que la vue lui donne, et
`@/features/dice` exporte aussi ses briques (`DiceTray`, `DicePalette`, `RollResult`). Le README de
`apps/web` montre comment les importer.

### Probabilités

Sous la palette, le bloc « Probabilités » montre ce que peut donner le jet composé, mis à jour à
chaque dé ajouté. Le calcul vient de `diceProbabilities` (`@epiquest/rules`), dans un Web Worker
gardé d'un calcul à l'autre (`odds/run-odds.ts`) ; sans Worker, il se fait sur la page.

- Jusqu'à 40 totaux possibles, une barre par total ; au-delà, une courbe lissée qui passe par
  chaque point sans dépasser (interpolation monotone : ni bosse, ni valeur sous zéro).
- Le champ « Atteindre au moins » (la CA d'une cible, le DD d'une sauvegarde) donne la chance
  d'obtenir cette valeur ou plus (`probabilityAtLeast`), annoncée aux lecteurs d'écran, et colore
  en doré la partie du graphique qui l'atteint. Une chance presque certaine s'écrit `> 99,9 %`,
  jamais `100 %`.
- Au survol, une info-bulle donne la probabilité du total et celle d'obtenir au moins ce total.
- « Tableau des valeurs » donne les mêmes chiffres total par total, pour le clavier et les lecteurs
  d'écran. Un jet trop grand pour le calcul exact est signalé comme une estimation.

### Historique

Le bouton « Historique » du plateau ouvre un tiroir par-dessus, à droite. Il liste les jets du
serveur, du plus récent au plus ancien (libellé ou expression, heure, total), 20 par 20 avec
« Voir plus ». La liste est rechargée à chaque ouverture, et un jet lancé pendant que le tiroir est
ouvert s'ajoute en haut. Un clic sur un jet montre son détail dé par dé et propose « Relancer ce
jet » : ses dés, son bonus et son avantage reviennent dans la palette, et on lance avec le bouton
habituel. La palette ne sait recomposer qu'une somme de dés et de constantes, plus l'avantage sur
un d20 seul (`paletteSetupFor`) ; pour un jet venu d'une autre vue (relance `ro`, dés soustraits,
multiplication…), le bouton est grisé et le tiroir dit pourquoi.

Le tiroir reçoit le focus à son ouverture ; Échap ou « Fermer » le referme et rend le focus au
bouton « Historique ». Les jets des autres joueurs n'arrivent pas en direct : ce sera le temps
réel (5.3). `DiceRoller` n'affiche le bouton que si la vue lui passe `history` (la page `/des` lui
passe `getDiceRolls`).

### Plateau 3D

Le plateau est dessiné avec three.js et animé avec le moteur physique cannon-es. Les deux
bibliothèques ne sont chargées que sur les pages qui affichent le plateau.

Le serveur décide du résultat (SEC-01). Le plateau ne fait que le montrer :

1. Le mouvement des dés est calculé à l'avance, dans un Web Worker, pendant que le serveur tire
   les dés (`tray/simulate.ts`). Si un dé finit penché contre un autre ou contre un bord, le calcul
   recommence avec un autre lancer, 8 fois au plus.
2. Pour chaque dé, on regarde quelle face finit en haut (le sommet du haut pour un d4).
3. On tourne la numérotation du dé, par une rotation qui laisse le dé inchangé, pour que cette
   face porte la valeur tirée (`tray/polyhedra.ts`). Le dé reste un vrai dé : chaque face porte un
   nombre différent, et les faces opposées gardent leur somme (7 pour un d6, 21 pour un d20).
4. Le mouvement est joué. Quand les dés s'arrêtent, le résultat détaillé s'affiche et il est
   annoncé aux lecteurs d'écran. Un d20 écarté par l'avantage devient gris.

### Bruitage

Chaque choc d'un dé s'entend, au moment où on le voit : sur le tapis, contre le bois du bord, ou
contre un autre dé. La simulation note les chocs au passage (image, surface, vitesse), et la scène
les joue quand l'animation atteint leur image. Un dé qui bascule sur une autre face frappe le tapis
sans le quitter : ce choc compte aussi.

Les sons viennent d'un enregistrement de vrais dés, découpé en 12 chocs isolés, rangés bout à bout
dans `apps/web/public/sons/des-chocs.wav` (un tous les 125 ms, 96 Ko). Chaque surface a ses chocs :
les plus sourds pour le tapis, étouffés par un filtre passe-bas comme par le velours ; les moyens
pour le bois, tels quels ; les plus clairs pour les chocs entre dés, éclaircis et un peu plus
aigus. Le volume suit la vitesse du choc, la vitesse de lecture varie un peu d'un choc à l'autre,
et 4 chocs au plus sont joués par image. Le fichier est chargé avec le plateau ; s'il manque, des
chocs synthétisés (Web Audio API) le remplacent.

Le bouton « Bruitage » coupe le son ; le réglage est gardé dans le navigateur. Le navigateur
n'autorise le son qu'après un clic sur la page ; sans animation (« réduire les animations »), aucun
choc n'est joué. La source de l'enregistrement est indiquée dans `NOTICE.md`.

Un d100 roule comme deux d10 : un pour les dizaines (00 à 90), un pour les unités (0 à 9) ;
« 00 » et « 0 » font 100. Le plateau accepte 24 dés au plus.

Le plateau est purement visuel (`aria-hidden`) : la palette, le bouton et le résultat suffisent au
clavier et au lecteur d'écran. Avec la préférence « réduire les animations », les dés apparaissent
directement à leur place finale. Sans WebGL, le plateau l'indique et le résultat s'affiche seul.

## Tests

```bash
pnpm --filter @epiquest/rules test                                      # tous les tests du paquet
pnpm --filter @epiquest/rules exec vitest run src/dice/parser.test.ts   # un seul fichier
```

Les tests couvrent chaque règle de la grammaire, chaque code d'erreur avec sa position, des
allers-retours entre `parseDiceExpression` et `formatDiceExpression`, et des comparaisons entre le
calcul des probabilités et une énumération de tous les jets possibles.

Côté web, `pnpm --filter @epiquest/web test` vérifie aussi que chaque dé du plateau peut montrer
chaque valeur sur chaque face sans doublon, et que la simulation est reproductible avec une même
graine.
