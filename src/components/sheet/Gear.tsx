"use client";

import type { MagicItem } from "@/lib/rules/magicItemsSrd";
import { MagicItemPicker } from "./MagicItemPicker";
import { useState } from "react";
import type { EffectiveInput } from "@/lib/character/advancement";
import {
  addItems,
  attunementLimit,
  bagOf,
  buy,
  buyPrice,
  canRefit,
  canScribe,
  craft,
  craftPlan,
  fastCraftOptions,
  itemsFor,
  pay,
  recoverAmmo,
  refitPrice,
  removeItem,
  scribableSpells,
  scribe,
  sell,
  sellPrice,
  toggleAttuned,
  toggleEquipped,
  toggleStored,
  consumeOne,
  wearable,
  type Bag,
  type BagResult,
} from "@/lib/character/inventory";
import { SLOTS, gearOf, left, magicActive, unitWeight, type Item } from "@/lib/character/items";
import { heal } from "@/lib/character/play";
import type { DerivedStats } from "@/lib/character/rules";
import { formatModifier } from "@/lib/character/scores";
import { ABILITY_NAMES, ARMOR, CATALOG, DON_TIMES, GEAR_GROUPS, SCROLL_COSTS, SERVICES, TOOL_INFO, WEAPONS, craftingTools, formatCoins, getArmor, getGear, packText, type Gear as GearItem } from "@/lib/rules";
import { rollDie, usePlay } from "../play/PlayContext";
import { Coins } from "./Spellbook";

const btn = "rounded-md border border-border bg-surface-2 px-2 py-1 text-xs font-semibold hover:border-muted disabled:opacity-40";
const field = "min-w-0 rounded-md border border-border bg-surface px-2 py-1 text-sm";
const heading = "mb-2 text-[11px] font-semibold uppercase tracking-[0.15em] text-muted";
const pounds = (n: number) => `${(Math.round(n * 10) / 10).toLocaleString("en-US")} lb`;

type Change = (fn: (bag: Bag) => BagResult) => boolean;

/** The Gear page: coins, weight, everything carried or stored, and the shop, crafting and services. */
export function Gear({ character, level, s }: { character: EffectiveInput; level: number; s: DerivedStats }) {
  const { play, editable, update } = usePlay();
  const [message, setMessage] = useState<string>();
  const { items } = bagOf(character, play);
  const limit = attunementLimit(character, level);
  const attuned = items.filter((i) => i.attuned).length;

  /** Change the bag as it is now (not as last drawn), or show why it can't be done. */
  const change: Change = (fn) => {
    let error: string | undefined;
    update((p) => {
      const r = fn(bagOf(character, p));
      if ("error" in r) {
        error = r.error;
        return p;
      }
      return { ...p, items: r.items, gold: r.gold };
    });
    setMessage(error);
    return !error;
  };

  const rows = items.map((item, index) => ({ item, index }));
  const groups: [string, typeof rows][] = [
    ["Worn and held", rows.filter(({ item }) => item.equipped)],
    ["Weapons and ammunition", rows.filter(({ item }) => !item.equipped && !item.stored && (gearOf(item)?.weapon || gearOf(item)?.group === "Ammunition"))],
    ["Pack", rows.filter(({ item }) => !item.equipped && !item.stored && !gearOf(item)?.weapon && gearOf(item)?.group !== "Ammunition")],
    ["Stored: with your animals or at camp", rows.filter(({ item }) => item.stored)],
  ];

  return (
    <div className="flex flex-col gap-5 text-sm">
      <Coins startingGold={s.gold} />
      {s.load && <Weight load={s.load} items={items} />}
      {s.armorNotes.length > 0 && (
        <ul className="flex flex-col gap-1 text-xs text-muted">{s.armorNotes.map((n) => <li key={n}>{n}</li>)}</ul>
      )}
      {items.some((i) => i.attune) && (
        <p className="text-xs text-muted">Attuned to {attuned} of {limit} magic items. Attuning takes a Short Rest focused on the item.</p>
      )}
      {message && <p role="alert" className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2">{message}</p>}

      {items.length === 0 && <p className="text-muted">No equipment.</p>}
      {groups.map(([title, list]) =>
        list.length ? (
          <section key={title}>
            <h4 className={heading}>{title}</h4>
            <ul className="flex flex-col gap-2">
              {list.map(({ item, index }) => (
                <ItemRow key={`${item.id ?? ""}-${item.name}-${index}`} item={item} index={index} s={s} limit={limit} change={change} />
              ))}
            </ul>
          </section>
        ) : null,
      )}

      {editable && <GetGear character={character} level={level} s={s} change={change} />}
      {editable && play.items && (
        <button
          type="button"
          className="self-start text-xs text-muted underline hover:text-foreground"
          onClick={() => {
            if (window.confirm("Replace this inventory and your coins with the starting equipment?")) {
              update((p) => ({ ...p, items: undefined, gold: undefined }));
              setMessage(undefined);
            }
          }}
        >
          Go back to the starting equipment
        </button>
      )}
    </div>
  );
}

function Weight({ load, items }: { load: NonNullable<DerivedStats["load"]>; items: Item[] }) {
  const over = load.weight > load.capacity;
  const stored = items.filter((i) => i.stored).reduce((n, i) => n + unitWeight(i) * left(i), 0);
  const animals = items.reduce((n, i) => n + (gearOf(i)?.capacity ?? 0) * i.qty, 0);
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted">Weight</span>
        <span className={over ? "font-semibold text-danger" : ""}>{pounds(load.weight)} of {pounds(load.capacity)}</span>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-2">
        <div className={`h-full ${over ? "bg-danger" : "bg-accent"}`} style={{ width: `${Math.min(100, load.capacity ? (load.weight / load.capacity) * 100 : 100)}%` }} />
      </div>
      <p className="mt-1 text-xs text-muted">
        {load.weight > load.drag
          ? `More than you can even drag (${pounds(load.drag)}). Store or drop something.`
          : over
            ? "Over what you can carry: you drag it, with a Speed of 5 ft at most."
            : `Includes coins (50 to a pound). You can drag, lift or push ${pounds(load.drag)}.`}
        {animals > 0 && ` Stored: ${pounds(stored)}; your animals carry ${pounds(animals)}, or pull five times that.`}
      </p>
    </div>
  );
}

