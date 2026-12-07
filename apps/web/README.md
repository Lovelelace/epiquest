# @epiquest/web

Client web du produit : création et fiche de personnage, vue MJ et vue joueurs (second écran),
avec [Next.js](https://nextjs.org) (App Router) et [Tailwind CSS](https://tailwindcss.com).
Next.js ne contient aucune logique serveur : toutes les données passent par l'API NestJS
(`NEXT_PUBLIC_API_URL`).

## Organisation

```text
src/
├── app/               routes (App Router), minces : elles assemblent les composants des features
├── features/          un dossier par feature (voir features/README.md)
└── shared/
    ├── components/    composants d'interface accessibles réutilisables
    └── lib/           utilitaires transverses (URL de l'API…)
```

## Commandes

| Commande                            | Rôle                                               |
| ----------------------------------- | -------------------------------------------------- |
| `pnpm --filter @epiquest/web dev`   | Serveur de développement sur http://localhost:3001 |
| `pnpm --filter @epiquest/web test`  | Tests (Vitest, Testing Library, contrôle axe)      |
| `pnpm --filter @epiquest/web build` | Build de production                                |
| `pnpm --filter @epiquest/web start` | Lance le build de production                       |

Variables d'environnement : `NEXT_PUBLIC_API_URL` (voir `.env.example`).

## Lanceur de dés

La page `/des` est un plateau de dés en 3D : on choisit ses dés dans une palette, on règle le bonus
et l'avantage, puis « Lancer les dés » les fait rouler. Le serveur tire les dés
(`POST /dice/rolls`) et le plateau les fait s'arrêter sur ces valeurs (voir
`docs/technique/des.md`). Le plateau utilise three.js et cannon-es, chargés seulement sur cette page.

La page `/des` affiche le lanceur en plein écran. Tout passe par `@/features/dice`, qui exporte le
lanceur complet et ses briques ; une autre vue (la vue MJ, par exemple) l'importe sans rien copier.

### Le lanceur complet

`DiceRoller` contient la palette, le plateau 3D, le bouton de lancer, le bouton « Bruitage » et le
résultat. Il remplit son
parent : la vue qui l'accueille lui donne sa taille. Sa mise en page suit la largeur de ce cadre
(requêtes de conteneur), pas celle de l'écran : à partir de 48rem, la palette est à gauche du
plateau ; plus étroit, elle passe au-dessus.

Il reçoit en propriété la fonction qui lance le jet (`roll`), sans savoir comment elle le fait. La
page `/des` lui passe l'appel HTTP `postDiceRoll` ; une vue de campagne pourra passer son propre
envoi.

```tsx
import { DiceRoller, EMPTY_POOL, getDiceRolls, postDiceRoll } from "@/features/dice";

// Plein écran, avec l'historique
<main className="h-dvh">
  <DiceRoller roll={postDiceRoll} history={getDiceRolls} />
</main>

// Dans un panneau de la vue MJ, avec deux d6 au départ
<section className="h-[600px]">
  <DiceRoller
    roll={postDiceRoll}
    initialPool={{ ...EMPTY_POOL, 6: 2 }}
    onRolled={(roll) => addToHistory(roll)}
  />
</section>
```

### Les briques

Pour une autre mise en page, les morceaux s'utilisent seuls :

- `DiceTray` : le plateau 3D, avec son bruitage (`sound`, activé par défaut). Il remplit son cadre
  (`className`), accepte des éléments par-dessus (`children`) et expose `roll(kinds, results)` par
  sa `ref`.
- `DicePalette` : les boutons de dés, le bonus et l'avantage, contrôlés par la vue.
- `DiceOdds` : les probabilités d'une expression (graphique, chance d'atteindre une valeur,
  tableau), calculées dans un Web Worker.
- `DiceHistory` : le tiroir de l'historique, avec `getDiceRolls` pour le charger et
  `paletteSetupFor` pour remettre un jet dans la palette.
- `RollResult` : le détail d'un jet, dé par dé.
- `buildExpression`, `plannedGroups`, `physicalKinds`, `physicalResults` : passer d'une sélection de
  dés à l'expression envoyée au serveur, puis aux dés à montrer sur le plateau.

```tsx
const tray = useRef<DiceTrayHandle>(null);
const planned = plannedGroups(pool, mode);
const kinds = physicalKinds(planned);

async function launch() {
  const request = postDiceRoll({ expression: buildExpression(pool, bonus, mode) });
  await tray.current?.roll(
    kinds,
    request.then((r) => physicalResults(planned, r.groups)),
  );
  show(await request);
}

<DiceTray ref={tray} kinds={kinds} className="h-80 rounded-2xl" />;
```

Accessibilité : le plateau est purement visuel ; la palette et le bouton se pilotent au clavier, le
résultat est annoncé dans une zone `role="status"` une fois les dés arrêtés, et les dés écartés sont
décrits en toutes lettres. Avec « réduire les animations », les dés apparaissent directement à leur
place.

## Table de jeu (vue MJ et vue joueurs)

- `/campagnes/<id>/mj` : vue MJ (état complet). Le lien « Ouvrir la vue joueurs » ouvre
  `/campagnes/<id>/joueurs` dans une seconde fenêtre, à placer sur un écran partagé.
- Commandes du MJ, toutes au clavier : sélection d'un jeton, déplacement (boutons, ou flèches
  quand un bouton de déplacement a le focus), visibilité, PV, brouillard par zone rectangulaire
  (ou clic sur une case), jets publics ou secrets. Le serveur valide et diffuse chaque action.
- `/campagnes/<id>/joueurs` : vue joueurs en lecture seule, mise à jour en direct par
  Socket.IO. Elle n'affiche que ce que le serveur envoie, déjà filtré.

Provisoire, en attendant les comptes : l'utilisateur est choisi dans l'URL avec
`?utilisateur=` (`demo-gm` par défaut, ou `demo-player-1`, `demo-player-2`). La page d'accueil
mène à la campagne de démonstration du serveur.
