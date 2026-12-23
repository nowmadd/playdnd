"use client";

import { useState, useTransition } from "react";
import { addPartyTokens, addToken, clearMapImage, newMap, removeMap, saveMap, showMap } from "@/app/campaigns/mapActions";
import { inputBase, inputClass } from "@/components/wizard/ui";
import { MAX_IMAGE_CHARS, SIZES, TOKEN_COLORS, type MapGrid, type MapSummary, type MapView, type TokenSize } from "@/lib/vtt/map";

const button = "rounded-md bg-accent px-3 py-2 text-sm font-semibold text-background hover:bg-accent-strong disabled:opacity-50";
const quiet = "rounded-md border border-border px-3 py-2 text-sm hover:border-accent disabled:opacity-50";
type Done = { ok: boolean; error?: string };

/** Shrink an uploaded map to at most 2560 px on its long side, as a JPEG small enough to send. */
async function shrink(file: File): Promise<{ dataUrl: string; width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  for (const [max, quality] of [[2560, 0.82], [2048, 0.75], [1600, 0.7]] as const) {
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, width, height);
    const dataUrl = canvas.toDataURL("image/jpeg", quality);
    if (dataUrl.length <= MAX_IMAGE_CHARS) return { dataUrl, width, height };
  }
  throw new Error("That image is too large. Try a smaller file.");
}

async function upload(campaignId: string, mapId: string, file: File, squaresAcross: number): Promise<Done> {
  try {
    const image = await shrink(file);
    const res = await fetch(`/api/campaigns/${campaignId}/maps/${mapId}/image`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...image, squaresAcross }),
    });
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    return res.ok ? { ok: true } : { ok: false, error: body.error ?? "The upload didn't work. Try again." };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "The upload didn't work." };
  }
}

/** Which map the DM is looking at, whether players see it, and the buttons to change it. */
export function MapBar({
  campaignId,
  maps,
  map,
  activeMapId,
  onView,
  onChanged,
}: {
  campaignId: string;
  maps: MapSummary[];
  map: MapView | null;
  activeMapId?: string;
  onView: (mapId?: string) => void;
  onChanged: () => void;
}) {
  const [panel, setPanel] = useState<"new" | "settings" | "token">();
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<Done>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      setError(r.ok ? undefined : r.error);
      if (r.ok) after?.();
      onChanged();
    });
  const shown = map && map.id === activeMapId;
  const toggle = (p: typeof panel) => setPanel(panel === p ? undefined : p);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {maps.length > 0 && (
          <select value={map?.id ?? ""} onChange={(e) => onView(e.target.value || undefined)} aria-label="Map you're looking at" className={`${inputBase} w-auto max-w-56`}>
            {!map && <option value="">Pick a map</option>}
            {maps.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
                {m.id === activeMapId ? " (players see this)" : ""}
              </option>
            ))}
          </select>
        )}
        {map && !shown && (
          <button disabled={pending} className={button} onClick={() => run(() => showMap(campaignId, map.id))}>
            Show to players
          </button>
        )}
        {map && shown && (
          <button disabled={pending} className={quiet} title="Players see no map until you show one" onClick={() => run(() => showMap(campaignId, null))}>
            Hide from players
          </button>
        )}
        <button className={quiet} onClick={() => toggle("new")} aria-expanded={panel === "new"}>New map</button>
        {map && (
          <>
            <button className={quiet} onClick={() => toggle("token")} aria-expanded={panel === "token"}>Add token</button>
            <button className={quiet} onClick={() => toggle("settings")} aria-expanded={panel === "settings"}>Map settings</button>
          </>
        )}
      </div>
      {panel === "new" && (
        <NewMap
          campaignId={campaignId}
          onDone={(mapId) => {
            setPanel(undefined);
            onView(mapId);
            onChanged();
          }}
        />
      )}
      {panel === "token" && map && <AddToken campaignId={campaignId} map={map} onChanged={onChanged} />}
      {panel === "settings" && map && (
        <MapSettings
          key={`${map.id}-${map.image?.version ?? 0}`}
          campaignId={campaignId}
          map={map}
          onChanged={onChanged}
          onDeleted={() => {
            setPanel(undefined);
            onView(undefined);
          }}
        />
      )}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}

