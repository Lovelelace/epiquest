import type { Account } from "@epiquest/schemas";
import { useState } from "react";
import { Body, Button, Card, Screen, SectionTitle, Title } from "../../../shared/components";
import { useAccount } from "../AccountProvider";
import { RequireAccount } from "../components/RequireAccount";

/** Who is signed in, or the way to sign in. */
export default function AccountScreen(): React.JSX.Element {
  return (
    <Screen>
      <Title>Account</Title>
      <RequireAccount reason="Sign in to find your characters and your games, the same as on the website.">
        {(account) => <SignedIn account={account} />}
      </RequireAccount>
    </Screen>
  );
}

function SignedIn({ account }: { account: Account }): React.JSX.Element {
  const { signOut } = useAccount();
  const [isSigningOut, setIsSigningOut] = useState(false);
  return (
    <Card>
      <SectionTitle>{account.displayName}</SectionTitle>
      <Body tone="muted">{account.email}</Body>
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
