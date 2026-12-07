"use client";
// [M1] Member 1 – Amed Rawnak Ishrak Bhuban (22299140)
// MODULE 2 / FEATURE 1 – Course Marketplace: search by keyword & topic, filter by level / price, sort (Figma 2.1)
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { CATEGORIES, type CourseCardT } from "@/lib/courseMarketplace";
import { CourseCard, CoursesHeader } from "@/components/course-marketplace/bits";
import { cx, EmptyState, Skeleton, useToast } from "@/components/ui";

const PRICES = [["any", "Price: Any"], ["free", "Free"], ["1500", "Under BDT 1,500"], ["2500", "Under BDT 2,500"]] as const;
const SORTS = [["popular", "Sort: Most popular"], ["rating", "Highest rated"], ["newest", "Newest"], ["price_low", "Price: low to high"], ["price_high", "Price: high to low"]] as const;
const selectCls = "h-11 rounded-2xl border border-ink-100 bg-white px-4 text-sm font-semibold text-ink-700 shadow-card focus:border-primary focus:outline-none";

function Marketplace() {
  const params = useSearchParams();
  const router = useRouter();
  const { user } = useAuth();
  const toast = useToast();
  const [search, setSearch] = useState(params.get("q") ?? "");
  const [q, setQ] = useState(search);
  const [topic, setTopic] = useState(params.get("topic") ?? "All");
  const [level, setLevel] = useState("All");
  const [priceF, setPriceF] = useState("any");
  const [sort, setSort] = useState("popular");
  const [showFilters, setShowFilters] = useState(false);
  const [wishOnly, setWishOnly] = useState(false);
  const [courses, setCourses] = useState<CourseCardT[] | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});

  useEffect(() => { const t = setTimeout(() => setQ(search.trim()), 300); return () => clearTimeout(t); }, [search]);
  useEffect(() => { api<{ name: string; count: number }[]>("/courses/categories").then((c) => setCounts(Object.fromEntries(c.map((x) => [x.name, x.count])))).catch(() => {}); }, []);

  const query = useMemo(() => {
    const p = new URLSearchParams({ sort });
    if (q) p.set("search", q);
    if (topic !== "All") p.set("category", topic);
    if (level !== "All") p.set("level", level);
    if (priceF === "free") p.set("free", "true");
    else if (priceF !== "any") p.set("maxPrice", priceF);
    return p.toString();
  }, [q, topic, level, priceF, sort]);

  const load = useCallback(() => {
    setCourses(null);
    api<{ count: number; courses: CourseCardT[] }>(`/courses?${query}`).then((r) => setCourses(r.courses)).catch((e) => { toast("error", e.message); setCourses([]); });
  }, [query, toast]);
  useEffect(() => { load(); }, [load]);

  const wishlist = async (c: CourseCardT) => {
    if (!user) return router.push("/login?next=/course-marketplace");
    const r = await api<{ wishlisted: boolean }>(`/courses/${c.id}/wishlist`, { method: "POST" });
    setCourses((list) => list?.map((x) => (x.id === c.id ? { ...x, wishlisted: r.wishlisted } : x)) ?? null);
    toast("success", r.wishlisted ? "Added to your wishlist" : "Removed from your wishlist");
  };

  const shown = courses?.filter((c) => !wishOnly || c.wishlisted) ?? null;
  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <div className="max-w-[1120px]">
      <CoursesHeader title="Course Marketplace" subtitle="Learn from verified instructors — video and text courses at your own pace." active={0} />

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex h-11 min-w-[260px] flex-1 items-center gap-3 rounded-2xl border border-ink-100 bg-white px-4 shadow-card focus-within:border-primary">
          <Search className="h-4 w-4 text-mute" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search courses or topics…" aria-label="Search courses"
            className="w-full bg-transparent text-[15px] text-ink-900 placeholder:text-mute focus:outline-none" />
          {search && <button onClick={() => setSearch("")} aria-label="Clear search"><X className="h-4 w-4 text-mute" /></button>}
        </label>
        <button onClick={() => setShowFilters((v) => !v)} aria-expanded={showFilters}
          className={cx(selectCls, "flex items-center gap-2", (showFilters || wishOnly) && "border-primary text-primary")}>
          <SlidersHorizontal className="h-4 w-4" /> Filters
        </button>
        <select aria-label="Level" value={level} onChange={(e) => setLevel(e.target.value)} className={selectCls}>
          {["All", "Beginner", "Intermediate", "Advanced"].map((l) => <option key={l} value={l}>Level: {l}</option>)}
        </select>
        <select aria-label="Price" value={priceF} onChange={(e) => setPriceF(e.target.value)} className={selectCls}>
          {PRICES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)} className={cx(selectCls, "ml-auto")}>
          {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>

      {showFilters && (
        <div className="pop-in mt-3 flex flex-wrap items-center gap-4 rounded-2xl bg-primary-soft/50 px-5 py-3 text-sm">
          <label className="flex items-center gap-2 font-semibold text-ink-700">
            <input type="checkbox" checked={wishOnly} onChange={(e) => setWishOnly(e.target.checked)} disabled={!user} className="h-4 w-4 accent-[#6c3aed]" />
            Only my wishlist {!user && <span className="font-normal text-mute">(sign in)</span>}
          </label>
          <button onClick={() => { setTopic("All"); setLevel("All"); setPriceF("any"); setSort("popular"); setSearch(""); setWishOnly(false); }} className="font-bold text-primary">Reset all filters</button>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Topics">
        {["All", ...CATEGORIES].map((t) => (
          <button key={t} role="tab" aria-selected={topic === t} onClick={() => setTopic(t)}
            className={cx("h-9 rounded-full border px-4 text-sm font-semibold transition", topic === t ? "border-primary bg-primary text-white" : "border-ink-100 bg-white text-ink-700 hover:border-primary-light")}>
            {t === "All" ? "All topics" : t}
            {t !== "All" && counts[t] ? <span className={cx("ml-1.5 text-xs", topic === t ? "text-white/70" : "text-mute")}>{counts[t]}</span> : t === "All" && total ? <span className={cx("ml-1.5 text-xs", topic === t ? "text-white/70" : "text-mute")}>{total}</span> : null}
          </button>
        ))}
      </div>

      <p className="mt-5 text-sm font-semibold text-ink-700">
        {shown ? <>Showing {shown.length} result{shown.length === 1 ? "" : "s"}{q ? <> for &ldquo;{q}&rdquo;</> : topic !== "All" ? <> in {topic}</> : null}</> : "Loading courses…"}
      </p>

      <div className="mt-3 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {!shown ? Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-[330px] rounded-3xl" />)
          : shown.map((c) => <CourseCard key={c.id} c={c} onWishlist={wishlist} />)}
      </div>
      {shown?.length === 0 && (
        <EmptyState title="No courses match" hint="Try another keyword, topic or price." action={<button onClick={() => { setSearch(""); setTopic("All"); setLevel("All"); setPriceF("any"); setWishOnly(false); }} className="font-bold text-primary">Clear filters</button>} />
      )}
    </div>
  );
}

export default function Page() {
  return <Suspense><Marketplace /></Suspense>;
}
