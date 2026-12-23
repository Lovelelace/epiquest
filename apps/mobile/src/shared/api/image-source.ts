import type { ImageURISource } from "react-native";
import { API_URL } from "./api-url";
import { sessionToken } from "./session";

/** Picture of the API that only a signed-in player may see: an `Image` sends the session with it. */
export function imageSource(path: string): ImageURISource {
  const token = sessionToken();
  return {
    uri: `${API_URL}${path}`,
    ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
  };
}
