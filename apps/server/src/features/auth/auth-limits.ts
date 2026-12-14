import { AttemptLimiter } from "./attempt-limiter.js";

const MINUTE = 60 * 1000;

/** Limiteurs des routes d'authentification (SEC-06, ADR 0005). */
export interface AuthLimiters {
  /** Connexions par adresse e-mail : ralentit l'essai de mots de passe sur un compte. */
  loginPerEmail: AttemptLimiter;
  /** Connexions par adresse IP : ralentit l'essai d'un mot de passe sur beaucoup de comptes. */
  loginPerIp: AttemptLimiter;
  /** Inscriptions par adresse IP. */
  registerPerIp: AttemptLimiter;
}

/** Jeton d'injection des limiteurs, remplacés dans les tests pour choisir l'horloge. */
export const AUTH_LIMITERS = Symbol("AUTH_LIMITERS");

export function createAuthLimiters(now: () => number = Date.now): AuthLimiters {
  return {
    loginPerEmail: new AttemptLimiter({ max: 10, windowMs: 15 * MINUTE }, now),
    loginPerIp: new AttemptLimiter({ max: 30, windowMs: 15 * MINUTE }, now),
    registerPerIp: new AttemptLimiter({ max: 5, windowMs: 60 * MINUTE }, now),
  };
}
