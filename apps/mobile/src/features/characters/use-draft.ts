import { clearedChoices } from "@epiquest/character-guide";
import type {
  CharacterDraft,
  CharacterDraftUpdate,
  CreationOptions,
  DraftChoices,
} from "@epiquest/schemas";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, errorMessage } from "../../shared/api";
import { useLoaded } from "../../shared/use-loaded";
import { getCreationOptions, getDraft, rollAbilities, updateDraft } from "./api";

export interface DraftEditor {
  draft: CharacterDraft;
  /** What the origin allows: null until species, class and background are chosen. */
  options: CreationOptions | null;
  /** Saves choices. The screen shows them at once, without waiting for the server. */
  update: (choices: Partial<DraftChoices>) => void;
  /** Saves several updates in order. Resolves once the server has them all. */
  saveAll: (updates: CharacterDraftUpdate[]) => Promise<void>;
  /** Runs a change made by the server itself (dice, ready-made character). */
  replaceWith: (run: () => Promise<CharacterDraft>) => Promise<void>;
  rollScores: () => Promise<void>;
  /** Goes up when the draft changes otherwise than by the current step's form. */
  revision: number;
  /** What the last change cleared, or `null`. */
  notice: string | null;
  error: string | null;
}

/** The server refuses (422) while a subspecies is missing: there is nothing to offer yet. */
async function loadCreationOptions(id: string): Promise<CreationOptions | null> {
  try {
    return await getCreationOptions(id);
  } catch (error) {
    if (error instanceof ApiError && error.status === 422) return null;
    throw error;
  }
}

/**
 * A creation draft and its saves. Changes go to the server one after the other: two quick taps
 * cannot cross on the way, and the server's answer replaces the screen's draft only when nothing
 * more recent is waiting. After a failure, the draft is read again: the screen never shows a
 * choice the server does not have.
 */
export function useDraft(id: string): {
  editor: DraftEditor | null;
  loadError: string | null;
  retry: () => void;
} {
  const loaded = useLoaded(id, getDraft);
  const [draft, setDraft] = useState<CharacterDraft | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const waiting = useRef(0);
  /** Last draft confirmed by the server. */
  const saved = useRef<CharacterDraft | null>(null);

  useEffect(() => {
    if (!loaded.data) return;
    saved.current = loaded.data;
    setDraft(loaded.data);
  }, [loaded.data]);

  const enqueue = useCallback(
    (run: () => Promise<CharacterDraft>, isFromForm: boolean): Promise<void> => {
      waiting.current += 1;
      const job = queue.current.then(async () => {
        try {
          const next = await run();
          const cleared = saved.current ? clearedChoices(saved.current, next) : null;
          saved.current = next;
          setError(null);
          setNotice(cleared);
          waiting.current -= 1;
          if (waiting.current === 0) setDraft(next);
          if (!isFromForm) setRevision((count) => count + 1);
        } catch (failure) {
          waiting.current -= 1;
          setError(`Saving failed. ${errorMessage(failure)}`);
          const current = await getDraft(id).catch(() => saved.current);
          saved.current = current;
          if (waiting.current === 0) setDraft(current);
          setRevision((count) => count + 1);
        }
      });
      queue.current = job;
      return job;
    },
    [id],
  );

  const update = useCallback(
    (choices: Partial<DraftChoices>) => {
      setDraft((current) =>
        current ? { ...current, choices: { ...current.choices, ...choices } } : current,
      );
      void enqueue(() => updateDraft(id, { choices }), true);
    },
    [enqueue, id],
  );

  const replaceWith = useCallback(
    (run: () => Promise<CharacterDraft>) => enqueue(run, false),
    [enqueue],
  );

  const saveAll = useCallback(
    (updates: CharacterDraftUpdate[]) =>
      replaceWith(async () => {
        let last: CharacterDraft | null = null;
        for (const item of updates) last = await updateDraft(id, item);
        return last ?? getDraft(id);
      }),
    [id, replaceWith],
  );

  const rollScores = useCallback(() => replaceWith(() => rollAbilities(id)), [id, replaceWith]);

  // The options depend on what the server knows, not on a choice still on its way. The ability
  // scores count too: they set how many spells a cleric prepares.
  const known = saved.current?.choices;
  const origin =
    draft && known?.species && known.class && known.background
      ? `${known.species}|${known.class}|${known.background}`
      : null;
  const loadOptions = useCallback(() => loadCreationOptions(id), [id]);
  const loadedOptions = useLoaded(
    origin && `${origin}|${JSON.stringify(known?.baseAbilityScores)}`,
    loadOptions,
  );
  // While they load again for new scores, the previous ones stay on screen.
  const latest = useRef<{ origin: string; options: CreationOptions } | null>(null);
  if (origin && loadedOptions.data) latest.current = { origin, options: loadedOptions.data };
  const options =
    loadedOptions.data ?? (latest.current?.origin === origin ? latest.current?.options : null);

  return {
    editor: draft && {
      draft,
      options: options ?? null,
      update,
      saveAll,
      replaceWith,
      rollScores,
      revision,
      notice,
      error: error ?? loadedOptions.error,
    },
    loadError: loaded.error,
    retry: loaded.retry,
  };
}
