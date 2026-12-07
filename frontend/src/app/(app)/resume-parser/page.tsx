"use client";
// [M4] Member 4 – Md. Abdullah (22299119)
// MODULE 1 / FEATURE 4 – Step 1 · Upload Resume (drag & drop / browse, upload progress, auto-fill option)
// API: POST /resumes/upload · DELETE /resumes/:id · GET /resumes · GET /resumes/mode
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Award, BookOpen, Briefcase, Check, CheckCircle2, FileText, Lightbulb, ShieldCheck, Sparkles, Trash2, Upload, Wand2 } from "lucide-react";
import { api } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { fmtSize, uploadWithProgress, type ResumeRow } from "@/lib/resumeParser";
import { Button, Card, cx, useToast } from "@/components/ui";
import { PageHead, Stepper } from "@/components/resume-parser/Stepper";

type Picked = { name: string; size: number; progress: number; resume?: ResumeRow; error?: string };

export default function ResumeUploadPage() {
  const { ready, user } = useRequireAuth();
  const toast = useToast();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [file, setFile] = useState<Picked | null>(null);
  const [autoFill, setAutoFill] = useState(true);
  const [mode, setMode] = useState("local");
  const [last, setLast] = useState<ResumeRow | null>(null);

  useEffect(() => {
    if (!ready) return;
    api<{ mode: string }>("/resumes/mode").then((d) => setMode(d.mode)).catch(() => {});
    api<ResumeRow[]>("/resumes").then((r) => setLast(r.find((x) => x.status === "PARSED") ?? null)).catch(() => {});
  }, [ready, user?.id]);

  const pick = async (f?: File) => {
    if (!f) return;
    if (!/\.(pdf|docx)$/i.test(f.name)) return toast("error", "Only PDF or DOCX files are allowed.");
    if (f.size > 10 * 1024 * 1024) return toast("error", "File is too large (max 10 MB).");
    if (file?.resume) api(`/resumes/${file.resume.id}`, { method: "DELETE" }).catch(() => {});
    setFile({ name: f.name, size: f.size, progress: 0 });
    const form = new FormData();
    form.append("autoFill", String(autoFill));
    form.append("resume", f);
    try {
      const resume = await uploadWithProgress<ResumeRow>("/resumes/upload", form, (p) => setFile((x) => (x ? { ...x, progress: p } : x)));
      setFile((x) => (x ? { ...x, progress: 100, resume } : x));
    } catch (e) {
      setFile((x) => (x ? { ...x, error: (e as Error).message } : x));
      toast("error", (e as Error).message);
    }
  };
  const remove = async () => {
    if (file?.resume) await api(`/resumes/${file.resume.id}`, { method: "DELETE" }).catch(() => {});
    setFile(null);
    if (input.current) input.current.value = "";
  };
  const isPdf = file?.name.toLowerCase().endsWith(".pdf");

  return (
    <div className="max-w-[1120px]">
      <PageHead title="Upload your resume" subtitle="Let AI read your resume and build your instructor profile in seconds." />
      <Stepper current={1} />

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[1fr_330px]">
        <Card className="p-5">
          <div
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files[0]); }}
            className={cx("flex flex-col items-center justify-center rounded-3xl border-2 border-dashed py-12 transition", drag ? "border-primary bg-primary-soft" : "border-primary-light/70 bg-primary-soft/30")}
          >
            <div className="grid h-16 w-16 place-items-center rounded-full bg-primary-soft text-primary"><Upload className="h-7 w-7" /></div>
            <div className="mt-4 text-lg font-bold">Drag &amp; drop your resume here</div>
            <div className="my-2 text-xs text-mute">or</div>
            <Button variant="outline" onClick={() => input.current?.click()}><FileText className="h-4 w-4" /> Browse Files</Button>
            <input ref={input} type="file" hidden accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={(e) => pick(e.target.files?.[0])} />
            <div className="mt-4 text-xs text-mute">Supported formats: PDF, DOCX · Max size 10 MB</div>
          </div>

          {file && (
            <div className="pop-in mt-5">
              <div className="mb-2 text-sm font-bold text-ink-700">Selected file</div>
              <div className="flex items-center gap-3 rounded-2xl border border-ink-100 px-4 py-3">
                <div className={cx("grid h-11 w-11 place-items-center rounded-xl text-[10px] font-extrabold", isPdf ? "bg-danger/10 text-danger" : "bg-info/10 text-info")}>{isPdf ? "PDF" : "DOCX"}</div>
                <div className="min-w-0">
                  <div className="max-w-56 truncate text-sm font-bold">{file.name}</div>
                  <div className={cx("text-xs", file.error ? "text-danger" : "text-sub")}>{file.error ?? `${fmtSize(file.size)} · ${file.resume ? "Uploaded just now" : `Uploading… ${file.progress}%`}`}</div>
                </div>
                <div className="mx-3 h-2 flex-1 overflow-hidden rounded-full bg-ink-100">
                  <div className={cx("h-full rounded-full transition-all", file.error ? "bg-danger" : file.resume ? "bg-success" : "bg-primary")} style={{ width: `${file.progress}%` }} />
                </div>
                {file.resume && <CheckCircle2 className="h-6 w-6 fill-success text-white" />}
                <button onClick={remove} title="Remove" className="rounded-full p-2 text-mute hover:bg-danger/10 hover:text-danger"><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
          )}

          <label className="mt-5 flex cursor-pointer items-center gap-2.5 text-sm text-ink-700">
            <input type="checkbox" className="h-4 w-4 accent-[var(--color-primary)]" checked={autoFill} onChange={(e) => setAutoFill(e.target.checked)} />
            Automatically fill my instructor profile with the extracted details
          </label>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-ink-100 pt-4">
            <span className="text-xs text-mute">Your file is processed securely and never shared.</span>
            <div className="flex gap-3">
              <Button variant="outline" onClick={remove} disabled={!file}>Cancel</Button>
              <Button onClick={() => file?.resume && router.push(`/resume-parser/${file.resume.id}/parsing?autoFill=${autoFill ? 1 : 0}`)} disabled={!file?.resume}><Wand2 className="h-4 w-4" /> Parse Resume with AI</Button>
            </div>
          </div>
        </Card>

        <div className="space-y-5">
          <Card className="p-5">
            <h3>What AI extracts</h3>
            <p className="mb-3 text-xs text-sub">From your uploaded resume</p>
            {([[Award, "Skills & expertise", "Technical and soft skills"], [Briefcase, "Work experience", "Roles, companies and dates"], [BookOpen, "Education", "Degrees and institutions"], [ShieldCheck, "Certifications", "Licenses and credentials"]] as const).map(([Icon, t, d]) => (
              <div key={t} className="flex items-center gap-3 py-2">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary-soft text-primary"><Icon className="h-4 w-4" /></div>
                <div><div className="text-sm font-bold">{t}</div><div className="text-[11px] text-sub">{d}</div></div>
              </div>
            ))}
          </Card>
          <Card className="bg-primary-soft/50 p-5">
            <div className="mb-3 flex items-center gap-2 font-bold"><Lightbulb className="h-4 w-4 text-primary" /> Why upload a resume?</div>
            {["Skip ~15 minutes of manual profile setup", "Faster admin verification of credentials", "Better AI skill-matching with learners"].map((t) => (
              <div key={t} className="flex gap-2 py-1.5 text-xs text-ink-700"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />{t}</div>
            ))}
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-bold text-primary"><Sparkles className="h-3 w-3" /> {mode === "affinda" ? "Powered by Affinda Resume Parser API" : "Built-in parser · Affinda-ready"}</div>
          </Card>
          {last && !file && (
            <Link href={`/resume-parser/${last.id}/review`}>
              <Card className="p-4 transition hover:-translate-y-0.5 hover:shadow-pop">
                <div className="text-xs text-sub">Continue with your last resume</div>
                <div className="mt-0.5 flex items-center gap-1 truncate text-sm font-bold text-primary">{last.fileName} <ArrowRight className="h-4 w-4" /></div>
              </Card>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
