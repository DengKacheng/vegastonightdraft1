import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  Clock,
  Heart,
  Mail,
  MapPin,
  Music,
  Search,
  Sparkles,
  Ticket,
  UtensilsCrossed,
  X,
} from "lucide-react";
import heroUrl from "container:///mnt/data/src/assets/ff55d2752b9ad88f-image_20261214_221507.webp";

type EventItem = {
  id: string;
  title: string;
  time: string;
  location: string;
  tags: string[];
  blurb: string;
  kind: "food" | "party" | "show";
};

const EVENTS: EventItem[] = [
  { id: "taco", title: "Free Taco Night on Campus", time: "6:00 PM – 8:00 PM", location: "UNLV Student Union", tags: ["Free Food", "UNLV", "Free Entry"], blurb: "Tacos, music, and a first-week welcome on the lawn.", kind: "food" },
  { id: "rooftop", title: "Rooftop Sunset Party", time: "8:00 PM – 11:00 PM", location: "Downtown Rooftop", tags: ["Party", "21+"], blurb: "Golden-hour views, a live DJ, and the Strip lighting up.", kind: "party" },
  { id: "cirque", title: "Neon Cirque Preview", time: "7:30 PM – 9:00 PM", location: "Strip Theatre", tags: ["Show"], blurb: "A first look at the new aerial act before opening weekend.", kind: "show" },
  { id: "pizza", title: "Free Pizza & Study Break", time: "5:00 PM – 7:00 PM", location: "UNLV Library Lawn", tags: ["Free Food", "UNLV", "Free Entry"], blurb: "Slices, cold drinks, and a low-key break before finals week.", kind: "food" },
  { id: "dj", title: "DJ Night: Downtown Beats", time: "9:00 PM – 1:00 AM", location: "Fremont East", tags: ["Party", "Free Entry"], blurb: "Three local DJs, an open dance floor, and late-night eats nearby.", kind: "party" },
  { id: "comedy", title: "Late Night Comedy Showcase", time: "8:30 PM – 10:00 PM", location: "Arts District", tags: ["Show", "Free Entry"], blurb: "Six comics, one host, and a room built for a Friday laugh.", kind: "show" },
];

const CHIPS = ["All", "Free Food", "Free Entry", "UNLV", "Party", "Show"];
const QUICK_PILLS = ["All", "Free Food", "Free Entry", "UNLV", "Party", "Show", "21+"];
const CATEGORIES = ["All", "Free Food", "Party", "Show", "UNLV", "21+"];

const CALENDAR_EVENTS: Record<number, { time: string; title: string; place: string }[]> = {
  14: [
    { time: "6:00 PM", title: "Free Taco Night on Campus", place: "UNLV Student Union" },
    { time: "7:30 PM", title: "Neon Cirque Preview", place: "Strip Theatre" },
    { time: "8:00 PM", title: "Rooftop Sunset Party", place: "Downtown Rooftop" },
  ],
  15: [
    { time: "5:00 PM", title: "Free Pizza & Study Break", place: "UNLV Library Lawn" },
    { time: "7:00 PM", title: "Open Mic at the Arts District", place: "Arts District" },
  ],
  16: [{ time: "6:30 PM", title: "UNLV Winter Market", place: "Student Union" }],
  17: [{ time: "7:00 PM", title: "Free Movie Night Under the Stars", place: "Downtown" }],
  18: [{ time: "8:00 PM", title: "Friday Night Food Trucks", place: "Fremont East" }],
  19: [
    { time: "9:00 PM", title: "DJ Night: Downtown Beats", place: "Fremont East" },
    { time: "8:30 PM", title: "Late Night Comedy Showcase", place: "Arts District" },
  ],
  20: [{ time: "4:00 PM", title: "Sunday Makers Market", place: "Arts District" }],
};

