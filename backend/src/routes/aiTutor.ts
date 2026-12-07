/**
 * [M4] Member 4 – Md. Abdullah (22299119)
 * MODULE 2 / FEATURE 4 – AI-Powered Learning Assistant (learner side): "Dexter", the AI tutor.
 *
 * Course-aware chat: every conversation is tied to one of the platform's live courses (Member 2's
 * LiveCourse), so answers, progress and "recommended next" use the learner's real course data.
 */
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { conflict, forbidden, notFound, parse } from "../lib/errors";
import { ok } from "../lib/http";
import { getEntitlement } from "../lib/entitlement";
import { requireAuth } from "../middleware/auth";
import { aiMode, findTopic, makeQuiz, suggestionsFor, tutorReply, type TutorContext } from "../services/ai";
import { TOPICS } from "../services/tutorKnowledge";

const r = Router();

r.get("/mode", (_req, res) => ok(res, { mode: aiMode() }));
r.use(requireAuth);

// ───────────────────────── helpers ─────────────────────────

/** Course progress for the learner = live classes already held / all classes, plus the current lesson. */
async function courseProgress(courseId: string, learnerId: string) {
  const [course, entitlement] = await Promise.all([
    prisma.liveCourse.findUnique({ where: { id: courseId }, include: { classes: { orderBy: { startsAt: "asc" } }, instructor: { select: { id: true, name: true } } } }),
    getEntitlement(learnerId, courseId),
  ]);
  if (!course) return null;
  const now = new Date();
  const done = course.classes.filter((c) => c.startsAt < now).length;
  const total = course.classes.length;
  const next = course.classes.find((c) => c.startsAt >= now) ?? null;
  const current = next ?? course.classes[course.classes.length - 1]; // the lesson the learner is on now
  return {
    course, subscribed: !!entitlement, plan: entitlement?.plan.name ?? null,
    done, total, percent: total ? Math.round((done / total) * 100) : 0,
    lessonNumber: Math.min(total, done + 1), currentLesson: current?.title ?? null, nextClass: next,
  };
}

async function myConversation(id: string, userId: string) {
  const c = await prisma.tutorConversation.findUnique({ where: { id }, include: { course: { select: { skills: true } } } });
  if (!c) throw notFound("Conversation not found");
  if (c.userId !== userId) throw forbidden("This conversation belongs to another user");
  return c;
}
const ctxOf = (c: { courseTitle: string; lesson: string | null; course?: { skills: string[] } | null }): TutorContext =>
  ({ courseTitle: c.courseTitle, lesson: c.lesson, courseSkills: c.course?.skills ?? [] });

/** Context for the AI prompt: course + the learner's progress and plan (from Member 2's classes/subscriptions) */
async function aiCtx(c: Parameters<typeof ctxOf>[0] & { courseId: string | null }, userId: string): Promise<TutorContext> {
  const p = c.courseId ? await courseProgress(c.courseId, userId) : null;
  return { ...ctxOf(c), progress: p?.total ? `lesson ${p.lessonNumber} of ${p.total} (${p.percent}%)` : null, plan: p?.plan ?? null };
}

// ───────────────────────── course context ─────────────────────────

/** Courses the learner can ask about: subscribed courses first (with progress), then the rest of the catalogue */
r.get("/contexts", async (req, res) => {
  const courses = await prisma.liveCourse.findMany({ where: { status: "PUBLISHED" }, select: { id: true, title: true, skills: true }, orderBy: { createdAt: "asc" } });
  const out = [];
  for (const c of courses) {
    const p = await courseProgress(c.id, req.user!.id);
    out.push({ courseId: c.id, title: c.title, skills: c.skills, subscribed: p?.subscribed ?? false, plan: p?.plan ?? null,
      progress: p ? { percent: p.percent, label: p.total ? `Lesson ${p.lessonNumber} of ${p.total}` : "No classes yet" } : null, currentLesson: p?.currentLesson ?? null });
  }
  out.sort((a, b) => Number(b.subscribed) - Number(a.subscribed));
  ok(res, out);
});

