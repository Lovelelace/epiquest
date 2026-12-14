import { z } from "zod";

/** Longueurs du mot de passe (ADR 0005) : pas de règle de composition, seulement la longueur. */
export const MIN_PASSWORD_LENGTH = 10;
export const MAX_PASSWORD_LENGTH = 128;
export const MAX_DISPLAY_NAME_LENGTH = 40;
export const MAX_EMAIL_LENGTH = 254;

/** Adresse e-mail, sans espaces autour et en minuscules : c'est l'identifiant de connexion. */
export const emailSchema = z.string().trim().toLowerCase().max(MAX_EMAIL_LENGTH).pipe(z.email());

/** Mot de passe tel que saisi : jamais modifié (pas de `trim`), jamais renvoyé ni journalisé. */
export const passwordSchema = z.string().min(MIN_PASSWORD_LENGTH).max(MAX_PASSWORD_LENGTH);

/** Inscription : `POST /auth/register`. */
export const registerRequestSchema = z.object({
  email: emailSchema,
  /** Nom affiché à la table, à échapper à l'affichage (SEC-15). */
  displayName: z.string().trim().min(1).max(MAX_DISPLAY_NAME_LENGTH),
  password: passwordSchema,
});

export type RegisterRequest = z.infer<typeof registerRequestSchema>;

/**
 * Connexion : `POST /auth/login`. Le mot de passe n'est contrôlé qu'en longueur maximale : un
 * mot de passe trop court reçoit la même réponse qu'un mot de passe faux.
 */
export const loginRequestSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(MAX_PASSWORD_LENGTH),
});

export type LoginRequest = z.infer<typeof loginRequestSchema>;

/** Compte connecté, tel que l'API le renvoie : jamais d'empreinte de mot de passe. */
export const accountSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  displayName: z.string(),
});

export type Account = z.infer<typeof accountSchema>;
