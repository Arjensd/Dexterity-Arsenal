"use client";

import { useEffect, useState } from "react";
import { Award, CheckCircle2, Lock, Printer, ShieldCheck, X } from "lucide-react";
import { api } from "@/lib/api";

type BadgeItem = {
  id: string;
  title: string;
  category: string;
  description: string;
  earned: boolean;
  progress: number;
  target: number;
  code: string | null;
  issuedAt: string | null;
};

type CertificatesResponse = {
  userName: string;
  role: string;
  stats: {
    earnedCount: number;
    totalCount: number;
    totalSessions: number;
    reviewsGiven: number;
  };
  badges: BadgeItem[];
};

export default function CertificatesPage() {
  const [data, setData] = useState<CertificatesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<BadgeItem | null>(null);

  useEffect(() => {
    api<CertificatesResponse>("/certificates/me")
      .then(setData)
      .catch((err) => setError(err?.message || "Failed to load certificates"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="p-6 text-sub">Loading your badges &amp; certificates...</div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-3xl bg-white p-6 text-danger shadow-sm">
        {error || "Could not load certificates."}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-ink-900">
            Badges &amp; Certificates
          </h1>
          <p className="mt-1 text-sub">
            Earn verifiable digital certificates as you learn, teach, and review.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-2xl bg-primary-soft px-4 py-2.5 text-sm font-bold text-primary">
          <Award className="h-5 w-5" />
          {data.stats.earnedCount} / {data.stats.totalCount} Earned
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-black/5">
          <div className="text-xs font-semibold uppercase tracking-wide text-sub">
            Certificates Earned
          </div>
          <div className="mt-1 text-3xl font-extrabold text-ink-900">
            {data.stats.earnedCount}
          </div>
        </div>
        <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-black/5">
          <div className="text-xs font-semibold uppercase tracking-wide text-sub">
            Sessions Counted
          </div>
          <div className="mt-1 text-3xl font-extrabold text-ink-900">
            {data.stats.totalSessions}
          </div>
        </div>
        <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-black/5">
          <div className="text-xs font-semibold uppercase tracking-wide text-sub">
            Reviews Written
          </div>
          <div className="mt-1 text-3xl font-extrabold text-ink-900">
            {data.stats.reviewsGiven}
          </div>
        </div>
      </div>

      {/* Badges Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {data.badges.map((badge) => {
          const pct = Math.round((badge.progress / badge.target) * 100);
          return (
            <div
              key={badge.id}
              className={`rounded-3xl bg-white p-6 shadow-sm ring-1 transition ${
                badge.earned
                  ? "ring-primary/30 hover:shadow-md"
                  : "opacity-80 ring-black/5"
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div
                    className={`grid h-12 w-12 place-items-center rounded-2xl ${
                      badge.earned
                        ? "bg-primary-soft text-primary"
                        : "bg-ink-100 text-mute"
                    }`}
                  >
                    {badge.earned ? (
                      <ShieldCheck className="h-6 w-6" />
                    ) : (
                      <Lock className="h-5 w-5" />
                    )}
                  </div>
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wide text-primary">
                      {badge.category}
                    </div>
                    <h2 className="text-lg font-extrabold text-ink-900">
                      {badge.title}
                    </h2>
                  </div>
                </div>
                {badge.earned && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Earned
                  </span>
                )}
              </div>

              <p className="mt-3 text-sm text-sub">{badge.description}</p>

              {/* Progress bar */}
              <div className="mt-4">
                <div className="flex justify-between text-xs font-semibold text-sub">
                  <span>Progress</span>
                  <span>
                    {badge.progress} / {badge.target} ({pct}%)
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-ink-100">
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              {/* Action */}
              <div className="mt-5 flex items-center justify-between">
                {badge.code ? (
                  <span className="font-mono text-xs font-semibold text-mute">
                    ID: {badge.code}
                  </span>
                ) : (
                  <span className="text-xs text-mute">Locked</span>
                )}

                {badge.earned && (
                  <button
                    onClick={() => setSelected(badge)}
                    className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:opacity-90"
                  >
                    View Certificate
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Printable Certificate Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 print:static print:bg-white print:p-0">
          <div className="relative w-full max-w-2xl rounded-3xl bg-white p-8 shadow-2xl print:max-w-none print:rounded-none print:shadow-none">
            <button
              onClick={() => setSelected(null)}
              className="absolute right-4 top-4 rounded-full p-2 text-sub hover:bg-ink-100 print:hidden"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="rounded-2xl border-4 border-primary/20 p-8 text-center">
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-primary-soft text-primary">
                <Award className="h-8 w-8" />
              </div>
              <div className="mt-4 text-xs font-bold uppercase tracking-[0.2em] text-primary">
                Dexterity Arsenal · Certificate of Achievement
              </div>
              <p className="mt-4 text-sm text-sub">This certifies that</p>
              <div className="mt-1 text-3xl font-extrabold text-ink-900">
                {data.userName}
              </div>
              <p className="mt-3 text-sm text-sub">
                has earned the verifiable badge
              </p>
              <div className="mt-1 text-2xl font-bold text-primary">
                {selected.title}
              </div>
              <p className="mx-auto mt-2 max-w-md text-xs text-sub">
                {selected.description}
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-black/10 pt-4 text-xs text-sub">
                <span>
                  Verification Code:{" "}
                  <strong className="font-mono text-ink-900">
                    {selected.code}
                  </strong>
                </span>
                <span>
                  Issued:{" "}
                  {selected.issuedAt
                    ? new Date(selected.issuedAt).toLocaleDateString()
                    : "—"}
                </span>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-3 print:hidden">
              <button
                onClick={() => setSelected(null)}
                className="rounded-xl px-4 py-2 text-sm font-semibold text-sub hover:bg-ink-100"
              >
                Close
              </button>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2 text-sm font-bold text-white hover:opacity-90"
              >
                <Printer className="h-4 w-4" /> Print / Save PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
