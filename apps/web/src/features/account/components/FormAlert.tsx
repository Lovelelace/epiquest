import type { Ref } from "react";

/** Erreur générale d'un formulaire. Toujours présente pour que `role="alert"` soit annoncé. */
export function FormAlert({
  message,
  ref,
}: {
  message: string;
  ref?: Ref<HTMLDivElement>;
}): React.JSX.Element {
  return (
    <div
      ref={ref}
      role="alert"
      tabIndex={-1}
      className={
        message ? "rounded border border-red-700 bg-red-50 p-3 font-medium text-red-900" : ""
      }
    >
      {message}
    </div>
  );
}
