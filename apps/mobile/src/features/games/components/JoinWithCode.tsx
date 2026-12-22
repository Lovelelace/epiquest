import { INVITE_CODE_LENGTH } from "@epiquest/schemas";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Button, Card, TextField } from "../../../shared/components";
import { inviteCodeFrom } from "../invitation";

/** An invitation typed or pasted, opened as its own screen before joining. */
export function JoinWithCode({
  label = "Join with a code or a link",
}: {
  label?: string;
}): React.JSX.Element {
  const router = useRouter();
  const [text, setText] = useState("");
  const [error, setError] = useState<string>();

  function submit() {
    const code = inviteCodeFrom(text);
    if (code === null) {
      setError(
        `A code has ${INVITE_CODE_LENGTH} letters and digits, like K7QM-2XTA. You can also paste the link.`,
      );
      return;
    }
    setError(undefined);
    setText("");
    router.push({ pathname: "/join/[code]", params: { code } });
  }

  return (
    <Card>
      <TextField
        label={label}
        value={text}
        onChangeText={setText}
        placeholder="K7QM-2XTA"
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        returnKeyType="go"
        onSubmitEditing={submit}
        error={error}
      />
      <Button label="See the invitation" variant="secondary" onPress={submit} />
    </Card>
  );
}
