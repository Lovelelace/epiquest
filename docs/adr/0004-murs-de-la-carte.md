# 0004 — Murs de la carte

- Statut : Proposée
- Date : 2026-12-07
- Issue : #90 (suivi : #89)

## Contexte

Le sujet demande des murs et des portes qui bloquent les déplacements et la vue, puis un
brouillard révélé automatiquement par la ligne de vue. La carte de la table n'avait jusqu'ici
qu'un nom et une taille de grille (`tableMapSchema`). Il faut un format de murs partagé par le
moteur de règles (déplacements, puis ligne de vue), le serveur (validation, filtrage de la vue
joueurs) et les clients (affichage, édition), qui reste valide quand la carte passera en base.

Cet ADR ne couvre que les murs sur une grille carrée. Le stockage des cartes en base, l'image de
fond et la grille hexagonale feront l'objet d'ADR séparés.

## Options envisagées

1. **Murs sur les bords des cases** : un mur occupe le bord commun à deux cases voisines.
2. **Segments libres** entre deux points quelconques (coordonnées en pixels ou en cases
   fractionnaires), comme Foundry ou le format Universal VTT.
3. **Cases murs** : une case entière est un mur, infranchissable et opaque.

## Décision

Option 1. Un mur est `{ orientation, column, row }` (`wallSchema`, `@epiquest/schemas`) :

- `vertical` : bord gauche de la case (`column`, `row`), entre les colonnes `column - 1` et
  `column` ;
- `horizontal` : bord haut de la case (`column`, `row`), entre les lignes `row - 1` et `row`.

Chaque bord a ainsi une seule écriture. Un mur sur le pourtour de la carte est refusé : le bord
de la carte arrête déjà tout. La carte porte la liste de ses murs (`map.walls`).

Pour la ligne de vue, un mur se lit directement comme un segment entre deux sommets de la grille :
de (`column`, `row`) à (`column`, `row + 1`) s'il est vertical, à (`column + 1`, `row`) s'il est
horizontal.

Les fonctions de calcul sont pures et vivent dans `@epiquest/rules` (`src/map/`) : bord d'une case
(`wallOnSide`), cases séparées par un mur (`cellsAlongWall`), déplacement bloqué
(`isMoveBlocked`).

**Déplacements** : un pas vers une case voisine est bloqué si un mur occupe le bord commun. Un
déplacement plus long est accepté s'il existe un chemin de cases voisines qui ne traverse aucun
mur. Le MJ ne peut donc pas faire traverser un mur à un jeton ; une action « placer
n'importe où » explicite pourra s'ajouter plus tard.

**Vue joueurs** : un mur n'est envoyé aux joueurs que si au moins une des deux cases qu'il sépare
est révélée. Le plan d'une zone encore dans le brouillard ne fuit pas (SEC-08).

L'option 2 est plus souple (murs en diagonale, salles rondes) mais demande une géométrie plus
lourde pour bloquer les déplacements case par case et une édition plus difficile au clavier.
L'option 3 gaspille des cases et ne permet pas les murs fins entre deux pièces.

## Conséquences

- Les murs s'éditent au clavier (case et côté) et à la souris (côté le plus proche du clic).
- Les portes s'ajouteront au même format : un champ facultatif (par exemple
  `door: { isOpen }`), une porte ouverte ne bloquant ni le passage ni la vue. Aucune donnée
  existante ne sera à migrer.
- Un import Universal VTT devra convertir ses segments libres en bords de cases (arrondi), avec
  une perte pour les murs en diagonale.
- `tableMapSchema` met `walls` à `[]` par défaut : un état enregistré avant ce changement reste
  valide.
