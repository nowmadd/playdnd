"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Part } from "@/lib/character/rules";
import { formatModifier } from "@/lib/character/scores";

export interface Tip {
  title: string;
  /** One or two plain sentences: what the number is for. */
  text: string;
  /** What adds up to the number. A base (like the 10 in Armor Class) shows without a plus sign. */
  parts?: Part[];
  /** The total as shown on the sheet. */
  total?: string | number;
}

const WIDTH = 264;

/**
 * A number that explains itself: hover it, tap it or tab to it to see what it means and what it's made of.
 * The tooltip is drawn on top of the page, so cards that clip their contents don't cut it off.
 */
export function NumberTip({ tip, className = "", children }: { tip: Tip; className?: string; children: React.ReactNode }) {
  const button = useRef<HTMLButtonElement>(null);
  const touch = useRef(false);
  const id = useId();
  const [at, setAt] = useState<React.CSSProperties>();
  const close = useCallback(() => setAt(undefined), []);

  const open = () => {
    const r = button.current?.getBoundingClientRect();
    if (!r) return;
    const width = Math.min(WIDTH, window.innerWidth - 16);
    const left = Math.max(8, Math.min(r.left + r.width / 2 - width / 2, window.innerWidth - width - 8));
    // Below the number when it's in the upper half of the screen, above it otherwise.
    setAt(r.top < window.innerHeight / 2 ? { left, width, top: r.bottom + 6 } : { left, width, bottom: window.innerHeight - r.top + 6 });
  };

  const shown = !!at;
  useEffect(() => {
    if (!shown) return;
    const outside = (e: PointerEvent) => !button.current?.contains(e.target as Node) && close();
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", key);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", key);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [shown, close]);

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-describedby={shown ? id : undefined}
        onPointerEnter={(e) => e.pointerType === "mouse" && open()}
        onPointerLeave={(e) => e.pointerType === "mouse" && close()}
        onPointerDown={(e) => { touch.current = e.pointerType !== "mouse"; }}
        onFocus={(e) => e.currentTarget.matches(":focus-visible") && open()}
        onBlur={close}
        onClick={() => {
          // A second tap closes it; with a mouse, hovering already decides.
          if (touch.current && shown) close();
          else open();
        }}
        className={`cursor-help rounded-md outline-none transition-shadow hover:ring-1 hover:ring-accent/50 focus-visible:ring-2 focus-visible:ring-accent ${className}`}
      >
        {children}
      </button>
      {at &&
        createPortal(
          <div id={id} role="tooltip" style={at} className="pointer-events-none fixed z-50 rounded-lg border border-accent/40 bg-surface-2 p-3 text-left text-xs leading-relaxed text-foreground shadow-xl shadow-black/50">
            <div className="font-semibold text-accent">{tip.title}</div>
            <p className="mt-0.5">{tip.text}</p>
            {tip.parts && tip.parts.length > 0 && (
              <dl className="mt-2 border-t border-border pt-1.5">
                {tip.parts.map((p, i) => (
                  <div key={i} className="flex justify-between gap-3">
                    <dt className="text-muted">{p.label}</dt>
                    <dd className="font-mono">{i === 0 && tip.total !== undefined && !/^[+-]/.test(String(tip.total)) ? p.value : formatModifier(p.value)}</dd>
                  </div>
                ))}
                {tip.total !== undefined && (
                  <div className="mt-1 flex justify-between gap-3 border-t border-border pt-1 font-semibold">
                    <dt>Total</dt>
                    <dd className="font-mono">{tip.total}</dd>
                  </div>
                )}
              </dl>
            )}
          </div>,
          document.body,
        )}
    </>
  );
}
