import { beforeEach, describe, expect, it, vi } from "vitest";

const published = vi.hoisted(() => [] as string[]);
const later = vi.hoisted(() => [] as (() => Promise<void>)[]);

vi.mock("@ably/pubsub-server", () => ({
  createHttpClient: () => ({
    channels: { get: (name: string) => ({ publish: async () => void published.push(name) }) },
    auth: { createTokenRequest: async (o: unknown) => o },
  }),
}));
vi.mock("next/server", () => ({ after: (fn: () => Promise<void>) => void later.push(fn) }));
vi.mock("./campaigns", () => ({ campaignIdsWithCharacter: async (id: string) => (id === "hero" ? ["c1", "c2"] : []) }));

describe("live updates", () => {
  beforeEach(() => {
    published.length = 0;
    later.length = 0;
    vi.resetModules();
  });

  it("sends nothing without a key", async () => {
    vi.stubEnv("ABLY_API_KEY", "");
    const rt = await import("./realtime");
    rt.notifyTables("c1");
    expect(later).toHaveLength(0);
    expect(await rt.tableToken("c1", "u1")).toBeNull();
  });

  it("sends one message per table after the response, including the tables a changed character plays at", async () => {
    vi.stubEnv("ABLY_API_KEY", "app.key:secret");
    const rt = await import("./realtime");
    rt.notifyTables("c1");
    rt.notifyTables("c1", "c3");
    rt.notifyCharacterTables("hero");
    expect(later).toHaveLength(1);
    expect(published).toEqual([]);
    await later[0]();
    expect(published.sort()).toEqual(["table:c1", "table:c2", "table:c3"]);
  });

  it("gives members a listen-only token for their own table", async () => {
    vi.stubEnv("ABLY_API_KEY", "app.key:secret");
    const rt = await import("./realtime");
    expect(await rt.tableToken("c1", "u1")).toMatchObject({ clientId: "u1", capability: { "table:c1": ["subscribe"] } });
  });
});
