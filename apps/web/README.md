# @epiquest/web

The product's web client: character creation and character sheet, GM view and player view
(second screen), built with [Next.js](https://nextjs.org) (App Router) and
[Tailwind CSS](https://tailwindcss.com). Next.js holds no server logic: all data goes through the
NestJS API (`NEXT_PUBLIC_API_URL`).

## Layout

```text
src/
├── app/               routes (App Router), kept thin: they assemble the features' components
├── features/          one folder per feature (see features/README.md)
└── shared/
    ├── components/    reusable accessible UI components
    └── lib/           cross-cutting utilities (API URL…)
```

## Commands

| Command                             | Purpose                                     |
| ----------------------------------- | ------------------------------------------- |
| `pnpm --filter @epiquest/web dev`   | Development server on http://localhost:3001 |
| `pnpm --filter @epiquest/web test`  | Tests (Vitest, Testing Library, axe checks) |
| `pnpm --filter @epiquest/web build` | Production build                            |
| `pnpm --filter @epiquest/web start` | Starts the production build                 |

Environment variables: `NEXT_PUBLIC_API_URL` (see `.env.example`).

## Dice roller

The `/dice` page is a 3D dice tray: you pick your dice from a palette, set the bonus and
advantage, then "Roll the dice" sets them rolling. The server rolls the dice (`POST /dice/rolls`)
and the tray makes them stop on those values (see `docs/technical/dice.md`). The tray uses
three.js and cannon-es, loaded only on this page.

The `/dice` page shows the dice roller full screen. Everything goes through `@/features/dice`,
which exports the complete dice roller and its building blocks; another view (the GM view, for
example) imports it without copying anything.

### The complete dice roller

`DiceRoller` contains the palette, the 3D dice tray, the roll button, the "Sound effects" button
and the result. It fills its parent: the hosting view gives it its size. Its layout follows the
width of that frame (container queries), not the width of the screen: from 48rem, the palette is
to the left of the tray; when narrower, it moves above it.

It receives the function that makes the roll (`roll`) as a prop, without knowing how that function
works. The `/dice` page passes it the `postDiceRoll` HTTP call; a campaign view can pass its own
sender.

```tsx
import { DiceRoller, EMPTY_POOL, getDiceRolls, postDiceRoll } from "@/features/dice";

// Full screen, with the history
<main className="h-dvh">
  <DiceRoller roll={postDiceRoll} history={getDiceRolls} />
</main>

// In a GM view panel, starting with two d6
<section className="h-[600px]">
  <DiceRoller
    roll={postDiceRoll}
    initialPool={{ ...EMPTY_POOL, 6: 2 }}
    onRolled={(roll) => addToHistory(roll)}
  />
</section>
```

### The building blocks

For another layout, the pieces can be used on their own:

- `DiceTray`: the 3D dice tray, with its sound effects (`sound`, on by default). It fills its frame
  (`className`), accepts elements on top of it (`children`) and exposes `roll(kinds, results)`
  through its `ref`.
- `DicePalette`: the dice buttons, the bonus and advantage, controlled by the view.
- `DiceOdds`: the odds of an expression (chart, chance of reaching a value, table), computed in a
  Web Worker.
- `DiceHistory`: the history drawer, with `getDiceRolls` to load it and `paletteSetupFor` to put
  a roll back into the palette.
- `RollResult`: the details of a roll, die by die.
- `buildExpression`, `plannedGroups`, `physicalKinds`, `physicalResults`: go from a dice selection
  to the expression sent to the server, then to the dice to show on the tray.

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

Accessibility: the tray is purely visual; the palette and the button work with the keyboard, the
result is announced in a `role="status"` region once the dice have stopped, and dropped dice are
described in words. With "reduce motion", the dice appear directly in their final position.

## Game table (GM view and player view)

- `/campaigns/<id>/gm`: GM view (full state). The "Open the player view" link opens
  `/campaigns/<id>/players` in a second window, to be placed on a shared screen.
- GM commands, all keyboard accessible: token selection, movement (buttons, or arrow keys when a
  movement button has focus), visibility, HP, fog of war by rectangular area (or by clicking a
  cell), public or secret rolls. The server validates and broadcasts every action.
- `/campaigns/<id>/players`: read-only player view, updated live through Socket.IO. It only shows
  what the server sends, already filtered.

Temporary, until accounts are wired in: the user is picked in the URL with `?utilisateur=`
(`demo-gm` by default, or `demo-player-1`, `demo-player-2`). The home page leads to the server's
demo campaign.
