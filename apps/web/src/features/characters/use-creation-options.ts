"use client";

import type { CreationOptions } from "@epiquest/schemas";
import { useEffect, useState } from "react";
import { getCreationOptions } from "./api";

/** Creation options for the draft, reloaded when `refreshKey` changes. */
export function useCreationOptions(draftId: string, refreshKey: string) {
  const [options, setOptions] = useState<CreationOptions | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let isCurrent = true;
    getCreationOptions(draftId)
      .then((loaded) => {
        if (isCurrent) setOptions(loaded);
      })
      .catch(() => {
        if (isCurrent) setError("Could not load the options. Try again later.");
      });
    return () => {
      isCurrent = false;
    };
  }, [draftId, refreshKey]);
  return { options, error };
}
