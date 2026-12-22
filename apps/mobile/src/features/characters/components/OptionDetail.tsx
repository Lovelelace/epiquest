import { detailFacts } from "@epiquest/character-guide";
import { Body, Card, Disclosure, Facts, SectionTitle } from "../../../shared/components";
import type { OriginEntity, SrdOptionDetail } from "../api";

/** Key facts of a species, class or background; its rules text is folded. */
export function OptionDetail({
  entity,
  detail,
}: {
  entity: OriginEntity;
  detail: SrdOptionDetail;
}): React.JSX.Element {
  return (
    <Card>
      <SectionTitle>{detail.name}</SectionTitle>
      <Facts facts={detailFacts(entity, detail.data)} />
      {detail.description ? (
        <Disclosure label={`Rules text: ${detail.name}`}>
          <Body>{detail.description}</Body>
        </Disclosure>
      ) : null}
    </Card>
  );
}
