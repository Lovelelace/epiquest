import { useRouter } from "expo-router";
import { Body, Button, Screen, Title } from "../components";
import { ServerStatus } from "./ServerStatus";

export default function HomeScreen(): React.JSX.Element {
  const router = useRouter();
  return (
    <Screen>
      <Title>EpiQuest</Title>
      <Body>Your virtual tabletop companion, compatible with 5th edition.</Body>
      <ServerStatus />
      <Button label="About and credits" variant="quiet" onPress={() => router.push("/about")} />
    </Screen>
  );
}
