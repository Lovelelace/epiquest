import type { Metadata } from "next";
import { GamesHome } from "@/features/games";

export const metadata: Metadata = { title: "Games · EpiQuest" };

export default function GamesPage() {
  return <GamesHome />;
}
