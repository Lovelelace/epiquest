import { useState } from "react";

/**
 * How to draw a map, in five steps (#171). Open by default on an empty map, so that a first-time
 * GM sees it before anything else.
 */
export function EditorHelp({ startsOpen }: { startsOpen: boolean }) {
  const [isOpen, setIsOpen] = useState(startsOpen);
  return (
    <details
      open={isOpen}
      onToggle={(event) => setIsOpen(event.currentTarget.open)}
      className="rounded border border-slate-300 bg-amber-50 p-3 text-sm"
    >
      <summary className="cursor-pointer font-semibold">How to draw a map</summary>
      <ol className="mt-2 list-decimal space-y-1 pl-5">
        <li>
          <strong>Size</strong>: how many squares wide and tall. One square is 5 feet (1.5 m).
        </li>
        <li>
          <strong>Picture</strong> (optional): a PNG, JPEG or WebP drawing of the place, up to 10
          MB. It is stretched over the whole grid; &quot;Fit the rows to the picture&quot; keeps the
          squares square, with fewer columns if the rows would pass 100.
        </li>
        <li>
          <strong>Walls</strong>: choose the Walls tool, then click a square near the edge where the
          wall goes. Click again to remove it. Walls stop tokens and sight.
        </li>
        <li>
          <strong>Doors</strong>: choose the Doors tool and click an edge: a closed door appears.
          Click it again to open or close it.
        </li>
        <li>
          <strong>Save</strong>, then place the map from the game table (GM view, Map tab): the fog
          starts over.
        </li>
      </ol>
      <p className="mt-2">
        Players never get the whole picture: only the squares revealed, by you or by the
        characters&apos; sight with the automatic fog.
      </p>
    </details>
  );
}
