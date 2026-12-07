import type { OddsResult } from "./odds";

async function direct(expression: string): Promise<OddsResult> {
  const { computeOdds } = await import("./odds");
  return computeOdds(expression);
}

interface Pending {
  expression: string;
  resolve: (result: OddsResult) => void;
}

/**
 * Calcule les probabilités dans un Web Worker, gardé d'un calcul à l'autre. Sans Worker (tests,
 * vieux navigateurs) ou s'il échoue, le calcul se fait sur la page.
 */
export class OddsCalculator {
  private worker: Worker | null = null;
  private broken = false;
  private nextId = 0;
  private readonly pending = new Map<number, Pending>();

  compute(expression: string): Promise<OddsResult> {
    const worker = this.ensureWorker();
    if (!worker) return direct(expression);
    const id = (this.nextId += 1);
    return new Promise((resolve) => {
      this.pending.set(id, { expression, resolve });
      worker.postMessage({ id, expression });
    });
  }

  dispose(): void {
    this.worker?.terminate();
    this.worker = null;
  }

  private ensureWorker(): Worker | null {
    if (this.worker || this.broken || typeof Worker === "undefined") return this.worker;
    try {
      const worker = new Worker(new URL("./odds.worker.ts", import.meta.url));
      worker.onmessage = (event: MessageEvent<{ id: number; odds: OddsResult }>) => {
        this.pending.get(event.data.id)?.resolve(event.data.odds);
        this.pending.delete(event.data.id);
      };
      worker.onerror = () => {
        // Le Worker ne marche pas ici : ce qui attendait, et la suite, se calcule sur la page.
        worker.terminate();
        this.worker = null;
        this.broken = true;
        const waiting = [...this.pending.values()];
        this.pending.clear();
        for (const { expression, resolve } of waiting) void direct(expression).then(resolve);
      };
      this.worker = worker;
    } catch {
      this.broken = true;
    }
    return this.worker;
  }
}
