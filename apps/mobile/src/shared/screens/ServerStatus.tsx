import { healthResponseSchema } from "@epiquest/schemas";
import { useCallback, useEffect, useState } from "react";
import { API_URL, apiRequest, errorMessage } from "../api";
import { Alert, Button, Card } from "../components";

type Status = { is: "checking" } | { is: "connected" } | { is: "failed"; message: string };

/** Says whether the app reaches the server, and which address it tries when it does not. */
export function ServerStatus(): React.JSX.Element {
  const [status, setStatus] = useState<Status>({ is: "checking" });

  const check = useCallback(async () => {
    try {
      await apiRequest(healthResponseSchema, "/health");
      setStatus({ is: "connected" });
    } catch (error) {
      setStatus({ is: "failed", message: errorMessage(error) });
    }
  }, []);

  useEffect(() => {
    void check();
  }, [check]);

  if (status.is === "connected") return <Alert tone="success" title="Connected to the server" />;
  if (status.is === "checking") return <Alert title="Connecting to the server…" />;
  return (
    <Card>
      <Alert tone="error" title="Server unreachable">
        {`${status.message} Address: ${API_URL}`}
      </Alert>
      <Button
        label="Try again"
        variant="secondary"
        onPress={() => {
          setStatus({ is: "checking" });
          void check();
        }}
      />
    </Card>
  );
}
