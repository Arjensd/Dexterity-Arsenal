"use client";
// [M4] Member 4 – Md. Abdullah (22299119)
// MODULE 3 / FEATURE 4 – dialogs of the project workspace: milestone form, plan suggestion, submit work, review work
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, FileText, Link2, Paperclip, Plus, RotateCcw, Sparkles, Trash2, Upload, X } from "lucide-react";
import { api } from "@/lib/api";
import { fileSize, uploadWithProgress } from "@/lib/courseMarketplace"; // [M1] upload helper with a progress bar
import { bdt, dateInput, endOfDay, fmtDate, type MilestoneDraft, type MilestoneT, type SubmissionT, type Workspace } from "@/lib/taskWork";
import { Modal } from "@/components/Modal";
import { Button, cx, inputCls, Label, useToast } from "@/components/ui";

const MAX_FILES = 5, MAX_MB = 25;

/** Add or edit one milestone (client) */
export function MilestoneModal({ open, onClose, w, milestone, onSaved }: { open: boolean; onClose: () => void; w: Workspace; milestone: MilestoneT | null; onSaved: (w: Workspace) => void }) {
  const toast = useToast();
  const [f, setF] = useState({ title: "", description: "", deliverables: [""], amount: "", due: "" });
  const [busy, setBusy] = useState(false);
  const locked = !!milestone?.submissions.length; // amount can't change once work was submitted
  const left = w.totals.agreedBdt - w.totals.plannedBdt + (milestone?.amountBdt ?? 0);

  useEffect(() => {
    if (!open) return;
    setF(milestone
      ? { title: milestone.title, description: milestone.description ?? "", deliverables: milestone.deliverables.length ? milestone.deliverables : [""], amount: String(milestone.amountBdt), due: dateInput(milestone.dueDate) }
      : { title: "", description: "", deliverables: [""], amount: left > 0 ? String(left) : "", due: dateInput(new Date(Date.now() + 7 * 864e5)) });
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const amount = Number(f.amount);
  const deliverables = f.deliverables.map((d) => d.trim()).filter(Boolean);
  const valid = f.title.trim().length >= 3 && deliverables.length > 0 && amount >= 100 && amount <= left && !!f.due;
  const save = async () => {
    setBusy(true);
    const body = { title: f.title.trim(), description: f.description.trim() || null, deliverables, amountBdt: amount, dueDate: endOfDay(f.due) };
    try {
      const r = milestone
        ? await api<Workspace>(`/task-work/milestones/${milestone.id}`, { method: "PATCH", body: locked ? { ...body, amountBdt: undefined } : body })
        : await api<Workspace>(`/task-work/${w.task.id}/milestones`, { method: "POST", body });
      toast("success", milestone ? "Milestone updated" : "Milestone added");
      onSaved(r);
    } catch (e) { toast("error", (e as Error).message); } finally { setBusy(false); }
  };

  return (
    <Modal open={open} onClose={onClose} className="max-w-lg">
      <div className="max-h-[88vh] overflow-y-auto p-7">
        <h3 className="text-xl font-extrabold">{milestone ? `Edit milestone ${milestone.order}` : "Add a milestone"}</h3>
        <div className="mt-5 space-y-4">
          <div><Label>Title</Label><input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} className={inputCls} placeholder="e.g. Frontend pages" autoFocus /></div>
          <div><Label>Description (optional)</Label><textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} rows={2} className={inputCls} placeholder="What this milestone covers" /></div>
          <div>
            <Label>Deliverables</Label>
            <div className="space-y-2">
              {f.deliverables.map((d, i) => (
                <div key={i} className="flex gap-2">
                  <input value={d} onChange={(e) => setF({ ...f, deliverables: f.deliverables.map((x, j) => (j === i ? e.target.value : x)) })} className={cx(inputCls, "py-2")} placeholder={`Deliverable ${i + 1}`} aria-label={`Deliverable ${i + 1}`} />
                  {f.deliverables.length > 1 && <button type="button" onClick={() => setF({ ...f, deliverables: f.deliverables.filter((_, j) => j !== i) })} className="grid w-10 place-items-center rounded-xl text-mute hover:bg-muted hover:text-danger" aria-label="Remove deliverable"><X className="h-4 w-4" /></button>}
                </div>
              ))}
            </div>
            {f.deliverables.length < 10 && <button type="button" onClick={() => setF({ ...f, deliverables: [...f.deliverables, ""] })} className="mt-2 flex items-center gap-1.5 text-sm font-bold text-primary"><Plus className="h-4 w-4" /> Add deliverable</button>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Amount (BDT)</Label>
              <input type="number" min={100} step={100} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} disabled={locked} className={inputCls} aria-label="Amount in BDT" />
              <p className={cx("mt-1 text-[11px]", amount > left ? "font-bold text-danger" : "text-mute")}>{locked ? "Locked: work was already submitted" : `${bdt(left)} left of ${bdt(w.totals.agreedBdt)}`}</p>
            </div>
            <div><Label>Deadline</Label><input type="date" min={dateInput(new Date())} value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} className={inputCls} aria-label="Deadline" /></div>
          </div>
        </div>
        <Button size="lg" className="mt-6 w-full" disabled={!valid} loading={busy} onClick={save}>{milestone ? "Save changes" : "Add milestone"}</Button>
      </div>
    </Modal>
  );
}

