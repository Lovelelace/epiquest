import { simulate, type SimulationRequest } from "./simulate";

/** Computes the dice motion off the main thread, so the page stays smooth. */
const scope = self as unknown as {
  onmessage: ((event: MessageEvent<SimulationRequest>) => void) | null;
  postMessage(message: unknown, transfer: Transferable[]): void;
};

scope.onmessage = (event) => {
  const result = simulate(event.data);
  scope.postMessage(result, [result.frames.buffer]);
};