function NewMap({ campaignId, onDone }: { campaignId: string; onDone: (mapId: string) => void }) {
  const [name, setName] = useState("");
  const [file, setFile] = useState<File>();
  const [across, setAcross] = useState(20);
  const [cols, setCols] = useState(20);
  const [rows, setRows] = useState(15);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <form
      className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-3"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const made = await newMap(campaignId, { name, cols, rows });
          if (!made.ok) return setError(made.error);
          if (file) {
            const r = await upload(campaignId, made.mapId, file, across);
            if (!r.ok) setError(`The map was made, but the image didn't upload: ${r.error}`);
          }
          onDone(made.mapId);
        });
      }}
    >
      <label className="flex flex-col gap-1 text-sm">
        Map name
        <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} placeholder="Goblin cave" className={inputClass} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Map image (optional; JPEG, PNG or WebP)
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0])} className="text-sm" />
      </label>
      {file ? (
        <label className="flex flex-col gap-1 text-sm">
          How many squares wide is the image?
          <input type="number" min={1} max={120} value={across} onChange={(e) => setAcross(Number(e.target.value))} className={`${inputBase} w-28`} />
          <span className="text-xs text-muted">Count the squares along the top edge. You can fine-tune the grid afterwards in Map settings.</span>
        </label>
      ) : (
        <div className="flex gap-3">
          <label className="flex flex-col gap-1 text-sm">
            Squares across
            <input type="number" min={1} max={120} value={cols} onChange={(e) => setCols(Number(e.target.value))} className={`${inputBase} w-24`} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Squares down
            <input type="number" min={1} max={120} value={rows} onChange={(e) => setRows(Number(e.target.value))} className={`${inputBase} w-24`} />
          </label>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <button disabled={pending} className={`${button} self-start`}>{pending ? "Making the map…" : "Make map"}</button>
    </form>
  );
}

function MapSettings({ campaignId, map, onChanged, onDeleted }: { campaignId: string; map: MapView; onChanged: () => void; onDeleted: () => void }) {
  const [name, setName] = useState(map.name);
  const [grid, setGrid] = useState<MapGrid>({ cols: map.cols, rows: map.rows, cell: map.cell, offsetX: map.offsetX, offsetY: map.offsetY, showGrid: map.showGrid });
  const [file, setFile] = useState<File>();
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  const img = map.image;
  const set = (change: Partial<MapGrid>) => {
    setSaved(false);
    setGrid((g) => ({ ...g, ...change }));
  };
  // With an image, the squares across set the square size; rows follow the image's height.
  const setAcross = (cols: number) => {
    if (!img || cols < 1) return set({ cols });
    const cell = img.width / cols;
    set({ cols, cell, rows: Math.max(1, Math.min(120, Math.round(img.height / cell))) });
  };
  const run = (fn: () => Promise<Done>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      setError(r.ok ? undefined : r.error);
      if (r.ok) {
        setSaved(true);
        after?.();
      }
      onChanged();
    });
  const num = (label: string, value: number, onChange: (n: number) => void, step = 1, hint?: string) => (
    <label className="flex flex-col gap-1 text-sm">
      {label}
      <input type="number" step={step} value={Math.round(value * 100) / 100} onChange={(e) => onChange(Number(e.target.value))} className={`${inputBase} w-28`} />
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  );
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-3">
      <label className="flex flex-col gap-1 text-sm">
        Map name
        <input value={name} onChange={(e) => { setSaved(false); setName(e.target.value); }} maxLength={60} className={inputClass} />
      </label>
      <div className="flex flex-wrap gap-3">
        {num("Squares across", grid.cols, setAcross)}
        {num("Squares down", grid.rows, (rows) => set({ rows }))}
        {img && num("Square size (px)", grid.cell, (cell) => set({ cell }), 0.5, "Fine-tune until the lines match the image")}
        {img && num("Shift grid right", grid.offsetX, (offsetX) => set({ offsetX }), 1)}
        {img && num("Shift grid down", grid.offsetY, (offsetY) => set({ offsetY }), 1)}
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={grid.showGrid} onChange={(e) => set({ showGrid: e.target.checked })} />
        Draw grid lines
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <button disabled={pending} className={button} onClick={() => run(() => saveMap(campaignId, map.id, { name, grid }))}>Save</button>
        {saved && <span className="text-sm text-success">Saved</span>}
      </div>
      <div className="flex flex-col gap-2 border-t border-border pt-3 text-sm">
        <span>{img ? "Replace the image" : "Add an image"}</span>
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0])} className="text-sm" />
        {file && (
          <button disabled={pending} className={`${quiet} self-start`} onClick={() => run(() => upload(campaignId, map.id, file, grid.cols))}>
            Upload ({grid.cols} squares across)
          </button>
        )}
        {img && (
          <button disabled={pending} className="self-start text-xs text-muted hover:text-danger" onClick={() => run(() => clearMapImage(campaignId, map.id))}>
            Remove the image (keep a blank grid)
          </button>
        )}
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <button
        disabled={pending}
        className="self-start border-t border-border pt-3 text-xs text-muted hover:text-danger"
        onClick={() => {
          if (confirm(`Delete the map "${map.name}" and its tokens?`)) run(() => removeMap(campaignId, map.id), onDeleted);
        }}
      >
        Delete this map
      </button>
    </div>
  );
}

