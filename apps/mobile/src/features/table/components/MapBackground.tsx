import { useMemo } from "react";
import { Image, StyleSheet } from "react-native";
import { imageSource } from "../../../shared/api";
import type { MapPicture } from "../use-map-picture";
import type { Size, Viewport } from "../viewport";

/**
 * The map's picture, under the drawing and following it. A native image rather than one of the
 * drawing: `react-native-svg` does not send the session with its images on Android.
 */
export function MapBackground({
  picture,
  viewport,
  map,
}: {
  picture: MapPicture;
  viewport: Viewport;
  /** Size of the map, in cells. */
  map: Size;
}): React.JSX.Element {
  const { x, y, cell } = viewport;
  const place = {
    left: -x * cell,
    top: -y * cell,
    width: map.width * cell,
    height: map.height * cell,
  };
  return (
    <>
      {picture.layers.map((layer) => (
        <Layer
          key={layer.key}
          path={layer.path}
          place={place}
          onLoad={() => picture.onLoad(layer)}
          onError={() => picture.onError(layer)}
        />
      ))}
    </>
  );
}

function Layer({
  path,
  place,
  onLoad,
  onError,
}: {
  path: string;
  place: { left: number; top: number; width: number; height: number };
  onLoad: () => void;
  onError: () => void;
}): React.JSX.Element {
  // The same object while the map moves: another one could load the picture again.
  const source = useMemo(() => imageSource(path), [path]);
  return (
    <Image
      testID="map-picture"
      source={source}
      // Like the website: the picture covers the grid exactly.
      resizeMode="stretch"
      fadeDuration={0}
      onLoad={onLoad}
      onError={onError}
      style={[styles.picture, place]}
    />
  );
}

const styles = StyleSheet.create({ picture: { position: "absolute" } });
