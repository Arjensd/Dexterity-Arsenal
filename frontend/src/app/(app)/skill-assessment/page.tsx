"use client";
// [M4] Member 4 – Md. Abdullah (22299119)
// MODULE 1 / FEATURE 4 (part 2) – Skill Assessment: my skills, their assessment status, badges and history
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BadgeCheck, Clock, FileText, Lock, Play, RotateCcw, Timer, Trophy, XCircle } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { untilText, type Attempt, type Overview, type SkillRow } from "@/lib/skillAssessment";
import { Badge, Button, Card, cx, EmptyState, Skeleton, useToast } from "@/components/ui";

export default function SkillAssessment() {
  const { ready } = useRequireAuth();
  const router = useRouter();
  const toast = useToast();
  const [d, setD] = useState<Overview | null>(null);
  const [starting, setStarting] = useState<string | null>(null);
  useEffect(() => { if (ready) api<Overview>("/skill-assessments").then(setD).catch(() => setD(null)); }, [ready]);

  const start = async (skill: string) => {
    setStarting(skill);
    try {
      const a = await api<Attempt>("/skill-assessments/start", { method: "POST", body: { skill } });
      router.push(`/skill-assessment/${a.id}`);
    } catch (e) {
      const err = e as ApiError & { details?: { field: string; message: string }[] };
      if (err.status === 409 && err.details?.[0]?.field === "attemptId") router.push(`/skill-assessment/${err.details[0].message}`);
      else if (err.status === 429 && err.details?.[0]?.field === "retryAt") toast("error", `You can retry ${skill} in ${untilText(err.details[0].message)}`);
      else toast("error", err.message);
      setStarting(null);
    }
  };

  const running = d?.skills.concat(d.more).find((s) => s.status === "IN_PROGRESS");

  return (
    <div className="max-w-[1120px]">
      <h1>Skill Assessment</h1>
      <p className="mt-1 text-sub">Prove the skills on your profile. Pass a short quiz to get a <b className="text-[#15803d]">✓ Assessed</b> badge that learners and admins can see.</p>

      {d && (
        <div className="mt-4 flex flex-wrap gap-2 text-xs font-bold">
          <span className="flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1.5 text-primary"><FileText className="h-3.5 w-3.5" /> {d.rules.questions} questions</span>
          <span className="flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1.5 text-primary"><Timer className="h-3.5 w-3.5" /> {d.rules.minutes} minutes</span>
          <span className="flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1.5 text-primary"><Trophy className="h-3.5 w-3.5" /> pass with {d.rules.passMark}/{d.rules.questions}</span>
          <span className="flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1.5 text-primary"><RotateCcw className="h-3.5 w-3.5" /> retry after {d.rules.cooldownHours} h</span>
        </div>
      )}

      {running && (
        <Link href={`/skill-assessment/${running.attemptId}`} className="pop-in mt-5 flex items-center justify-between rounded-2xl bg-warning/15 px-5 py-3 text-sm font-bold text-[#b45309]">
          <span className="flex items-center gap-2"><Clock className="h-4 w-4" /> Your {running.skill} assessment is still running</span> Continue →
        </Link>
      )}

      {!d ? <div className="mt-6 grid gap-4 md:grid-cols-3"><Skeleton className="h-40 rounded-3xl" /><Skeleton className="h-40 rounded-3xl" /><Skeleton className="h-40 rounded-3xl" /></div> : (
        <>
          <Card className="mt-6 flex flex-wrap items-center gap-3 p-5">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-success/15 text-[#15803d]"><BadgeCheck className="h-6 w-6" /></span>
            <div className="mr-2"><div className="text-sm text-sub">My badges</div><div className="text-xl font-extrabold">{d.badges.length}</div></div>
            {d.badges.length ? d.badges.map((b) => <span key={b} className="flex items-center gap-1.5 rounded-full bg-success/15 px-3 py-1.5 text-sm font-bold text-[#15803d]"><BadgeCheck className="h-4 w-4" /> {b}</span>)
              : <span className="text-sm text-sub">No badges yet — take your first assessment below.</span>}
          </Card>

          <h3 className="mt-8 text-lg font-bold">Skills on your profile</h3>
          <p className="text-sm text-sub">From your parsed resume and the skills you teach in Skill Exchange.</p>
          {d.skills.length === 0 ? (
            <div className="mt-3"><EmptyState title="No skills on your profile yet" hint="Upload your resume in the Resume Parser — the skills it finds appear here." action={<Link href="/resume-parser" className="font-bold text-primary">Open Resume Parser →</Link>} /></div>
          ) : (
            <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{d.skills.map((s) => <SkillCard key={s.key} s={s} rules={d.rules} busy={starting === s.skill} onStart={() => start(s.skill)} />)}</div>
          )}

          {d.more.length > 0 && (
            <>
              <h3 className="mt-8 text-lg font-bold">More assessments</h3>
              <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{d.more.map((s) => <SkillCard key={s.key} s={s} rules={d.rules} compact busy={starting === s.skill} onStart={() => start(s.skill)} />)}</div>
            </>
          )}

          {d.history.length > 0 && (
            <Card className="mt-8 overflow-hidden">
              <div className="px-5 pt-5"><h3 className="text-lg font-bold">History</h3></div>
              <table className="mt-3 w-full text-sm">
                <thead className="bg-muted/60 text-left text-xs uppercase tracking-wide text-mute"><tr><th className="px-5 py-2.5">Skill</th><th className="px-5 py-2.5">Result</th><th className="px-5 py-2.5">Score</th><th className="px-5 py-2.5">Date</th><th /></tr></thead>
                <tbody>
                  {d.history.map((h) => (
                    <tr key={h.id} className="border-t border-ink-100">
                      <td className="px-5 py-3 font-semibold text-ink-900">{h.skill}</td>
                      <td className="px-5 py-3">{h.status === "PASSED" ? <Badge tone="success">Passed</Badge> : h.status === "EXPIRED" ? <Badge tone="neutral">Time ran out</Badge> : <Badge tone="danger">Not passed</Badge>}</td>
                      <td className="px-5 py-3 font-bold">{h.score ?? 0}/{h.total}</td>
                      <td className="px-5 py-3 text-sub">{new Date(h.submittedAt ?? h.startedAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</td>
                      <td className="px-5 py-3 text-right"><Link href={`/skill-assessment/${h.id}`} className="font-bold text-primary">Review</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

function SkillCard({ s, rules, busy, onStart, compact }: { s: SkillRow; rules: Overview["rules"]; busy: boolean; onStart: () => void; compact?: boolean }) {
  const passed = s.status === "PASSED";
  return (
    <Card className={cx("flex flex-col p-5", passed && "ring-2 ring-success/40")}>
      <div className="flex items-start justify-between gap-2">
        <div className="text-[17px] font-bold text-ink-900">{s.skill}</div>
        {passed ? <BadgeCheck className="h-6 w-6 shrink-0 text-success" /> : s.status === "FAILED" || s.status === "EXPIRED" ? <XCircle className="h-5 w-5 shrink-0 text-danger/70" /> : null}
      </div>
      <div className="mt-1 min-h-[20px] text-sm text-sub">
        {passed ? <span className="font-bold text-[#15803d]">✓ Assessed · {s.bestScore}/{rules.questions}</span>
          : s.status === "IN_PROGRESS" ? <span className="font-bold text-[#b45309]">In progress</span>
          : s.attempts ? <>Best {s.bestScore ?? 0}/{rules.questions} · {s.attempts} attempt{s.attempts > 1 ? "s" : ""}</>
          : !compact && (s.available ? "Not taken yet" : "")}
        {s.source === "openai" && !passed && <span className="ml-1 text-xs text-mute">· AI-generated questions</span>}
      </div>
      <div className="mt-auto pt-4">
        {passed ? <div className="rounded-full bg-success/10 py-2 text-center text-sm font-bold text-[#15803d]">Badge on your profile</div>
          : !s.available ? <div className="flex items-center justify-center gap-1.5 rounded-full bg-muted py-2 text-center text-xs font-semibold text-sub"><Lock className="h-3.5 w-3.5" /> No assessment for this skill yet</div>
          : s.status === "IN_PROGRESS" ? <Link href={`/skill-assessment/${s.attemptId}`} className="flex h-10 items-center justify-center gap-2 rounded-full bg-warning font-bold text-white"><Play className="h-4 w-4 fill-current" /> Continue</Link>
          : s.retryAt ? <div className="flex items-center justify-center gap-1.5 rounded-full bg-muted py-2 text-sm font-semibold text-sub"><Clock className="h-4 w-4" /> Retry in {untilText(s.retryAt)}</div>
          : <Button className="w-full" size={compact ? "sm" : "md"} variant={compact ? "secondary" : "primary"} loading={busy} onClick={onStart}>{s.attempts ? <><RotateCcw className="h-4 w-4" /> Retake</> : <><Play className="h-4 w-4 fill-current" /> Take assessment</>}</Button>}
      </div>
    </Card>
  );
}
