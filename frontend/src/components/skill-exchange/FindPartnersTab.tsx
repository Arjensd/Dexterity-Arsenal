"use client";
// [M1] Member 1 – Amed Rawnak Ishrak Bhuban (22299140)
// Tab 2 · Find Partners – matching-engine results + filters
// API: GET /skill-exchange/matches?skills=&minMatch=&formats=&minRating=&verifiedOnly=&matchesSchedule=&sort=
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, BadgeCheck, CalendarCheck, Check, Clock, Filter, Globe, Send, Sparkles, X } from "lucide-react";
import { api } from "@/lib/api";
import { fmtFormat, type Match, type MatchResult } from "@/lib/skillExchange";
import { Avatar, Button, Card, cx, EmptyState, Skeleton, useToast } from "@/components/ui";
import { Chip, MatchRing, SectionLabel, Stars } from "./bits";

type Filters = { skills: string[] | null; minMatch: number; formats: string[]; highRating: boolean; verifiedOnly: boolean; matchesSchedule: boolean; sort: "best" | "rating" | "reviews" };
const DEFAULTS: Filters = { skills: null, minMatch: 50, formats: ["ONLINE", "OFFLINE"], highRating: false, verifiedOnly: false, matchesSchedule: false, sort: "best" };

export function FindPartnersTab({ search }: { search: string | null }) {
  const toast = useToast();
  const router = useRouter();
  const [f, setF] = useState<Filters>(DEFAULTS);
  const [minLive, setMinLive] = useState(DEFAULTS.minMatch);
  const [res, setRes] = useState<MatchResult | null>(null);
  const [loading, setLoading] = useState(false);

  const qs = useMemo(() => {
    const p = new URLSearchParams({ minMatch: String(f.minMatch), sort: f.sort });
    if (f.skills) p.set("skills", f.skills.length ? f.skills.join(",") : "__none__");
    if (search) p.set("skills", search);
    if (f.formats.length < 2) p.set("formats", f.formats.join(",") || "NONE");
    if (f.highRating) p.set("minRating", "4.5");
    if (f.verifiedOnly) p.set("verifiedOnly", "true");
    if (f.matchesSchedule) p.set("matchesSchedule", "true");
    return p.toString();
  }, [f, search]);

  useEffect(() => {
    let live = true;
    setLoading(true);
    api<MatchResult>(`/skill-exchange/matches?${qs}`)
      .then((d) => live && setRes(d))
      .catch((e) => live && toast("error", e.message))
      .finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [qs, toast]);

  // slider: label updates live, the query runs when the user stops dragging
  useEffect(() => { const t = setTimeout(() => setF((x) => ({ ...x, minMatch: minLive })), 250); return () => clearTimeout(t); }, [minLive]);

  const selected = f.skills ?? res?.skillCounts.map((s) => s.skill) ?? [];
  const toggleSkill = (s: string) => setF({ ...f, skills: selected.includes(s) ? selected.filter((x) => x !== s) : [...selected, s] });
  const toggleFormat = (v: string) => setF({ ...f, formats: f.formats.includes(v) ? f.formats.filter((x) => x !== v) : [...f.formats, v] });
  const Check_ = ({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) => (
    <label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink-700"><input type="checkbox" className="h-4 w-4 accent-[var(--color-primary)]" checked={checked} onChange={(e) => onChange(e.target.checked)} />{children}</label>
  );

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[240px_1fr]">
      <Card className="p-5 lg:sticky lg:top-6">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold"><Filter className="h-4 w-4" /> Filters</div>
          <button className="text-xs font-bold text-primary hover:underline" onClick={() => { setF(DEFAULTS); setMinLive(DEFAULTS.minMatch); }}>Reset</button>
        </div>
        <SectionLabel>Skills I want</SectionLabel>
        <div className="mb-5 space-y-2">
          {res?.skillCounts.length === 0 && <div className="text-xs text-mute">Add skills to your learn list first.</div>}
          {res?.skillCounts.map((s) => (
            <Check_ key={s.skill} checked={selected.includes(s.skill)} onChange={() => toggleSkill(s.skill)}>
              <span className="flex-1 truncate">{s.skill}</span><span className="text-xs text-mute">{s.count}</span>
            </Check_>
          ))}
        </div>
        <div className="mb-5 border-t border-ink-100 pt-4">
          <SectionLabel>Minimum match</SectionLabel>
          <input type="range" min={0} max={95} step={5} value={minLive} onChange={(e) => setMinLive(Number(e.target.value))} className="w-full accent-[var(--color-primary)]" aria-label="Minimum match" />
          <div className="mt-1 text-xs font-bold text-primary">{minLive}%+</div>
        </div>
        <div className="mb-5 space-y-2 border-t border-ink-100 pt-4">
          <SectionLabel>Format</SectionLabel>
          <Check_ checked={f.formats.includes("ONLINE")} onChange={() => toggleFormat("ONLINE")}>Online</Check_>
          <Check_ checked={f.formats.includes("OFFLINE")} onChange={() => toggleFormat("OFFLINE")}>Offline</Check_>
        </div>
        <div className="mb-5 space-y-2 border-t border-ink-100 pt-4">
          <SectionLabel>Partner rating</SectionLabel>
          <Check_ checked={f.highRating} onChange={(v) => setF({ ...f, highRating: v })}>4.5 stars &amp; above</Check_>
          <Check_ checked={f.verifiedOnly} onChange={(v) => setF({ ...f, verifiedOnly: v })}>Verified users only</Check_>
        </div>
        <div className="space-y-2 border-t border-ink-100 pt-4">
          <SectionLabel>Availability</SectionLabel>
          <Check_ checked={f.matchesSchedule} onChange={(v) => setF({ ...f, matchesSchedule: v })}>Matches my schedule</Check_>
        </div>
      </Card>

      <div>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3>{res ? `${res.count} compatible partner${res.count === 1 ? "" : "s"} found` : "Finding partners…"}</h3>
            <div className="text-xs text-sub">Ranked by skill fit, schedule overlap and ratings</div>
          </div>
          <div className="flex items-center gap-2">
            {search && (
              <button onClick={() => router.push("/skill-exchange?tab=find-partners")} className="inline-flex h-9 items-center gap-1 rounded-full bg-primary-soft px-4 text-xs font-bold text-primary">
                Teaches “{search}” <X className="h-3 w-3" />
              </button>
            )}
            <select value={f.sort} onChange={(e) => setF({ ...f, sort: e.target.value as Filters["sort"] })} className="h-9 rounded-full border border-ink-300/70 bg-white px-4 text-xs font-bold text-ink-700" aria-label="Sort">
              <option value="best">Sort: Best match</option>
              <option value="rating">Sort: Highest rated</option>
              <option value="reviews">Sort: Most reviews</option>
            </select>
          </div>
        </div>
        {!res && <div className="grid gap-4 xl:grid-cols-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-72" />)}</div>}
        {res?.count === 0 && <EmptyState title="No partners match these filters" hint="Try lowering the minimum match or adding more skills to your lists." />}
        <div className={cx("grid gap-4 transition-opacity xl:grid-cols-2", loading && "opacity-60")}>
          {res?.matches.map((m, i) => <PartnerCard key={m.partner.id} m={m} top={i === 0 && f.sort === "best"} />)}
        </div>
      </div>
    </div>
  );
}

