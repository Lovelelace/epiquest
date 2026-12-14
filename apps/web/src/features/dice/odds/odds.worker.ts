import { computeOdds } from "./odds";

/** Computes the odds off the main thread: a big roll does not freeze the page. */
const scope = self as unknown as {
  onmessage: ((event: MessageEvent<{ id: number; expression: string }>) => void) | null;
  postMessage(message: unknown): void;
};

scope.onmessage = (event) => {
  scope.postMessage({ id: event.data.id, odds: computeOdds(event.data.expression) });
};
