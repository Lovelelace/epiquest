import type { Metadata } from "next";
import { safeNextPath, SignUpForm } from "@/features/account";

export const metadata: Metadata = { title: "Create an account · EpiQuest" };

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next } = await searchParams;
  return (
    <main className="mx-auto max-w-md px-6 py-12">
      <SignUpForm next={safeNextPath(next)} />
    </main>
  );
}
