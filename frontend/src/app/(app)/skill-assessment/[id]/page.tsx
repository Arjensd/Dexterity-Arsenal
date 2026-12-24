"use client";
// [M4] Member 4 – Md. Abdullah (22299119)
// MODULE 1 / FEATURE 4 (part 2) – the timed quiz (answers are checked on the server) and its result
import Link from "next/link";
import { use, useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, BadgeCheck, CheckCircle2, Clock, RotateCcw, Timer, XCircle } from "lucide-react";
import { api } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { clock, untilText, type Attempt } from "@/lib/skillAssessment";
import { Button, Card, cx, Skeleton, useToast } from "@/components/ui";

export default function AssessmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { ready } = useRequireAuth();
  const [a, setA] = useState<Attempt | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(() => api<Attempt>(`/skill-assessments/${id}`).then(setA).catch((e) => setError(e.message)), [id]);
  useEffect(() => { if (ready) load(); }, [ready, load]);

  if (error) return <div className="max-w-[860px]"><Back /><Card className="mt-4 p-10 text-center text-sub">{error}</Card></div>;
  if (!a) return <div className="max-w-[860px] space-y-4"><Skeleton className="h-10 w-1/3" /><Skeleton className="h-[420px] rounded-3xl" /></div>;
  return a.status === "IN_PROGRESS" ? <Quiz a={a} onDone={setA} /> : <Result a={a} />;
}

const Back = () => <Link href="/skill-assessment" className="flex items-center gap-1.5 text-sm font-bold text-primary"><ArrowLeft className="h-4 w-4" /> Skill Assessment</Link>;

function Quiz({ a, onDone }: { a: Attempt; onDone: (a: Attempt) => void }) {
  const toast = useToast();
  const [answers, setAnswers] = useState<(number | null)[]>(a.questions.map(() => null));
  const [i, setI] = useState(0);
  const [busy, setBusy] = useState(false);
  // the server's clock decides the deadline; this offset corrects a wrong computer clock
  const offset = useRef(new Date(a.serverNow).getTime() - Date.now());
  const deadline = new Date(a.expiresAt).getTime();
  const [left, setLeft] = useState(deadline - (Date.now() + offset.current));
  const sent = useRef(false);

  const submit = useCallback(async (auto = false) => {
    if (sent.current) return;
    sent.current = true;
    setBusy(true);
    try {
      const r = await api<Attempt>(`/skill-assessments/${a.id}/submit`, { method: "POST", body: { answers } });
      if (auto) toast("info", "Time's up — your answers were submitted");
      onDone(r);
    } catch (e) {
      toast("error", (e as Error).message);
      api<Attempt>(`/skill-assessments/${a.id}`).then(onDone).catch(() => {}); // e.g. expired → show the result
    }
  }, [a.id, answers, onDone, toast]);

  useEffect(() => {
    const t = setInterval(() => {
      const ms = deadline - (Date.now() + offset.current);
      setLeft(ms);
      if (ms <= 0) { clearInterval(t); submit(true); }
    }, 250);
    return () => clearInterval(t);
  }, [deadline, submit]);

  const q = a.questions[i];
  const answered = answers.filter((x) => x !== null).length;
  const urgent = left < 60_000;
  const finish = () => {
    if (answered < a.total && !confirm(`${a.total - answered} question${a.total - answered > 1 ? "s are" : " is"} unanswered and will count as wrong. Submit anyway?`)) return;
    submit();
  };

  return (
    <div className="max-w-[860px]">
      <Back />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1>{a.skill} assessment</h1>
          <p className="mt-1 text-sub">{a.total} questions · pass with {a.passMark}/{a.total}{a.source === "openai" ? " · AI-generated questions" : ""}</p>
        </div>
        <div className={cx("flex items-center gap-2 rounded-2xl px-5 py-3 font-mono text-2xl font-extrabold tabular-nums", urgent ? "animate-pulse bg-danger/10 text-danger" : "bg-primary-soft text-primary")} role="timer" aria-label="Time left">
          <Timer className="h-6 w-6" /> {clock(left)}
        </div>
      </div>

      <div className="mt-5 flex items-center gap-2" aria-label="Questions">
        {a.questions.map((_, k) => (
          <button key={k} onClick={() => setI(k)} aria-label={`Question ${k + 1}${answers[k] !== null ? " (answered)" : ""}`} aria-current={k === i}
            className={cx("h-2.5 flex-1 rounded-full transition", k === i ? "bg-primary" : answers[k] !== null ? "bg-primary-light" : "bg-ink-100")} />
        ))}
      </div>

      <Card className="mt-5 p-7">
        <div className="text-sm font-bold text-primary">Question {i + 1} of {a.total}</div>
        <h2 className="mt-2 text-xl font-bold leading-snug">{q.q}</h2>
        <div className="mt-5 grid gap-3" role="radiogroup">
          {q.options.map((o, j) => {
            const sel = answers[i] === j;
            return (
              <button key={j} role="radio" aria-checked={sel} onClick={() => setAnswers(answers.map((x, k) => (k === i ? j : x)))}
                className={cx("flex items-center gap-3 rounded-2xl border-2 px-4 py-3.5 text-left text-[15px] transition", sel ? "border-primary bg-primary-soft font-semibold text-ink-900" : "border-ink-100 text-ink-700 hover:border-primary-light")}>
                <span className={cx("grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-bold", sel ? "bg-primary text-white" : "bg-muted text-sub")}>{"ABCDE"[j]}</span>
                {o}
              </button>
            );
          })}
        </div>
        <div className="mt-7 flex items-center justify-between gap-3">
          <Button variant="outline" onClick={() => setI(i - 1)} disabled={i === 0}><ArrowLeft className="h-4 w-4" /> Previous</Button>
          <span className="text-sm text-sub">{answered}/{a.total} answered</span>
          {i < a.total - 1
            ? <Button onClick={() => setI(i + 1)}>Next <ArrowRight className="h-4 w-4" /></Button>
            : <Button onClick={finish} loading={busy} className="bg-success hover:bg-[#16a34a]"><CheckCircle2 className="h-4 w-4" /> Submit answers</Button>}
        </div>
      </Card>
      <p className="mt-3 text-center text-xs text-mute">Your answers are checked on the server. When the timer reaches 0:00 they are submitted automatically.</p>
    </div>
  );
}

