import { accountFieldErrors, type FieldErrors, loginRequestSchema } from "@epiquest/schemas";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, Body, Button, Card, Screen, TextField } from "../../../shared/components";
import { login } from "../api";
import { PasswordField } from "../components/PasswordField";
import { INVALID_FORM, useSessionForm } from "../use-session-form";

const MESSAGES = { password: { too_small: "Enter your password." } };

export default function SignInScreen(): React.JSX.Element {
  const router = useRouter();
  const { alert, setAlert, isSubmitting, open } = useSessionForm();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<FieldErrors<"email" | "password">>({});

  function submit() {
    const parsed = loginRequestSchema.safeParse({ email, password });
    setErrors(parsed.success ? {} : accountFieldErrors(parsed.error, MESSAGES));
    if (!parsed.success) return setAlert(INVALID_FORM);
    void open(() => login(parsed.data));
  }

  return (
    <Screen hasHeader>
      {alert ? <Alert tone="error" title={alert} /> : null}
      <Card>
        <TextField
          label="Email address"
          value={email}
          onChangeText={setEmail}
          error={errors.email}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
        />
        <PasswordField
          value={password}
          onChangeText={setPassword}
          error={errors.password}
          autoComplete="current-password"
          onSubmitEditing={submit}
        />
        <Button
          label={isSubmitting ? "Signing in…" : "Sign in"}
          busy={isSubmitting}
          onPress={submit}
        />
      </Card>
      <Body>Don't have an account yet?</Body>
      <Button
        label="Create an account"
        variant="secondary"
        onPress={() => router.replace("/sign-up")}
      />
    </Screen>
  );
}
