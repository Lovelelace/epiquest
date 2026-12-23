import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { Tabs } from "expo-router/js-tabs";
import type { ComponentProps } from "react";
import { useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts } from "../shared/theme";

type IconName = ComponentProps<typeof MaterialCommunityIcons>["name"];

const ACTIVE = colors["gold-400"];
const INACTIVE = colors["parchment-300"];

/** The bar's icons are decorative: each tab has its name under it. */
const icon = (name: IconName) =>
  function TabIcon({ focused, size }: { focused: boolean; size: number }) {
    return <MaterialCommunityIcons name={name} color={focused ? ACTIVE : INACTIVE} size={size} />;
  };

/** The main menu, at the bottom of the screen. Each feature adds its tab here. */
export default function TabsLayout(): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  // Room for the icon and for the name at the phone's text size (A11Y-18).
  const height = 44 + 22 * fontScale + insets.bottom;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: ACTIVE,
        tabBarInactiveTintColor: INACTIVE,
        tabBarStyle: {
          height,
          paddingTop: 4,
          backgroundColor: colors["tavern-night"],
          borderTopColor: colors["tavern-600"],
        },
        // 11: the longest name, "Characters", fits a 360 dp wide phone.
        tabBarLabelStyle: { fontFamily: fonts.bodyStrong, fontSize: 11 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Home", tabBarIcon: icon("home-variant") }} />
      <Tabs.Screen
        name="characters"
        options={{ title: "Characters", tabBarIcon: icon("shield-account") }}
      />
      <Tabs.Screen name="games" options={{ title: "Games", tabBarIcon: icon("map") }} />
      <Tabs.Screen name="dice" options={{ title: "Dice", tabBarIcon: icon("dice-d20") }} />
      <Tabs.Screen name="account" options={{ title: "Account", tabBarIcon: icon("account") }} />
    </Tabs>
  );
}
