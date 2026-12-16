"use client";

import { useCallback, useEffect, useState } from "react";
import { ENCOUNTERS_STORAGE_KEY, loadEncounters, type Encounter } from "./encounters";

/**
 * The encounters prepared in this browser, kept in local storage. Other tabs see the changes
 * (`storage` event): an encounter prepared on `/encounters` is ready on the game table at once.
 */
export function useEncounters(): {
  encounters: Encounter[];
  isLoaded: boolean;
  save: (encounters: Encounter[]) => void;
} {
  const [encounters, setEncounters] = useState<Encounter[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const read = () =>
      setEncounters(loadEncounters(window.localStorage.getItem(ENCOUNTERS_STORAGE_KEY)));
    read();
    setIsLoaded(true);
    const onStorage = (event: StorageEvent) => {
      if (event.key === ENCOUNTERS_STORAGE_KEY) read();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const save = useCallback((next: Encounter[]) => {
    setEncounters(next);
    window.localStorage.setItem(ENCOUNTERS_STORAGE_KEY, JSON.stringify(next));
  }, []);

  return { encounters, isLoaded, save };
}
