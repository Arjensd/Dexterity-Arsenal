"use client";
// [M1] Member 1 – Amed Rawnak Ishrak Bhuban (22299140)
// Tab 3 · Requests – received / sent / archived, active exchanges and the "It's a match!" confirmation
// API: GET /skill-exchange/requests?box= · PATCH /skill-exchange/requests/:id · GET /skill-exchange/exchanges
//      PATCH /skill-exchange/exchanges/:id/complete-session
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeftRight, CalendarDays, Check, CheckCircle2, Clock, Lightbulb, MessageSquare, Repeat, Search } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ago, fmtFormat, fmtSession, shortSkill, type AcceptResult, type ActiveExchange, type ExRequest } from "@/lib/skillExchange";
import { Avatar, Badge, Button, Card, cx, Skeleton, Tabs, useToast } from "@/components/ui";
import { Modal } from "@/components/Modal";
import { Chip } from "./bits";

const sched = (s: string) => s.replace(/^Weekly · /, "");
type Box = "received" | "sent" | "archived";

export function RequestsTab({ onChanged, onFindPartners }: { onChanged: () => void; onFindPartners: () => void }) {
  const { user } = useAuth();
  const toast = useToast();
  const params = useSearchParams();
  const [box, setBox] = useState<Box>(params.get("box") === "sent" ? "sent" : "received");
  const [data, setData] = useState<Record<Box, ExRequest[]> | null>(null);
  const [exchanges, setExchanges] = useState<ActiveExchange[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<AcceptResult["exchange"] | null>(null);
  const [openEx, setOpenEx] = useState<string | null>(null);
  const [highlight, setHighlight] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [received, sent, archived, ex] = await Promise.all([
        api<ExRequest[]>("/skill-exchange/requests?box=received"),
        api<ExRequest[]>("/skill-exchange/requests?box=sent"),
        api<ExRequest[]>("/skill-exchange/requests?box=archived"),
        api<ActiveExchange[]>("/skill-exchange/exchanges"),
      ]);
      setData({ received, sent, archived }); setExchanges(ex);
    } catch (e) { toast("error", (e as Error).message); }
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  const respond = async (r: ExRequest, action: "accept" | "decline" | "cancel") => {
    setBusy(`${r.id}-${action}`);
    try {
      const res = await api<AcceptResult & { message: string }>(`/skill-exchange/requests/${r.id}`, { method: "PATCH", body: { action } });
      if (action === "accept") { setConfirmed(res.exchange); setHighlight(res.exchange.id); }
      else toast("success", action === "cancel" ? `Request to ${r.receiver.name} cancelled.` : `Declined ${r.sender.name}'s request.`);
      await load(); onChanged();
    } catch (e) { toast("error", (e as Error).message); } finally { setBusy(null); }
  };
  const completeSession = async (e: ActiveExchange) => {
    try { const r = await api<{ message: string }>(`/skill-exchange/exchanges/${e.id}/complete-session`, { method: "PATCH" }); toast("success", r.message); await load(); }
    catch (err) { toast("error", (err as Error).message); }
  };

  if (!data) return <div className="grid gap-5 lg:grid-cols-[1fr_300px]"><Skeleton className="h-96" /><Skeleton className="h-72" /></div>;

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1fr_300px]">
      <Card className="p-5">
        <Tabs<Box> value={box} onChange={setBox} tabs={[
          { id: "received", label: `Received (${data.received.length})` },
          { id: "sent", label: `Sent (${data.sent.length})` },
          { id: "archived", label: "Archived" },
        ]} />
        <div className="mt-4 space-y-3">
          {box === "received" && (<>
            {data.received.length === 0 && <Empty text="No new requests. Partners who want to swap skills with you will show up here." />}
            {data.received.map((r) => (
              <div key={r.id} className="rounded-3xl border border-ink-100 p-4">
                <div className="flex items-start gap-3">
                  <Avatar name={r.sender.name} size={44} />
                  <div className="flex-1"><div className="font-bold">{r.sender.name}</div><div className="text-xs text-sub">wants to exchange skills with you · {ago(r.createdAt)}</div></div>
                  {r.matchPercent && <Badge tone="primary" dot={false}>{r.matchPercent}% match</Badge>}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Chip tone="teal">They teach: {shortSkill(r.senderTeaches)}</Chip><ArrowLeftRight className="h-3.5 w-3.5 text-mute" /><Chip>You teach: {shortSkill(r.senderLearns)}</Chip>
                </div>
                {r.message && <p className="mt-3 text-sm leading-relaxed text-ink-700">“{r.message}”</p>}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs text-sub"><CalendarDays className="h-3.5 w-3.5" /> Proposed: {sched(r.schedule)} · {fmtFormat(r.format)} · {r.sessions} sessions</span>
                  <div className="flex gap-2">
                    <a href={`mailto:${r.sender.email}?subject=Dexterity Arsenal skill exchange`}><Button size="sm" variant="ghost"><MessageSquare className="h-3.5 w-3.5" /> Message</Button></a>
                    <Button size="sm" variant="outline" loading={busy === `${r.id}-decline`} onClick={() => respond(r, "decline")}>Decline</Button>
                    <Button size="sm" className="!bg-success hover:!bg-[#16a34a]" loading={busy === `${r.id}-accept`} onClick={() => respond(r, "accept")}><Check className="h-3.5 w-3.5" /> Accept</Button>
                  </div>
                </div>
              </div>
            ))}
            {data.sent.length > 0 && <><div className="pt-3 text-[11px] font-bold tracking-wider text-mute">SENT</div>{data.sent.map((r) => <SentRow key={r.id} r={r} busy={busy} onCancel={() => respond(r, "cancel")} />)}</>}
          </>)}
          {box === "sent" && (<>
            {data.sent.length === 0 && <Empty text="You haven't sent any requests yet." action={<Button size="sm" variant="secondary" onClick={onFindPartners}><Search className="h-3.5 w-3.5" /> Find partners</Button>} />}
            {data.sent.map((r) => <SentRow key={r.id} r={r} busy={busy} onCancel={() => respond(r, "cancel")} />)}
          </>)}
          {box === "archived" && (<>
            {data.archived.length === 0 && <Empty text="Declined and cancelled requests will appear here." />}
            {data.archived.map((r) => {
              const other = r.senderId === user?.id ? r.receiver : r.sender;
              return (
                <div key={r.id} className="flex items-center gap-3 rounded-3xl border border-ink-100 px-4 py-3 opacity-80">
                  <Avatar name={other.name} size={36} />
                  <div className="min-w-0 flex-1"><div className="text-sm font-bold">{other.name}</div><div className="truncate text-xs text-sub">{shortSkill(r.senderTeaches)} ⇄ {shortSkill(r.senderLearns)} · {sched(r.schedule)}</div></div>
                  <Badge tone="neutral">{r.status === "DECLINED" ? "Declined" : "Cancelled"}</Badge>
                </div>
              );
            })}
          </>)}
        </div>
      </Card>

      <div className="space-y-5">
        <Card className="p-5" id="active-exchanges">
          <div className="mb-4 flex items-center gap-2"><h3>Active exchanges</h3><span className="rounded-full bg-muted px-2 text-xs font-bold text-sub">{exchanges.length}</span></div>
          {exchanges.length === 0 && <p className="text-sm text-mute">Accept a request to start your first exchange.</p>}
          <div className="space-y-3">
            {exchanges.map((e) => (
              <div key={e.id} className={cx("rounded-3xl border p-3.5 transition", highlight === e.id ? "border-success bg-success/5" : "border-ink-100 bg-surface")}>
                <div className="flex items-center gap-2.5">
                  <Avatar name={e.partner.name} size={36} />
                  <div className="min-w-0"><div className="text-sm font-bold">{e.partner.name}</div><div className="truncate text-[11px] text-sub">{shortSkill(e.youLearn)} ⇄ {shortSkill(e.youTeach)}</div></div>
                </div>
                <div className="mb-1.5 mt-3 flex justify-between text-[11px] text-sub"><span>Progress</span><span className="font-bold text-ink-700">{e.completedSessions} of {e.totalSessions} sessions</span></div>
                <div className="h-2 overflow-hidden rounded-full bg-ink-100"><div className="h-full rounded-full bg-success transition-all" style={{ width: `${e.percent}%` }} /></div>
                <div className="mt-3 flex items-start gap-2 rounded-2xl bg-white p-2.5">
                  <CalendarDays className="mt-0.5 h-4 w-4 text-primary" />
                  <div><div className="text-xs font-bold">Next: {fmtSession(e.nextSessionAt)}</div><div className="text-[11px] text-sub">You&apos;re teaching · {shortSkill(e.youTeach)}</div></div>
                </div>
                {openEx === e.id && (
                  <div className="pop-in mt-2 space-y-1 text-[11px] text-ink-700">
                    <div>Schedule: <b>{e.schedule}</b> · {fmtFormat(e.format)}</div>
                    <div>You learn <b>{e.youLearn}</b> and teach <b>{e.youTeach}</b>.</div>
                    <Button size="sm" className="mt-2 w-full !bg-success" onClick={() => completeSession(e)}><CheckCircle2 className="h-3.5 w-3.5" /> Mark next session as done</Button>
                  </div>
                )}
                <button onClick={() => setOpenEx(openEx === e.id ? null : e.id)} className="mt-2 h-9 w-full rounded-full bg-primary-soft text-xs font-bold text-primary hover:bg-[#e0d7fc]">
                  {openEx === e.id ? "Close" : "Open exchange"}
                </button>
              </div>
            ))}
          </div>
        </Card>
        <Card className="bg-primary-soft/50 p-5">
          <div className="mb-3 flex items-center gap-2 font-bold"><Lightbulb className="h-4 w-4 text-primary" /> Tips for great exchanges</div>
          {["Reply within 24 hours to keep your match score high", "Agree on goals in the first session", "Rate your partner after each session"].map((t) => (
            <div key={t} className="flex gap-2 py-1.5 text-xs text-ink-700"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />{t}</div>
          ))}
        </Card>
      </div>

      <Modal open={!!confirmed} onClose={() => setConfirmed(null)}>
        {confirmed && user && (
          <div className="p-8 text-center">
            <div className="flex items-center justify-center -space-x-2">
              <Avatar name={user.name} size={64} />
              <span className="z-10 grid h-9 w-9 place-items-center rounded-full bg-white text-primary shadow"><Repeat className="h-4 w-4" /></span>
              <Avatar name={confirmed.partner.name} size={64} />
            </div>
            <h2 className="mt-4">It&apos;s a match! Exchange set up</h2>
            <p className="mt-1 text-sub">You and {confirmed.partner.name} are now exchange partners.</p>
            <div className="mt-5 rounded-3xl bg-surface p-4 text-left">
              <div className="grid grid-cols-2 gap-4">
                <div><div className="text-[11px] text-sub">You teach</div><div className="font-bold text-primary">{shortSkill(confirmed.youTeach)}</div></div>
                <div><div className="text-[11px] text-sub">{confirmed.partner.name.split(" ")[0]} teaches</div><div className="font-bold text-[#15803d]">{shortSkill(confirmed.partnerTeaches)}</div></div>
              </div>
              <div className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-[#15803d]"><CalendarDays className="h-3.5 w-3.5" /> First session: {fmtSession(confirmed.firstSessionAt)} · {fmtFormat(confirmed.format)} · {confirmed.totalSessions} sessions</div>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <Button variant="outline" className="whitespace-nowrap" onClick={() => { setConfirmed(null); onFindPartners(); }}>Find more partners</Button>
              <Button className="whitespace-nowrap" onClick={() => { setConfirmed(null); setOpenEx(highlight); setTimeout(() => document.getElementById("active-exchanges")?.scrollIntoView({ behavior: "smooth" }), 50); }}><Check className="h-4 w-4" /> Go to my exchanges</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function SentRow({ r, busy, onCancel }: { r: ExRequest; busy: string | null; onCancel: () => void }) {
  return (
    <div className="flex items-center gap-3 rounded-3xl border border-ink-100 px-4 py-3">
      <Avatar name={r.receiver.name} size={38} />
      <div className="min-w-0 flex-1"><div className="text-sm font-bold">{r.receiver.name}</div><div className="truncate text-xs text-sub">You teach {shortSkill(r.senderTeaches)} ⇄ You learn {shortSkill(r.senderLearns)} · {sched(r.schedule)}</div></div>
      <Badge tone="warning" dot={false}><Clock className="h-3 w-3" /> Pending</Badge>
      <button onClick={onCancel} disabled={busy === `${r.id}-cancel`} className="text-xs font-bold text-danger hover:underline disabled:opacity-50">Cancel</button>
    </div>
  );
}

const Empty = ({ text, action }: { text: string; action?: React.ReactNode }) => (
  <div className="space-y-3 py-10 text-center text-sm text-mute"><div>{text}</div>{action}</div>
);
