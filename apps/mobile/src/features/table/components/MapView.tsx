import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import type { PlayerTableView } from "@epiquest/schemas";
import { type ComponentProps, useRef } from "react";
import { type GestureResponderEvent, Pressable, StyleSheet, View } from "react-native";
import Svg from "react-native-svg";
import { colors, TOUCH_TARGET } from "../../../shared/theme";
import { UNIT } from "../map-shapes";
import type { MapCamera } from "../use-map-camera";
import { type Grip, gripOf } from "../viewport";
import { MapDrawing } from "./MapDrawing";

/**
 * The map in its frame: one finger moves it, two zoom it. The buttons do the same without a
 * gesture, and the list of tokens moves it to a token (A11Y-05).
 */
export function MapView({
  view,
  camera,
}: {
  view: PlayerTableView;
  camera: MapCamera;
}): React.JSX.Element {
  const { map } = view;
  const { frame, viewport } = camera;
  const grip = useRef<Grip | null>(null);

  function onMove({ nativeEvent }: GestureResponderEvent) {
    const next = gripOf(
      nativeEvent.touches.map((touch) => ({ x: touch.locationX, y: touch.locationY })),
    );
    if (grip.current && next) camera.follow(grip.current, next);
    grip.current = next;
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
        onResponderGrant={() => {
          grip.current = null;
        }}
        onResponderMove={onMove}
        style={[styles.frame, { width: frame.width, height: frame.height }]}
      >
        {/* Positions of the fingers are then given from the frame, not from what they touch. */}
        <View pointerEvents="none">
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
            <MapDrawing view={view} />
          </Svg>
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
