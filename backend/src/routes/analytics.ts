/** Provider Analytics & Earnings Dashboard: sessions, revenue and rating trends per instructor. */
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { parse } from "../lib/errors";
import { ok } from "../lib/http";
import { requireAuth, requireRole } from "../middleware/auth";

const r = Router();

r.get("/provider", requireAuth, requireRole("INSTRUCTOR"), async (req, res) => {
  const q = parse(z.object({
    view: z.enum(["month", "year"]).default("month"),
    year: z.coerce.number().int().min(2000).max(2100).default(new Date().getFullYear()),
  }), req.query);
  const me = req.user!.id;
  const now = new Date();

  const [slots, subs, reviews] = await Promise.all([
    prisma.availabilitySlot.findMany({ where: { instructorId: me, status: { not: "CANCELLED" } }, include: { bookings: { where: { status: "CONFIRMED" }, select: { id: true } } } }),
    prisma.subscription.findMany({ where: { course: { instructorId: me }, currentPeriodStart: { not: null }, status: { in: ["ACTIVE", "CANCELLED"] } }, include: { plan: { select: { priceCents: true } }, course: { select: { title: true } } } }),
    prisma.review.findMany({ where: { instructorId: me }, select: { rating: true, createdAt: true } }),
  ]);

  // Buckets: the 12 months of the chosen year, or every year with activity.
  const keyOf = (d: Date) => (q.view === "month" ? (d.getFullYear() === q.year ? String(d.getMonth() + 1).padStart(2, "0") : null) : String(d.getFullYear()));
  const years = [...slots.map((s) => s.startsAt), ...subs.map((s) => s.currentPeriodStart!), ...reviews.map((v) => v.createdAt)].map((d) => d.getFullYear());
  const keys = q.view === "month"
    ? Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"))
    : Array.from({ length: now.getFullYear() - Math.min(now.getFullYear() - 2, ...years) + 1 }, (_, i) => String(Math.min(now.getFullYear() - 2, ...years) + i));
  const series = new Map(keys.map((k) => [k, { period: k, sessions: 0, appointments: 0, revenueCents: 0, ratingSum: 0, ratingCount: 0 }]));

  for (const s of slots) {
    const b = series.get(keyOf(s.startsAt) ?? "");
    if (!b || s.endsAt > now || s.bookings.length === 0) continue; // only finished, booked sessions
    b.sessions += 1;
    b.appointments += s.bookings.length;
  }
  for (const s of subs) {
    const b = series.get(keyOf(s.currentPeriodStart!) ?? "");
    if (b) b.revenueCents += s.plan.priceCents;
  }
  for (const v of reviews) {
    const b = series.get(keyOf(v.createdAt) ?? "");
    if (b) { b.ratingSum += v.rating; b.ratingCount += 1; }
  }

  const rows = [...series.values()].map(({ ratingSum, ...b }) => ({ ...b, avgRating: b.ratingCount ? Math.round((ratingSum / b.ratingCount) * 10) / 10 : null }));
  const total = (f: (x: (typeof rows)[number]) => number) => rows.reduce((a, x) => a + f(x), 0);
  const ratingTotal = total((x) => (x.avgRating ?? 0) * x.ratingCount);
  const ratingCount = total((x) => x.ratingCount);

  const byCourse = new Map<string, { title: string; revenueCents: number; subscribers: number }>();
  for (const s of subs) {
    if (keyOf(s.currentPeriodStart!) === null) continue;
    const c = byCourse.get(s.courseId) ?? { title: s.course.title, revenueCents: 0, subscribers: 0 };
    c.revenueCents += s.plan.priceCents; c.subscribers += 1;
    byCourse.set(s.courseId, c);
  }

  ok(res, {
    view: q.view, year: q.year,
    summary: {
      sessions: total((x) => x.sessions),
      appointments: total((x) => x.appointments),
      revenueCents: total((x) => x.revenueCents),
      avgRating: ratingCount ? Math.round((ratingTotal / ratingCount) * 10) / 10 : null,
      ratingCount,
      activeSubscribers: subs.filter((s) => s.status === "ACTIVE").length,
    },
    series: rows,
    topCourses: [...byCourse.values()].sort((a, b) => b.revenueCents - a.revenueCents).slice(0, 5),
  });
});

export default r;
