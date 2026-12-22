import type { ConnectionStatus } from "../use-table-connection";

const STATUS_TEXT: Record<ConnectionStatus, { symbol: string; label: string; className: string }> =
  {
    connecting: {
      symbol: "…",
      label: "Connecting",
      className: "border-tavern-500 bg-tavern-800",
    },
    connected: {
      symbol: "●",
      label: "Connected, syncing live",
      className: "border-success-300/60 bg-tavern-800 text-success-300",
    },
    reconnecting: {
      symbol: "↻",
      label: "Connection lost, reconnecting…",
      className: "border-gold-500 bg-tavern-800 text-gold-300",
    },
    refused: {
      symbol: "✕",
      label: "Access denied",
      className: "border-danger-600 bg-tavern-800 text-danger-300",
    },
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
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm text-parchment-100 ${className}`}
    >
      <span aria-hidden="true">{symbol}</span>
      <span>
        {label}
        {status === "refused" && refusal !== null ? `: ${refusal}` : null}
      </span>
    </p>
  );
}
