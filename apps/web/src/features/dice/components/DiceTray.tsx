"use client";

import { useEffect, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from "react";
import type { PhysicalResult } from "../palette";
import { labelsShowing, type DieKind } from "../tray/polyhedra";
import { motionSeed, runSimulation } from "../tray/run-simulation";
import type { DiceScene } from "../tray/scene";
import { DiceSounds } from "../tray/sound";
import { prefersReducedMotion, supportsWebGL } from "../tray/webgl";

export interface DiceTrayHandle {
  /**
   * Throws `kinds` into the tray. The motion is computed while the server rolls the dice; when
   * `results` arrives, each die is numbered to land on its value, then the roll is played.
   * Resolves when the dice have stopped (immediately without 3D). Rejects if `results` rejects.
   */
  roll(kinds: DieKind[], results: Promise<PhysicalResult[] | null>): Promise<void>;
}

export interface DiceTrayProps {
  /** Dice placed in the tray while waiting for the roll. */
  kinds: DieKind[];
  ref?: Ref<DiceTrayHandle>;
  /** Impact sound effects (felt, wood, dice). On by default. */
  sound?: boolean;
  /** Frame classes. The tray fills this frame: the host view is responsible for sizing it. */
  className?: string;
  /** Elements laid over the tray (roll button, total…). */
  children?: ReactNode;
}

type Status = "loading" | "ready" | "unavailable";

/** 3D dice tray where the dice roll. Purely visual: the result is announced elsewhere. */
export function DiceTray({ kinds, ref, sound = true, className = "", children }: DiceTrayProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<DiceScene | null>(null);
  const rollingRef = useRef(false);
  const soundsRef = useRef<DiceSounds | null>(null);
  const soundRef = useRef(sound);
  const [status, setStatus] = useState<Status>("loading");
  const kindsKey = kinds.join(",");

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !supportsWebGL()) {
      setStatus("unavailable");
      return;
    }
    let cancelled = false;
    // three.js is only loaded on pages that show the dice tray.
    import("../tray/scene")
      .then(({ DiceScene }) => {
        if (cancelled) return;
        const sounds = (soundsRef.current ??= new DiceSounds(soundRef.current));
        void sounds.preload();
        sceneRef.current = new DiceScene(host, prefersReducedMotion(), (impact) =>
          sounds.impact(impact.surface, impact.speed, impact.frame),
        );
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("unavailable");
      });
    return () => {
      cancelled = true;
      sceneRef.current?.dispose();
      sceneRef.current = null;
      soundsRef.current?.dispose();
      soundsRef.current = null;
    };
  }, []);

  // Sound is set separately: muting or unmuting it does not recreate the scene.
  useEffect(() => {
    soundRef.current = sound;
    if (soundsRef.current) soundsRef.current.enabled = sound;
  }, [sound]);

  // Places the chosen dice in the tray, without throwing them.
  useEffect(() => {
    if (status !== "ready" || rollingRef.current) return;
    const preview =
      kindsKey === ""
        ? []
        : (kindsKey.split(",").map((k) => (k === "pct" ? k : Number(k))) as DieKind[]);
    let current = true;
    void runSimulation({ kinds: preview, mode: "drop", seed: motionSeed() }).then((simulation) => {
      if (current && !rollingRef.current) void sceneRef.current?.play(preview, simulation);
    });
    return () => {
      current = false;
    };
  }, [kindsKey, status]);

  useImperativeHandle(
    ref,
    () => ({
      async roll(rolled, results) {
        // Called during the click on "Roll": that is when the browser allows sound.
        soundsRef.current?.unlock();
        const scene = sceneRef.current;
        if (!scene) {
          await results;
          return;
        }
        rollingRef.current = true;
        try {
          const [simulation, faces] = await Promise.all([
            runSimulation({ kinds: rolled, mode: "throw", seed: motionSeed() }),
            results,
          ]);
          if (!faces || faces.length !== rolled.length || sceneRef.current !== scene) return;
          const pick = (count: number) => Math.floor(Math.random() * count);
          const labels = faces.map((face, i) =>
            labelsShowing(face.kind, simulation.tops[i]!, face.label, pick),
          );
          await scene.play(rolled, simulation, labels);
          faces.forEach((face, i) => scene.setKept(i, face.kept));
        } finally {
          rollingRef.current = false;
        }
      },
    }),
    [],
  );

  const message =
    status === "loading"
      ? "Preparing the dice tray…"
      : status === "unavailable"
        ? "The 3D dice tray is not available on this device: the result is shown alongside."
        : kinds.length === 0
          ? "The tray is empty: choose some dice."
          : null;

  return (
    <div
      className={`relative overflow-hidden bg-[radial-gradient(ellipse_at_50%_25%,var(--color-tavern-700)_0%,var(--color-tavern-night)_75%)] ${className}`}
    >
      <div ref={hostRef} className="absolute inset-0" aria-hidden="true" />
      {message ? (
        <p className="pointer-events-none absolute inset-x-0 top-4 px-4 text-center text-parchment-50 [text-shadow:0_1px_3px_var(--color-tavern-night)]">
          {message}
        </p>
      ) : null}
      {children}
    </div>
  );
}
