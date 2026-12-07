"use client";
// [M4] Member 4 – Md. Abdullah (22299119)
// Module 2 / Feature 4 – Instructor mode: AI course outline generator form + tips + recent outlines.
// "Use skills from my profile" uses the skills filled in by the M4 Resume Parser.
// API: GET /course-outlines · POST /course-outlines/generate · GET /auth/me (profile skills)
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, Check, ChevronDown, Clock, Lightbulb, Minus, Plus, Sparkles, Wand2 } from "lucide-react";
import { api } from "@/lib/api";
import { relTime, type Outline, type OutlineRow } from "@/lib/aiTutor";
import { Badge, Button, Card, cx, inputCls, Label, useToast } from "@/components/ui";

const LEVELS = ["Beginner", "Intermediate", "Advanced"] as const;
const FORMATS = ["Video lessons", "Text articles", "Quizzes", "Live sessions", "Assignments"] as const;

export function OutlineGenerator() {
  const toast = useToast();
  const router = useRouter();
  const [topic, setTopic] = useState("");
  const [level, setLevel] = useState<(typeof LEVELS)[number]>("Intermediate");
  const [modules, setModules] = useState(6);
  const [weeks, setWeeks] = useState(8);
  const [formats, setFormats] = useState<string[]>(["Video lessons", "Text articles", "Quizzes"]);
  const [goals, setGoals] = useState("");
  const [useSkills, setUseSkills] = useState(true);
  const [skills, setSkills] = useState<string[]>([]);
  const [recent, setRecent] = useState<OutlineRow[] | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<OutlineRow[]>("/course-outlines").then(setRecent).catch(() => setRecent([]));
    api<{ skills: string[] }>("/instructor-profile").then((p) => setSkills(p.skills ?? [])).catch(() => {});
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const o = await api<Outline>("/course-outlines/generate", { method: "POST", body: { topic, level, modules, durationWeeks: weeks, formats, goals: goals.trim() || undefined, useProfileSkills: useSkills && skills.length > 0 } });
      router.push(`/ai-tutor/outlines/${o.id}`);
    } catch (err) { toast("error", (err as Error).message); setBusy(false); }
  };

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
      <Card className="p-6">
        <form onSubmit={submit} className="space-y-5">
          <div><Label>Course topic</Label><input value={topic} onChange={(e) => setTopic(e.target.value)} required minLength={3} maxLength={120} placeholder="e.g. Full-Stack Web Development with Next.js" className={inputCls} /></div>
          <div>
            <Label>Skill level</Label>
            <div className="grid grid-cols-3 gap-1 rounded-full bg-muted p-1">
              {LEVELS.map((l) => <button key={l} type="button" onClick={() => setLevel(l)} className={cx("h-10 rounded-full text-sm font-bold transition", level === l ? "bg-white text-primary shadow-sm" : "text-sub hover:text-ink-900")}>{l}</button>)}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Number of modules</Label>
              <div className="flex items-center gap-2 rounded-full border border-ink-300/70 p-1">
                <button type="button" aria-label="Fewer modules" onClick={() => setModules((m) => Math.max(2, m - 1))} className="grid h-9 w-9 place-items-center rounded-full hover:bg-muted"><Minus className="h-4 w-4" /></button>
                <span className="flex-1 text-center text-sm font-bold">{modules} modules</span>
                <button type="button" aria-label="More modules" onClick={() => setModules((m) => Math.min(10, m + 1))} className="grid h-9 w-9 place-items-center rounded-full hover:bg-muted"><Plus className="h-4 w-4" /></button>
              </div>
            </div>
            <div>
              <Label>Course duration</Label>
              <div className="relative">
                <Clock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" />
                <select value={weeks} onChange={(e) => setWeeks(Number(e.target.value))} className={cx(inputCls, "appearance-none py-2.5 pl-10 font-semibold")}>
                  {[2, 4, 6, 8, 10, 12, 16].map((w) => <option key={w} value={w}>{w} weeks</option>)}
                </select>
                <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" />
              </div>
            </div>
          </div>
          <div>
            <Label>Course format</Label>
            <div className="flex flex-wrap gap-2">
              {FORMATS.map((f) => {
                const on = formats.includes(f);
                return (
                  <button key={f} type="button" onClick={() => setFormats(on ? formats.filter((x) => x !== f) : [...formats, f])}
                    className={cx("inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition", on ? "bg-primary-soft text-primary ring-1 ring-primary-light" : "border border-ink-300/70 text-sub hover:text-ink-900")}>
                    {on ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}{f}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <Label>Learning goals</Label>
            <textarea value={goals} onChange={(e) => setGoals(e.target.value.slice(0, 500))} rows={4} placeholder="Learners should be able to…" className={cx(inputCls, "resize-none")} />
            <div className="mt-1 text-right text-[11px] text-mute">{goals.length} / 500</div>
          </div>
          <div className="rounded-3xl bg-primary-soft/50 p-4">
            <div className="flex items-start gap-3">
              <Sparkles className="mt-0.5 h-4 w-4 text-primary" />
              <div className="flex-1">
                <div className="text-sm font-bold">Use skills from my profile</div>
                <div className="text-xs text-sub">{skills.length ? "Pulled from your parsed resume — AI tailors the outline to what you can teach." : "No profile skills yet — fill them with the Resume Parser."}</div>
              </div>
              <button type="button" role="switch" aria-checked={useSkills && skills.length > 0} disabled={!skills.length} onClick={() => setUseSkills((u) => !u)}
                className={cx("relative h-6 w-11 shrink-0 rounded-full transition disabled:opacity-40", useSkills && skills.length ? "bg-primary" : "bg-ink-300")}>
                <span className={cx("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all", useSkills && skills.length ? "left-[22px]" : "left-0.5")} />
              </button>
            </div>
            {skills.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5 pl-7">{skills.slice(0, 8).map((s) => <span key={s} className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-primary">{s}</span>)}</div>}
            {!skills.length && <Link href="/resume-parser" className="mt-2 block pl-7 text-xs font-bold text-primary hover:underline">Open Resume Parser →</Link>}
          </div>
          <Button size="lg" className="w-full" loading={busy} disabled={topic.trim().length < 3 || !formats.length}><Wand2 className="h-4 w-4" /> Generate Outline with AI</Button>
          <p className="-mt-2 text-center text-[11px] text-mute">Takes a few seconds · you can edit everything afterwards</p>
        </form>
      </Card>

      <div className="space-y-5">
        <Card className="p-5">
          <div className="mb-3 flex items-center gap-2 font-bold"><Lightbulb className="h-4 w-4 text-warning" /> Tips for a great outline</div>
          {[["Be specific about the topic", "“React for beginners” beats “Web dev”"], ["Set clear learning goals", "Say what learners can build at the end"], ["Pick the right level", "AI adjusts depth and pace to match"]].map(([t, d], i) => (
            <div key={t} className="flex gap-3 py-2">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary-soft text-xs font-bold text-primary">{i + 1}</span>
              <div><div className="text-sm font-bold">{t}</div><div className="text-xs text-sub">{d}</div></div>
            </div>
          ))}
        </Card>
        <Card className="p-5">
          <h3 className="mb-3">Recent outlines</h3>
          {recent === null ? <p className="text-xs text-mute">Loading…</p> : recent.length === 0 ? <p className="text-xs text-mute">Your generated outlines will appear here.</p> : (
            <div className="space-y-2">
              {recent.map((o) => (
                <Link key={o.id} href={`/ai-tutor/outlines/${o.id}`} className="flex items-center gap-3 rounded-2xl bg-surface p-3 transition hover:bg-primary-soft/50">
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-primary"><BookOpen className="h-4 w-4" /></div>
                  <div className="min-w-0 flex-1"><div className="truncate text-sm font-bold">{o.topic}</div><div className="text-[11px] text-sub">{o.level} · {o.moduleCount} modules · {relTime(o.updatedAt)}</div></div>
                  {o.liveCourse ? <Badge tone={o.liveCourse.status === "PUBLISHED" ? "success" : "neutral"} dot={false}>{o.liveCourse.status === "PUBLISHED" ? "Published" : "Course draft"}</Badge> : <Badge tone="warning" dot={false}>Outline</Badge>}
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
