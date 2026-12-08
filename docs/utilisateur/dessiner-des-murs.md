# Dessiner des murs sur la carte

Pour le maître du jeu, depuis la vue MJ d'une campagne (`/campagnes/<campagne>/mj`).

Un mur se place sur le bord entre deux cases. Il empêche les jetons de le traverser. Les joueurs
ne voient un mur que si au moins une des deux cases qu'il sépare est révélée : le plan d'une zone
encore dans le brouillard reste secret.

## À la souris

1. Au-dessus de la carte, dans « Un clic sur la carte », choisissez « Pose ou retire le mur du
   côté le plus proche ».
2. Cliquez dans une case, près du bord où vous voulez le mur. Un clic près du bord droit pose le
   mur à droite de la case.
3. Cliquez de nouveau au même endroit pour retirer le mur.

Revenez à « Révèle ou recouvre la case » pour gérer le brouillard au clic.

## Au clavier

Dans les commandes du MJ, le formulaire « Murs » pose une ligne de murs en une fois :

1. Saisissez la case de départ et la case d'arrivée (colonnes et lignes comptées à partir de 1).
2. Choisissez le côté des cases : haut, bas, gauche ou droite.
3. Validez avec « Poser les murs », ou utilisez « Retirer les murs ».

Exemple : de la colonne 3, ligne 2 à la colonne 3, ligne 6, côté droite, construit un mur
vertical de cinq cases à droite de la colonne 3.

Le résultat est annoncé aux lecteurs d'écran. La liste « Murs », sous le tableau des jetons, décrit
chaque mur en texte.

## Déplacer un jeton près d'un mur

Un jeton ne peut pas faire un pas à travers un mur : le serveur refuse et le message « Un mur
bloque ce déplacement » s'affiche. Pour entrer dans une pièce, passez par une ouverture.

## Limites actuelles

- Les murs sont perdus au redémarrage du serveur : les cartes ne sont pas encore enregistrées en
  base.
- Pas encore de portes, ni de ligne de vue : les murs ne cachent pas encore ce qui est derrière eux.
