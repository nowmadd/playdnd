"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { copyBackupBook, copySpellToBook } from "@/app/characters/actions";
import type { EffectiveInput } from "@/lib/character/advancement";
import { backupNeeded, checkCopy, copyCost, copyOptions, xpProgress } from "@/lib/character/spellbook";
import { formatCoins, getSpell } from "@/lib/rules";
import { usePlay } from "../play/PlayContext";

const btn = "rounded-md border border-border bg-surface-2 px-2 py-1 text-xs font-semibold hover:border-muted disabled:opacity-40";
const field = "w-24 rounded-md border border-border bg-surface px-2 py-1 text-sm";

/** Coins on hand: starts at what's left of the starting gold; spend or gain coins during play. */
export function Coins({ startingGold }: { startingGold: number }) {
  const { play, editable, update } = usePlay();
  const [amount, setAmount] = useState("");
  const [coin, setCoin] = useState("1");
  const gold = play.gold ?? startingGold;
  const change = (sign: 1 | -1) => {
    const n = Number(amount) * Number(coin);
    if (!Number.isFinite(n) || n <= 0) return;
    update((p) => ({ ...p, gold: Math.max(0, Math.round(((p.gold ?? startingGold) + sign * n) * 100) / 100) }));
    setAmount("");
  };
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-2/40 px-4 py-3">
      <span className="text-xs font-semibold uppercase tracking-wider text-muted">Coins</span>
      <span className="font-display text-lg font-bold">{formatCoins(gold)}</span>
      {editable && (
        <span className="flex w-full items-center gap-2 sm:w-auto">
          <input className={field} inputMode="decimal" placeholder="Amount" aria-label="Number of coins" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <select className="rounded-md border border-border bg-surface px-2 py-1 text-sm" aria-label="Kind of coin" value={coin} onChange={(e) => setCoin(e.target.value)}>
            <option value="0.01">CP</option>
            <option value="0.1">SP</option>
            <option value="0.5">EP</option>
            <option value="1">GP</option>
            <option value="10">PP</option>
          </select>
          <button type="button" className={btn} onClick={() => change(1)}>Gain</button>
          <button type="button" className={btn} onClick={() => change(-1)}>Spend</button>
        </span>
      )}
    </div>
  );
}

/** Experience Points: add XP from the session; shows when there's enough for the next level. */
export function Experience({ level }: { level: number }) {
  const { play, editable, update } = usePlay();
  const [amount, setAmount] = useState("");
  const xp = play.xp ?? 0;
  const { next, ready } = xpProgress(xp, level);
  if (!editable && !xp) return null;
  const add = () => {
    const n = Math.floor(Number(amount));
    if (!Number.isFinite(n) || n === 0) return;
    update((p) => ({ ...p, xp: Math.max(0, (p.xp ?? 0) + n) }));
    setAmount("");
  };
  return (
    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
      <span>
        XP <span className="font-semibold text-foreground">{xp.toLocaleString()}</span>
        {next !== undefined && ` / ${next.toLocaleString()}`}
      </span>
      {ready && <span className="rounded bg-success/20 px-1.5 py-0.5 font-semibold text-success">Enough XP for level {level + 1}</span>}
      {editable && (
        <>
          <input className="w-20 rounded-md border border-border bg-surface px-1.5 py-0.5 text-xs" inputMode="numeric" placeholder="+XP" aria-label="Add XP" value={amount} onChange={(e) => setAmount(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
          <button type="button" className={btn} onClick={add}>Add</button>
        </>
      )}
    </div>
  );
}

/**
 * Wizard: copy a found Wizard spell into the spellbook (2 hours and 50 GP per spell level, of a level you
 * can prepare), and keep a backup book (1 hour and 10 GP per spell level). The server checks and pays.
 */
export function SpellbookCopy({ character, level, characterId, startingGold }: { character: EffectiveInput; level: number; characterId?: string; startingGold: number }) {
  const router = useRouter();
  const { play, editable, update, enqueue } = usePlay();
  const [spell, setSpell] = useState("");
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  if (!characterId || !editable) return null;
  const options = copyOptions(character, level);
  const backup = backupNeeded(character, level);
  const gold = play.gold ?? startingGold;
  const cost = spell ? copyCost([spell]) : undefined;

  const run = (task: () => Promise<{ ok: boolean; error?: string }>, paid: number) =>
    startTransition(async () => {
      try {
        const res = await enqueue(task);
        if (!res.ok) return setError(res.error);
        setError(undefined);
        setSpell("");
        // The server took the coins; keep the sheet's play state in step.
        update((p) => ({ ...p, gold: Math.max(0, Math.round(((p.gold ?? startingGold) - paid) * 100) / 100) }));
        router.refresh();
      } catch {
        setError("Couldn't save. Check your connection.");
      }
    });

  return (
    <details className="rounded-lg border border-border bg-surface-2/40 px-3 py-2 text-sm">
      <summary className="cursor-pointer font-semibold">Copy spells into your spellbook</summary>
      <p className="mt-1 text-xs text-muted">
        Found a Wizard spell (a Spell Scroll, another wizard&apos;s book)? Copy it if it&apos;s of a level you can prepare: 2 hours and 50 GP per spell level. The coins come from the Gear page.
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <select aria-label="Spell to copy" value={spell} onChange={(e) => setSpell(e.target.value)} className="rounded-md border border-border bg-surface px-2 py-1 text-sm">
          <option value="">Choose a spell…</option>
          {options.map((s) => <option key={s.id} value={s.id}>{s.name} (level {s.level})</option>)}
        </select>
        {cost && <span className="text-xs text-muted">{cost.hours} hours, {cost.gp} GP (you have {formatCoins(gold)})</span>}
        <button
          type="button"
          className={btn}
          disabled={!spell || pending}
          onClick={() => {
            const problem = checkCopy(character, level, spell, gold);
            if (problem) return setError(problem);
            run(() => copySpellToBook(characterId, spell), cost?.gp ?? 0);
          }}
        >
          Copy
        </button>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
        {backup.ids.length ? (
          <>
            <span>
              Backup book: {backup.ids.length} spell{backup.ids.length > 1 ? "s" : ""} to copy ({backup.ids.map((id) => getSpell(id)?.name).join(", ")}): {backup.hours} hours, {backup.gp} GP.
            </span>
            <button type="button" className={btn} disabled={pending} onClick={() => run(() => copyBackupBook(characterId), backup.gp)}>Copy to backup</button>
          </>
        ) : (
          <span>Your backup book has every spell in your spellbook.</span>
        )}
      </div>
      {error && <p className="mt-2 text-xs text-danger">{error}</p>}
    </details>
  );
}