/** "Suggest a plan": editable rows the client can save in one go */
export function PlanModal({ open, onClose, w, onSaved }: { open: boolean; onClose: () => void; w: Workspace; onSaved: (w: Workspace) => void }) {
  const toast = useToast();
  const [rows, setRows] = useState<MilestoneDraft[] | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    setRows(null);
    api<MilestoneDraft[]>(`/task-work/${w.task.id}/suggest-plan`, { method: "POST" }).then(setRows).catch((e) => { toast("error", e.message); onClose(); });
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const sum = rows?.reduce((n, r) => n + (Number(r.amountBdt) || 0), 0) ?? 0;
  const set = (i: number, patch: Partial<MilestoneDraft>) => setRows((r) => r && r.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const save = async () => {
    if (!rows) return;
    setBusy(true);
    try {
      const r = await api<Workspace>(`/task-work/${w.task.id}/milestones/bulk`, { method: "POST", body: { milestones: rows.map((x) => ({ ...x, amountBdt: Number(x.amountBdt) })) } });
      toast("success", `Plan saved with ${rows.length} milestones`);
      onSaved(r);
    } catch (e) { toast("error", (e as Error).message); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} className="max-w-2xl">
      <div className="max-h-[88vh] overflow-y-auto p-7">
        <div className="flex items-center gap-2"><Sparkles className="h-5 w-5 text-primary" /><h3 className="text-xl font-extrabold">Suggested milestone plan</h3></div>
        <p className="mt-1 text-sm text-sub">Based on the task ({w.task.category}), the agreed {bdt(w.task.agreedAmountBdt)} and the deadline {fmtDate(w.task.deadline)}. Change anything before saving.</p>
        {!rows ? <div className="mt-6 h-40 animate-pulse rounded-2xl bg-muted" /> : (
          <div className="mt-5 space-y-3">
            {rows.map((r, i) => (
              <div key={i} className="rounded-2xl border border-ink-100 p-4">
                <div className="flex items-center gap-2">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary-soft text-xs font-bold text-primary">{i + 1}</span>
                  <input value={r.title} onChange={(e) => set(i, { title: e.target.value })} className={cx(inputCls, "py-2 font-bold")} aria-label={`Milestone ${i + 1} title`} />
                  {rows.length > 1 && <button onClick={() => setRows(rows.filter((_, j) => j !== i))} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-mute hover:bg-muted hover:text-danger" aria-label="Remove milestone"><Trash2 className="h-4 w-4" /></button>}
                </div>
                <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_130px_150px]">
                  <input value={r.deliverables.join("; ")} onChange={(e) => set(i, { deliverables: e.target.value.split(";").map((x) => x.trim()).filter(Boolean) })} className={cx(inputCls, "py-2 text-sm")} aria-label="Deliverables" title="Separate deliverables with ;" />
                  <input type="number" step={100} value={r.amountBdt} onChange={(e) => set(i, { amountBdt: Number(e.target.value) })} className={cx(inputCls, "py-2 text-sm")} aria-label="Amount in BDT" />
                  <input type="date" value={dateInput(r.dueDate)} onChange={(e) => set(i, { dueDate: endOfDay(e.target.value) })} className={cx(inputCls, "py-2 text-sm")} aria-label="Deadline" />
                </div>
              </div>
            ))}
            <div className={cx("flex items-center justify-between rounded-2xl px-4 py-3 text-sm font-bold", sum === w.task.agreedAmountBdt ? "bg-success/10 text-[#15803d]" : "bg-warning/15 text-[#b45309]")}>
              <span>Total {bdt(sum)}</span>
              <span>{sum === w.task.agreedAmountBdt ? "Matches the agreed amount ✓" : `Agreed: ${bdt(w.task.agreedAmountBdt)}`}</span>
            </div>
          </div>
        )}
        <div className="mt-6 flex gap-3">
          <Button variant="outline" className="flex-1" onClick={onClose}>Cancel</Button>
          <Button className="flex-[2]" disabled={!rows || sum > w.task.agreedAmountBdt || rows.some((r) => r.title.trim().length < 3 || !r.deliverables.length)} loading={busy} onClick={save}>Save this plan</Button>
        </div>
        <p className="mt-2 text-center text-[11px] text-mute">Saving replaces the milestones you've planned so far.</p>
      </div>
    </Modal>
  );
}

/** Freelancer: submit work for the active milestone */
export function SubmitModal({ open, onClose, m, onSaved }: { open: boolean; onClose: () => void; m: MilestoneT | null; onSaved: (w: Workspace) => void }) {
  const toast = useToast();
  const [message, setMessage] = useState("");
  const [links, setLinks] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [checked, setChecked] = useState<boolean[]>([]);
  const [pct, setPct] = useState<number | null>(null);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { if (open && m) { setMessage(""); setLinks(""); setFiles([]); setChecked(m.deliverables.map(() => false)); setPct(null); } }, [open, m]);
  if (!m) return null;
  const add = (list: FileList | null) => {
    if (!list) return;
    const next = [...files];
    for (const f of Array.from(list)) {
      if (f.size > MAX_MB * 1024 * 1024) { toast("error", `${f.name} is larger than ${MAX_MB} MB`); continue; }
      if (next.length >= MAX_FILES) { toast("error", `At most ${MAX_FILES} files`); break; }
      next.push(f);
    }
    setFiles(next);
  };
  const linkList = links.split(/\n|,/).map((x) => x.trim()).filter(Boolean);
  const badLink = linkList.find((l) => !/^https?:\/\/\S+\.\S+/.test(l));
  const valid = message.trim().length >= 10 && (files.length > 0 || linkList.length > 0) && !badLink;
  const revision = m.status === "REVISION_REQUESTED";
  const lastFeedback = m.submissions[0]?.status === "REVISION_REQUESTED" ? m.submissions[0].feedback : null;
  const submit = async () => {
    const fd = new FormData();
    fd.append("message", message.trim());
    fd.append("links", JSON.stringify(linkList));
    files.forEach((f) => fd.append("files", f));
    setPct(0);
    try {
      const r = await uploadWithProgress<{ message: string; project: Workspace }>(`/task-work/milestones/${m.id}/submissions`, fd, setPct);
      toast("success", r.message);
      onSaved(r.project);
    } catch (e) { toast("error", (e as Error).message); setPct(null); }
  };
  return (
    <Modal open={open} onClose={onClose} className="max-w-xl">
      <div className="max-h-[88vh] overflow-y-auto p-7">
        <h3 className="text-xl font-extrabold">{revision ? `Submit revision v${m.submissions.length + 1}` : "Submit work"}</h3>
        <p className="mt-1 text-sm text-sub">Milestone {m.order}: <b className="text-ink-700">{m.title}</b> · {bdt(m.amountBdt)}</p>
        {lastFeedback && <div className="mt-4 rounded-2xl bg-warning/15 px-4 py-3 text-sm text-[#92400e]"><b>Client asked for:</b> {lastFeedback}</div>}

        <div className="mt-5 space-y-4">
          <div>
            <Label>Deliverables (tick what you're delivering)</Label>
            <ul className="space-y-1.5">
              {m.deliverables.map((d, i) => (
                <li key={i}><label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink-700"><input type="checkbox" checked={!!checked[i]} onChange={(e) => setChecked(checked.map((c, j) => (j === i ? e.target.checked : c)))} className="h-4 w-4 accent-[#6c3aed]" /> {d}</label></li>
              ))}
            </ul>
          </div>
          <div><Label>Message to the client</Label><textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={4} className={inputCls} placeholder={revision ? "What did you change?" : "What did you deliver and how can the client check it?"} /></div>
          <div>
            <Label>Links (one per line)</Label>
            <textarea value={links} onChange={(e) => setLinks(e.target.value)} rows={2} className={inputCls} placeholder="https://preview.example.com&#10;https://github.com/…" />
            {badLink && <p className="mt-1 text-[11px] font-bold text-danger">&ldquo;{badLink}&rdquo; isn&apos;t a full link (start with https://)</p>}
          </div>
          <div>
            <Label>Files</Label>
            <button type="button" onClick={() => input.current?.click()} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); add(e.dataTransfer.files); }}
              className={cx("flex w-full flex-col items-center gap-1 rounded-2xl border-2 border-dashed px-4 py-5 text-sm transition", drag ? "border-primary bg-primary-soft text-primary" : "border-primary-light/60 text-sub hover:border-primary")}>
              <Upload className="h-5 w-5 text-primary" /> Drag files here or click to choose
              <span className="text-[11px] text-mute">Up to {MAX_FILES} files · {MAX_MB} MB each · PDF, images, ZIP, Office, Figma, code…</span>
            </button>
            <input ref={input} type="file" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
            {files.length > 0 && (
              <ul className="mt-2 space-y-1.5">
                {files.map((f, i) => (
                  <li key={i} className="flex items-center gap-2 rounded-xl bg-muted/70 px-3 py-2 text-sm"><Paperclip className="h-4 w-4 text-primary" /><span className="flex-1 truncate">{f.name}</span><span className="text-xs text-mute">{fileSize(f.size)}</span>
                    <button onClick={() => setFiles(files.filter((_, j) => j !== i))} aria-label={`Remove ${f.name}`} className="text-mute hover:text-danger"><X className="h-4 w-4" /></button></li>
                ))}
              </ul>
            )}
          </div>
        </div>
        {pct !== null && files.length > 0 && <div className="mt-4 flex items-center gap-3 text-xs font-bold text-primary">Uploading {pct}%<div className="h-1.5 flex-1 overflow-hidden rounded-full bg-primary-soft"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} /></div></div>}
        <Button size="lg" className="mt-6 w-full" disabled={!valid} loading={pct !== null} onClick={submit}>{revision ? "Submit revision" : "Submit for review"}</Button>
        <p className="mt-2 text-center text-[11px] text-mute">The client gets a notification and approves it or asks for changes.</p>
      </div>
    </Modal>
  );
}

