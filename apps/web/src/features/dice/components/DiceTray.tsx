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
   * Lance `kinds` sur le plateau. Le mouvement se calcule pendant que le serveur tire les dés ;
   * quand `results` arrive, chaque dé est numéroté pour finir sur sa valeur, puis le jet est joué.
   * Se résout quand les dés sont arrêtés (tout de suite sans 3D). Rejette si `results` rejette.
   */
  roll(kinds: DieKind[], results: Promise<PhysicalResult[] | null>): Promise<void>;
}

export interface DiceTrayProps {
  /** Dés posés sur le plateau en attendant le lancer. */
  kinds: DieKind[];
  ref?: Ref<DiceTrayHandle>;
  /** Bruitage des chocs (tapis, bois, dés). Activé par défaut. */
  sound?: boolean;
  /** Classes du cadre. Le plateau remplit ce cadre : c'est à la vue qui l'accueille de le dimensionner. */
  className?: string;
  /** Éléments posés par-dessus le plateau (bouton de lancer, total…). */
  children?: ReactNode;
}

type Status = "loading" | "ready" | "unavailable";

/** Plateau 3D où l'on voit rouler les dés. Purement visuel : le résultat est annoncé ailleurs. */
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
    // three.js n'est chargé que sur les pages qui montrent le plateau.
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

  // Le son se règle à part : le couper ou le remettre ne recrée pas la scène.
  useEffect(() => {
    soundRef.current = sound;
    if (soundsRef.current) soundsRef.current.enabled = sound;
  }, [sound]);

  // Pose les dés choisis sur le plateau, sans les lancer.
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
        // Appelé pendant le clic sur « Lancer » : c'est le moment où le navigateur autorise le son.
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
      ? "Préparation du plateau…"
      : status === "unavailable"
        ? "Le plateau 3D n'est pas disponible sur cet appareil : le résultat s'affiche à côté."
        : kinds.length === 0
          ? "Le plateau est vide : choisissez des dés."
          : null;

  return (
    <div
      className={`relative overflow-hidden bg-[radial-gradient(ellipse_at_50%_25%,#2b3038_0%,#15181d_75%)] ${className}`}
    >
      <div ref={hostRef} className="absolute inset-0" aria-hidden="true" />
      {message ? (
        <p className="pointer-events-none absolute inset-x-0 top-4 px-4 text-center text-emerald-50 [text-shadow:0_1px_3px_#000]">
          {message}
        </p>
      ) : null}
      {children}
    </div>
  );
}