let lastColor = 0;

function AddToken({ campaignId, map, onChanged }: { campaignId: string; map: MapView; onChanged: () => void }) {
  const [name, setName] = useState("");
  const [size, setSize] = useState<TokenSize>("Medium");
  const [color, setColor] = useState<string>(TOKEN_COLORS[lastColor % TOKEN_COLORS.length]);
  const [hidden, setHidden] = useState(false);
  const [error, setError] = useState<string>();
  const [note, setNote] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-3">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await addToken(campaignId, map.id, { name, size, color, hidden }, centerOf(map.id));
            setError(r.ok ? undefined : r.error);
            if (r.ok) {
              // Keep the name ("Goblin") for adding several; a number tells them apart.
              const m = name.match(/^(.*?)(\d+)$/);
              setName(m ? `${m[1]}${Number(m[2]) + 1}` : name);
              setNote(`Added ${name}.`);
            }
            onChanged();
          });
        }}
      >
        <div className="flex flex-wrap gap-3">
          <label className="flex flex-col gap-1 text-sm">
            Name
            <input value={name} onChange={(e) => setName(e.target.value)} required maxLength={40} placeholder="Goblin 1" className={`${inputBase} w-44`} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Size
            <select value={size} onChange={(e) => setSize(e.target.value as TokenSize)} className={`${inputBase} w-auto`}>
              {SIZES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
        <fieldset className="flex flex-wrap items-center gap-2 text-sm">
          <legend className="mb-1">Color</legend>
          {TOKEN_COLORS.map((c, i) => (
            <button
              key={c}
              type="button"
              aria-label={`Color ${i + 1}`}
              aria-pressed={color === c}
              onClick={() => {
                lastColor = i;
                setColor(c);
              }}
              className={`h-8 w-8 rounded-full border-2 ${color === c ? "border-foreground" : "border-transparent"}`}
              style={{ background: c }}
            />
          ))}
        </fieldset>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={hidden} onChange={(e) => setHidden(e.target.checked)} />
          Hidden from players (reveal it later)
        </label>
        <div className="flex flex-wrap gap-2">
          <button disabled={pending} className={button}>Add token</button>
          <button
            type="button"
            disabled={pending}
            className={quiet}
            onClick={() =>
              start(async () => {
                const r = await addPartyTokens(campaignId, map.id);
                setError(r.ok ? undefined : r.error);
                if (r.ok) setNote(r.added ? `Added ${r.added} party ${r.added === 1 ? "token" : "tokens"}.` : "Every character at the table already has a token here.");
                onChanged();
              })
            }
          >
            Add party tokens
          </button>
        </div>
      </form>
      {note && <p className="text-sm text-muted">{note}</p>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}

/** The square in the middle of the DM's view of each map, where new tokens go. */
const centers = new Map<string, { x: number; y: number }>();
export const rememberCenter = (mapId: string, p: { x: number; y: number }) => centers.set(mapId, p);
export const centerOf = (mapId: string) => centers.get(mapId);
