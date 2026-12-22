"use client";

import { useState, useSyncExternalStore } from "react";
import { APP_NAME } from "@/lib/app";

// Chrome, Edge and Android offer an install prompt event; Safari on iPhone and iPad doesn't,
// so there the button explains Add to Home Screen instead.

interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let deferred: InstallPrompt | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // show our own button instead of the browser's banner
    deferred = e as InstallPrompt;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    notify();
  });
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  const m = window.matchMedia("(display-mode: standalone)");
  m.addEventListener("change", l);
  return () => {
    listeners.delete(l);
    m.removeEventListener("change", l);
  };
};

type Mode = "installed" | "prompt" | "ios" | "none";
function modeNow(): Mode {
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (standalone) return "installed";
  if (deferred) return "prompt";
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
  return ios ? "ios" : "none";
}

export function InstallApp({ className = "" }: { className?: string }) {
  const mode = useSyncExternalStore(subscribe, modeNow, () => "none" as Mode);
  const [help, setHelp] = useState(false);
  if (mode === "installed" || mode === "none") return null;
  return (
    <div className={`rounded-xl border border-accent/40 bg-surface p-3 text-sm ${className}`}>
      <div className="flex flex-wrap items-center gap-3">
        <span className="min-w-0 flex-1">Install {APP_NAME} on this device: it opens full screen, like a game, from your Home Screen.</span>
        <button
          onClick={async () => {
            if (mode === "ios") return setHelp((h) => !h);
            const p = deferred;
            if (!p) return;
            await p.prompt();
            await p.userChoice;
            deferred = null;
            notify();
          }}
          className="rounded-md bg-accent px-3 py-2 font-semibold text-background hover:bg-accent-strong"
        >
          Install app
        </button>
      </div>
      {mode === "ios" && help && (
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted">
          <li>Open this page in Safari.</li>
          <li>
            Tap the Share button (the square with an arrow pointing up) in the toolbar.
          </li>
          <li>Choose <span className="text-foreground">Add to Home Screen</span>, then <span className="text-foreground">Add</span>.</li>
          <li>Open {APP_NAME} from its new icon on your Home Screen.</li>
        </ol>
      )}
    </div>
  );
}

/**
 * Renders nothing; placed in the root layout so the install-prompt listener above is running on
 * every page (browsers announce it once per page load, maybe before an Install button is shown).
 */
export function InstallWatcher() {
  return null;
}
