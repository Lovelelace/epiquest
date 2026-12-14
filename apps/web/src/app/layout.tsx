import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AccountProvider } from "@/features/account";
import { MAIN_CONTENT_ID, MainMenu, SkipLink } from "@/features/navigation";
import "./globals.css";

export const metadata: Metadata = {
  title: "EpiQuest",
  description: "Table de jeu de rôle virtuelle compatible 5e édition",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body className="min-h-screen bg-white text-slate-900 antialiased">
        <AccountProvider>
          <SkipLink />
          <MainMenu />
          <div id={MAIN_CONTENT_ID} tabIndex={-1} className="focus:outline-none">
            {children}
          </div>
        </AccountProvider>
      </body>
    </html>
  );
}
