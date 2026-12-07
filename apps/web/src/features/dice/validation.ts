import { DiceSyntaxError, parseDiceExpression, type Span } from "@epiquest/rules";
import { ApiError } from "@/shared/lib/http";

/** Erreur à afficher sous le champ de saisie, avec la partie du texte à surligner. */
export interface ExpressionError {
  message: string;
  span?: Span;
}

/**
 * Analyse l'expression dans le navigateur, avec le même parseur que le serveur : l'erreur
 * s'affiche dès la frappe. Le serveur revalide de toute façon au moment du jet.
 */
export function validateExpression(expression: string): ExpressionError | null {
  if (expression.trim() === "") {
    return null;
  }
  try {
    parseDiceExpression(expression);
    return null;
  } catch (error) {
    if (error instanceof DiceSyntaxError) {
      return { message: error.message, span: error.span };
    }
    throw error;
  }
}

function isSpan(value: unknown): value is Span {
  if (typeof value !== "object" || value === null) return false;
  const { start, end } = value as Record<string, unknown>;
  return typeof start === "number" && typeof end === "number";
}

/** Erreur renvoyée par le serveur : la position, si elle est fournie, se trouve dans `details.span`. */
export function expressionErrorFromApi(error: ApiError): ExpressionError {
  const span =
    typeof error.details === "object" && error.details !== null
      ? (error.details as Record<string, unknown>).span
      : undefined;
  return isSpan(span) ? { message: error.message, span } : { message: error.message };
}
