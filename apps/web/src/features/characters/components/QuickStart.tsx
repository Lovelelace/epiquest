"use client";

import { classGuide, DIFFICULTY_NAMES } from "../class-guides";
import { CHARACTER_PRESETS, type CharacterPreset } from "../presets";

interface QuickStartProps {
  onChoose: (preset: CharacterPreset) => void;
  isApplying: boolean;
}

/** Ready-made characters: one click fills every step, then the summary shows the result. */
export function QuickStart({ onChoose, isApplying }: QuickStartProps) {
  return (
    <section aria-labelledby="quick-start-title" className="grid gap-3">
      <h3 id="quick-start-title" className="text-lg font-semibold">
        Quick start: ready-made characters
      </h3>
      <p className="text-slate-700">
        First character? Pick one to fill in every step with choices that work well together. You
        then check them on the summary, change what you like and give a name. Or build your own
        below, step by step.
      </p>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {CHARACTER_PRESETS.map((preset) => {
          const guide = classGuide(preset.class);
          return (
            <li key={preset.id} className="grid gap-2 rounded border border-slate-400 p-3">
              <h4 className="font-semibold">{preset.title}</h4>
              <p className="text-sm text-slate-700">
                {preset.origin}
                {guide && ` · ${DIFFICULTY_NAMES[guide.difficulty]}`}
              </p>
              <p>{preset.pitch}</p>
              <div className="self-end">
                <button
                  type="button"
                  disabled={isApplying}
                  className="rounded border border-blue-800 px-3 py-1 text-blue-800 hover:bg-blue-50 disabled:opacity-60"
                  onClick={() => onChoose(preset)}
                >
                  Use the {preset.title.toLowerCase()}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
