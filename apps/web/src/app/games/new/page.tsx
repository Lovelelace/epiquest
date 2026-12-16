import type { Metadata } from "next";
import { NewGamePage } from "@/features/games";

export const metadata: Metadata = { title: "Create a game · EpiQuest" };

export default function CreateGamePage() {
  return <NewGamePage />;
}
