import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import type { PlayerTableView } from "@epiquest/schemas";
import { type ComponentProps, useRef } from "react";
import { type GestureResponderEvent, Pressable, StyleSheet, View } from "react-native";
import Svg from "react-native-svg";
import { colors, TOUCH_TARGET } from "../../../shared/theme";
import { UNIT } from "../map-shapes";
import type { MapCamera } from "../use-map-camera";
import { useMapPicture } from "../use-map-picture";
import type { Walk } from "../use-walk";
import { type Grip, gripOf, nearest, type Point } from "../viewport";
import { MapBackground } from "./MapBackground";
import { MapDrawing } from "./MapDrawing";

/** How far a finger may slip during a tap, in dp. */
const TAP_SLOP = 8;

/**
 * The map in its frame: one finger moves it, two zoom it, a tap picks one's own token then the
 * cell to walk to. The buttons and the lists do the same without a gesture (A11Y-05).
 */
export function MapView({
  view,
  camera,
  walk,
}: {
  view: PlayerTableView;
  camera: MapCamera;
  walk: Walk;
}): React.JSX.Element {
  const { map } = view;
  const { frame, viewport } = camera;
  const picture = useMapPicture(view);
  const grip = useRef<Grip | null>(null);
  /** Where a tap started; `null` once the finger has moved, or a second one came. */
  const tapStart = useRef<Point | null>(null);

  function onMove({ nativeEvent }: GestureResponderEvent) {
    const next = gripOf(
      nativeEvent.touches.map((touch) => ({ x: touch.locationX, y: touch.locationY })),
    );
    const start = tapStart.current;
    if (start && next) {
      const isStill = Math.hypot(next.x - start.x, next.y - start.y) < TAP_SLOP;
      // A finger is never quite still: the map only follows once it is not a tap.
      if (next.fingers === 1 && isStill) return;
      tapStart.current = null;
    }
    if (grip.current && next) camera.follow(grip.current, next);
    grip.current = next;
  }

  function onRelease() {
    const at = tapStart.current;
    tapStart.current = null;
    const cell = at && camera.cellAt(at);
    if (!cell) return;
    // Seen from afar, a token is smaller than a finger: a tap beside it still picks it.
    const reach = Math.max(TOUCH_TARGET, viewport.cell) / 2;
    const mine = view.tokens.filter((token) => token.isMine);
    const picked = walk.tap(cell, nearest(mine, viewport, at, reach));
    // Then close enough to aim at a cell.
    if (picked) camera.showCell(picked.position);
  }

  return (
    <View>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`Map “${map.name}”, ${map.columns} columns by ${map.rows} rows. The tokens are listed below.`}
        testID="map"
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={({ nativeEvent }) => {
          grip.current = null;
          tapStart.current = { x: nativeEvent.locationX, y: nativeEvent.locationY };
        }}
        onResponderRelease={onRelease}
        onResponderMove={onMove}
        style={[styles.frame, { width: frame.width, height: frame.height }]}
      >
        {/* Positions of the fingers are then given from the frame, not from what they touch. */}
        <View pointerEvents="none">
          <MapBackground
            picture={picture}
            viewport={viewport}
            map={{ width: map.columns, height: map.rows }}
          />
          {/* In a view of its own: it stays above the picture. */}
          <View>
            <Svg
              width={frame.width}
              height={frame.height}
              viewBox={[
                viewport.x * UNIT,
                viewport.y * UNIT,
                (frame.width / viewport.cell) * UNIT,
                (frame.height / viewport.cell) * UNIT,
              ].join(" ")}
            >
              <MapDrawing
                view={view}
                hasPicture={picture.isShown}
                selectedId={walk.selected?.id ?? null}
                reachable={walk.reachable}
              />
            </Svg>
          </View>
        </View>
      </View>
      <View style={styles.buttons}>
        <MapButton icon="magnify-minus-outline" label="Zoom out" onPress={camera.zoomOut} />
        <MapButton icon="magnify-plus-outline" label="Zoom in" onPress={camera.zoomIn} />
        <MapButton icon="fit-to-screen-outline" label="Whole map" onPress={camera.showAll} />
      </View>
    </View>
  );
}

function MapButton({
  icon,
  label,
  onPress,
}: {
  icon: ComponentProps<typeof MaterialCommunityIcons>["name"];
  label: string;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <MaterialCommunityIcons name={icon} size={26} color={colors["gold-400"]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: "hidden", backgroundColor: colors["tavern-night"] },
  buttons: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 4,
    paddingHorizontal: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors["tavern-600"],
    backgroundColor: colors["tavern-900"],
  },
  button: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { opacity: 0.6 },
});
