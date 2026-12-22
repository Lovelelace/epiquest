import type { Metadata } from "next";
import { MyCharacters } from "@/features/characters";

export const metadata: Metadata = { title: "Characters · EpiQuest" };

export default function CharactersPage() {
  return <MyCharacters />;
}
