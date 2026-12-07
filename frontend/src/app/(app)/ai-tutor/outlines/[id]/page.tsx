"use client";
// [M4] Member 4 – Md. Abdullah (22299119)
// Module 2 / Feature 4 – Generated course outline: expand / rename / reorder / delete, refine with AI,
// regenerate, and "Save as live course" (creates a DRAFT course in Member 2's My Live Courses).
// API: GET/PATCH /course-outlines/:id · POST …/refine · POST …/regenerate · POST …/save
import { use, useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown, ArrowLeft, ArrowUp, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, ClipboardCheck, Clock, FileText, GripVertical,
  HelpCircle, Layers, Pencil, Radio, RefreshCw, Send, Sparkles, Trash2, Video, Wand2,
} from "lucide-react";
import { api } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import type { LessonType, Outline, OutlineModule } from "@/lib/aiTutor";
import { Badge, Button, Card, cx, Skeleton, useToast } from "@/components/ui";
import { Modal } from "@/components/Modal";

const TYPE: Record<LessonType, { icon: typeof Video; label: string; cls: string }> = {
  video: { icon: Video, label: "Video", cls: "bg-primary-soft text-primary" },
  article: { icon: FileText, label: "Article", cls: "bg-info/10 text-info" },
  quiz: { icon: HelpCircle, label: "Quiz", cls: "bg-warning/15 text-[#b45309]" },
  live: { icon: Radio, label: "Live", cls: "bg-danger/10 text-danger" },
  assignment: { icon: ClipboardCheck, label: "Assignment", cls: "bg-success/15 text-[#15803d]" },
};
const PRESETS = ["Add more hands-on projects", "Make it beginner-friendly", "Add a module on testing", "Shorten to 6 weeks"];

