/**
 * [M1] Member 1 – Amed Rawnak Ishrak Bhuban (22299140)
 * MODULE 2 / FEATURE 1 – Course Creation & Marketplace: "My Learning"
 * After buying a course the learner watches lessons, downloads resources, takes quizzes,
 * keeps notes and marks lessons complete. Progress is tracked per section and for the whole course.
 */
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { badRequest, notFound, parse } from "../lib/errors";
import { ok } from "../lib/http";
import { requireAuth } from "../middleware/auth";
import { courseCard, levelLabel, progressFor } from "../services/courseCatalog";
import { notify } from "../services/notify";

const r = Router();
r.use(requireAuth);

async function myEnrollment(id: string, userId: string) {
  const e = await prisma.courseEnrollment.findUnique({ where: { id }, include: { course: { select: { id: true, title: true, instructorId: true } } } });
  if (!e || e.userId !== userId) throw notFound("Enrollment not found");
  return e;
}
async function lessonOf(enrollment: { courseId: string }, lessonId: string) {
  const l = await prisma.videoLesson.findUnique({ where: { id: lessonId }, include: { section: true } });
  if (!l || l.section.courseId !== enrollment.courseId) throw notFound("Lesson is not part of this course");
  return l;
}

/** My Learning list: every bought course with its progress */
r.get("/", async (req, res) => {
  const list = await prisma.courseEnrollment.findMany({
    where: { userId: req.user!.id }, orderBy: { enrolledAt: "desc" },
    include: {
      course: {
        include: {
          instructor: { select: { id: true, name: true, headline: true, isVerified: true } },
          sections: { select: { lessons: { select: { type: true, durationMin: true, videoPath: true, body: true, quiz: true } } } },
        },
      },
    },
  });
  const out = [];
  for (const e of list) {
    const p = (await progressFor(e.id))!;
    out.push({ enrollmentId: e.id, enrolledAt: e.enrolledAt, course: courseCard(e.course, { owned: true }), progress: { ...p, completedIds: undefined } });
  }
  ok(res, out);
});

/** Lesson player data for one bought course */
r.get("/course/:courseId", async (req, res) => {
  const e = await prisma.courseEnrollment.findUnique({ where: { userId_courseId: { userId: req.user!.id, courseId: String(req.params.courseId) } } });
  if (!e) throw notFound("You don't own this course yet");
  const c = await prisma.videoCourse.findUniqueOrThrow({
    where: { id: e.courseId },
    include: {
      instructor: { select: { id: true, name: true, headline: true } },
      sections: { orderBy: { order: "asc" }, include: { lessons: { orderBy: { order: "asc" }, include: { resources: { select: { id: true, name: true, bytes: true } } } } } },
    },
  });
  const [progress, notes] = await Promise.all([
    progressFor(e.id),
    prisma.lessonNote.findMany({ where: { userId: req.user!.id, lesson: { section: { courseId: c.id } } }, select: { lessonId: true, body: true, updatedAt: true } }),
  ]);
  const done = new Set(progress!.completedIds);
  ok(res, {
    enrollmentId: e.id, lastLessonId: e.lastLessonId, paymentRef: e.paymentRef, enrolledAt: e.enrolledAt,
    course: { id: c.id, title: c.title, subtitle: c.subtitle, category: c.category, level: levelLabel(c.level), instructor: c.instructor },
    sections: c.sections.map((s) => ({
      id: s.id, title: s.title, order: s.order,
      lessons: s.lessons.map((l) => ({
        id: l.id, title: l.title, type: l.type, order: l.order, durationMin: l.durationMin, summary: l.summary,
        hasVideo: !!l.videoPath, body: l.type === "TEXT" ? l.body : null,
        // quiz answers stay on the server; the learner gets questions + options only
        quiz: l.type === "QUIZ" && Array.isArray(l.quiz) ? (l.quiz as { question: string; options: string[] }[]).map(({ question, options }) => ({ question, options })) : null,
        resources: l.resources, completed: done.has(l.id),
      })),
    })),
    notes: Object.fromEntries(notes.map((n) => [n.lessonId, n.body])),
    progress: { ...progress!, completedIds: undefined },
  });
});

