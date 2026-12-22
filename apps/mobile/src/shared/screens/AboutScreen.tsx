import { Body, Card, Screen, SectionTitle, Title } from "../components";

/** Credits required by the licenses of the content used (see NOTICE.md). */
export default function AboutScreen(): React.JSX.Element {
  return (
    <Screen>
      <Title>About</Title>
      <Card>
        <SectionTitle>Rules content</SectionTitle>
        <Body>
          This work includes material taken from the System Reference Document 5.1 (“SRD 5.1”) by
          Wizards of the Coast LLC and available at
          https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed
          under the Creative Commons Attribution 4.0 International License available at
          https://creativecommons.org/licenses/by/4.0/legalcode.
        </Body>
        <Body>
          EpiQuest is 5th edition compatible. It is not affiliated with, endorsed or sponsored by
          Wizards of the Coast.
        </Body>
      </Card>
      <Card>
        <SectionTitle>Fonts and icons</SectionTitle>
        <Body>
          Cinzel by Natanael Gama and Inter by Rasmus Andersson, under the SIL Open Font License
          1.1. Material Design Icons by Pictogrammers, under the Apache License 2.0.
        </Body>
      </Card>
    </Screen>
  );
}
