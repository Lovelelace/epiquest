import * as SecureStore from "expo-secure-store";

const KEY = "epiquest_session";

/** The stored session token, or `null`: also when Android can no longer decrypt it. */
export async function readStoredToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(KEY);
  } catch {
    return null;
  }
}

/** Keeps the token, encrypted by the Android Keystore (SEC-05). */
export function storeToken(token: string): Promise<void> {
  return SecureStore.setItemAsync(KEY, token);
}

export function deleteStoredToken(): Promise<void> {
  return SecureStore.deleteItemAsync(KEY);
}
