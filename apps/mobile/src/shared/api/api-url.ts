import Constants from "expo-constants";

const API_PORT = 3000;

/**
 * Base URL of the NestJS API, without a trailing slash:
 * - `EXPO_PUBLIC_API_URL` when it is set: always the case for an APK;
 * - otherwise, in development, the computer that serves the app: the phone got its address from
 *   the QR code, and the API runs on the same computer;
 * - otherwise `localhost`, which reaches the computer after `adb reverse tcp:3000 tcp:3000`.
 */
export function resolveApiUrl(
  configured: string | undefined,
  devServer: string | undefined,
): string {
  if (configured) return configured.replace(/\/+$/, "");
  const host = devServer?.split(":")[0];
  return `http://${host || "localhost"}:${API_PORT}`;
}

export const API_URL = resolveApiUrl(
  process.env.EXPO_PUBLIC_API_URL,
  Constants.expoConfig?.hostUri,
);
