import {
  accountFieldErrors,
  type FieldErrors,
  MAX_DISPLAY_NAME_LENGTH,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  registerRequestSchema,
} from "@epiquest/schemas";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ApiError } from "../../../shared/api";
import { Alert, Body, Button, Card, Screen, TextField } from "../../../shared/components";
import { register } from "../api";
import { PasswordField } from "../components/PasswordField";
import { INVALID_FORM, useSessionForm } from "../use-session-form";

/** The new account is signed in right away. */
export default function SignUpScreen(): React.JSX.Element {
  const router = useRouter();
  const { alert, setAlert, isSubmitting, open } = useSessionForm();
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<FieldErrors<"email" | "displayName" | "password">>({});

  function submit() {
    const parsed = registerRequestSchema.safeParse({ email, displayName, password });
    setErrors(parsed.success ? {} : accountFieldErrors(parsed.error));
    if (!parsed.success) return setAlert(INVALID_FORM);
    void open(() =>
      register(parsed.data).catch((error: unknown) => {
        if (error instanceof ApiError && error.code === "EMAIL_TAKEN") {
          setErrors({ email: error.message });
        }
        throw error;
      }),
    );
  }

  return (
    <Screen hasHeader>
      {alert ? <Alert tone="error" title={alert} /> : null}
      <Card>
        <TextField
          label="Email address"
          hint="You use it to sign in."
          value={email}
          onChangeText={setEmail}
          error={errors.email}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
        />
        <TextField
          label="Display name"
          hint={`What the other players see at the table, at most ${MAX_DISPLAY_NAME_LENGTH} characters.`}
          value={displayName}
          onChangeText={setDisplayName}
          error={errors.displayName}
          maxLength={MAX_DISPLAY_NAME_LENGTH}
          autoComplete="off"
        />
        <PasswordField
          hint={`${MIN_PASSWORD_LENGTH} to ${MAX_PASSWORD_LENGTH} characters. An easy-to-remember sentence works great.`}
          value={password}
          onChangeText={setPassword}
          error={errors.password}
          autoComplete="new-password"
        />
        <Button
          label={isSubmitting ? "Creating the account…" : "Create my account"}
          busy={isSubmitting}
          onPress={submit}
        />
      </Card>
      <Body>Already have an account?</Body>
      <Button label="Sign in" variant="secondary" onPress={() => router.replace("/sign-in")} />
    </Screen>
  );
}