// ───────────────────────── conversations ─────────────────────────

r.get("/conversations", async (req, res) => {
  const list = await prisma.tutorConversation.findMany({
    where: { userId: req.user!.id }, orderBy: { updatedAt: "desc" },
    select: { id: true, title: true, courseId: true, courseTitle: true, lesson: true, updatedAt: true, _count: { select: { messages: true } } },
  });
  ok(res, list.map(({ _count, ...c }) => ({ ...c, messages: _count.messages })));
});

/** Start a new chat about a course (Dexter greets the learner) */
r.post("/conversations", async (req, res) => {
  const { courseId, lesson } = parse(z.object({ courseId: z.string().uuid(), lesson: z.string().trim().max(120).optional() }), req.body);
  const p = await courseProgress(courseId, req.user!.id);
  if (!p) throw notFound("Course not found");
  const first = req.user!.name.split(" ").filter((w) => !/^md\.?$/i.test(w))[0] ?? req.user!.name;
  const lessonName = lesson || p.currentLesson;
  const topic = findTopic(lessonName ?? "", { courseTitle: p.course.title, lesson: lessonName, courseSkills: p.course.skills });
  const convo = await prisma.tutorConversation.create({
    data: {
      userId: req.user!.id, courseId, courseTitle: p.course.title, lesson: lessonName, lastTopic: topic.id,
      messages: { create: { role: "assistant", model: "greeting", content: `Hi ${first}! I'm Dexter, your AI tutor for **${p.course.title}**. Ask me anything${lessonName ? ` about ${lessonName}` : ""} — or pick one of the suggestions below.` } },
    },
    include: { messages: true },
  });
  ok(res, { ...convo, suggestions: suggestionsFor(topic, lessonName) }, 201);
});

r.get("/conversations/:id", async (req, res) => {
  const c = await myConversation(String(req.params.id), req.user!.id);
  const messages = await prisma.tutorMessage.findMany({ where: { conversationId: c.id }, orderBy: { createdAt: "asc" } });
  const topic = TOPICS.find((t) => t.id === c.lastTopic) ?? findTopic("", ctxOf(c));
  ok(res, { ...c, course: undefined, messages, suggestions: suggestionsFor(topic, c.lesson) });
});

/** Ask Dexter a question → saves the question and the AI answer */
r.post("/conversations/:id/messages", async (req, res) => {
  const { content } = parse(z.object({ content: z.string().trim().min(1, "Type a question first").max(2000) }), req.body);
  const c = await myConversation(String(req.params.id), req.user!.id);
  const history = await prisma.tutorMessage.findMany({ where: { conversationId: c.id }, orderBy: { createdAt: "asc" }, select: { role: true, content: true } });
  const question = await prisma.tutorMessage.create({ data: { conversationId: c.id, role: "user", content } });
  const ai = await tutorReply({ history, question: content, ctx: await aiCtx(c, req.user!.id), previousTopic: c.lastTopic, learnerName: req.user!.name });
  const reply = await prisma.tutorMessage.create({ data: { conversationId: c.id, role: "assistant", content: ai.content, model: ai.model } });
  await prisma.tutorConversation.update({
    where: { id: c.id },
    data: { lastTopic: ai.topicId, title: c.title === "New chat" ? (content.length > 42 ? `${content.slice(0, 40)}…` : content) : c.title },
  });
  ok(res, { question, reply, model: ai.model, topic: ai.topic.title, suggestions: suggestionsFor(ai.topic, c.lesson) }, 201);
});

