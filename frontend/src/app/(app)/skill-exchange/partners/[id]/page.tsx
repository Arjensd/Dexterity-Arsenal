"use client";
// [M1] Member 1 – Amed Rawnak Ishrak Bhuban (22299140)
// Partner profile ("why you match") + Send exchange request form
// API: GET /skill-exchange/partners/:id · POST /skill-exchange/requests
import { use, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowUpDown, Award, BadgeCheck, CalendarDays, Check, ChevronDown, Clock, Globe, GraduationCap, Hourglass, Send, Sparkles, Target } from "lucide-react";
import { api } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { levelLabel, type PartnerProfile } from "@/lib/skillExchange";
import { Avatar, Button, Card, cx, inputCls, Label, Skeleton, useToast } from "@/components/ui";
import { Chip, Segmented, Stars } from "@/components/skill-exchange/bits";

const REASON_ICONS = [GraduationCap, Target, CalendarDays, Globe];

// "Evenings · 7–9 PM" → "7:00 PM"
function startTime(slot: string | null | undefined) {
  const m = slot?.match(/(\d{1,2})(?::(\d{2}))?\s*[–-]\s*\d{1,2}(?::\d{2})?\s*(AM|PM)/i);
  return m ? `${m[1]}:${m[2] || "00"} ${m[3].toUpperCase()}` : "7:00 PM";
}
function scheduleOptions(days: string[], slot: string | null | undefined) {
  const t = startTime(slot), opts: string[] = [];
  if (days.length >= 2) opts.push(`Weekly · ${days.slice(0, 2).join(" & ")}, ${t}`);
  days.forEach((d) => opts.push(`Weekly · ${d}, ${t}`));
  if (!opts.length) opts.push(`Weekly · Sat, ${t}`, `Weekly · Sun, ${t}`);
  return opts;
}

type Form = { teachSkill: string; learnSkill: string; format: "ONLINE" | "OFFLINE"; schedule: string; sessions: number; message: string };

