"use client";
// [M1] Member 1 – Amed Rawnak Ishrak Bhuban (22299140)
// MODULE 3 / FEATURE 1 – shared pieces of the Task Marketplace screens (tabs, task card)
import Link from "next/link";
import type { ReactNode } from "react";
import { BadgeCheck, Briefcase, Clock, ListChecks, PlusCircle, Search, Star, Users } from "lucide-react";
import { Avatar, Badge, cx } from "@/components/ui";
import { APP_STATUS, bdt, daysLeftText, ago, type TaskCard } from "@/lib/tasks";

const TABS = [
  { href: "/tasks", label: "Browse tasks", icon: Search },
  { href: "/tasks/mine", label: "My tasks", icon: ListChecks },
  { href: "/tasks/new", label: "Post a task", icon: PlusCircle },
] as const;

export function TasksHeader({ title, subtitle, active, children }: { title: string; subtitle?: string; active: 0 | 1 | 2 | null; children?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-4 xl:flex-nowrap">
      <div className="min-w-0">
        {title && <h1>{title}</h1>}
        {subtitle && <p className="mt-1 text-sub">{subtitle}</p>}
        {children}
      </div>
      <nav className="inline-flex shrink-0 gap-1 rounded-full border border-ink-100 bg-white p-1.5 shadow-card" aria-label="Task marketplace">
        {TABS.map(({ href, label, icon: Icon }, i) => (
          <Link key={href} href={href} aria-current={i === active ? "page" : undefined}
            className={cx("flex h-9 items-center gap-2 whitespace-nowrap rounded-full px-3.5 text-sm font-bold transition", i === active ? "bg-primary text-white shadow-[0_8px_20px_-8px_rgb(108_58_237/0.7)]" : "text-ink-700 hover:bg-primary-soft")}>
            <Icon className="h-4 w-4" /> {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

export const CATEGORY_TONE: Record<string, string> = {
  Programming: "bg-[#ede9fe] text-[#6d28d9]", Design: "bg-[#fce7f3] text-[#be185d]", Writing: "bg-[#e0f2fe] text-[#0369a1]", "Data Science": "bg-[#dcfce7] text-[#15803d]",
  Marketing: "bg-[#ffedd5] text-[#c2410c]", "Video & Audio": "bg-[#fee2e2] text-[#b91c1c]", Business: "bg-[#fef9c3] text-[#a16207]", Other: "bg-muted text-sub",
};

export function SkillChips({ skills, matched = [], max = 6 }: { skills: string[]; matched?: string[]; max?: number }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {skills.slice(0, max).map((s) => {
        const hit = matched.includes(s);
        return <span key={s} className={cx("flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold", hit ? "bg-success/15 text-[#15803d]" : "bg-muted text-sub")}>{hit && <BadgeCheck className="h-3 w-3" />}{s}</span>;
      })}
      {skills.length > max && <span className="text-[11px] text-mute">+{skills.length - max}</span>}
    </div>
  );
}

export function TaskCardView({ t }: { t: TaskCard }) {
  return (
    <Link href={`/tasks/${t.id}`} className="group flex flex-col rounded-3xl bg-white p-5 shadow-card transition hover:-translate-y-0.5 hover:shadow-pop">
      <div className="flex flex-wrap items-center gap-2">
        <span className={cx("rounded-full px-2.5 py-0.5 text-[11px] font-bold", CATEGORY_TONE[t.category] ?? CATEGORY_TONE.Other)}>{t.category}</span>
        {t.isMine && <span className="rounded-full bg-primary px-2.5 py-0.5 text-[11px] font-bold text-white">Your task</span>}
        {t.myApplication && <Badge tone={APP_STATUS[t.myApplication.status].tone}>{APP_STATUS[t.myApplication.status].label}</Badge>}
        {t.match && !t.isMine && t.match.percent > 0 && <span className="ml-auto rounded-full bg-success/15 px-2.5 py-0.5 text-[11px] font-bold text-[#15803d]">{t.match.percent}% skill match</span>}
      </div>
      <div className="mt-3 text-[17px] font-bold leading-snug text-ink-900 group-hover:text-primary">{t.title}</div>
      <p className="mt-1.5 line-clamp-2 text-sm text-sub">{t.preview}</p>
      <div className="mt-3"><SkillChips skills={t.skills} matched={t.match?.matched} /></div>
      <div className="mt-auto pt-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-mute">Budget</div>
            <div className="text-xl font-extrabold text-ink-900">{bdt(t.budgetBdt)}</div>
          </div>
          <div className="text-right text-xs text-sub">
            <div className={cx("flex items-center justify-end gap-1 font-semibold", t.daysLeft <= 3 && "text-danger")}><Clock className="h-3.5 w-3.5" /> {daysLeftText(t.daysLeft)}</div>
            <div className="mt-0.5 flex items-center justify-end gap-1"><Users className="h-3.5 w-3.5" /> {t.proposals} proposal{t.proposals === 1 ? "" : "s"}</div>
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2 border-t border-ink-100 pt-3 text-xs text-sub">
          <Avatar name={t.client.name} size={24} /> <b className="text-ink-700">{t.client.name}</b>
          {t.client.isVerified && <BadgeCheck className="h-4 w-4 text-success" aria-label="Verified" />}
          {t.client.ratingCount > 0 && <span className="flex items-center gap-0.5"><Star className="h-3 w-3 fill-warning text-warning" /> {t.client.ratingAvg.toFixed(1)}</span>}
          <span className="ml-auto">posted {ago(t.createdAt)}</span>
        </div>
      </div>
    </Link>
  );
}

export const EmptyIcon = Briefcase;
