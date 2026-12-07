"use client";
// [M1] Member 1 – Amed Rawnak Ishrak Bhuban (22299140)
// MODULE 2 / FEATURE 1 – Teach a course: my courses (draft / in review / published) + create a new one
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, Eye, Pencil, Plus } from "lucide-react";
import { api } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { bdt, CATEGORIES, LEVELS, price, type EditorCourse, type TeachRow } from "@/lib/courseMarketplace";
import { CoursesHeader, Thumb } from "@/components/course-marketplace/bits";
import { Modal } from "@/components/Modal";
import { Badge, Button, Card, EmptyState, inputCls, Label, Skeleton, useToast } from "@/components/ui";

const STATUS: Record<TeachRow["status"], { label: string; tone: "neutral" | "warning" | "success" | "danger" }> = {
  DRAFT: { label: "Draft", tone: "neutral" }, PENDING_REVIEW: { label: "Pending review", tone: "warning" },
  PUBLISHED: { label: "Published", tone: "success" }, REJECTED: { label: "Changes requested", tone: "danger" },
};

export default function Teach() {
  const { ready, user } = useRequireAuth();
  const router = useRouter();
  const toast = useToast();
  const [rows, setRows] = useState<TeachRow[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ title: "", category: "Programming", level: "Beginner", language: "English" });
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (ready) api<TeachRow[]>("/courses/teach/mine").then(setRows).catch(() => setRows([])); }, [ready]);

  const create = async () => {
    setBusy(true);
    try {
      const r = await api<{ course: EditorCourse }>("/courses", { method: "POST", body: form });
      router.push(`/course-marketplace/teach/${r.course.id}`);
    } catch (e) { toast("error", (e as Error).message); setBusy(false); }
  };

  const earnings = rows?.reduce((n, r) => n + r.earningsBdt, 0) ?? 0;
  const sales = rows?.reduce((n, r) => n + r.sales, 0) ?? 0;

  return (
    <div className="max-w-[1120px]">
      <CoursesHeader title="Teach a course" subtitle="Build a video or text course and sell it on the Dexterity Arsenal marketplace." active={2} />
      {user?.role === "ADMIN" ? <Card className="p-8 text-sub">Admins review courses instead of creating them (see the README: admin review API).</Card> : (
        <>
          <div className="mb-5 grid gap-4 sm:grid-cols-3">
            <Card className="p-5"><div className="text-sm text-sub">My courses</div><div className="mt-1 text-2xl font-extrabold">{rows?.length ?? "–"}</div></Card>
            <Card className="p-5"><div className="text-sm text-sub">Sales</div><div className="mt-1 text-2xl font-extrabold">{sales}</div></Card>
            <Card className="p-5"><div className="text-sm text-sub">My earnings (85%)</div><div className="mt-1 text-2xl font-extrabold text-primary">{bdt(earnings)}</div></Card>
          </div>

          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-lg font-bold">My courses</h3>
            <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> Create a new course</Button>
          </div>

          {!rows ? <Skeleton className="h-40 rounded-3xl" /> : rows.length === 0 ? (
            <EmptyState title="You haven't created a course yet" hint="Start with the basics — you can add sections, upload lessons and set a price before submitting it for review." action={<Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> Create a new course</Button>} />
          ) : (
            <div className="space-y-3">
              {rows.map((c) => {
                const s = STATUS[c.status];
                const done = c.checklist.filter((x) => x.key !== "approval" && x.done).length;
                return (
                  <Card key={c.id} className="flex flex-wrap items-center gap-4 p-4">
                    <Thumb course={c} showTitle={false} className="h-16 w-24 shrink-0 rounded-2xl" />
                    <div className="min-w-[220px] flex-1">
                      <div className="flex items-center gap-2"><span className="font-bold text-ink-900">{c.title}</span><Badge tone={s.tone}>{s.label}</Badge></div>
                      <div className="mt-0.5 text-xs text-sub">{c.category} · {c.level} · {c.lessons} lessons · {price(c.priceBdt)}</div>
                      {c.status === "REJECTED" && c.reviewNote && <div className="mt-1.5 text-xs font-semibold text-[#b91c1c]">Admin: {c.reviewNote}</div>}
                      {c.status === "PENDING_REVIEW" && <div className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-[#b45309]"><Clock className="h-3.5 w-3.5" /> Waiting for admin approval · usually 24–48 h</div>}
                    </div>
                    <div className="text-sm">
                      {c.status === "PUBLISHED" ? <><b>{c.sales}</b> sales · <b className="text-primary">{bdt(c.earningsBdt)}</b></> : <span className="text-sub">Checklist {done}/4</span>}
                    </div>
                    <div className="flex gap-2">
                      <Link href={`/course-marketplace/${c.id}`} className="flex h-9 items-center gap-1.5 rounded-full border border-ink-100 px-4 text-sm font-bold text-ink-700 hover:border-primary-light"><Eye className="h-4 w-4" /> View</Link>
                      <Link href={`/course-marketplace/teach/${c.id}`} className="flex h-9 items-center gap-1.5 rounded-full bg-primary-soft px-4 text-sm font-bold text-primary"><Pencil className="h-4 w-4" /> {c.status === "DRAFT" || c.status === "REJECTED" ? "Edit" : "Open"}</Link>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      <Modal open={creating} onClose={() => setCreating(false)} className="max-w-md">
        <div className="p-7">
          <h3 className="text-xl font-extrabold">Create a new course</h3>
          <p className="mt-1 text-sm text-sub">Start with the basics. Everything can be changed later.</p>
          <div className="mt-5 space-y-4">
            <div><Label>Course title</Label><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Python for Beginners: Zero to Projects" className={inputCls} autoFocus /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Category</Label><select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={inputCls}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></div>
              <div><Label>Level</Label><select value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })} className={inputCls}>{LEVELS.map((c) => <option key={c}>{c}</option>)}</select></div>
            </div>
            <div><Label>Language</Label><select value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })} className={inputCls}>{["English", "Bangla", "Bangla + English"].map((c) => <option key={c}>{c}</option>)}</select></div>
          </div>
          <Button size="lg" className="mt-6 w-full" loading={busy} disabled={form.title.trim().length < 3} onClick={create}>Create draft</Button>
        </div>
      </Modal>
    </div>
  );
}