export default function OutlinePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { ready } = useRequireAuth();
  const toast = useToast();
  const router = useRouter();
  const [o, setO] = useState<Outline | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<number>(0);
  const [editing, setEditing] = useState(false);
  const [rename, setRename] = useState<{ m: number; l?: number; value: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [instruction, setInstruction] = useState("");
  const [saved, setSaved] = useState<{ id: string; title: string; modules: number; lessons: number } | null>(null);

  const load = useCallback(() => api<Outline>(`/course-outlines/${id}`).then(setO).catch((e) => setError(e.message)), [id]);
  useEffect(() => { if (ready) load(); }, [ready, load]);

  const locked = o?.status === "SAVED_TO_COURSE";
  const patch = async (modules: OutlineModule[]) => {
    if (!o) return;
    setO({ ...o, modules });
    try { setO(await api<Outline>(`/course-outlines/${id}`, { method: "PATCH", body: { modules } })); }
    catch (e) { toast("error", (e as Error).message); load(); }
  };
  const move = (i: number, d: -1 | 1) => {
    if (!o) return;
    const m = [...o.modules]; const j = i + d;
    if (j < 0 || j >= m.length) return;
    [m[i], m[j]] = [m[j], m[i]];
    patch(m); setOpen(j);
  };
  const saveRename = (e: FormEvent) => {
    e.preventDefault();
    if (!o || !rename || !rename.value.trim()) return setRename(null);
    const m = structuredClone(o.modules);
    if (rename.l === undefined) m[rename.m].title = rename.value.trim(); else m[rename.m].lessons[rename.l].title = rename.value.trim();
    setRename(null); patch(m);
  };
  const deleteLesson = (mi: number, li: number) => {
    if (!o) return;
    const m = structuredClone(o.modules);
    m[mi].lessons.splice(li, 1); patch(m);
  };
  const deleteModule = (mi: number) => { if (o && o.modules.length > 2) patch(o.modules.filter((_, i) => i !== mi)); };

  const refine = async (text: string) => {
    if (!text.trim()) return;
    setBusy("refine");
    try {
      const r = await api<{ outline: Outline; applied: string[] }>(`/course-outlines/${id}/refine`, { method: "POST", body: { instruction: text } });
      setO(r.outline); setInstruction(""); toast("success", r.applied.join(" · "));
    } catch (e) { toast("error", (e as Error).message); } finally { setBusy(null); }
  };
  const regenerate = async () => {
    setBusy("regen");
    try { setO(await api<Outline>(`/course-outlines/${id}/regenerate`, { method: "POST" })); setOpen(0); toast("success", "Outline regenerated."); }
    catch (e) { toast("error", (e as Error).message); } finally { setBusy(null); }
  };
  const save = async () => {
    setBusy("save");
    try {
      const r = await api<{ course: { id: string; title: string; modules: number; lessons: number } }>(`/course-outlines/${id}/save`, { method: "POST", body: {} });
      setSaved(r.course); load();
    } catch (e) { toast("error", (e as Error).message); } finally { setBusy(null); }
  };

  if (error) return <div className="rounded-3xl bg-danger/10 p-6 text-[#b91c1c]">{error}</div>;
  if (!o) return <div className="max-w-[1120px] space-y-5"><Skeleton className="h-24" /><Skeleton className="h-[560px]" /></div>;
  const by = o.generatedBy === "dexter-offline" ? "Dexter offline" : `OpenAI (${o.generatedBy})`;

  return (
    <div className="max-w-[1120px]">
      <Link href="/ai-tutor?mode=instructor" className="inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:underline"><ArrowLeft className="h-4 w-4" /> Back to generator</Link>
      <h1 className="mt-2">Generated course outline</h1>
      <p className="mt-1 text-sub">{o.topic}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {[[Layers, o.level], [BookOpen, `${o.modules.length} modules`], [Video, `${o.totalLessons} lessons`], [Clock, `${o.durationWeeks} weeks`], [Sparkles, `Generated by ${by}${o.generationMs >= 100 ? ` in ${(o.generationMs / 1000).toFixed(1)}s` : ""}`]].map(([Icon, t]) => {
          const I = Icon as typeof Video;
          return <span key={String(t)} className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-xs font-bold text-primary"><I className="h-3.5 w-3.5" /> {String(t)}</span>;
        })}
      </div>
      {locked && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-3xl bg-success/10 px-5 py-3 text-sm font-semibold text-[#15803d]">
          <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4" /> Saved as a draft live course — edit and publish it from My Live Courses.</span>
          {o.liveCourseId && <Link href={`/instructor/courses/${o.liveCourseId}`} className="font-bold underline">Open course</Link>}
        </div>
      )}

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div>
          <Card className="space-y-2 p-3">
            {o.modules.map((m, i) => {
              const isOpen = open === i;
              return (
                <div key={`${m.order}-${m.title}`} className={cx("rounded-3xl border transition", isOpen ? "border-primary-light bg-primary-soft/30" : "border-ink-100")}>
                  <div className="flex items-center gap-3 px-4 py-3">
                    {editing && !locked ? (
                      <div className="flex flex-col">
                        <button onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up" className="text-mute hover:text-primary disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
                        <button onClick={() => move(i, 1)} disabled={i === o.modules.length - 1} aria-label="Move down" className="text-mute hover:text-primary disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button>
                      </div>
                    ) : <GripVertical className="h-4 w-4 text-ink-300" />}
                    <span className={cx("grid h-9 w-9 shrink-0 place-items-center rounded-xl text-sm font-extrabold", isOpen ? "bg-primary text-white" : "bg-primary-soft text-primary")}>{i + 1}</span>
                    {rename?.m === i && rename.l === undefined ? (
                      <form onSubmit={saveRename} className="flex-1"><input autoFocus value={rename.value} onChange={(e) => setRename({ ...rename, value: e.target.value })} onBlur={saveRename} className="w-full rounded-xl border border-primary-light px-3 py-1.5 text-sm font-bold focus:outline-none" /></form>
                    ) : (
                      <button onClick={() => setOpen(isOpen ? -1 : i)} className="min-w-0 flex-1 text-left">
                        <div className="truncate font-bold">{m.title}</div>
                        <div className="text-xs text-sub">{m.lessons.length} lessons · {m.weeks}</div>
                      </button>
                    )}
                    {!locked && <button onClick={() => setRename({ m: i, value: m.title })} title="Rename module" className="rounded-full p-2 text-mute hover:bg-white hover:text-primary"><Pencil className="h-3.5 w-3.5" /></button>}
                    {editing && !locked && o.modules.length > 2 && <button onClick={() => deleteModule(i)} title="Delete module" className="rounded-full p-2 text-mute hover:bg-danger/10 hover:text-danger"><Trash2 className="h-3.5 w-3.5" /></button>}
                    <button onClick={() => setOpen(isOpen ? -1 : i)} aria-label={isOpen ? "Collapse" : "Expand"} className="rounded-full p-1 text-mute">{isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}</button>
                  </div>
                  {isOpen && (
                    <div className="space-y-1 border-t border-primary-light/60 px-4 py-2">
                      {m.lessons.map((l, j) => {
                        const T = TYPE[l.type];
                        return (
                          <div key={`${j}-${l.title}`} className="flex items-center gap-3 rounded-2xl px-2 py-2 hover:bg-white">
                            <span className={cx("grid h-8 w-8 shrink-0 place-items-center rounded-lg", T.cls)}><T.icon className="h-4 w-4" /></span>
                            {rename?.m === i && rename.l === j ? (
                              <form onSubmit={saveRename} className="flex-1"><input autoFocus value={rename.value} onChange={(e) => setRename({ ...rename, value: e.target.value })} onBlur={saveRename} className="w-full rounded-xl border border-primary-light px-3 py-1 text-sm focus:outline-none" /></form>
                            ) : <span className="min-w-0 flex-1 truncate text-sm"><span className="mr-2 text-sub">{i + 1}.{j + 1}</span>{l.title}</span>}
                            <span className="shrink-0 text-xs text-sub">{T.label} · {l.durationMin} min</span>
                            {!locked && <button onClick={() => setRename({ m: i, l: j, value: l.title })} title="Rename lesson" className="rounded-full p-1.5 text-mute hover:text-primary"><Pencil className="h-3.5 w-3.5" /></button>}
                            {editing && !locked && <button onClick={() => deleteLesson(i, j)} title="Delete lesson" className="rounded-full p-1.5 text-mute hover:text-danger"><Trash2 className="h-3.5 w-3.5" /></button>}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </Card>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={regenerate} loading={busy === "regen"} disabled={locked}><RefreshCw className="h-3.5 w-3.5" /> Regenerate</Button>
              <Button variant={editing ? "secondary" : "outline"} size="sm" onClick={() => setEditing((e) => !e)} disabled={locked}>{editing ? <><Check className="h-3.5 w-3.5" /> Done editing</> : <><Pencil className="h-3.5 w-3.5" /> Edit outline</>}</Button>
            </div>
            <Button onClick={save} loading={busy === "save"} disabled={locked}><CheckCircle2 className="h-4 w-4" /> {locked ? "Saved as live course" : "Save as live course"}</Button>
          </div>
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <h3 className="mb-3 flex items-center gap-2"><CheckCircle2 className="h-5 w-5 text-[#15803d]" /> Learning outcomes</h3>
            {o.learningOutcomes.map((x) => <div key={x} className="flex gap-2.5 py-1.5 text-sm text-ink-700"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#15803d]" />{x}</div>)}
          </Card>
          <Card className="bg-primary-soft/50 p-5">
            <h3 className="flex items-center gap-2"><Wand2 className="h-5 w-5 text-primary" /> Refine with AI</h3>
            <p className="mb-3 text-xs text-sub">Ask AI to adjust the outline</p>
            <div className="space-y-2">
              {PRESETS.map((p) => (
                <button key={p} disabled={locked || !!busy} onClick={() => refine(p)} className="flex w-full items-center justify-between rounded-2xl bg-white px-4 py-2.5 text-left text-sm font-semibold text-primary transition hover:shadow-sm disabled:opacity-50">
                  {p} <ChevronRight className="h-4 w-4" />
                </button>
              ))}
            </div>
            <form onSubmit={(e) => { e.preventDefault(); refine(instruction); }} className="mt-3 flex items-center gap-2 rounded-full bg-white py-1 pl-4 pr-1">
              <input value={instruction} onChange={(e) => setInstruction(e.target.value)} disabled={locked} placeholder="Tell AI what to change…" className="flex-1 bg-transparent text-sm focus:outline-none" aria-label="Refine instruction" />
              <button type="submit" disabled={locked || !instruction.trim() || !!busy} aria-label="Refine" className="grid h-9 w-9 place-items-center rounded-full bg-primary text-white disabled:opacity-40">
                {busy === "refine" ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </button>
            </form>
          </Card>
        </div>
      </div>

      <Modal open={!!saved} onClose={() => setSaved(null)}>
        {saved && (
          <div className="p-8 text-center">
            <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-primary-soft"><div className="grid h-12 w-12 place-items-center rounded-full bg-primary text-white"><BookOpen className="h-6 w-6" /></div></div>
            <h2 className="mt-5">Outline saved to your course!</h2>
            <p className="mt-2 text-sub">“{saved.title}” is now a draft in My Live Courses with {saved.modules} modules and {saved.lessons} lessons. Add your plans, classes and resources to publish it.</p>
            <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-warning/15 px-3 py-1 text-xs font-semibold text-[#b45309]"><Clock className="h-3 w-3" /> Status: Draft — not visible to learners yet</div>
            <div className="mt-7 grid grid-cols-2 gap-3">
              <Button variant="outline" className="whitespace-nowrap" onClick={() => router.push("/ai-tutor?mode=instructor")}>Generate another</Button>
              <Button className="whitespace-nowrap" onClick={() => router.push(`/instructor/courses/${saved.id}`)}><Sparkles className="h-4 w-4" /> Open the course</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
