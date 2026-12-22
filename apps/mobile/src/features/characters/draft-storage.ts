import * as SecureStore from "expo-secure-store";

const KEY = "epiquest_character_draft";

/** The draft started on this phone, to come back to it after closing the app. */
export async function readDraftId(): Promise<string | null> {
  return SecureStore.getItemAsync(KEY).catch(() => null);
}

/** Without a working storage, the draft is only lost when the app closes. */
export async function storeDraftId(id: string): Promise<void> {
  await SecureStore.setItemAsync(KEY, id).catch(() => undefined);
}

export async function forgetDraftId(): Promise<void> {
  await SecureStore.deleteItemAsync(KEY).catch(() => undefined);
}