async function callApi(action: string, args: Record<string, unknown>) {
  const res = await fetch("actions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action, args }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error) throw new Error(json.error || `Request failed (${res.status})`);
  return json.data;
}

function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export default function App() {
  const [query, setQuery] = useState("");
  const [dateChoice, setDateChoice] = useState("Tonight");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [recordIds, setRecordIds] = useState<Record<string, string>>({});
  const [saveNotice, setSaveNotice] = useState("");
  const [selectedDay, setSelectedDay] = useState(14);
  const [email, setEmail] = useState("");
  const [signupBusy, setSignupBusy] = useState(false);
  const [signupOk, setSignupOk] = useState("");
  const [signupError, setSignupError] = useState("");
  const [loadError, setLoadError] = useState("");
  const savedRef = useRef<string[]>([]);

  useEffect(() => {
    savedRef.current = savedIds;
  }, [savedIds]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const data = await callApi("records.list", { collection: "tonightvegas_saved" });
        if (!alive) return;
        const records = (data?.records ?? []) as { id: string; value: { eventId?: string } }[];
        const ids: string[] = [];
        const map: Record<string, string> = {};
        for (const r of records) {
          if (r.value?.eventId && EVENTS.some((e) => e.id === r.value.eventId)) {
            ids.push(r.value.eventId);
            map[r.value.eventId] = r.id;
          }
        }
        setSavedIds(ids);
        setRecordIds(map);
      } catch {
        if (alive) setLoadError("Saved picks could not be loaded. Hearts still work for this visit.");
      }
    })();
    return () => { alive = false; };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EVENTS.filter((e) => {
      const matchesQuery = !q || `${e.title} ${e.location} ${e.tags.join(" ")}`.toLowerCase().includes(q);
      const matchesCategory = selectedTags.length === 0 || e.tags.some((t) => selectedTags.includes(t));
      return matchesQuery && matchesCategory;
    });
  }, [query, selectedTags]);

  function toggleTag(tag: string) {
    if (tag === "All") {
      setSelectedTags([]);
      return;
    }
    setSelectedTags((prev) => prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]);
  }

  function clearFilters() {
    setSelectedTags([]);
  }

  const savedEvents = EVENTS.filter((e) => savedIds.includes(e.id));

  async function toggleSave(ev: EventItem) {
    const isSaved = savedIds.includes(ev.id);
    const next = isSaved ? savedIds.filter((id) => id !== ev.id) : [...savedIds, ev.id];
    setSavedIds(next);
    setSaveNotice("");
    try {
      if (isSaved) {
        const rid = recordIds[ev.id];
        if (rid) {
          await callApi("records.delete", { collection: "tonightvegas_saved", id: rid });
          setRecordIds((prev) => {
            const copy = { ...prev };
            delete copy[ev.id];
            return copy;
          });
        }
      } else {
        const created = await callApi("records.create", {
          collection: "tonightvegas_saved",
          value: { eventId: ev.id, title: ev.title },
          idempotency_key: `save-${ev.id}`,
        });
        if (created?.id) setRecordIds((prev) => ({ ...prev, [ev.id]: created.id }));
      }
    } catch {
      setSaveNotice("That change was not saved to the shared list. It still shows for this visit.");
    }
  }

  function pickDate(value: string) {
    setDateChoice(value);
    const day = value === "Tomorrow" ? 15 : value === "This Weekend" ? 19 : 14;
    setSelectedDay(day);
    scrollToId("calendar");
  }

  async function submitSignup(e: React.FormEvent) {
    e.preventDefault();
    setSignupError("");
    setSignupOk("");
    const clean = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setSignupError("Enter a valid email address.");
      return;
    }
    setSignupBusy(true);
    try {
      await callApi("records.create", {
        collection: "tonightvegas_signups",
        value: { email: clean, source: "free-food-banner" },
        idempotency_key: `signup-${clean}`,
      });
      setSignupOk(`You’re on the list — we’ll email ${clean} when free food drops.`);
      setEmail("");
    } catch (err) {
      setSignupError(err instanceof Error ? err.message : "That email could not be saved. Try again.");
    } finally {
      setSignupBusy(false);
    }
  }

  const firstDay = new Date(2026, 11, 1).getDay();
  const cells: (number | null)[] = [...Array(firstDay).fill(null), ...Array.from({ length: 31 }, (_, i) => i + 1)];
  const dayEvents = CALENDAR_EVENTS[selectedDay] ?? [];

  return (
    <div data-safe-area-inset-root style={{ boxSizing: "border-box", paddingTop: "var(--safe-area-inset-top)" }} className="min-h-screen bg-[var(--paper)] text-[var(--ink)] overflow-x-clip">
      {/* HERO */}
      <header className="relative overflow-hidden bg-[var(--red)] text-white">
        <img src={heroUrl} alt="Nighttime Las Vegas Strip skyline with the Welcome to Fabulous Las Vegas Nevada sign" className="absolute inset-0 h-full w-full border-0 object-cover object-right-top shadow-none outline-none" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/78 via-black/38 to-black/10" aria-hidden="true" />
        <nav className="relative z-20 mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 pt-5 sm:px-6 lg:px-8" aria-label="Main">
          <button onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} className="text-left text-[22px] font-black tracking-tight">
            Tonight<span className="text-[var(--red)]">Vegas</span>
          </button>
          <div className="hidden items-center gap-7 text-sm font-semibold md:flex">
            <button onClick={() => scrollToId("tonight")} className="hover:text-[var(--red)]">Tonight</button>
            <button onClick={() => scrollToId("calendar")} className="hover:text-[var(--red)]">This Week</button>
            <button onClick={() => { setSelectedTags(["Free Food"]); scrollToId("tonight"); }} className="hover:text-[var(--red)]">Free Food</button>
            <button onClick={() => scrollToId("calendar")} className="hover:text-[var(--red)]">Calendar</button>
          </div>
          <button onClick={() => scrollToId("saved")} className="rounded-full bg-white px-4 py-2 text-sm font-bold text-[var(--ink)] shadow-lg hover:bg-[var(--cream)]">
            Saved Picks · {savedIds.length}
          </button>
        </nav>

        <div className="relative z-10 mx-auto max-w-7xl px-4 pb-8 pt-10 sm:px-6 sm:pt-14 lg:px-8 lg:pb-10">
          <div className="max-w-[620px]">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-[var(--red)] px-3 py-1 text-xs font-extrabold uppercase tracking-widest">Las Vegas · Tonight</p>
            <h1 className="hero-title text-[clamp(3.4rem,9vw,6.8rem)]">What&apos;s happening in Vegas tonight?</h1>
            <p className="mt-5 max-w-[520px] text-base font-medium text-white/90 sm:text-lg">Find free food, parties, shows, and UNLV events — all in one place.</p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button onClick={() => scrollToId("tonight")} className="inline-flex min-h-[48px] items-center justify-center rounded-full border-2 border-[#0A0A0F] bg-[var(--red)] px-6 py-3 text-sm font-extrabold tracking-[0.02em] text-white shadow-[0_10px_25px_rgba(0,0,0,0.35)] transition hover:bg-[var(--red-dark)]">Explore Tonight</button>
              <button onClick={() => scrollToId("calendar")} className="inline-flex min-h-[48px] items-center justify-center rounded-full border-2 border-white bg-white/15 px-6 py-3 text-sm font-extrabold tracking-[0.02em] text-white shadow-[0_10px_25px_rgba(0,0,0,0.35)] backdrop-blur-sm transition hover:bg-white/25">View Calendar</button>
            </div>
          </div>

          <form onSubmit={(e) => { e.preventDefault(); scrollToId("tonight"); }} className="relative z-20 mt-8 flex max-w-4xl flex-col gap-2 rounded-[1.75rem] border-2 border-[#0A0A0F] bg-[#FAFAFA] p-2 text-[var(--ink)] shadow-[0_28px_60px_rgba(0,0,0,.55),0_10px_24px_rgba(0,0,0,.35)] sm:flex-row sm:items-center sm:rounded-full" aria-label="Search events">
            <label className="flex min-w-0 flex-1 items-center gap-2 px-3 py-2">
              <Search className="h-5 w-5 shrink-0 text-[var(--red)]" aria-hidden="true" />
              <span className="sr-only">Search events</span>
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search events, places, or tags…" className="w-full min-w-0 bg-transparent text-sm font-semibold outline-none placeholder:text-zinc-500" />
            </label>
            <label className="border-t border-[#0A0A0F]/15 px-3 py-2 sm:border-l sm:border-t-0">
              <span className="sr-only">Choose a date</span>
              <select value={dateChoice} onChange={(e) => pickDate(e.target.value)} className="w-full cursor-pointer bg-transparent text-sm font-bold outline-none sm:w-[150px]">
                <option>Tonight</option><option>Tomorrow</option><option>This Weekend</option>
              </select>
            </label>
            <label className="border-t border-[#0A0A0F]/15 px-3 py-2 sm:border-l sm:border-t-0">
              <span className="sr-only">Choose a category</span>
              <select value={selectedTags.length === 1 ? selectedTags[0] : "All"} onChange={(e) => { const v = e.target.value; setSelectedTags(v === "All" ? [] : [v]); }} className="w-full cursor-pointer bg-transparent text-sm font-bold outline-none sm:w-[140px]">
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
            <button type="submit" className="rounded-full border-2 border-[#0A0A0F] bg-[var(--ink)] px-5 py-3 text-sm font-bold text-white shadow-[0_6px_16px_rgba(0,0,0,.35)] hover:bg-black">Search</button>
          </form>
        </div>
        <section aria-label="Trending tonight" className="relative z-10 -mt-10 bg-[#0A0A0F] text-white shadow-[0_20px_45px_rgba(0,0,0,.45)]">
          <div className="mx-auto max-w-7xl px-4 pb-5 pt-10 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
              <p className="shrink-0 text-xs font-black uppercase tracking-[0.22em] text-[var(--red)]">Trending Tonight</p>
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold text-white/95" aria-label="Trending items">
                <span className="[overflow-wrap:anywhere]">🔥 Free Pizza @ UNLV Student Union • 7pm</span>
                <span aria-hidden="true" className="text-white/40">•</span>
                <span className="[overflow-wrap:anywhere]">🎶 Live DJ @ Fremont • 9pm</span>
                <span aria-hidden="true" className="text-white/40">•</span>
                <span className="[overflow-wrap:anywhere]">🎤 Open Mic @ Downtown • 8pm</span>
                <span aria-hidden="true" className="text-white/40">•</span>
                <span className="[overflow-wrap:anywhere]">🍕 Free Food - 12 spots</span>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 text-sm font-bold" aria-label="Tonight at a glance">
                <span>24 Events Tonight</span>
                <span aria-hidden="true" className="text-white/30">|</span>
                <span>12 Free</span>
                <span aria-hidden="true" className="text-white/30">|</span>
                <span>8 Near UNLV</span>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2 border-t border-white/15 pt-4" role="group" aria-label="Quick filters">
              {QUICK_PILLS.map((pill) => {
                const isActive = pill === "All" ? selectedTags.length === 0 : selectedTags.includes(pill);
                return (
                  <button key={pill} onClick={() => { toggleTag(pill); scrollToId("tonight"); }} aria-pressed={isActive} className={`rounded-full border-2 px-4 py-1.5 text-sm font-bold transition ${isActive ? "border-[#0A0A0F] bg-[var(--red)] text-white" : "border-white/60 bg-transparent text-white hover:bg-white/10"}`}>{pill}</button>
                );
              })}
            </div>
          </div>
        </section>
      </header>
      <div aria-hidden="true" className="h-10 bg-[var(--red)] sm:h-12" style={{ clipPath: "polygon(0 0, 100% 0, 100% 30%, 0 100%)" }} />

      <main>
        {/* TONIGHT'S PICKS */}
        <section id="tonight" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm font-extrabold uppercase tracking-widest text-[var(--red)]">Start here</p>
              <h2 className="font-display text-5xl leading-none sm:text-6xl">Tonight&apos;s Picks</h2>
            </div>
            <p className="max-w-sm text-sm leading-6 text-[var(--muted)]">Tap a heart to add a pick to the shared saved list below. Use the chips to narrow the night.</p>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-2" role="group" aria-label="Filter events">
            {CHIPS.map((chip) => {
              const isActive = chip === "All" ? selectedTags.length === 0 : selectedTags.includes(chip);
              return (
                <button key={chip} onClick={() => toggleTag(chip)} aria-pressed={isActive} className={`rounded-full border-2 px-4 py-2 text-sm font-bold transition ${isActive ? "border-[#0A0A0F] bg-[var(--red)] text-white" : "border-zinc-200 bg-white text-[var(--ink)] hover:border-[var(--ink)]"}`}>{chip}</button>
              );
            })}
            <span className="ml-1 text-sm font-semibold text-[var(--muted)]" aria-live="polite">Showing {filtered.length} {filtered.length === 1 ? "event" : "events"}</span>
            {selectedTags.length > 0 && (
              <button onClick={clearFilters} className="text-sm font-bold text-[var(--red)] underline underline-offset-2 hover:text-[var(--red-dark)]">Clear filters</button>
            )}
          </div>

          {saveNotice && <p role="status" className="mt-4 rounded-xl bg-[var(--cream)] px-4 py-3 text-sm font-semibold text-[var(--red-dark)]">{saveNotice}</p>}
          {loadError && <p role="status" className="mt-4 rounded-xl bg-zinc-100 px-4 py-3 text-sm font-semibold text-zinc-700">{loadError}</p>}

          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((ev) => {
              const saved = savedIds.includes(ev.id);
              return (
                <article key={ev.id} className="overflow-hidden rounded-3xl border border-[var(--line)] bg-white shadow-[0_18px_45px_rgba(10,10,15,.10)]">
                  <div className={`flex h-44 items-end justify-between p-4 text-white ${ev.kind === "food" ? "bg-gradient-to-br from-[#FF1E1E] to-[#7A0A0A]" : ev.kind === "party" ? "bg-gradient-to-br from-[#2A0A4A] to-[#FF1E1E]" : "bg-gradient-to-br from-[#0A0A0F] to-[#3B3B4D]"}`}>
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20">
                      {ev.kind === "food" ? <UtensilsCrossed className="h-6 w-6" /> : ev.kind === "party" ? <Music className="h-6 w-6" /> : <Ticket className="h-6 w-6" />}
                    </div>
                    <span className="rounded-full bg-white px-3 py-1 text-xs font-extrabold text-[var(--ink)]">{ev.tags[0]}</span>
                  </div>
                  <div className="p-5">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-xl font-extrabold leading-tight [overflow-wrap:anywhere]">{ev.title}</h3>
                      <button onClick={() => toggleSave(ev)} aria-label={`${saved ? "Remove" : "Save"} ${ev.title}`} aria-pressed={saved} className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition ${saved ? "border-[var(--red)] bg-[var(--red)] text-white" : "border-zinc-200 text-zinc-500 hover:border-[var(--red)] hover:text-[var(--red)]"}`}>
                        <Heart className="h-5 w-5" fill={saved ? "currentColor" : "none"} />
                      </button>
                    </div>
                    <p className="mt-3 text-sm leading-6 text-[var(--muted)] [overflow-wrap:anywhere]">{ev.blurb}</p>
                    <p className="mt-4 flex items-center gap-2 text-sm font-semibold"><Clock className="h-4 w-4 text-[var(--red)]" />{ev.time}</p>
                    <p className="mt-1 flex items-center gap-2 text-sm font-semibold"><MapPin className="h-4 w-4 text-[var(--red)]" />{ev.location}</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {ev.tags.map((t) => <span key={t} className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-bold">{t}</span>)}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          {filtered.length === 0 && <p className="mt-8 rounded-2xl bg-zinc-50 px-4 py-6 text-center font-semibold">No picks match those filters.</p>}
        </section>

        {/* SAVED + CALENDAR */}
        <section id="calendar" className="bg-[#F7F7F9] py-12 lg:py-16">
          <div className="mx-auto grid max-w-7xl gap-6 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
            <article id="saved" className="rounded-3xl border border-[var(--line)] bg-white p-6 shadow-[0_18px_45px_rgba(10,10,15,.08)] sm:p-8">
              <div className="flex items-center gap-2 text-[var(--red)]"><Sparkles className="h-5 w-5" /><span className="text-xs font-extrabold uppercase tracking-widest">Your night, together</span></div>
              <h2 className="font-display mt-2 text-4xl leading-none sm:text-5xl">Your saved picks</h2>
              <p className="mt-3 text-sm leading-6 text-[var(--muted)]">Saved picks are shared with everyone who opens this link. {savedIds.length} {savedIds.length === 1 ? "pick" : "picks"} saved.</p>
              <div className="mt-6 space-y-3">
                {savedEvents.length === 0 && <p className="rounded-2xl bg-zinc-50 px-4 py-5 text-sm font-semibold">Tap a heart to save a pick.</p>}
                {savedEvents.map((ev) => (
                  <div key={ev.id} className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-100 bg-white p-4 shadow-sm">
                    <div className="min-w-0">
                      <p className="font-bold [overflow-wrap:anywhere]">{ev.title}</p>
                      <p className="mt-1 text-sm text-[var(--muted)]">{ev.time} · {ev.location}</p>
                    </div>
                    <button onClick={() => toggleSave(ev)} aria-label={`Remove ${ev.title} from saved picks`} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-100 hover:bg-[var(--cream)] hover:text-[var(--red)]"><X className="h-4 w-4" /></button>
                  </div>
                ))}
              </div>
              <button onClick={() => scrollToId("tonight")} className="mt-6 inline-flex items-center gap-2 font-bold text-[var(--red)]">Find more picks <ArrowRight className="h-4 w-4" /></button>
            </article>

            <article className="rounded-3xl border border-[var(--line)] bg-white p-6 shadow-[0_18px_45px_rgba(10,10,15,.08)] sm:p-8">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-[var(--red)]"><CalendarDays className="h-4 w-4" /> Mini calendar</p>
                  <h2 className="font-display mt-2 text-4xl leading-none sm:text-5xl">December 2026</h2>
                </div>
                <span className="rounded-full bg-[var(--ink)] px-3 py-1 text-sm font-bold text-white">Dec {selectedDay}</span>
              </div>
              <div className="mt-6 grid grid-cols-7 gap-1 text-center text-xs font-bold text-zinc-500">
                {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => <div key={d} className="py-2">{d}</div>)}
                {cells.map((day, i) => day === null ? <div key={`blank-${i}`} /> : (
                  <button key={day} onClick={() => setSelectedDay(day)} aria-pressed={selectedDay === day} className={`aspect-square rounded-xl text-sm font-bold transition ${selectedDay === day ? "bg-[var(--red)] text-white shadow-lg" : "hover:bg-[var(--cream)]"}`}>{day}</button>
                ))}
              </div>
              <div className="mt-6 border-t pt-5">
                <h3 className="font-extrabold">Events on December {selectedDay}</h3>
                <div className="mt-3 space-y-3">
                  {dayEvents.length === 0 && <p className="text-sm font-semibold text-[var(--muted)]">No listed events for this day.</p>}
                  {dayEvents.map((item) => (
                    <div key={item.title} className="flex gap-3 rounded-2xl bg-zinc-50 p-3">
                      <span className="shrink-0 rounded-xl bg-white px-2 py-1 text-xs font-extrabold text-[var(--red)]">{item.time}</span>
                      <div className="min-w-0"><p className="font-bold [overflow-wrap:anywhere]">{item.title}</p><p className="text-sm text-[var(--muted)]">{item.place}</p></div>
                    </div>
                  ))}
                </div>
              </div>
            </article>
          </div>
        </section>

        {/* EMAIL BANNER */}
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="overflow-hidden rounded-[2rem] bg-[var(--red)] px-6 py-10 text-white shadow-[0_25px_60px_rgba(255,30,30,.30)] sm:px-10 lg:px-14">
            <div className="grid items-center gap-8 lg:grid-cols-[1.2fr_1fr]">
              <div>
                <h2 className="font-display text-5xl leading-[.9] sm:text-6xl">Never miss free food again</h2>
                <p className="mt-3 max-w-xl font-medium text-white/90">Get the week&apos;s free food, parties, and UNLV events in one short email.</p>
              </div>
              <form onSubmit={submitSignup} className="w-full">
                <label htmlFor="signup-email" className="text-sm font-bold">Email address</label>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                  <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full bg-white px-4 py-3 text-[var(--ink)]">
                    <Mail className="h-5 w-5 shrink-0 text-[var(--red)]" />
                    <input id="signup-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="w-full min-w-0 bg-transparent text-sm font-semibold outline-none" />
                  </div>
                  <button type="submit" disabled={signupBusy} className="rounded-full bg-[var(--ink)] px-6 py-3 text-sm font-extrabold text-white disabled:opacity-60">{signupBusy ? "Saving…" : "Sign Up"}</button>
                </div>
                {signupOk && <p role="status" className="mt-3 rounded-xl bg-white/15 px-3 py-2 text-sm font-semibold [overflow-wrap:anywhere]">{signupOk}</p>}
                {signupError && <p role="alert" className="mt-3 rounded-xl bg-black/25 px-3 py-2 text-sm font-semibold">{signupError}</p>}
              </form>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[var(--ink)] text-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-3 lg:px-8">
          <div>
            <p className="text-2xl font-black">Tonight<span className="text-[var(--red)]">Vegas</span></p>
            <p className="mt-3 max-w-xs text-sm leading-6 text-zinc-400">Free food, parties, shows, and UNLV events — all in one place.</p>
          </div>
          <nav aria-label="Explore">
            <h2 className="text-sm font-extrabold uppercase tracking-widest">Explore</h2>
            <div className="mt-4 flex flex-col items-start gap-2 text-sm text-zinc-300">
              <button onClick={() => scrollToId("tonight")} className="hover:text-white">Tonight</button>
              <button onClick={() => scrollToId("calendar")} className="hover:text-white">This Week</button>
              <button onClick={() => { setSelectedTags(["Free Food"]); scrollToId("tonight"); }} className="hover:text-white">Free Food</button>
              <button onClick={() => scrollToId("calendar")} className="hover:text-white">Calendar</button>
            </div>
          </nav>
          <div>
            <h2 className="text-sm font-extrabold uppercase tracking-widest">About</h2>
            <p className="mt-4 text-sm leading-6 text-zinc-400">A front page for what&apos;s happening around Las Vegas and UNLV tonight.</p>
            <div className="mt-4 flex gap-2">
              {["Instagram", "TikTok", "X"].map((s) => <span key={s} className="rounded-full border border-zinc-700 px-3 py-1 text-xs font-bold">{s}</span>)}
            </div>
          </div>
        </div>
        <div className="border-t border-white/10 py-5 text-center text-xs text-zinc-500">© 2026 TonightVegas</div>
      </footer>
    </div>
  );
}
