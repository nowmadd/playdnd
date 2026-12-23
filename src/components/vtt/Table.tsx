"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { chooseCharacter, endCampaign, leaveTable, newInviteLink, removePlayer, renameTable, sendToTable, setCampaignStart } from "@/app/campaigns/actions";
import { extraMoney } from "@/lib/character/startLevel";
import { inputBase, inputClass } from "@/components/wizard/ui";
import { LIVE_POLL_MS, POLL_MS, TABLE_CHANGED, type CampaignView, type PartyCard, type TableEvent } from "@/lib/vtt/table";
import type { TableState } from "@/lib/vtt/load";
import { CombatPanel, PendingList } from "./CombatPanel";
import { OpportunityList } from "./OpportunityList";
import { DiceTray, rollsOf, useDiceSetting } from "./DiceTray";
import { MapBoard } from "./MapBoard";
import { MapBar, centerOf, rememberCenter } from "./MapTools";
import { MonsterPicker } from "./MonsterPicker";
import { FullSheet } from "./FullSheet";
import { MySheet, SHEET_STATES } from "./MySheet";
import { useLocalSetting } from "./useLocalSetting";
import { TargetBar } from "./TargetBar";
import { TokenPanel, type Targeting } from "./TokenPanel";

const button = "rounded-md bg-accent px-3 py-1.5 text-sm font-semibold text-background hover:bg-accent-strong disabled:opacity-50";
const quiet = "rounded-md border border-border px-3 py-1.5 text-sm hover:border-accent disabled:opacity-50";

/** Merge new log lines, dropping ones already shown, oldest first. */
function merge(old: TableEvent[], add: TableEvent[]): TableEvent[] {
  if (!add.length) return old;
  const seen = new Set(old.map((e) => e.id));
  const fresh = add.filter((e) => !seen.has(e.id));
  if (!fresh.length) return old;
  return [...old, ...fresh].sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id)).slice(-400);
}

/**
 * Keeps the table up to date. With live updates (Ably) the server says when something changed and the
 * table fetches at once, checking every few seconds only as a backup; without them it checks every
 * couple of seconds while the page is visible.
 */
