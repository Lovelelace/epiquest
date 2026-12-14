import { hash, verify } from "@node-rs/argon2";

/** Injection token for password hashing: `@Inject(PASSWORD_HASHER)`. */
export const PASSWORD_HASHER = Symbol("PASSWORD_HASHER");

/** Hashes a password and verifies it against a stored hash (SEC-04). */
export interface PasswordHasher {
  hash(password: string): Promise<string>;
  verify(passwordHash: string, password: string): Promise<boolean>;
}

/**
 * argon2id with the default parameters of `@node-rs/argon2` (19 MiB, 2 passes, 1 thread), the ones
 * OWASP recommends (ADR 0005). An unreadable hash counts as a wrong password.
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