function ItemRow({ item, index, s, limit, change }: { item: Item; index: number; s: DerivedStats; limit: number; change: Change }) {
  const { editable, update } = usePlay();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState(item.note ?? "");
  const [healed, setHealed] = useState<number>();
  const [refit, setRefit] = useState("");
  const gear = gearOf(item);
  const armor = getArmor(item.id ?? "");
  const n = left(item);
  const isAmmo = gear?.group === "Ammunition";
  const weight = unitWeight(item) * n;
  const tags = [
    item.bonus ? `+${item.bonus}` : "",
    item.ac ? `AC +${item.ac}` : "",
    item.saves ? `Saves +${item.saves}` : "",
    item.attune ? (item.attuned ? "Attuned" : "Needs Attunement") : "",
    item.slot ?? "",
    item.cursed && item.attuned ? "Cursed" : "",
    item.temp ? "Until your next Long Rest" : "",
    gear?.uses ? `${gear.uses - (item.used ?? 0)} of ${gear.uses} uses` : "",
  ].filter(Boolean);
  const set = (fn: (items: Item[]) => Item[] | { error: string }) =>
    change((bag) => {
      const next = fn(bag.items);
      return "error" in next ? next : { ...bag, items: next };
    });

  const drink = () => {
    const h = gear!.heal!;
    const total = h.plus + Array.from({ length: h.dice }, () => rollDie(h.sides)).reduce((a, b) => a + b, 0);
    if (set((items) => consumeOne(items, index))) {
      update((p) => heal(p, total, s.maxHp));
      setHealed(total);
    }
  };

  return (
    <li className="rounded-lg border border-border bg-surface-2/40 px-3 py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="min-w-0 flex-1 text-left">
          <span className="font-semibold">{item.name}</span>
          {(n !== 1 || isAmmo) && <span className="ml-1 text-muted">× {n}</span>}
          <span className="ml-2 text-xs text-muted">{weight > 0 ? pounds(weight) : ""}</span>
          {tags.map((t) => <span key={t} className="ml-1 rounded bg-accent/15 px-1.5 py-0.5 text-[11px] font-semibold text-accent">{t}</span>)}
        </button>
        {editable && (
          <span className="flex flex-wrap gap-1.5">
            {wearable(item) && !item.stored && (
              <button type="button" className={btn} title={armor && `Takes ${DON_TIMES[armor.category]}`} onClick={() => set((items) => toggleEquipped(items, index))}>
                {item.equipped ? "Take off" : armor?.category === "Shield" ? "Hold" : "Wear"}
              </button>
            )}
            {item.attune && (
              <button type="button" className={btn} onClick={() => set((items) => toggleAttuned(items, index, limit))}>{item.attuned ? "End Attunement" : "Attune"}</button>
            )}
            {gear?.heal && <button type="button" className={btn} onClick={drink}>Drink</button>}
            {(gear?.consumable || gear?.uses || isAmmo || item.name.startsWith("Spell Scroll")) && !item.stored && (
              <button type="button" className={btn} disabled={n < 1} onClick={() => set((items) => consumeOne(items, index))}>
                {gear?.heal ? "Give" : isAmmo ? "Shoot" : "Use"}
              </button>
            )}
            {isAmmo && !!item.used && (
              <button type="button" className={btn} title={`You shot ${item.used}. A minute after the fight recovers half.`} onClick={() => set((items) => recoverAmmo(items, index))}>
                Recover {Math.floor(item.used / 2)}
              </button>
            )}
          </span>
        )}
      </div>
      {healed !== undefined && <p className="mt-1 text-xs text-success">You regained {healed} HP.</p>}
      {open && (
        <div className="mt-2 flex flex-col gap-2 border-t border-border pt-2 text-xs text-muted">
          {gear?.text && <p>{gear.text}</p>}
          {item.attune && !magicActive(item) && <p>Until you&apos;re attuned to it, only its nonmagical benefits work.</p>}
          {item.attuned && <p>Attunement ends if you die, if another creature attunes to it, or if it&apos;s more than 100 ft away for 24 hours{item.cursed ? "" : ", or with a Short Rest focused on ending it"}.</p>}
          {armor && <p>Takes {DON_TIMES[armor.category]}.</p>}
          {gear && TOOL_INFO[gear.id] && <ToolChecks name={gear.name} id={gear.id} s={s} />}
          {editable ? (
            <>
              <input
                className={field}
                aria-label={`Note on ${item.name}`}
                placeholder="Note (what it does, charges, who it belongs to…)"
                maxLength={300}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                onBlur={() => note !== (item.note ?? "") && set((items) => items.map((x, i) => (i === index ? { ...x, note: note || undefined } : x)))}
              />
              <span className="flex flex-wrap gap-1.5">
                <button type="button" className={btn} onClick={() => set((items) => items.map((x, i) => (i === index ? { ...x, qty: x.qty + 1 } : x)))}>One more</button>
                <button type="button" className={btn} onClick={() => set((items) => removeItem(items, index))}>Drop one</button>
                {item.qty > 1 && <button type="button" className={btn} onClick={() => set((items) => removeItem(items, index, item.qty))}>Drop all</button>}
                <button type="button" className={btn} onClick={() => set((items) => toggleStored(items, index))}>{item.stored ? "Carry it" : "Store it"}</button>
                {sellPrice(item) > 0 && <button type="button" className={btn} onClick={() => change((bag) => sell(bag, index))}>Sell one ({formatCoins(sellPrice(item))})</button>}
                {n > 1 && sellPrice(item, n) > 0 && <button type="button" className={btn} onClick={() => change((bag) => sell(bag, index, n))}>Sell all ({formatCoins(sellPrice(item, n))})</button>}
                {canRefit(item) && (
                  <button
                    type="button"
                    className={btn}
                    title="Optional rule: armor or clothing made for someone else may need altering, for 1d4 × 10% of its price"
                    onClick={() => {
                      const price = refitPrice(item, rollDie(4));
                      if (change((bag) => pay(bag, price))) setRefit(`Altered to fit for ${formatCoins(price)}.`);
                    }}
                  >
                    Have it altered to fit
                  </button>
                )}
                {item.cursed && <button type="button" className={btn} onClick={() => set((items) => items.map((x, i) => (i === index ? { ...x, cursed: undefined } : x)))}>Curse broken</button>}
                {!gear && !!item.cost && (
                  <button type="button" className={btn} title="Gems, art objects and trade goods keep their full value" onClick={() => change((bag) => sell(bag, index, n, true))}>
                    Sell all at full value ({formatCoins(sellPrice(item, n, true))})
                  </button>
                )}
              </span>
              {refit && <p className="text-success">{refit}</p>}
            </>
          ) : (
            item.note && <p>{item.note}</p>
          )}
        </div>
      )}
    </li>
  );
}

