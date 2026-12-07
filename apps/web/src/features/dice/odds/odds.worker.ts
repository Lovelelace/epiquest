import { computeOdds } from "./odds";

/** Calcule les probabilités hors du fil principal : un gros jet ne fige pas la page. */
const scope = self as unknown as {
  onmessage: ((event: MessageEvent<{ id: number; expression: string }>) => void) | null;
  postMessage(message: unknown): void;
};

scope.onmessage = (event) => {
  scope.postMessage({ id: event.data.id, odds: computeOdds(event.data.expression) });
};
