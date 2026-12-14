import type { Metadata } from "next";
import { SignInForm } from "@/features/account";

export const metadata: Metadata = { title: "Se connecter · EpiQuest" };

export default function SignInPage() {
  return (
    <main className="mx-auto max-w-md px-6 py-12">
      <SignInForm />
    </main>
  );
}
