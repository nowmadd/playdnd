import Link from "next/link";
import { InstallApp } from "@/components/InstallApp";
import { APP_NAME } from "@/lib/app";

const STEPS = [
  { title: "Class", text: "Pick one of 12 classes, from Barbarian to Wizard." },
  { title: "Background", text: "Your past life sets your ability bonuses, skills and Origin feat." },
  { title: "Species", text: "Nine species, each with its own traits and lineages." },
  { title: "Abilities", text: "Standard Array, Point Buy, or roll 4d6 and drop the lowest." },
];

export default function Home() {
  return (
    <div className="flex flex-col gap-12">
      <section className="flex flex-col items-start gap-5 pt-8">
        <h1 className="font-display text-4xl font-bold leading-tight sm:text-5xl">
          Your table, <span className="text-accent">anywhere</span>.
        </h1>
        <p className="max-w-xl text-lg text-muted">
          {APP_NAME} is a virtual tabletop for fifth-edition fantasy games. Build your hero with the 2024 rules, then
          join your group&apos;s campaign: a shared map, tokens, chat and dice, on a computer or a phone.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/characters/new" className="rounded-md bg-accent px-5 py-2.5 font-semibold text-background hover:bg-accent-strong">
            Create a character
          </Link>
          <Link href="/campaigns" className="rounded-md border border-border px-5 py-2.5 font-semibold hover:border-accent">
            Campaigns
          </Link>
        </div>
        <InstallApp className="w-full max-w-xl" />
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((s, i) => (
          <div key={s.title} className="rounded-xl border border-border bg-surface p-5">
            <div className="font-mono text-xs text-accent">Step {i + 1}</div>
            <h2 className="mt-1 font-display text-lg font-semibold">{s.title}</h2>
            <p className="mt-2 text-sm text-muted">{s.text}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
