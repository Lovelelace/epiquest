import type { ReactNode } from "react";

/**
 * A message in a frame. `error` is announced at once (`role="alert"`); `info` and `success`
 * politely (`role="status"`).
 */
export type AlertTone = "info" | "error" | "success";

const TONES: Record<AlertTone, { frame: string; title: string }> = {
  info: { frame: "border-tavern-600 bg-tavern-850", title: "text-parchment-50" },
  error: { frame: "border-danger-600 bg-danger-600/15", title: "text-danger-300" },
  success: { frame: "border-success-300/50 bg-success-300/10", title: "text-success-300" },
};

export function Alert({
  tone = "info",
  title,
  children,
}: {
  tone?: AlertTone;
  title: ReactNode;
  children?: ReactNode;
}): React.JSX.Element {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`rounded-lg border px-4 py-3 ${TONES[tone].frame}`}
    >
      <p className={`font-bold ${TONES[tone].title}`}>{title}</p>
      {children ? <div className="mt-1 text-parchment-300">{children}</div> : null}
    </div>
  );
}
