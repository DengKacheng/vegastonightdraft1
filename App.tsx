import { useEffect, useMemo, useState } from "react";
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight, Clock, Heart, Mail, MapPin, Music, Search, Sparkles, Ticket, UtensilsCrossed, X } from "lucide-react";
import { createClient } from "@supabase/supabase-js";
import heroUrl from "./assets/ff55d2752b9ad88f-image_20261214_221507.webp";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

type DbEvent = {
  id: string; title: string | null; start_time: string | null; runtime: string | null;
  venue_name: string | null; sub_market: string | null; has_free_food: boolean | null;
  source_url: string | null; cost: string | null; contact_phone: string | null;
  contact_email: string | null; registration_requirement: string | null;
  event_type: string | null; food_type: string | null; audience_type: string | null;
  is_weekend: boolean | null; is_evening: boolean | null;
};

function fakeEvent(id: string, title: string, dayOffset: number, hour: number, venue: string, type: string, freeFood: boolean, cost: string, area: string): DbEvent {
  const d = new Date(); d.setDate(d.getDate() + dayOffset); d.setHours(hour, 0, 0, 0);
  return { id, title, start_time: d.toISOString(), runtime: null, venue_name: venue, sub_market: area, has_free_food: freeFood, source_url: null, cost, contact_phone: null, contact_email: null, registration_requirement: "No RSVP", event_type: type, food_type: freeFood ? "Pizza" : null, audience_type: area === "UNLV" ? "Students" : "All Ages", is_weekend: [0,6].includes(d.getDay()), is_evening: hour >= 17 };
}
const FAKE_EVENTS: DbEvent[] = [
  fakeEvent("taco","Free Taco Night on Campus",0,18,"UNLV Student Union","Party",true,"Free","UNLV"),
  fakeEvent("rooftop","Rooftop Sunset Party",0,20,"Downtown Rooftop","Party",false,"$20","Downtown"),
  fakeEvent("cirque","Neon Cirque Preview",0,19,"Strip Theatre","Show",false,"$35","Strip"),
  fakeEvent("pizza","Free Pizza & Study Break",1,17,"UNLV Library Lawn","Social",true,"Free","UNLV"),
  fakeEvent("dj","DJ Night: Downtown Beats",2,21,"Fremont East","Party",false,"Free","Fremont"),
  fakeEvent("comedy","Late Night Comedy Showcase",2,20,"Arts District","Show",false,"Free","Arts District"),
  fakeEvent("market","UNLV Winter Market",3,16,"Student Union","Market",false,"Free","UNLV"),
  fakeEvent("movie","Free Movie Night Under the Stars",4,19,"Downtown","Show",false,"Free","Downtown"),
];

const BUBBLES = ["Free Food","Free Entry","Tonight","This Weekend","Evening","UNLV"];
const MORE_GROUPS = [
  ["event_type","Event Type"],["sub_market","Area"],["audience_type","Audience"],
  ["food_type","Food Type"],["registration_requirement","Registration"],
] as const;
type MoreKey = typeof MORE_GROUPS[number][0];
const emptyMore = (): Record<MoreKey,string[]> => ({ event_type:[], sub_market:[], audience_type:[], food_type:[], registration_requirement:[] });