function Result({ a }: { a: Attempt }) {
  const passed = a.status === "PASSED";
  const expired = a.status === "EXPIRED";
  const pct = Math.round(((a.score ?? 0) / a.total) * 100);
  return (
    <div className="max-w-[860px]">
      <Back />
      <Card className={cx("mt-4 overflow-hidden", passed ? "ring-2 ring-success/40" : "")}>
        <div className={cx("flex flex-wrap items-center gap-6 p-7", passed ? "bg-success/10" : "bg-muted/60")}>
          <div className="relative grid h-28 w-28 place-items-center rounded-full" style={{ background: `conic-gradient(${passed ? "#22c55e" : "#ef4444"} ${pct * 3.6}deg, #e5e7eb 0deg)` }}>
            <div className="grid h-[92px] w-[92px] place-items-center rounded-full bg-white text-center"><div><div className="text-3xl font-extrabold">{a.score ?? 0}/{a.total}</div><div className="text-[11px] text-sub">{pct}%</div></div></div>
          </div>
          <div className="min-w-[240px] flex-1">
            {passed ? (
              <>
                <div className="flex items-center gap-2 text-2xl font-extrabold text-[#15803d]"><BadgeCheck className="h-7 w-7" /> {a.skill} assessed!</div>
                <p className="mt-1 text-sm text-ink-700">You passed ({a.passMark}/{a.total} needed). The <b>✓ Assessed</b> badge now shows next to {a.skill} on your profile.</p>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2 text-2xl font-extrabold text-ink-900"><XCircle className="h-7 w-7 text-danger" /> {expired ? "Time ran out" : "Not passed this time"}</div>
                <p className="mt-1 text-sm text-ink-700">{expired ? "The 5 minutes ended before the answers were sent." : `You needed ${a.passMark}/${a.total}.`} {a.retryAt && <>You can try again in <b>{untilText(a.retryAt)}</b> — read the explanations below first.</>}</p>
              </>
            )}
            <div className="mt-4 flex gap-3">
              <Link href="/skill-assessment" className="flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-bold text-white">{passed ? "Back to my skills" : <><RotateCcw className="h-4 w-4" /> Back to my skills</>}</Link>
            </div>
          </div>
        </div>
        <ol className="divide-y divide-ink-100">
          {a.questions.map((q, k) => (
            <li key={k} className="p-6">
              <div className="flex items-start gap-3">
                {q.correct ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" /> : <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" />}
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-ink-900">{k + 1}. {q.q}</div>
                  <ul className="mt-2 space-y-1.5">
                    {q.options.map((o, j) => (
                      <li key={j} className={cx("rounded-xl px-3 py-2 text-sm", j === q.answer ? "bg-success/10 font-semibold text-[#166534]" : j === q.chosen ? "bg-danger/10 text-[#991b1b] line-through" : "text-sub")}>
                        {"ABCDE"[j]}. {o}{j === q.answer ? " ✓" : j === q.chosen ? " (your answer)" : ""}
                      </li>
                    ))}
                  </ul>
                  {q.chosen == null && <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-[#b45309]"><Clock className="h-3.5 w-3.5" /> Not answered</p>}
                  {q.why && <p className="mt-2 text-sm text-ink-700"><b>Why:</b> {q.why}</p>}
                </div>
              </div>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}
