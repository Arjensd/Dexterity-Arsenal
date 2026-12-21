"use client";
// [M4] Member 4 – Md. Abdullah (22299119)
// MODULE 3 / FEATURE 4 – Project workspace: milestone plan, work submissions, client review
// (approve → payment released / request revision), deadlines and the activity feed
import Link from "next/link";
import { use, useCallback, useEffect, useState } from "react";
import {
  AlertTriangle, ArrowDown, ArrowLeft, ArrowUp, CalendarClock, Check, CheckCircle2, ChevronDown, Clock, Download, ExternalLink, FileText, Lock, Pencil, Play,
  Plus, RotateCcw, Send, Sparkles, Trash2, Wallet,
} from "lucide-react";
import { api } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { fileSize, mediaUrl } from "@/lib/courseMarketplace"; // [M1] helpers (file size, ?token= download links)
import { ago, bdt, dueText, fmtDate, fmtDateTime, STATUS, type MilestoneT, type SubmissionT, type Workspace } from "@/lib/taskWork";
import { MilestoneModal, PlanModal, ReviewModal, SubmitModal } from "@/components/task-work/modals";
import { Avatar, Badge, Button, Card, cx, Skeleton, useToast } from "@/components/ui";

export default function ProjectWorkspace({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { ready } = useRequireAuth();
  const toast = useToast();
  const [w, setW] = useState<Workspace | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [editing, setEditing] = useState<MilestoneT | null | "new">(null);
  const [planning, setPlanning] = useState(false);
  const [submitting, setSubmitting] = useState<MilestoneT | null>(null);
  const [review, setReview] = useState<{ mode: "APPROVE" | "REQUEST_REVISION"; m: MilestoneT; s: SubmissionT } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api<Workspace>(`/task-work/${id}`).then(setW).catch((e) => setError(e.message)), [id]);
  useEffect(() => { if (ready) load(); }, [ready, load]);
  const apply = (next: Workspace) => { setW(next); setEditing(null); setPlanning(false); setSubmitting(null); setReview(null); };
  const act = async (fn: () => Promise<Workspace>, msg?: string) => {
    setBusy(true);
    try { setW(await fn()); if (msg) toast("success", msg); } catch (e) { toast("error", (e as Error).message); } finally { setBusy(false); }
  };

  if (error) return <div className="max-w-[1120px]"><BackLink /><Card className="mt-4 p-10 text-center text-sub">{error}</Card></div>;
  if (!w) return <div className="max-w-[1120px] space-y-4"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-28 rounded-3xl" /><Skeleton className="h-[420px] rounded-3xl" /></div>;

  const isClient = w.me === "CLIENT", isFreelancer = w.me === "FREELANCER";
  const done = w.task.status === "COMPLETED";
  const draft = w.task.planStatus === "DRAFT";
  const t = w.totals;
  const balanced = t.plannedBdt === t.agreedBdt;
  const isOpen = (m: MilestoneT) => open[m.id] ?? (m.status !== "APPROVED" && m.status !== "PENDING");

  return (
    <div className="max-w-[1120px]">
      <BackLink />
      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-bold text-primary">{w.task.category}</span>
            {done ? <Badge tone="success">Completed {w.task.completedAt ? fmtDate(w.task.completedAt) : ""}</Badge> : draft ? <Badge tone="neutral">Planning milestones</Badge> : <Badge tone="primary">In progress</Badge>}
            <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-bold text-sub">{isClient ? "You are the client" : isFreelancer ? "You are the freelancer" : "Admin view"}</span>
          </div>
          <h1 className="mt-2 text-[28px]">{w.task.title}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-sub">
            <span className="flex items-center gap-2"><Avatar name={w.client.name} size={26} /> Client <b className="text-ink-700">{w.client.name}</b></span>
            <span className="flex items-center gap-2"><Avatar name={w.freelancer.name} size={26} /> Freelancer <b className="text-ink-700">{w.freelancer.name}</b>{w.freelancer.isVerified && <CheckCircle2 className="h-4 w-4 fill-success text-white" aria-label="Verified" />}</span>
            <span>Project deadline <b className="text-ink-700">{fmtDate(w.task.deadline)}</b></span>
          </div>
        </div>
      </div>

      {/* summary */}
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <div className="text-sm text-sub">Progress</div>
          <div className="mt-1 flex items-baseline gap-2"><span className="text-2xl font-extrabold text-primary">{t.percent}%</span><span className="text-sm text-sub">{t.approved} of {t.total} milestones</span></div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted"><div className={cx("h-full rounded-full transition-all", done ? "bg-success" : "brand-gradient")} style={{ width: `${t.percent}%` }} /></div>
        </Card>
        <Card className="p-5"><div className="flex items-center gap-1.5 text-sm text-sub"><CheckCircle2 className="h-4 w-4 text-success" /> Released</div><div className="mt-1 text-2xl font-extrabold text-ink-900">{bdt(t.releasedBdt)}</div><div className="text-xs text-sub">of {bdt(t.agreedBdt)} agreed</div></Card>
        <Card className="p-5"><div className="flex items-center gap-1.5 text-sm text-sub"><Wallet className="h-4 w-4 text-primary" /> In escrow</div><div className="mt-1 text-2xl font-extrabold text-ink-900">{bdt(t.inEscrowBdt)}</div><div className="text-xs text-sub">paid out as milestones are approved</div></Card>
        <Card className={cx("p-5", w.nextDeadline?.overdue && "ring-2 ring-danger/40")}>
          <div className="flex items-center gap-1.5 text-sm text-sub"><CalendarClock className="h-4 w-4 text-primary" /> Next deadline</div>
          {w.nextDeadline ? (
            <>
              <div className={cx("mt-1 text-xl font-extrabold", w.nextDeadline.overdue ? "text-danger" : "text-ink-900")}>{fmtDate(w.nextDeadline.dueDate)}</div>
              <div className={cx("truncate text-xs", w.nextDeadline.overdue ? "font-bold text-danger" : "text-sub")}>{w.nextDeadline.title} · {dueText(w.nextDeadline.daysLeft, w.nextDeadline.overdue)}</div>
            </>
          ) : <div className="mt-1 text-xl font-extrabold text-success">{done ? "All done" : "—"}</div>}
        </Card>
      </div>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          {/* planning banner */}
          {draft && isClient && (
            <Card className="border border-primary-light/50 bg-primary-soft/40 p-5">
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-[240px] flex-1">
                  <div className="font-bold text-ink-900">Split the project into milestones</div>
                  <p className="text-sm text-sub">Give each milestone deliverables, a deadline and an amount. They must add up to the agreed <b>{bdt(t.agreedBdt)}</b>. When you start, {w.freelancer.name} begins milestone 1.</p>
                </div>
                <Button variant="secondary" onClick={() => setPlanning(true)}><Sparkles className="h-4 w-4" /> Suggest a plan</Button>
              </div>
              <div className="mt-4">
                <div className="flex justify-between text-xs font-bold"><span className="text-ink-700">Planned {bdt(t.plannedBdt)}</span><span className={balanced ? "text-[#15803d]" : t.plannedBdt > t.agreedBdt ? "text-danger" : "text-[#b45309]"}>{balanced ? "Matches the agreed amount ✓" : t.unplannedBdt > 0 ? `${bdt(t.unplannedBdt)} still to plan` : `${bdt(-t.unplannedBdt)} too much`}</span></div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white"><div className={cx("h-full rounded-full", balanced ? "bg-success" : "bg-primary")} style={{ width: `${Math.min(100, (t.plannedBdt / t.agreedBdt) * 100)}%` }} /></div>
              </div>
              <div className="mt-4 flex flex-wrap gap-3">
                <Button variant="outline" onClick={() => setEditing("new")} disabled={t.unplannedBdt <= 0}><Plus className="h-4 w-4" /> Add milestone</Button>
                <Button onClick={() => act(() => api<Workspace>(`/task-work/${id}/start`, { method: "POST" }), "Work started — the freelancer was notified")} disabled={!balanced || !t.total} loading={busy}><Play className="h-4 w-4 fill-current" /> Lock plan & start work</Button>
              </div>
            </Card>
          )}
          {draft && !isClient && (
            <Card className="flex items-center gap-3 p-5 text-sm text-sub"><Clock className="h-5 w-5 text-primary" /> {w.client.name} is still planning the milestones. You&apos;ll get a notification when milestone 1 starts.</Card>
          )}

          {/* milestones */}
          <Card className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><h3 className="text-lg font-bold">Milestones</h3><p className="text-xs text-sub">{t.total} milestone{t.total === 1 ? "" : "s"} · {bdt(t.plannedBdt)} planned{!draft ? " · each one starts after the previous is approved" : ""}</p></div>
              {isClient && !draft && !done && t.unplannedBdt > 0 && <Button variant="secondary" size="sm" onClick={() => setEditing("new")}><Plus className="h-4 w-4" /> Add milestone</Button>}
            </div>
            {w.milestones.length === 0 ? <p className="mt-4 rounded-2xl bg-muted/60 px-4 py-8 text-center text-sm text-sub">No milestones yet.</p> : (
              <ol className="relative mt-5">
                {w.milestones.map((m, i) => (
                  <MilestoneItem key={m.id} m={m} last={i === w.milestones.length - 1} w={w} expanded={isOpen(m)} busy={busy}
                    onToggle={() => setOpen((o) => ({ ...o, [m.id]: !isOpen(m) }))}
                    onEdit={() => setEditing(m)} onSubmit={() => setSubmitting(m)} onReview={(mode, s) => setReview({ mode, m, s })}
                    onMove={(dir) => act(() => api<Workspace>(`/task-work/milestones/${m.id}`, { method: "PATCH", body: { move: dir } }))}
                    onDelete={() => confirm(`Delete milestone "${m.title}"?`) && act(() => api<Workspace>(`/task-work/milestones/${m.id}`, { method: "DELETE" }), "Milestone deleted")} />
                ))}
              </ol>
            )}
          </Card>
        </div>

        {/* right column */}
        <div className="space-y-5 lg:sticky lg:top-4">
          <Card className="p-5">
            <h4 className="font-bold">About the task</h4>
            <p className="mt-2 text-sm leading-relaxed text-ink-700">{w.task.description}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">{w.task.skills.map((s) => <span key={s} className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-semibold text-sub">{s}</span>)}</div>
            <dl className="mt-4 space-y-1.5 text-sm">
              <div className="flex justify-between"><dt className="text-sub">Posted budget</dt><dd className="font-semibold">{bdt(w.task.budgetBdt)}</dd></div>
              <div className="flex justify-between"><dt className="text-sub">Agreed amount</dt><dd className="font-bold text-primary">{bdt(w.task.agreedAmountBdt)}</dd></div>
              <div className="flex justify-between"><dt className="text-sub">Hired</dt><dd className="font-semibold">{fmtDate(w.task.hiredAt)}</dd></div>
            </dl>
          </Card>
          <Card className="p-5">
            <h4 className="font-bold">Activity</h4>
            <ul className="mt-3 max-h-[520px] space-y-3 overflow-y-auto pr-1">
              {w.activity.map((a) => (
                <li key={a.id} className="flex gap-3 text-sm">
                  <ActivityDot type={a.type} />
                  <div className="min-w-0">
                    <div className="text-ink-700"><b className="text-ink-900">{a.actor?.name ?? "Dexterity"}</b> · {a.message}</div>
                    <div className="text-[11px] text-mute" title={fmtDateTime(a.createdAt)}>{ago(a.createdAt)}</div>
                  </div>
                </li>
              ))}
              {w.activity.length === 0 && <li className="text-sm text-sub">Nothing yet.</li>}
            </ul>
          </Card>
        </div>
      </div>

      <MilestoneModal open={!!editing} onClose={() => setEditing(null)} w={w} milestone={editing === "new" ? null : editing} onSaved={apply} />
      <PlanModal open={planning} onClose={() => setPlanning(false)} w={w} onSaved={apply} />
      <SubmitModal open={!!submitting} onClose={() => setSubmitting(null)} m={submitting} onSaved={apply} />
      <ReviewModal mode={review?.mode ?? null} onClose={() => setReview(null)} m={review?.m ?? null} sub={review?.s ?? null} onSaved={apply} />
    </div>
  );
}