/** Regenerate the last answer */
r.post("/conversations/:id/regenerate", async (req, res) => {
  const c = await myConversation(String(req.params.id), req.user!.id);
  const msgs = await prisma.tutorMessage.findMany({ where: { conversationId: c.id }, orderBy: { createdAt: "asc" } });
  const lastQ = [...msgs].reverse().find((m) => m.role === "user");
  const lastA = msgs[msgs.length - 1];
  if (!lastQ || lastA.role !== "assistant") throw conflict("There is no answer to regenerate yet");
  const ai = await tutorReply({ history: msgs.slice(0, -2).map(({ role, content }) => ({ role, content })), question: lastQ.content, ctx: await aiCtx(c, req.user!.id), previousTopic: c.lastTopic, learnerName: req.user!.name });
  const reply = await prisma.tutorMessage.update({ where: { id: lastA.id }, data: { content: ai.content, model: ai.model, helpful: null } });
  ok(res, { reply, suggestions: suggestionsFor(ai.topic, c.lesson) });
});

/** 👍 / 👎 on an answer */
r.patch("/messages/:id", async (req, res) => {
  const { helpful } = parse(z.object({ helpful: z.boolean().nullable() }), req.body);
  const m = await prisma.tutorMessage.findUnique({ where: { id: String(req.params.id) }, include: { conversation: { select: { userId: true } } } });
  if (!m || m.conversation.userId !== req.user!.id) throw notFound("Message not found");
  ok(res, await prisma.tutorMessage.update({ where: { id: m.id }, data: { helpful } }));
});

r.delete("/conversations/:id", async (req, res) => {
  const c = await myConversation(String(req.params.id), req.user!.id);
  await prisma.tutorConversation.delete({ where: { id: c.id } });
  ok(res, { deletedId: c.id });
});

// ───────────────────────── personalised learning guidance ─────────────────────────

/** Progress + a quick understanding check + recommended next steps, for this conversation's course */
r.get("/conversations/:id/guidance", async (req, res) => {
  const c = await myConversation(String(req.params.id), req.user!.id);
  const topic = TOPICS.find((t) => t.id === c.lastTopic) ?? findTopic("", ctxOf(c));
  const p = c.courseId ? await courseProgress(c.courseId, req.user!.id) : null;
  const quiz = await makeQuiz(topic, ctxOf(c));

  const recommended: { kind: "practice" | "class" | "resource" | "session" | "subscribe"; title: string; detail: string; href?: string }[] = [];
  recommended.push({ kind: "practice", title: "Practice task", detail: topic.code ? `Re-type and extend the ${topic.title} example yourself` : `Apply ${topic.title} to a small project` });
  if (p?.nextClass) recommended.push({ kind: "class", title: p.nextClass.title, detail: `Next live class · ${p.nextClass.startsAt.toISOString()}`, href: p.subscribed ? `/courses/${c.courseId}/space` : `/courses/${c.courseId}` });
  if (p?.subscribed) {
    const resource = await prisma.courseResource.findFirst({ where: { courseId: c.courseId! }, orderBy: { createdAt: "asc" } });
    if (resource && p.plan && !/basic/i.test(p.plan)) recommended.push({ kind: "resource", title: resource.title, detail: "Downloadable resource", href: `/courses/${c.courseId}/space` });
  } else if (p) {
    recommended.push({ kind: "subscribe", title: "Join the live course", detail: "Subscribe for live classes and Q&A", href: `/courses/${c.courseId}` });
  }
  if (p) {
    const slot = await prisma.availabilitySlot.findFirst({ where: { instructorId: p.course.instructor.id, status: "OPEN", startsAt: { gt: new Date() } }, orderBy: { startsAt: "asc" } });
    if (slot) recommended.push({ kind: "session", title: "1-on-1 session", detail: `Book a review with ${p.course.instructor.name}`, href: `/instructors/${p.course.instructor.id}` });
  }

  ok(res, {
    topic: topic.title,
    progress: p ? { percent: p.percent, label: p.total ? `Lesson ${p.lessonNumber} of ${p.total}` : "No classes yet", subscribed: p.subscribed } : null,
    quiz: { question: quiz.question, options: quiz.options, answer: quiz.answer, why: quiz.why },
    takeaways: topic.takeaways,
    recommended: recommended.slice(0, 3),
  });
});

export default r;
