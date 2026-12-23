export type EditorTool = "walls" | "doors";

const TOOLS: { value: EditorTool; label: string; symbol: string; description: string }[] = [
  {
    value: "walls",
    label: "Walls",
    symbol: "▌",
    description: "Click near the edge of a square to place a wall there; click again to remove it.",
  },
  {
    value: "doors",
    label: "Doors",
    symbol: "🚪",
    description: "Click near an edge to place a closed door; click it again to open or close it.",
  },
];

/** What a click on the map does, with what each tool does written out (#171). */
export function EditorTools({
  tool,
  onChange,
}: {
  tool: EditorTool;
  onChange: (tool: EditorTool) => void;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="font-semibold">Tool: what a click on the map does</legend>
      {TOOLS.map((option) => (
        <label
          key={option.value}
          title={option.description}
          className="flex cursor-pointer items-start gap-3 rounded border-2 border-slate-300 p-2 has-checked:border-amber-500 has-checked:bg-amber-50 has-focus-visible:outline-3 has-focus-visible:outline-amber-500"
        >
          <input
            type="radio"
            name="map-editor-tool"
            value={option.value}
            checked={tool === option.value}
            onChange={() => onChange(option.value)}
            className="sr-only"
          />
          <span aria-hidden="true" className="text-xl leading-none">
            {option.symbol}
          </span>
          <span>
            <span className="block font-medium">{option.label}</span>
            <span className="block text-sm text-slate-700">{option.description}</span>
          </span>
        </label>
      ))}
      <p className="text-sm text-slate-700">
        On the map, walls are thick dark lines; doors are short bars, amber when closed and dashed
        when open.
      </p>
    </fieldset>
  );
}
