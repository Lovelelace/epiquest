import { Cinzel_700Bold } from "@expo-google-fonts/cinzel/700Bold";
import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";

/** Font files to load before the first screen. */
export const FONT_FILES = { Cinzel_700Bold, Inter_400Regular, Inter_600SemiBold };

/**
 * Font names for styles. Android picks a weight by its font name: never add `fontWeight` to
 * them.
 */
export const fonts = {
  display: "Cinzel_700Bold",
  body: "Inter_400Regular",
  bodyStrong: "Inter_600SemiBold",
} as const satisfies Record<string, keyof typeof FONT_FILES>;
