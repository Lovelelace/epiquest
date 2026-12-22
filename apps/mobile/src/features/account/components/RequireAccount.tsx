import type { Account } from "@epiquest/schemas";
import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Alert, Body, Button, Card } from "../../../shared/components";
import { useAccount } from "../AccountProvider";

/** What needs an account, or the way to sign in: signing in then comes back to this screen. */
export function RequireAccount({
  reason,
  children,
}: {
  /** Why to sign in here: "Sign in to find your games." */
  reason: string;
  children: (account: Account) => ReactNode;
}): React.JSX.Element {
  const router = useRouter();
  const { state, retry } = useAccount();

  switch (state.status) {
    case "loading":
      return <Alert title="Loading your account…" />;
    case "unreachable":
      return (
        <Card>
          <Alert tone="error" title="Server unreachable">
            You are still signed in: your account loads as soon as the server answers.
          </Alert>
          <Button label="Try again" variant="secondary" onPress={() => void retry()} />
        </Card>
      );
    case "signed-out":
      return (
        <Card>
          <Body>{reason}</Body>
          <Button label="Sign in" onPress={() => router.push("/sign-in")} />
          <Button
            label="Create an account"
            variant="secondary"
            onPress={() => router.push("/sign-up")}
          />
        </Card>
      );
    case "signed-in":
      return <>{children(state.account)}</>;
  }
}
