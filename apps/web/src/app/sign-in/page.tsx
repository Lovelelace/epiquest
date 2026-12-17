import type { Metadata } from "next";
import { safeNextPath, SignInForm } from "@/features/account";

export const metadata: Metadata = { title: "Sign in · EpiQuest" };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next } = await searchParams;
  return (
    <main className="mx-auto max-w-md px-6 py-12">
      <SignInForm next={safeNextPath(next)} />
    </main>
  );
}
