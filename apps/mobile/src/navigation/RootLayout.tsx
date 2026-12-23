import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { AccountProvider } from "../features/account";
import { colors, FONT_FILES, fonts } from "../shared/theme";

// The splash screen stays until the fonts are loaded.
void SplashScreen.preventAutoHideAsync();

const ground = { flex: 1, backgroundColor: colors["tavern-950"] };

/** Bar of the screens opened over the tabs, with the way back. */
const header = {
  headerStyle: { backgroundColor: colors["tavern-night"] },
  headerShadowVisible: false,
  headerTintColor: colors["gold-400"],
  headerTitleStyle: { fontFamily: fonts.display },
};

/** Root of the app: fonts, account, status bar and the stack that holds the tabs. */
export default function RootLayout(): React.JSX.Element | null {
  const [areFontsLoaded, fontError] = useFonts(FONT_FILES);
  // Without its fonts the app stays usable with the system's: an error does not block it.
  const isReady = areFontsLoaded || fontError !== null;

  useEffect(() => {
    if (isReady) SplashScreen.hide();
  }, [isReady]);

  if (!isReady) return null;
  return (
    <AccountProvider>
      <StatusBar style="light" />
      <Stack screenOptions={{ contentStyle: ground, ...header }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="about" options={{ title: "About" }} />
        <Stack.Screen name="character-draft/[id]" options={{ title: "New character" }} />
        <Stack.Screen name="characters/[id]" options={{ title: "Character sheet" }} />
        <Stack.Screen name="dice-history" options={{ title: "Roll history" }} />
        <Stack.Screen name="games/[id]" options={{ title: "Lobby" }} />
        <Stack.Screen
          name="games/[id]/characters/[userId]"
          options={{ title: "Character sheet" }}
        />
        <Stack.Screen name="games/new" options={{ title: "New game" }} />
        <Stack.Screen name="join/[code]" options={{ title: "Invitation" }} />
        <Stack.Screen name="level-up/[id]" options={{ title: "Level up" }} />
        <Stack.Screen name="sign-in" options={{ title: "Sign in" }} />
        <Stack.Screen name="sign-up" options={{ title: "Create an account" }} />
        <Stack.Screen name="table/[id]" options={{ title: "Table" }} />
      </Stack>
    </AccountProvider>
  );
}
