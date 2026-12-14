import type { Simulation, SimulationRequest } from "./simulate";

async function direct(request: SimulationRequest): Promise<Simulation> {
  const { simulate } = await import("./simulate");
  return simulate(request);
}

/**
 * Computes the dice motion in a Web Worker. Without a Worker (tests, old browsers) or if the Worker
 * fails, the computation runs on the page.
 */
export function runSimulation(request: SimulationRequest): Promise<Simulation> {
  if (typeof Worker === "undefined") return direct(request);
  return new Promise((resolve, reject) => {
    let worker: Worker;
    try {
      worker = new Worker(new URL("./tray.worker.ts", import.meta.url));
    } catch {
      direct(request).then(resolve, reject);
      return;
    }
    worker.onmessage = (event: MessageEvent<Simulation>) => {
      worker.terminate();
      resolve(event.data);
    };
    worker.onerror = () => {
      worker.terminate();
      direct(request).then(resolve, reject);
    };
    worker.postMessage(request);
  });
}

/** Seed for the dice motion. It does not decide the result, which comes from the server. */
export function motionSeed(): number {
  return Math.floor(Math.random() * 2 ** 31);
}