const BackLink = () => <Link href="/projects" className="flex items-center gap-1.5 text-sm font-bold text-primary"><ArrowLeft className="h-4 w-4" /> My projects</Link>;

function ActivityDot({ type }: { type: string }) {
  const c = type === "APPROVED" || type === "COMPLETED" ? "bg-success" : type === "REVISION_REQUESTED" ? "bg-warning" : type === "SUBMITTED" ? "bg-info" : "bg-primary";
  return <span className={cx("mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full", c)} />;
}

function StepCircle({ m }: { m: MilestoneT }) {
  if (m.status === "APPROVED") return <span className="grid h-9 w-9 place-items-center rounded-full bg-success text-white"><Check className="h-5 w-5" strokeWidth={3} /></span>;
  if (m.status === "PENDING") return <span className="grid h-9 w-9 place-items-center rounded-full border-2 border-ink-300 bg-white text-sm font-bold text-sub">{m.order}</span>;
  const c = m.status === "REVISION_REQUESTED" ? "bg-warning" : m.status === "SUBMITTED" ? "bg-info" : "bg-primary";
  return <span className={cx("grid h-9 w-9 place-items-center rounded-full text-sm font-bold text-white ring-4", c, m.status === "IN_PROGRESS" ? "ring-primary-soft" : "ring-transparent")}>{m.order}</span>;
}

