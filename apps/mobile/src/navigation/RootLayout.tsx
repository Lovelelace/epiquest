import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { View } from "react-native";
import { colors, FONT_FILES } from "../shared/theme";

const ground = { flex: 1, backgroundColor: colors["tavern-950"] };

/** Root of the app: fonts, status bar and the stack that holds the tabs. */
export default function RootLayout(): React.JSX.Element {
  const [areFontsLoaded, fontError] = useFonts(FONT_FILES);
  // Without its fonts the app stays usable with the system's: an error does not block it.
  if (!areFontsLoaded && !fontError) return <View style={ground} />;
  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: ground }} />
    </>
  );
}
