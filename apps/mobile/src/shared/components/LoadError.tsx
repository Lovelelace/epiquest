import { Alert } from "./Alert";
import { Button } from "./Button";

/** Something could not be loaded: the reason, and a button to try again. */
export function LoadError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}): React.JSX.Element {
  return (
    <>
      <Alert tone="error" title={message} />
      <Button label="Try again" variant="secondary" onPress={onRetry} />
    </>
  );
}
