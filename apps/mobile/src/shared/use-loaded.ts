import { useCallback, useEffect, useState } from "react";
import { errorMessage } from "./api";

export interface Loaded<T> {
  data: T | null;
  /** Message to show, or `null`. */
  error: string | null;
  retry: () => void;
}

/**
 * Loads something and loads it again when `key` changes; `null` loads nothing. An answer that
 * arrives after `key` has changed is ignored.
 */
export function useLoaded<T, K extends string = string>(
  key: K | null,
  load: (key: K) => Promise<T>,
): Loaded<T> {
  const [state, setState] = useState<{ key: string | null; data: T | null; error: string | null }>({
    key: null,
    data: null,
    error: null,
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (key === null) return;
    let isCurrent = true;
    load(key).then(
      (data) => isCurrent && setState({ key, data, error: null }),
      (error: unknown) => isCurrent && setState({ key, data: null, error: errorMessage(error) }),
    );
    return () => {
      isCurrent = false;
    };
  }, [key, load, attempt]);

  const retry = useCallback(() => {
    setState({ key: null, data: null, error: null });
    setAttempt((count) => count + 1);
  }, []);
  // What was loaded for another key is never shown under this one.
  return state.key === key
    ? { data: state.data, error: state.error, retry }
    : { data: null, error: null, retry };
}
