import type { Metadata } from "next";
import { Cinzel, Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { UserMenu } from "@/components/UserMenu";
import { APP_NAME } from "@/lib/app";
import { SRD_ATTRIBUTION } from "@/lib/rules";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const display = Cinzel({ variable: "--font-display", subsets: ["latin"], weight: ["600", "700"] });

export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s · ${APP_NAME}` },
  description: "Create characters and play fifth-edition fantasy adventures online with your group.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} ${display.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <header className="border-b border-border bg-surface">
          <nav className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4">
            <Link href="/" className="flex items-center gap-2 font-display text-lg font-bold tracking-wide text-accent">
              {APP_NAME}
              <span title="Still being built: some things may change or not work yet" className="rounded-full border border-accent/50 px-1.5 py-0.5 font-sans text-[10px] font-semibold uppercase leading-none tracking-wider">
                Beta
              </span>
            </Link>
            <Link href="/characters" className="text-sm text-muted hover:text-foreground">
              Characters
            </Link>
            <div className="ml-auto">
              <Suspense fallback={<div className="h-8 w-24 animate-pulse rounded bg-surface-2" />}>
                <UserMenu />
              </Suspense>
            </div>
          </nav>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
        <footer className="border-t border-border px-4 py-6 text-xs leading-relaxed text-muted">
          <p className="mx-auto max-w-6xl">{SRD_ATTRIBUTION}</p>
        </footer>
      </body>
    </html>
  );
}
