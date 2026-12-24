"use client";
// [M1] Member 1 – Amed Rawnak Ishrak Bhuban (22299140)
// EXTRA FEATURE – Course Completion Certificate: printable certificate + public verification by code (no login needed)
import Link from "next/link";
import { use, useEffect, useState } from "react";
import { ArrowLeft, BadgeCheck, Copy, Printer, ShieldX } from "lucide-react";
import { api } from "@/lib/api";
import { hoursText, type Certificate } from "@/lib/certificates";
import { Button, Card, Skeleton, useToast } from "@/components/ui";

export default function CertificatePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const toast = useToast();
  const [c, setC] = useState<Certificate | null>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => { api<Certificate>(`/certificates/verify/${encodeURIComponent(code)}`).then(setC).catch(() => setMissing(true)); }, [code]);

  if (missing) return (
    <div className="mx-auto max-w-xl">
      <Card className="mt-6 p-10 text-center">
        <ShieldX className="mx-auto h-12 w-12 text-danger" />
        <h2 className="mt-3 text-xl font-extrabold">No certificate found</h2>
        <p className="mt-1 text-sm text-sub">There is no Dexterity Arsenal certificate with the code <b className="font-mono">{decodeURIComponent(code).toUpperCase()}</b>. Check the code and try again.</p>
        <Link href="/certificates" className="mt-5 inline-block font-bold text-primary">Verify another code →</Link>
      </Card>
    </div>
  );
  if (!c) return <div className="mx-auto max-w-[980px] space-y-4"><Skeleton className="h-10 w-1/3" /><Skeleton className="aspect-[1.414/1] rounded-3xl" /></div>;

  const link = typeof window !== "undefined" ? `${window.location.origin}/certificates/${c.code}` : "";
  const date = new Date(c.issuedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  return (
    <div className="mx-auto max-w-[980px]">
      {/* print only the certificate, landscape A4 */}
      <style>{`@media print { @page { size: A4 landscape; margin: 0; } body * { visibility: hidden !important; } .cert-sheet, .cert-sheet * { visibility: visible !important; } .cert-sheet { position: fixed; inset: 0; margin: 0; border-radius: 0; box-shadow: none; } }`}</style>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link href="/certificates" className="flex items-center gap-1.5 text-sm font-bold text-primary"><ArrowLeft className="h-4 w-4" /> Certificates</Link>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => { navigator.clipboard?.writeText(link); toast("success", "Verification link copied"); }}><Copy className="h-4 w-4" /> Copy verification link</Button>
          <Button size="sm" onClick={() => window.print()}><Printer className="h-4 w-4" /> Print / Save as PDF</Button>
        </div>
      </div>
      <div className="mb-4 flex items-center gap-2 rounded-2xl bg-success/10 px-5 py-3 text-sm font-semibold text-[#15803d]">
        <BadgeCheck className="h-5 w-5" /> Verified: this certificate was issued by Dexterity Arsenal on {date}.
      </div>

      <div className="cert-sheet relative aspect-[1.414/1] overflow-hidden rounded-3xl bg-white shadow-pop">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_0%_0%,#ede9fe_0,transparent_45%),radial-gradient(circle_at_100%_100%,#fde7d7_0,transparent_40%)]" />
        <div className="absolute inset-5 rounded-[20px] border-2 border-[#6c3aed]/25" />
        <div className="absolute inset-7 rounded-[16px] border border-[#6c3aed]/15" />
        <div className="relative flex h-full flex-col items-center justify-center px-[9%] text-center">
          <div className="flex items-center gap-2 text-[clamp(12px,1.6vw,16px)] font-extrabold tracking-wide text-primary">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-primary text-white">D</span> DEXTERITY ARSENAL
          </div>
          <div className="mt-[3%] text-[clamp(11px,1.3vw,14px)] font-bold uppercase tracking-[0.3em] text-mute">Certificate of completion</div>
          <div className="mt-[4%] text-[clamp(12px,1.4vw,15px)] text-sub">This certifies that</div>
          <div className="mt-[1.5%] font-serif text-[clamp(28px,4.6vw,52px)] font-bold leading-tight text-ink-900">{c.learnerName}</div>
          <div className="mx-auto mt-[1%] h-px w-1/2 bg-gradient-to-r from-transparent via-[#6c3aed]/40 to-transparent" />
          <div className="mt-[2.5%] text-[clamp(12px,1.4vw,15px)] text-sub">has successfully completed the online course</div>
          <div className="mt-[1.5%] text-[clamp(18px,2.6vw,30px)] font-extrabold text-primary">{c.courseTitle}</div>
          <div className="mt-[1.5%] text-[clamp(11px,1.3vw,14px)] text-sub">{c.lessons} lessons · {hoursText(c.totalMinutes)} of learning · taught by {c.instructorName}</div>
          <div className="mt-[6%] grid w-full grid-cols-3 items-end text-[clamp(10px,1.2vw,13px)]">
            <div><div className="font-bold text-ink-900">{date}</div><div className="mx-auto mt-1 h-px w-3/4 bg-ink-300" /><div className="mt-1 text-mute">Date issued</div></div>
            <div className="flex justify-center"><div className="grid h-[clamp(60px,8vw,92px)] w-[clamp(60px,8vw,92px)] place-items-center rounded-full bg-gradient-to-br from-[#f59e0b] to-[#f97316] text-white shadow-lg ring-4 ring-[#fde7d7]"><BadgeCheck className="h-1/2 w-1/2" /></div></div>
            <div><div className="font-mono font-bold text-ink-900">{c.code}</div><div className="mx-auto mt-1 h-px w-3/4 bg-ink-300" /><div className="mt-1 text-mute">Verify at /certificates/{c.code}</div></div>
          </div>
        </div>
      </div>
    </div>
  );
}
