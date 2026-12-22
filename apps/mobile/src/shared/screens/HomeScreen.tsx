import { Body, Screen, Title } from "../components";
import { ServerStatus } from "./ServerStatus";

export default function HomeScreen(): React.JSX.Element {
  return (
    <Screen>
      <Title>EpiQuest</Title>
      <Body>Your virtual tabletop companion, compatible with 5th edition.</Body>
      <ServerStatus />
    </Screen>
  );
}
