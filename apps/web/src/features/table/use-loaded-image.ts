import { useEffect, useState } from "react";

/**
 * The last image of `url` that finished loading: the previous one stays on screen while the next
 * one loads, instead of a blank map. Cells in fog stay covered by the grid either way.
 */
export function useLoadedImage(url: string | null): string | null {
  const [loaded, setLoaded] = useState<string | null>(null);
  useEffect(() => {
    if (url === null) {
      setLoaded(null);
      return;
    }
    const image = new Image();
    image.onload = () => setLoaded(url);
    image.src = url;
    return () => {
      image.onload = null;
    };
  }, [url]);
  return url === null ? null : loaded;
}
