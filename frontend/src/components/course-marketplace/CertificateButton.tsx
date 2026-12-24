"use client";
// [M1] Member 1 – extra feature: "Get certificate" button for a completed course
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Award } from "lucide-react";
import { ApiError } from "@/lib/api";
import { claimCertificate } from "@/lib/certificates";
import { cx, useToast } from "@/components/ui";

export function CertificateButton({ courseId, className, label = "Get certificate" }: { courseId: string; className?: string; label?: string }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      const r = await claimCertificate(courseId);
      router.push(`/certificates/${r.certificate.code}`);
    } catch (e) {
      const err = e as ApiError;
      toast("error", err.status === 422 ? "Finish every lesson first to get the certificate" : err.message);
      setBusy(false);
    }
  };
  return (
    <button onClick={go} disabled={busy} className={cx("flex h-9 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#f59e0b] to-[#f97316] px-4 text-sm font-bold text-white shadow-[0_8px_20px_-10px_rgb(249_115_22/0.8)] disabled:opacity-60", className)}>
      <Award className="h-4 w-4" /> {busy ? "Preparing…" : label}
    </button>
  );
}
