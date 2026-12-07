"use client";
// [M4] Member 4 – Md. Abdullah (22299119)
// Step 3 · Review Extracted Data – edit skills (low-confidence ones flagged), experience and
// certifications, then build the profile.
// API: GET/PUT /resumes/:id/parsed · POST /instructor-profile/apply-resume · GET /resumes/:id/file
import { Suspense, use, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Award, Briefcase, Check, CheckCircle2, Eye, Pencil, Plus, RotateCcw, ShieldCheck, Trash2, X } from "lucide-react";
import { api } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { fmtSize, openResumeFile, type ParsedData, type ParsedResponse } from "@/lib/resumeParser";
import { Badge, Button, Card, cx, inputCls, Skeleton, useToast } from "@/components/ui";
import { DocPreview, PageHead, Stepper } from "@/components/resume-parser/Stepper";

const LOW = 0.7; // below this a skill "needs your review"
type ListKey = "experience" | "certifications";
type Edit = { list: ListKey; index: number; item: Record<string, string | boolean | null> } | null;

function Review({ id }: { id: string }) {
  const { ready } = useRequireAuth();
  const toast = useToast();
  const router = useRouter();
  const autoFill = useSearchParams().get("autoFill");
  const [r, setR] = useState<ParsedResponse | null>(null);
  const [d, setD] = useState<ParsedData | null>(null);
  const [error, setError] = useState("");
  const [newSkill, setNewSkill] = useState<string | null>(null);
  const [edit, setEdit] = useState<Edit>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (ready) api<ParsedResponse>(`/resumes/${id}/parsed`).then((res) => { setR(res); setD(res.data); }).catch((e) => setError(e.message));
  }, [id, ready]);

  if (error) return <div className="rounded-3xl bg-danger/10 p-6 text-[#b91c1c]">{error}</div>;
  if (!r || !d) return <div className="max-w-[1120px] space-y-5"><Skeleton className="h-20" /><Skeleton className="h-96" /></div>;

  const confirmed = d.skills.filter((s) => s.confidence >= LOW);
  const toReview = d.skills.filter((s) => s.confidence < LOW);
  const addSkill = (e?: FormEvent) => {
    e?.preventDefault();
    const name = newSkill?.trim();
    if (!name) return setNewSkill(null);
    if (d.skills.some((s) => s.name.toLowerCase() === name.toLowerCase())) return toast("error", `“${name}” is already in the list.`);
    setD({ ...d, skills: [...d.skills, { name, confidence: 1 }] }); setNewSkill("");
  };
  const saveEdit = (e: FormEvent) => {
    e.preventDefault();
    if (!edit) return;
    const key = edit.list === "experience" ? "jobTitle" : "name";
    if (!String(edit.item[key] ?? "").trim()) return toast("error", edit.list === "experience" ? "Job title is required." : "Certificate name is required.");
    const items = [...d[edit.list]] as unknown as Record<string, unknown>[];
    if (edit.index === -1) items.push(edit.item); else items[edit.index] = edit.item;
    setD({ ...d, [edit.list]: items }); setEdit(null);
  };
  const build = async () => {
    setSaving(true);
    try {
      await api(`/resumes/${id}/parsed`, { method: "PUT", body: { skills: d.skills, experience: d.experience, certifications: d.certifications, education: d.education } });
      await api("/instructor-profile/apply-resume", { method: "POST", body: { resumeId: id, ...(autoFill !== null ? { autoFill: autoFill === "1" } : {}) } });
      router.push(`/resume-parser/${id}/profile`);
    } catch (e) { toast("error", (e as Error).message); setSaving(false); }
  };
  const edu = d.education[0];

  return (
    <div className="max-w-[1120px]">
      <PageHead title="Review extracted details" subtitle="Check what AI found. Edit anything before it goes on your profile."
        right={<Badge tone="success" dot={false}><ShieldCheck className="h-3.5 w-3.5" /> {Math.round(r.confidence * 100)}% parsing confidence</Badge>} />
      <Stepper current={3} />

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[1fr_330px]">
        <div className="space-y-5">
          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2"><h3>Skills</h3><span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-bold text-sub">{d.skills.length} found</span></div>
              <Button size="sm" variant="secondary" onClick={() => setNewSkill("")}><Plus className="h-3.5 w-3.5" /> Add skill</Button>
            </div>
            <div className="flex flex-wrap gap-2">
              {d.skills.map((s) => {
                const low = s.confidence < LOW;
                return (
                  <span key={s.name} className={cx("inline-flex items-center gap-1.5 rounded-full py-1 pl-3 pr-2 text-xs font-semibold", low ? "bg-warning/15 text-[#b45309] ring-1 ring-warning/60" : "bg-primary-soft text-primary")}>
                    {low ? <button title="Looks right? Click to confirm" className="inline-flex items-center gap-1" onClick={() => setD({ ...d, skills: d.skills.map((x) => (x.name === s.name ? { ...x, confidence: 1 } : x)) })}><AlertCircle className="h-3 w-3" /> {s.name}</button> : s.name}
                    <button onClick={() => setD({ ...d, skills: d.skills.filter((x) => x.name !== s.name) })} className="opacity-60 hover:opacity-100" title="Remove"><X className="h-3 w-3" /></button>
                  </span>
                );
              })}
              {newSkill !== null && (
                <form onSubmit={addSkill}><input autoFocus value={newSkill} onChange={(e) => setNewSkill(e.target.value)} onBlur={() => addSkill()} placeholder="Type a skill + Enter" className="h-7 w-44 rounded-full border border-primary-light px-3 text-xs focus:outline-none" /></form>
              )}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-4 text-[11px] text-sub">
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-primary" /> High confidence</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-warning" /> Needs your review — click to confirm{toReview.length ? ` (${toReview.length} left; unconfirmed skills are not added)` : ""}</span>
            </div>
          </Card>

          <ListCard title="Work experience" icon={Briefcase} list="experience" items={d.experience as unknown as Record<string, string | boolean | null>[]} edit={edit} setEdit={setEdit} onSave={saveEdit}
            onDelete={(i) => setD({ ...d, experience: d.experience.filter((_, j) => j !== i) })}
            blank={{ jobTitle: "", organization: "", dates: "", description: "" }}
            fields={[["jobTitle", "Job title"], ["organization", "Company / organization"], ["dates", "Dates (e.g. Jan 2025 – Present)"], ["description", "What you did"]]}
            render={(e) => (<><div className="text-sm font-bold">{String(e.jobTitle)}</div><div className="text-xs text-sub">{[e.organization, e.dates].filter(Boolean).join(" · ")}</div>{e.description && <div className="mt-1 text-xs text-ink-700">{String(e.description)}</div>}</>)} />

          <ListCard title="Certifications" icon={Award} list="certifications" items={d.certifications as unknown as Record<string, string | boolean | null>[]} edit={edit} setEdit={setEdit} onSave={saveEdit}
            onDelete={(i) => setD({ ...d, certifications: d.certifications.filter((_, j) => j !== i) })}
            blank={{ name: "", issuer: "", issued: "", documentAttached: false }}
            fields={[["name", "Certificate name"], ["issuer", "Issued by"], ["issued", "Issue date (e.g. Mar 2024)"]]}
            render={(c) => (<><div className="text-sm font-bold">{String(c.name)}</div><div className="text-xs text-sub">{[c.issuer, c.issued && `Issued ${c.issued}`].filter(Boolean).join(" · ")}</div></>)}
            badge={(c) => c.documentAttached ? <Badge tone="success" dot={false}><Check className="h-3 w-3" /> Document attached</Badge> : <Badge tone="warning" dot={false}>Proof needed</Badge>} />

          <div className="flex items-center justify-between">
            <Button variant="outline" onClick={() => router.push("/resume-parser")}><RotateCcw className="h-4 w-4" /> Re-upload resume</Button>
            <Button onClick={build} loading={saving} disabled={!!edit}><CheckCircle2 className="h-4 w-4" /> Confirm &amp; Build Profile</Button>
          </div>
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <h3 className="mb-4">Original resume</h3>
            <DocPreview />
            <div className="mt-4 flex items-center justify-between">
              <div className="min-w-0"><div className="max-w-48 truncate text-sm font-bold">{r.fileName}</div><div className="text-xs text-sub">{d.pages ?? 1} page{(d.pages ?? 1) > 1 ? "s" : ""} · {fmtSize(r.fileSize)}</div></div>
              <Button size="sm" variant="outline" onClick={() => openResumeFile(id).catch((e) => toast("error", e.message))}><Eye className="h-3.5 w-3.5" /> View</Button>
            </div>
          </Card>
          <Card className="p-5">
            <h3 className="mb-4">Summary</h3>
            <div className="grid grid-cols-2 gap-2.5">
              {([[confirmed.length, "Skills"], [d.experience.length, "Roles"], [d.certifications.length, "Certifications"], [d.education.length, d.education.length === 1 ? "Degree" : "Degrees"]] as const).map(([n, l]) => (
                <div key={l} className="rounded-2xl bg-surface px-3 py-2.5"><div className="text-2xl font-extrabold text-primary">{n}</div><div className="text-[11px] text-sub">{l}</div></div>
              ))}
            </div>
            {edu && <div className="mt-4 text-xs text-ink-700">Education: {[edu.degree, edu.institution].filter(Boolean).join(" — ")}{edu.dates ? ` (${edu.dates})` : ""}</div>}
            <div className="mt-3 text-[11px] text-mute">Parser: {r.parser}</div>
          </Card>
        </div>
      </div>
    </div>
  );
}