function PartnerCard({ m, top }: { m: Match; top: boolean }) {
  const router = useRouter();
  const p = m.partner;
  return (
    <Card className={cx("relative p-5", top && "ring-2 ring-primary-light")}>
      {top && <span className="absolute -top-3 left-5 inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-bold text-white"><Sparkles className="h-3 w-3" /> Top match</span>}
      <div className="flex items-start gap-3">
        <Avatar name={p.name} size={50} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 font-bold">{p.name} {p.isVerified && <BadgeCheck className="h-4 w-4 text-primary" />}</div>
          <div className="truncate text-xs text-sub">{[p.headline, p.location].filter(Boolean).join(" · ")}</div>
          <div className="mt-1 flex items-center gap-1"><Stars avg={p.ratingAvg} /><span className="text-xs text-mute">({p.ratingCount})</span></div>
        </div>
        <MatchRing percent={m.matchPercent} />
      </div>
      <div className="mt-4 rounded-2xl bg-surface p-3">
        <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2">
          <div><div className="mb-1.5 text-[10px] font-extrabold tracking-wide text-[#15803d]">THEY TEACH YOU</div><div className="flex flex-wrap gap-1">{m.theyTeachYou.map((s) => <Chip key={s.skill} tone="teal">{s.skill}</Chip>)}</div></div>
          <ArrowLeftRight className="mt-6 h-4 w-4 text-mute" />
          <div><div className="mb-1.5 text-[10px] font-extrabold tracking-wide text-primary">YOU TEACH THEM</div><div className="flex flex-wrap gap-1">{m.youTeachThem.map((s) => <Chip key={s.skill}>{s.skill}</Chip>)}</div></div>
        </div>
        <div className={cx("mt-3 flex items-center gap-1.5 text-xs font-semibold", m.sharedDays.length ? "text-[#15803d]" : "text-mute")}>
          <CalendarCheck className="h-3.5 w-3.5" /> {m.sharedDays.length ? `${m.sharedDays.length} shared slot${m.sharedDays.length > 1 ? "s" : ""} · ${m.sharedDays.join(", ")}` : "No shared days yet"}
        </div>
      </div>
      <div className="mt-3 flex items-center gap-1.5 text-xs text-sub">
        <Globe className="h-3.5 w-3.5" /> {fmtFormat(m.format)} · {m.sessionType === "SMALL_GROUP" ? "Small group" : "1-on-1"} · Speaks {p.languages.join(", ") || "—"}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Link href={`/skill-exchange/partners/${p.id}`}><Button variant="outline" size="sm" className="w-full">View profile</Button></Link>
        {m.requestStatus === "PENDING" ? <Button variant="secondary" size="sm" className="whitespace-nowrap" disabled><Clock className="h-3.5 w-3.5" /> Pending</Button>
          : m.requestStatus === "ACCEPTED" ? <Button variant="secondary" size="sm" className="whitespace-nowrap" disabled><Check className="h-3.5 w-3.5" /> Partners</Button>
          : <Button size="sm" onClick={() => router.push(`/skill-exchange/partners/${p.id}#request`)}><Send className="h-3.5 w-3.5" /> Connect</Button>}
      </div>
    </Card>
  );
}
