# @epiquest/mobile

Android mobile app built with [Expo](https://expo.dev) and
[Expo Router](https://docs.expo.dev/router/introduction/): character creation, character sheet
and dice rolling. It uses the same rules engine as the web app (`@epiquest/rules`).

## Layout

```text
src/
├── app/               Expo Router routes: screen re-exports only
├── features/          one folder per feature (see features/README.md)
└── shared/
    └── screens/       cross-cutting screens (home…)
```

## Running the app

Prerequisites: Node 22, pnpm, and either an Android phone with
[Expo Go](https://expo.dev/go) or an Android emulator (Android Studio).

```bash
pnpm --filter @epiquest/mobile dev        # starts Metro, then scan the QR code with Expo Go
pnpm --filter @epiquest/mobile android    # opens the Android emulator directly
```

The mobile app does not run in Docker.

## Commands

| Command                                    | Purpose                            |
| ------------------------------------------ | ---------------------------------- |
| `pnpm --filter @epiquest/mobile dev`       | Metro development server           |
| `pnpm --filter @epiquest/mobile test`      | Tests (jest-expo, Testing Library) |
| `pnpm --filter @epiquest/mobile typecheck` | Type checking                      |

## Coming soon

- APK build in CI (pipeline artifact), with the app's Android identifier.
- Icon and splash screen, to be created with the visual identity.

Expo package versions must stay compatible with the SDK: to add one, use
`pnpm --filter @epiquest/mobile exec expo install <package>`.