/** A tool's checks with this character's numbers: ability modifier, plus the Proficiency Bonus when proficient. */
function ToolChecks({ name, id, s }: { name: string; id: string; s: DerivedStats }) {
  const info = TOOL_INFO[id];
  const proficient = s.tools.includes(name);
  const total = s.modifiers[info.ability] + (proficient ? s.proficiencyBonus : s.halfProficiency ? Math.floor(s.proficiencyBonus / 2) : 0);
  const crafts = CATALOG.filter((g) => craftingTools(g.id).includes(name)).map((g) => g.name);
  if (name === "Calligrapher's Supplies") crafts.push("Spell Scrolls");
  return (
    <>
    <p>
      <span className="font-semibold text-foreground">{ABILITY_NAMES[info.ability]} {formatModifier(total)}</span>
      {proficient ? "" : " (not proficient)"}: {info.utilize.map(([what, dc]) => `${what} (DC ${dc})`).join(", ")}.
      {proficient && " If you're also proficient in a skill the check uses, you have Advantage."}
    </p>
    {crafts.length > 0 && <p>Crafts: {crafts.join(", ")}.</p>}
    </>
  );
}

const PANELS = ["Shop", "Found", "Craft", "Services"] as const;

function GetGear({ character, level, s, change }: { character: EffectiveInput; level: number; s: DerivedStats; change: Change }) {
  const [panel, setPanel] = useState<(typeof PANELS)[number]>("Shop");
  return (
    <section className="rounded-xl border border-border p-3">
      <div role="tablist" className="mb-3 flex flex-wrap gap-1.5">
        {PANELS.map((p) => (
          <button key={p} type="button" role="tab" aria-selected={panel === p} onClick={() => setPanel(p)} className={`rounded-full border px-3 py-1 text-xs font-semibold ${panel === p ? "border-accent bg-accent text-background" : "border-border hover:border-accent"}`}>
            {p}
          </button>
        ))}
      </div>
      {panel === "Shop" && <Shop character={character} change={change} />}
      {panel === "Found" && <Found change={change} />}
      {panel === "Craft" && <Craft character={character} level={level} s={s} change={change} />}
      {panel === "Services" && <Services change={change} />}
    </section>
  );
}

