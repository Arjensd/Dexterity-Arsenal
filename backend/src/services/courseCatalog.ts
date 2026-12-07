/**
 * [M1] Member 1 – Amed Rawnak Ishrak Bhuban (22299140)
 * MODULE 2 / FEATURE 1 – Course Creation & Marketplace: shared helpers
 * (course cards, publishing checklist, lesson access rules, completion progress).
 */
import jwt from "jsonwebtoken";
import type { Request } from "express";
import { env } from "../config/env";
import { prisma } from "../lib/prisma";
import type { CourseLevel, LessonType } from "../generated/prisma/client";

export const CATEGORIES = ["Design", "Programming", "Data Science", "Music", "Business", "Languages", "Soft Skills"] as const;
export const THUMB_COLORS = ["violet", "sky", "orange", "pink", "emerald", "indigo"] as const;
export const INSTRUCTOR_SHARE = 0.85; // "You earn 85% of each sale"
export const MIN_LESSONS = 5;

export const LEVELS: Record<string, CourseLevel> = { beginner: "BEGINNER", intermediate: "INTERMEDIATE", advanced: "ADVANCED" };
export const levelLabel = (l: CourseLevel) => l.charAt(0) + l.slice(1).toLowerCase();

type LessonLite = { type: LessonType; durationMin: number; videoPath?: string | null; body?: string | null; quiz?: unknown };

/** A lesson is "ready" when it has its content: a video file, text, or quiz questions. */
export const lessonReady = (l: LessonLite) =>
  l.type === "VIDEO" ? !!l.videoPath : l.type === "TEXT" ? !!l.body?.trim() : Array.isArray(l.quiz) && l.quiz.length > 0;

export const fmtBdt = (n: number) => `BDT ${n.toLocaleString("en-US")}`;

/** Marketplace card (Figma 2.1) */
export function courseCard(
  c: {
    id: string; title: string; category: string; level: CourseLevel; priceBdt: number | null; compareAtBdt: number | null; offerEndsAt: Date | null;
    thumbColor: string | null; thumbnailPath: string | null; learners: number; ratingAvg: number; ratingCount: number; publishedAt: Date | null; createdAt: Date;
    instructor: { id: string; name: string; headline: string | null; isVerified: boolean };
    sections: { lessons: LessonLite[] }[];
  },
  extra: { wishlisted?: boolean; owned?: boolean } = {},
) {
  const lessons = c.sections.flatMap((s) => s.lessons);
  const fresh = c.publishedAt && Date.now() - c.publishedAt.getTime() < 30 * 864e5;
  const offerLive = c.compareAtBdt && (!c.offerEndsAt || c.offerEndsAt > new Date());
  return {
    id: c.id, title: c.title, category: c.category, level: levelLabel(c.level),
    priceBdt: c.priceBdt ?? 0, compareAtBdt: offerLive ? c.compareAtBdt : null,
    thumbColor: c.thumbColor, thumbnailUrl: c.thumbnailPath ? `/courses/${c.id}/thumbnail` : null,
    instructor: c.instructor, learners: c.learners, ratingAvg: c.ratingAvg, ratingCount: c.ratingCount,
    lessons: lessons.length, totalMinutes: lessons.reduce((n, l) => n + l.durationMin, 0),
    badge: c.learners >= 1000 ? "Bestseller" : fresh ? "New" : null,
    wishlisted: !!extra.wishlisted, owned: !!extra.owned,
  };
}

