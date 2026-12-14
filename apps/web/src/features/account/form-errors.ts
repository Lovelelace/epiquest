import type { z } from "zod";

export type FieldErrors<Field extends string> = Partial<Record<Field, string>>;

/** Messages en français pour les champs des formulaires de compte, par champ et type d'erreur. */
const MESSAGES: Record<string, Partial<Record<string, string>>> = {
  email: {
    default: "Saisissez une adresse e-mail valide, par exemple nom@exemple.fr.",
    too_big: "L'adresse e-mail est trop longue.",
  },
  displayName: {
    too_small: "Saisissez le nom affiché à la table.",
    too_big: "Le nom affiché fait au plus 40 caractères.",
  },
  password: {
    too_small: "Le mot de passe fait au moins 10 caractères.",
    too_big: "Le mot de passe fait au plus 128 caractères.",
  },
};

/** Première erreur de chaque champ, traduite. `overrides` remplace des messages pour un formulaire. */
export function fieldErrors<Field extends string>(
  error: z.ZodError,
  overrides: Record<string, Partial<Record<string, string>>> = {},
): FieldErrors<Field> {
  const errors: FieldErrors<Field> = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0]) as Field;
    if (errors[field] !== undefined) continue;
    const messages = { ...MESSAGES[field], ...overrides[field] };
    errors[field] = messages[issue.code] ?? messages.default ?? "Ce champ est invalide.";
  }
  return errors;
}
