"use client";
// [M1] Member 1 – Amed Rawnak Ishrak Bhuban (22299140)
// MODULE 3 / FEATURE 1 – Browse tasks: search, category, budget, sort (best match uses my skills)
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PlusCircle, Search, X } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { TASK_CATEGORIES, type TaskCard } from "@/lib/tasks";
import { TaskCardView, TasksHeader } from "@/components/tasks/bits";
import { cx, EmptyState, Skeleton, useToast } from "@/components/ui";

const BUDGETS = [["any", "Budget: Any"], ["0-5000", "Under BDT 5,000"], ["5000-15000", "BDT 5,000 – 15,000"], ["15000-", "Over BDT 15,000"]] as const;
const selectCls = "h-11 rounded-2xl border border-ink-100 bg-white px-4 text-sm font-semibold text-ink-700 shadow-card focus:border-primary focus:outline-none";

export default function BrowseTasks() {
  const { user } = useAuth();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const [budget, setBudget] = useState("any");
  const [sort, setSort] = useState("newest");
  const [tasks, setTasks] = useState<TaskCard[] | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});

  useEffect(() => { const t = setTimeout(() => setQ(search.trim()), 300); return () => clearTimeout(t); }, [search]);
  useEffect(() => { if (user) setSort((s) => (s === "newest" ? "best_match" : s)); }, [user]);
  useEffect(() => { api<{ name: string; count: number }[]>("/tasks/categories").then((c) => setCounts(Object.fromEntries(c.map((x) => [x.name, x.count])))).catch(() => {}); }, []);

  const query = useMemo(() => {
    const p = new URLSearchParams({ sort });
    if (q) p.set("search", q);
    if (cat !== "All") p.set("category", cat);
    if (budget !== "any") { const [lo, hi] = budget.split("-"); if (lo) p.set("minBudget", lo); if (hi) p.set("maxBudget", hi); }
    return p.toString();
  }, [q, cat, budget, sort]);
  const load = useCallback(() => {
    setTasks(null);
    api<{ count: number; tasks: TaskCard[] }>(`/tasks?${query}`).then((r) => setTasks(r.tasks)).catch((e) => { toast("error", e.message); setTasks([]); });
  }, [query, toast]);
  useEffect(() => { load(); }, [load]);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <div className="max-w-[1120px]">
      <TasksHeader title="Task Marketplace" subtitle="Hire skilled people for a task — or find paid work that fits your skills." active={0} />

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex h-11 min-w-[260px] flex-1 items-center gap-3 rounded-2xl border border-ink-100 bg-white px-4 shadow-card focus-within:border-primary">
          <Search className="h-4 w-4 text-mute" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search tasks or skills…" aria-label="Search tasks" className="w-full bg-transparent text-[15px] text-ink-900 placeholder:text-mute focus:outline-none" />
          {search && <button onClick={() => setSearch("")} aria-label="Clear search"><X className="h-4 w-4 text-mute" /></button>}
        </label>
        <select aria-label="Budget" value={budget} onChange={(e) => setBudget(e.target.value)} className={selectCls}>{BUDGETS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)} className={selectCls}>
          {user && <option value="best_match">Sort: Best match for me</option>}
          <option value="newest">Sort: Newest</option>
          <option value="budget_high">Budget: high to low</option>
          <option value="budget_low">Budget: low to high</option>
          <option value="deadline">Deadline: soonest</option>
        </select>
        <Link href="/tasks/new" className="flex h-11 items-center gap-2 rounded-2xl bg-primary px-5 text-sm font-bold text-white shadow-[0_8px_20px_-8px_rgb(108_58_237/0.7)]"><PlusCircle className="h-4 w-4" /> Post a task</Link>
      </div>

      <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Categories">
        {["All", ...TASK_CATEGORIES].map((c) => (
          <button key={c} role="tab" aria-selected={cat === c} onClick={() => setCat(c)}
            className={cx("h-9 rounded-full border px-4 text-sm font-semibold transition", cat === c ? "border-primary bg-primary text-white" : "border-ink-100 bg-white text-ink-700 hover:border-primary-light")}>
            {c === "All" ? "All categories" : c}
            <span className={cx("ml-1.5 text-xs", cat === c ? "text-white/70" : "text-mute")}>{c === "All" ? total || "" : counts[c] || ""}</span>
          </button>
        ))}
      </div>

      <p className="mt-5 text-sm font-semibold text-ink-700">{tasks ? <>{tasks.length} open task{tasks.length === 1 ? "" : "s"}{q ? <> for &ldquo;{q}&rdquo;</> : cat !== "All" ? <> in {cat}</> : null}{sort === "best_match" && " · best match for your skills first"}</> : "Loading tasks…"}</p>
      <div className="mt-3 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {!tasks ? Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-[300px] rounded-3xl" />) : tasks.map((t) => <TaskCardView key={t.id} t={t} />)}
      </div>
      {tasks?.length === 0 && <EmptyState title="No open tasks match" hint="Try another keyword or category — or post your own task." action={<Link href="/tasks/new" className="font-bold text-primary">Post a task →</Link>} />}
    </div>
  );
}