function MilestoneItem({ m, last, w, expanded, busy, onToggle, onEdit, onSubmit, onReview, onMove, onDelete }: {
  m: MilestoneT; last: boolean; w: Workspace; expanded: boolean; busy: boolean; onToggle: () => void; onEdit: () => void; onSubmit: () => void;
  onReview: (mode: "APPROVE" | "REQUEST_REVISION", s: SubmissionT) => void; onMove: (d: "up" | "down") => void; onDelete: () => void;
}) {
  const [showOld, setShowOld] = useState(false);
  const isClient = w.me === "CLIENT", isFreelancer = w.me === "FREELANCER";
  const st = STATUS[m.status];
  const latest = m.submissions[0];
  const older = m.submissions.slice(1);
  const editable = isClient && m.status !== "APPROVED" && w.task.status !== "COMPLETED";
  const idx = w.milestones.findIndex((x) => x.id === m.id);
  const prev = w.milestones[idx - 1], next = w.milestones[idx + 1];
  const canMove = (o?: MilestoneT) => isClient && m.status === "PENDING" && o?.status === "PENDING";
  const canSubmit = isFreelancer && w.task.planStatus === "ACTIVE" && (m.status === "IN_PROGRESS" || m.status === "REVISION_REQUESTED");

  return (
    <li className="relative flex gap-4 pb-6 last:pb-0">
      {!last && <span className={cx("absolute left-[17px] top-10 bottom-0 w-0.5", m.status === "APPROVED" ? "bg-success/50" : "bg-ink-100")} aria-hidden />}
      <StepCircle m={m} />
      <div className={cx("min-w-0 flex-1 rounded-2xl border", m.status === "IN_PROGRESS" || m.status === "REVISION_REQUESTED" || m.status === "SUBMITTED" ? "border-primary-light/60 shadow-card" : "border-ink-100")}>
        <button onClick={onToggle} aria-expanded={expanded} className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-left">
          <span className="min-w-0 flex-1 font-bold text-ink-900">{m.title}</span>
          <Badge tone={st.tone}>{st.label}{m.revisions > 0 && m.status !== "APPROVED" ? ` · ${m.revisions} revision${m.revisions > 1 ? "s" : ""}` : ""}</Badge>
          <span className="text-sm font-extrabold text-ink-900">{bdt(m.amountBdt)}</span>
          <span className={cx("flex items-center gap-1 text-xs", m.overdue ? "font-bold text-danger" : "text-sub")}>
            {m.overdue ? <AlertTriangle className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
            {m.status === "APPROVED" && m.approvedAt ? `approved ${fmtDate(m.approvedAt)}` : `${fmtDate(m.dueDate)} · ${dueText(m.daysLeft, m.overdue)}`}
          </span>
          <ChevronDown className={cx("h-4 w-4 text-mute transition", expanded && "rotate-180")} />
        </button>

        {expanded && (
          <div className="space-y-4 border-t border-ink-100 px-4 py-4">
            {m.description && <p className="text-sm text-ink-700">{m.description}</p>}
            <div>
              <div className="text-xs font-bold uppercase tracking-wide text-mute">Deliverables</div>
              <ul className="mt-2 space-y-1.5">
                {m.deliverables.map((d, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-ink-700">
                    {m.status === "APPROVED" ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 fill-success text-white" /> : <span className="mt-1 h-3.5 w-3.5 shrink-0 rounded border-2 border-ink-300" />}{d}
                  </li>
                ))}
              </ul>
            </div>

            {m.status === "PENDING" && w.task.planStatus === "ACTIVE" && <p className="flex items-center gap-2 text-sm text-sub"><Lock className="h-4 w-4" /> Starts when milestone {m.order - 1} is approved.</p>}

            {latest && <SubmissionBox s={latest} current />}
            {older.length > 0 && (
              <div>
                <button onClick={() => setShowOld((v) => !v)} className="text-xs font-bold text-primary">{showOld ? "Hide" : "Show"} {older.length} earlier version{older.length > 1 ? "s" : ""}</button>
                {showOld && <div className="mt-2 space-y-3">{older.map((s) => <SubmissionBox key={s.id} s={s} />)}</div>}
              </div>
            )}

            {/* actions */}
            <div className="flex flex-wrap items-center gap-2">
              {canSubmit && <Button onClick={onSubmit}><Send className="h-4 w-4" /> {m.status === "REVISION_REQUESTED" ? `Submit revision v${m.submissions.length + 1}` : "Submit work"}</Button>}
              {isFreelancer && m.status === "SUBMITTED" && <span className="flex items-center gap-2 text-sm font-semibold text-[#1d4ed8]"><Clock className="h-4 w-4" /> Waiting for {w.client.name}&apos;s review</span>}
              {isClient && m.status === "SUBMITTED" && latest && (
                <>
                  <button disabled={busy} onClick={() => onReview("APPROVE", latest)} className="flex h-11 items-center gap-2 rounded-full bg-success px-5 text-[15px] font-semibold text-white hover:bg-[#16a34a] disabled:opacity-60"><CheckCircle2 className="h-4 w-4" /> Approve & release {bdt(m.amountBdt)}</button>
                  <Button variant="outline" onClick={() => onReview("REQUEST_REVISION", latest)}><RotateCcw className="h-4 w-4" /> Request revision</Button>
                </>
              )}
              {isClient && (m.status === "IN_PROGRESS" || m.status === "REVISION_REQUESTED") && <span className="text-sm text-sub">Waiting for {w.freelancer.name} to {m.status === "REVISION_REQUESTED" ? "send a revision" : "submit work"}.</span>}
              {editable && (
                <div className="ml-auto flex items-center gap-1">
                  {canMove(prev) && <IconBtn label="Move up" onClick={() => onMove("up")}><ArrowUp className="h-4 w-4" /></IconBtn>}
                  {canMove(next) && <IconBtn label="Move down" onClick={() => onMove("down")}><ArrowDown className="h-4 w-4" /></IconBtn>}
                  <IconBtn label={m.status === "PENDING" ? "Edit milestone" : "Edit / extend deadline"} onClick={onEdit}><Pencil className="h-4 w-4" /></IconBtn>
                  {m.status === "PENDING" && !m.submissions.length && <IconBtn label="Delete milestone" onClick={onDelete}><Trash2 className="h-4 w-4" /></IconBtn>}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </li>
  );
}

const IconBtn = ({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) => (
  <button type="button" onClick={onClick} aria-label={label} title={label} className="grid h-9 w-9 place-items-center rounded-full text-mute hover:bg-muted hover:text-primary">{children}</button>
);

function SubmissionBox({ s, current }: { s: SubmissionT; current?: boolean }) {
  const images = s.files.filter((f) => f.mime.startsWith("image/"));
  return (
    <div className={cx("rounded-2xl p-4", current ? "bg-muted/70" : "bg-muted/40")}>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full bg-white px-2.5 py-0.5 font-bold text-ink-700">v{s.version}</span>
        <span className="text-sub">submitted {fmtDateTime(s.createdAt)}</span>
        {s.status === "PENDING_REVIEW" && <Badge tone="info">Awaiting review</Badge>}
        {s.status === "REVISION_REQUESTED" && <Badge tone="warning">Changes requested</Badge>}
        {s.status === "APPROVED" && <Badge tone="success">Approved</Badge>}
      </div>
      <p className="mt-2 whitespace-pre-line text-sm text-ink-700">{s.message}</p>
      {images.length > 0 && (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {images.map((f) => (
            <a key={f.id} href={mediaUrl(`/task-work/files/${f.id}/download?inline=1`)} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border border-ink-100 bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={mediaUrl(`/task-work/files/${f.id}/download?inline=1`)} alt={f.name} className="aspect-[16/10] w-full object-cover object-top" />
            </a>
          ))}
        </div>
      )}
      {(s.files.length > 0 || s.links.length > 0) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {s.files.map((f) => (
            <a key={f.id} href={mediaUrl(`/task-work/files/${f.id}/download`)} className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-ink-700 hover:text-primary">
              <FileText className="h-3.5 w-3.5 text-primary" /> {f.name} · {fileSize(f.bytes)} <Download className="h-3.5 w-3.5" />
            </a>
          ))}
          {s.links.map((l) => (
            <a key={l} href={l} target="_blank" rel="noreferrer noopener" className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-primary hover:underline">
              <ExternalLink className="h-3.5 w-3.5" /> {l.replace(/^https?:\/\//, "").slice(0, 40)}
            </a>
          ))}
        </div>
      )}
      {s.feedback && (
        <div className={cx("mt-3 rounded-xl px-3 py-2 text-sm", s.status === "REVISION_REQUESTED" ? "bg-warning/15 text-[#92400e]" : "bg-success/10 text-[#166534]")}>
          <b>Client{s.reviewedAt ? ` · ${fmtDateTime(s.reviewedAt)}` : ""}:</b> {s.feedback}
        </div>
      )}
    </div>
  );
}
