"use client";
// [M1] Member 1 – Amed Rawnak Ishrak Bhuban (22299140)
// MODULE 2 / FEATURE 1 – Create a course: basics, curriculum (sections + video / text / quiz lessons with uploads),
// thumbnail, pricing, publishing checklist → Submit for review (Figma 2.4) → "Course submitted" modal (Figma 2.5)
import Link from "next/link";
import { use, useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown, ArrowUp, Check, CheckCircle2, ChevronDown, Clock, Eye, EyeOff, FileText, GripVertical, HelpCircle, ImagePlus, Paperclip, Pencil, Plus, Search, Send, Trash2, Upload, Video, X,
} from "lucide-react";
import { api } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import {
  CATEGORIES, LEVELS, THUMBS, duration, fileSize, uploadWithProgress, videoMinutes, type EditorCourse, type EditorLesson, type LessonType,
} from "@/lib/courseMarketplace";
import { CoursesHeader, Thumb } from "@/components/course-marketplace/bits";
import { Modal } from "@/components/Modal";
import { Button, Card, cx, inputCls, Label, Skeleton, useToast } from "@/components/ui";

type Basics = Pick<EditorCourse, "title" | "subtitle" | "category" | "level" | "language" | "priceBdt" | "compareAtBdt" | "allowPreview" | "whatYouLearn">;
const pick = (c: EditorCourse): Basics => ({ title: c.title, subtitle: c.subtitle, category: c.category, level: c.level, language: c.language, priceBdt: c.priceBdt, compareAtBdt: c.compareAtBdt, allowPreview: c.allowPreview, whatYouLearn: c.whatYouLearn });
const selectCls = cx(inputCls, "py-2.5");
const ICON: Record<LessonType, typeof Video> = { VIDEO: Video, TEXT: FileText, QUIZ: HelpCircle };