/** A search box over the catalog, grouped the way the rules group it. */
export function GearPicker({ value, onChange, filter }: { value: string; onChange: (id: string) => void; filter?: (g: GearItem) => boolean }) {
  const [search, setSearch] = useState("");
  const q = search.trim().toLowerCase();
  const found = CATALOG.filter((g) => !g.notSold && (!filter || filter(g)) && (!q || g.name.toLowerCase().includes(q) || g.group.toLowerCase().includes(q)));
  return (
    <span className="flex min-w-0 flex-wrap gap-2">
      <input className={`${field} w-36`} type="search" aria-label="Search items" placeholder="Search…" value={search} onChange={(e) => setSearch(e.target.value)} />
      <select className={`${field} max-w-full`} aria-label="Item" value={found.some((g) => g.id === value) ? value : ""} onChange={(e) => onChange(e.target.value)}>
        <option value="">{found.length ? `Choose an item (${found.length})…` : "Nothing found"}</option>
        {GEAR_GROUPS.map((group) => {
          const list = found.filter((g) => g.group === group);
          return list.length ? (
            <optgroup key={group} label={group}>
              {list.map((g) => <option key={g.id} value={g.id}>{g.bundle ? `${g.bundle} ` : ""}{g.name} ({formatCoins(g.cost)})</option>)}
            </optgroup>
          ) : null;
        })}
      </select>
    </span>
  );
}

const quantityOf = (text: string) => Math.max(1, Math.min(999, Math.floor(Number(text) || 1)));

