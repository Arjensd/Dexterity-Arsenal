"use client";
// [M4] Member 4 – Md. Abdullah (22299119) · progress stepper + shared pieces for the Resume Parser screens
import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { Card, cx } from "@/components/ui";

const STEPS = ["Upload Resume", "AI Parsing", "Review Data", "Profile & Verify"];

export function Stepper({ current }: { current: 1 | 2 | 3 | 4 }) {
  return (
    <Card className="flex items-center px-6 py-4">
      {STEPS.map((label, i) => {
        const n = i + 1, done = n < current, active = n === current;
        return (
          <div key={label} className="flex flex-1 items-center last:flex-none">
            <div className="flex items-center gap-3">
              <div className={cx("grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-extrabold", done ? "bg-success text-white" : active ? "bg-primary text-white" : "border-2 border-ink-100 text-mute")}>
                {done ? <Check className="h-4 w-4" strokeWidth={3} /> : n}
              </div>
              <div className="leading-tight">
                <div className={cx("text-sm font-bold", !done && !active && "text-mute")}>{label}</div>
                <div className={cx("text-[11px] font-semibold", done ? "text-[#15803d]" : active ? "text-primary" : "text-mute")}>{done ? "Completed" : active ? "In progress" : "Pending"}</div>
              </div>
            </div>
            {n < STEPS.length && <div className={cx("mx-4 h-1 flex-1 rounded-full", done ? "bg-success" : "bg-ink-100")} />}
          </div>
        );
      })}
    </Card>
  );
}

/** Skeleton "document" used in the resume preview cards (as in the Figma) */
export function DocPreview({ scanning = false }: { scanning?: boolean }) {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-surface p-4">
      <div className="space-y-2 rounded-xl bg-white p-4 shadow-sm">
        <div className="h-2.5 w-2/3 rounded bg-ink-700" />
        <div className="h-1.5 w-1/2 rounded bg-ink-100" />
        <div className="h-3" />
        {[90, 100, 80].map((w) => <div key={w} className="h-1.5 rounded bg-primary-light/60" style={{ width: `${w}%` }} />)}
        <div className="h-2" />
        <div className="h-2 w-1/3 rounded bg-sub" />
        {[95, 85, 70].map((w) => <div key={w} className="h-1.5 rounded bg-primary-light/60" style={{ width: `${w}%` }} />)}
      </div>
      {scanning && <div className="absolute inset-x-0 h-0.5 bg-primary shadow-[0_0_12px_2px_rgb(108_58_237/0.5)]" style={{ animation: "scan 2.2s ease-in-out infinite" }} />}
      <style>{`@keyframes scan { 0% { top: 10%; } 50% { top: 88%; } 100% { top: 10%; } }`}</style>
    </div>
  );
}

export function PageHead({ title, subtitle, right }: { title: string; subtitle: string; right?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div><h1>{title}</h1><p className="mt-1 text-sub">{subtitle}</p></div>
      {right}
    </div>
  );
}
