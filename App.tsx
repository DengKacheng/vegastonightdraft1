import { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase =
  import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY
    ? createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY)
    : null;

type DbEvent = {
  id: string;
  title: string;
  organizer?: string | null;
  description?: string | null;
  start_time: string;
  runtime?: string | null;
  venue_name?: string | null;
  sub_market?: string | null;
  has_free_food?: boolean | null;
  food_type?: string | null;
  cost?: string | null;
  event_type?: string | null;
  audience_type?: string | null;
  registration_requirement?: string | null;
  is_weekend?: boolean | null;
  is_evening?: boolean | null;
  source_url?: string | null;
};

const VEGAS = "America/Los_Angeles";
const dayKey = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: VEGAS, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
const fmtDay = (d: Date) =>
  new Intl.DateTimeFormat("en-US", { timeZone: VEGAS, weekday: "short", month: "short", day: "numeric" }).format(d);
const fmtShort = (d: Date) =>
  new Intl.DateTimeFormat("en-US", { timeZone: VEGAS, month: "short", day: "numeric" }).format(d);
const fmtTime = (d: Date) =>
  new Intl.DateTimeFormat("en-US", { timeZone: VEGAS, hour: "numeric", minute: "2-digit" }).format(d);

function endDate(e: DbEvent) {
  const start = new Date(e.start_time);
  let mins = 60;
  const m = (e.runtime || "").match(/(?:(\d+)\s*hr)?\s*(?:(\d+)\s*min)?/);
  if (m && (m[1] || m[2])) mins = Number(m[1] || 0) * 60 + Number(m[2] || 0);
  return new Date(start.getTime() + mins * 60000);
}

function areaLabel(e: DbEvent) {
  const venue = (e.venue_name || "").toLowerCase();
  if (venue.includes("online") || venue.includes("virtual") || venue.includes("zoom")) return "Online";
  const area = (e.sub_market || "").trim();
  if (!area || area === "SU" || area.length <= 3) return "On Campus";
  return area;
}

function chipsFor(e: DbEvent) {
  const chips: string[] = [];
  if (e.has_free_food) chips.push("Free Food");
  if (e.registration_requirement) chips.push(e.registration_requirement);
  if (e.cost) chips.push(e.cost);
  if (e.event_type) chips.push(e.event_type);
  chips.push(areaLabel(e));
  return [...new Set(chips)];
}

const FILTERS: Record<string, (e: DbEvent) => boolean> = {
  "Free Food": (e) => !!e.has_free_food,
  "Drop-In": (e) => e.registration_requirement === "Drop-in",
  RSVP: (e) => e.registration_requirement === "RSVP",
  Evening: (e) => !!e.is_evening,
  Weekend: (e) => !!e.is_weekend,
  Free: (e) => (e.cost || "").toLowerCase() === "free",
  "On Campus": (e) => areaLabel(e) === "On Campus",
  Online: (e) => areaLabel(e) === "Online",
  Meeting: (e) => e.event_type === "Meeting",
  Social: (e) => e.event_type === "Social",
  Workshop: (e) => e.event_type === "Workshop",
  Service: (e) => e.event_type === "Service",
  Speaker: (e) => e.event_type === "Speaker",
  Performance: (e) => e.event_type === "Performance",
  Sports: (e) => e.event_type === "Sports",
  Fundraiser: (e) => e.event_type === "Fundraiser",
};
const BUBBLES = ["Free Food", "Drop-In", "Evening", "Weekend", "Free"];
const MORE = Object.keys(FILTERS).filter((f) => !BUBBLES.includes(f));