function Quantity({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <input className={`${field} w-16`} type="number" min={1} max={999} aria-label="Quantity" value={value} onChange={(e) => onChange(e.target.value)} />;
}

function Shop({ character, change }: { character: EffectiveInput; change: Change }) {
  const [id, setId] = useState("");
  const [qty, setQty] = useState("1");
  const gear = getGear(id);
  const n = quantityOf(qty);
  const price = gear ? buyPrice(character, gear, n) : 0;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <GearPicker value={id} onChange={setId} />
        <Quantity value={qty} onChange={setQty} />
      </div>
      {gear && (
        <>
          <p className="text-xs text-muted">
            {gear.contents ? `Holds: ${packText(gear)}.` : gear.text}
            {gear.weight > 0 && ` ${pounds(gear.weight)}${gear.bundle ? ` for ${gear.bundle}` : ""}.`}
          </p>
          <span className="flex flex-wrap gap-2">
            <button type="button" className={btn} onClick={() => change((bag) => buy(character, bag, id, n)) && setQty("1")}>Buy for {formatCoins(price)}</button>
            <button type="button" className={btn} onClick={() => change((bag) => buy(character, bag, id, n, true)) && setQty("1")}>Add for free</button>
          </span>
          {price < gear.cost * n - 0.001 && <p className="text-xs text-accent">Includes the Crafter feat&apos;s 20% off.</p>}
        </>
      )}
    </div>
  );
}

const emptyFind = { name: "", base: "", qty: "1", weight: "", cost: "", bonus: "0", ac: "0", saves: "0", slot: "", attune: false, cursed: false, note: "" };

