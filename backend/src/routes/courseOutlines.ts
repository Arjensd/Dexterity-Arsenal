/**
 * [M4] Member 4 – Md. Abdullah (22299119)
 * MODULE 2 / FEATURE 4 – AI-Powered Learning Assistant (instructor side): course outline generator.
 *
 * Instructors describe a course, AI drafts a structured outline, they edit / refine it with AI, and
 * "Save as live course" turns it into a DRAFT live course in Member 2's Live Course model.
 * "Use skills from my profile" uses the skills filled in by the M4 Resume Parser.
 */
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { conflict, forbidden, notFound, parse } from "../lib/errors";
import { HttpError } from "../lib/errors";
import { ok } from "../lib/http";
import { requireAuth, requireRole } from "../middleware/auth";
import { countLessons, generateOutline, refineOutline, type OutlineModule } from "../services/ai";

const r = Router();
r.use(requireAuth, requireRole("INSTRUCTOR"));

const FORMATS = ["Video lessons", "Text articles", "Quizzes", "Live sessions", "Assignments"] as const;
const LEVELS = ["Beginner", "Intermediate", "Advanced"] as const;

async function myOutline(id: string, userId: string) {
  const o = await prisma.courseOutline.findUnique({ where: { id } });
  if (!o) throw notFound("Outline not found");
  if (o.instructorId !== userId) throw forbidden("This outline belongs to another instructor");
  return o;
}

const generateInput = z.object({
  topic: z.string().trim().min(3, "Describe the course topic").max(120),
  level: z.enum(LEVELS),
  modules: z.coerce.number().int().min(2).max(10).default(6),
  durationWeeks: z.coerce.number().int().min(1).max(52).default(8),
  formats: z.array(z.enum(FORMATS)).min(1, "Pick at least one course format").default(["Video lessons", "Text articles", "Quizzes"]),
  goals: z.string().trim().max(500).optional(),
  useProfileSkills: z.boolean().default(false),
});

/** My recent outlines */
r.get("/", async (req, res) => {
  const list = await prisma.courseOutline.findMany({
    where: { instructorId: req.user!.id }, orderBy: { updatedAt: "desc" }, take: 10,
    select: { id: true, topic: true, level: true, moduleCount: true, totalLessons: true, status: true, updatedAt: true, liveCourse: { select: { id: true, status: true } } },
  });
  ok(res, list);
});

/** Generate an outline with AI */
r.post("/generate", async (req, res) => {
  const body = parse(generateInput, req.body);
  const me = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id }, select: { skills: true } });
  const skills = body.useProfileSkills ? me.skills.slice(0, 8) : [];
  const ai = await generateOutline({ topic: body.topic, level: body.level, modules: body.modules, durationWeeks: body.durationWeeks, formats: body.formats, goals: body.goals, skills });
  const outline = await prisma.courseOutline.create({
    data: {
      instructorId: req.user!.id, topic: body.topic, level: body.level, durationWeeks: body.durationWeeks, formats: body.formats,
      goals: body.goals || null, usedProfileSkills: body.useProfileSkills,
      modules: ai.modules as object[], learningOutcomes: ai.learningOutcomes, moduleCount: ai.modules.length, totalLessons: countLessons(ai.modules),
      generatedBy: ai.generatedBy, generationMs: ai.generationMs,
    },
  });
  ok(res, outline, 201);
});

r.get("/:id", async (req, res) => ok(res, await myOutline(String(req.params.id), req.user!.id)));

/** Manual edits: rename / reorder / delete modules & lessons, edit outcomes or level */
const lessonSchema = z.object({ order: z.number().int(), title: z.string().trim().min(1).max(120), type: z.enum(["video", "article", "quiz", "live", "assignment"]), durationMin: z.number().int().min(1).max(600) });
const moduleSchema = z.object({ order: z.number().int(), title: z.string().trim().min(1).max(120), weeks: z.string().max(40), lessons: z.array(lessonSchema).max(30) });
r.patch("/:id", async (req, res) => {
  const o = await myOutline(String(req.params.id), req.user!.id);
  if (o.status === "SAVED_TO_COURSE") throw conflict("This outline is already saved as a live course");
  const body = parse(z.object({ modules: z.array(moduleSchema).min(1).max(12).optional(), learningOutcomes: z.array(z.string().trim().min(1)).max(10).optional(), level: z.enum(LEVELS).optional() }), req.body);
  const modules = body.modules?.map((m, i) => ({ ...m, order: i + 1, lessons: m.lessons.map((l, j) => ({ ...l, order: j + 1 })) }));
  ok(res, await prisma.courseOutline.update({
    where: { id: o.id },
    data: { ...(modules ? { modules: modules as object[], moduleCount: modules.length, totalLessons: countLessons(modules) } : {}), ...(body.learningOutcomes ? { learningOutcomes: body.learningOutcomes } : {}), ...(body.level ? { level: body.level } : {}) },
  }));
});

