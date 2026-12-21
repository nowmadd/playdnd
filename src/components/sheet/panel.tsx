export const btn =
  "rounded-md border border-border px-2 py-1 text-xs font-semibold uppercase tracking-wider hover:border-accent disabled:opacity-40 disabled:hover:border-border";

/** A titled box on a sheet page. */
export function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="min-w-0 rounded-xl border border-border bg-surface p-4">
      <h3 className="mb-2 font-display text-sm font-semibold uppercase tracking-wider text-accent">{title}</h3>
      {children}
    </section>
  );
}
