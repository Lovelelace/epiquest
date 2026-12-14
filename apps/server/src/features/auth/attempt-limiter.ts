/** Règle de limitation : au plus `max` tentatives par fenêtre de `windowMs` millisecondes. */
export interface AttemptRule {
  max: number;
  windowMs: number;
}

export type AttemptVerdict = { allowed: true } | { allowed: false; retryAfterMs: number };

interface Window {
  count: number;
  resetAt: number;
}

/**
 * Compteur de tentatives par clé (adresse IP, adresse e-mail), sur une fenêtre fixe (SEC-06).
 * L'horloge est injectée (ARCH-10). Les compteurs vivent en mémoire de cette instance de l'API :
 * voir les conséquences de l'ADR 0005.
 */
export class AttemptLimiter {
  private readonly windows = new Map<string, Window>();
  private lastSweep = 0;

  constructor(
    private readonly rule: AttemptRule,
    private readonly now: () => number = Date.now,
  ) {}

  /** Compte une tentative pour `key`, et dit si elle est permise. */
  hit(key: string): AttemptVerdict {
    const now = this.now();
    this.forgetExpired(now);
    const current = this.windows.get(key);
    if (current === undefined || current.resetAt <= now) {
      this.windows.set(key, { count: 1, resetAt: now + this.rule.windowMs });
      return { allowed: true };
    }
    if (current.count >= this.rule.max)
      return { allowed: false, retryAfterMs: current.resetAt - now };
    current.count += 1;
    return { allowed: true };
  }

  /** Oublie les tentatives de `key` : après une connexion réussie, par exemple. */
  reset(key: string): void {
    this.windows.delete(key);
  }

  /** Vide les fenêtres terminées, au plus une fois par fenêtre, pour borner la mémoire. */
  private forgetExpired(now: number): void {
    if (now - this.lastSweep < this.rule.windowMs) return;
    this.lastSweep = now;
    for (const [key, window] of this.windows) {
      if (window.resetAt <= now) this.windows.delete(key);
    }
  }
}
