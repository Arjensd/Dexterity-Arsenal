"use client";
// [M1] Member 1 – Amed Rawnak Ishrak Bhuban (22299140)
// MODULE 3 / FEATURE 1 – Task detail: apply with a proposal, negotiate (offers / counter-offers), hire.
// Client: sees every proposal with skill match + "✓ Assessed" skills [M4] and hires one. Freelancer: sees their own proposal.
import Link from "next/link";
import { use, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, BadgeCheck, Ban, CalendarClock, CheckCircle2, Clock, Handshake, MessageSquare, Repeat, Send, Star, Undo2, Users, XCircle } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { APP_STATUS, ago, bdt, daysLeftText, type Offer, type Proposal, type TaskDetail } from "@/lib/tasks";
import { CATEGORY_TONE, SkillChips, TasksHeader } from "@/components/tasks/bits";
import { Modal } from "@/components/Modal";
import { Avatar, Badge, Button, Card, cx, inputCls, Label, Skeleton, useToast } from "@/components/ui";

type SortBy = "match" | "price" | "newest";

export default function TaskPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user, loading } = useAuth();
  const ready = !loading;
  const router = useRouter();
  const toast = useToast();
  const [t, setT] = useState<TaskDetail | null>(null);
  const [error, setError] = useState("");
  const [sortBy, setSortBy] = useState<SortBy>("match");
  const [counter, setCounter] = useState<Proposal | null>(null);
  const [hire, setHire] = useState<{ p: Proposal; o: Offer } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api<TaskDetail>(`/tasks/${id}`).then(setT).catch((e) => setError(e.message)), [id]);
  useEffect(() => { if (ready) load(); }, [ready, load]);

  const run = async (fn: () => Promise<{ message?: string }>) => {
    setBusy(true);
    try { const r = await fn(); if (r?.message) toast("success", r.message); await load(); } catch (e) { toast("error", (e as Error).message); } finally { setBusy(false); }
  };
  const accept = async (o: Offer) => {
    setBusy(true);
    try {
      const r = await api<{ message: string; projectUrl: string }>(`/tasks/offers/${o.id}/accept`, { method: "POST" });
      toast("success", r.message);
      setHire(null);
      await load();
    } catch (e) { toast("error", (e as Error).message); } finally { setBusy(false); }
  };

  if (error) return <div className="max-w-[1120px]"><BackLink /><Card className="mt-4 p-10 text-center text-sub">{error}</Card></div>;
  if (!t) return <div className="max-w-[1120px] space-y-4"><Skeleton className="h-12 w-1/2" /><div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]"><Skeleton className="h-[480px] rounded-3xl" /><Skeleton className="h-[300px] rounded-3xl" /></div></div>;

  const proposals = [...(t.applications ?? [])].sort((a, b) => {
    const rank = (p: Proposal) => (p.status === "HIRED" ? 0 : p.status === "PENDING" || p.status === "NEGOTIATING" ? 1 : 2);
    if (rank(a) !== rank(b)) return rank(a) - rank(b);
    if (sortBy === "price") return lastOffer(a).amountBdt - lastOffer(b).amountBdt;
    if (sortBy === "newest") return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    return (b.match?.percent ?? 0) - (a.match?.percent ?? 0) || b.freelancer.ratingAvg - a.freelancer.ratingAvg;
  });
  const waiting = proposals.filter((p) => p.turn === "CLIENT").length;

  return (
    <div className="max-w-[1120px]">
      <TasksHeader title="" active={null}><BackLink /></TasksHeader>

      {t.hiredUser && t.projectUrl && (
        <div className="pop-in mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-success/10 px-5 py-3.5 text-sm">
          <span className="flex items-center gap-2 font-bold text-[#15803d]"><Handshake className="h-5 w-5" /> {t.isMine ? `You hired ${t.hiredUser.name}` : "You were hired"} for {bdt(t.agreedAmountBdt ?? 0)}.{t.isMine ? " Next: split the work into milestones." : " The client will plan the milestones."}</span>
          <Link href={t.projectUrl} className="flex items-center gap-1.5 rounded-full bg-success px-4 py-2 font-bold text-white">Open project workspace <ArrowRight className="h-4 w-4" /></Link>
        </div>
      )}
      {t.status === "CANCELLED" && <div className="mb-4 rounded-2xl bg-danger/10 px-5 py-3 text-sm font-semibold text-[#b91c1c]">You cancelled this task.</div>}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5">
          <Card className="p-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className={cx("rounded-full px-2.5 py-0.5 text-xs font-bold", CATEGORY_TONE[t.category] ?? CATEGORY_TONE.Other)}>{t.category}</span>
              {t.status === "OPEN" ? <Badge tone="success">Open for proposals</Badge> : t.status === "IN_PROGRESS" ? <Badge tone="primary">In progress</Badge> : t.status === "COMPLETED" ? <Badge tone="success">Completed</Badge> : <Badge tone="neutral">Cancelled</Badge>}
              <span className="text-xs text-sub">posted {ago(t.createdAt)}</span>
            </div>
            <h1 className="mt-3 text-[28px]">{t.title}</h1>
            <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-ink-700">{t.description}</p>
            <div className="mt-4"><div className="mb-2 text-xs font-bold uppercase tracking-wide text-mute">Skills needed</div><SkillChips skills={t.skills} matched={t.match?.matched} max={10} /></div>
            {t.match && !t.isMine && <p className="mt-3 text-sm text-sub">You have <b className="text-[#15803d]">{t.match.matched.length} of {t.skills.length}</b> of these skills ({t.match.percent}% match).</p>}
          </Card>

          {/* client: proposals */}
          {t.isMine && (
            <Card className="p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold">Proposals ({proposals.length})</h3>
                  {waiting > 0 && t.status === "OPEN" && <p className="text-xs font-bold text-[#b45309]">{waiting} waiting for your reply</p>}
                </div>
                <select value={sortBy} onChange={(e) => setSortBy(e.target.value as SortBy)} aria-label="Sort proposals" className="h-10 rounded-2xl border border-ink-100 bg-white px-3 text-sm font-semibold text-ink-700">
                  <option value="match">Best skill match</option><option value="price">Lowest price</option><option value="newest">Newest</option>
                </select>
              </div>
              {proposals.length === 0 && <p className="mt-4 rounded-2xl bg-muted/60 px-4 py-8 text-center text-sm text-sub">No proposals yet. Freelancers with matching skills see your task first.</p>}
              <div className="mt-4 space-y-4">
                {proposals.map((p) => (
                  <ProposalCard key={p.id} p={p} t={t} me={user?.id ?? ""} busy={busy}
                    onHire={(o) => setHire({ p, o })} onCounter={() => setCounter(p)}
                    onDecline={() => confirm(`Decline ${p.freelancer.name}'s proposal?`) && run(() => api(`/tasks/applications/${p.id}/reject`, { method: "POST", body: {} }))} />
                ))}
              </div>
            </Card>
          )}

          {/* freelancer: my proposal */}
          {!t.isMine && t.myApplication && (
            <Card className="p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-bold">Your proposal</h3>
                <Badge tone={APP_STATUS[t.myApplication.status].tone}>{APP_STATUS[t.myApplication.status].label}</Badge>
              </div>
              {t.myApplication.rejectReason && <p className="mt-2 rounded-xl bg-danger/10 px-3 py-2 text-sm text-[#991b1b]">Client: {t.myApplication.rejectReason}</p>}
              <p className="mt-3 whitespace-pre-line text-sm text-ink-700">{t.myApplication.coverLetter}</p>
              <Thread offers={t.myApplication.offers} me={user?.id ?? ""} clientName={t.client.name} />
              {(t.myApplication.status === "PENDING" || t.myApplication.status === "NEGOTIATING") && (
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {t.myApplication.turn === "FREELANCER" ? (() => {
                    const o = lastOffer(t.myApplication);
                    return (
                      <>
                        <button disabled={busy} onClick={() => accept(o)} className="flex h-11 items-center gap-2 rounded-full bg-success px-5 font-semibold text-white hover:bg-[#16a34a] disabled:opacity-60"><CheckCircle2 className="h-4 w-4" /> Accept {bdt(o.amountBdt)} · {o.deliveryDays} days</button>
                        <Button variant="outline" onClick={() => setCounter(t.myApplication)}><Repeat className="h-4 w-4" /> Counter-offer</Button>
                      </>
                    );
                  })() : (
                    <>
                      <span className="flex items-center gap-2 text-sm font-semibold text-[#1d4ed8]"><Clock className="h-4 w-4" /> Waiting for {t.client.name} to reply</span>
                      <Button variant="ghost" size="sm" onClick={() => setCounter(t.myApplication)}><Repeat className="h-4 w-4" /> Change my offer</Button>
                    </>
                  )}
                  <Button variant="ghost" size="sm" className="ml-auto" onClick={() => confirm("Withdraw your proposal?") && run(() => api(`/tasks/applications/${t.myApplication!.id}/withdraw`, { method: "POST" }))}><Undo2 className="h-4 w-4" /> Withdraw</Button>
                </div>
              )}
            </Card>
          )}

          {/* freelancer: apply */}
          {t.canApply && <ApplyForm t={t} onDone={load} />}
          {!user && t.status === "OPEN" && (
            <Card className="flex flex-wrap items-center justify-between gap-3 p-6"><span className="text-sm text-sub">Sign in to send a proposal for this task.</span><Button onClick={() => router.push(`/login?next=/tasks/${t.id}`)}>Sign in to apply</Button></Card>
          )}
        </div>

        {/* right column */}
        <div className="space-y-5 lg:sticky lg:top-4">
          <Card className="p-5">
            <div className="text-xs font-bold uppercase tracking-wide text-mute">Budget</div>
            <div className="text-[28px] font-extrabold text-ink-900">{bdt(t.budgetBdt)}</div>
            {t.agreedAmountBdt != null && <div className="text-sm font-bold text-[#15803d]">Agreed: {bdt(t.agreedAmountBdt)}</div>}
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex items-center justify-between"><dt className="flex items-center gap-1.5 text-sub"><CalendarClock className="h-4 w-4" /> Deadline</dt><dd className={cx("font-semibold", t.daysLeft <= 3 && t.status === "OPEN" && "text-danger")}>{new Date(t.deadline).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}{t.status === "OPEN" ? ` · ${daysLeftText(t.daysLeft)}` : ""}</dd></div>
              <div className="flex items-center justify-between"><dt className="flex items-center gap-1.5 text-sub"><Users className="h-4 w-4" /> Proposals</dt><dd className="font-semibold">{t.proposals}</dd></div>
            </dl>
            {t.isMine && t.status === "OPEN" && (
              <Button variant="danger" size="sm" className="mt-4 w-full" onClick={() => confirm("Cancel this task? Everyone who applied will be told.") && run(() => api(`/tasks/${t.id}/cancel`, { method: "POST" }))}><Ban className="h-4 w-4" /> Cancel task</Button>
            )}
          </Card>
          <Card className="p-5">
            <div className="text-xs font-bold uppercase tracking-wide text-mute">Client</div>
            <div className="mt-3 flex items-center gap-3">
              <Avatar name={t.client.name} size={44} />
              <div>
                <div className="flex items-center gap-1 font-bold text-ink-900">{t.client.name}{t.client.isVerified && <BadgeCheck className="h-4 w-4 text-success" aria-label="Verified" />}</div>
                {t.client.ratingCount > 0 && <div className="flex items-center gap-1 text-xs text-sub"><Star className="h-3.5 w-3.5 fill-warning text-warning" /> {t.client.ratingAvg.toFixed(1)} ({t.client.ratingCount})</div>}
              </div>
            </div>
          </Card>
          <Card className="p-5 text-sm text-sub">
            <div className="font-bold text-ink-900">How hiring works</div>
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              <li>Freelancers send a proposal with a price and delivery time.</li>
              <li>Either side can send a counter-offer.</li>
              <li>Accepting the other side&apos;s latest offer hires the freelancer.</li>
              <li>The project then gets milestones, paid one by one.</li>
            </ol>
          </Card>
        </div>
      </div>

      <CounterModal p={counter} task={t} meIsClient={t.isMine} onClose={() => setCounter(null)} onDone={() => { setCounter(null); load(); }} />
      <Modal open={!!hire} onClose={() => setHire(null)} className="max-w-md">
        {hire && (
          <div className="p-7">
            <div className="grid h-14 w-14 place-items-center rounded-full bg-success/15 text-[#15803d]"><Handshake className="h-7 w-7" /></div>
            <h3 className="mt-4 text-xl font-extrabold">Hire {hire.p.freelancer.name}?</h3>
            <p className="mt-1 text-sm text-sub">You accept their offer of <b className="text-ink-900">{bdt(hire.o.amountBdt)}</b> with delivery in <b className="text-ink-900">{hire.o.deliveryDays} days</b>. The other proposals are declined automatically, and the task becomes a project where you set milestones.</p>
            <div className="mt-6 flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setHire(null)}>Cancel</Button>
              <Button className="flex-[1.6] bg-success hover:bg-[#16a34a]" loading={busy} onClick={() => accept(hire.o)}><CheckCircle2 className="h-4 w-4" /> Hire for {bdt(hire.o.amountBdt)}</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

const BackLink = () => <Link href="/tasks" className="flex items-center gap-1.5 text-sm font-bold text-primary"><ArrowLeft className="h-4 w-4" /> Task Marketplace</Link>;
const lastOffer = (p: { offers: Offer[] }) => [...p.offers].reverse().find((o) => o.status === "OPEN") ?? p.offers[p.offers.length - 1];

function Thread({ offers, me, clientName }: { offers: Offer[]; me: string; clientName: string }) {
  if (offers.length === 0) return null;
  return (
    <ol className="mt-4 space-y-2 border-l-2 border-ink-100 pl-4">
      {offers.map((o) => {
        const mine = o.fromUserId === me;
        return (
          <li key={o.id} className={cx("relative rounded-2xl px-3.5 py-2.5 text-sm", o.status === "OPEN" ? "bg-primary-soft/70" : o.status === "ACCEPTED" ? "bg-success/10" : "bg-muted/60")}>
            <span className={cx("absolute -left-[23px] top-3.5 h-3 w-3 rounded-full ring-2 ring-white", o.status === "OPEN" ? "bg-primary" : o.status === "ACCEPTED" ? "bg-success" : "bg-ink-300")} />
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <b className="text-ink-900">{mine ? "You" : o.fromUser.name}</b>
              <span className={cx("font-extrabold", o.status === "SUPERSEDED" || o.status === "DECLINED" ? "text-mute line-through" : "text-ink-900")}>{bdt(o.amountBdt)} · {o.deliveryDays} days</span>
              <span className="text-[11px] text-mute">{new Date(o.createdAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span>
              {o.status === "ACCEPTED" && <span className="text-[11px] font-bold text-[#15803d]">✓ accepted</span>}
              {o.status === "DECLINED" && <span className="text-[11px] font-bold text-danger">declined</span>}
              {o.status === "OPEN" && <span className="text-[11px] font-bold text-primary">current offer</span>}
            </div>
            {o.message && o.message !== "My proposal" && <p className="mt-1 flex gap-1.5 text-ink-700"><MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-mute" />{o.message}</p>}
          </li>
        );
      })}
      <li className="sr-only">Negotiation with {clientName}</li>
    </ol>
  );
}

function ProposalCard({ p, t, me, busy, onHire, onCounter, onDecline }: { p: Proposal; t: TaskDetail; me: string; busy: boolean; onHire: (o: Offer) => void; onCounter: () => void; onDecline: () => void }) {
  const [open, setOpen] = useState(p.status === "NEGOTIATING" || p.status === "HIRED");
  const o = lastOffer(p);
  const active = (p.status === "PENDING" || p.status === "NEGOTIATING") && t.status === "OPEN";
  return (
    <div className={cx("rounded-2xl border p-4", p.status === "HIRED" ? "border-success/50 bg-success/5" : active && p.turn === "CLIENT" ? "border-primary-light/70" : "border-ink-100", !active && p.status !== "HIRED" && "opacity-70")}>
      <div className="flex flex-wrap items-start gap-3">
        <Avatar name={p.freelancer.name} size={44} />
        <div className="min-w-[200px] flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <b className="text-ink-900">{p.freelancer.name}</b>
            {p.freelancer.isVerified && <BadgeCheck className="h-4 w-4 text-success" aria-label="Verified" />}
            <Badge tone={APP_STATUS[p.status].tone}>{APP_STATUS[p.status].label}</Badge>
          </div>
          <div className="text-xs text-sub">{p.freelancer.headline ?? "Freelancer"}{p.freelancer.ratingCount > 0 && <> · <Star className="inline h-3 w-3 fill-warning text-warning" /> {p.freelancer.ratingAvg.toFixed(1)}</>}{p.completedProjects ? ` · ${p.completedProjects} completed project${p.completedProjects > 1 ? "s" : ""}` : ""}</div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className={cx("rounded-full px-2 py-0.5 font-bold", (p.match?.percent ?? 0) >= 50 ? "bg-success/15 text-[#15803d]" : "bg-muted text-sub")}>{p.match?.percent ?? 0}% skill match</span>
            {p.assessed?.map((s) => <span key={s} className="flex items-center gap-0.5 rounded-full bg-success/15 px-2 py-0.5 font-bold text-[#15803d]" title="Passed the skill assessment"><BadgeCheck className="h-3 w-3" /> {s} assessed</span>)}
          </div>
        </div>
        <div className="text-right">
          <div className="text-lg font-extrabold text-ink-900">{bdt(o.amountBdt)}</div>
          <div className="text-xs text-sub">{o.deliveryDays} days{p.offers.length > 1 ? ` · bid was ${bdt(p.bidBdt)}` : ""}</div>
        </div>
      </div>
      <p className={cx("mt-3 whitespace-pre-line text-sm text-ink-700", !open && "line-clamp-2")}>{p.coverLetter}</p>
      {p.rejectReason && <p className="mt-2 text-xs text-sub">Declined: {p.rejectReason}</p>}
      <button onClick={() => setOpen((v) => !v)} className="mt-1 text-xs font-bold text-primary">{open ? "Hide" : "Show"} negotiation ({p.offers.length})</button>
      {open && <Thread offers={p.offers} me={me} clientName={t.client.name} />}
      {active && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {p.turn === "CLIENT" ? (
            <>
              <button disabled={busy} onClick={() => onHire(o)} className="flex h-10 items-center gap-2 rounded-full bg-success px-4 text-sm font-semibold text-white hover:bg-[#16a34a] disabled:opacity-60"><Handshake className="h-4 w-4" /> Hire for {bdt(o.amountBdt)}</button>
              <Button size="sm" variant="outline" onClick={onCounter}><Repeat className="h-4 w-4" /> Counter-offer</Button>
            </>
          ) : (
            <>
              <span className="flex items-center gap-1.5 text-sm font-semibold text-[#1d4ed8]"><Clock className="h-4 w-4" /> Waiting for {p.freelancer.name}</span>
              <Button size="sm" variant="ghost" onClick={onCounter}><Repeat className="h-4 w-4" /> Change my offer</Button>
            </>
          )}
          <Button size="sm" variant="ghost" className="ml-auto text-danger" onClick={onDecline}><XCircle className="h-4 w-4" /> Decline</Button>
        </div>
      )}
    </div>
  );
}

function ApplyForm({ t, onDone }: { t: TaskDetail; onDone: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ bid: String(t.budgetBdt), days: "7", letter: "" });
  const [busy, setBusy] = useState(false);
  const valid = Number(f.bid) >= 100 && Number(f.days) >= 1 && f.letter.trim().length >= 30;
  const send = async () => {
    setBusy(true);
    try {
      const r = await api<{ message: string }>(`/tasks/${t.id}/applications`, { method: "POST", body: { bidBdt: Number(f.bid), deliveryDays: Number(f.days), coverLetter: f.letter.trim() } });
      toast("success", r.message);
      onDone();
    } catch (e) { toast("error", (e as Error).message); } finally { setBusy(false); }
  };
  return (
    <Card className="p-6">
      <h3 className="text-lg font-bold">Send a proposal</h3>
      <p className="text-sm text-sub">The client sees your price, delivery time, skills and any skill badges you earned.</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div><Label>Your price (BDT)</Label><input type="number" min={100} step={100} value={f.bid} onChange={(e) => setF({ ...f, bid: e.target.value })} className={inputCls} aria-label="Your price in BDT" /><p className="mt-1 text-[11px] text-mute">Client&apos;s budget: {bdt(t.budgetBdt)}</p></div>
        <div><Label>Delivery time (days)</Label><input type="number" min={1} max={365} value={f.days} onChange={(e) => setF({ ...f, days: e.target.value })} className={inputCls} aria-label="Delivery time in days" /></div>
      </div>
      <div className="mt-4"><Label>Cover letter</Label><textarea value={f.letter} onChange={(e) => setF({ ...f, letter: e.target.value })} rows={5} maxLength={3000} className={inputCls} placeholder="Why are you a good fit? Mention similar work and how you'll approach it." /><p className="mt-1 text-right text-[11px] text-mute">{f.letter.trim().length < 30 ? `${30 - f.letter.trim().length} more characters` : `${f.letter.length}/3000`}</p></div>
      <Button size="lg" className="mt-4 w-full" disabled={!valid} loading={busy} onClick={send}><Send className="h-4 w-4" /> Send proposal</Button>
    </Card>
  );
}

function CounterModal({ p, task, meIsClient, onClose, onDone }: { p: Proposal | null; task: TaskDetail; meIsClient: boolean; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ amount: "", days: "", message: "" });
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (p) { const o = lastOffer(p); setF({ amount: String(o.amountBdt), days: String(o.deliveryDays), message: "" }); } }, [p]);
  if (!p) return null;
  const o = lastOffer(p);
  const send = async () => {
    setBusy(true);
    try {
      const r = await api<{ message: string }>(`/tasks/applications/${p.id}/offers`, { method: "POST", body: { amountBdt: Number(f.amount), deliveryDays: Number(f.days), message: f.message.trim() || undefined } });
      toast("success", r.message);
      onDone();
    } catch (e) { toast("error", (e as Error).message); } finally { setBusy(false); }
  };
  return (
    <Modal open={!!p} onClose={onClose} className="max-w-md">
      <div className="p-7">
        <h3 className="text-xl font-extrabold">Counter-offer</h3>
        <p className="mt-1 text-sm text-sub">Current offer: <b className="text-ink-900">{bdt(o.amountBdt)} · {o.deliveryDays} days</b> {meIsClient ? `from ${p.freelancer.name}` : ""} · budget {bdt(task.budgetBdt)}</p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <div><Label>Price (BDT)</Label><input type="number" min={100} step={100} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} className={inputCls} aria-label="Counter price in BDT" /></div>
          <div><Label>Delivery (days)</Label><input type="number" min={1} value={f.days} onChange={(e) => setF({ ...f, days: e.target.value })} className={inputCls} aria-label="Counter delivery days" /></div>
        </div>
        <div className="mt-4"><Label>Message (optional)</Label><textarea value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} rows={3} maxLength={1000} className={inputCls} placeholder="e.g. Could you do it for this if I give you two more days?" /></div>
        <Button size="lg" className="mt-6 w-full" loading={busy} disabled={!(Number(f.amount) >= 100 && Number(f.days) >= 1) || (Number(f.amount) === o.amountBdt && Number(f.days) === o.deliveryDays)} onClick={send}><Repeat className="h-4 w-4" /> Send counter-offer</Button>
        <p className="mt-2 text-center text-[11px] text-mute">The other side can accept it (that hires), or counter again.</p>
      </div>
    </Modal>
  );
}