function useTableSync(initial: TableState, meId: string) {
  const [campaign, setCampaign] = useState(initial.campaign);
  const [events, setEvents] = useState(initial.events);
  const [party, setParty] = useState(initial.party);
  const [map, setMap] = useState(initial.map);
  const [maps, setMaps] = useState(initial.maps ?? []);
  const [combat, setCombat] = useState(initial.combat);
  // Rolls waiting to be thrown on screen, oldest first.
  const [dice, setDice] = useState<TableEvent[]>([]);
  const throwDice = useCallback((fresh: TableEvent[]) => {
    const rolled = fresh.filter((e) => rollsOf(e).length);
    if (rolled.length) setDice((q) => [...q, ...rolled].slice(-4));
  }, []);
  const doneDice = useCallback((id: string) => setDice((q) => q.filter((e) => e.id !== id)), []);
  // The DM can look at a map the players don't see; undefined follows the shown one.
  const [viewMap, setViewMapState] = useState<string>();
  const viewRef = useRef<string | undefined>(undefined);
  const [lost, setLost] = useState<string>();
  const [offline, setOffline] = useState(false);
  const last = useRef(initial.events.at(-1)?.at);
  // Others' new lines pop up for a few seconds while the chat is closed.
  const [toasts, setToasts] = useState<TableEvent[]>([]);
  const known = useRef(new Set(initial.events.map((e) => e.id)));

  const poll = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (last.current) qs.set("since", last.current);
      const asked = viewRef.current;
      if (asked) qs.set("map", asked);
      const res = await fetch(`/api/campaigns/${initial.campaign.id}/table?${qs}`, { cache: "no-store" });
      if (res.status === 404 || res.status === 401) {
        setLost(((await res.json()) as { error?: string }).error ?? "You're no longer at this table.");
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      const next = (await res.json()) as TableState;
      setOffline(false);
      setCampaign(next.campaign);
      setParty(next.party);
      setCombat(next.combat);
      // Ignore an answer for a map the DM has since stopped looking at.
      if (asked === viewRef.current) setMap(next.map);
      if (next.maps) setMaps(next.maps);
      setEvents((old) => merge(old, next.events));
      const arrived = next.events.filter((e) => !known.current.has(e.id));
      for (const e of arrived) known.current.add(e.id);
      throwDice(arrived);
      const pop = arrived.filter((e) => e.userId !== meId && e.kind !== "system").slice(-3);
      if (pop.length) {
        setToasts((t) => [...t, ...pop].slice(-3));
        for (const e of pop) setTimeout(() => setToasts((t) => t.filter((x) => x.id !== e.id)), 6000);
      }
      const newest = next.events.at(-1)?.at;
      if (newest && (!last.current || newest > last.current)) last.current = newest;
    } catch {
      setOffline(true);
    }
  }, [initial.campaign.id, meId, throwDice]);

  // One fetch at a time; a signal that arrives meanwhile fetches once more right after.
  const busy = useRef(false);
  const again = useRef(false);
  const refresh = useCallback(async () => {
    if (busy.current) {
      again.current = true;
      return;
    }
    busy.current = true;
    try {
      do {
        again.current = false;
        await poll();
      } while (again.current);
    } finally {
      busy.current = false;
    }
    // An open full sheet checks for changes too.
    window.dispatchEvent(new Event(TABLE_CHANGED));
  }, [poll]);

  // Live updates: listen for "changed" on this campaign's channel.
  const live = useRef(false);
  useEffect(() => {
    if (lost) return;
    let gone = false;
    let close: (() => void) | undefined;
    // The device side of Ably (@ably/pubsub-device): each player connects with their own client ID.
    void import("@ably/pubsub-device").then(({ createClient }) => {
      if (gone) return;
      const client = createClient({ authUrl: `/api/campaigns/${initial.campaign.id}/realtime`, clientId: meId, echoMessages: false });
      client.connection.on((change) => {
        const was = live.current;
        live.current = change.current === "connected";
        // Back online: catch up on anything missed.
        if (live.current && !was) void refresh();
      });
      client.connection.on("failed", () => client.close());
      void client.channels.get(`table:${initial.campaign.id}`).subscribe("changed", () => void refresh());
      close = () => client.close();
    });
    return () => {
      gone = true;
      live.current = false;
      close?.();
    };
  }, [initial.campaign.id, meId, lost, refresh]);

  useEffect(() => {
    if (lost) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const tick = async () => {
      if (document.visibilityState === "visible") await refresh();
      if (!stopped) timer = setTimeout(tick, live.current ? LIVE_POLL_MS : POLL_MS);
    };
    timer = setTimeout(tick, POLL_MS);
    const wake = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", wake);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [refresh, lost]);

  const add = useCallback(
    (e: TableEvent) => {
      if (!known.current.has(e.id)) throwDice([e]);
      known.current.add(e.id);
      setEvents((old) => merge(old, [e]));
      if (!last.current || e.at > last.current) last.current = e.at;
    },
    [throwDice],
  );

  const setViewMap = useCallback(
    (id?: string) => {
      viewRef.current = id;
      setViewMapState(id);
      void poll();
    },
    [poll],
  );

  return { campaign, events, party, map, maps, combat, viewMap, setViewMap, lost, offline, add, poll, toasts, dice, doneDice };
}

const DESKTOP = "(min-width: 1024px)";
const subscribeDesktop = (cb: () => void) => {
  const m = window.matchMedia(DESKTOP);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
const subscribeFullscreen = (cb: () => void) => {
  document.addEventListener("fullscreenchange", cb);
  return () => document.removeEventListener("fullscreenchange", cb);
};

type Panel = "tools" | "party" | "you" | "combat";

/** The game screen: the map fills the screen, with the party, chat and tools floating over it. */
export function Table({ initial, me, myCharacters }: { initial: TableState; me: { id: string; name: string }; myCharacters: { id: string; name: string; level: number }[] }) {
  const { campaign, events, party, map, maps, combat, setViewMap, lost, offline, add, poll, toasts, dice, doneDice } = useTableSync(initial, me.id);
  const [diceOn] = useDiceSetting();
  const [targeting, setTargeting] = useState<Targeting>();
  const [target, setTarget] = useState<string>();
  const [notice, setNotice] = useState<string>();
  // The player's whole sheet, open over the game screen.
  const [fullSheet, setFullSheet] = useState<string>();
  const closeFullSheet = useCallback(() => setFullSheet(undefined), []);
  // Like the other panels: one at a time on a phone; on a computer it shares the screen with the chat only.
  const openSheet = (characterId: string) => {
    setFullSheet(characterId);
    setPanel(undefined);
    if (!desktop) setChatChoice(false);
  };
  const isDm = campaign.dm.userId === me.id;
  const desktop = useSyncExternalStore(subscribeDesktop, () => window.matchMedia(DESKTOP).matches, () => false);
  const fullscreen = useSyncExternalStore(subscribeFullscreen, () => !!document.fullscreenElement, () => false);
  const canFullscreen = useSyncExternalStore(noSubscribe, () => !!document.fullscreenEnabled, () => false);
  // Chat starts open on a computer and closed on a phone, until the player chooses.
  const [chatChoice, setChatChoice] = useState<boolean>();
  const chatOpen = chatChoice ?? desktop;
  const [panel, setPanel] = useState<Panel>();
  const [seen, setSeen] = useState(events.length);
  const [selected, setSelected] = useState<string>();
  const [mapError, setMapError] = useState<string>();
  const [framesHidden, setFramesHidden] = useState(false);
  const unread = chatOpen ? 0 : Math.max(0, events.length - seen);
  const token = map?.tokens.find((t) => t.id === selected);
  const fight = combat && map && combat.mapId === map.id ? combat : null;
  // A player's own character, in a small sheet at the bottom left.
  const [sheetState, setSheetState] = useLocalSetting("hearthtable.mysheet", "open", SHEET_STATES);
  // The chat can be made larger: wider on a computer, taller on a phone.
  const [chatSize, setChatSize] = useLocalSetting("hearthtable.chatsize", "normal", CHAT_SIZES);
  const chatLarge = chatSize === "large";
  const besideChat = chatOpen ? (chatLarge ? "lg:right-[576px]" : "lg:right-[396px]") : "";
  const myCard = isDm ? undefined : party.find((c) => c.ownerId === me.id);
  const myToken = myCard ? map?.tokens.find((t) => t.characterId === myCard.characterId) : undefined;
  const myTurn = !!myToken && fight?.currentTokenId === myToken.id;
  const bottomBusy = !!(token || targeting || notice || mapError);
  // Opportunity Attacks for monsters and NPCs (a character's player answers on their own sheet).
  const dmPrompts = isDm && combat ? combat.prompts.filter((p) => !map?.tokens.find((t) => t.id === p.attacker)?.characterId) : [];
  const showMySheet = !!myCard && !fullSheet && (desktop ? !panel : !(bottomBusy || panel || chatOpen));
  const sheetBeside = showMySheet && desktop && sheetState !== "hidden";

  // While picking targets, tapping a token targets it instead of opening it.
  const onSelect = (id?: string) => {
    if (!targeting) return setSelected(id);
    if (!id) return;
    if (targeting.kind === "attack") setTarget(id);
    else setTargeting({ ...targeting, targets: targeting.targets.includes(id) ? targeting.targets.filter((x) => x !== id) : [...targeting.targets, id] });
  };
  const startTargeting = (t: Targeting) => {
    setTargeting(t);
    setTarget(t.kind === "attack" ? t.target : undefined);
    setSelected(undefined);
    if (!desktop) {
      setPanel(undefined);
      setChatChoice(false);
    }
  };
  const stopTargeting = () => {
    setTargeting(undefined);
    setTarget(undefined);
  };

  // A phone shows one sheet at a time.
  const toggleChat = () => {
    const open = !chatOpen;
    setChatChoice(open);
    setSeen(events.length);
    if (open && !desktop) {
      setPanel(undefined);
      setFullSheet(undefined);
    }
  };
  const togglePanel = (p: Panel) => {
    const next = panel === p ? undefined : p;
    setPanel(next);
    if (next) setFullSheet(undefined);
    if (next && !desktop) setChatChoice(false);
  };
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen().catch(() => {});
  };

  if (lost) {
    return (
      <div className="rounded-xl border border-border bg-surface p-6">
        <p>{lost}</p>
        <Link href="/campaigns" className="mt-3 inline-block text-accent underline">Back to campaigns</Link>
      </div>
    );
  }

  const panelTitle: Record<Panel, string> = { tools: "DM tools", party: "Party", you: "Your character", combat: "Combat" };
  return (
    <div className="fixed inset-0 z-50 touch-manipulation overflow-hidden overscroll-none bg-[#141417] text-foreground">
      {map ? (
        <MapBoard
          map={map}
          campaignId={campaign.id}
          me={me.id}
          dmId={campaign.dm.userId}
          party={party}
          selected={targeting ? undefined : selected}
          onSelect={onSelect}
          currentTokenId={fight?.currentTokenId}
          targetIds={targeting ? (targeting.kind === "attack" ? (target ? [target] : []) : targeting.targets) : undefined}
          onChanged={poll}
          onError={setMapError}
          onViewCenter={(p) => rememberCenter(map.id, p)}
          className="absolute inset-0"
          controlsClassName={`absolute right-[max(0.5rem,env(safe-area-inset-right))] top-1/2 z-10 flex -translate-y-1/2 flex-col gap-1 ${besideChat}`}
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center p-8 text-center text-muted">
          <div className="max-w-sm">
            <p className="font-display text-xl text-foreground">{isDm ? "No map on the table" : "Waiting for the DM"}</p>
            <p className="mt-2 text-sm">
              {isDm ? (maps.length ? "Open DM tools to pick a map or make a new one." : "Open DM tools and make a map: upload a battle map image or start with a blank grid.") : "The DM hasn't shown a map yet. You can chat and roll meanwhile."}
            </p>
            {isDm && (
              <button onClick={() => togglePanel("tools")} className={`${button} mt-4`}>
                Open DM tools
              </button>
            )}
          </div>
        </div>
      )}

      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start gap-2 pb-2 pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] pt-[max(0.5rem,env(safe-area-inset-top))]">
        <div className="pointer-events-auto flex min-w-0 items-center gap-1 rounded-xl border border-border bg-surface/90 py-1 pl-1 pr-3 shadow-lg backdrop-blur">
          <Link href="/campaigns" aria-label="Back to campaigns" title="Back to campaigns" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-lg text-muted hover:bg-surface-2 hover:text-foreground">
            ←
          </Link>
          <div className="min-w-0">
            <CampaignName campaign={campaign} isDm={isDm} />
            <p className="truncate text-xs text-muted">
              {isDm ? "You're the DM" : `DM: ${campaign.dm.name}`}
              {map ? ` · ${map.name}` : ""}
              {offline && <span role="status" className="text-danger"> · Reconnecting…</span>}
            </p>
          </div>
        </div>
        <div className="pointer-events-auto ml-auto flex shrink-0 gap-1">
          {isDm ? (
            <BarButton label="DM tools" active={panel === "tools"} onClick={() => togglePanel("tools")} icon="⚒" />
          ) : (
            <BarButton label="You" active={panel === "you"} onClick={() => togglePanel("you")} icon="☺" />
          )}
          {myCard && <BarButton label="Sheet" active={!!fullSheet} onClick={() => (fullSheet ? closeFullSheet() : openSheet(myCard.characterId))} icon="▤" />}
          <BarButton label={combat ? `Round ${combat.round || "–"}` : "Combat"} active={panel === "combat"} onClick={() => togglePanel("combat")} icon="⚔" badge={isDm ? combat?.pending?.length : undefined} pulse={!!combat && !!fight?.currentTokenId && map?.tokens.find((t) => t.id === fight.currentTokenId)?.ownerId === me.id} />
          <BarButton label="Party" active={panel === "party"} onClick={() => togglePanel("party")} icon="☰" />
          <BarButton label="Chat" active={chatOpen} onClick={toggleChat} icon="✉" badge={unread} />
          {canFullscreen && <BarButton label={fullscreen ? "Exit full screen" : "Full screen"} onClick={toggleFullscreen} icon={fullscreen ? "⤡" : "⤢"} iconOnly />}
        </div>
      </header>

      {party.length > 0 && !(panel && desktop) && <PartyFrames campaignId={campaign.id} party={party} me={me.id} onOpen={() => togglePanel("party")} collapsed={framesHidden} onCollapse={() => setFramesHidden((h) => !h)} />}
      {isDm && map && map.id !== campaign.activeMapId && (
        <div className="pointer-events-none absolute left-1/2 top-[calc(4rem+env(safe-area-inset-top))] z-10 -translate-x-1/2 whitespace-nowrap rounded-full bg-accent px-3 py-1 text-xs font-semibold text-background shadow-lg">
          Players can&apos;t see this map
        </div>
      )}

      {panel && (
        <Sheet side="left" title={panelTitle[panel]} onClose={() => setPanel(undefined)}>
          {panel === "tools" && (
            <div className="flex flex-col gap-4">
              <MapBar campaignId={campaign.id} maps={maps} map={map} activeMapId={campaign.activeMapId} onView={(id) => {
                  setSelected(undefined);
                  setViewMap(id);
                  if (id && !desktop) setPanel(undefined);
                }}
                onChanged={poll}
              />
              {map && <MonsterPicker campaignId={campaign.id} mapId={map.id} center={() => centerOf(map.id)} onChanged={poll} />}
              <StartLevelSetting campaign={campaign} onChange={poll} />
              <DmPanel campaign={campaign} onChange={poll} />
            </div>
          )}
          {panel === "party" && <Party party={party} me={me.id} isDm={isDm} onOpenSheet={openSheet} />}
          {panel === "combat" && (
            <CombatPanel
              campaignId={campaign.id}
              mode={campaign.combatMode}
              combat={combat}
              map={map}
              party={party}
              me={me.id}
              isDm={isDm}
              onChanged={poll}
              onFocus={(id) => {
                setSelected(id);
                if (!desktop) setPanel(undefined);
              }}
            />
          )}
          {panel === "you" && <PlayerPanel campaign={campaign} me={me.id} characters={myCharacters} onChange={poll} onOpenSheet={openSheet} />}
        </Sheet>
      )}

      {chatOpen && (
        <Sheet
          side="right"
          title="Chat and dice"
          onClose={toggleChat}
          flush
          large={chatLarge}
          extra={
            <button onClick={() => setChatSize(chatLarge ? "normal" : "large")} aria-pressed={chatLarge} aria-label={chatLarge ? "Make the chat smaller" : "Make the chat larger"} title={chatLarge ? "Smaller" : "Larger"} className="flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-foreground">
              {chatLarge ? "⤡" : "⤢"}
            </button>
          }
        >
          <Log events={events} campaign={campaign} me={me.id} isDm={isDm} onSent={add} className="flex min-h-0 flex-1 flex-col" />
        </Sheet>
      )}

      {!chatOpen && toasts.length > 0 && !(showMySheet && !desktop && sheetState === "open") && (
        <ol
          aria-live="polite"
          className={`pointer-events-none absolute left-1/2 z-20 flex w-[min(92vw,420px)] -translate-x-1/2 flex-col gap-1 ${showMySheet && !desktop && sheetState === "min" ? "bottom-[calc(5.5rem+env(safe-area-inset-bottom))]" : "bottom-[max(0.75rem,env(safe-area-inset-bottom))]"} ${sheetBeside ? "lg:ml-[180px]" : ""}`}
        >
          {toasts.map((e) => (
            <LogLine key={e.id} e={e} mine={false} dmId={campaign.dm.userId} extra="rounded-lg bg-surface/95 p-2 shadow-lg backdrop-blur" />
          ))}
        </ol>
      )}

      {diceOn && <DiceTray queue={dice} onDone={doneDice} />}

      {isDm && combat && (combat.pending?.length || dmPrompts.length) && panel !== "combat" && !targeting ? (
        <div className={`absolute right-[max(0.5rem,env(safe-area-inset-right))] top-[calc(4rem+env(safe-area-inset-top))] z-20 flex max-h-[60dvh] w-[min(92vw,360px)] flex-col gap-3 overflow-y-auto ${besideChat}`}>
          {combat.pending?.length ? <PendingList campaignId={campaign.id} combat={combat} onChanged={poll} /> : null}
          {map && dmPrompts.length > 0 && <OpportunityList campaignId={campaign.id} map={map} prompts={dmPrompts} onTarget={startTargeting} onChanged={poll} />}
        </div>
      ) : null}

      {showMySheet && myCard && (
        <div className={`absolute bottom-[max(0.5rem,env(safe-area-inset-bottom))] left-[max(0.5rem,env(safe-area-inset-left))] z-20 ${sheetState === "hidden" ? "" : "w-[min(calc(100vw-1rem),340px)]"}`}>
          <MySheet
            campaignId={campaign.id}
            card={myCard}
            token={myToken}
            mode={campaign.combatMode}
            myTurn={myTurn}
            inFight={!!myToken && !!fight?.order.some((o) => o.tokenId === myToken.id)}
            state={sheetState}
            setState={setSheetState}
            onChanged={poll}
            onTarget={startTargeting}
            onFullSheet={() => openSheet(myCard.characterId)}
            onRolled={add}
            initiative={myToken ? fight?.order.find((o) => o.tokenId === myToken.id)?.initiative : undefined}
            prompts={myToken ? (fight?.prompts.filter((p) => p.attacker === myToken.id) ?? []) : []}
            names={(id) => map?.tokens.find((t) => t.id === id)?.name ?? "?"}
          />
        </div>
      )}

      {fullSheet && <FullSheet characterId={fullSheet} onClose={closeFullSheet} besideChat={besideChat} />}

      {bottomBusy && (
        <div className={`absolute inset-x-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-20 mx-auto max-w-xl ${besideChat} ${sheetBeside ? "lg:left-[calc(340px+1.5rem)]" : ""}`}>
          {mapError && (
            <p role="alert" className="mb-1 flex items-center justify-between gap-2 rounded-lg bg-surface/95 px-3 py-2 text-sm text-danger shadow-lg">
              {mapError}
              <button onClick={() => setMapError(undefined)} className="text-xs text-muted hover:text-foreground">Dismiss</button>
            </p>
          )}
          {notice && (
            <p role="status" className="mb-1 flex items-start justify-between gap-2 rounded-lg bg-surface/95 px-3 py-2 text-sm shadow-lg">
              <span className="whitespace-pre-wrap">{notice}</span>
              <button onClick={() => setNotice(undefined)} className="shrink-0 text-xs text-muted hover:text-foreground">OK</button>
            </p>
          )}
          {map && targeting && (
            <TargetBar
              key={`${targeting.kind}-${targeting.label}`}
              campaignId={campaign.id}
              map={map}
              mode={campaign.combatMode}
              targeting={targeting}
              target={target}
              onChanged={poll}
              onCancel={stopTargeting}
              onDone={(summary) => {
                stopTargeting();
                setNotice(summary);
              }}
            />
          )}
          {map && token && !targeting && (
            <TokenPanel
              key={token.id}
              campaignId={campaign.id}
              map={map}
              token={token}
              card={party.find((c) => c.characterId === token.characterId)}
              isDm={isDm}
              me={me.id}
              mode={campaign.combatMode}
              inCombat={!!fight?.order.some((o) => o.tokenId === token.id)}
              combat={fight ?? undefined}
              onChanged={poll}
              onClose={() => setSelected(undefined)}
              onTarget={startTargeting}
            />
          )}
        </div>
      )}
    </div>
  );
}