/** Client: approve (release payment) or request a revision */
export function ReviewModal({ mode, onClose, m, sub, onSaved }: { mode: "APPROVE" | "REQUEST_REVISION" | null; onClose: () => void; m: MilestoneT | null; sub: SubmissionT | null; onSaved: (w: Workspace) => void }) {
  const toast = useToast();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (mode) setText(""); }, [mode]);
  if (!m || !sub) return null;
  const approve = mode === "APPROVE";
  const send = async () => {
    setBusy(true);
    try {
      const r = await api<{ message: string; project: Workspace }>(`/task-work/submissions/${sub.id}/review`, { method: "POST", body: { decision: mode, feedback: text.trim() || undefined } });
      toast("success", r.message);
      onSaved(r.project);
    } catch (e) { toast("error", (e as Error).message); } finally { setBusy(false); }
  };
  return (
    <Modal open={!!mode} onClose={onClose} className="max-w-md">
      <div className="p-7">
        <div className={cx("grid h-14 w-14 place-items-center rounded-full", approve ? "bg-success/15 text-[#15803d]" : "bg-warning/15 text-[#b45309]")}>{approve ? <CheckCircle2 className="h-7 w-7" /> : <RotateCcw className="h-7 w-7" />}</div>
        <h3 className="mt-4 text-xl font-extrabold">{approve ? `Approve and release ${bdt(m.amountBdt)}?` : "Ask for a revision"}</h3>
        <p className="mt-1 text-sm text-sub">
          {approve ? <>Milestone {m.order} &ldquo;{m.title}&rdquo; will be marked approved and its payment released to the freelancer. The next milestone starts automatically.</>
            : <>Explain what should change in v{sub.version} of &ldquo;{m.title}&rdquo;. The freelancer will submit a new version.</>}
        </p>
        <div className="mt-4"><Label>{approve ? "Note (optional)" : "What should change?"}</Label><textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} className={inputCls} placeholder={approve ? "Great work!" : "e.g. Please use our brand colour for the buttons…"} autoFocus /></div>
        <div className="mt-6 flex gap-3">
          <Button variant="outline" className="flex-1" onClick={onClose}>Cancel</Button>
          <Button className={cx("flex-[1.6]", approve ? "bg-success hover:bg-[#16a34a]" : "bg-warning hover:bg-[#d97706]")} disabled={!approve && text.trim().length < 5} loading={busy} onClick={send}>
            {approve ? <><CheckCircle2 className="h-4 w-4" /> Approve & release</> : <><RotateCcw className="h-4 w-4" /> Request revision</>}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export const FileIcon = FileText;
export const LinkIcon = Link2;
