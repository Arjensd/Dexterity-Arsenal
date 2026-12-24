"use client";
// [M1] Member 1 – Amed Rawnak Ishrak Bhuban (22299140)
// EXTRA FEATURE – Certificates: verify any code (public) + my certificates and the ones ready to claim
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Award, BadgeCheck, Search } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { hoursText, type MyCertificates } from "@/lib/certificates";
import { CertificateButton } from "@/components/course-marketplace/CertificateButton";
import { Button, Card, EmptyState, inputCls, Skeleton } from "@/components/ui";

export default function Certificates() {
  const { user, loading } = useAuth();
  const ready = !loading;
  const router = useRouter();
  const [code, setCode] = useState("");
  const [d, setD] = useState<MyCertificates | null>(null);
  useEffect(() => { if (ready && user) api<MyCertificates>("/certificates").then(setD).catch(() => setD({ certificates: [], readyToClaim: [] })); }, [ready, user]);
  const verify = () => { const c = code.trim().toUpperCase(); if (c) router.push(`/certificates/${encodeURIComponent(c)}`); };

  return (
    <div className="max-w-[1120px]">
      <h1>Certificates</h1>
      <p className="mt-1 text-sub">Finish every lesson of a course to earn a certificate. Anyone can check a certificate with its code.</p>

      <Card className="mt-6 p-6">
        <div className="flex items-center gap-2 font-bold"><BadgeCheck className="h-5 w-5 text-success" /> Verify a certificate</div>
        <p className="text-sm text-sub">Employers and clients can type the code printed on a certificate, e.g. <span className="font-mono">DA-2026-LNA7JS</span>.</p>
        <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); verify(); }}>
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="DA-2026-XXXXXX" className={`${inputCls} font-mono uppercase`} aria-label="Certificate code" />
          <Button type="submit" disabled={!code.trim()}><Search className="h-4 w-4" /> Verify</Button>
        </form>
      </Card>

      {user && (
        <>
          {d?.readyToClaim.length ? (
            <Card className="mt-5 border border-[#f59e0b]/40 bg-[#fff7ed] p-5">
              <div className="flex items-center gap-2 font-bold text-[#c2410c]"><Award className="h-5 w-5" /> Ready to claim</div>
              <div className="mt-3 space-y-2">
                {d.readyToClaim.map((r) => (
                  <div key={r.courseId} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3">
                    <span className="font-semibold text-ink-900">You completed &ldquo;{r.courseTitle}&rdquo; 🎉</span>
                    <CertificateButton courseId={r.courseId} />
                  </div>
                ))}
              </div>
            </Card>
          ) : null}

          <h3 className="mt-8 text-lg font-bold">My certificates</h3>
          {!d ? <Skeleton className="mt-3 h-32 rounded-3xl" /> : d.certificates.length === 0 ? (
            <div className="mt-3"><EmptyState title="No certificates yet" hint="Complete every lesson of a course in My Learning to earn one." action={<Link href="/course-marketplace/learning" className="font-bold text-primary">Go to My Learning →</Link>} /></div>
          ) : (
            <div className="mt-3 grid gap-4 md:grid-cols-2">
              {d.certificates.map((c) => (
                <Link key={c.code} href={`/certificates/${c.code}`} className="group flex items-center gap-4 rounded-3xl bg-white p-5 shadow-card transition hover:-translate-y-0.5 hover:shadow-pop">
                  <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#f59e0b] to-[#f97316] text-white"><Award className="h-7 w-7" /></span>
                  <div className="min-w-0">
                    <div className="truncate font-bold text-ink-900 group-hover:text-primary">{c.courseTitle}</div>
                    <div className="text-xs text-sub">{c.lessons} lessons · {hoursText(c.totalMinutes)} · issued {new Date(c.issuedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</div>
                    <div className="mt-1 font-mono text-xs font-bold text-primary">{c.code}</div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
