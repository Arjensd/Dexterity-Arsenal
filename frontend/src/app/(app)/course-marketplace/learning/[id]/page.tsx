"use client";
// [M1] Member 1 – Amed Rawnak Ishrak Bhuban (22299140)
// MODULE 2 / FEATURE 1 – Lesson player: watch / read / quiz, resources, notes, Q&A,
// mark lessons complete; progress per section and for the whole course (Figma 2.3)
import Link from "next/link";
import { Suspense, use, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Award, Check, CheckCircle2, ChevronDown, Download, FileText, Flame, HelpCircle, PlayCircle, Send, XCircle } from "lucide-react";
import { api } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { duration, fileSize, mediaUrl, type Player, type PlayerLesson, type Progress as ProgressT } from "@/lib/courseMarketplace";
import { CoursesHeader } from "@/components/course-marketplace/bits";
import { CertificateButton } from "@/components/course-marketplace/CertificateButton"; // [M1] extra feature
import { Avatar, Button, Card, cx, inputCls, Skeleton, useToast } from "@/components/ui";

type Tab = "overview" | "resources" | "notes" | "qa";
interface Question { id: string; body: string; answer: string | null; createdAt: string; user: { id: string; name: string } }

/** Tiny renderer for text lessons (### headings, - bullets, **bold**, `code`) — escapes everything else */
function Text({ body }: { body: string }) {
  const inline = (s: string) => s.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((p, i) =>
    p.startsWith("**") ? <b key={i}>{p.slice(2, -2)}</b> : p.startsWith("`") ? <code key={i} className="rounded bg-primary-soft px-1.5 py-0.5 text-[13px] text-primary">{p.slice(1, -1)}</code> : p);
  const blocks = body.split(/\n\s*\n/);
  return (
    <div className="space-y-3 text-[15px] leading-relaxed text-ink-700">
      {blocks.map((b, i) => b.startsWith("### ") ? <h3 key={i} className="text-xl font-bold text-ink-900">{b.slice(4)}</h3>
        : b.trim().startsWith("- ") ? <ul key={i} className="list-disc space-y-1 pl-5">{b.split("\n").map((li, j) => <li key={j}>{inline(li.replace(/^\s*-\s*/, ""))}</li>)}</ul>
        : <p key={i}>{inline(b)}</p>)}
    </div>
  );
}

