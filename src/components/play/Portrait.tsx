"use client";

import { useRef, useState, useTransition } from "react";
import { savePortrait } from "@/app/characters/actions";
import { squareImage } from "@/lib/squareImage";

/** A centered square at 320 px as JPEG (~20–40 KB). */
const resize = (file: File) => squareImage(file, 320);

/** The character's portrait; the owner can tap it to upload or remove one. Falls back to initials. */
export function Portrait({ characterId, name, initial, level, className = "" }: { characterId?: string; name: string; initial?: string; level: number; className?: string }) {
  const [src, setSrc] = useState(initial);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const editable = !!characterId;
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";

  const choose = (file?: File) => {
    if (!file || !characterId) return;
    setError(undefined);
    start(async () => {
      try {
        const dataUrl = await resize(file);
        const res = await savePortrait(characterId, dataUrl);
        if (res.ok) setSrc(dataUrl);
        else setError(res.error);
      } catch {
        setError("Couldn't read that image.");
      }
    });
  };

  const remove = () => {
    if (!characterId) return;
    start(async () => {
      const res = await savePortrait(characterId, null);
      if (res.ok) setSrc(undefined);
      else setError(res.error);
    });
  };

  return (
    <div className={`relative shrink-0 ${className}`}>
      <button
        type="button"
        disabled={!editable || pending}
        onClick={() => input.current?.click()}
        title={editable ? (src ? "Change portrait" : "Upload a portrait") : undefined}
        className="group relative block h-full w-full overflow-hidden rounded-2xl border-2 border-accent/70 bg-gradient-to-br from-accent/40 via-surface-2 to-background shadow-[0_0_24px_-6px] shadow-accent/50"
      >
        {src ? (
          // A data URL stored with the character; next/image adds nothing for these.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={`Portrait of ${name}`} className="h-full w-full object-cover" />
        ) : (
          <span className="flex h-full w-full items-center justify-center font-display text-4xl font-bold text-foreground/80">{initials}</span>
        )}
        {editable && (
          <span className="absolute inset-x-0 bottom-0 bg-black/60 py-1 text-center text-[10px] font-semibold uppercase tracking-wider text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
            {pending ? "Saving…" : src ? "Change" : "Add photo"}
          </span>
        )}
      </button>
      <span className="absolute -bottom-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full border-2 border-background bg-accent font-display text-sm font-bold text-background" title={`Level ${level}`}>
        {level}
      </span>
      {editable && (
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ""; }} />
      )}
      {editable && src && !pending && (
        <button type="button" onClick={remove} className="absolute -left-2 -top-2 hidden h-6 w-6 items-center justify-center rounded-full border border-border bg-surface text-xs text-muted hover:text-danger group-hover:flex [div:hover>&]:flex" aria-label="Remove portrait" title="Remove portrait">
          ×
        </button>
      )}
      {error && <p role="alert" className="absolute left-0 top-full mt-3 w-48 text-xs text-danger">{error}</p>}
    </div>
  );
}
