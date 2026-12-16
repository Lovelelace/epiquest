import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AccountProvider } from "@/features/account";
import { MAIN_CONTENT_ID, MainMenu, SkipLink } from "@/features/navigation";
import "@fontsource/cinzel/600.css";
import "@fontsource/cinzel/700.css";
import "@fontsource-variable/inter";
import "./globals.css";

export const metadata: Metadata = {
  title: "EpiQuest",
  description: "Virtual tabletop for 5th edition role-playing games",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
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