export default function CourseEditor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { ready } = useRequireAuth();
  const router = useRouter();
  const toast = useToast();
  const [c, setC] = useState<EditorCourse | null>(null);
  const [form, setForm] = useState<Basics | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const [renaming, setRenaming] = useState<{ id: string; title: string } | null>(null);
  const [addLesson, setAddLesson] = useState<string | null>(null); // section id
  const [uploads, setUploads] = useState<Record<string, { name: string; pct: number }>>({}); // key: lesson id or temp id
  const [dragOver, setDragOver] = useState(false);
  const [newOutcome, setNewOutcome] = useState("");
  const dropInput = useRef<HTMLInputElement>(null);
  const thumbInput = useRef<HTMLInputElement>(null);

  const apply = useCallback((d: EditorCourse) => { setC(d); setForm((f) => f ?? pick(d)); }, []);
  useEffect(() => { if (ready) api<EditorCourse>(`/courses/${id}/edit`).then(apply).catch((e) => setError(e.message)); }, [ready, id, apply]);

  const editable = c?.status === "DRAFT" || c?.status === "REJECTED";
  const dirty = !!(c && form && JSON.stringify(form) !== JSON.stringify(pick(c)));
  const run = async (fn: () => Promise<EditorCourse | void>, ok?: string) => {
    try { const d = await fn(); if (d) setC(d); if (ok) toast("success", ok); return true; }
    catch (e) { toast("error", (e as Error).message); return false; }
  };

  const saveDraft = async (quiet = false) => {
    if (!form) return true;
    setSaving(true);
    const okd = await run(async () => {
      const d = await api<EditorCourse>(`/courses/${id}`, { method: "PATCH", body: { ...form, subtitle: form.subtitle || null } });
      setForm(pick(d));
      return d;
    }, quiet ? undefined : "Draft saved");
    setSaving(false);
    return okd;
  };
  const submit = async () => {
    setSubmitting(true);
    if (dirty && !(await saveDraft(true))) { setSubmitting(false); return; }
    const okd = await run(async () => (await api<{ course: EditorCourse }>(`/courses/${id}/submit`, { method: "POST" })).course);
    setSubmitting(false);
    if (okd) setSubmitted(true);
  };

  const uploadVideo = async (lessonId: string, file: File) => {
    const minutes = await videoMinutes(file);
    const fd = new FormData();
    fd.append("file", file);
    if (minutes) fd.append("durationMin", String(minutes));
    setUploads((u) => ({ ...u, [lessonId]: { name: file.name, pct: 0 } }));
    await run(() => uploadWithProgress<EditorCourse>(`/courses/lessons/${lessonId}/video`, fd, (pct) => setUploads((u) => ({ ...u, [lessonId]: { name: file.name, pct } }))), `Uploaded ${file.name}`);
    setUploads(({ [lessonId]: _, ...rest }) => rest);
  };
  /** drop zone: every dropped video becomes a new video lesson in the last section */
  const dropFiles = async (files: FileList | null) => {
    if (!c || !files?.length) return;
    let section = c.sections.at(-1);
    if (!section) {
      const r = await api<{ course: EditorCourse }>(`/courses/${id}/sections`, { method: "POST", body: { title: "Getting started" } }).catch((e) => { toast("error", e.message); return null; });
      if (!r) return;
      setC(r.course);
      section = r.course.sections.at(-1)!;
    }
    for (const file of Array.from(files)) {
      if (!/\.(mp4|mov|webm|mkv)$/i.test(file.name)) { toast("error", `${file.name}: only MP4 / MOV / WEBM videos`); continue; }
      const temp = `new-${file.name}-${Date.now()}`;
      const fd = new FormData();
      fd.append("title", file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").replace(/^\d+(\s\d+)*\s/, "").replace(/^./, (x) => x.toUpperCase()));
      fd.append("type", "VIDEO");
      fd.append("durationMin", String(await videoMinutes(file)));
      fd.append("file", file);
      setUploads((u) => ({ ...u, [temp]: { name: file.name, pct: 0 } }));
      await run(async () => (await uploadWithProgress<{ course: EditorCourse }>(`/courses/sections/${section!.id}/lessons`, fd, (pct) => setUploads((u) => ({ ...u, [temp]: { name: file.name, pct } })))).course, `Uploaded ${file.name}`);
      setUploads(({ [temp]: _, ...rest }) => rest);
    }
  };

  if (error) return <div className="max-w-[1120px]"><CoursesHeader title="Create a new course" active={2} /><Card className="p-10 text-center text-sub">{error}</Card></div>;
  if (!c || !form) return <div className="max-w-[1120px] space-y-4"><Skeleton className="h-12 w-1/3" /><div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_330px]"><Skeleton className="h-[640px] rounded-3xl" /><Skeleton className="h-[640px] rounded-3xl" /></div></div>;

  const check = Object.fromEntries(c.checklist.map((x) => [x.key, x]));
  const steps = [
    { label: "Basics", done: check.basics.done }, { label: "Curriculum", done: check.lessons.done },
    { label: "Pricing", done: check.price.done }, { label: "Submit", done: c.status === "PENDING_REVIEW" || c.status === "PUBLISHED" },
  ];
  const activeStep = steps.findIndex((s) => !s.done);
  const pendingNew = Object.entries(uploads).filter(([k]) => k.startsWith("new-"));

  return (
    <div className="max-w-[1120px]">
      <CoursesHeader title={c.status === "DRAFT" && !c.sections.length ? "Create a new course" : "Edit course"} subtitle="Build a video or text course and sell it on the Dexterity Arsenal marketplace." active={2}>
        <div className="mt-3 flex flex-wrap gap-2">
          {steps.map((s, i) => (
            <span key={s.label} className={cx("flex h-7 items-center gap-1.5 rounded-full px-3 text-xs font-bold",
              s.done ? "border border-success/40 bg-success/10 text-[#15803d]" : i === activeStep ? "bg-primary text-white" : "border border-ink-100 text-sub")}>
              {s.done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : <span>{i + 1}</span>} {s.label}
            </span>
          ))}
        </div>
      </CoursesHeader>

      {c.status === "PENDING_REVIEW" && <Banner tone="warning" icon={<Clock className="h-4 w-4" />}>Submitted for review — editing is locked until the admin team approves or sends it back.</Banner>}
      {c.status === "PUBLISHED" && <Banner tone="success" icon={<CheckCircle2 className="h-4 w-4" />}>Published — this course is live in the marketplace. <Link href={`/course-marketplace/${c.id}`} className="underline">View it</Link></Banner>}
      {c.status === "REJECTED" && <Banner tone="danger" icon={<X className="h-4 w-4" />}>Changes requested by the admin: {c.reviewNote ?? "see notifications"}. Fix them and submit again.</Banner>}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="space-y-5">
          {/* basics */}
          <Card className="p-6">
            <h3 className="text-lg font-bold">Course basics</h3>
            <fieldset disabled={!editable} className="mt-4 space-y-4">
              <div><Label>Course title</Label><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputCls} /></div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div><Label>Category</Label><select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={selectCls}>{CATEGORIES.map((x) => <option key={x}>{x}</option>)}</select></div>
                <div><Label>Level</Label><select value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })} className={selectCls}>{LEVELS.map((x) => <option key={x}>{x}</option>)}</select></div>
                <div><Label>Language</Label><select value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })} className={selectCls}>{["English", "Bangla", "Bangla + English"].map((x) => <option key={x}>{x}</option>)}</select></div>
              </div>
              <div><Label>Short description</Label><input value={form.subtitle ?? ""} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} placeholder="One sentence shown under the title" className={inputCls} maxLength={200} /></div>
              <div>
                <Label>What learners will learn</Label>
                <div className="flex flex-wrap gap-2">
                  {form.whatYouLearn.map((w, i) => (
                    <span key={i} className="flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-sm text-primary">
                      <Check className="h-3.5 w-3.5" /> {w}
                      {editable && <button type="button" onClick={() => setForm({ ...form, whatYouLearn: form.whatYouLearn.filter((_, j) => j !== i) })} aria-label={`Remove ${w}`}><X className="h-3.5 w-3.5" /></button>}
                    </span>
                  ))}
                </div>
                {editable && form.whatYouLearn.length < 8 && (
                  <div className="mt-2 flex gap-2">
                    <input value={newOutcome} onChange={(e) => setNewOutcome(e.target.value)} placeholder="e.g. Build 5 small projects" className={cx(inputCls, "py-2")}
                      onKeyDown={(e) => { if (e.key === "Enter" && newOutcome.trim().length > 1) { e.preventDefault(); setForm({ ...form, whatYouLearn: [...form.whatYouLearn, newOutcome.trim()] }); setNewOutcome(""); } }} />
                    <Button type="button" variant="secondary" size="sm" className="h-auto" disabled={newOutcome.trim().length < 2} onClick={() => { setForm({ ...form, whatYouLearn: [...form.whatYouLearn, newOutcome.trim()] }); setNewOutcome(""); }}>Add</Button>
                  </div>
                )}
              </div>
            </fieldset>
          </Card>

          {/* curriculum */}
          <Card className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold">Curriculum</h3>
                <p className="text-xs text-sub">{c.summary.sections} section{c.summary.sections === 1 ? "" : "s"} · {c.summary.lessons} lesson{c.summary.lessons === 1 ? "" : "s"} · {duration(c.summary.totalMinutes)} so far</p>
              </div>
              {editable && (
                <Button variant="secondary" size="sm" onClick={() => run(async () => (await api<{ course: EditorCourse }>(`/courses/${id}/sections`, { method: "POST", body: { title: `New section ${c.sections.length + 1}` } })).course, "Section added")}>
                  <Plus className="h-4 w-4" /> Add section
                </Button>
              )}
            </div>

            <div className="mt-4 space-y-3">
              {c.sections.map((s) => {
                const isClosed = !!closed[s.id];
                return (
                  <div key={s.id} className="overflow-hidden rounded-2xl border border-ink-100">
                    <div className="flex items-center gap-2 bg-muted/70 px-3 py-2.5">
                      <GripVertical className="h-4 w-4 text-mute" />
                      {renaming?.id === s.id ? (
                        <form className="flex flex-1 gap-2" onSubmit={async (e) => { e.preventDefault(); if (await run(() => api<EditorCourse>(`/courses/sections/${s.id}`, { method: "PATCH", body: { title: renaming.title } }))) setRenaming(null); }}>
                          <input autoFocus value={renaming.title} onChange={(e) => setRenaming({ id: s.id, title: e.target.value })} className={cx(inputCls, "py-1.5 text-sm")} aria-label="Section title" />
                          <Button size="sm" type="submit">Save</Button>
                          <Button size="sm" variant="ghost" type="button" onClick={() => setRenaming(null)}>Cancel</Button>
                        </form>
                      ) : (
                        <span className="flex-1 text-sm font-bold text-ink-900">Section {s.order}: {s.title}</span>
                      )}
                      {editable && renaming?.id !== s.id && (
                        <>
                          <IconBtn label="Rename section" onClick={() => setRenaming({ id: s.id, title: s.title })}><Pencil className="h-4 w-4" /></IconBtn>
                          <IconBtn label="Delete section" onClick={() => confirm(`Delete "${s.title}" and its ${s.lessons.length} lesson(s)?`) && run(() => api<EditorCourse>(`/courses/sections/${s.id}`, { method: "DELETE" }), "Section deleted")}><Trash2 className="h-4 w-4" /></IconBtn>
                        </>
                      )}
                      <IconBtn label={isClosed ? "Expand" : "Collapse"} onClick={() => setClosed((x) => ({ ...x, [s.id]: !isClosed }))}><ChevronDown className={cx("h-4 w-4 transition", !isClosed && "rotate-180")} /></IconBtn>
                    </div>
                    {!isClosed && (
                      <div className="divide-y divide-ink-100">
                        {s.lessons.map((l, i) => (
                          <LessonRow key={l.id} l={l} n={`${s.order}.${l.order}`} first={i === 0} last={i === s.lessons.length - 1} editable={editable} upload={uploads[l.id]}
                            onVideo={(f) => uploadVideo(l.id, f)}
                            onPatch={(body, msg) => run(() => api<EditorCourse>(`/courses/lessons/${l.id}`, { method: "PATCH", body }), msg)}
                            onDelete={() => confirm(`Delete lesson "${l.title}"?`) && run(() => api<EditorCourse>(`/courses/lessons/${l.id}`, { method: "DELETE" }), "Lesson deleted")}
                            onResource={(f) => { const fd = new FormData(); fd.append("file", f); run(() => uploadWithProgress<EditorCourse>(`/courses/lessons/${l.id}/resources`, fd, () => {}), `Attached ${f.name}`); }}
                            onRemoveResource={(rid) => run(() => api<EditorCourse>(`/courses/resources/${rid}`, { method: "DELETE" }), "Resource removed")} />
                        ))}
                        {s.id === c.sections.at(-1)?.id && pendingNew.map(([k, u]) => (
                          <div key={k} className="flex items-center gap-3 px-4 py-3">
                            <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary-soft text-primary"><Video className="h-4 w-4" /></span>
                            <span className="flex-1 truncate text-sm font-semibold">{u.name}</span>
                            <UploadBar pct={u.pct} />
                          </div>
                        ))}
                        {editable && (
                          <button onClick={() => setAddLesson(s.id)} className="flex w-full items-center gap-2 px-4 py-2.5 text-sm font-bold text-primary hover:bg-primary-soft/50"><Plus className="h-4 w-4" /> Add lesson</button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
              {c.sections.length === 0 && <p className="rounded-2xl bg-muted/60 px-4 py-6 text-center text-sm text-sub">No sections yet. Add a section, then upload lessons into it.</p>}
            </div>

            {editable && (
              <>
                <button onClick={() => dropInput.current?.click()} onDragOver={(e) => { e.preventDefault(); setDragOver(true); }} onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => { e.preventDefault(); setDragOver(false); dropFiles(e.dataTransfer.files); }}
                  className={cx("mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-5 text-sm font-semibold transition", dragOver ? "border-primary bg-primary-soft text-primary" : "border-primary-light/60 text-sub hover:border-primary hover:text-primary")}>
                  <Upload className="h-4 w-4" /> Drag video files here or click to upload · MP4 / MOV up to 500 MB
                </button>
                <input ref={dropInput} type="file" accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm" multiple hidden onChange={(e) => { dropFiles(e.target.files); e.target.value = ""; }} />
              </>
            )}
          </Card>
        </div>

        {/* right column */}
        <div className="space-y-5 lg:sticky lg:top-4">
          <Card className="p-5">
            <h4 className="font-bold">Thumbnail</h4>
            <Thumb course={{ title: form.title || "Your course", category: form.category, thumbColor: c.thumbColor, thumbnailUrl: c.thumbnailUrl ? `${c.thumbnailUrl}?v=${new Date(c.updatedAt).getTime()}` : null }} className="mt-3 aspect-video rounded-2xl" />
            {editable && (
              <>
                <div className="mt-3 flex items-center gap-2">
                  <button onClick={() => thumbInput.current?.click()} className="flex h-8 items-center gap-1.5 rounded-full border border-ink-100 px-3 text-xs font-bold text-ink-700 hover:border-primary-light"><ImagePlus className="h-3.5 w-3.5" /> Change image</button>
                  <span className="text-[11px] text-mute">1280×720 recommended</span>
                </div>
                <div className="mt-3 flex gap-2" role="radiogroup" aria-label="Thumbnail colour">
                  {Object.entries(THUMBS).map(([k, g]) => (
                    <button key={k} role="radio" aria-checked={c.thumbColor === k && !c.thumbnailUrl} aria-label={k}
                      onClick={() => run(() => api<EditorCourse>(`/courses/${id}`, { method: "PATCH", body: { thumbColor: k } }))}
                      className={cx("h-7 w-7 rounded-full bg-gradient-to-br ring-offset-2", g, c.thumbColor === k && "ring-2 ring-primary")} />
                  ))}
                </div>
                <input ref={thumbInput} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => {
                  const f = e.target.files?.[0]; e.target.value = "";
                  if (f) { const fd = new FormData(); fd.append("thumbnail", f); run(() => uploadWithProgress<EditorCourse>(`/courses/${id}/thumbnail`, fd, () => {}), "Thumbnail updated"); }
                }} />
              </>
            )}
          </Card>

          <Card className="p-5">
            <h4 className="font-bold">Pricing</h4>
            <fieldset disabled={!editable}>
              <Label>Course price</Label>
              <div className="flex items-center gap-2 rounded-2xl border border-ink-300/70 bg-white px-4 focus-within:border-primary">
                <span className="text-sm font-bold text-sub">BDT</span>
                <input type="number" min={0} step={1} value={form.priceBdt ?? ""} placeholder="1,499" aria-label="Course price in BDT"
                  onChange={(e) => setForm({ ...form, priceBdt: e.target.value === "" ? null : Math.max(0, Math.round(Number(e.target.value))) })}
                  className="w-full bg-transparent py-3 text-[15px] font-bold text-ink-900 focus:outline-none" />
              </div>
              <p className="mt-1 text-[11px] text-mute">Set 0 for a free course.</p>
              <label className="mt-4 flex cursor-pointer items-center justify-between gap-3 text-sm font-semibold text-ink-700">
                Allow free preview lessons
                <button type="button" role="switch" aria-checked={form.allowPreview} onClick={() => setForm({ ...form, allowPreview: !form.allowPreview })}
                  className={cx("relative h-6 w-11 rounded-full transition", form.allowPreview ? "bg-primary" : "bg-ink-300")}>
                  <span className={cx("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition", form.allowPreview ? "left-[22px]" : "left-0.5")} />
                </button>
              </label>
              <p className="mt-1 text-[11px] text-mute">You earn 85% of each sale{form.priceBdt ? ` (BDT ${Math.round(form.priceBdt * 0.85).toLocaleString()})` : ""}.</p>
            </fieldset>
          </Card>

          <Card className="p-5">
            <h4 className="font-bold">Ready to publish?</h4>
            <ul className="mt-3 space-y-2.5">
              {c.checklist.map((x) => (
                <li key={x.key} className="flex items-start gap-2.5 text-sm">
                  {x.done ? <CheckCircle2 className="mt-px h-5 w-5 shrink-0 fill-success text-white" /> : x.pending || (x.key === "lessons" && x.detail) ? <Clock className="mt-px h-5 w-5 shrink-0 text-warning" /> : <span className="mt-px h-5 w-5 shrink-0 rounded-full border-2 border-ink-300" />}
                  <span className={cx(x.done ? "text-ink-900" : "text-ink-700")}>{x.label}{x.detail && !x.done ? ` (${x.detail})` : ""}{x.pending ? " · pending" : ""}</span>
                </li>
              ))}
            </ul>
            {editable && (
              <div className="mt-5 flex gap-2">
                <Button variant="outline" className="flex-1 px-3 text-sm" onClick={() => saveDraft()} loading={saving} disabled={!dirty}>Save draft</Button>
                <Button className="flex-[1.5] whitespace-nowrap px-3 text-sm" onClick={submit} loading={submitting}><Send className="h-4 w-4" /> Submit for review</Button>
              </div>
            )}
            {dirty && editable && <p className="mt-2 text-[11px] font-semibold text-[#b45309]">You have unsaved changes.</p>}
            <p className="mt-2 text-[11px] text-mute">Courses go live after admin approval.</p>
          </Card>
        </div>
      </div>

      <AddLessonModal sectionId={addLesson} onClose={() => setAddLesson(null)} onSaved={(d) => { setC(d); setAddLesson(null); }} />

      <Modal open={submitted} onClose={() => setSubmitted(false)} className="max-w-[460px]">
        <div className="px-8 pb-8 pt-9 text-center">
          <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-primary-soft"><div className="grid h-12 w-12 place-items-center rounded-full bg-primary text-white"><Send className="h-5 w-5" /></div></div>
          <h3 className="mt-5 text-2xl font-extrabold">Course submitted for review!</h3>
          <p className="mt-2 text-sm leading-relaxed text-sub">&ldquo;{c.title}&rdquo; has been sent to the admin team. Once approved, it will appear in the Course Marketplace for learners to buy.</p>
          <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-warning/15 px-3 py-1 text-xs font-bold text-[#b45309]"><Clock className="h-3.5 w-3.5" /> Status: Pending approval · usually 24–48 h</span>
          <div className="mt-7 grid grid-cols-2 gap-3">
            <Button variant="outline" onClick={() => setSubmitted(false)}>Back to editor</Button>
            <Button onClick={() => router.push("/course-marketplace")}><Search className="h-4 w-4" /> Go to marketplace</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function Banner({ tone, icon, children }: { tone: "warning" | "success" | "danger"; icon: React.ReactNode; children: React.ReactNode }) {
  const t = { warning: "bg-warning/15 text-[#b45309]", success: "bg-success/15 text-[#15803d]", danger: "bg-danger/10 text-[#b91c1c]" }[tone];
  return <div className={cx("mb-4 flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold", t)}>{icon}<span>{children}</span></div>;
}

const IconBtn = ({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) => (
  <button type="button" onClick={onClick} aria-label={label} title={label} className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-mute hover:bg-white hover:text-primary disabled:opacity-40">{children}</button>
);

const UploadBar = ({ pct }: { pct: number }) => (
  <span className="flex items-center gap-2 text-xs font-bold text-primary">Uploading {pct}%<span className="h-1.5 w-28 overflow-hidden rounded-full bg-primary-soft"><span className="block h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} /></span></span>
);

function LessonRow({ l, n, first, last, editable, upload, onVideo, onPatch, onDelete, onResource, onRemoveResource }: {
  l: EditorLesson; n: string; first: boolean; last: boolean; editable: boolean; upload?: { name: string; pct: number };
  onVideo: (f: File) => void; onPatch: (body: object, msg?: string) => void; onDelete: () => void; onResource: (f: File) => void; onRemoveResource: (id: string) => void;
}) {
  const Icon = ICON[l.type];
  const videoIn = useRef<HTMLInputElement>(null);
  const resIn = useRef<HTMLInputElement>(null);
  const [edit, setEdit] = useState<string | null>(null);
  const sub = l.type === "VIDEO" ? `Video · ${l.hasVideo ? `${l.durationMin} min${l.videoBytes ? ` · ${fileSize(l.videoBytes)}` : ""}` : "no file yet"}` : l.type === "TEXT" ? "Text lesson" : `Quiz · ${l.quiz?.length ?? 0} questions`;
  return (
    <div className="px-4 py-3">
      <div className="flex items-center gap-3">
        <GripVertical className="h-4 w-4 shrink-0 text-mute" />
        <span className={cx("grid h-8 w-8 shrink-0 place-items-center rounded-lg", l.type === "QUIZ" ? "bg-warning/15 text-warning" : "bg-primary-soft text-primary")}><Icon className="h-4 w-4" /></span>
        <div className="min-w-0 flex-1">
          {edit !== null ? (
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); onPatch({ title: edit }, "Lesson renamed"); setEdit(null); }}>
              <input autoFocus value={edit} onChange={(e) => setEdit(e.target.value)} className={cx(inputCls, "py-1.5 text-sm")} aria-label="Lesson title" />
              <Button size="sm" type="submit">Save</Button>
            </form>
          ) : (
            <>
              <div className="truncate text-sm font-semibold text-ink-900">{n} {l.title}{l.isPreview && <span className="ml-2 rounded-full bg-primary-soft px-2 py-0.5 text-[10px] font-bold text-primary">Free preview</span>}</div>
              <div className="text-xs text-sub">{sub}</div>
            </>
          )}
        </div>
        {upload ? <UploadBar pct={upload.pct} /> : l.state === "UPLOADED"
          ? <span className="flex items-center gap-1 rounded-full bg-success/15 px-2.5 py-1 text-[11px] font-bold text-[#15803d]"><Check className="h-3 w-3" strokeWidth={3} /> Uploaded</span>
          : l.type === "VIDEO" && editable
            ? <button onClick={() => videoIn.current?.click()} className="flex items-center gap-1 rounded-full bg-warning/15 px-2.5 py-1 text-[11px] font-bold text-[#b45309] hover:bg-warning/25"><Upload className="h-3 w-3" /> Draft · upload video</button>
            : <span className="rounded-full bg-warning/15 px-2.5 py-1 text-[11px] font-bold text-[#b45309]">Draft</span>}
        {editable && edit === null && (
          <div className="flex shrink-0 items-center">
            <IconBtn label="Rename" onClick={() => setEdit(l.title)}><Pencil className="h-3.5 w-3.5" /></IconBtn>
            <IconBtn label={l.isPreview ? "Make it paid-only" : "Make it a free preview"} onClick={() => onPatch({ isPreview: !l.isPreview }, l.isPreview ? "Lesson is paid-only now" : "Lesson is a free preview now")}>{l.isPreview ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}</IconBtn>
            {l.type === "VIDEO" && l.hasVideo && <IconBtn label="Replace video" onClick={() => videoIn.current?.click()}><Upload className="h-3.5 w-3.5" /></IconBtn>}
            <IconBtn label="Attach a resource" onClick={() => resIn.current?.click()}><Paperclip className="h-3.5 w-3.5" /></IconBtn>
            {!first && <IconBtn label="Move up" onClick={() => onPatch({ move: "up" })}><ArrowUp className="h-3.5 w-3.5" /></IconBtn>}
            {!last && <IconBtn label="Move down" onClick={() => onPatch({ move: "down" })}><ArrowDown className="h-3.5 w-3.5" /></IconBtn>}
            <IconBtn label="Delete lesson" onClick={onDelete}><Trash2 className="h-3.5 w-3.5" /></IconBtn>
          </div>
        )}
      </div>
      {l.resources.length > 0 && (
        <div className="ml-[76px] mt-2 flex flex-wrap gap-2">
          {l.resources.map((r) => (
            <span key={r.id} className="flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold text-sub">
              <Paperclip className="h-3 w-3" /> {r.name} · {fileSize(r.bytes)}
              {editable && <button onClick={() => onRemoveResource(r.id)} aria-label={`Remove ${r.name}`}><X className="h-3 w-3" /></button>}
            </span>
          ))}
        </div>
      )}
      <input ref={videoIn} type="file" accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onVideo(f); }} />
      <input ref={resIn} type="file" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onResource(f); }} />
    </div>
  );
}

/** Add a video / text / quiz lesson to a section */
function AddLessonModal({ sectionId, onClose, onSaved }: { sectionId: string | null; onClose: () => void; onSaved: (c: EditorCourse) => void }) {
  const toast = useToast();
  const [type, setType] = useState<LessonType>("VIDEO");
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [body, setBody] = useState("");
  const [minutes, setMinutes] = useState(5);
  const [preview, setPreview] = useState(false);
  const [quiz, setQuiz] = useState([{ question: "", options: ["", "", ""], answer: 0 }]);
  const [pct, setPct] = useState<number | null>(null);

  useEffect(() => { if (sectionId) { setType("VIDEO"); setTitle(""); setFile(null); setBody(""); setMinutes(5); setPreview(false); setQuiz([{ question: "", options: ["", "", ""], answer: 0 }]); setPct(null); } }, [sectionId]);

  const quizOk = quiz.every((q) => q.question.trim().length >= 3 && q.options.filter((o) => o.trim()).length >= 2 && q.options[q.answer]?.trim());
  const valid = title.trim().length >= 2 && (type !== "TEXT" || body.trim()) && (type !== "QUIZ" || quizOk);
  const save = async () => {
    if (!sectionId) return;
    const fd = new FormData();
    fd.append("title", title.trim());
    fd.append("type", type);
    fd.append("isPreview", String(preview));
    if (type === "VIDEO" && file) { fd.append("durationMin", String(await videoMinutes(file))); fd.append("file", file); }
    if (type === "TEXT") { fd.append("body", body); fd.append("durationMin", String(minutes)); }
    if (type === "QUIZ") {
      fd.append("quiz", JSON.stringify(quiz.map((q) => { const opts = q.options.map((o) => o.trim()); const kept = opts.filter(Boolean); return { question: q.question.trim(), options: kept, answer: kept.indexOf(opts[q.answer]) }; })));
      fd.append("durationMin", String(quiz.length * 2));
    }
    setPct(0);
    try {
      const r = await uploadWithProgress<{ message: string; course: EditorCourse }>(`/courses/sections/${sectionId}/lessons`, fd, setPct);
      toast("success", r.message);
      onSaved(r.course);
    } catch (e) { toast("error", (e as Error).message); setPct(null); }
  };

  return (
    <Modal open={!!sectionId} onClose={onClose} className="max-w-lg">
      <div className="max-h-[85vh] overflow-y-auto p-7">
        <h3 className="text-xl font-extrabold">Add a lesson</h3>
        <div className="mt-4 grid grid-cols-3 gap-1 rounded-full bg-muted p-1">
          {(["VIDEO", "TEXT", "QUIZ"] as LessonType[]).map((t) => {
            const I = ICON[t];
            return <button key={t} onClick={() => setType(t)} aria-pressed={type === t} className={cx("flex h-9 items-center justify-center gap-1.5 rounded-full text-sm font-bold", type === t ? "bg-white text-primary shadow-card" : "text-sub")}><I className="h-4 w-4" /> {t === "VIDEO" ? "Video" : t === "TEXT" ? "Text" : "Quiz"}</button>;
          })}
        </div>
        <div className="mt-4 space-y-4">
          <div><Label>Lesson title</Label><input value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} placeholder={type === "QUIZ" ? "Section quiz" : "e.g. Writing your first function"} /></div>
          {type === "VIDEO" && (
            <label className="flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 border-dashed border-primary-light/60 px-4 py-6 text-center text-sm text-sub hover:border-primary">
              <Upload className="h-5 w-5 text-primary" />
              {file ? <b className="text-ink-900">{file.name} · {fileSize(file.size)}</b> : <>Choose a video (MP4 / MOV / WEBM, up to 500 MB)<span className="text-xs text-mute">or leave empty to save it as a draft and upload later</span></>}
              <input type="file" accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm" hidden onChange={(e) => { const f = e.target.files?.[0] ?? null; setFile(f); if (f && !title) setTitle(f.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ")); }} />
            </label>
          )}
          {type === "TEXT" && (
            <>
              <div><Label>Lesson text</Label><textarea value={body} onChange={(e) => setBody(e.target.value)} rows={7} className={inputCls} placeholder={"### Heading\n\nWrite the lesson. Use - for bullet points and **bold**."} /></div>
              <div className="w-40"><Label>Reading time (min)</Label><input type="number" min={1} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className={inputCls} /></div>
            </>
          )}
          {type === "QUIZ" && (
            <div className="space-y-4">
              {quiz.map((q, i) => (
                <div key={i} className="rounded-2xl bg-muted/60 p-4">
                  <div className="flex items-center gap-2">
                    <input value={q.question} onChange={(e) => setQuiz(quiz.map((x, k) => (k === i ? { ...x, question: e.target.value } : x)))} placeholder={`Question ${i + 1}`} className={cx(inputCls, "py-2")} />
                    {quiz.length > 1 && <IconBtn label="Remove question" onClick={() => setQuiz(quiz.filter((_, k) => k !== i))}><Trash2 className="h-4 w-4" /></IconBtn>}
                  </div>
                  <div className="mt-2 space-y-1.5">
                    {q.options.map((o, j) => (
                      <label key={j} className="flex items-center gap-2">
                        <input type="radio" name={`ans${i}`} checked={q.answer === j} onChange={() => setQuiz(quiz.map((x, k) => (k === i ? { ...x, answer: j } : x)))} className="accent-[#6c3aed]" aria-label={`Correct answer ${j + 1}`} />
                        <input value={o} onChange={(e) => setQuiz(quiz.map((x, k) => (k === i ? { ...x, options: x.options.map((y, m) => (m === j ? e.target.value : y)) } : x)))} placeholder={`Option ${j + 1}`} className={cx(inputCls, "py-1.5 text-sm")} />
                      </label>
                    ))}
                  </div>
                  <p className="mt-1.5 text-[11px] text-mute">Tick the correct answer.</p>
                </div>
              ))}
              <button onClick={() => setQuiz([...quiz, { question: "", options: ["", "", ""], answer: 0 }])} className="flex items-center gap-1.5 text-sm font-bold text-primary"><Plus className="h-4 w-4" /> Add question</button>
            </div>
          )}
          {type !== "QUIZ" && (
            <label className="flex items-center gap-2 text-sm font-semibold text-ink-700"><input type="checkbox" checked={preview} onChange={(e) => setPreview(e.target.checked)} className="h-4 w-4 accent-[#6c3aed]" /> Free preview (anyone can watch it before buying)</label>
          )}
        </div>
        {pct !== null && type === "VIDEO" && file && <div className="mt-4"><UploadBar pct={pct} /></div>}
        <Button size="lg" className="mt-6 w-full" disabled={!valid} loading={pct !== null} onClick={save}>{type === "VIDEO" && !file ? "Save as draft" : "Add lesson"}</Button>
      </div>
    </Modal>
  );
}
