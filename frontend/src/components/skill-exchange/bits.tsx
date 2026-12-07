"use client";
// [M1] Member 1 – Amed Rawnak Ishrak Bhuban (22299140) · small UI pieces for the Skill Exchange screens
import type { ReactNode } from "react";
import { Star } from "lucide-react";
import { cx } from "@/components/ui";
import { levelLabel, type Level } from "@/lib/skillExchange";

const LEVEL: Record<Level, string> = {
  BEGINNER: "bg-warning/15 text-[#b45309]",
  INTERMEDIATE: "bg-success/15 text-[#15803d]",
  ADVANCED: "bg-primary-soft text-primary",
  EXPERT: "bg-secondary-soft text-secondary",
};
export const LevelBadge = ({ level }: { level: Level }) => (
  <span className={cx("rounded-full px-3 py-1 text-xs font-semibold", LEVEL[level])}>{levelLabel(level)}</span>
);

export function Chip({ tone = "primary", className, children }: { tone?: "primary" | "teal" | "solid" | "neutral"; className?: string; children: ReactNode }) {
  const t = { primary: "bg-primary-soft text-primary", teal: "bg-success/15 text-[#15803d]", solid: "bg-primary text-white", neutral: "bg-muted text-sub" }[tone];
  return <span className={cx("inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold", t, className)}>{children}</span>;
}

export function Stars({ avg, size = 13 }: { avg: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs">
      <span className="inline-flex">{[1, 2, 3, 4, 5].map((i) => <Star key={i} style={{ width: size, height: size }} className={i <= Math.round(avg) ? "fill-warning text-warning" : "text-ink-300"} />)}</span>
      <span className="font-bold text-ink-900">{avg.toFixed(1)}</span>
    </span>
  );
}

export function MatchRing({ percent, size = 56 }: { percent: number; size?: number }) {
  const r = size / 2 - 4, c = 2 * Math.PI * r;
  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-primary-soft)" strokeWidth="4" />
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-primary)" strokeWidth="4" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - percent / 100)} />
        </svg>
        <span className="absolute inset-0 grid place-items-center text-[13px] font-extrabold text-primary">{percent}%</span>
      </div>
      <span className="mt-0.5 text-[10px] text-mute">match</span>
    </div>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: [T, string][]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="inline-flex gap-1 rounded-full bg-muted p-1">
      {options.map(([v, label]) => (
        <button key={v} type="button" onClick={() => onChange(v)}
          className={cx("h-8 rounded-full px-4 text-xs font-bold transition", value === v ? "bg-white text-primary shadow-sm" : "text-sub hover:text-ink-900")}>
          {label}
        </button>
      ))}
    </div>
  );
}

export const SectionLabel = ({ children }: { children: ReactNode }) => <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-mute">{children}</div>;
