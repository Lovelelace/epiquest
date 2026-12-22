# @epiquest/mobile

Android mobile app built with [Expo](https://expo.dev) and
[Expo Router](https://docs.expo.dev/router/introduction/): character creation, character sheet
and dice rolling. It uses the same rules engine as the web app (`@epiquest/rules`).

Everything is drawn with native React Native components: the app contains no web view.

## Layout

```text
src/
├── app/               Expo Router routes: screen re-exports only
├── navigation/        root of the app and tab bar: brings the features together
├── features/          one folder per feature (see features/README.md)
└── shared/
    ├── api/           API address, calls validated by @epiquest/schemas, errors
    ├── components/    buttons, cards, fields, alerts, screen: use them in every screen
    ├── screens/       cross-cutting screens (home, about)
    └── theme/         colors and fonts of the "tavern" style, the same as on the web
```

## Running the app on a phone

Prerequisites: Node 22, pnpm, and [Expo Go](https://expo.dev/go) on an Android phone, on the
**same Wi-Fi network** as the computer.

```bash
docker compose watch                      # API on port 3000, in a first terminal
pnpm --filter @epiquest/mobile dev        # Metro, in a second one: scan the QR code with Expo Go
```

The app calls the API on the computer that serves it, whose address is in the QR code: there is
nothing to configure. The home screen says whether the server answers and which address it tried.

| Problem                           | What to do                                                                                                              |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| "Server unreachable"              | Open `http://<computer address>:3000/health` in the phone's browser. No answer: the firewall blocks port 3000           |
| The phone cannot join the network | Plug it in with USB debugging on, then `adb reverse tcp:3000 tcp:3000` and `adb reverse tcp:8081 tcp:8081`              |
| Another API address               | `EXPO_PUBLIC_API_URL=https://… pnpm --filter @epiquest/mobile dev`                                                      |
| "Project is incompatible"         | Expo Go only runs one SDK version: install the one for the project's SDK from <https://expo.dev/go>, not the newest one |

With an emulator (Android Studio): `pnpm --filter @epiquest/mobile android`.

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
