"use client";
// [M4] Member 4 – Md. Abdullah (22299119)
// Step 4 · Profile & Verify – the auto-generated instructor profile, certificate proofs,
// verification checklist and "Submit for Verification" (an admin approves it – common workflow #2).
// API: GET /instructor-profile · POST /instructor-profile/certifications/:i/proof · POST /instructor-profile/verification
import { use, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Award, BadgeCheck, Briefcase, Check, CheckCircle2, Clock, Hourglass, Link2, Send, ShieldCheck, Sparkles, Upload } from "lucide-react";
import { api } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { uploadWithProgress, type InstructorProfile } from "@/lib/resumeParser";
import { Avatar, Badge, Button, Card, cx, inputCls, Skeleton, useToast } from "@/components/ui";
import { Modal } from "@/components/Modal";
import { PageHead, Stepper } from "@/components/resume-parser/Stepper";

const strengthLabel = (s: number) => (s >= 80 ? "Strong" : s >= 60 ? "Good" : "Needs work");

export default function ProfileStepPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: resumeId } = use(params);
  const { ready } = useRequireAuth();
  const toast = useToast();
  const router = useRouter();
  const [p, setP] = useState<InstructorProfile | null>(null);
  const [portfolio, setPortfolio] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<{ requestCode: string } | null>(null);
  const proofInput = useRef<HTMLInputElement>(null);
  const proofIndex = useRef<number>(0);
  const [uploading, setUploading] = useState<number | null>(null);

  const load = useCallback(() => api<InstructorProfile>("/instructor-profile").then(setP).catch((e) => toast("error", e.message)), [toast]);
  useEffect(() => { if (ready) load(); }, [ready, load]);

  const uploadProof = async (file?: File) => {
    if (!file) return;
    const i = proofIndex.current;
    setUploading(i);
    const form = new FormData();
    form.append("proof", file);
    try { const r = await uploadWithProgress<{ message: string }>(`/instructor-profile/certifications/${i}/proof`, form, () => {}); toast("success", r.message); await load(); }
    catch (e) { toast("error", (e as Error).message); } finally { setUploading(null); if (proofInput.current) proofInput.current.value = ""; }
  };
  const submit = async () => {
    setSubmitting(true);
    try { setDone(await api<{ requestCode: string }>("/instructor-profile/verification", { method: "POST", body: { resumeId, portfolioUrl: portfolio.trim() || undefined } })); await load(); }
    catch (e) { toast("error", (e as Error).message); } finally { setSubmitting(false); }
  };

  if (!p) return <div className="max-w-[1120px] space-y-5"><Skeleton className="h-20" /><Skeleton className="h-[520px]" /></div>;
  if (!p.autoFilledFromResume) return <div className="rounded-3xl bg-warning/15 p-6 text-[#b45309]">Your profile hasn&apos;t been built from a resume yet. Go back to the review step and click “Confirm &amp; Build Profile”.</div>;

  const certs = p.certifications ?? [];
  const proofs = certs.filter((c) => c.documentAttached).length;
  const latest = p.verificationRequests[0];
  const pending = latest?.status === "PENDING" ? latest : null;
  const approved = p.isVerified || p.verificationStatus === "APPROVED";
  const checklist: [string, boolean | "partial"][] = [
    ["Resume uploaded", true],
    [`Skills extracted (${p.skills.length})`, p.skills.length > 0],
    ["Work history added", (p.experience ?? []).length > 0],
    [`Certificate proofs (${proofs} of ${certs.length})`, certs.length > 0 && proofs === certs.length ? true : certs.length ? "partial" : false],
    ["Portfolio link (optional)", !!(portfolio.trim() || pending?.portfolioUrl)],
  ];

  return (
    <div className="max-w-[1120px]">
      <PageHead title="Your auto-generated profile" subtitle="Built from your resume. Submit it to the admin team for instructor verification." />
      <Stepper current={4} />
      <input ref={proofInput} type="file" hidden accept=".pdf,.png,.jpg,.jpeg" onChange={(e) => uploadProof(e.target.files?.[0])} />

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[1fr_330px]">
        <Card className="overflow-hidden">
          <div className="brand-gradient h-24" />
          <div className="px-6 pb-6">
            <div className="flex items-start gap-4">
              <div className="-mt-10 shrink-0 rounded-full ring-4 ring-white"><Avatar name={p.name} size={88} /></div>
              <div className="flex flex-1 flex-wrap items-start justify-between gap-3 pt-3">
                <div><h2>{p.name}</h2><div className="text-sm text-sub">{p.headline}</div></div>
                <Badge tone="primary" dot={false}><Sparkles className="h-3 w-3" /> Auto-filled from resume</Badge>
              </div>
            </div>
            {p.bio && (<><Section>About</Section><p className="text-sm leading-relaxed text-ink-700">{p.bio}</p></>)}
            <Section>Skills I can teach</Section>
            <div className="flex flex-wrap gap-2">{p.skills.map((s) => <span key={s} className="rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">{s}</span>)}</div>
            {(p.experience ?? []).length > 0 && (<>
              <Section>Experience</Section>
              <div className="space-y-2">{p.experience!.map((e, i) => (
                <div key={i} className="flex items-center gap-2.5 text-sm"><Briefcase className="h-4 w-4 shrink-0 text-primary" /><span className="flex-1">{e.jobTitle}{e.organization ? ` — ${e.organization}` : ""}</span><span className="text-xs text-sub">{e.dates}</span></div>
              ))}</div>
            </>)}
            {certs.length > 0 && (<>
              <Section>Certifications</Section>
              <div className="space-y-2">{certs.map((c, i) => (
                <div key={i} className="flex items-center gap-2.5 text-sm">
                  <Award className="h-4 w-4 shrink-0 text-primary" /><span className="flex-1">{c.name}</span>
                  {c.documentAttached ? <span className="inline-flex items-center gap-1 text-xs font-bold text-[#15803d]" title={c.proofFile}><Check className="h-3 w-3" /> Verified document</span>
                    : <button disabled={!!pending || uploading === i} onClick={() => { proofIndex.current = i; proofInput.current?.click(); }} className="inline-flex items-center gap-1 text-xs font-bold text-warning hover:underline disabled:opacity-50"><Upload className="h-3 w-3" /> {uploading === i ? "Uploading…" : "Upload proof"}</button>}
                </div>
              ))}</div>
            </>)}
            <div className="mt-6 border-t border-ink-100 pt-5">
              <div className="mb-2 flex justify-between text-sm"><span className="font-bold">Profile strength</span><span className="font-bold text-[#15803d]">{p.profileStrength}% — {strengthLabel(p.profileStrength)}</span></div>
              <div className="h-2.5 overflow-hidden rounded-full bg-ink-100"><div className="h-full rounded-full bg-success transition-all" style={{ width: `${p.profileStrength}%` }} /></div>
            </div>
          </div>
        </Card>

        <div className="space-y-5">
          <Card className="p-5">
            <div className="mb-4 flex items-center gap-3">
              <div className="grid h-11 w-11 place-items-center rounded-2xl bg-primary-soft text-primary"><ShieldCheck className="h-5 w-5" /></div>
              <div><h3 className="leading-tight">Instructor verification</h3><div className="text-xs text-sub">Required to teach and sell courses</div></div>
            </div>
            <div className="space-y-2.5">
              {checklist.map(([label, ok]) => (
                <div key={label} className="flex items-center gap-2.5 text-sm">
                  {ok === true ? <CheckCircle2 className="h-5 w-5 fill-success text-white" /> : ok === "partial" ? <Clock className="h-5 w-5 text-warning" /> : <span className="h-5 w-5 rounded-full border-2 border-ink-100" />}
                  <span className={cx(!ok && "text-mute")}>{label}</span>
                </div>
              ))}
            </div>
            {approved ? (
              <div className="mt-5 rounded-3xl bg-success/15 p-4 text-sm font-bold text-[#15803d]"><span className="flex items-center gap-2"><BadgeCheck className="h-4 w-4" /> Verified instructor</span><span className="mt-1 block text-xs font-medium">You now appear in instructor search and can publish availability &amp; live courses.</span></div>
            ) : pending ? (
              <div className="mt-5 rounded-3xl bg-warning/15 p-4 text-[#b45309]"><div className="flex items-center gap-2 text-sm font-bold"><Hourglass className="h-4 w-4" /> Pending admin review</div><div className="mt-1 text-xs">Request ID: <b>{pending.requestCode}</b>{pending.portfolioUrl ? ` · ${pending.portfolioUrl}` : ""}</div></div>
            ) : (<>
              <div className="mb-1.5 mt-5 text-sm font-semibold text-ink-700">Portfolio link</div>
              <div className="relative"><Link2 className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" /><input value={portfolio} onChange={(e) => setPortfolio(e.target.value)} placeholder="https://github.com/yourname" className={cx(inputCls, "pl-10")} /></div>
              <Button size="lg" className="mt-4 w-full" onClick={submit} loading={submitting}><Send className="h-4 w-4" /> Submit for Verification</Button>
            </>)}
            <p className="mt-3 text-[11px] text-sub">Admins usually review within 24–48 hours. You&apos;ll get a notification (the bell) once it&apos;s reviewed.</p>
          </Card>
          <Card className="p-5">
            <div className="text-sm font-bold">Something not right?</div>
            <div className="mb-3 text-xs text-sub">Go back and edit the extracted details.</div>
            {pending || approved ? <Button size="sm" variant="outline" disabled><ArrowLeft className="h-3.5 w-3.5" /> Back to review</Button>
              : <Link href={`/resume-parser/${resumeId}/review`}><Button size="sm" variant="outline"><ArrowLeft className="h-3.5 w-3.5" /> Back to review</Button></Link>}
          </Card>
        </div>
      </div>

      <Modal open={!!done} onClose={() => setDone(null)}>
        {done && (
          <div className="p-8 text-center">
            <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-success/15"><div className="grid h-12 w-12 place-items-center rounded-full bg-success text-white"><Check className="h-6 w-6" strokeWidth={3} /></div></div>
            <h2 className="mt-5">Submitted for verification!</h2>
            <p className="mt-2 text-sub">Your profile and documents are now with the admin team. We will notify you once your instructor account is verified.</p>
            <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-xs font-semibold text-sub"><Clock className="h-3 w-3" /> Request ID: {done.requestCode}</div>
            <div className="mt-7 grid grid-cols-2 gap-3">
              <Button variant="outline" className="whitespace-nowrap" onClick={() => router.push("/")}>Back to Home</Button>
              <Button className="whitespace-nowrap" onClick={() => router.push("/skill-exchange")}><Sparkles className="h-4 w-4" /> Try Skill Exchange</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

const Section = ({ children }: { children: React.ReactNode }) => <div className="mb-2 mt-6 text-sm font-bold">{children}</div>;
