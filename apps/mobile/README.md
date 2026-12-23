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
pnpm --filter "@epiquest/mobile^..." build # in a second one: compiles the shared packages the app reads
pnpm --filter @epiquest/mobile dev        # Metro: scan the QR code with Expo Go
```

The app calls the API on the computer that serves it, whose address is in the QR code: there is
nothing to configure. Run the `build` line again when a shared package changes (`git pull`). The home screen says whether the server answers and which address it tried.

| Problem                           | What to do                                                                                                                     |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| "Server unreachable"              | Open `http://<computer address>:3000/health` in the phone's browser. No answer: the firewall blocks port 3000                  |
| The phone cannot join the network | Plug it in with USB debugging on, then `adb reverse tcp:3000 tcp:3000` and `adb reverse tcp:8081 tcp:8081`                     |
| Another API address               | `EXPO_PUBLIC_API_URL=https://… pnpm --filter @epiquest/mobile dev`                                                             |
| Links in shared invitations       | `EXPO_PUBLIC_WEB_URL=https://… pnpm --filter @epiquest/mobile dev`: the website's address. Without it, only the code is shared |
| "Project is incompatible"         | Expo Go only runs one SDK version: install the one for the project's SDK from <https://expo.dev/go>, not the newest one        |

With an emulator (Android Studio): `pnpm --filter @epiquest/mobile android`.

The mobile app does not run in Docker.

## Commands

| Command                                    | Purpose                            |
| ------------------------------------------ | ---------------------------------- |
| `pnpm --filter @epiquest/mobile dev`       | Metro development server           |
| `pnpm --filter @epiquest/mobile test`      | Tests (jest-expo, Testing Library) |
| `pnpm --filter @epiquest/mobile typecheck` | Type checking                      |

## The 3D dice

The tray is drawn with three.js in a native OpenGL view (`expo-gl`), not in a web view. The web
computes the physics of each roll; a phone would take seconds for many dice. The app therefore
replays real throws, recorded once with the same physics engine and settings, and turns each die
beforehand so that it lands on the value rolled by the server.

| Command                                      | Output, committed                                             |
| -------------------------------------------- | ------------------------------------------------------------- |
| `pnpm --filter @epiquest/mobile dice:record` | `src/features/dice/tray/throws.json`: the recorded throws     |
| `pnpm --filter @epiquest/mobile dice:digits` | `src/features/dice/tray/digits.json`: the numbers of the dice |

## Building the APK

The "Mobile APK" workflow builds it on each change of the app in `develop`, or by hand (Actions →
Mobile APK → Run workflow, once the workflow is on the default branch). The APK is in the
artifacts of the run: unzip it, copy it to the phone and open it there.

The address of the API is written in the app when it is built: the `api_url` field of the
workflow, otherwise the repository variable `MOBILE_API_URL` (Settings → Secrets and variables →
Actions → Variables). An `http://` address, for a computer on the local network, is accepted;
the app then allows plain HTTP. With an `https://` address, Android keeps refusing it.

The repository variable `MOBILE_WEB_URL` is the website's address, added as a link to the invitations
shared from the app. Without it, the app shares the code only.

The APK contains 64-bit ARM code only and is signed with a development key: it installs on a
recent phone, not on the Play Store.

The native project (`android/`) is generated by `expo prebuild` from `app.json` and
`app.config.ts`: it is not committed and must not be edited. The icons come from
`assets/logo.svg`.

Expo package versions must stay compatible with the SDK: to add one, use
`pnpm --filter @epiquest/mobile exec expo install <package>`.
