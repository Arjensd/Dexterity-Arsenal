"use client";
// [M4] Member 4 – Md. Abdullah (22299119)
// Step 2 · AI Parsing – runs the parser, shows each stage with a live preview, then opens Review
// API: GET /resumes/:id/status · POST /resumes/:id/parse · GET /resumes/:id/parsed
import { Suspense, use, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Loader2, Sparkles, X } from "lucide-react";
import { api } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import type { ParsedResponse, ParseResponse } from "@/lib/resumeParser";
import { Badge, Button, Card, cx } from "@/components/ui";
import { DocPreview, PageHead, Stepper } from "@/components/resume-parser/Stepper";

const STAGES = ["Reading document structure", "Extracting skills & keywords", "Detecting work experience", "Verifying certifications"];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
type Result = { skills: string[]; found: { experience: number; certifications: number } };

function Parsing({ id }: { id: string }) {
  const { ready } = useRequireAuth();
  const router = useRouter();
  const autoFill = useSearchParams().get("autoFill") ?? "1";
  const [fileName, setFileName] = useState("");
  const [stage, setStage] = useState(0);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [shown, setShown] = useState(0);
  const [error, setError] = useState("");
  const stop = useRef(false);

  useEffect(() => {
    if (!ready) return;
    stop.current = false;
    let alive = true; // false once this effect is cleaned up (React dev mode runs effects twice)
    const halted = () => !alive || stop.current;
    const animate = async (from: number, to: number, ms: number) => {
      for (let i = 1; i <= 20 && !halted(); i++) { setProgress(Math.round(from + ((to - from) * i) / 20)); await sleep(ms / 20); }
    };
    (async () => {
      try {
        const status = await api<{ fileName: string; status: string }>(`/resumes/${id}/status`);
        if (halted()) return;
        setFileName(status.fileName);
        // start the real parse straight away (or reuse an earlier result)
        const job: Promise<Result> = status.status === "PARSED"
          ? api<ParsedResponse>(`/resumes/${id}/parsed`).then((d) => ({ skills: d.data.skills.map((s) => s.name), found: { experience: d.data.experience.length, certifications: d.data.certifications.length } }))
          : api<ParseResponse>(`/resumes/${id}/parse`, { method: "POST" });
        setStage(0); await animate(0, 25, 1100);
        setStage(1); await animate(25, 45, 900);
        const res = await job; // wait for the parser if it's still running
        if (halted()) return;
        setResult(res); setProgress(50); setStage(2);
        for (let i = 1; i <= Math.min(res.skills.length, 8) && !halted(); i++) { setShown(i); await sleep(140); }
        await animate(50, 80, 700);
        setStage(3); await animate(80, 100, 900);
        if (halted()) return;
        setStage(4); setShown(res.skills.length);
        await sleep(700);
        if (!halted()) router.push(`/resume-parser/${id}/review?autoFill=${autoFill}`);
      } catch (e) { if (alive) setError((e as Error).message); }
    })();
    return () => { alive = false; };
  }, [id, ready, router, autoFill]);

  const label = (i: number) => {
    if (i < stage) {
      const n = i === 1 ? result?.skills.length : i === 2 ? result?.found.experience : i === 3 ? result?.found.certifications : undefined;
      return <span className="text-xs font-bold text-[#15803d]">{n === undefined ? "Done" : i === 2 ? `${n} role${n === 1 ? "" : "s"}` : `${n} found`}</span>;
    }
    if (i === stage) return <span className="text-xs font-bold text-primary">In progress...</span>;
    return <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-mute">Pending</span>;
  };

  return (
    <div className="max-w-[1120px]">
      <PageHead title="Parsing your resume" subtitle={`Hang tight — AI is reading ${fileName || "your resume"}`} />
      <Stepper current={2} />
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[1fr_330px]">
        <Card className="flex flex-col items-center p-8">
          {error ? (
            <div className="py-10 text-center">
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-danger/10 text-danger"><X className="h-6 w-6" /></div>
              <h3 className="mt-4">We couldn&apos;t parse this resume</h3>
              <p className="mt-1 max-w-sm text-sm text-sub">{error}</p>
              <Button className="mt-5" onClick={() => router.push("/resume-parser")}>Try another file</Button>
            </div>
          ) : (<>
            <div className="grid h-24 w-24 place-items-center rounded-full bg-primary-soft/60">
              <div className="grid h-16 w-16 place-items-center rounded-full bg-primary-soft text-primary"><Sparkles className={cx("h-7 w-7", stage < 4 && "animate-pulse")} /></div>
            </div>
            <h2 className="mt-5">{stage < 4 ? "Analyzing your resume..." : "All done!"}</h2>
            <div className="mt-1 text-xs text-sub">{stage < 4 ? "This usually takes 5–10 seconds" : "Opening your extracted details…"}</div>
            <div className="mt-5 flex w-full max-w-md items-center gap-3">
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-primary-soft"><div className="brand-gradient h-full rounded-full transition-all duration-150" style={{ width: `${progress}%` }} /></div>
              <span className="w-10 text-right text-xs font-extrabold text-primary">{progress}%</span>
            </div>
            <div className="mt-5 w-full max-w-md space-y-2">
              {STAGES.map((s, i) => (
                <div key={s} className={cx("flex h-12 items-center gap-3 rounded-2xl border px-4", i === stage ? "border-primary-light bg-primary-soft/60" : "border-ink-100", i > stage && "opacity-60")}>
                  {i < stage ? <span className="grid h-5 w-5 place-items-center rounded-full bg-success text-white"><Check className="h-3 w-3" strokeWidth={3} /></span>
                    : i === stage ? <Loader2 className="h-5 w-5 animate-spin text-primary" /> : <span className="h-5 w-5 rounded-full border-2 border-ink-100" />}
                  <span className={cx("flex-1 text-sm font-semibold", i > stage && "text-mute")}>{s}</span>
                  {label(i)}
                </div>
              ))}
            </div>
            <Button variant="outline" size="sm" className="mt-6" onClick={() => { stop.current = true; router.push("/resume-parser"); }}><X className="h-3.5 w-3.5" /> Cancel parsing</Button>
          </>)}
        </Card>
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between"><h3>Live preview</h3><Badge tone="success">Live</Badge></div>
          <DocPreview scanning={stage < 4 && !error} />
          <div className="mb-2 mt-4 text-sm font-bold">Skills detected so far</div>
          <div className="flex min-h-8 flex-wrap gap-1.5">
            {!result && <span className="text-xs text-mute">Looking for skills…</span>}
            {result?.skills.slice(0, Math.min(shown, 7)).map((s) => <span key={s} className="pop-in rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">{s}</span>)}
            {result && shown > 7 && result.skills.length > 7 && <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-sub">+ {result.skills.length - 7} more</span>}
          </div>
          <p className="mt-5 text-[11px] text-mute">Extracted data is only saved to your profile after you review and confirm it.</p>
        </Card>
      </div>
    </div>
  );
}

export default function ParsingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <Suspense><Parsing id={id} /></Suspense>;
}
