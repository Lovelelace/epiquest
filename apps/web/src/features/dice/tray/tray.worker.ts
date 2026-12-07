import { simulate, type SimulationRequest } from "./simulate";

/** Calcule le mouvement des dés hors du fil principal, pour que la page reste fluide. */
const scope = self as unknown as {
  onmessage: ((event: MessageEvent<SimulationRequest>) => void) | null;
  postMessage(message: unknown, transfer: Transferable[]): void;
};

scope.onmessage = (event) => {
  const result = simulate(event.data);
  scope.postMessage(result, [result.frames.buffer]);
};