function BarButton({ label, icon, onClick, active, badge, iconOnly, pulse }: { label: string; icon: string; onClick: () => void; active?: boolean; badge?: number; iconOnly?: boolean; pulse?: boolean }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      aria-label={label}
      title={label}
      className={`relative flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl border px-2.5 text-sm font-semibold shadow-lg backdrop-blur ${active ? "border-accent bg-accent text-background" : "border-border bg-surface/90 hover:border-accent"} ${pulse && !active ? "animate-pulse border-accent" : ""}`}
    >
      <span aria-hidden className="text-base leading-none">{icon}</span>
      {!iconOnly && <span className="hidden md:inline">{label}</span>}
      {!!badge && <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-danger px-1 text-xs leading-5 text-white">{badge > 99 ? "99+" : badge}</span>}
    </button>
  );
}

/** A floating panel: a bottom sheet on a phone, a side panel on a computer. */
function Sheet({ side, title, onClose, children, flush, large, extra }: { side: "left" | "right"; title: string; onClose: () => void; children: React.ReactNode; flush?: boolean; large?: boolean; extra?: React.ReactNode }) {
  return (
    <aside
      aria-label={title}
      className={`absolute inset-x-0 bottom-0 z-30 flex flex-col rounded-t-2xl border border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] shadow-2xl backdrop-blur lg:inset-x-auto lg:bottom-3 lg:top-[calc(4.5rem+env(safe-area-inset-top))] lg:h-auto lg:max-h-none lg:rounded-xl lg:pb-0 ${large ? "lg:w-[560px]" : "lg:w-[380px]"} ${
        side === "right" ? `${large ? "h-[92dvh]" : "h-[72dvh]"} lg:right-3` : "max-h-[78dvh] lg:left-3"
      }`}
    >
      <div className="flex shrink-0 items-center justify-between border-b border-border py-1 pl-4 pr-1">
        <h2 className="min-w-0 flex-1 font-display font-semibold">{title}</h2>
        {extra}
        <button onClick={onClose} aria-label={`Close ${title}`} className="flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-foreground">
          ✕
        </button>
      </div>
      <div className={`flex min-h-0 flex-1 flex-col ${flush ? "" : "overflow-y-auto p-3"}`}>{children}</div>
    </aside>
  );
}

