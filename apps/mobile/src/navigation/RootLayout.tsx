import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { View } from "react-native";
import { AccountProvider } from "../features/account";
import { colors, FONT_FILES, fonts } from "../shared/theme";

const ground = { flex: 1, backgroundColor: colors["tavern-950"] };

/** Bar of the screens opened over the tabs, with the way back. */
const header = {
  headerStyle: { backgroundColor: colors["tavern-night"] },
  headerShadowVisible: false,
  headerTintColor: colors["gold-400"],
  headerTitleStyle: { fontFamily: fonts.display },
};

/** Root of the app: fonts, account, status bar and the stack that holds the tabs. */
export default function RootLayout(): React.JSX.Element {
  const [areFontsLoaded, fontError] = useFonts(FONT_FILES);
  // Without its fonts the app stays usable with the system's: an error does not block it.
  if (!areFontsLoaded && !fontError) return <View style={ground} />;
  return (
    <AccountProvider>
      <StatusBar style="light" />
      <Stack screenOptions={{ contentStyle: ground, ...header }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="sign-in" options={{ title: "Sign in" }} />
        <Stack.Screen name="sign-up" options={{ title: "Create an account" }} />
      </Stack>
    </AccountProvider>
  );
}