/** Anything the DM hands out: treasure, magic weapons and armor, rings and cloaks. */
function Found({ change }: { change: Change }) {
  const [f, setF] = useState(emptyFind);
  const [catalog, setCatalog] = useState(false);
  const [setScore, setSetScore] = useState<Item["setScore"]>();
  const pickMagic = (m: MagicItem) => {
    const first = m.text[0] ?? "";
    setF({
      ...emptyFind,
      name: m.name,
      attune: !!m.attune,
      ac: String(m.ac ?? 0),
      saves: String(m.saves ?? 0),
      slot: /^(Cloak|Boots|Gloves|Gauntlets|Bracers|Helm|Hat|Headband|Circlet)\b/.exec(m.name) ? ({ Cloak: "Cloak", Boots: "Footwear", Gloves: "Gloves", Gauntlets: "Gloves", Bracers: "Bracers", Helm: "Headwear", Hat: "Headwear", Headband: "Headwear", Circlet: "Headwear" } as Record<string, string>)[m.name.split(" ")[0]] : "",
      note: `${m.rarity}. ${first}`.slice(0, 300),
    });
    setSetScore(m.setScore);
    setCatalog(false);
  };
  const base = getGear(f.base);
  const name = f.name.trim() || (base ? `${f.bonus !== "0" ? `+${f.bonus} ` : ""}${base.name}` : "");
  const num = (v: string) => (v.trim() && Number(v) >= 0 ? Number(v) : undefined);
  const add = () => {
    const item: Item = {
      ...(base ? { id: base.id } : {}),
      name,
      qty: quantityOf(f.qty),
      weight: num(f.weight) ?? (base ? undefined : 0),
      cost: num(f.cost) ?? (base ? undefined : 0),
      bonus: base ? Number(f.bonus) || undefined : undefined,
      ac: Number(f.ac) || undefined,
      saves: Number(f.saves) || undefined,
      slot: SLOTS.find((x) => !base && x === f.slot),
      attune: f.attune || undefined,
      cursed: (f.attune && f.cursed) || undefined,
      note: f.note.trim() || undefined,
      ...(setScore ? { setScore } : {}),
    };
    if (change((bag) => ({ ...bag, items: addItems(bag.items, [item]) }))) {
      setF(emptyFind);
      setSetScore(undefined);
    }
  };
  const plus = (key: "bonus" | "ac" | "saves", label: string) => (
    <label className="flex items-center gap-1 text-xs">
      {label}
      <select className={field} value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })}>
        {["0", "1", "2", "3"].map((v) => <option key={v} value={v}>+{v}</option>)}
      </select>
    </label>
  );
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-muted">Treasure and magic items. Pick a base weapon or armor to use its damage or AC.</p>
      <button type="button" className={`${btn} self-start`} onClick={() => setCatalog(!catalog)}>{catalog ? "Close magic item list" : "Choose from the magic item list"}</button>
      {catalog && <MagicItemPicker onPick={pickMagic} />}
      {setScore && <p className="text-xs text-accent">While worn{f.attune ? " and attuned" : ""}: {setScore.ability.toUpperCase()} becomes {setScore.value} (if higher).</p>}
      <div className="flex flex-wrap gap-2">
        <input className={`${field} flex-1`} placeholder={name || "Name (e.g. Ruby, Cloak of Protection)"} aria-label="Item name" maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <Quantity value={f.qty} onChange={(qty) => setF({ ...f, qty })} />
      </div>
      <div className="flex flex-wrap gap-2">
        <select className={field} aria-label="Base weapon or armor" value={f.base} onChange={(e) => setF({ ...f, base: e.target.value })}>
          <option value="">Not a weapon or armor</option>
          <optgroup label="Weapons">{WEAPONS.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</optgroup>
          <optgroup label="Armor">{ARMOR.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</optgroup>
        </select>
        <input className={`${field} w-24`} inputMode="decimal" placeholder={base ? `${base.weight} lb` : "Weight lb"} aria-label="Weight in pounds" value={f.weight} onChange={(e) => setF({ ...f, weight: e.target.value })} />
        <input className={`${field} w-24`} inputMode="decimal" placeholder="Value GP" aria-label="Value in GP" value={f.cost} onChange={(e) => setF({ ...f, cost: e.target.value })} />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {base && plus("bonus", getArmor(base.id) ? "Magic AC" : "Attack and damage")}
        {!base && plus("ac", "AC while worn")}
        {!base && plus("saves", "Saves while worn")}
        <label className="flex items-center gap-1 text-xs">
          <input type="checkbox" checked={f.attune} onChange={(e) => setF({ ...f, attune: e.target.checked })} /> Requires Attunement
        </label>
        {f.attune && (
          <label className="flex items-center gap-1 text-xs">
            <input type="checkbox" checked={f.cursed} onChange={(e) => setF({ ...f, cursed: e.target.checked })} /> Cursed
          </label>
        )}
        {!base && (
          <label className="flex items-center gap-1 text-xs">
            Worn as
            <select className={field} value={f.slot} onChange={(e) => setF({ ...f, slot: e.target.value })}>
              <option value="">Something else</option>
              {SLOTS.map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
          </label>
        )}
      </div>
      <input className={field} placeholder="Note: what it does" aria-label="Note" maxLength={300} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
      <button type="button" className={`${btn} self-start`} disabled={!name} onClick={add}>Add to inventory</button>
    </div>
  );
}

function Craft({ character, level, s, change }: { character: EffectiveInput; level: number; s: DerivedStats; change: Change }) {
  const { play, update } = usePlay();
  const [id, setId] = useState("");
  const [workers, setWorkers] = useState("1");
  const [spellId, setSpellId] = useState("");
  const [fast, setFast] = useState("");
  const [done, setDone] = useState("");
  const { items } = bagOf(character, play);
  const gear = getGear(id);
  const crew = quantityOf(workers);
  const plan = gear && craftPlan(gear, s.tools, items, crew);
  const spells = canScribe(s) ? scribableSpells(character, level) : [];
  const spell = spells.find((x) => x.spell.id === spellId)?.spell;
  const quick = play.rest === "long" && !play.restChanged?.includes("fast-craft") ? fastCraftOptions(character, s, items) : [];
  const craftable = (g: GearItem) => (!g.magic || g.id === "potion-of-healing") && !g.contents && g.group !== "Mounts";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <p className="text-xs text-muted">Needs the right tool and proficiency with it, half the item&apos;s price in raw materials, and a day of 8 hours per 10 GP. Helpers need the proficiency too; normally one can help.</p>
        <div className="flex flex-wrap items-center gap-2">
          <GearPicker value={id} onChange={(v) => { setId(v); setDone(""); }} filter={craftable} />
          <label className="flex items-center gap-1 text-xs">People <Quantity value={workers} onChange={setWorkers} /></label>
        </div>
        {gear && plan && (
          <>
            <p className="text-xs">
              {plan.tools.length ? plan.tools.join(" or ") : "Your DM decides the tool"} · {plan.days} day{plan.days === 1 ? "" : "s"} · {formatCoins(plan.materials)} of materials
            </p>
            {plan.problem && <p className="text-xs text-danger">{plan.problem}</p>}
            <button type="button" className={`${btn} self-start`} disabled={!!plan.problem} onClick={() => change((bag) => craft(bag, gear, s.tools, crew)) && setDone(`Made ${gear.name} in ${plan.days} day${plan.days === 1 ? "" : "s"}.`)}>
              Craft
            </button>
          </>
        )}
      </div>

      {s.spellcasting.length > 0 && (
        <div className="flex flex-col gap-2 border-t border-border pt-3">
          <h5 className="font-semibold">Scribe a Spell Scroll</h5>
          {canScribe(s) ? (
            <>
              <p className="text-xs text-muted">The spell must be prepared on every day of the work, with its Material components at hand (used up if the spell consumes them).</p>
              <span className="flex flex-wrap items-center gap-2">
                <select className={field} aria-label="Spell to scribe" value={spellId} onChange={(e) => { setSpellId(e.target.value); setDone(""); }}>
                  <option value="">Choose a spell…</option>
                  {spells.map(({ spell: x }) => <option key={x.id} value={x.id}>{x.name} ({x.level ? `level ${x.level}` : "cantrip"})</option>)}
                </select>
                {spell && (
                  <button type="button" className={btn} onClick={() => change((bag) => scribe(character, level, s, bag, spell.id)) && setDone(`Scribed ${spell.name}.`)}>
                    Scribe: {SCROLL_COSTS[spell.level].days} day{SCROLL_COSTS[spell.level].days === 1 ? "" : "s"}, {formatCoins(SCROLL_COSTS[spell.level].gp)}
                  </button>
                )}
              </span>
            </>
          ) : (
            <p className="text-xs text-muted">Needs proficiency in Arcana or with Calligrapher&apos;s Supplies.</p>
          )}
        </div>
      )}

      {quick.length > 0 && (
        <div className="flex flex-col gap-2 border-t border-border pt-3">
          <h5 className="font-semibold">Fast Crafting (Crafter feat)</h5>
          <p className="text-xs text-muted">You just finished a Long Rest: make one of these for free. It falls apart at your next Long Rest.</p>
          <span className="flex flex-wrap gap-2">
            <select className={field} aria-label="Item to craft quickly" value={fast} onChange={(e) => setFast(e.target.value)}>
              <option value="">Choose an item…</option>
              {quick.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
            <button
              type="button"
              className={btn}
              disabled={!fast}
              onClick={() => {
                const made = getGear(fast)!;
                if (!change((bag) => ({ ...bag, items: addItems(bag.items, itemsFor(made).map((i) => ({ ...i, temp: true }))) }))) return;
                update((p) => ({ ...p, restChanged: [...(p.restChanged ?? []), "fast-craft"] }));
                setDone(`Made ${made.name}.`);
              }}
            >
              Make it
            </button>
          </span>
        </div>
      )}
      {done && <p className="text-xs text-success">{done}</p>}
    </div>
  );
}

function Services({ change }: { change: Change }) {
  const [pick, setPick] = useState("");
  const [qty, setQty] = useState("1");
  const [paid, setPaid] = useState("");
  const service = Object.values(SERVICES).flat().find((x) => x.name === pick);
  const n = quantityOf(qty);
  const total = service ? Math.round(service.cost * n * 100) / 100 : 0;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <select className={`${field} max-w-full`} aria-label="Service" value={pick} onChange={(e) => { setPick(e.target.value); setPaid(""); }}>
          <option value="">Choose a service…</option>
          {Object.entries(SERVICES).map(([group, list]) => (
            <optgroup key={group} label={group}>
              {list.map((x) => <option key={x.name} value={x.name}>{x.name} ({formatCoins(x.cost)} per {x.unit})</option>)}
            </optgroup>
          ))}
        </select>
        <Quantity value={qty} onChange={setQty} />
        {service && (
          <button type="button" className={btn} onClick={() => change((bag) => pay(bag, total)) && setPaid(`Paid ${formatCoins(total)} for ${service.name.toLowerCase()}.`)}>
            Pay {formatCoins(total)}
          </button>
        )}
      </div>
      <p className="text-xs text-muted">Hired spellcasting doesn&apos;t include costly components. Hireling pay is a minimum.</p>
      {paid && <p className="text-xs text-success">{paid}</p>}
    </div>
  );
}