export default function PartnerProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { ready } = useRequireAuth();
  const toast = useToast();
  const router = useRouter();
  const [p, setP] = useState<PartnerProfile | null>(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState<Form | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!ready) return;
    api<PartnerProfile>(`/skill-exchange/partners/${id}`).then((d) => {
      setP(d);
      const first = d.name.split(" ")[0];
      const teach = d.match.youTeachThem[0]?.skill ?? d.viewer.teaches[0] ?? "";
      const learn = d.match.theyTeachYou[0]?.skill ?? d.teaches[0]?.skill ?? "";
      const days = d.match.sharedDays.length ? d.match.sharedDays : d.availability?.days ?? [];
      setForm({
        teachSkill: teach, learnSkill: learn,
        format: d.availability?.format === "OFFLINE" ? "OFFLINE" : "ONLINE",
        schedule: scheduleOptions(days, d.availability?.timeSlot ?? d.viewer.timeSlot)[0],
        sessions: 6,
        message: `Hi ${first}! I'd love to learn ${learn} from you. In return I can help you get comfortable with ${teach}. Does ${days.slice(0, 2).join("/") || "this week"} ${/morning/i.test(d.availability?.timeSlot ?? "") ? "morning" : "evening"} work?`,
      });
    }).catch((e) => setError(e.message));
  }, [id, ready]);

  const schedules = useMemo(() => p ? scheduleOptions(p.match.sharedDays.length ? p.match.sharedDays : p.availability?.days ?? [], p.availability?.timeSlot ?? p.viewer.timeSlot) : [], [p]);
  useEffect(() => { if (p && window.location.hash === "#request") document.getElementById("request")?.scrollIntoView({ behavior: "smooth" }); }, [p]);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!p || !form) return;
    setSending(true);
    try {
      await api("/skill-exchange/requests", { method: "POST", body: { receiverId: p.id, ...form } });
      router.push(`/skill-exchange?tab=requests&box=sent&sent=${encodeURIComponent(p.name)}`);
    } catch (err) { toast("error", (err as Error).message); setSending(false); }
  };

  if (error) return <div className="rounded-3xl bg-danger/10 p-6 text-[#b91c1c]">{error}</div>;
  if (!p || !form) return <div className="grid max-w-[1120px] gap-5 lg:grid-cols-[1fr_380px]"><Skeleton className="h-[560px]" /><Skeleton className="h-[560px]" /></div>;
  const first = p.name.split(" ")[0];
  const noMatch = !p.match.theyTeachYou.length;

  return (
    <div className="max-w-[1120px]">
      <Link href="/skill-exchange?tab=find-partners" className="inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:underline"><ArrowLeft className="h-4 w-4" /> Back to matches</Link>
      <h1 className="mb-5 mt-2">Partner profile</h1>

      <div className="grid items-start gap-5 lg:grid-cols-[1fr_380px]">
        <Card className="overflow-hidden">
          <div className="brand-gradient h-28" />
          <div className="px-6 pb-6">
            <div className="flex items-start gap-4">
              <div className="-mt-12 shrink-0 rounded-full ring-4 ring-white"><Avatar name={p.name} size={96} /></div>
              <div className="flex-1 pt-3">
                <div className="flex items-start justify-between gap-3">
                  <h2>{p.name}</h2>
                  {p.isVerified && <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-3 py-1 text-xs font-bold text-[#15803d]"><BadgeCheck className="h-3.5 w-3.5" /> Verified</span>}
                </div>
                <div className="text-sm text-sub">{[p.headline, p.location].filter(Boolean).join(" · ")}</div>
                <div className="mt-1 flex items-center gap-1.5 text-xs text-sub"><Stars avg={p.ratingAvg} /> · {p.ratingCount} reviews · {p.exchanges} exchange{p.exchanges === 1 ? "" : "s"}</div>
              </div>
            </div>

            <div className={cx("mt-6 rounded-3xl p-4", noMatch ? "bg-surface" : "bg-primary-soft/60")}>
              <div className="mb-2.5 flex items-center gap-2 font-bold"><Sparkles className="h-4 w-4 text-primary" /> {noMatch ? "No mutual skills yet" : `Why you're a ${p.match.matchPercent}% match`}</div>
              <ul className="space-y-2">
                {p.match.reasons.map((r, i) => { const Icon = REASON_ICONS[i] ?? Check; return <li key={i} className="flex items-center gap-2.5 text-sm text-ink-700"><Icon className="h-4 w-4 shrink-0 text-primary" />{r}</li>; })}
              </ul>
            </div>

            <div className="mt-6"><div className="mb-2 text-sm font-bold">Skills {first} teaches</div>
              <div className="flex flex-wrap gap-2">{p.teaches.map((s) => <Chip key={s.skill} tone="teal" className={s.onYourLearnList ? "ring-2 ring-success/40" : ""}>{s.skill} · {levelLabel(s.level)}</Chip>)}</div>
            </div>
            <div className="mt-5"><div className="mb-2 text-sm font-bold">Skills {first} wants to learn</div>
              <div className="flex flex-wrap gap-2">{p.wantsToLearn.map((s) => <Chip key={s.skill} tone={s.youTeachIt ? "solid" : "primary"}>{s.youTeachIt && <Check className="h-3 w-3" />}{s.skill}</Chip>)}</div>
            </div>

            <div className="mt-6">
              <div className="mb-3 text-sm font-bold">Recent reviews</div>
              {p.reviews.length === 0 && <p className="text-xs text-mute">No reviews yet.</p>}
              <div className="space-y-2.5">
                {p.reviews.map((r) => (
                  <div key={r.id} className="flex gap-3 rounded-2xl bg-surface p-3">
                    <Avatar name={r.reviewerName} size={34} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm font-bold">{r.reviewerName} <Stars avg={r.rating} size={11} /></div>
                      <div className="mt-0.5 text-sm text-ink-700">“{r.comment}”</div>
                      {r.context && <div className="mt-1 text-[11px] text-mute">Exchanged: {r.context}</div>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Card>

        <Card className="p-5 lg:sticky lg:top-6" id="request">
          <h3>Send exchange request</h3>
          <p className="mb-4 text-xs text-sub">Propose a mutual skill exchange</p>
          {p.pendingRequest ? (
            <div className="rounded-3xl bg-warning/15 p-4 text-sm text-[#b45309]">
              <div className="flex items-center gap-2 font-bold"><Hourglass className="h-4 w-4" /> Request pending</div>
              <p className="mt-1 text-xs">{p.pendingRequest.sentByYou ? `You already sent ${first} a request. You'll be notified when they reply.` : `${first} already sent you a request — reply from your Requests tab.`}</p>
              <Link href="/skill-exchange?tab=requests" className="mt-3 inline-block text-xs font-bold text-primary hover:underline">Go to requests →</Link>
            </div>
          ) : noMatch ? (
            <div className="rounded-3xl bg-surface p-4 text-xs text-sub">
              You can only propose an exchange when {first} teaches something on your learn list and wants to learn something you teach.
              <Link href="/skill-exchange?tab=my-skills" className="mt-2 block font-bold text-primary hover:underline">Update my skills →</Link>
            </div>
          ) : (
            <form onSubmit={send} className="space-y-4">
              <div><Label>You will teach</Label><Select icon={Award} value={form.teachSkill} onChange={(v) => setForm({ ...form, teachSkill: v })} options={p.viewer.teaches} /></div>
              <div className="-my-2 flex justify-center"><span className="grid h-8 w-8 place-items-center rounded-full bg-muted text-mute"><ArrowUpDown className="h-3.5 w-3.5" /></span></div>
              <div><Label>You will learn</Label><Select icon={Target} value={form.learnSkill} onChange={(v) => setForm({ ...form, learnSkill: v })} options={p.teaches.map((s) => s.skill)} /></div>
              <div><Label>Format</Label><Segmented value={form.format} onChange={(v) => setForm({ ...form, format: v })} options={[["ONLINE", "Online"], ["OFFLINE", "Offline"]]} /></div>
              <div><Label>Proposed schedule</Label><Select icon={CalendarDays} value={form.schedule} onChange={(v) => setForm({ ...form, schedule: v })} options={schedules} /></div>
              <div><Label>Number of sessions</Label><Select icon={Clock} value={String(form.sessions)} onChange={(v) => setForm({ ...form, sessions: Number(v) })} options={["4", "6", "8", "10"]} labels={(o) => `${o} sessions × 1 hour each`} /></div>
              <div><Label>Message</Label><textarea rows={5} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className={cx(inputCls, "resize-none leading-relaxed")} /></div>
              <Button size="lg" className="w-full" loading={sending}><Send className="h-4 w-4" /> Send Request</Button>
              <div className="flex items-center justify-center gap-1 text-[11px] text-mute"><Clock className="h-3 w-3" /> {first} gets a notification right away</div>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
}

function Select({ icon: Icon, value, onChange, options, labels = (o) => o }: { icon: typeof Award; value: string; onChange: (v: string) => void; options: string[]; labels?: (o: string) => string }) {
  return (
    <div className="relative">
      <Icon className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" />
      <select value={value} onChange={(e) => onChange(e.target.value)} className={cx(inputCls, "appearance-none py-2.5 pl-10 pr-9 font-semibold")}>
        {options.map((o) => <option key={o} value={o}>{labels(o)}</option>)}
      </select>
      <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" />
    </div>
  );
}