/** API 2.5 – Course completion progress */
r.get("/:id/progress", async (req, res) => {
  const e = await myEnrollment(String(req.params.id), req.user!.id);
  ok(res, { ...(await progressFor(e.id))!, completedIds: undefined });
});

async function complete(enrollment: { id: string; course: { title: string } }, lessonId: string, userId: string) {
  const before = await progressFor(enrollment.id);
  await prisma.lessonProgress.upsert({ where: { enrollmentId_lessonId: { enrollmentId: enrollment.id, lessonId } }, update: {}, create: { enrollmentId: enrollment.id, lessonId } });
  await prisma.courseEnrollment.update({ where: { id: enrollment.id }, data: { lastLessonId: lessonId } });
  const p = (await progressFor(enrollment.id))!;
  if (p.percent === 100 && before!.percent < 100) await notify(userId, "Course completed 🏆", `You finished "${enrollment.course.title}". Your certificate is ready.`);
  return { ...p, completedIds: undefined };
}

/** API 2.4 – Mark a lesson as complete */
r.post("/:id/lessons/:lessonId/complete", async (req, res) => {
  const e = await myEnrollment(String(req.params.id), req.user!.id);
  const l = await lessonOf(e, String(req.params.lessonId));
  if (l.type === "QUIZ") throw badRequest("Pass the quiz to complete this lesson");
  ok(res, { message: `Marked "${l.title}" as complete`, progress: await complete(e, l.id, req.user!.id) });
});

/** Undo "complete" */
r.delete("/:id/lessons/:lessonId/complete", async (req, res) => {
  const e = await myEnrollment(String(req.params.id), req.user!.id);
  const l = await lessonOf(e, String(req.params.lessonId));
  await prisma.lessonProgress.deleteMany({ where: { enrollmentId: e.id, lessonId: l.id } });
  ok(res, { message: `"${l.title}" marked as not done`, progress: { ...(await progressFor(e.id))!, completedIds: undefined } });
});

/** Check a quiz lesson. All correct → the lesson is completed. */
r.post("/:id/lessons/:lessonId/quiz", async (req, res) => {
  const e = await myEnrollment(String(req.params.id), req.user!.id);
  const l = await lessonOf(e, String(req.params.lessonId));
  if (l.type !== "QUIZ" || !Array.isArray(l.quiz)) throw badRequest("This lesson is not a quiz");
  const quiz = l.quiz as { question: string; options: string[]; answer: number }[];
  const { answers } = parse(z.object({ answers: z.array(z.number().int().min(0)).length(quiz.length, `Answer all ${quiz.length} questions`) }), req.body);
  const correct = quiz.map((q, i) => answers[i] === q.answer);
  const score = correct.filter(Boolean).length;
  const passed = score === quiz.length;
  // only say which answers were wrong — the right ones aren't revealed until the learner passes
  ok(res, { score, total: quiz.length, passed, results: correct.map((c) => ({ correct: c })), progress: passed ? await complete(e, l.id, req.user!.id) : null });
});

/** Remember where the learner is (for "Continue where you left off") */
r.put("/:id/position", async (req, res) => {
  const e = await myEnrollment(String(req.params.id), req.user!.id);
  const { lessonId } = parse(z.object({ lessonId: z.string().uuid() }), req.body);
  await lessonOf(e, lessonId);
  await prisma.courseEnrollment.update({ where: { id: e.id }, data: { lastLessonId: lessonId } });
  ok(res, { lastLessonId: lessonId });
});

/** Personal notes per lesson (Notes tab) */
r.put("/:id/lessons/:lessonId/note", async (req, res) => {
  const e = await myEnrollment(String(req.params.id), req.user!.id);
  const l = await lessonOf(e, String(req.params.lessonId));
  const { body } = parse(z.object({ body: z.string().max(5000) }), req.body);
  const key = { userId_lessonId: { userId: req.user!.id, lessonId: l.id } };
  if (!body.trim()) {
    await prisma.lessonNote.deleteMany({ where: { userId: req.user!.id, lessonId: l.id } });
    return ok(res, { lessonId: l.id, body: "" });
  }
  const n = await prisma.lessonNote.upsert({ where: key, update: { body }, create: { userId: req.user!.id, lessonId: l.id, body } });
  ok(res, { lessonId: l.id, body: n.body, updatedAt: n.updatedAt });
});

export default r;
