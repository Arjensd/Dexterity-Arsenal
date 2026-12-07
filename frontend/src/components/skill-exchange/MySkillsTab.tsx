"use client";
// [M1] Member 1 – Amed Rawnak Ishrak Bhuban (22299140)
// Tab 1 · My Skills – skills I can teach / want to learn + exchange preferences
// API: GET /skill-exchange/me · POST /skill-exchange/skills · PATCH/DELETE /skill-exchange/skills/:id · PUT /skill-exchange/preferences
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Award, CheckCircle2, Clock, GripVertical, MapPin, Pencil, Plus, Sparkles, Target, Trash2, X } from "lucide-react";
import { api } from "@/lib/api";
import { levelLabel, type ExFormat, type ExSkill, type Level, type MySkills } from "@/lib/skillExchange";
import { Button, Card, cx, inputCls, Skeleton, useToast } from "@/components/ui";
import { LevelBadge, Segmented, SectionLabel } from "./bits";

const LEVELS: Level[] = ["BEGINNER", "INTERMEDIATE", "ADVANCED", "EXPERT"];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const TIME_SLOTS = ["Mornings · 9–11 AM", "Afternoons · 3–5 PM", "Evenings · 6–8 PM", "Evenings · 6–9 PM", "Evenings · 7–9 PM", "Evenings · 8–10 PM", "Late night · 9–11 PM"];
const LANGUAGES = ["Bangla", "English", "Hindi", "Arabic", "Urdu"];

type Pref = { format: ExFormat; sessionType: "ONE_ON_ONE" | "SMALL_GROUP"; days: string[]; timeSlot: string; location: string; languages: string[] };

