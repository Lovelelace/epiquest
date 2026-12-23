"use client";

import { type ReactNode, useCallback, useEffect, useState } from "react";
import { listOptions, type OriginEntity, type SrdOption, type SrdOptionDetail } from "../api";
import { subspecies } from "@epiquest/character-guide";
import { OptionDetail } from "./OptionDetail";
import { OptionList } from "./OptionList";

interface OriginStepProps {
  entity: OriginEntity;
  legend: string;
  value: string | null;
  onChange: (slug: string) => void;
  /** Shown above the options, for example a warning before a change. */
  notice?: ReactNode;
}

/** Origin choice step (species, class or background), with the option's details. */
export function OriginStep({ entity, legend, value, onChange, notice }: OriginStepProps) {
  const [options, setOptions] = useState<SrdOption[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  // For species: the parent species shown when the draft holds a subspecies.
  const [parent, setParent] = useState<string | null>(null);
  const [subOptions, setSubOptions] = useState<SrdOption[]>([]);

  useEffect(() => {
    listOptions(entity)
      .then((items) =>
        // Subspecies have no speed of their own: only parent species are shown.
        setOptions(
          entity === "species"
            ? items.filter((item) => "speed" in item && item.speed !== null)
            : items,
        ),
      )
      .catch(() => setError("Could not load the options. Try again later."));
  }, [entity]);

  const selectedTop =
    entity === "species" && value && options && !options.some((option) => option.slug === value)
      ? parent
      : value;

  const handleParentLoaded = useCallback((detail: SrdOptionDetail) => {
    setSubOptions(subspecies(detail.data));
  }, []);

  const handleSubLoaded = useCallback((detail: SrdOptionDetail) => {
    const race = detail.data.race;
    if (
      typeof race === "object" &&
      race !== null &&
      "index" in race &&
      typeof race.index === "string"
    ) {
      setParent(race.index);
    }
  }, []);

  if (error) return <p role="alert">{error}</p>;
  if (!options) return <p>Loading options…</p>;

  const isSubspecies = entity === "species" && value !== null && value !== selectedTop;
  return (
    <div className="grid gap-6">
      {notice}
      <OptionList
        name={entity}
        legend={legend}
        options={options}
        value={selectedTop}
        onChange={(slug) => {
          setParent(slug);
          setSubOptions([]);
          onChange(slug);
        }}
      />
      {isSubspecies && value && !parent && (
        <OptionDetail entity="species" slug={value} onLoaded={handleSubLoaded} />
      )}
      {selectedTop && (
        <OptionDetail
          entity={entity}
          slug={selectedTop}
          {...(entity === "species" ? { onLoaded: handleParentLoaded } : {})}
        />
      )}
      {entity === "species" && subOptions.length > 0 && (
        <>
          <OptionList
            name="subspecies"
            legend="Subspecies"
            options={subOptions}
            value={isSubspecies ? value : null}
            onChange={onChange}
          />
          {isSubspecies && value && parent && <OptionDetail entity="species" slug={value} />}
        </>
      )}
    </div>
  );
}
