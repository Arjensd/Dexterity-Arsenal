"use client";
// [M1] Member 1 – Amed Rawnak Ishrak Bhuban (22299140)
// MODULE 3 / FEATURE 1 – My tasks: tasks I posted (proposals waiting for me) and proposals I sent (my turn?)
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Briefcase, Clock, FolderKanban, PlusCircle } from "lucide-react";
import { api } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { APP_STATUS, ago, bdt, daysLeftText, type MyTasks } from "@/lib/tasks";
import { CATEGORY_TONE, TasksHeader } from "@/components/tasks/bits";
import { Badge, Card, cx, EmptyState, Skeleton, Tabs } from "@/components/ui";

type Tab = "posted" | "applied";
const TASK_STATUS: Record<string, { label: string; tone: "success" | "primary" | "neutral" | "info" }> = {
  OPEN: { label: "Open", tone: "success" }, IN_PROGRESS: { label: "In progress", tone: "primary" }, COMPLETED: { label: "Completed", tone: "info" }, CANCELLED: { label: "Cancelled", tone: "neutral" },
};

export default function MyTasksPage() {
  const { ready } = useRequireAuth();
  const [d, setD] = useState<MyTasks | null>(null);
  const [tab, setTab] = useState<Tab>("posted");
  useEffect(() => { if (ready) api<MyTasks>("/tasks/mine").then(setD).catch(() => setD({ posted: [], applied: [] })); }, [ready]);
  const waiting = d?.posted.reduce((n, t) => n + t.waitingForYou, 0) ?? 0;
  const myTurn = d?.applied.filter((a) => a.yourTurn).length ?? 0;

  return (
    <div className="max-w-[1120px]">
      <TasksHeader title="My tasks" subtitle="Tasks you posted and proposals you sent." active={1} />
      <Tabs tabs={[{ id: "posted", label: `I posted${waiting ? ` · ${waiting} waiting` : ""}` }, { id: "applied", label: `I applied${myTurn ? ` · ${myTurn} your turn` : ""}` }]} value={tab} onChange={setTab} />
      <div className="mt-5 space-y-3">
        {!d ? <><Skeleton className="h-28 rounded-3xl" /><Skeleton className="h-28 rounded-3xl" /></> : tab === "posted" ? (
          d.posted.length === 0 ? <EmptyState title="You haven't posted a task yet" hint="Describe the work and a budget — freelancers send proposals and you hire one." action={<Link href="/tasks/new" className="font-bold text-primary">Post a task →</Link>} />
            : d.posted.map((t) => (
              <Card key={t.id} className="flex flex-wrap items-center gap-4 p-5">
                <div className="min-w-[260px] flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={cx("rounded-full px-2.5 py-0.5 text-[11px] font-bold", CATEGORY_TONE[t.category])}>{t.category}</span>
                    <Badge tone={TASK_STATUS[t.status].tone}>{TASK_STATUS[t.status].label}</Badge>
                    <span className="text-xs text-sub">posted {ago(t.createdAt)}</span>
                  </div>
                  <Link href={`/tasks/${t.id}`} className="mt-1.5 block text-[17px] font-bold text-ink-900 hover:text-primary">{t.title}</Link>
                  <div className="mt-1 text-sm text-sub">
                    Budget {bdt(t.budgetBdt)} · {t.proposals} proposal{t.proposals === 1 ? "" : "s"}
                    {t.status === "OPEN" && <> · <span className={cx(t.daysLeft <= 3 && "font-semibold text-danger")}>{daysLeftText(t.daysLeft)}</span></>}
                    {t.hiredUser && <> · hired <b className="text-ink-700">{t.hiredUser.name}</b> for {bdt(t.hired?.amountBdt ?? 0)}</>}
                  </div>
                </div>
                {t.status === "OPEN" && t.waitingForYou > 0 && <span className="rounded-full bg-warning/15 px-3 py-1.5 text-xs font-bold text-[#b45309]">{t.waitingForYou} waiting for your reply</span>}
                {t.hiredUser ? (
                  <Link href={`/projects/${t.id}`} className="flex h-10 items-center gap-2 rounded-full bg-primary-soft px-4 text-sm font-bold text-primary"><FolderKanban className="h-4 w-4" /> {t.planStatus === "DRAFT" ? "Plan milestones" : "Open project"}</Link>
                ) : (
                  <Link href={`/tasks/${t.id}`} className="flex h-10 items-center gap-2 rounded-full border border-ink-100 px-4 text-sm font-bold text-ink-700 hover:border-primary-light">Proposals <ArrowRight className="h-4 w-4" /></Link>
                )}
              </Card>
            ))
        ) : (
          d.applied.length === 0 ? <EmptyState title="You haven't applied to a task yet" hint="Browse open tasks — the ones that match your skills are shown first." action={<Link href="/tasks" className="font-bold text-primary">Browse tasks →</Link>} />
            : d.applied.map((a) => (
              <Card key={a.id} className={cx("flex flex-wrap items-center gap-4 p-5", a.yourTurn && "ring-2 ring-warning/50")}>
                <div className="min-w-[260px] flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={APP_STATUS[a.status].tone}>{APP_STATUS[a.status].label}</Badge>
                    <span className="text-xs text-sub">client {a.task.client.name} · sent {ago(a.createdAt)}</span>
                  </div>
                  <Link href={`/tasks/${a.task.id}`} className="mt-1.5 block text-[17px] font-bold text-ink-900 hover:text-primary">{a.task.title}</Link>
                  <div className="mt-1 text-sm text-sub">
                    Your bid {bdt(a.bidBdt)} · {a.deliveryDays} days
                    {a.latestOffer && (a.status === "NEGOTIATING" || a.status === "PENDING") && <> · current offer <b className="text-ink-700">{bdt(a.latestOffer.amountBdt)} · {a.latestOffer.deliveryDays} days</b> ({a.latestOffer.fromClient ? "from the client" : "yours"})</>}
                    {a.rejectReason && <> · <span className="text-[#b91c1c]">{a.rejectReason}</span></>}
                  </div>
                </div>
                {a.yourTurn && <span className="flex items-center gap-1.5 rounded-full bg-warning/15 px-3 py-1.5 text-xs font-bold text-[#b45309]"><Clock className="h-3.5 w-3.5" /> Your turn to reply</span>}
                {a.status === "HIRED" ? (
                  <Link href={`/projects/${a.task.id}`} className="flex h-10 items-center gap-2 rounded-full bg-success px-4 text-sm font-bold text-white"><FolderKanban className="h-4 w-4" /> Open project</Link>
                ) : (
                  <Link href={`/tasks/${a.task.id}`} className="flex h-10 items-center gap-2 rounded-full border border-ink-100 px-4 text-sm font-bold text-ink-700 hover:border-primary-light">Open <ArrowRight className="h-4 w-4" /></Link>
                )}
              </Card>
            ))
        )}
      </div>
      {d && <div className="mt-6 flex gap-3"><Link href="/tasks/new" className="flex items-center gap-1.5 text-sm font-bold text-primary"><PlusCircle className="h-4 w-4" /> Post a new task</Link><Link href="/tasks" className="flex items-center gap-1.5 text-sm font-bold text-primary"><Briefcase className="h-4 w-4" /> Browse tasks</Link></div>}
    </div>
  );
}
