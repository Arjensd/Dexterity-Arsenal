"use client";
// [M1] Member 1 – Amed Rawnak Ishrak Bhuban (22299140)
// MODULE 3 / FEATURE 1 – Post a task: title, category, description, skills, budget, deadline (with a live preview)
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lightbulb, Plus, Send, X } from "lucide-react";
import { api } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { dateInput } from "@/lib/taskWork"; // [M4] date helper
import { TASK_CATEGORIES, type TaskCard } from "@/lib/tasks";
import { TaskCardView, TasksHeader } from "@/components/tasks/bits";
import { Button, Card, cx, inputCls, Label, useToast } from "@/components/ui";

const SUGGESTED: Record<string, string[]> = {
  Programming: ["React.js", "Next.js", "Node.js", "Python", "TypeScript", "SQL"], Design: ["Figma", "UI/UX Design", "Logo design", "Illustrator"],
  Writing: ["Copywriting", "SEO", "Translation", "Content writing"], "Data Science": ["Python", "Pandas", "Excel", "Data visualization"],
  Marketing: ["Facebook Ads", "SEO", "Social media"], "Video & Audio": ["Video editing", "Premiere Pro", "Subtitles"], Business: ["Excel", "Business plan", "Research"], Other: [],
};

export default function PostTask() {
  const { ready, user } = useRequireAuth();
  const router = useRouter();
  const toast = useToast();
  const [f, setF] = useState({ title: "", category: "Programming", description: "", budget: "", deadline: dateInput(new Date(Date.now() + 14 * 864e5)) });
  const [skills, setSkills] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const addSkill = (s: string) => { const v = s.trim(); if (v && !skills.includes(v) && skills.length < 10) setSkills([...skills, v]); setSkillInput(""); };
  const budget = Number(f.budget);
  const check = () => {
    const e: Record<string, string> = {};
    if (f.title.trim().length < 8) e.title = "At least 8 characters";
    if (f.description.trim().length < 30) e.description = "At least 30 characters";
    if (!skills.length) e.skills = "Add at least one skill";
    if (!(budget >= 500)) e.budget = "At least BDT 500";
    if (!f.deadline || new Date(`${f.deadline}T18:00:00`).getTime() < Date.now() + 864e5 / 2) e.deadline = "Pick a date from tomorrow on";
    setErrors(e);
    return !Object.keys(e).length;
  };
  const submit = async () => {
    if (!check()) return;
    setBusy(true);
    try {
      const r = await api<{ task: { id: string } }>("/tasks", { method: "POST", body: { title: f.title.trim(), category: f.category, description: f.description.trim(), skills, budgetBdt: budget, deadline: new Date(`${f.deadline}T18:00:00`).toISOString() } });
      toast("success", "Task posted — freelancers can apply now");
      router.push(`/tasks/${r.task.id}`);
    } catch (e) { toast("error", (e as Error).message); setBusy(false); }
  };

  const preview: TaskCard = {
    id: "preview", title: f.title || "Your task title", category: f.category, skills: skills.length ? skills : ["Skill"], budgetBdt: budget || 0, deadline: f.deadline,
    status: "OPEN", createdAt: new Date().toISOString(), preview: f.description || "Describe what you need, what's included and how you'll check the work.",
    daysLeft: Math.max(0, Math.ceil((new Date(`${f.deadline}T18:00:00`).getTime() - Date.now()) / 864e5)), proposals: 0, isMine: true,
    client: { id: user?.id ?? "", name: user?.name ?? "You", isVerified: !!user?.isVerified, ratingAvg: 0, ratingCount: 0 }, myApplication: null, match: null, hired: null,
  };
  const err = (k: string) => errors[k] && <p className="mt-1 text-[11px] font-bold text-danger">{errors[k]}</p>;
  if (!ready) return null;

  return (
    <div className="max-w-[1120px]">
      <TasksHeader title="Post a task" subtitle="Describe the work, set a budget and a deadline. Freelancers send proposals; you can negotiate and hire one." active={2} />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="space-y-5 p-6">
          <div><Label>Title</Label><input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} maxLength={120} className={inputCls} placeholder="e.g. Build a portfolio website for my design studio" />{err("title")}</div>
          <div>
            <Label>Category</Label>
            <div className="flex flex-wrap gap-2">
              {TASK_CATEGORIES.map((c) => <button key={c} type="button" onClick={() => setF({ ...f, category: c })} aria-pressed={f.category === c} className={cx("h-9 rounded-full border px-4 text-sm font-semibold", f.category === c ? "border-primary bg-primary text-white" : "border-ink-100 text-ink-700 hover:border-primary-light")}>{c}</button>)}
            </div>
          </div>
          <div>
            <Label>Description</Label>
            <textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} rows={6} maxLength={5000} className={inputCls} placeholder="What needs to be done? What should the freelancer deliver? Anything they must know?" />
            <div className="mt-1 flex justify-between text-[11px] text-mute"><span>{err("description")}</span><span>{f.description.length}/5000</span></div>
          </div>
          <div>
            <Label>Skills needed</Label>
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-ink-300/70 bg-white px-3 py-2 focus-within:border-primary">
              {skills.map((s) => <span key={s} className="flex items-center gap-1 rounded-full bg-primary-soft px-2.5 py-1 text-sm font-semibold text-primary">{s}<button onClick={() => setSkills(skills.filter((x) => x !== s))} aria-label={`Remove ${s}`}><X className="h-3.5 w-3.5" /></button></span>)}
              <input value={skillInput} onChange={(e) => setSkillInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addSkill(skillInput); } }} placeholder={skills.length ? "" : "Type a skill and press Enter"} className="min-w-[140px] flex-1 bg-transparent py-1 text-[15px] focus:outline-none" aria-label="Add a skill" />
            </div>
            {err("skills")}
            {SUGGESTED[f.category]?.filter((s) => !skills.includes(s)).length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-sub">Suggestions: {SUGGESTED[f.category].filter((s) => !skills.includes(s)).map((s) => <button key={s} onClick={() => addSkill(s)} className="flex items-center gap-0.5 rounded-full border border-ink-100 px-2 py-0.5 font-semibold hover:border-primary hover:text-primary"><Plus className="h-3 w-3" />{s}</button>)}</div>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Budget (BDT)</Label>
              <input type="number" min={500} step={100} value={f.budget} onChange={(e) => setF({ ...f, budget: e.target.value })} className={inputCls} placeholder="e.g. 15000" aria-label="Budget in BDT" />
              {err("budget") ?? <p className="mt-1 text-[11px] text-mute">Freelancers can bid above or below; you agree the final amount.</p>}
            </div>
            <div><Label>Deadline</Label><input type="date" min={dateInput(new Date(Date.now() + 864e5))} value={f.deadline} onChange={(e) => setF({ ...f, deadline: e.target.value })} className={inputCls} aria-label="Deadline" />{err("deadline")}</div>
          </div>
          <Button size="lg" className="w-full" loading={busy} onClick={submit}><Send className="h-4 w-4" /> Post task</Button>
        </Card>

        <div className="space-y-4 lg:sticky lg:top-4">
          <div className="text-xs font-bold uppercase tracking-wide text-mute">Preview</div>
          <div className="pointer-events-none"><TaskCardView t={preview} /></div>
          <Card className="p-5 text-sm text-ink-700">
            <div className="flex items-center gap-2 font-bold text-ink-900"><Lightbulb className="h-4 w-4 text-warning" /> Tips for good proposals</div>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sub">
              <li>Say exactly what you&apos;ll get at the end (files, links, pages…).</li>
              <li>Add the skills that matter — freelancers with them see your task first.</li>
              <li>After hiring, you split the work into milestones and pay step by step.</li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
