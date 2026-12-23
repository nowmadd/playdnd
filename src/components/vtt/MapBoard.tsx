"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { moveTokenTo } from "@/app/campaigns/mapActions";
import { SIZE_SQUARES, canMoveToken, clampToMap, feetBetween, initials, type MapToken, type MapView } from "@/lib/vtt/map";
import type { PartyCard } from "@/lib/vtt/table";

type View = { mapId: string; x: number; y: number; s: number };
type Point = { x: number; y: number };
type Gesture =
  | { kind: "pan"; start: Point; view: View; moved: boolean }
  | { kind: "drag"; token: MapToken; start: Point; grab: Point; cur: Point; moved: boolean; client: Point }
  | { kind: "pinch"; dist: number; mid: Point; view: View };

const MIN_SCALE = 0.1;
const MAX_SCALE = 4;
const clampScale = (s: number) => Math.max(MIN_SCALE, Math.min(MAX_SCALE, s));
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const midpoint = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

export function MapBoard({
  map,
  campaignId,
  me,
  dmId,
  party,
  selected,
  onSelect,
  onChanged,
  onError,
  onViewCenter,
  className,
  controlsClassName = "absolute bottom-2 right-2 flex gap-1",
  currentTokenId,
  targetIds,
}: {
  map: MapView;
  campaignId: string;
  me: string;
  dmId: string;
  party: PartyCard[];
  selected?: string;
  onSelect: (tokenId?: string) => void;
  onChanged: () => void;
  onError: (message: string) => void;
  /** Reports the square in the middle of the view (where new tokens go). */
  onViewCenter?: (p: Point) => void;
  /** Size and place of the board (default: a box in the page). */
  className?: string;
  controlsClassName?: string;
  /** Whose turn it is in a fight (a glowing ring). */
  currentTokenId?: string;
  /** Tokens picked as targets (a red ring). */
  targetIds?: string[];
}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number }>();
  const [stored, setView] = useState<View>();
  const [gesture, setGesture] = useState<Gesture>();
  // Moves sent but not yet in the map we have: shown where they were dropped.
  const [moves, setMoves] = useState<Record<string, Point & { version?: number }>>({});
  const pointers = useRef(new Map<number, Point>());
  const W = map.cols * map.cell;
  const H = map.rows * map.cell;

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fit = (): View | undefined => {
    if (!size) return undefined;
    const s = clampScale(Math.min(size.w / W, size.h / H) * 0.95);
    return { mapId: map.id, s, x: (size.w - W * s) / 2, y: (size.h - H * s) / 2 };
  };
  // A new map starts fitted to the screen.
  const view = stored?.mapId === map.id ? stored : fit();

  const report = useEffectEvent((p: Point) => onViewCenter?.(p));
  useEffect(() => {
    if (!view || !size) return;
    report({ x: Math.floor((size.w / 2 - view.x) / view.s / map.cell), y: Math.floor((size.h / 2 - view.y) / view.s / map.cell) });
  }, [view, size, map.cell]);

  const zoomAt = (p: Point, factor: number) => {
    if (!view) return;
    const s = clampScale(view.s * factor);
    setView({ mapId: map.id, s, x: p.x - ((p.x - view.x) * s) / view.s, y: p.y - ((p.y - view.y) * s) / view.s });
  };

  // Mouse wheel zooms around the cursor (a passive React listener can't stop the page scrolling).
  const wheelZoom = useEffectEvent((p: Point, factor: number) => zoomAt(p, factor));
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      wheelZoom({ x: e.clientX - r.left, y: e.clientY - r.top }, Math.exp(-e.deltaY * 0.0015));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const local = (e: { clientX: number; clientY: number }): Point => {
    const r = box.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const toWorld = (p: Point, v: View): Point => ({ x: (p.x - v.x) / v.s, y: (p.y - v.y) / v.s });

  const placed = (t: MapToken): Point => {
    const m = moves[t.id];
    return m && (m.version === undefined || map.version < m.version) ? m : t;
  };

  const commit = async (t: MapToken, to: Point) => {
    setMoves((m) => ({ ...m, [t.id]: to }));
    const r = await moveTokenTo(campaignId, map.id, t.id, to.x, to.y);
    if (r.ok) setMoves((m) => ({ ...m, [t.id]: { ...to, version: r.version } }));
    else {
      setMoves((m) => {
        const rest = { ...m };
        delete rest[t.id];
        return rest;
      });
      onError(r.error);
    }
    onChanged();
  };

  const down = (e: React.PointerEvent) => {
    if (!view) return;
    box.current!.setPointerCapture(e.pointerId);
    const p = local(e);
    pointers.current.set(e.pointerId, p);
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      setGesture({ kind: "pinch", dist: dist(a, b), mid: midpoint(a, b), view });
      return;
    }
    if (pointers.current.size > 2) return;
    const id = (e.target as HTMLElement).closest<HTMLElement>("[data-token]")?.dataset.token;
    const token = id ? map.tokens.find((t) => t.id === id) : undefined;
    if (token && canMoveToken(token, me, dmId)) {
      const at = placed(token);
      const w = toWorld(p, view);
      setGesture({ kind: "drag", token, start: at, cur: at, grab: { x: w.x - at.x * map.cell, y: w.y - at.y * map.cell }, moved: false, client: p });
    } else if (token) {
      onSelect(token.id);
      setGesture({ kind: "pan", start: p, view, moved: true });
    } else {
      setGesture({ kind: "pan", start: p, view, moved: false });
    }
  };

  const move = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId) || !gesture) return;
    const p = local(e);
    pointers.current.set(e.pointerId, p);
    if (gesture.kind === "pinch" && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const m = midpoint(a, b);
      const s = clampScale((gesture.view.s * dist(a, b)) / gesture.dist);
      const w = toWorld(gesture.mid, gesture.view);
      setView({ mapId: map.id, s, x: m.x - w.x * s, y: m.y - w.y * s });
    } else if (gesture.kind === "pan") {
      const moved = gesture.moved || dist(p, gesture.start) > 4;
      setView({ mapId: map.id, s: gesture.view.s, x: gesture.view.x + p.x - gesture.start.x, y: gesture.view.y + p.y - gesture.start.y });
      if (moved !== gesture.moved) setGesture({ ...gesture, moved });
    } else if (gesture.kind === "drag" && view) {
      const w = toWorld(p, view);
      const cur = clampToMap((w.x - gesture.grab.x) / map.cell, (w.y - gesture.grab.y) / map.cell, gesture.token.size, map);
      const moved = gesture.moved || dist(p, gesture.client) > 6;
      if (moved !== gesture.moved || cur.x !== gesture.cur.x || cur.y !== gesture.cur.y) setGesture({ ...gesture, cur, moved });
    }
  };

  const up = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    const g = gesture;
    if (g?.kind === "pinch") {
      // One finger left: keep panning from where it is, without a jump.
      const rest = [...pointers.current.values()][0];
      setGesture(rest && view ? { kind: "pan", start: rest, view, moved: true } : undefined);
      return;
    }
    setGesture(undefined);
    if (g?.kind === "drag") {
      if (!g.moved) onSelect(g.token.id);
      else if (g.cur.x !== g.start.x || g.cur.y !== g.start.y) void commit(g.token, g.cur);
    } else if (g?.kind === "pan" && !g.moved) onSelect(undefined);
  };

  const imageUrl = map.image ? `/api/campaigns/${campaignId}/maps/${map.id}/image?v=${map.image.version}` : undefined;
  const line = view ? Math.max(1, 1 / view.s) : 1;
  const drag = gesture?.kind === "drag" && gesture.moved ? gesture : undefined;
  const cards = new Map(party.map((c) => [c.characterId, c]));

  return (
    <div className={className ?? "relative h-[60dvh] min-h-72 lg:h-[68vh]"}>
      <div
        ref={box}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        className={`relative h-full w-full touch-none select-none overflow-hidden bg-[#141417] ${className ? "" : "rounded-xl border border-border"}`}
        role="application"
        aria-label={`Map: ${map.name}. Drag to move around, pinch or scroll to zoom.`}
      >
        {view && (
          <div className="absolute left-0 top-0 origin-top-left" style={{ width: W, height: H, transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})` }}>
            <div className="absolute inset-0 overflow-hidden bg-[#2a2a2f]">
              {imageUrl && (
                // Served from our own route with the version in the URL; next/image would re-encode it.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={imageUrl} alt="" draggable={false} className="pointer-events-none absolute max-w-none" style={{ left: -map.offsetX, top: -map.offsetY, width: map.image!.width, height: map.image!.height }} />
              )}
              {map.showGrid && (
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    backgroundImage: `linear-gradient(to right, rgba(0,0,0,0.45) ${line}px, transparent ${line}px), linear-gradient(to bottom, rgba(0,0,0,0.45) ${line}px, transparent ${line}px)`,
                    backgroundSize: `${map.cell}px ${map.cell}px`,
                  }}
                />
              )}
            </div>
            {map.tokens.map((t) => {
              const dragging = drag?.token.id === t.id;
              const at = dragging ? drag.start : placed(t);
              return (
                <Token
                  key={t.id}
                  t={t}
                  at={at}
                  cell={map.cell}
                  image={tokenImageUrl(campaignId, t, t.characterId ? cards.get(t.characterId) : undefined)}
                  card={t.characterId ? cards.get(t.characterId) : undefined}
                  selected={selected === t.id}
                  movable={canMoveToken(t, me, dmId)}
                  faded={dragging}
                  current={currentTokenId === t.id}
                  target={targetIds?.includes(t.id)}
                />
              );
            })}
            {drag && <Token t={drag.token} at={drag.cur} cell={map.cell} image={tokenImageUrl(campaignId, drag.token, drag.token.characterId ? cards.get(drag.token.characterId) : undefined)} selected movable ghost />}
            {drag && (
              <div
                className="pointer-events-none absolute rounded bg-black/80 px-2 py-0.5 font-semibold text-white"
                style={{ left: (drag.cur.x + SIZE_SQUARES[drag.token.size]) * map.cell + 4, top: drag.cur.y * map.cell, fontSize: Math.max(12, 14 / view.s) }}
              >
                {feetBetween(drag.start, drag.cur)} ft
                {drag.token.characterId && cards.get(drag.token.characterId) ? ` of ${cards.get(drag.token.characterId)!.speed}` : ""}
              </div>
            )}
          </div>
        )}
      </div>
      <div className={controlsClassName}>
        <MapButton label="Zoom out" onClick={() => size && zoomAt({ x: size.w / 2, y: size.h / 2 }, 1 / 1.3)}>−</MapButton>
        <MapButton label="Zoom in" onClick={() => size && zoomAt({ x: size.w / 2, y: size.h / 2 }, 1.3)}>+</MapButton>
        <MapButton label="Fit the map to the screen" onClick={() => setView(fit())}>Fit</MapButton>
      </div>
    </div>
  );
}

function MapButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className="h-10 min-w-10 rounded-md border border-border bg-surface/90 px-2 text-lg font-semibold hover:border-accent">
      {children}
    </button>
  );
}

/** A token's picture: a character's portrait, or the picture the DM gave it. None shows initials. */
export function tokenImageUrl(campaignId: string, t: MapToken, card?: PartyCard): string | undefined {
  if (t.characterId) return card?.portrait ? `/api/campaigns/${campaignId}/portraits/${t.characterId}?v=${card.portrait}` : undefined;
  return t.imageId ? `/api/campaigns/${campaignId}/token-images/${t.imageId}` : undefined;
}

function Token({ t, at, cell, card, image, selected, movable, faded, ghost, current, target }: { t: MapToken; at: Point; cell: number; card?: PartyCard; image?: string; selected?: boolean; movable?: boolean; faded?: boolean; ghost?: boolean; current?: boolean; target?: boolean }) {
  const n = SIZE_SQUARES[t.size];
  const px = n * cell;
  const inner = t.size === "Tiny" ? 0.5 : 0.9;
  // A character's HP from its sheet; a monster's for the DM (players get only how hurt it looks).
  const hp = card && card.maxHp ? Math.max(0, Math.min(1, card.hp / card.maxHp)) : t.maxHp ? Math.max(0, Math.min(1, (t.hp ?? t.maxHp) / t.maxHp)) : undefined;
  const down = card ? card.dead || card.hp === 0 : t.maxHp ? (t.hp ?? t.maxHp) === 0 : t.health === "down";
  const bloodied = !card && !t.maxHp && t.health === "bloodied";
  return (
    <div
      data-token={ghost ? undefined : t.id}
      className={`absolute flex items-center justify-center ${ghost ? "pointer-events-none" : movable ? "cursor-grab" : "cursor-pointer"}`}
      style={{ left: at.x * cell, top: at.y * cell, width: px, height: px, opacity: faded ? 0.35 : ghost ? 0.85 : t.hidden ? 0.55 : 1 }}
      title={t.name}
    >
      <div
        className={`flex items-center justify-center rounded-full font-bold text-white shadow-[0_2px_6px_rgba(0,0,0,0.6)] ${t.hidden ? "border-dashed" : ""}`}
        style={{
          width: px * inner,
          height: px * inner,
          // The picture covers the token's colour; the colour shows while it loads, and as a fallback.
          background: image ? `center / cover no-repeat url("${image}"), ${t.color}` : t.color,
          borderWidth: Math.max(2, cell * 0.05),
          borderColor: target ? "var(--danger)" : selected ? "var(--accent)" : bloodied ? "#b91c1c" : "rgba(255,255,255,0.9)",
          fontSize: px * inner * 0.38,
          filter: down ? "grayscale(1) brightness(0.7)" : undefined,
          boxShadow: current ? `0 0 0 ${Math.max(3, cell * 0.07)}px var(--accent), 0 0 ${cell * 0.4}px var(--accent)` : undefined,
        }}
      >
        {!image && initials(t.name)}
      </div>
      {down && (
        <div aria-label="down" className="pointer-events-none absolute inset-0 flex items-center justify-center font-bold text-danger" style={{ fontSize: px * 0.6, textShadow: "0 0 4px #000" }}>
          ✕
        </div>
      )}
      {target && (
        <div className="pointer-events-none absolute animate-pulse rounded-full border-dashed" style={{ inset: -cell * 0.08, borderWidth: Math.max(2, cell * 0.06), borderColor: "var(--danger)" }} />
      )}
      {hp !== undefined && (
        <div className="absolute overflow-hidden rounded-full bg-black/70" style={{ left: px * 0.15, right: px * 0.15, bottom: px * 0.02, height: Math.max(4, cell * 0.08) }}>
          <div className="h-full" style={{ width: `${hp * 100}%`, background: hp > 0.5 ? "var(--success)" : hp > 0.25 ? "var(--accent)" : "var(--danger)" }} />
        </div>
      )}
      {selected && !ghost && (
        <div className="pointer-events-none absolute left-1/2 top-full -translate-x-1/2 whitespace-nowrap rounded bg-black/80 px-1.5 text-white" style={{ fontSize: Math.max(10, cell * 0.22) }}>
          {t.name}
        </div>
      )}
    </div>
  );
}