function scrollToId(id:string){ document.getElementById(id)?.scrollIntoView({behavior:"smooth",block:"start"}); }
function vegasKey(iso:string){
  return new Intl.DateTimeFormat("en-CA",{timeZone:"America/Los_Angeles",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(iso));
}
function keyOf(y:number,m:number,d:number){ return `${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`; }
function fmtTime(iso:string|null){
  if(!iso) return "";
  return new Intl.DateTimeFormat("en-US",{timeZone:"America/Los_Angeles",hour:"numeric",minute:"2-digit"}).format(new Date(iso));
}
function fmtShort(iso:string|null){
  if(!iso) return "";
  return new Intl.DateTimeFormat("en-US",{timeZone:"America/Los_Angeles",hour:"numeric"}).format(new Date(iso)).replace(" ","").toLowerCase();
}
function isFree(e:DbEvent){ return /free|^\$?0(\.00)?$/i.test((e.cost??"").trim()); }

export default function App(){
  const [query,setQuery]=useState("");
  const [events,setEvents]=useState<DbEvent[]>(FAKE_EVENTS);
  const [usingReal,setUsingReal]=useState(false);
  const [bubbles,setBubbles]=useState<string[]>([]);
  const [more,setMore]=useState<Record<MoreKey,string[]>>(emptyMore());
  const [moreOpen,setMoreOpen]=useState(false);
  const [savedIds,setSavedIds]=useState<string[]>(()=>{ try{return JSON.parse(localStorage.getItem("tv-saved")||"[]");}catch{return[];} });
  const [email,setEmail]=useState(""); const [signupMsg,setSignupMsg]=useState("");
  const now=new Date();
  const [calYear,setCalYear]=useState(now.getFullYear());
  const [calMonth,setCalMonth]=useState(now.getMonth());
  const [selectedKey,setSelectedKey]=useState(vegasKey(now.toISOString()));
  const [openEvent,setOpenEvent]=useState<DbEvent|null>(null);

  useEffect(()=>{ localStorage.setItem("tv-saved",JSON.stringify(savedIds)); },[savedIds]);

  useEffect(()=>{
    if(!supabase) return;
    supabase.from("events").select("*").gte("start_time",new Date(Date.now()-6*60*60*1000).toISOString())
      .order("start_time",{ascending:true}).limit(300)
      .then(({data,error})=>{ if(!error&&data&&data.length){ setEvents(data as DbEvent[]); setUsingReal(true); } });
  },[]);

  const filtered=useMemo(()=>{
    const q=query.trim().toLowerCase(); const todayKey=vegasKey(new Date().toISOString());
    return events.filter(e=>{
      if(q&&!`${e.title??""} ${e.venue_name??""} ${e.event_type??""} ${e.sub_market??""}`.toLowerCase().includes(q)) return false;
      for(const b of bubbles){
        if(b==="Free Food"&&!e.has_free_food) return false;
        if(b==="Free Entry"&&!isFree(e)) return false;
        if(b==="This Weekend"&&!e.is_weekend) return false;
        if(b==="Evening"&&!e.is_evening) return false;
        if(b==="UNLV"&&!/unlv|student/i.test(`${e.sub_market??""} ${e.audience_type??""} ${e.venue_name??""}`)) return false;
        if(b==="Tonight"&&(!e.start_time||vegasKey(e.start_time)!==todayKey)) return false;
      }
      for(const [key] of MORE_GROUPS){
        const vals=more[key];
        if(vals.length&&!vals.includes((e[key] as string)??"")) return false;
      }
      return true;
    });
  },[events,query,bubbles,more]);

  const moreCount=Object.values(more).flat().length;
  const optionsFor=(key:MoreKey)=>[...new Set(events.map(e=>e[key]).filter(Boolean) as string[])].sort();
  const toggleBubble=(b:string)=>setBubbles(p=>p.includes(b)?p.filter(x=>x!==b):[...p,b]);
  const clearAll=()=>{ setBubbles([]); setMore(emptyMore()); };
  const toggleSave=(id:string)=>setSavedIds(p=>p.includes(id)?p.filter(x=>x!==id):[...p,id]);
  const savedEvents=events.filter(e=>savedIds.includes(e.id));

  const todayKey=vegasKey(new Date().toISOString());
  const tonightEvents=events.filter(e=>e.start_time&&vegasKey(e.start_time)===todayKey);
  const stats=usingReal?{
    total:tonightEvents.length,
    free:tonightEvents.filter(isFree).length,
    unlv:tonightEvents.filter(e=>/unlv|student/i.test(`${e.sub_market??""} ${e.venue_name??""}`)).length,
  }:{total:24,free:12,unlv:8};
  const trending=(usingReal?tonightEvents:events).slice(0,4);

  const eventsByDay=useMemo(()=>{
    const map=new Map<string,DbEvent[]>();
    for(const e of filtered){ if(!e.start_time) continue; const k=vegasKey(e.start_time); map.set(k,[...(map.get(k)??[]),e]); }
    for(const list of map.values()) list.sort((a,b)=>+new Date(a.start_time!)-+new Date(b.start_time!));
    return map;
  },[filtered]);

  const firstDay=new Date(calYear,calMonth,1).getDay();
  const daysInMonth=new Date(calYear,calMonth+1,0).getDate();
  const cells:(number|null)[]=[...Array(firstDay).fill(null),...Array.from({length:daysInMonth},(_,i)=>i+1)];
  const monthLabel=new Date(calYear,calMonth,1).toLocaleDateString("en-US",{month:"long",year:"numeric"});
  const moveMonth=(dir:number)=>{ const d=new Date(calYear,calMonth+dir,1); setCalYear(d.getFullYear()); setCalMonth(d.getMonth()); };
  const goToday=()=>{ const d=new Date(); setCalYear(d.getFullYear()); setCalMonth(d.getMonth()); setSelectedKey(todayKey); };
  const selectedEvents=eventsByDay.get(selectedKey)??[];
  const selectedLabel=new Date(selectedKey+"T12:00:00").toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric"});

  async function submitSignup(ev:React.FormEvent){
    ev.preventDefault();
    const clean=email.trim().toLowerCase();
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)){ setSignupMsg("Enter a valid email address."); return; }
    if(supabase){ const {error}=await supabase.from("signups").insert({email:clean,source:"free-food-banner"}); if(error&&!error.message.toLowerCase().includes("duplicate")){ setSignupMsg("Could not save that email. Try again."); return; } }
    setSignupMsg(`You're on the list — we'll email ${clean} when free food drops.`); setEmail("");
  }

  const chipCls=(active:boolean)=>`rounded-full border-2 px-4 py-2 text-sm font-bold transition ${active?"border-[#0A0A0F] bg-[var(--red)] text-white":"border-zinc-200 bg-white text-[var(--ink)] hover:border-[var(--ink)]"}`;

  return (
    <div className="min-h-screen overflow-x-clip bg-[var(--paper)] text-[var(--ink)]">
      <header className="relative overflow-hidden bg-[var(--red)] text-white">
        <img src={heroUrl} alt="Nighttime Las Vegas Strip skyline with the Welcome to Fabulous Las Vegas Nevada sign" className="absolute inset-0 h-full w-full object-cover object-[85%_center] sm:object-[75%_center]" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/45 to-black/85 sm:bg-gradient-to-r sm:from-black/78 sm:via-black/38 sm:to-black/10" aria-hidden="true" />
        <nav className="relative z-20 mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 pt-5 sm:px-6 lg:px-8" aria-label="Main">
          <button onClick={()=>window.scrollTo({top:0,behavior:"smooth"})} className="text-left text-[22px] font-black tracking-tight">Tonight<span className="text-[var(--red)]">Vegas</span></button>
          <div className="hidden items-center gap-7 text-sm font-semibold md:flex">
            <button onClick={()=>scrollToId("tonight")} className="hover:text-[var(--red)]">Tonight</button>
            <button onClick={()=>scrollToId("calendar")} className="hover:text-[var(--red)]">This Week</button>
            <button onClick={()=>{setBubbles(["Free Food"]);scrollToId("tonight");}} className="hover:text-[var(--red)]">Free Food</button>
            <button onClick={()=>scrollToId("calendar")} className="hover:text-[var(--red)]">Calendar</button>
          </div>
          <button onClick={()=>scrollToId("saved")} className="rounded-full bg-white px-4 py-2 text-sm font-bold text-[var(--ink)] shadow-lg">Saved Picks · {savedIds.length}</button>
        </nav>

        <div className="relative z-10 mx-auto max-w-7xl px-4 pb-8 pt-10 sm:px-6 sm:pt-14 lg:px-8 lg:pb-10">
          <div className="max-w-[620px]">
            <p className="mb-4 inline-flex rounded-full bg-[var(--red)] px-3 py-1 text-xs font-extrabold uppercase tracking-widest">Las Vegas · Tonight</p>
            <h1 className="hero-title text-[clamp(3.2rem,9vw,6.8rem)]">What&apos;s happening in Vegas tonight?</h1>
            <p className="mt-5 max-w-[520px] text-base font-medium text-white/90 sm:text-lg">Find free food, parties, shows, and UNLV events — all in one place.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <button onClick={()=>scrollToId("tonight")} className="inline-flex min-h-[48px] items-center rounded-full border-2 border-[#0A0A0F] bg-[var(--red)] px-6 py-3 text-sm font-extrabold text-white shadow-[0_10px_25px_rgba(0,0,0,0.35)]">Explore Tonight</button>
              <button onClick={()=>scrollToId("calendar")} className="inline-flex min-h-[48px] items-center rounded-full border-2 border-white bg-white/15 px-6 py-3 text-sm font-extrabold text-white shadow-[0_10px_25px_rgba(0,0,0,0.35)] backdrop-blur-sm">View Calendar</button>
            </div>
          </div>
          <form onSubmit={e=>{e.preventDefault();scrollToId("tonight");}} className="relative z-20 mt-8 flex max-w-4xl flex-col gap-2 rounded-[1.75rem] border-2 border-[#0A0A0F] bg-[#FAFAFA] p-2 text-[var(--ink)] shadow-[0_28px_60px_rgba(0,0,0,.55)] sm:flex-row sm:items-center sm:rounded-full" aria-label="Search events">
            <label className="flex min-w-0 flex-1 items-center gap-2 px-3 py-2">
              <Search className="h-5 w-5 shrink-0 text-[var(--red)]" />
              <span className="sr-only">Search events</span>
              <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search events, places, or tags…" className="w-full min-w-0 bg-transparent text-sm font-semibold outline-none placeholder:text-zinc-500" />
            </label>
            <button type="submit" className="rounded-full border-2 border-[#0A0A0F] bg-[var(--ink)] px-5 py-3 text-sm font-bold text-white">Search</button>
          </form>
        </div>

        <section aria-label="Trending tonight" className="relative z-10 -mt-10 bg-[#0A0A0F] text-white shadow-[0_20px_45px_rgba(0,0,0,.45)]">
          <div className="mx-auto max-w-7xl px-4 pb-5 pt-10 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
              <p className="shrink-0 text-xs font-black uppercase tracking-[0.22em] text-[var(--red)]">Trending Tonight</p>
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold text-white/95">
                {trending.map((e,i)=>(
                  <span key={e.id} className="flex items-center gap-3">
                    {i>0&&<span aria-hidden="true" className="text-white/40">•</span>}
                    <button onClick={()=>setOpenEvent(e)} className="text-left hover:underline">{e.has_free_food?"🍕":"🎶"} {e.title} {e.venue_name?`@ ${e.venue_name}`:""} {e.start_time?`• ${fmtShort(e.start_time)}`:""}</button>
                  </span>
                ))}
              </div>
              <div className="flex shrink-0 flex-wrap gap-x-3 text-sm font-bold">
                <span>{stats.total} Events Tonight</span><span className="text-white/30">|</span>
                <span>{stats.free} Free</span><span className="text-white/30">|</span>
                <span>{stats.unlv} Near UNLV</span>
              </div>
            </div>
          </div>
        </section>
      </header>
      <div aria-hidden="true" className="h-10 bg-[var(--red)] sm:h-12" style={{clipPath:"polygon(0 0, 100% 0, 100% 30%, 0 100%)"}} />

      <main>
        <section id="tonight" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm font-extrabold uppercase tracking-widest text-[var(--red)]">Start here</p>
              <h2 className="font-display text-5xl leading-none sm:text-6xl">Tonight&apos;s Picks</h2>
            </div>
            <p className="max-w-sm text-sm leading-6 text-[var(--muted)]">Tap a heart to save a pick on this device. Use the bubbles to narrow the night.</p>
          </div>

          <div className="relative mt-7">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter events">
              <button onClick={clearAll} aria-pressed={bubbles.length===0&&moreCount===0} className={chipCls(bubbles.length===0&&moreCount===0)}>All</button>
              {BUBBLES.map(b=>(
                <button key={b} onClick={()=>toggleBubble(b)} aria-pressed={bubbles.includes(b)} className={chipCls(bubbles.includes(b))}>{b}</button>
              ))}
              <button onClick={()=>setMoreOpen(o=>!o)} aria-expanded={moreOpen} className="ml-auto rounded-full border-2 border-[#0A0A0F] bg-[var(--ink)] px-4 py-2 text-sm font-bold text-white">
                More filters{moreCount?` (${moreCount})`:""} {moreOpen?"▴":"▾"}
              </button>
            </div>

            {moreOpen&&(
              <div className="mt-3 rounded-3xl border border-zinc-200 bg-white p-5 shadow-[0_18px_45px_rgba(10,10,15,.10)]">
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {MORE_GROUPS.map(([key,label])=>(
                    <div key={key}>
                      <p className="text-xs font-extrabold uppercase tracking-widest text-[var(--red)]">{label}</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {optionsFor(key).length===0&&<p className="text-sm text-zinc-500">No options yet</p>}
                        {optionsFor(key).map(v=>(
                          <button key={v} aria-pressed={more[key].includes(v)}
                            onClick={()=>setMore(p=>({...p,[key]:p[key].includes(v)?p[key].filter(x=>x!==v):[...p[key],v]}))}
                            className={`rounded-full border px-3 py-1.5 text-sm font-bold ${more[key].includes(v)?"border-[#0A0A0F] bg-[var(--red)] text-white":"border-zinc-200 bg-white"}`}>{v}</button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                {moreCount>0&&<button onClick={()=>setMore(emptyMore())} className="mt-5 text-sm font-bold text-[var(--red)] underline underline-offset-2">Clear more filters</button>}
              </div>
            )}
            <p className="mt-3 text-sm font-semibold text-[var(--muted)]" aria-live="polite">
              Showing {filtered.length} {filtered.length===1?"event":"events"}
              {(bubbles.length>0||moreCount>0)&&<> · <button onClick={clearAll} className="font-bold text-[var(--red)] underline underline-offset-2">Clear filters</button></>}
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map(e=>{
              const saved=savedIds.includes(e.id);
              const kind=e.has_free_food?"food":/party|dj|club/i.test(e.event_type??"")?"party":"show";
              return (
                <article key={e.id} className="overflow-hidden rounded-3xl border border-[var(--line)] bg-white shadow-[0_18px_45px_rgba(10,10,15,.10)]">
                  <button onClick={()=>setOpenEvent(e)} className={`flex h-40 w-full items-end justify-between p-4 text-left text-white sm:h-44 ${kind==="food"?"bg-gradient-to-br from-[#FF1E1E] to-[#7A0A0A]":kind==="party"?"bg-gradient-to-br from-[#2A0A4A] to-[#FF1E1E]":"bg-gradient-to-br from-[#0A0A0F] to-[#3B3B4D]"}`}>
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20">
                      {kind==="food"?<UtensilsCrossed className="h-6 w-6"/>:kind==="party"?<Music className="h-6 w-6"/>:<Ticket className="h-6 w-6"/>}
                    </span>
                    <span className="rounded-full bg-white px-3 py-1 text-xs font-extrabold text-[var(--ink)]">{e.has_free_food?"Free Food":e.event_type??"Event"}</span>
                  </button>
                  <div className="p-5">
                    <div className="flex items-start justify-between gap-3">
                      <button onClick={()=>setOpenEvent(e)} className="text-left text-xl font-extrabold leading-tight [overflow-wrap:anywhere]">{e.title??"Untitled event"}</button>
                      <button onClick={()=>toggleSave(e.id)} aria-label={`${saved?"Remove":"Save"} ${e.title}`} aria-pressed={saved} className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border ${saved?"border-[var(--red)] bg-[var(--red)] text-white":"border-zinc-200 text-zinc-500"}`}>
                        <Heart className="h-5 w-5" fill={saved?"currentColor":"none"} />
                      </button>
                    </div>
                    <p className="mt-4 flex items-center gap-2 text-sm font-semibold"><Clock className="h-4 w-4 text-[var(--red)]"/>{fmtTime(e.start_time)}{e.runtime?` · ${e.runtime}`:""}</p>
                    {e.venue_name&&<p className="mt-1 flex items-center gap-2 text-sm font-semibold"><MapPin className="h-4 w-4 text-[var(--red)]"/>{e.venue_name}</p>}
                    <div className="mt-4 flex flex-wrap gap-2">
                      {[e.cost,e.sub_market,e.audience_type,e.food_type].filter(Boolean).map(t=>(
                        <span key={t as string} className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-bold">{t}</span>
                      ))}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          {filtered.length===0&&(
            <div className="mt-8 rounded-2xl bg-zinc-50 px-4 py-8 text-center">
              <p className="font-semibold">No picks match those filters.</p>
              <button onClick={clearAll} className="mt-3 font-bold text-[var(--red)] underline underline-offset-2">Show everything</button>
            </div>
          )}
        </section>

        <section id="calendar" className="bg-[#F7F7F9] py-12 lg:py-16">
          <div className="mx-auto grid max-w-7xl gap-6 px-4 sm:px-6 lg:grid-cols-[1fr_1.4fr] lg:px-8">
            <article id="saved" className="rounded-3xl border border-[var(--line)] bg-white p-6 shadow-[0_18px_45px_rgba(10,10,15,.08)] sm:p-8">
              <div className="flex items-center gap-2 text-[var(--red)]"><Sparkles className="h-5 w-5"/><span className="text-xs font-extrabold uppercase tracking-widest">Your night, together</span></div>
              <h2 className="font-display mt-2 text-4xl leading-none sm:text-5xl">Your saved picks</h2>
              <p className="mt-3 text-sm leading-6 text-[var(--muted)]">{savedIds.length} {savedIds.length===1?"pick":"picks"} saved on this device.</p>
              <div className="mt-6 space-y-3">
                {savedEvents.length===0&&<p className="rounded-2xl bg-zinc-50 px-4 py-5 text-sm font-semibold">Tap a heart to save a pick.</p>}
                {savedEvents.map(e=>(
                  <div key={e.id} className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-100 p-4 shadow-sm">
                    <button onClick={()=>setOpenEvent(e)} className="min-w-0 text-left">
                      <p className="font-bold [overflow-wrap:anywhere]">{e.title}</p>
                      <p className="mt-1 text-sm text-[var(--muted)]">{fmtTime(e.start_time)} · {e.venue_name}</p>
                    </button>
                    <button onClick={()=>toggleSave(e.id)} aria-label={`Remove ${e.title}`} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-100"><X className="h-4 w-4"/></button>
                  </div>
                ))}
              </div>
              <button onClick={()=>scrollToId("tonight")} className="mt-6 inline-flex items-center gap-2 font-bold text-[var(--red)]">Find more picks <ArrowRight className="h-4 w-4"/></button>
            </article>

            <article className="rounded-3xl border border-[var(--line)] bg-white p-4 shadow-[0_18px_45px_rgba(10,10,15,.08)] sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-[var(--red)]"><CalendarDays className="h-4 w-4"/> Calendar</p>
                  <h2 className="font-display mt-2 text-4xl leading-none sm:text-5xl">{monthLabel}</h2>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={goToday} className="rounded-full border border-zinc-200 px-3 py-1.5 text-sm font-bold">Today</button>
                  <button onClick={()=>moveMonth(-1)} aria-label="Previous month" className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200"><ChevronLeft className="h-4 w-4"/></button>
                  <button onClick={()=>moveMonth(1)} aria-label="Next month" className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200"><ChevronRight className="h-4 w-4"/></button>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-7 gap-1 text-center text-xs font-bold text-zinc-500">
                {["Su","Mo","Tu","We","Th","Fr","Sa"].map(d=><div key={d} className="py-1">{d}</div>)}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {cells.map((day,i)=>{
                  if(day===null) return <div key={`b-${i}`} />;
                  const k=keyOf(calYear,calMonth,day);
                  const dayEvents=eventsByDay.get(k)??[];
                  const isToday=k===todayKey; const isSel=k===selectedKey;
                  return (
                    <div key={k} onClick={()=>setSelectedKey(k)} role="button" tabIndex={0}
                      onKeyDown={e=>{if(e.key==="Enter")setSelectedKey(k);}}
                      aria-label={`${monthLabel} ${day}, ${dayEvents.length} events`}
                      className={`min-h-[64px] cursor-pointer rounded-xl border p-1.5 text-left transition sm:min-h-[96px] ${isSel?"border-[var(--red)] ring-2 ring-[var(--red)]/30":"border-zinc-100 hover:border-zinc-300"}`}>
                      <span className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-sm font-bold ${isToday?"bg-[var(--red)] text-white":""}`}>{day}</span>
                      {/* Phone: dots */}
                      <div className="mt-1 flex flex-wrap gap-1 px-0.5 sm:hidden">
                        {dayEvents.slice(0,4).map(e=>(
                          <span key={e.id} className={`h-1.5 w-1.5 rounded-full ${e.has_free_food?"bg-[var(--red)]":"bg-[var(--ink)]"}`} />
                        ))}
                      </div>
                      {/* Desktop: simple notes */}
                      <div className="mt-1 hidden space-y-1 sm:block">
                        {dayEvents.slice(0,3).map(e=>(
                          <button key={e.id} onClick={ev=>{ev.stopPropagation();setSelectedKey(k);setOpenEvent(e);}}
                            className={`block w-full truncate rounded px-1.5 py-0.5 text-left text-[11px] font-bold leading-tight text-white ${e.has_free_food?"bg-[var(--red)]":"bg-[var(--ink)]"}`}>
                            {fmtShort(e.start_time)} {e.title}
                          </button>
                        ))}
                        {dayEvents.length>3&&<p className="px-1 text-[11px] font-bold text-zinc-500">+{dayEvents.length-3} more</p>}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-6 border-t pt-5">
                <h3 className="font-extrabold">{selectedLabel}</h3>
                <div className="mt-3 space-y-3">
                  {selectedEvents.length===0&&<p className="text-sm font-semibold text-[var(--muted)]">No listed events for this day{moreCount||bubbles.length?" with these filters":""}.</p>}
                  {selectedEvents.map(e=>(
                    <button key={e.id} onClick={()=>setOpenEvent(e)} className="flex w-full gap-3 rounded-2xl bg-zinc-50 p-3 text-left">
                      <span className="shrink-0 rounded-xl bg-white px-2 py-1 text-xs font-extrabold text-[var(--red)]">{fmtTime(e.start_time)}</span>
                      <span className="min-w-0">
                        <span className="block font-bold [overflow-wrap:anywhere]">{e.title}</span>
                        <span className="block text-sm text-[var(--muted)]">{[e.venue_name,e.has_free_food?"Free Food":null,e.cost].filter(Boolean).join(" · ")}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </article>
          </div>
        </section>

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
                    <Mail className="h-5 w-5 shrink-0 text-[var(--red)]"/>
                    <input id="signup-email" type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" className="w-full min-w-0 bg-transparent text-sm font-semibold outline-none"/>
                  </div>
                  <button type="submit" className="rounded-full bg-[var(--ink)] px-6 py-3 text-sm font-extrabold text-white">Sign Up</button>
                </div>
                {signupMsg&&<p role="status" className="mt-3 rounded-xl bg-white/15 px-3 py-2 text-sm font-semibold">{signupMsg}</p>}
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
              <button onClick={()=>scrollToId("tonight")}>Tonight</button>
              <button onClick={()=>scrollToId("calendar")}>This Week</button>
              <button onClick={()=>{setBubbles(["Free Food"]);scrollToId("tonight");}}>Free Food</button>
              <button onClick={()=>scrollToId("calendar")}>Calendar</button>
            </div>
          </nav>
          <div>
            <h2 className="text-sm font-extrabold uppercase tracking-widest">About</h2>
            <p className="mt-4 text-sm leading-6 text-zinc-400">A front page for what&apos;s happening around Las Vegas and UNLV tonight.</p>
          </div>
        </div>
        <div className="border-t border-white/10 py-5 text-center text-xs text-zinc-500">© 2026 TonightVegas</div>
      </footer>

      {openEvent&&(
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={openEvent.title??"Event details"} onClick={()=>setOpenEvent(null)}>
          <div className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl" onClick={e=>e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <h2 className="text-2xl font-extrabold leading-tight">{openEvent.title}</h2>
              <button onClick={()=>setOpenEvent(null)} aria-label="Close" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-100"><X className="h-4 w-4"/></button>
            </div>
            <div className="mt-4 space-y-2 text-sm font-semibold">
              <p className="flex items-center gap-2"><Clock className="h-4 w-4 text-[var(--red)]"/>{fmtTime(openEvent.start_time)}{openEvent.runtime?` · ${openEvent.runtime}`:""}</p>
              {openEvent.venue_name&&<p className="flex items-center gap-2"><MapPin className="h-4 w-4 text-[var(--red)]"/>{openEvent.venue_name}{openEvent.sub_market?` · ${openEvent.sub_market}`:""}</p>}
              {[openEvent.cost,openEvent.event_type,openEvent.audience_type,openEvent.food_type,openEvent.registration_requirement].filter(Boolean).length>0&&(
                <div className="flex flex-wrap gap-2 pt-2">
                  {openEvent.has_free_food&&<span className="rounded-full bg-[var(--red)] px-2.5 py-1 text-xs font-bold text-white">Free Food</span>}
                  {[openEvent.cost,openEvent.event_type,openEvent.audience_type,openEvent.food_type,openEvent.registration_requirement].filter(Boolean).map(t=>(
                    <span key={t as string} className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-bold">{t}</span>
                  ))}
                </div>
              )}
              {openEvent.contact_email&&<p className="pt-2 text-zinc-600">{openEvent.contact_email}</p>}
              {openEvent.contact_phone&&<p className="text-zinc-600">{openEvent.contact_phone}</p>}
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <button onClick={()=>toggleSave(openEvent.id)} className="rounded-full border-2 border-[#0A0A0F] bg-white px-5 py-2.5 text-sm font-extrabold">
                {savedIds.includes(openEvent.id)?"Saved ♥":"Save pick"}
              </button>
              {openEvent.source_url&&(
                <a href={openEvent.source_url} target="_blank" rel="noreferrer" className="rounded-full border-2 border-[#0A0A0F] bg-[var(--red)] px-5 py-2.5 text-sm font-extrabold text-white">View Source / RSVP</a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