/** "Ready to publish?" checklist (Figma 2.4) */
export function publishChecklist(c: {
  title: string; category: string; level: CourseLevel; priceBdt: number | null; thumbnailPath: string | null; thumbColor: string | null; status: string;
  sections: { lessons: LessonLite[] }[];
}) {
  const lessons = c.sections.flatMap((s) => s.lessons);
  const ready = lessons.filter(lessonReady).length;
  const waiting = lessons.length - ready;
  return [
    { key: "basics", label: "Title, category & level", done: !!(c.title.trim() && c.category && c.level) },
    { key: "thumbnail", label: "Thumbnail added", done: !!(c.thumbnailPath || c.thumbColor) },
    { key: "price", label: "Price set", done: c.priceBdt !== null && c.priceBdt >= 0 },
    {
      key: "lessons", label: `At least ${MIN_LESSONS} lessons`, done: ready >= MIN_LESSONS,
      detail: `${ready} of ${MIN_LESSONS}${waiting ? `, ${waiting} still ${waiting === 1 ? "needs" : "need"} content` : ""}`,
    },
    { key: "approval", label: "Admin approval", done: c.status === "PUBLISHED", pending: c.status === "PENDING_REVIEW" },
  ];
}

/**
 * Video and file URLs are opened by <video>/<a download>, which can't send an Authorization header,
 * so media routes also accept the same JWT as ?token=.
 */
export async function mediaUser(req: Request) {
  const raw = req.headers.authorization?.startsWith("Bearer ") ? req.headers.authorization.slice(7) : typeof req.query.token === "string" ? req.query.token : null;
  if (!raw) return null;
  try {
    const { sub } = jwt.verify(raw, env.jwtSecret) as { sub: string };
    return await prisma.user.findUnique({ where: { id: sub }, select: { id: true, role: true } });
  } catch {
    return null;
  }
}

/** Who may watch / download a lesson: owner, admin, an enrolled learner, or anyone for a free preview lesson. */
export async function canOpenLesson(user: { id: string; role: string } | null, lesson: { isPreview: boolean; section: { course: { id: string; instructorId: string; status: string; allowPreview: boolean } } }) {
  const c = lesson.section.course;
  if (user && (user.id === c.instructorId || user.role === "ADMIN")) return true;
  if (c.status !== "PUBLISHED") return false;
  if (lesson.isPreview && c.allowPreview) return true;
  if (!user) return false;
  return !!(await prisma.courseEnrollment.findUnique({ where: { userId_courseId: { userId: user.id, courseId: c.id } } }));
}

const dhakaDay = (d: Date) => new Date(d.getTime() + 6 * 3600e3).toISOString().slice(0, 10);

/** Completion progress for one enrollment (Figma 2.3 right column) */
export async function progressFor(enrollmentId: string) {
  const e = await prisma.courseEnrollment.findUnique({
    where: { id: enrollmentId },
    include: {
      progress: true,
      course: { include: { sections: { orderBy: { order: "asc" }, include: { lessons: { orderBy: { order: "asc" } } } } } },
    },
  });
  if (!e) return null;
  const done = new Map(e.progress.map((p) => [p.lessonId, p.completedAt]));
  const lessons = e.course.sections.flatMap((s) => s.lessons);
  const completed = lessons.filter((l) => done.has(l.id));
  const next = lessons.find((l) => !done.has(l.id)) ?? null;

  // learning streak: consecutive days (ending today or yesterday) with at least one completed lesson
  const days = new Set(e.progress.map((p) => dhakaDay(p.completedAt)));
  let streak = 0;
  const cursor = new Date();
  if (!days.has(dhakaDay(cursor))) cursor.setUTCDate(cursor.getUTCDate() - 1);
  while (days.has(dhakaDay(cursor))) { streak++; cursor.setUTCDate(cursor.getUTCDate() - 1); }

  return {
    enrollmentId: e.id, courseId: e.courseId,
    percent: lessons.length ? Math.round((completed.length / lessons.length) * 100) : 0,
    completedLessons: completed.length, totalLessons: lessons.length,
    completedMinutes: completed.reduce((n, l) => n + l.durationMin, 0), totalMinutes: lessons.reduce((n, l) => n + l.durationMin, 0),
    streakDays: streak,
    sections: e.course.sections.map((s) => ({ id: s.id, title: s.title, done: s.lessons.filter((l) => done.has(l.id)).length, total: s.lessons.length })),
    nextLesson: next ? { id: next.id, title: next.title } : null,
    completedIds: [...done.keys()],
  };
}
