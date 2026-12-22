import type { Metadata, Viewport } from "next";
import { Cinzel, Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { InstallWatcher } from "@/components/InstallApp";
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
  applicationName: APP_NAME,
  // Installed on an iPhone's Home Screen it opens full screen, drawing under the status bar.
  appleWebApp: { title: APP_NAME, statusBarStyle: "black-translucent" },
  icons: { icon: [{ url: "/favicon.ico" }, { url: "/icons/icon-192.png", type: "image/png", sizes: "192x192" }], apple: "/icons/apple-touch-icon.png" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#14110f",
  colorScheme: "dark",
  // Use the whole screen, notch included; pages keep clear of it with the safe-area insets.
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} ${display.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <InstallWatcher />
        <header className="border-b border-border bg-surface pt-[env(safe-area-inset-top)]">
          <nav className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 py-2 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:h-14 sm:flex-nowrap sm:py-0">
            <Link href="/" className="flex items-center gap-2 font-display text-lg font-bold tracking-wide text-accent">
              {APP_NAME}
              <span title="Still being built: some things may change or not work yet" className="rounded-full border border-accent/50 px-1.5 py-0.5 font-sans text-[10px] font-semibold uppercase leading-none tracking-wider">
                Beta
              </span>
            </Link>
            {/* On a phone the links get their own row, so nothing is squeezed. */}
            <div className="order-last flex w-full gap-6 pt-2 sm:order-none sm:w-auto sm:pt-0">
              <Link href="/characters" className="py-1 text-sm text-muted hover:text-foreground">
                Characters
              </Link>
              <Link href="/campaigns" className="py-1 text-sm text-muted hover:text-foreground">
                Campaigns
              </Link>
            </div>
            <div className="ml-auto">
              <Suspense fallback={<div className="h-8 w-24 animate-pulse rounded bg-surface-2" />}>
                <UserMenu />
              </Suspense>
            </div>
          </nav>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 py-6 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:py-8">{children}</main>
        <footer className="border-t border-border px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-6 text-xs leading-relaxed text-muted">
          <p className="mx-auto max-w-6xl">{SRD_ATTRIBUTION}</p>
        </footer>
      </body>
    </html>
  );
}
