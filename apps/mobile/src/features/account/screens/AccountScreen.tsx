import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, Body, Button, Card, Screen, SectionTitle, Title } from "../../../shared/components";
import { useAccount } from "../AccountProvider";

/** Who is signed in, or the way to sign in. */
export default function AccountScreen(): React.JSX.Element {
  return (
    <Screen>
      <Title>Account</Title>
      <AccountContent />
    </Screen>
  );
}

function AccountContent(): React.JSX.Element {
  const router = useRouter();
  const { state, signOut, retry } = useAccount();
  const [isSigningOut, setIsSigningOut] = useState(false);

  if (state.status === "loading") return <Alert title="Loading your account…" />;

  if (state.status === "unreachable") {
    return (
      <Card>
        <Alert tone="error" title="Server unreachable">
          You are still signed in: your account loads as soon as the server answers.
        </Alert>
        <Button label="Try again" variant="secondary" onPress={() => void retry()} />
      </Card>
    );
  }

  if (state.status === "signed-out") {
    return (
      <Card>
        <Body>Sign in to find your characters and your games, the same as on the website.</Body>
        <Button label="Sign in" onPress={() => router.push("/sign-in")} />
        <Button
          label="Create an account"
          variant="secondary"
          onPress={() => router.push("/sign-up")}
        />
      </Card>
    );
  }

  return (
    <Card>
      <SectionTitle>{state.account.displayName}</SectionTitle>
      <Body tone="muted">{state.account.email}</Body>
      <Button
        label={isSigningOut ? "Signing out…" : "Sign out"}
        variant="quiet"
        busy={isSigningOut}
        onPress={() => {
          setIsSigningOut(true);
          void signOut().finally(() => setIsSigningOut(false));
        }}
      />
    </Card>
  );
}
