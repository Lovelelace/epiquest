import { hash, verify } from "@node-rs/argon2";

/** Jeton d'injection du hachage des mots de passe : `@Inject(PASSWORD_HASHER)`. */
export const PASSWORD_HASHER = Symbol("PASSWORD_HASHER");

/** Hachage d'un mot de passe et vérification contre une empreinte enregistrée (SEC-04). */
export interface PasswordHasher {
  hash(password: string): Promise<string>;
  verify(passwordHash: string, password: string): Promise<boolean>;
}

/**
 * argon2id avec les paramètres par défaut de `@node-rs/argon2` (19 Mio, 2 passes, 1 fil), ceux que
 * recommande l'OWASP (ADR 0005). Une empreinte illisible compte comme un mot de passe faux.
 */
export const argon2Hasher: PasswordHasher = {
  hash: (password) => hash(password),
  verify: async (passwordHash, password) => {
    try {
      return await verify(passwordHash, password);
    } catch {
      return false;
    }
  },
};
