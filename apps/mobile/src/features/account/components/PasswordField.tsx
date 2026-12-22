import { type ComponentProps, useState } from "react";
import { View } from "react-native";
import { Button, TextField } from "../../../shared/components";

/** A password field whose content can be shown, to check it while typing. */
export function PasswordField(
  props: Omit<ComponentProps<typeof TextField>, "label" | "secureTextEntry">,
): React.JSX.Element {
  const [isShown, setIsShown] = useState(false);
  return (
    <View style={{ gap: 8 }}>
      <TextField
        label="Password"
        secureTextEntry={!isShown}
        autoCapitalize="none"
        autoCorrect={false}
        {...props}
      />
      <Button
        label={isShown ? "Hide the password" : "Show the password"}
        variant="quiet"
        onPress={() => setIsShown((shown) => !shown)}
      />
    </View>
  );
}
