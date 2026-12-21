"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { money } from "@/lib/format";
import { Card, EmptyState, Skeleton, Tabs, useToast } from "@/components/ui";

type Row = { period: string; sessions: number; appointments: number; revenueCents: number; ratingCount: number; avgRating: number | null };
type Data = {
  summary: { sessions: number; appointments: number; revenueCents: number; avgRating: number | null; ratingCount: number; activeSubscribers: number };
  series: Row[];
  topCourses: { title: string; revenueCents: number; subscribers: number }[];
};
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function Bars({ title, rows, value, label, color }: { title: string; rows: Row[]; value: (r: Row) => number; label: (r: Row) => string; color: string }) {
  const max = Math.max(1, ...rows.map(value));
  return (
    <Card className="p-5">
      <h3>{title}</h3>
      <div className="mt-4 flex h-40 items-end gap-2">
        {rows.map((r) => (
          <div key={r.period} className="flex h-full flex-1 flex-col items-center justify-end gap-1" title={`${r.period}: ${label(r)}`}>
            <span className="text-[10px] text-mute">{value(r) ? label(r) : ""}</span>
            <div className={`w-full rounded-t-lg ${color}`} style={{ height: `${(value(r) / max) * 100}%`, minHeight: value(r) ? 4 : 0 }} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2">{rows.map((r) => <span key={r.period} className="flex-1 text-center text-[11px] text-sub">{r.period.length === 2 ? MONTHS[Number(r.period) - 1] : r.period}</span>)}</div>
    </Card>
  );
}

const Stat = ({ label, value }: { label: string; value: string }) => (
  <Card className="p-5"><div className="text-sm text-sub">{label}</div><div className="mt-1 text-2xl font-bold">{value}</div></Card>
);

export default function ProviderAnalytics() {
  const { ready } = useRequireAuth(["INSTRUCTOR"]);
  const toast = useToast();
  const [view, setView] = useState<"month" | "year">("month");
  const [year, setYear] = useState(new Date().getFullYear());
  const [data, setData] = useState<Data | null>(null);

  useEffect(() => {
    if (!ready) return;
    setData(null);
    api<Data>(`/analytics/provider?view=${view}&year=${year}`).then(setData).catch((e) => toast("error", e.message));
  }, [ready, view, year, toast]);

  return (
    <div className="max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1>Analytics &amp; Earnings</h1><p className="mt-1 text-sub">Track sessions, revenue and rating trends.</p></div>
        <div className="flex items-center gap-3">
          <Tabs tabs={[{ id: "month", label: "By month" }, { id: "year", label: "By year" }]} value={view} onChange={setView} />
          {view === "month" && (
            <div className="flex items-center gap-1">
              <button type="button" aria-label="Previous year" className="px-2 text-lg" onClick={() => setYear(year - 1)}>‹</button>
              <span className="w-12 text-center font-semibold">{year}</span>
              <button type="button" aria-label="Next year" className="px-2 text-lg" onClick={() => setYear(year + 1)}>›</button>
            </div>
          )}
        </div>
      </div>

      {!data ? <Skeleton className="mt-6 h-64 w-full" /> : (
        <div className="mt-6 space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Sessions held" value={String(data.summary.sessions)} />
            <Stat label="Appointments" value={String(data.summary.appointments)} />
            <Stat label="Revenue" value={money(data.summary.revenueCents / 100)} />
            <Stat label="Average rating" value={data.summary.avgRating ? `${data.summary.avgRating.toFixed(1)} ★ (${data.summary.ratingCount})` : "No ratings"} />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Bars title="Sessions & appointments" rows={data.series} value={(r) => r.appointments} label={(r) => `${r.appointments}`} color="bg-primary" />
            <Bars title="Revenue" rows={data.series} value={(r) => r.revenueCents} label={(r) => money(r.revenueCents / 100)} color="bg-emerald-500" />
            <Bars title="Average rating trend" rows={data.series} value={(r) => r.avgRating ?? 0} label={(r) => `${r.avgRating}`} color="bg-amber-400" />
            <Card className="p-5">
              <h3>Top courses by revenue</h3>
              {data.topCourses.length === 0 ? <EmptyState title="No subscription revenue yet" /> : (
                <ul className="mt-3 divide-y divide-ink-300/40">
                  {data.topCourses.map((c) => (
                    <li key={c.title} className="flex justify-between py-2 text-sm"><span>{c.title} <span className="text-sub">· {c.subscribers} subscriptions</span></span><b>{money(c.revenueCents / 100)}</b></li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
          <p className="text-xs text-sub">Active subscribers right now: {data.summary.activeSubscribers}. Revenue is counted from subscription plan prices.</p>
        </div>
      )}
    </div>
  );
}