export function MySkillsTab({ onFindPartners }: { onFindPartners: () => void }) {
  const toast = useToast();
  const [data, setData] = useState<MySkills | null>(null);
  const [pref, setPref] = useState<Pref | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api<MySkills>("/skill-exchange/me");
      setData(d);
      setPref({
        format: d.preference?.format ?? "ONLINE", sessionType: d.preference?.sessionType ?? "ONE_ON_ONE", days: d.preference?.days ?? [],
        timeSlot: d.preference?.timeSlot ?? "Evenings · 6–9 PM", location: d.preference?.location ?? "", languages: d.languages,
      });
    } catch (e) { toast("error", (e as Error).message); }
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  const setP = <K extends keyof Pref>(k: K, v: Pref[K]) => { setPref((p) => (p ? { ...p, [k]: v } : p)); setDirty(true); };

  const savePrefs = async () => {
    if (!pref) return false;
    setSaving(true);
    try {
      await api("/skill-exchange/preferences", { method: "PUT", body: { ...pref, location: pref.location || null } });
      setDirty(false); toast("success", "Exchange preferences saved."); await load(); return true;
    } catch (e) { toast("error", (e as Error).message); return false; } finally { setSaving(false); }
  };

  if (!data || !pref) return <div className="grid gap-5 lg:grid-cols-2"><Skeleton className="h-72" /><Skeleton className="h-72" /></div>;
  const total = data.teach.length + data.learn.length;

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-2">
        <SkillList type="TEACH" items={data.teach} onChange={load} icon={Award} title="Skills I can teach" subtitle="Shown to learners looking for these skills" addLabel="Add a skill you can teach" />
        <SkillList type="LEARN" items={data.learn} onChange={load} icon={Target} title="Skills I want to learn" subtitle="We match you with people who teach these" addLabel="Add a skill you want to learn" />
      </div>

      <Card className="p-6">
        <h3>Exchange preferences</h3>
        <p className="text-sm text-sub">Helps the matching engine find partners with compatible schedules</p>
        <div className="mt-5 grid gap-x-8 gap-y-5 md:grid-cols-2 xl:grid-cols-[auto_auto_1fr]">
          <div><SectionLabel>Format</SectionLabel><Segmented value={pref.format} onChange={(v) => setP("format", v)} options={[["ONLINE", "Online"], ["OFFLINE", "Offline"], ["BOTH", "Both"]]} /></div>
          <div><SectionLabel>Session type</SectionLabel><Segmented value={pref.sessionType} onChange={(v) => setP("sessionType", v)} options={[["ONE_ON_ONE", "1-on-1"], ["SMALL_GROUP", "Small group"]]} /></div>
          <div>
            <SectionLabel>Availability</SectionLabel>
            <div className="flex flex-wrap gap-1.5">
              {DAYS.map((d) => {
                const on = pref.days.includes(d);
                return (
                  <button key={d} type="button" onClick={() => setP("days", on ? pref.days.filter((x) => x !== d) : DAYS.filter((x) => x === d || pref.days.includes(x)))}
                    className={cx("h-9 w-12 rounded-full text-xs font-bold transition", on ? "bg-primary text-white" : "bg-muted text-sub hover:bg-primary-soft")}>{d}</button>
                );
              })}
            </div>
          </div>
          <div>
            <SectionLabel>Preferred time</SectionLabel>
            <div className="relative w-60">
              <Clock className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" />
              <select value={pref.timeSlot} onChange={(e) => setP("timeSlot", e.target.value)} className={cx(inputCls, "py-2.5 pl-10")}>
                {[...new Set([pref.timeSlot, ...TIME_SLOTS])].map((t) => <option key={t}>{t}</option>)}
              </select>
            </div>
          </div>
          <div>
            <SectionLabel>Languages</SectionLabel>
            <div className="flex flex-wrap gap-1.5">
              {LANGUAGES.map((l) => {
                const on = pref.languages.includes(l);
                return (
                  <button key={l} type="button" onClick={() => setP("languages", on ? pref.languages.filter((x) => x !== l) : [...pref.languages, l])}
                    className={cx("h-8 rounded-full px-3.5 text-xs font-semibold transition", on ? "bg-primary-soft text-primary" : "border border-dashed border-ink-300 text-mute hover:text-ink-700")}>
                    {on ? l : `+ ${l}`}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <SectionLabel>Location (for offline)</SectionLabel>
            <div className="relative w-64">
              <MapPin className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" />
              <input value={pref.location} onChange={(e) => setP("location", e.target.value)} placeholder="e.g. Mohakhali, Dhaka" className={cx(inputCls, "py-2.5 pl-10")} />
            </div>
          </div>
        </div>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm text-sub">
          <CheckCircle2 className="h-4 w-4 text-success" /> {total} skill{total === 1 ? "" : "s"} listed · Your exchange profile is {data.profileComplete}% complete
          {dirty && <span className="font-bold text-warning">· unsaved changes</span>}
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={savePrefs} loading={saving} disabled={!dirty}>Save changes</Button>
          <Button onClick={async () => { if (!dirty || (await savePrefs())) onFindPartners(); }} disabled={!data.teach.length || !data.learn.length}>
            <Sparkles className="h-4 w-4" /> Find Matching Partners
          </Button>
        </div>
      </div>
    </div>
  );
}

function SkillList({ type, items, onChange, icon: Icon, title, subtitle, addLabel }: {
  type: "TEACH" | "LEARN"; items: ExSkill[]; onChange: () => void; icon: typeof Award; title: string; subtitle: string; addLabel: string;
}) {
  const toast = useToast();
  const [name, setName] = useState("");
  const [level, setLevel] = useState<Level | "">("");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);

  const add = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setAdding(true);
    try {
      await api("/skill-exchange/skills", { method: "POST", body: { name, type, level: level || (type === "TEACH" ? "INTERMEDIATE" : "BEGINNER") } });
      toast("success", `Added “${name.trim()}”.`); setName(""); setLevel(""); onChange();
    } catch (err) { toast("error", (err as Error).message); } finally { setAdding(false); }
  };
  const remove = async (s: ExSkill) => {
    try { const r = await api<{ message: string }>(`/skill-exchange/skills/${s.id}`, { method: "DELETE" }); toast("success", r.message); onChange(); }
    catch (err) { toast("error", (err as Error).message); }
  };

  return (
    <Card className="p-5">
      <div className="mb-4 flex items-center gap-3">
        <div className={cx("grid h-11 w-11 place-items-center rounded-2xl", type === "TEACH" ? "bg-primary-soft text-primary" : "bg-success/15 text-[#15803d]")}><Icon className="h-5 w-5" /></div>
        <div><h3 className="leading-tight">{title}</h3><div className="text-xs text-sub">{subtitle}</div></div>
      </div>
      <div className="space-y-2">
        {items.length === 0 && <div className="rounded-2xl bg-surface px-4 py-4 text-center text-xs text-mute">No skills yet — add your first one below.</div>}
        {items.map((s) => editing === s.id ? (
          <EditRow key={s.id} skill={s} onDone={() => { setEditing(null); onChange(); }} onCancel={() => setEditing(null)} />
        ) : (
          <div key={s.id} className="flex items-center gap-2 rounded-2xl border border-ink-100 px-3 py-2.5 hover:border-primary-light/60">
            <GripVertical className="h-4 w-4 text-ink-300" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-bold">{s.name}</div>
              <div className="truncate text-xs text-sub">
                {type === "TEACH" ? [s.years ? `${s.years} year${s.years > 1 ? "s" : ""}` : null, s.note].filter(Boolean).join(" · ") || "Add years of experience" : s.note || "Add a goal"}
              </div>
            </div>
            <LevelBadge level={s.level} />
            <button onClick={() => setEditing(s.id)} title="Edit" className="rounded-full p-2 text-mute hover:bg-primary-soft hover:text-primary"><Pencil className="h-3.5 w-3.5" /></button>
            <button onClick={() => remove(s)} title="Remove" className="rounded-full p-2 text-mute hover:bg-danger/10 hover:text-danger"><Trash2 className="h-3.5 w-3.5" /></button>
          </div>
        ))}
        <form onSubmit={add} className="flex items-center gap-2 rounded-2xl border border-dashed border-primary-light/70 px-3 py-2 focus-within:border-primary">
          <Plus className={cx("h-4 w-4", type === "TEACH" ? "text-primary" : "text-[#15803d]")} />
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder={addLabel}
            className={cx("flex-1 bg-transparent text-sm font-semibold focus:outline-none", type === "TEACH" ? "placeholder:text-primary" : "placeholder:text-[#15803d]")} />
          <select value={level} onChange={(e) => setLevel(e.target.value as Level | "")} className="h-8 rounded-full bg-muted px-3 text-xs font-semibold text-sub" aria-label="Level">
            <option value="">Level</option>
            {LEVELS.map((l) => <option key={l} value={l}>{levelLabel(l)}</option>)}
          </select>
          {name.trim() && <Button size="sm" loading={adding}>Add</Button>}
        </form>
      </div>
    </Card>
  );
}

