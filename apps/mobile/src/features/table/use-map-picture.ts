import type { PlayerTableView } from "@epiquest/schemas";
import { useEffect, useState } from "react";

const RETRY_MS = 5000;

/** A picture to draw. The key stays the same from its loading to its replacement. */
interface Picture {
  key: string;
  path: string;
  /** Size of the map it was made for, in cells. */
  size: string;
}

export interface MapPicture {
  /** From bottom to top: the picture on screen, then the one loading over it. */
  layers: Picture[];
  /** Whether a picture shows: the drawing then lets it through. */
  isShown: boolean;
  onLoad: (picture: Picture) => void;
  onError: (picture: Picture) => void;
}

/**
 * The background picture of the table's map, already masked by the server outside the revealed
 * cells (ADR 0007). Each cell the GM reveals makes a new version: the previous one stays on screen
 * while it loads, instead of a blank map. Without it, the map keeps its plain cells.
 */
export function useMapPicture({ campaignId, map }: PlayerTableView): MapPicture {
  const [shown, setShown] = useState<Picture | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    if (failed === null) return;
    const timer = setTimeout(() => setAttempt((count) => count + 1), RETRY_MS);
    return () => clearTimeout(timer);
  }, [failed]);

  const version = map.background?.version;
  const size = `${map.columns} ${map.rows}`;
  const layers: Picture[] = [];
  if (version !== undefined) {
    const path = `/campaigns/${encodeURIComponent(campaignId)}/table/background?version=${version}`;
    // Not the picture of another map, stretched over this one.
    if (shown?.size === size) layers.push(shown);
    if (layers[0]?.path !== path) layers.push({ key: `${path} ${attempt}`, path, size });
  }

  return {
    layers,
    isShown: shown !== null && layers.includes(shown),
    onLoad: setShown,
    onError: ({ key }) => setFailed(key),
  };
}
