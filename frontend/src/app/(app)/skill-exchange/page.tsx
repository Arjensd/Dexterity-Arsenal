"use client";
// [M1] Member 1 – Amed Rawnak Ishrak Bhuban (22299140)
// MODULE 1 / FEATURE 1 – Skill Exchange page: My Skills / Find Partners / Requests
import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, MessageSquare, User, Users } from "lucide-react";
import { api } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import type { ExRequest } from "@/lib/skillExchange";
import { cx, Skeleton } from "@/components/ui";
import { MySkillsTab } from "@/components/skill-exchange/MySkillsTab";
import { FindPartnersTab } from "@/components/skill-exchange/FindPartnersTab";
import { RequestsTab } from "@/components/skill-exchange/RequestsTab";

const TABS = [
  { id: "my-skills", label: "My Skills", icon: User },
  { id: "find-partners", label: "Find Partners", icon: Users },
  { id: "requests", label: "Requests", icon: MessageSquare },
] as const;
type TabId = (typeof TABS)[number]["id"];

function SkillExchange() {
  const { ready, user } = useRequireAuth();
  const params = useSearchParams();
  const router = useRouter();
  const tab: TabId = TABS.some((t) => t.id === params.get("tab")) ? (params.get("tab") as TabId) : "my-skills";
  const sentTo = params.get("sent");
  const [count, setCount] = useState(0);

  const loadCount = useCallback(() => {
    api<ExRequest[]>("/skill-exchange/requests?box=received").then((r) => setCount(r.length)).catch(() => {});
  }, []);
  useEffect(() => { if (ready) loadCount(); }, [ready, loadCount, tab]);

  const go = (t: TabId) => router.push(`/skill-exchange?tab=${t}`, { scroll: false });

  return (
    <div className="max-w-[1120px]">
      <h1>Skill Exchange</h1>
      <p className="mt-1 text-sub">List what you can teach and what you want to learn — we&apos;ll find your ideal learning partner.</p>

      <div className="mb-6 mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex gap-1 rounded-full bg-primary-soft/60 p-1.5" role="tablist">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button key={id} role="tab" aria-selected={tab === id} onClick={() => go(id)}
              className={cx("flex h-10 items-center gap-2 rounded-full px-5 text-sm font-bold transition", tab === id ? "bg-primary text-white shadow-[0_8px_20px_-8px_rgb(108_58_237/0.7)]" : "text-ink-700 hover:bg-white")}>
              <Icon className="h-4 w-4" /> {label}
              {id === "requests" && count > 0 && (
                <span className={cx("grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[10px] font-extrabold", tab === id ? "bg-white text-primary" : "bg-danger text-white")}>{count}</span>
              )}
            </button>
          ))}
        </div>
        {tab === "requests" && sentTo && (
          <div className="pop-in flex h-10 items-center gap-2 rounded-full bg-success/15 px-5 text-sm font-bold text-[#15803d]"><Check className="h-4 w-4" /> Request sent to {sentTo}</div>
        )}
      </div>

      {!ready || !user ? <Skeleton className="h-96 w-full" /> : (
        <>
          {tab === "my-skills" && <MySkillsTab key={user.id} onFindPartners={() => go("find-partners")} />}
          {tab === "find-partners" && <FindPartnersTab key={user.id} search={params.get("q")} />}
          {tab === "requests" && <RequestsTab key={user.id} onChanged={loadCount} onFindPartners={() => go("find-partners")} />}
        </>
      )}
    </div>
  );
}

export default function SkillExchangePage() {
  return <Suspense><SkillExchange /></Suspense>;
}