type Row = Record<string, string | boolean | null>;
function ListCard({ title, icon: Icon, list, items, edit, setEdit, onSave, onDelete, blank, render, badge, fields }: {
  title: string; icon: typeof Briefcase; list: ListKey; items: Row[]; edit: Edit; setEdit: (e: Edit) => void; onSave: (e: FormEvent) => void;
  onDelete: (i: number) => void; blank: Row; render: (r: Row) => ReactNode; badge?: (r: Row) => ReactNode; fields: [string, string][];
}) {
  const here = edit?.list === list;
  return (
    <Card className="p-5">
      <div className="mb-2 flex items-center justify-between">
        <h3>{title}</h3>
        <Button size="sm" variant="secondary" disabled={!!edit} onClick={() => setEdit({ list, index: -1, item: { ...blank } })}><Plus className="h-3.5 w-3.5" /> Add</Button>
      </div>
      <div className="divide-y divide-ink-100">
        {items.length === 0 && !(here && edit?.index === -1) && <div className="py-3 text-xs text-mute">Nothing found in the resume — add one if you have it.</div>}
        {items.map((it, i) => here && edit?.index === i ? <EditForm key={i} edit={edit} setEdit={setEdit} onSave={onSave} fields={fields} /> : (
          <div key={i} className="flex items-start gap-3 py-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary"><Icon className="h-4 w-4" /></div>
            <div className="min-w-0 flex-1">{render(it)}</div>
            {badge?.(it)}
            <button disabled={!!edit} onClick={() => setEdit({ list, index: i, item: { ...it } })} title="Edit" className="rounded-full p-2 text-mute hover:bg-primary-soft hover:text-primary disabled:opacity-40"><Pencil className="h-3.5 w-3.5" /></button>
            <button disabled={!!edit} onClick={() => onDelete(i)} title="Remove" className="rounded-full p-2 text-mute hover:bg-danger/10 hover:text-danger disabled:opacity-40"><Trash2 className="h-3.5 w-3.5" /></button>
          </div>
        ))}
        {here && edit?.index === -1 && <EditForm edit={edit} setEdit={setEdit} onSave={onSave} fields={fields} />}
      </div>
    </Card>
  );
}

function EditForm({ edit, setEdit, onSave, fields }: { edit: NonNullable<Edit>; setEdit: (e: Edit) => void; onSave: (e: FormEvent) => void; fields: [string, string][] }) {
  return (
    <form onSubmit={onSave} className="pop-in space-y-2 py-3">
      <div className="grid grid-cols-2 gap-2">
        {fields.map(([k, label], i) => (
          <input key={k} placeholder={label} autoFocus={i === 0} value={String(edit.item[k] ?? "")} onChange={(e) => setEdit({ ...edit, item: { ...edit.item, [k]: e.target.value } })}
            className={cx(inputCls, "py-2", k === "description" && "col-span-2")} />
        ))}
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" size="sm" variant="ghost" onClick={() => setEdit(null)}>Cancel</Button>
        <Button size="sm"><Check className="h-3.5 w-3.5" /> Save</Button>
      </div>
    </form>
  );
}

export default function ReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <Suspense><Review id={id} /></Suspense>;
}