function LessonPlayer({ id }: { id: string }) {
  const { ready } = useRequireAuth();
  const params = useSearchParams();
  const toast = useToast();
  const [d, setD] = useState<Player | null>(null);
  const [error, setError] = useState("");
  const [current, setCurrent] = useState<string | null>(params.get("lesson"));
  const [openSec, setOpenSec] = useState<Record<string, boolean>>({});
  const [tab, setTab] = useState<Tab>("resources");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api<Player>(`/enrollments/course/${id}`).then((p) => {
    setD(p);
    setCurrent((c) => c ?? p.lastLessonId ?? p.progress.nextLesson?.id ?? p.sections[0]?.lessons[0]?.id ?? null);
  }).catch((e) => setError(e.message)), [id]);
  useEffect(() => { if (ready) load(); }, [ready, load]);

  const flat = useMemo(() => d?.sections.flatMap((s) => s.lessons.map((l) => ({ ...l, section: s }))) ?? [], [d]);
  const idx = flat.findIndex((l) => l.id === current);
  const lesson = flat[idx];

  // keep the current section open and remember the position on the server
  useEffect(() => {
    if (!d || !lesson) return;
    setOpenSec((o) => ({ ...o, [lesson.section.id]: true }));
    api(`/enrollments/${d.enrollmentId}/position`, { method: "PUT", body: { lessonId: lesson.id } }).catch(() => {});
  }, [d?.enrollmentId, lesson?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const applyProgress = (p: ProgressT, lessonId: string, completed: boolean) =>
    setD((x) => x && { ...x, progress: { ...x.progress, ...p }, sections: x.sections.map((s) => ({ ...s, lessons: s.lessons.map((l) => (l.id === lessonId ? { ...l, completed } : l)) })) });

  const go = (n: number) => { const l = flat[n]; if (l) { setCurrent(l.id); window.scrollTo({ top: 0, behavior: "smooth" }); } };
  const toggleComplete = async () => {
    if (!d || !lesson) return;
    setBusy(true);
    try {
      const r = await api<{ message: string; progress: ProgressT }>(`/enrollments/${d.enrollmentId}/lessons/${lesson.id}/complete`, { method: lesson.completed ? "DELETE" : "POST" });
      applyProgress(r.progress, lesson.id, !lesson.completed);
      toast("success", r.message);
      if (!lesson.completed && r.progress.percent === 100) toast("success", "Course complete — click Certificate to get yours 🏆");
    } catch (e) { toast("error", (e as Error).message); } finally { setBusy(false); }
  };

  if (error) return <div className="max-w-[1120px]"><CoursesHeader title="My Learning" active={1} /><Card className="p-10 text-center"><p className="text-sub">{error}</p><Link href={`/course-marketplace/${id}`} className="mt-4 inline-block font-bold text-primary">See the course →</Link></Card></div>;
  if (!d || !lesson) return <div className="max-w-[1120px] space-y-4"><Skeleton className="h-12 w-1/3" /><div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]"><Skeleton className="h-[560px] rounded-3xl" /><Skeleton className="h-[560px] rounded-3xl" /></div></div>;

  const p = d.progress;
  const number = `${lesson.section.order}.${lesson.order}`;

  return (
    <div className="max-w-[1120px]">
      <CoursesHeader title="My Learning" subtitle="Continue where you left off and track your completion progress." active={1}>
        {params.get("purchased") && (
          <div className="pop-in mt-3 inline-flex items-center gap-2 rounded-full border border-success/40 bg-success/10 px-4 py-1.5 text-sm font-bold text-[#15803d]">
            <Check className="h-4 w-4" strokeWidth={3} /> Purchase complete — you now have full access to {d.course.title}
          </div>
        )}
      </CoursesHeader>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="overflow-hidden">
          {/* player */}
          {lesson.type === "VIDEO" ? (
            lesson.hasVideo ? (
              <div className="relative bg-[#1b1440]">
                <div className="pointer-events-none absolute left-5 top-4 z-10 text-sm font-semibold text-white drop-shadow">Lesson {number} · {lesson.title}</div>
                <video key={lesson.id} src={mediaUrl(`/courses/lessons/${lesson.id}/video`)} controls className="aspect-video w-full"
                  onEnded={() => !lesson.completed && toggleComplete()} />
              </div>
            ) : <div className="grid aspect-video place-items-center bg-[#1b1440] text-white/70">Video not uploaded yet</div>
          ) : lesson.type === "TEXT" ? (
            <div className="border-b border-ink-100 bg-primary-soft/30 px-8 py-7"><Text body={lesson.body ?? ""} /></div>
          ) : (
            <Quiz key={lesson.id} enrollmentId={d.enrollmentId} lesson={lesson} onPassed={(pr) => applyProgress(pr, lesson.id, true)} />
          )}

          <div className="p-6">
            <span className="rounded-full bg-primary-soft px-3 py-1 text-xs font-bold text-primary">Section {lesson.section.order}: {lesson.section.title}</span>
            <h2 className="mt-3 text-2xl font-extrabold">{lesson.title}</h2>
            <p className="mt-1 text-sub">{lesson.summary ?? `${lesson.type === "VIDEO" ? "Video" : lesson.type === "TEXT" ? "Reading" : "Quiz"} · ${duration(lesson.durationMin)}`}</p>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Button variant="outline" onClick={() => go(idx - 1)} disabled={idx <= 0}><ArrowLeft className="h-4 w-4" /> Previous</Button>
              <div className="ml-auto flex gap-3">
                {lesson.type !== "QUIZ" && (
                  <button onClick={toggleComplete} disabled={busy}
                    className={cx("flex h-11 items-center gap-2 rounded-full px-5 text-[15px] font-semibold transition disabled:opacity-60", lesson.completed ? "border border-success text-[#15803d] hover:bg-success/10" : "bg-success text-white hover:bg-[#16a34a]")}>
                    <Check className="h-4 w-4" strokeWidth={3} /> {lesson.completed ? "Completed · undo" : "Mark as complete"}
                  </button>
                )}
                <Button onClick={() => go(idx + 1)} disabled={idx >= flat.length - 1}>Next lesson <ArrowRight className="h-4 w-4" /></Button>
              </div>
            </div>

            <div className="mt-6 flex gap-6 border-b border-ink-100" role="tablist">
              {([["overview", "Overview"], ["resources", `Resources (${lesson.resources.length})`], ["notes", "Notes"], ["qa", "Q&A"]] as [Tab, string][]).map(([t, label]) => (
                <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
                  className={cx("-mb-px border-b-2 pb-2.5 text-sm font-semibold", tab === t ? "border-primary text-primary" : "border-transparent text-sub hover:text-ink-900")}>{label}</button>
              ))}
            </div>
            <div className="pt-4">
              {tab === "overview" && (
                <div className="space-y-2 text-sm text-ink-700">
                  <p><b>{d.course.title}</b>{d.course.subtitle ? ` — ${d.course.subtitle}` : ""}</p>
                  <p className="flex items-center gap-2"><Avatar name={d.course.instructor.name} size={24} /> {d.course.instructor.name}{d.course.instructor.headline ? ` · ${d.course.instructor.headline}` : ""}</p>
                  <p className="text-sub">Bought on {new Date(d.enrolledAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} · receipt {d.paymentRef}</p>
                </div>
              )}
              {tab === "resources" && (lesson.resources.length === 0 ? <p className="text-sm text-sub">No downloads for this lesson.</p> : (
                <ul className="space-y-2">
                  {lesson.resources.map((r) => (
                    <li key={r.id} className="flex items-center gap-3 rounded-2xl bg-muted/70 px-4 py-3">
                      <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary-soft text-primary"><FileText className="h-4 w-4" /></span>
                      <div className="flex-1"><div className="text-sm font-bold text-ink-900">{r.name}</div><div className="text-xs text-sub">{r.name.split(".").pop()?.toUpperCase()} · {fileSize(r.bytes)}</div></div>
                      <a href={mediaUrl(`/courses/resources/${r.id}/download`)} download={r.name} aria-label={`Download ${r.name}`} className="grid h-9 w-9 place-items-center rounded-full text-sub hover:bg-white hover:text-primary"><Download className="h-4 w-4" /></a>
                    </li>
                  ))}
                </ul>
              ))}
              {tab === "notes" && <Notes key={lesson.id} enrollmentId={d.enrollmentId} lessonId={lesson.id} initial={d.notes[lesson.id] ?? ""} onSaved={(body) => setD((x) => x && { ...x, notes: { ...x.notes, [lesson.id]: body } })} />}
              {tab === "qa" && <QA courseId={d.course.id} lessonId={lesson.id} />}
            </div>
          </div>
        </Card>

        {/* right: progress + outline */}
        <Card className="p-5 lg:sticky lg:top-4">
          <div className="font-bold leading-tight text-ink-900">{d.course.title}</div>
          <div className="text-xs text-sub">with {d.course.instructor.name}</div>
          <div className="mt-4 rounded-2xl bg-primary-soft/60 p-4">
            <div className="flex items-center gap-2">
              <span className="text-[28px] font-extrabold text-primary">{p.percent}%</span>
              <span className="text-sm font-semibold text-ink-700">complete</span>
              {p.percent === 100 ? <CertificateButton courseId={d.course.id} label="Certificate" className="ml-auto h-8 px-3 text-xs" /* [M1] extra feature */ />
                : p.streakDays > 0 && <span className="ml-auto flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-bold text-[#b45309]"><Flame className="h-3.5 w-3.5" /> {p.streakDays}-day streak</span>}
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white"><div className="brand-gradient h-full rounded-full transition-all" style={{ width: `${p.percent}%` }} /></div>
            <div className="mt-2 text-xs text-sub">{p.completedLessons} of {p.totalLessons} lessons · {duration(p.completedMinutes)} of {duration(p.totalMinutes)}</div>
          </div>

          <div className="mt-4 max-h-[560px] space-y-2 overflow-y-auto pr-1">
            {d.sections.map((s) => {
              const sp = p.sections.find((x) => x.id === s.id);
              const isOpen = !!openSec[s.id];
              const done = sp && sp.done === sp.total && sp.total > 0;
              return (
                <div key={s.id} className={cx("rounded-2xl border", isOpen ? "border-primary-light/60" : "border-ink-100")}>
                  <button onClick={() => setOpenSec((o) => ({ ...o, [s.id]: !isOpen }))} aria-expanded={isOpen} className="flex w-full items-center gap-3 px-3 py-3 text-left">
                    {done ? <CheckCircle2 className="h-5 w-5 shrink-0 fill-success text-white" /> : <span className="h-5 w-5 shrink-0 rounded-full border-2 border-ink-300" />}
                    <span className="flex-1 text-[13px] font-bold leading-snug text-ink-900">Section {s.order}: {s.title}</span>
                    <span className={cx("text-xs font-bold", done ? "text-success" : "text-sub")}>{sp?.done ?? 0}/{sp?.total ?? s.lessons.length}</span>
                    <ChevronDown className={cx("h-4 w-4 text-mute transition", isOpen && "rotate-180")} />
                  </button>
                  {isOpen && (
                    <ul className="space-y-0.5 px-2 pb-2">
                      {s.lessons.map((l) => {
                        const active = l.id === lesson.id;
                        return (
                          <li key={l.id}>
                            <button onClick={() => setCurrent(l.id)} aria-current={active ? "true" : undefined}
                              className={cx("flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px]", active ? "bg-primary-soft font-bold text-primary" : "text-ink-700 hover:bg-muted")}>
                              {l.completed ? <Check className="h-3.5 w-3.5 shrink-0 text-success" strokeWidth={3} />
                                : active ? <PlayCircle className="h-3.5 w-3.5 shrink-0 fill-primary text-white" />
                                : l.type === "QUIZ" ? <HelpCircle className="h-3.5 w-3.5 shrink-0 text-warning" />
                                : <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-ink-300" />}
                              <span className="flex-1">{s.order}.{l.order} {l.title}</span>
                              <span className="text-[11px] text-mute">{l.type === "QUIZ" ? `${l.quiz?.length ?? 0} q` : `${l.durationMin} min`}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}

function Quiz({ enrollmentId, lesson, onPassed }: { enrollmentId: string; lesson: PlayerLesson; onPassed: (p: ProgressT) => void }) {
  const toast = useToast();
  const qs = lesson.quiz ?? [];
  const [answers, setAnswers] = useState<(number | null)[]>(qs.map(() => null));
  const [result, setResult] = useState<{ score: number; total: number; passed: boolean; results: { correct: boolean }[] } | null>(lesson.completed ? { score: qs.length, total: qs.length, passed: true, results: qs.map(() => ({ correct: true })) } : null);
  const [busy, setBusy] = useState(false);
  const check = async () => {
    setBusy(true);
    try {
      const r = await api<{ score: number; total: number; passed: boolean; results: { correct: boolean }[]; progress: ProgressT | null }>(`/enrollments/${enrollmentId}/lessons/${lesson.id}/quiz`, { method: "POST", body: { answers } });
      setResult(r);
      if (r.passed && r.progress) { onPassed(r.progress); toast("success", "Quiz passed — lesson completed"); }
    } catch (e) { toast("error", (e as Error).message); } finally { setBusy(false); }
  };
  return (
    <div className="border-b border-ink-100 bg-primary-soft/30 px-8 py-7">
      <div className="flex items-center gap-2 text-sm font-bold text-primary"><HelpCircle className="h-4 w-4" /> {qs.length} question{qs.length === 1 ? "" : "s"} · get them all right to complete the lesson</div>
      <ol className="mt-4 space-y-5">
        {qs.map((q, i) => (
          <li key={i}>
            <div className="flex items-center gap-2 font-bold text-ink-900">
              {i + 1}. {q.question}
              {result && !result.passed && (result.results[i]?.correct ? <CheckCircle2 className="h-4 w-4 text-success" /> : <XCircle className="h-4 w-4 text-danger" />)}
            </div>
            <div className="mt-2 grid gap-2">
              {q.options.map((o, j) => (
                <label key={j} className={cx("flex cursor-pointer items-center gap-3 rounded-xl border bg-white px-4 py-2.5 text-sm", answers[i] === j ? "border-primary text-primary" : "border-ink-100 text-ink-700")}>
                  <input type="radio" name={`q${i}`} checked={answers[i] === j} disabled={result?.passed} onChange={() => { setAnswers((a) => a.map((x, k) => (k === i ? j : x))); setResult(null); }} className="accent-[#6c3aed]" />
                  {o}
                </label>
              ))}
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-5 flex items-center gap-4">
        {result?.passed ? <span className="flex items-center gap-2 font-bold text-[#15803d]"><CheckCircle2 className="h-5 w-5" /> Passed · {result.score}/{result.total}</span> : (
          <>
            <Button onClick={check} loading={busy} disabled={answers.some((a) => a === null)}>Check answers</Button>
            {result && <span className="text-sm font-semibold text-danger">{result.score}/{result.total} correct — fix the red ones and try again</span>}
          </>
        )}
      </div>
    </div>
  );
}

function Notes({ enrollmentId, lessonId, initial, onSaved }: { enrollmentId: string; lessonId: string; initial: string; onSaved: (b: string) => void }) {
  const toast = useToast();
  const [body, setBody] = useState(initial);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try { await api(`/enrollments/${enrollmentId}/lessons/${lessonId}/note`, { method: "PUT", body: { body } }); onSaved(body); toast("success", "Note saved"); }
    catch (e) { toast("error", (e as Error).message); } finally { setBusy(false); }
  };
  return (
    <div>
      <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={5} maxLength={5000} placeholder="Write your own notes for this lesson…" className={inputCls} aria-label="Lesson notes" />
      <div className="mt-2 flex items-center justify-between text-xs text-mute"><span>Only you can see your notes.</span><Button size="sm" onClick={save} loading={busy} disabled={body === initial}>Save note</Button></div>
    </div>
  );
}

function QA({ courseId, lessonId }: { courseId: string; lessonId: string }) {
  const toast = useToast();
  const [list, setList] = useState<Question[] | null>(null);
  const [body, setBody] = useState("");
  useEffect(() => { api<Question[]>(`/courses/${courseId}/questions`).then(setList).catch(() => setList([])); }, [courseId]);
  const ask = async () => {
    try { const q = await api<Question>(`/courses/${courseId}/questions`, { method: "POST", body: { body, lessonId } }); setList((l) => [q, ...(l ?? [])]); setBody(""); toast("success", "Question sent to the instructor"); }
    catch (e) { toast("error", (e as Error).message); }
  };
  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <input value={body} onChange={(e) => setBody(e.target.value)} placeholder="Ask the instructor a question…" className={inputCls} aria-label="Your question" onKeyDown={(e) => e.key === "Enter" && body.trim().length >= 5 && ask()} />
        <Button onClick={ask} disabled={body.trim().length < 5} aria-label="Send question"><Send className="h-4 w-4" /></Button>
      </div>
      {list?.length === 0 && <p className="text-sm text-sub">No questions yet — be the first to ask.</p>}
      {list?.map((q) => (
        <div key={q.id} className="rounded-2xl bg-muted/70 p-4 text-sm">
          <div className="flex items-center gap-2"><Avatar name={q.user.name} size={24} /><b>{q.user.name}</b><span className="text-xs text-mute">{new Date(q.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span></div>
          <p className="mt-2 text-ink-700">{q.body}</p>
          {q.answer ? <p className="mt-2 rounded-xl bg-white px-3 py-2 text-ink-700"><b className="text-primary">Instructor:</b> {q.answer}</p> : <p className="mt-2 text-xs text-mute">Waiting for the instructor's answer</p>}
        </div>
      ))}
    </div>
  );
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <Suspense><LessonPlayer id={id} /></Suspense>;
}