export default function App() {
  const [events, setEvents] = useState<DbEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [active, setActive] = useState<string[]>([]);
  const [moreOpen, setMoreOpen] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [openEvent, setOpenEvent] = useState<DbEvent | null>(null);
  const [calMonth, setCalMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [saved, setSaved] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem("tv-saved") || "[]"); } catch { return []; }
  });

  useEffect(() => { localStorage.setItem("tv-saved", JSON.stringify(saved)); }, [saved]);

  useEffect(() => {
    if (!supabase) { setError("Supabase is not configured."); setLoading(false); return; }
    supabase.from("events").select("*").order("start_time", { ascending: true })
      .then(({ data, error }) => {
        if (error) setError("Could not load events. Please try again soon.");
        else {
          const rows = (data || []) as DbEvent[];
          setEvents(rows);
          const first = rows.find((e) => endDate(e) > new Date());
          if (first) {
            const d = new Date(first.start_time);
            const now = new Date();
            const hasThisMonth = rows.some((e) => {
              const t = new Date(e.start_time);
              return endDate(e) > now && t.getMonth() === now.getMonth() && t.getFullYear() === now.getFullYear();
            });
            if (!hasThisMonth) setCalMonth(new Date(d.getFullYear(), d.getMonth(), 1));
          }
        }
        setLoading(false);
      });
  }, []);

  const upcoming = useMemo(
    () => events.filter((e) => endDate(e) > new Date()).sort((a, b) => +new Date(a.start_time) - +new Date(b.start_time)),
    [events]
  );
  const todayKey = dayKey(new Date());
  const tonight = upcoming.filter((e) => dayKey(new Date(e.start_time)) === todayKey);
  const nextEvent = upcoming[0];

  const filtered = upcoming.filter((e) => {
    if (savedOnly && !saved.includes(e.id)) return false;
    if (selectedDay && dayKey(new Date(e.start_time)) !== selectedDay) return false;
    if (!active.every((f) => FILTERS[f](e))) return false;
    const q = query.trim().toLowerCase();
    if (q && !`${e.title} ${e.organizer || ""} ${e.venue_name || ""} ${e.event_type || ""}`.toLowerCase().includes(q)) return false;
    return true;
  });

  const groups = useMemo(() => {
    const map = new Map<string, DbEvent[]>();
    filtered.forEach((e) => {
      const k = dayKey(new Date(e.start_time));
      map.set(k, [...(map.get(k) || []), e]);
    });
    return [...map.entries()];
  }, [filtered]);

  const toggle = (f: string) => setActive((a) => (a.includes(f) ? a.filter((x) => x !== f) : [...a, f]));
  const clearAll = () => { setActive([]); setQuery(""); setSavedOnly(false); setSelectedDay(null); };
  const toggleSaved = (id: string) => setSaved((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const calDays = useMemo(() => {
    const y = calMonth.getFullYear(), m = calMonth.getMonth();
    const first = new Date(y, m, 1).getDay();
    const count = new Date(y, m + 1, 0).getDate();
    return [...Array(first).fill(null), ...Array.from({ length: count }, (_, i) => new Date(y, m, i + 1))];
  }, [calMonth]);
  const eventsOn = (d: Date) => upcoming.filter((e) => dayKey(new Date(e.start_time)) === dayKey(d));

  const googleCalUrl = (e: DbEvent) => {
    const f = (d: Date) => d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
    const p = new URLSearchParams({
      action: "TEMPLATE", text: e.title,
      dates: `${f(new Date(e.start_time))}/${f(endDate(e))}`,
      details: `${e.description || ""}\n\n${e.source_url || ""}`,
      location: e.venue_name || "UNLV",
    });
    return `https://calendar.google.com/calendar/render?${p}`;
  };

  return (
    <div className="min-h-screen bg-white font-sans text-zinc-950">
      {/* HERO */}
      <header className="relative overflow-hidden bg-[#c8102e] text-white">
        <img src="/hero.jpg" alt="" className="absolute inset-0 h-full w-full object-cover object-[center_35%]" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/35 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/30" />
        <div className="relative mx-auto max-w-6xl px-5 pb-32 pt-12 sm:pb-36">
          <p className="font-black tracking-[0.35em]">TONIGHT<span className="text-[#ff3355]">VEGAS</span></p>
          <h1 className="mt-8 max-w-4xl text-5xl font-black uppercase leading-[0.95] drop-shadow-lg sm:text-7xl">
            Your people<br />
            are already<br />
            meeting. <span className="text-[#ff3355]">Find them.</span>
          </h1>
          <p className="mt-6 max-w-xl rounded-xl bg-black/45 p-4 text-lg font-semibold backdrop-blur-sm">
            Free food, club meetings, workshops, and campus events in one place.
          </p>
          <div className="mt-8 flex max-w-3xl flex-col gap-3 sm:flex-row">
            <input value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder="Search events, clubs, places..."
              className="w-full rounded-full bg-white px-6 py-4 font-semibold text-zinc-950 outline-none ring-black focus:ring-4" />
            <a href="#picks" className="shrink-0 rounded-full bg-black px-7 py-4 text-center font-black text-white">Explore Events</a>
            <a href="#calendar" className="shrink-0 rounded-full bg-white/20 px-7 py-4 text-center font-black text-white ring-2 ring-white/70 backdrop-blur-sm">View Calendar</a>
          </div>
        </div>
        <div className="absolute bottom-0 left-0 h-20 w-full bg-white [clip-path:polygon(0_100%,100%_0,100%_100%)]" />
      </header>

      {/* STATS */}
      <section className="relative z-10 mx-auto -mt-10 grid max-w-6xl grid-cols-2 gap-3 px-5 lg:grid-cols-4">
        {[
          tonight.length
            ? [`${tonight.length}`, "Events Tonight"]
            : [nextEvent ? fmtShort(new Date(nextEvent.start_time)) : "—", "Next Event"],
          [`${upcoming.length}`, "Upcoming Events"],
          [`${upcoming.filter((e) => e.has_free_food).length}`, "Free Food Upcoming"],
        ].map(([n, label]) => (
          <div key={label} className="rounded-2xl bg-zinc-950 p-5 text-white shadow-lg">
            <div className="text-4xl font-black">{n}</div><div className="font-bold text-white/70">{label}</div>
          </div>
        ))}
        <button onClick={() => setSavedOnly((v) => !v)}
          className={`rounded-2xl p-5 text-left shadow-lg ${savedOnly ? "bg-[#c8102e] text-white" : "bg-zinc-950 text-white"}`}>
          <div className="text-4xl font-black">{saved.length}</div>
          <div className="font-bold text-white/70">Saved Picks {savedOnly ? "(showing)" : ""}</div>
        </button>
      </section>

      {/* COMING UP */}
      <section className="mt-10 bg-black py-4 text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-5">
          <span className="shrink-0 font-black tracking-widest text-[#ff3355]">COMING UP</span>
          {upcoming.slice(0, 3).map((e, i) => (
            <button key={e.id} onClick={() => setOpenEvent(e)}
              className={`max-w-xs truncate font-bold hover:underline ${i === 2 ? "hidden xl:block" : ""}`}>
              {fmtDay(new Date(e.start_time))} · {e.title}
            </button>
          ))}
          {!loading && upcoming.length === 0 && <span className="font-bold text-white/70">No events listed yet. Check back soon.</span>}
        </div>
      </section>

      {/* FILTERS + CARDS */}
      <main id="picks" className="mx-auto max-w-6xl px-5 py-12">
        <h2 className="text-5xl font-black uppercase">{tonight.length ? "Tonight's Picks" : "Upcoming Picks"}</h2>
        <div className="relative mt-6 flex flex-wrap items-center gap-2">
          {BUBBLES.map((f) => (
            <button key={f} onClick={() => toggle(f)}
              className={`rounded-full px-5 py-2.5 font-black ring-2 ${active.includes(f) ? "bg-[#c8102e] text-white ring-[#c8102e]" : "bg-white ring-zinc-950"}`}>{f}</button>
          ))}
          <button onClick={() => setMoreOpen((v) => !v)}
            className="rounded-full bg-zinc-950 px-5 py-2.5 font-black text-white">
            More filters{active.some((f) => MORE.includes(f)) ? ` (${active.filter((f) => MORE.includes(f)).length})` : ""} {moreOpen ? "▴" : "▾"}
          </button>
          {(active.length > 0 || selectedDay || savedOnly) && (
            <button onClick={clearAll} className="font-black text-[#c8102e] underline underline-offset-4">Clear all</button>
          )}
          {moreOpen && (
            <div className="absolute left-0 top-full z-20 mt-2 flex max-w-xl flex-wrap gap-2 rounded-2xl bg-white p-4 shadow-2xl ring-1 ring-zinc-200">
              {MORE.map((f) => (
                <button key={f} onClick={() => toggle(f)}
                  className={`rounded-full px-4 py-2 text-sm font-black ring-2 ${active.includes(f) ? "bg-[#c8102e] text-white ring-[#c8102e]" : "bg-zinc-50 ring-zinc-300"}`}>{f}</button>
              ))}
            </div>
          )}
        </div>
        {selectedDay && (
          <p className="mt-4 font-bold">Showing {fmtDay(new Date(selectedDay + "T12:00:00"))}.{" "}
            <button onClick={() => setSelectedDay(null)} className="text-[#c8102e] underline">Show all days</button></p>
        )}

        {loading && <div className="mt-10 rounded-2xl bg-zinc-50 px-4 py-10 text-center font-bold">Loading events…</div>}
        {error && <div className="mt-10 rounded-2xl bg-red-50 px-4 py-10 text-center font-bold text-red-800">{error}</div>}
        {!loading && !error && filtered.length === 0 && (
          <div className="mt-10 rounded-2xl bg-zinc-50 px-4 py-10 text-center">
            <p className="text-lg font-extrabold">{upcoming.length === 0 ? "No events listed yet" : "No events match those filters."}</p>
            {upcoming.length > 0 && <button onClick={clearAll} className="mt-3 font-black text-[#c8102e] underline">Show everything</button>}
          </div>
        )}

        {groups.map(([key, dayEvents]) => (
          <section key={key} className="mt-10">
            <h3 className="text-2xl font-black uppercase">{fmtDay(new Date(dayEvents[0].start_time))}</h3>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {dayEvents.map((e) => {
                const start = new Date(e.start_time);
                const lone = dayEvents.length === 1;
                return (
                  <article key={e.id} onClick={() => setOpenEvent(e)}
                    className={`cursor-pointer rounded-3xl p-6 shadow-sm ring-1 transition hover:-translate-y-0.5 hover:shadow-lg ${lone ? "md:col-span-2" : ""} ${e.has_free_food ? "bg-[#c8102e] text-white ring-[#c8102e]" : "bg-zinc-50 ring-zinc-200"}`}>
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-black">{fmtDay(start)} · {fmtTime(start)}{e.runtime ? ` · ${e.runtime}` : ""}</p>
                      <button aria-label="Save event" onClick={(ev) => { ev.stopPropagation(); toggleSaved(e.id); }}
                        className="text-2xl leading-none">{saved.includes(e.id) ? "♥️" : "♡"}</button>
                    </div>
                    <h4 className="mt-3 text-2xl font-black leading-tight">{e.title}</h4>
                    {e.organizer && <p className={`mt-1 font-bold ${e.has_free_food ? "text-white/80" : "text-zinc-500"}`}>{e.organizer}</p>}
                    {lone && e.description && (
                      <p className={`mt-3 line-clamp-2 max-w-3xl font-medium ${e.has_free_food ? "text-white/85" : "text-zinc-600"}`}>
                        {e.description}
                      </p>
                    )}
                    <p className="mt-3 font-semibold">📍 {e.venue_name || "UNLV"}</p>
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {chipsFor(e).map((c) => (
                        <span key={c} className={`rounded-full px-3 py-1 text-xs font-black ${e.has_free_food ? "bg-white/20" : "bg-white ring-1 ring-zinc-300"}`}>{c}</span>
                      ))}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ))}
      </main>

      {/* CALENDAR */}
      <section id="calendar" className="bg-zinc-950 py-14 text-white">
        <div className="mx-auto max-w-6xl px-5">
          <div className="flex items-center justify-between">
            <h2 className="text-4xl font-black uppercase">
              {calMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
            </h2>
            <div className="flex gap-2">
              <button className="rounded-full bg-white/10 px-4 py-2 font-black" onClick={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1))}>←</button>
              <button className="rounded-full bg-white/10 px-4 py-2 font-black" onClick={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1))}>→</button>
            </div>
          </div>
          <div className="mt-6 grid grid-cols-7 gap-1 text-center text-xs font-black text-white/50">
            {["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"].map((d) => <div key={d} className="py-2">{d}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {calDays.map((d, i) => {
              if (!d) return <div key={i} />;
              const dayEvents = eventsOn(d);
              const k = dayKey(d);
              return (
                <button key={i} onClick={() => { setSelectedDay(selectedDay === k ? null : k); document.getElementById("picks")?.scrollIntoView({ behavior: "smooth" }); }}
                  className={`min-h-20 rounded-xl p-2 text-left align-top ring-1 ${selectedDay === k ? "bg-[#c8102e] ring-[#c8102e]" : "bg-white/5 ring-white/10 hover:bg-white/10"}`}>
                  <span className="font-black">{d.getDate()}</span>
                  {dayEvents.slice(0, 2).map((e) => (
                    <span key={e.id} className={`mt-1 block truncate rounded px-1.5 py-0.5 text-[11px] font-bold ${e.has_free_food ? "bg-[#c8102e]" : "bg-white/15"}`}>
                      {fmtTime(new Date(e.start_time))} {e.title}
                    </span>
                  ))}
                  {dayEvents.length > 2 && <span className="mt-1 block text-[11px] font-bold text-white/60">+{dayEvents.length - 2} more</span>}
                </button>
              );
            })}
          </div>
          <p className="mt-4 text-sm font-semibold text-white/60">Tap a day to filter the picks above. Red notes mean free food.</p>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-zinc-200 bg-white px-6 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
          <img
            src="/std-logo.jpg"
            alt="SDT logo"
            className="h-16 w-16 shrink-0 rounded-full object-cover"
          />
          <div>
            <p className="text-sm font-semibold text-zinc-950">
              TonightVegas · UNLV events, gathered in one place.
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Built by SDT (Shaker Tinkering &amp; Design), a UNLV student
              organization. Not an official UNLV service. Event details can
              change, check the source listing before you go.
            </p>
          </div>
        </div>
      </footer>

      {/* POPUP */}
      {openEvent && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/60 sm:items-center sm:justify-center sm:p-6" onClick={() => setOpenEvent(null)}>
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white p-7 sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <p className="font-black text-[#c8102e]">
                {fmtDay(new Date(openEvent.start_time))} · {fmtTime(new Date(openEvent.start_time))}
                {openEvent.runtime ? ` · ${openEvent.runtime}` : ""}
              </p>
              <button onClick={() => setOpenEvent(null)} className="text-2xl font-black">×</button>
            </div>
            <h3 className="mt-2 text-4xl font-black leading-tight">{openEvent.title}</h3>
            {openEvent.organizer && <p className="mt-2 text-lg font-bold text-zinc-500">{openEvent.organizer}</p>}
            <p className="mt-4 font-semibold">📍 {openEvent.venue_name || "UNLV"} · {areaLabel(openEvent)}</p>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {chipsFor(openEvent).map((c) => <span key={c} className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-black">{c}</span>)}
            </div>
            {openEvent.description && <p className="mt-5 whitespace-pre-line leading-relaxed text-zinc-700">{openEvent.description}</p>}
            <div className="mt-7 flex flex-wrap gap-3">
              {openEvent.source_url && (
                <a href={openEvent.source_url} target="_blank" rel="noreferrer"
                  className="rounded-full bg-[#c8102e] px-6 py-3 font-black text-white">View on Involvement Center</a>
              )}
              <a href={googleCalUrl(openEvent)} target="_blank" rel="noreferrer"
                className="rounded-full bg-zinc-950 px-6 py-3 font-black text-white">Add to Calendar</a>
              <button onClick={() => toggleSaved(openEvent.id)}
                className="rounded-full px-6 py-3 font-black ring-2 ring-zinc-950">
                {saved.includes(openEvent.id) ? "♥️ Saved" : "♡ Save"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
