"use client";
// [M1] Member 1 – Amed Rawnak Ishrak Bhuban (22299140)
// MODULE 2 / FEATURE 1 – shared pieces of the Course Marketplace screens (tabs, thumbnail, course card)
import Link from "next/link";
import type { ReactNode } from "react";
import { BarChart3, BookOpen, Code2, Heart, Image as ImageIcon, LayoutGrid, Mic, Music, PenLine, Play, Search, Sparkles, Users, Video, type LucideIcon } from "lucide-react";
import { Avatar, cx } from "@/components/ui";
import { API_URL } from "@/lib/api";
import { price, thumbFor, type CourseCardT } from "@/lib/courseMarketplace";

const TABS = [
  { href: "/course-marketplace", label: "Browse courses", icon: Search },
  { href: "/course-marketplace/learning", label: "My learning", icon: Play },
  { href: "/course-marketplace/teach", label: "Teach a course", icon: PenLine },
] as const;

/** The three tabs from the Figma frames */
export function CourseTabs({ active }: { active: 0 | 1 | 2 }) {
  return (
    <nav className="inline-flex shrink-0 gap-1 rounded-full border border-ink-100 bg-white p-1.5 shadow-card" aria-label="Course marketplace">
      {TABS.map(({ href, label, icon: Icon }, i) => (
        <Link key={href} href={href} aria-current={i === active ? "page" : undefined}
          className={cx("flex h-9 items-center gap-2 whitespace-nowrap rounded-full px-3.5 text-sm font-bold transition", i === active ? "bg-primary text-white shadow-[0_8px_20px_-8px_rgb(108_58_237/0.7)]" : "text-ink-700 hover:bg-primary-soft")}>
          <Icon className="h-4 w-4" /> {label}
        </Link>
      ))}
    </nav>
  );
}

/** Page title + the tabs */
export function CoursesHeader({ title, subtitle, active, children }: { title: string; subtitle?: string; active: 0 | 1 | 2; children?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-4 xl:flex-nowrap">
      <div className="min-w-0">
        <h1>{title}</h1>
        {subtitle && <p className="mt-1 text-sub">{subtitle}</p>}
        {children}
      </div>
      <CourseTabs active={active} />
    </div>
  );
}

const ICON: Record<string, LucideIcon> = { Design: ImageIcon, Programming: Code2, "Data Science": BarChart3, Music, Business: LayoutGrid, Languages: Mic, "Soft Skills": Users };

/** Gradient thumbnail (or the uploaded image) with the title, like the Figma cards */
export function Thumb({ course, className, showTitle = true, children }: { course: { title: string; category: string; thumbColor: string | null; thumbnailUrl: string | null }; className?: string; showTitle?: boolean; children?: ReactNode }) {
  const Icon = ICON[course.category] ?? Sparkles;
  return (
    <div className={cx("relative overflow-hidden bg-gradient-to-br text-white", thumbFor(course.thumbColor, course.category), className)}>
      {course.thumbnailUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`${API_URL}${course.thumbnailUrl}`} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <>
          <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-white/15" />
          <div className="absolute -bottom-12 right-10 h-28 w-28 rounded-full bg-white/10" />
          <Icon className="absolute left-4 top-4 h-7 w-7 opacity-90" strokeWidth={1.8} />
        </>
      )}
      {showTitle && <div className={cx("absolute bottom-4 left-4 right-12 text-[17px] font-extrabold leading-tight", course.thumbnailUrl && "drop-shadow-[0_2px_6px_rgb(0_0_0/0.6)]")}>{course.title}</div>}
      {children}
    </div>
  );
}

export function Stars({ avg, count, className }: { avg: number; count: number; className?: string }) {
  return (
    <div className={cx("flex items-center gap-1.5 text-xs", className)}>
      <span className="tracking-[-1px] text-warning">{"★★★★★".slice(0, Math.round(avg) || 5)}</span>
      <span className="font-bold text-ink-900">{avg ? avg.toFixed(1) : "New"}</span>
      {count > 0 && <span className="text-mute">({count.toLocaleString()} learners)</span>}
    </div>
  );
}

export const LevelPill = ({ level }: { level: string }) => (
  <span className="rounded-md border border-ink-100 px-2 py-0.5 text-[11px] font-semibold text-sub">{level}</span>
);

export function CourseCard({ c, onWishlist }: { c: CourseCardT; onWishlist?: (c: CourseCardT) => void }) {
  return (
    <div className="group relative flex flex-col overflow-hidden rounded-3xl bg-white shadow-card transition hover:-translate-y-0.5 hover:shadow-pop">
      <Link href={`/course-marketplace/${c.id}`} className="block">
        <Thumb course={c} className="h-[150px]">
          {c.badge && (
            <span className={cx("absolute right-3 top-3 rounded-full px-2.5 py-0.5 text-[11px] font-bold", c.badge === "Bestseller" ? "bg-[#fff7ed] text-[#c2410c]" : "bg-white text-success")}>{c.badge}</span>
          )}
        </Thumb>
      </Link>
      {onWishlist && (
        <button onClick={() => onWishlist(c)} aria-label={c.wishlisted ? "Remove from wishlist" : "Add to wishlist"} aria-pressed={c.wishlisted}
          className="absolute right-3 top-[112px] grid h-8 w-8 place-items-center rounded-full text-white hover:bg-white/20">
          <Heart className={cx("h-5 w-5", c.wishlisted && "fill-white")} />
        </button>
      )}
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center gap-2">
          <Avatar name={c.instructor.name} size={26} />
          <span className="truncate text-sm font-semibold text-ink-900">{c.instructor.name}</span>
          <span className="ml-auto"><LevelPill level={c.level} /></span>
        </div>
        <Stars avg={c.ratingAvg} count={c.learners} />
        <div className="flex items-center gap-1.5 text-xs text-sub"><Video className="h-3.5 w-3.5" /> {c.lessons} lessons · {c.totalMinutes >= 60 ? `${Math.round(c.totalMinutes / 60)} h` : `${c.totalMinutes} min`}</div>
        <div className="mt-auto flex items-center justify-between pt-2">
          <div className="flex items-baseline gap-2">
            <span className={cx("text-lg font-extrabold", c.priceBdt === 0 ? "text-success" : "text-ink-900")}>{price(c.priceBdt)}</span>
            {c.compareAtBdt && <span className="text-xs text-mute line-through">{price(c.compareAtBdt)}</span>}
          </div>
          {c.owned ? (
            <Link href={`/course-marketplace/learning/${c.id}`} className="flex h-8 items-center gap-1.5 rounded-full bg-success/15 px-3 text-xs font-bold text-[#15803d]"><Play className="h-3.5 w-3.5" /> Continue</Link>
          ) : (
            <Link href={`/course-marketplace/${c.id}`} className="flex h-8 items-center gap-1.5 rounded-full border border-primary-light/60 px-3 text-xs font-bold text-primary hover:bg-primary-soft"><BookOpen className="h-3.5 w-3.5" /> Preview</Link>
          )}
        </div>
      </div>
    </div>
  );
}
