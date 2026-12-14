import type { ConnectionStatus } from "../use-table-connection";

const STATUS_TEXT: Record<ConnectionStatus, { symbol: string; label: string; className: string }> =
  {
    connecting: {
      symbol: "…",
      label: "Connecting",
      className: "border-slate-400 bg-slate-100",
    },
    connected: {
      symbol: "●",
      label: "Connected, syncing live",
      className: "border-emerald-700 bg-emerald-50",
    },
    reconnecting: {
      symbol: "↻",
      label: "Connection lost, reconnecting…",
      className: "border-amber-700 bg-amber-50",
    },
    refused: { symbol: "✕", label: "Access denied", className: "border-rose-700 bg-rose-50" },
  };

/** Real-time connection status, conveyed by text and a symbol, not only by color. */
export function ConnectionStatusBadge({
  status,
  refusal,
}: {
  status: ConnectionStatus;
  refusal: string | null;
}) {
  const { symbol, label, className } = STATUS_TEXT[status];
  return (
    <p
      role="status"
      className={`inline-flex items-center gap-2 rounded border px-3 py-1 text-sm text-slate-900 ${className}`}
    >
      <span aria-hidden="true">{symbol}</span>
      <span>
        {label}
        {status === "refused" && refusal !== null ? `: ${refusal}` : null}
      </span>
    </p>
  );
}