function EditRow({ skill, onDone, onCancel }: { skill: ExSkill; onDone: () => void; onCancel: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ name: skill.name, level: skill.level, years: skill.years?.toString() ?? "", note: skill.note ?? "" });
  const [saving, setSaving] = useState(false);
  const save = async (e: FormEvent) => {
    e.preventDefault(); setSaving(true);
    try { await api(`/skill-exchange/skills/${skill.id}`, { method: "PATCH", body: f }); toast("success", "Skill updated."); onDone(); }
    catch (err) { toast("error", (err as Error).message); } finally { setSaving(false); }
  };
  return (
    <form onSubmit={save} className="pop-in space-y-2 rounded-2xl border border-primary-light bg-primary-soft/40 p-3">
      <div className="flex gap-2">
        <input className={cx(inputCls, "py-2")} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} aria-label="Skill name" />
        <select className={cx(inputCls, "w-44 py-2")} value={f.level} onChange={(e) => setF({ ...f, level: e.target.value as Level })} aria-label="Level">
          {LEVELS.map((l) => <option key={l} value={l}>{levelLabel(l)}</option>)}
        </select>
      </div>
      <div className="flex gap-2">
        {skill.type === "TEACH" && <input type="number" min={0} max={60} className={cx(inputCls, "w-28 py-2")} placeholder="Years" value={f.years} onChange={(e) => setF({ ...f, years: e.target.value })} />}
        <input className={cx(inputCls, "py-2")} placeholder={skill.type === "TEACH" ? "Note (e.g. Taught 12 peers)" : "Goal (e.g. Goal: play basic chords)"} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}><X className="h-3.5 w-3.5" /> Cancel</Button>
        <Button size="sm" loading={saving}>Save</Button>
      </div>
    </form>
  );
}
