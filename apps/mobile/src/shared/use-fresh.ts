import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";

export interface Fresh<T> {
  /** The last answer: kept on screen while it is read again, and when that fails. */
  data: T | null;
  /** Why the last read failed, or `null`. */
  error: unknown;
  refresh: () => void;
}

/**
 * Something that others change too: read each time its screen comes back, and on `refresh`. Only
 * the last read counts, whatever the order of the answers. `load` must be stable.
 */
export function useFresh<T>(load: () => Promise<T>): Fresh<T> {
  const [state, setState] = useState<{ data: T | null; error: unknown }>({
    data: null,
    error: null,
  });
  const lastRead = useRef(0);

  const refresh = useCallback(() => {
    const read = ++lastRead.current;
    load().then(
      (data) => read === lastRead.current && setState({ data, error: null }),
      (error: unknown) =>
        read === lastRead.current && setState((current) => ({ data: current.data, error })),
    );
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      refresh();
      return () => {
        lastRead.current += 1;
      };
    }, [refresh]),
  );

  return { ...state, refresh };
}
