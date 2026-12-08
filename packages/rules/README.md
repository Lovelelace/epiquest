# @epiquest/rules

Moteur de règles partagé par le serveur, le web et le mobile. Uniquement des fonctions pures : pas de réseau, de base de données, d'horloge ni d'aléatoire propre, l'aléatoire étant toujours injecté (voir `specs/01-architecture.md`, ARCH-08 à ARCH-10).

## API publique

Tout passe par `src/index.ts`.

- **Caractéristiques** : `abilityModifier`, `proficiencyBonus`.
- **Personnage** (`src/character/`) : `deriveStatistics(build)` calcule toutes les statistiques dérivées d'un personnage dont les choix sont déjà résolus avec les données SRD (`CharacterBuild`). Chaque statistique a aussi sa propre fonction : `finalAbilityScores`, `abilityModifiers`, `savingThrows`, `skillModifiers`, `armorClass`, `hitPointMaximum`, `averageHitDieGain`, `spellSlots`, `spellcastingStatistics`, `carryingStatus`, `speed`.
- **Validation** : `validateCharacterChoices(choices, rules)` renvoie la liste des erreurs (`code` stable, `message` en français, `path` du champ) ; vide si les choix sont valides. `CreationRules` décrit ce que la classe, l'espèce et l'historique autorisent. Le serveur l'applique avant d'enregistrer (il fait autorité), l'assistant web l'utilise pour guider le joueur.

- **Dés** (`src/dice/`) : `parseDiceExpression(texte)` analyse la notation (`2d6 + 3`, `(1d6 + 2) * 2`, `2d20kh1`, `4d6kh3`, `2d6ro2`…) et renvoie son arbre, ou lève une `DiceSyntaxError` avec un `code` stable et la position de l'erreur. `formatDiceExpression(arbre)` en donne la forme canonique. `rollDice(texte, rollDie)` lance un jet complet et renvoie le total, le détail de chaque dé et un texte lisible (`2d6 [3, 5] + 3 = 11`). `diceProbabilities(arbre)` calcule, sans lancer de dés, le minimum, le maximum, la moyenne, la probabilité de chaque résultat et la probabilité d'échec (division par zéro) ; au-delà d'un budget de calcul, le résultat vient d'une simulation (`exact: false`). `probabilityAtLeast(probabilités, valeur)` donne la chance d'atteindre une valeur ou plus (toucher une CA, réussir contre un DD). Le tirage d'un dé est le type `RollDie`, toujours injecté : `createSeededRandom(graine)` et `createSequenceRandom(valeurs)` fournissent des tirages prévisibles pour les tests ; le serveur fournit le tirage sûr. La notation, la grammaire et les codes d'erreur sont décrits dans [docs/technique/des.md](../../docs/technique/des.md).

- **Carte** (`src/map/`) : murs sur les bords des cases d'une grille carrée (ADR 0004). `wallOnSide(case, côté)` donne le mur d'un côté de case sous sa forme unique, `isInteriorWall(mur, taille)` refuse les murs du pourtour, `cellsAlongWall(mur)` donne les deux cases qu'il sépare, `isMoveBlocked(murs, taille, départ, arrivée)` dit si les murs empêchent un déplacement (pas vers une case voisine à travers un mur, ou aucun chemin pour un déplacement plus long).

Le serveur traduit les données SRD de la base en `ClassData`, `SpeciesData` et `ArmorData` avant d'appeler le moteur. Le moteur ne connaît pas la base.

## Règles appliquées

| Statistique         | Règle                                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------------------- |
| Classe d'armure     | Meilleure formule de base (sans armure, armure, défense sans armure), puis bouclier +2 et bonus         |
| Armure              | Légère : toute la Dex. Intermédiaire : Dex plafonnée. Lourde : Dex ignorée, -10 pieds sans la Force     |
| Points de vie       | Dé maximal au niveau 1, puis jet ou moyenne (`d/2 + 1`), + Con et bonus d'espèce à chaque niveau        |
| Emplacements        | Table du lanceur complet ; demi-lanceur à `ceil(niveau / 2)` dès le niveau 2 ; magie de pacte à part    |
| Encombrement        | Règle optionnelle : > 5 × For encombré (-10), > 10 × For lourdement (-20), > 15 × For vitesse à 5 pieds |
| DD et attaque sorts | 8 + maîtrise + modificateur, et maîtrise + modificateur                                                 |

## Tests

```sh
pnpm --filter @epiquest/rules test
```