/** Game-style frames for each character: initial, name, HP bar and AC. Tap to open the party. */
function PartyFrames({ campaignId, party, me, onOpen, collapsed, onCollapse }: { campaignId: string; party: PartyCard[]; me: string; onOpen: () => void; collapsed: boolean; onCollapse: () => void }) {
  return (
    <ul className="absolute left-[max(0.5rem,env(safe-area-inset-left))] top-[calc(4rem+env(safe-area-inset-top))] z-10 flex max-w-[46vw] flex-col gap-1 sm:max-w-56">
      <li>
        <button onClick={onCollapse} aria-expanded={!collapsed} className="rounded-md bg-surface/85 px-2 py-1 text-xs text-muted shadow backdrop-blur hover:text-foreground">
          {collapsed ? `▸ Party (${party.length})` : "▾ Party"}
        </button>
      </li>
      {!collapsed && party.slice(0, 8).map((c) => {
        const pct = c.maxHp ? Math.max(0, Math.min(100, (c.hp / c.maxHp) * 100)) : 0;
        const color = c.dead ? "bg-border" : pct > 50 ? "bg-success" : pct > 25 ? "bg-accent" : "bg-danger";
        return (
          <li key={c.characterId}>
            <button onClick={onOpen} className={`flex w-full items-center gap-2 rounded-lg border bg-surface/85 p-1 pr-2 text-left shadow-lg backdrop-blur hover:border-accent ${c.ownerId === me ? "border-accent/60" : "border-border"}`}>
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-surface-2 font-display text-sm font-bold ${c.dead ? "opacity-50 grayscale" : ""}`}
                style={c.portrait ? { background: `center / cover no-repeat url("/api/campaigns/${campaignId}/portraits/${c.characterId}?v=${c.portrait}")` } : undefined}
              >
                {!c.portrait && c.name.slice(0, 1).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-1 text-xs">
                  <span className="truncate font-semibold">{c.name}</span>
                  <span className="shrink-0 text-muted">AC {c.armorClass}</span>
                </span>
                <span className="mt-0.5 block h-1.5 overflow-hidden rounded-full bg-black/50">
                  <span className={`block h-full ${color}`} style={{ width: `${pct}%` }} />
                </span>
                <span className="flex justify-between text-[10px] leading-tight text-muted">
                  <span className="truncate">{c.dead ? "Dead" : c.hp === 0 ? (c.stable ? "Stable" : "Dying") : c.conditions.join(", ")}</span>
                  <span className="shrink-0">
                    {c.hp}/{c.maxHp}
                    {c.tempHp > 0 && <span className="text-accent"> +{c.tempHp}</span>}
                  </span>
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function CampaignName({ campaign, isDm }: { campaign: CampaignView; isDm: boolean }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(campaign.name);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  if (!editing) {
    return (
      <h1 className="truncate font-display text-base font-bold sm:text-lg">
        {campaign.name}
        {isDm && (
          <button onClick={() => { setName(campaign.name); setEditing(true); }} className="ml-2 align-middle font-sans text-xs font-normal text-muted hover:text-foreground">
            Rename
          </button>
        )}
      </h1>
    );
  }
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await renameTable(campaign.id, name);
          if (r.ok) setEditing(false);
          else setError(r.error);
        });
      }}
    >
      <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} aria-label="Campaign name" className={`${inputBase} w-64`} />
      <button disabled={pending} className={button}>Save</button>
      <button type="button" onClick={() => setEditing(false)} className={quiet}>Cancel</button>
      {error && <span className="text-sm text-danger">{error}</span>}
    </form>
  );
}

function Party({ party, me, isDm, onOpenSheet }: { party: PartyCard[]; me: string; isDm: boolean; onOpenSheet: (id: string) => void }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-display text-lg font-semibold">Party</h2>
      {party.length === 0 && <p className="text-sm text-muted">No characters at the table yet. Players pick theirs below.</p>}
      {party.map((c) => (
        <PartyMember key={c.characterId} c={c} mine={c.ownerId === me} isDm={isDm} onOpenSheet={onOpenSheet} />
      ))}
    </section>
  );
}

function PartyMember({ c, mine, isDm, onOpenSheet }: { c: PartyCard; mine: boolean; isDm: boolean; onOpenSheet: (id: string) => void }) {
  const pct = c.maxHp ? Math.round((c.hp / c.maxHp) * 100) : 0;
  const color = c.dead ? "bg-border" : pct > 50 ? "bg-success" : pct > 25 ? "bg-accent" : "bg-danger";
  const state = c.dead ? "Dead" : c.hp === 0 ? (c.stable ? "Stable at 0 HP" : `Dying · saves ${c.deathSaves.successes}✓ ${c.deathSaves.failures}✗`) : undefined;
  return (
    <article className="rounded-xl border border-border bg-surface p-3">
      <div className="flex items-baseline justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate font-display text-lg font-semibold">
            {mine ? <button onClick={() => onOpenSheet(c.characterId)} className="hover:text-accent" title="Open the full sheet">{c.name}</button> : c.name}
          </h3>
          <p className="truncate text-xs text-muted">{c.summary} · played by {c.ownerName}</p>
        </div>
        <span title="Armor Class" className="shrink-0 rounded-md border border-border px-2 py-0.5 text-sm"><span className="text-xs text-muted">AC</span> {c.armorClass}</span>
      </div>
      <div className="mt-2" title={`${c.hp} of ${c.maxHp} Hit Points${c.tempHp ? `, ${c.tempHp} Temporary` : ""}`}>
        <div className="flex justify-between text-xs">
          <span>{state ?? "Hit Points"}</span>
          <span>
            {c.hp}/{c.maxHp}
            {c.tempHp > 0 && <span className="text-accent"> +{c.tempHp}</span>}
          </span>
        </div>
        <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-2">
          <div className={`h-full ${color}`} style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
        </div>
      </div>
      <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
        <Stat label="Initiative" value={`${c.initiative >= 0 ? "+" : ""}${c.initiative}`} />
        <Stat label="Speed" value={`${c.speed} ft`} />
        {(isDm || mine) && <Stat label="Passive Perception" value={String(c.passivePerception)} />}
        {c.exhaustion > 0 && <Stat label="Exhaustion" value={String(c.exhaustion)} />}
        {c.concentration && <Stat label="Concentrating on" value={c.concentration} />}
      </dl>
      {c.conditions.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1">
          {c.conditions.map((k) => (
            <li key={k} className="rounded-full border border-danger/50 px-2 py-0.5 text-xs text-danger">{k}</li>
          ))}
        </ul>
      )}
    </article>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-1">
      <dt className="text-muted">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}

function DmPanel({ campaign, onChange }: { campaign: CampaignView; onChange: () => void }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const origin = useSyncExternalStore(noSubscribe, () => window.location.origin, () => "");
  const link = `${origin}/join/${campaign.inviteCode ?? ""}`;
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      const r = await fn();
      setError(r.ok ? undefined : r.error);
      onChange();
    });
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-3">
      <h2 className="font-display text-lg font-semibold">Players</h2>
      <div className="flex flex-col gap-1 text-sm">
        <span className="text-muted">Invite link: send it to your players</span>
        <div className="flex flex-wrap gap-2">
          <input readOnly value={link} aria-label="Invite link" className={`${inputClass} min-w-0 flex-1 text-xs`} onFocus={(e) => e.currentTarget.select()} />
          <button
            className={quiet}
            onClick={async () => {
              await navigator.clipboard.writeText(link);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            {copied ? "Copied" : "Copy"}
          </button>
          <button disabled={pending} className={quiet} title="Old links stop working" onClick={() => run(() => newInviteLink(campaign.id))}>
            New link
          </button>
        </div>
      </div>
      {campaign.members.length === 0 ? (
        <p className="text-sm text-muted">Nobody has joined yet.</p>
      ) : (
        <ul className="flex flex-col gap-1 text-sm">
          {campaign.members.map((m) => (
            <li key={m.userId} className="flex items-center justify-between gap-2">
              <span>
                {m.name}
                {!m.characterId && <span className="text-muted"> · no character yet</span>}
              </span>
              <button
                disabled={pending}
                className="text-xs text-muted hover:text-danger"
                onClick={() => {
                  if (confirm(`Remove ${m.name} from the campaign?`)) run(() => removePlayer(campaign.id, m.userId));
                }}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <button
        className="self-start text-xs text-muted hover:text-danger"
        onClick={() => {
          if (confirm(`Delete "${campaign.name}" and its chat for everyone? This can't be undone.`)) void endCampaign(campaign.id);
        }}
      >
        Delete campaign
      </button>
    </section>
  );
}

function PlayerPanel({ campaign, me, characters, onChange, onOpenSheet }: { campaign: CampaignView; me: string; characters: { id: string; name: string; level: number }[]; onChange: () => void; onOpenSheet: (id: string) => void }) {
  const current = campaign.members.find((m) => m.userId === me)?.characterId ?? "";
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-3">
      <h2 className="font-display text-lg font-semibold">Your character</h2>
      {characters.length === 0 ? (
        <p className="text-sm text-muted">
          You don&apos;t have a character yet. <Link href="/characters/new" className="text-accent underline">Create one</Link>, then come back.
        </p>
      ) : (
        <label className="flex flex-col gap-1 text-sm">
          Playing as
          <select
            value={current}
            disabled={pending}
            className={inputClass}
            onChange={(e) =>
              start(async () => {
                const r = await chooseCharacter(campaign.id, e.target.value || null);
                setError(r.ok ? undefined : r.error);
                onChange();
              })
            }
          >
            <option value="">No character</option>
            {characters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} (level {c.level}){c.level < campaign.startLevel ? ` · below level ${campaign.startLevel}` : ""}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="rounded-lg border border-border p-2 text-sm">
        {campaign.startLevel > 1 && (
          <p className="mb-1">
            New characters in this campaign start at <strong>level {campaign.startLevel}</strong>
            {campaign.startLevel >= 5 && campaign.extraGold ? ", with extra starting money" : ""}.
          </p>
        )}
        <Link href={`/characters/new?campaign=${campaign.id}`} className="font-semibold text-accent underline">
          Create a character for this campaign{campaign.startLevel > 1 ? ` (level ${campaign.startLevel})` : ""}
        </Link>
        <p className="mt-1 text-xs text-muted">It joins the table as your character once it&apos;s saved.</p>
      </div>
      {current && (
        <button onClick={() => onOpenSheet(current)} className="self-start text-sm text-accent underline">
          Open your sheet
        </button>
      )}
      <p className="text-xs text-muted">HP, conditions and the rest come from your sheet; changes there show here within a few seconds.</p>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <p className="text-xs text-muted">Players at the table: {[campaign.dm.name + " (DM)", ...campaign.members.map((m) => m.name)].join(", ")}</p>
      <button
        className="self-start text-xs text-muted hover:text-danger"
        onClick={() => {
          if (confirm(`Leave "${campaign.name}"? You'll need a new invite to come back.`)) void leaveTable(campaign.id);
        }}
      >
        Leave campaign
      </button>
    </section>
  );
}

const DICE = [4, 6, 8, 10, 12, 20, 100];
const CHAT_SIZES = ["normal", "large"] as const;
const noSubscribe = () => () => {};

function Log({ events, campaign, me, isDm, onSent, className = "flex h-[70vh] min-h-96 flex-col rounded-xl border border-border bg-surface" }: { events: TableEvent[]; campaign: CampaignView; me: string; isDm: boolean; onSent: (e: TableEvent) => void; className?: string }) {
  const [text, setText] = useState("");
  const [label, setLabel] = useState("");
  const [to, setTo] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const scroller = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);

  // Follow new lines unless the reader scrolled up.
  useEffect(() => {
    const el = scroller.current;
    if (el && pinned.current) el.scrollTop = el.scrollHeight;
  }, [events.length]);

  const names = new Map([[campaign.dm.userId, campaign.dm.name], ...campaign.members.map((m) => [m.userId, m.name] as const)]);
  const send = (kind: "chat" | "roll", body: string, rollLabel?: string) =>
    start(async () => {
      const r = await sendToTable(campaign.id, { kind, text: body, label: rollLabel || undefined, to: to || undefined });
      if (!r.ok) return setError(r.error);
      setError(undefined);
      onSent(r.event);
      if (body === text) setText("");
      setLabel("");
    });
  // "/r 1d20+3" or anything that looks like dice rolls; everything else is chat.
  const submit = () => {
    const t = text.trim();
    if (!t) return;
    const cmd = t.match(/^\/(?:r|roll)\s+(.+)$/i);
    if (cmd) return send("roll", cmd[1], label);
    if (/^[\d\s+\-dkhl]+(\s+(adv|dis))?$/i.test(t) && /\d*d\d/i.test(t)) return send("roll", t, label);
    send("chat", t);
  };

  return (
    <section className={className}>
      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
        }}
        className="flex-1 overflow-y-auto p-3"
        aria-live="polite"
      >
        <ol className="flex flex-col gap-2">
          {events.map((e) => (
            <LogLine key={e.id} e={e} mine={e.userId === me} toName={e.to && e.to !== "dm" ? names.get(e.to) : undefined} dmId={campaign.dm.userId} />
          ))}
        </ol>
      </div>
      <form
        className="flex flex-col gap-2 border-t border-border p-3"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="flex flex-wrap items-center gap-1">
          {DICE.map((d) => (
            <button key={d} type="button" disabled={pending} onClick={() => send("roll", `1d${d}`, label)} className="rounded-md border border-border px-2 py-1 text-xs hover:border-accent">
              d{d}
            </button>
          ))}
          <button type="button" disabled={pending} onClick={() => send("roll", "1d20 adv", label)} className="rounded-md border border-border px-2 py-1 text-xs hover:border-accent" title="Roll two d20s, keep the higher">
            d20 Adv
          </button>
          <button type="button" disabled={pending} onClick={() => send("roll", "1d20 dis", label)} className="rounded-md border border-border px-2 py-1 text-xs hover:border-accent" title="Roll two d20s, keep the lower">
            d20 Dis
          </button>
          <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={60} placeholder="For… (optional)" aria-label="What the roll is for" className={`${inputClass} ml-auto w-36 py-1 text-xs`} />
        </div>
        <DiceToggle />
        {/* Who sees it on its own slim row, so the message box keeps the full width beside Send. */}
        <select value={to} onChange={(e) => setTo(e.target.value)} aria-label="Who sees it" className={`${inputClass} py-1 text-xs`}>
            <option value="">Everyone</option>
            {isDm ? (
              <>
                <option value="dm">Only me (hidden)</option>
                {campaign.members.map((m) => (
                  <option key={m.userId} value={m.userId}>Whisper {m.name}</option>
                ))}
              </>
            ) : (
              <option value="dm">Whisper the DM</option>
            )}
        </select>
        <div className="flex gap-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={500}
            placeholder="Say something, or roll: 1d20+5, 2d6+3, 4d6kh3, d20 adv"
            aria-label="Message or dice"
            className={`${inputClass} min-w-0 flex-1`}
          />
          <button disabled={pending || !text.trim()} className={`${button} shrink-0`}>Send</button>
        </div>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      </form>
    </section>
  );
}

