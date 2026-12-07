import type { ExpressionError } from "../validation";

interface ExpressionFieldProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  error: ExpressionError | null;
}

/** Champ de saisie de l'expression, avec l'erreur affichée dessous et la partie fautive surlignée. */
export function ExpressionField({ id, value, onChange, error }: ExpressionFieldProps) {
  const errorId = `${id}-erreur`;
  const helpId = `${id}-aide`;
  const span = error?.span;
  // Une erreur en fin de saisie (« 1d6+ ») porte sur un espace vide : on surligne un caractère fictif.
  const highlighted =
    span === undefined
      ? null
      : {
          before: value.slice(0, span.start),
          marked: value.slice(span.start, span.end) || " ",
          after: value.slice(span.end),
        };

  return (
    <div>
      <label htmlFor={id} className="block font-medium">
        Expression
      </label>
      <p id={helpId} className="text-sm text-slate-700">
        Par exemple : 1d20 + 5, 2d6 + 3, 4d6kh3 (garder les 3 meilleurs), 2d6ro2 (relancer les 1 et
        les 2).
      </p>
      <input
        id={id}
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete="off"
        spellCheck={false}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${helpId} ${errorId}` : helpId}
        className="mt-1 w-full rounded border border-slate-400 px-3 py-2 font-mono"
      />
      {error ? (
        <div id={errorId} className="mt-2 text-red-800">
          {highlighted ? (
            <p aria-hidden="true" className="font-mono whitespace-pre">
              {highlighted.before}
              <mark className="rounded bg-red-200 text-red-900 underline decoration-wavy">
                {highlighted.marked}
              </mark>
              {highlighted.after}
            </p>
          ) : null}
          <p>{error.message}</p>
        </div>
      ) : null}
    </div>
  );
}
