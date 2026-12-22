import type { ConfigContext, ExpoConfig } from "expo/config";

/**
 * Completes `app.json` for the APK build:
 * - Android refuses plain HTTP in an APK. It is only allowed when the API address itself is in
 *   HTTP (a computer on the local network); with an HTTPS server, the refusal stays.
 * - Android only updates an app with a build number that does not go down: the CI's run number.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const usesCleartextTraffic = process.env.EXPO_PUBLIC_API_URL?.startsWith("http://") ?? false;
  return {
    ...config,
    name: config.name ?? "EpiQuest",
    slug: config.slug ?? "epiquest",
    android: { ...config.android, versionCode: Number(process.env.ANDROID_VERSION_CODE ?? 1) },
    plugins: [
      ...(config.plugins ?? []),
      ["expo-build-properties", { android: { usesCleartextTraffic } }],
    ],
  };
};
