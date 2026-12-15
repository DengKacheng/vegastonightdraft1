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
import heroUrl from "./assets/ff55d2752b9ad88f-image_20261214_221507.webp";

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
    <div data-safe-area-inset-root style={{ boxSizing: "border-box", paddingTop: "var
