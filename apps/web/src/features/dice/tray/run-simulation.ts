import type { Simulation, SimulationRequest } from "./simulate";

async function direct(request: SimulationRequest): Promise<Simulation> {
  const { simulate } = await import("./simulate");
  return simulate(request);
}

/**
 * Calcule le mouvement des dés dans un Web Worker. Sans Worker (tests, vieux navigateurs) ou si le
 * Worker échoue, le calcul se fait sur la page.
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

/** Graine du mouvement des dés. Elle ne décide pas du résultat, qui vient du serveur. */
export function motionSeed(): number {
  return Math.floor(Math.random() * 2 ** 31);
}
