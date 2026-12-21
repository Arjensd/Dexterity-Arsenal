"use client";
// [M4] Member 4 – Md. Abdullah (22299119)
// MODULE 3 / FEATURE 4 – My Projects: hired tasks I'm the client or the freelancer on, with milestone progress
import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertTriangle, ArrowRight, Briefcase, CheckCircle2, Clock, Wallet } from "lucide-react";
import { api } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { bdt, dueText, fmtDate, STATUS, type ProjectRow } from "@/lib/taskWork";
import { Avatar, Badge, Card, cx, EmptyState, Skeleton, Tabs } from "@/components/ui";

type Filter = "all" | "client" | "freelancer";

export default function Projects() {
  const { ready } = useRequireAuth();
  const [rows, setRows] = useState<ProjectRow[] | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  useEffect(() => { if (ready) api<ProjectRow[]>("/task-work").then(setRows).catch(() => setRows([])); }, [ready]);

  const shown = rows?.filter((r) => filter === "all" || (filter === "client" ? r.myRole === "CLIENT" : r.myRole === "FREELANCER")) ?? null;
  const active = rows?.filter((r) => r.status === "IN_PROGRESS") ?? [];
  const earned = rows?.filter((r) => r.myRole === "FREELANCER").reduce((n, r) => n + r.totals.releasedBdt, 0) ?? 0;
  const paid = rows?.filter((r) => r.myRole === "CLIENT").reduce((n, r) => n + r.totals.releasedBdt, 0) ?? 0;
  const todo = rows?.filter((r) => r.action && !r.action.startsWith("Waiting")).length ?? 0;

  return (
    <div className="max-w-[1120px]">
      <h1>My Projects</h1>
      <p className="mt-1 text-sub">Hired tasks split into milestones — submit work, review it and release payments step by step.</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon={<Briefcase className="h-5 w-5" />} label="Active projects" value={rows ? String(active.length) : "–"} />
        <Stat icon={<AlertTriangle className="h-5 w-5" />} label="Need your action" value={rows ? String(todo) : "–"} tone={todo ? "warning" : undefined} />
        <Stat icon={<Wallet className="h-5 w-5" />} label="Earned as freelancer" value={bdt(earned)} />
        <Stat icon={<CheckCircle2 className="h-5 w-5" />} label="Paid as client" value={bdt(paid)} />
      </div>

      <div className="mt-7"><Tabs tabs={[{ id: "all", label: "All projects" }, { id: "client", label: "I hired someone" }, { id: "freelancer", label: "I was hired" }]} value={filter} onChange={setFilter} /></div>

      <div className="mt-5 space-y-4">
        {!shown ? <><Skeleton className="h-36 rounded-3xl" /><Skeleton className="h-36 rounded-3xl" /></>
          : shown.length === 0 ? <EmptyState title="No projects here yet" hint="When you hire someone for a task — or get hired — the project and its milestones show up here." />
          : shown.map((p) => <ProjectCard key={p.id} p={p} />)}
      </div>
    </div>
  );
}

function Stat({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: string; tone?: "warning" }) {
  return (
    <Card className="flex items-center gap-4 p-5">
      <span className={cx("grid h-11 w-11 place-items-center rounded-2xl", tone ? "bg-warning/15 text-[#b45309]" : "bg-primary-soft text-primary")}>{icon}</span>
      <div><div className="text-sm text-sub">{label}</div><div className="text-xl font-extrabold text-ink-900">{value}</div></div>
    </Card>
  );
}

function ProjectCard({ p }: { p: ProjectRow }) {
  const other = p.myRole === "CLIENT" ? p.freelancer : p.client;
  const done = p.status === "COMPLETED";
  const urgent = p.action && !p.action.startsWith("Waiting");
  return (
    <Link href={`/projects/${p.id}`} className="block">
      <Card className="p-5 transition hover:-translate-y-0.5 hover:shadow-pop">
        <div className="flex flex-wrap items-start gap-4">
          <div className="min-w-[260px] flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-bold text-sub">{p.myRole === "CLIENT" ? "You hired" : "You were hired"}</span>
              <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-bold text-primary">{p.category}</span>
              {done && <Badge tone="success">Completed</Badge>}
              {p.planStatus === "DRAFT" && <Badge tone="neutral">Planning</Badge>}
            </div>
            <div className="mt-2 text-lg font-bold text-ink-900">{p.title}</div>
            {other && <div className="mt-1 flex items-center gap-2 text-sm text-sub"><Avatar name={other.name} size={24} /> {p.myRole === "CLIENT" ? "Freelancer" : "Client"}: <b className="text-ink-700">{other.name}</b></div>}
          </div>
          <div className="w-full max-w-[300px] space-y-2">
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-bold text-ink-900">{p.totals.approved}/{p.totals.total || "–"} milestones</span>
              <span className="text-sub">{bdt(p.totals.releasedBdt)} of {bdt(p.totals.agreedBdt)}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted"><div className={cx("h-full rounded-full", done ? "bg-success" : "brand-gradient")} style={{ width: `${p.totals.percent}%` }} /></div>
            {p.current ? (
              <div className="flex items-center gap-2 text-xs">
                <Badge tone={STATUS[p.current.status].tone} className="shrink-0 whitespace-nowrap">{STATUS[p.current.status].label}</Badge>
                <span className="truncate text-sub">{p.current.title}</span>
                <span className={cx("ml-auto flex shrink-0 items-center gap-1 font-semibold", p.current.overdue ? "text-danger" : "text-sub")}><Clock className="h-3.5 w-3.5" /> {dueText(p.current.daysLeft, p.current.overdue)}</span>
              </div>
            ) : <div className="text-xs text-sub">{done ? "Finished" : "No milestones yet"} · deadline {fmtDate(p.deadline)}</div>}
          </div>
        </div>
        {p.action && (
          <div className={cx("mt-4 flex items-center justify-between rounded-2xl px-4 py-2.5 text-sm font-bold", urgent ? "bg-warning/15 text-[#b45309]" : "bg-muted text-sub")}>
            {p.action}<ArrowRight className="h-4 w-4" />
          </div>
        )}
      </Card>
    </Link>
  );
}