/** Refine with AI ("Add more hands-on projects", "Shorten to 6 weeks", ...) */
r.post("/:id/refine", async (req, res) => {
  const { instruction } = parse(z.object({ instruction: z.string().trim().min(3, "Tell Dexter what to change").max(300) }), req.body);
  const o = await myOutline(String(req.params.id), req.user!.id);
  if (o.status === "SAVED_TO_COURSE") throw conflict("This outline is already saved as a live course");
  const result = await refineOutline({ modules: o.modules as unknown as OutlineModule[], learningOutcomes: o.learningOutcomes as string[], durationWeeks: o.durationWeeks, level: o.level, topic: o.topic, formats: o.formats }, instruction);
  if ("error" in result) throw new HttpError(422, result.error as string);
  const updated = await prisma.courseOutline.update({
    where: { id: o.id },
    data: { modules: result.modules as object[], learningOutcomes: result.learningOutcomes, moduleCount: result.modules.length, totalLessons: countLessons(result.modules), durationWeeks: result.durationWeeks, level: result.level, generatedBy: result.generatedBy, generationMs: result.generationMs },
  });
  ok(res, { outline: updated, applied: result.applied });
});

/** Regenerate from the same settings */
r.post("/:id/regenerate", async (req, res) => {
  const o = await myOutline(String(req.params.id), req.user!.id);
  if (o.status === "SAVED_TO_COURSE") throw conflict("This outline is already saved as a live course");
  const me = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id }, select: { skills: true } });
  const ai = await generateOutline({ topic: o.topic, level: o.level, modules: o.moduleCount, durationWeeks: o.durationWeeks, formats: o.formats, goals: o.goals, skills: o.usedProfileSkills ? me.skills.slice(0, 8) : [] });
  ok(res, await prisma.courseOutline.update({
    where: { id: o.id },
    data: { modules: ai.modules as object[], learningOutcomes: ai.learningOutcomes, moduleCount: ai.modules.length, totalLessons: countLessons(ai.modules), generatedBy: ai.generatedBy, generationMs: ai.generationMs },
  }));
});

/** Save → creates a DRAFT live course (Member 2's model) from the outline */
r.post("/:id/save", async (req, res) => {
  const body = parse(z.object({ title: z.string().trim().min(3).max(120).optional(), price: z.number().positive().max(1000).default(9.99) }), req.body ?? {});
  const o = await myOutline(String(req.params.id), req.user!.id);
  if (o.status === "SAVED_TO_COURSE") throw conflict("This outline is already saved as a live course");
  const modules = o.modules as unknown as OutlineModule[];
  const me = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id }, select: { skills: true } });
  const description = `${o.goals ? `${o.goals}\n\n` : ""}A ${o.level.toLowerCase()} live course on ${o.topic}: ${modules.length} modules and ${o.totalLessons} lessons over ${o.durationWeeks} weeks.\n\n` +
    modules.map((m) => `${m.order}. ${m.title} (${m.weeks})`).join("\n");
  const course = await prisma.liveCourse.create({
    data: {
      instructorId: req.user!.id, title: body.title || o.topic, description: description.slice(0, 4000), status: "DRAFT",
      whatYouGet: (o.learningOutcomes as string[]).slice(0, 20), skills: (o.usedProfileSkills && me.skills.length ? me.skills : [o.topic]).slice(0, 12),
      faqs: [{ q: "How long is the course?", a: `${o.durationWeeks} weeks, ${modules.length} modules.` }],
      plans: { create: [{ tier: "BASIC", name: "Basic Plan", priceCents: Math.round(body.price * 100), features: ["Weekly live classes", "Class recordings"] }] },
    },
  });
  await prisma.courseOutline.update({ where: { id: o.id }, data: { status: "SAVED_TO_COURSE", liveCourseId: course.id } });
  ok(res, {
    message: "Outline saved as a draft live course",
    course: { id: course.id, title: course.title, status: course.status, modules: modules.length, lessons: o.totalLessons },
  });
});

r.delete("/:id", async (req, res) => {
  const o = await myOutline(String(req.params.id), req.user!.id);
  await prisma.courseOutline.delete({ where: { id: o.id } });
  ok(res, { deletedId: o.id });
});

export default r;
