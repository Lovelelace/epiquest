import {
  choicesClearedBy,
  classGuide,
  DIFFICULTY_NAMES,
  type OriginChoice,
  subspecies,
} from "@epiquest/character-guide";
import { useCallback, useEffect } from "react";
import { Alert, type Choice, LoadError, RadioList } from "../../../shared/components";
import { useLoaded } from "../../../shared/use-loaded";
import { getOption, listOptions, type OriginEntity, type SrdOptionDetail } from "../api";
import type { DraftEditor } from "../use-draft";
import { OptionDetail } from "./OptionDetail";

const ENTITIES: Record<OriginChoice, OriginEntity> = {
  species: "species",
  class: "classes",
  background: "backgrounds",
};
const LEGENDS: Record<OriginChoice, string> = {
  species: "Species",
  class: "Class",
  background: "Background",
};

/** For a new player, a class says in one sentence what it does and how hard it is to play. */
function describe(choice: OriginChoice, slug: string): string | undefined {
  const guide = choice === "class" ? classGuide(slug) : null;
  return guide ? `${guide.summary} ${DIFFICULTY_NAMES[guide.difficulty]}.` : undefined;
}

/** Species a subspecies belongs to ("elf" for "high-elf"). */
function parentOf(detail: SrdOptionDetail | null): string | null {
  const race = detail?.data.race;
  return typeof race === "object" &&
    race !== null &&
    "index" in race &&
    typeof race.index === "string"
    ? race.index
    : null;
}

/** Choice of the species (and its subspecies), the class or the background. */
export function OriginStep({
  choice,
  editor: { draft, update },
  onBlocked,
}: {
  choice: OriginChoice;
  editor: DraftEditor;
  /** Something the draft cannot tell by itself is missing: why, or `null`. */
  onBlocked: (reason: string | null) => void;
}): React.JSX.Element {
  const entity = ENTITIES[choice];
  const value = draft.choices[choice];
  const list = useLoaded(entity, listOptions);
  const load = useCallback((slug: string) => getOption(entity, slug), [entity]);
  const detail = useLoaded(value, load);
  const isTop = list.data?.some((option) => option.slug === value) ?? false;
  const topSlug = isTop ? value : parentOf(detail.data);
  const parent = useLoaded(isTop ? null : topSlug, load);

  const top = isTop ? detail.data : parent.data;
  const children = choice === "species" && top ? subspecies(top.data) : [];
  // Only the rules of the species say that it has subspecies: the draft alone looks complete.
  const reason =
    isTop && top && children.length > 0 ? `Choose a subspecies of ${top.name} to continue.` : null;
  useEffect(() => {
    onBlocked(reason);
    return () => onBlocked(null);
  }, [onBlocked, reason]);

  if (list.error) return <LoadError message={list.error} onRetry={list.retry} />;
  if (!list.data) return <Alert title="Loading the options…" />;

  const cleared = choicesClearedBy(choice, draft);
  const toChoice = ({ slug, name }: { slug: string; name: string }): Choice => ({
    value: slug,
    label: name,
    description: describe(choice, slug),
  });
  const choose = (slug: string) => {
    if (slug !== value) update({ [choice]: slug });
  };

  return (
    <>
      {cleared ? (
        <Alert title={`Changing the ${choice} clears ${cleared}`}>
          They depend on it: you will choose them again.
        </Alert>
      ) : null}
      <RadioList
        legend={LEGENDS[choice]}
        options={list.data.map(toChoice)}
        value={topSlug}
        onChange={choose}
      />
      {children.length > 0 && top ? (
        <RadioList
          legend={`Subspecies of ${top.name}`}
          options={children.map(toChoice)}
          value={isTop ? null : value}
          onChange={choose}
        />
      ) : null}
      {detail.error ? <LoadError message={detail.error} onRetry={detail.retry} /> : null}
      {top && !isTop ? <OptionDetail entity={entity} detail={top} /> : null}
      {detail.data ? <OptionDetail entity={entity} detail={detail.data} /> : null}
    </>
  );
}
