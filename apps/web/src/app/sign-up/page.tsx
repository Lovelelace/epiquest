import type { Metadata } from "next";
import { SignUpForm } from "@/features/account";

export const metadata: Metadata = { title: "Create an account · EpiQuest" };

export default function SignUpPage() {
  return (
    <main className="mx-auto max-w-md px-6 py-12">
      <SignUpForm />
    </main>
  );
}