// Damage in combat lines: "12 Slashing", "9 damage", "→ 7 after defenses", "takes 14", "fails (14)".
const DAMAGE_TEXT = /(\b\d+ (?:Acid|Bludgeoning|Cold|Fire|Force|Lightning|Necrotic|Piercing|Poison|Psychic|Radiant|Slashing|Thunder)\b(?: damage)?|\b\d+ damage\b|→ \d+ after defenses|(?<=takes )\d+\b|(?<=(?:saves|fails) \()\d+(?=\)))/g;
const isDamageRoll = (label?: string) => !!label && /damage/i.test(label);

/** A line of text with its damage numbers in red. */
function WithDamage({ text }: { text: string }) {
  return (
    <>
      {text.split(DAMAGE_TEXT).map((part, i) =>
        i % 2 ? (
          <span key={i} className="font-semibold text-danger">
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </>
  );
}

function LogLine({ e, mine, toName, dmId, extra = "" }: { e: TableEvent; mine: boolean; toName?: string; dmId: string; extra?: string }) {
  const time = new Date(e.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const privacy = e.to === "dm" ? (e.userId === dmId ? "hidden roll" : "whisper to DM") : toName ? `whisper to ${toName}` : undefined;
  // Pill tags: a roll, or a roll with damage (an attack that hit, a damage roll).
  const rolledDamage = e.rolls?.length ? e.rolls.some((r) => isDamageRoll(r.label)) : e.kind === "roll" && isDamageRoll(e.label);
  if (e.kind === "system") {
    return (
      <li className="text-center text-xs text-muted">
        <WithDamage text={e.text} />
      </li>
    );
  }
  const head = (
    <div className="flex items-baseline gap-2 text-xs">
      <span className={`font-semibold ${mine ? "text-accent" : ""}`}>{e.name}</span>
      {e.userId === dmId && <span className="text-muted">DM</span>}
      {privacy && <span className="rounded bg-surface-2 px-1 text-muted">{privacy}</span>}
      {(!!e.rolls?.length || (e.kind === "roll" && !!e.roll)) && <span className="rounded-full border border-accent/50 bg-accent/15 px-2 text-[10px] font-semibold uppercase tracking-wide text-accent">Roll</span>}
      {rolledDamage && <span className="rounded-full border border-danger/50 bg-danger/15 px-2 text-[10px] font-semibold uppercase tracking-wide text-danger">Damage</span>}
      <span className="ml-auto text-muted">{time}</span>
    </div>
  );
  if (e.rolls?.length) {
    return (
      <li className={`rounded-lg border p-2 ${privacy ? "border-dashed border-border" : "border-border"} bg-surface-2/40 ${extra}`}>
        {head}
        <p className="mt-1 whitespace-pre-wrap break-words text-sm">
          <WithDamage text={e.text} />
        </p>
        <ul className="mt-1 flex flex-wrap gap-1">
          {e.rolls.map((r, i) => (
            <li key={i} title={r.roll.terms.map((t) => (t.sides ? `${t.label} [${t.rolls.map((v, j) => (t.kept[j] === false ? `(${v})` : v)).join(", ")}]` : `${t.sign < 0 ? "−" : "+"}${t.value}`)).join(" ")} className="rounded-md bg-surface-2 px-1.5 py-0.5 text-xs">
              <span className="text-muted">{r.label}</span>{" "}
              <span className={`font-semibold ${isDamageRoll(r.label) || r.roll.natural === 1 ? "text-danger" : r.roll.natural === 20 ? "text-success" : ""}`}>{r.roll.total}</span>
            </li>
          ))}
        </ul>
      </li>
    );
  }
  if (e.kind === "roll" && e.roll) {
    const r = e.roll;
    return (
      <li className={`rounded-lg border p-2 ${privacy ? "border-dashed border-border" : "border-border"} bg-surface-2/40 ${extra}`}>
        {head}
        <div className="mt-1 flex items-center gap-3">
          <span className={`font-display text-2xl font-bold ${isDamageRoll(e.label) || r.natural === 1 ? "text-danger" : r.natural === 20 ? "text-success" : ""}`}>{r.total}</span>
          <div className="min-w-0 text-xs">
            <div className="font-semibold">
              {e.label ? `${e.label} · ` : ""}
              {r.expr}
              {r.natural === 20 && <span className="text-success"> · natural 20</span>}
              {r.natural === 1 && <span className="text-danger"> · natural 1</span>}
            </div>
            <div className="truncate text-muted" title={e.text}>{e.text}</div>
          </div>
        </div>
      </li>
    );
  }
  return (
    <li className={`${privacy ? "rounded-lg border border-dashed border-border p-2" : ""} ${extra}`}>
      {head}
      <p className="whitespace-pre-wrap break-words text-sm">{e.text}</p>
    </li>
  );
}

function DiceToggle() {
  const [on, set] = useDiceSetting();
  return (
    <label className="flex items-center gap-2 text-xs text-muted">
      <input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} />
      Show dice rolling on screen (everyone&apos;s rolls)
    </label>
  );
}

/** The DM sets the level new characters start at (SRD: build level 1, then gain each level). */
function StartLevelSetting({ campaign, onChange }: { campaign: CampaignView; onChange: () => void }) {
  const [level, setLevel] = useState(campaign.startLevel);
  const [extraGold, setExtraGold] = useState(campaign.extraGold);
  const [message, setMessage] = useState<{ ok: boolean; text: string }>();
  const [pending, start] = useTransition();
  const money = extraMoney(level);
  const changed = level !== campaign.startLevel || (!!money && extraGold !== campaign.extraGold);
  return (
    <section className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-3 text-sm">
      <h2 className="font-display text-lg font-semibold">New characters</h2>
      <label className="flex flex-wrap items-center gap-2">
        Start at
        <select value={level} onChange={(e) => setLevel(Number(e.target.value))} className={`${inputBase} w-auto py-1`}>
          {Array.from({ length: 20 }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>Level {n}</option>
          ))}
        </select>
      </label>
      {money && (
        <label className="flex items-center gap-2 text-xs">
          <input type="checkbox" checked={extraGold} onChange={(e) => setExtraGold(e.target.checked)} />
          Extra starting money: {money.label}
        </label>
      )}
      <p className="text-xs text-muted">Players get a link to make a character at this level. Characters already at the table don&apos;t change.</p>
      <button
        disabled={pending || !changed}
        className={`${button} self-start`}
        onClick={() =>
          start(async () => {
            const r = await setCampaignStart(campaign.id, level, extraGold);
            setMessage(r.ok ? { ok: true, text: "Saved." } : { ok: false, text: r.error });
            onChange();
          })
        }
      >
        Save
      </button>
      {message && <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-success" : "text-danger"}>{message.text}</p>}
    </section>
  );
}
