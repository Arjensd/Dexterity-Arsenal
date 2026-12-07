/**
 * [M1] Member 1 – Amed Rawnak Ishrak Bhuban (22299140)
 * MODULE 2 / FEATURE 1 – Course Creation & Marketplace
 *
 * Learners: search & filter courses, preview the outline (free preview lessons), buy full access.
 * Instructors: create a course, build sections, upload video / text / quiz lessons + resources,
 *              then submit it for admin review. Admin approves → it appears in the marketplace.
 * (Progress tracking for buyers lives in routes/learning.ts.)
 */
import { Router, type NextFunction, type Request, type Response } from "express";
import fs from "node:fs";
import path from "node:path";
import multer from "multer";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { HttpError, badRequest, conflict, forbidden, notFound, parse } from "../lib/errors";
import { ok } from "../lib/http";
import { optionalAuth, requireAuth, requireRole } from "../middleware/auth";
import { notify } from "../services/notify";
import {
  CATEGORIES, INSTRUCTOR_SHARE, LEVELS, THUMB_COLORS, canOpenLesson, courseCard, fmtBdt, lessonReady, levelLabel, mediaUser, publishChecklist,
} from "../services/courseCatalog";

const r = Router();

// ───────────────────────── uploads ─────────────────────────
export const COURSE_DIR = path.join(process.cwd(), "uploads", "courses");
const DIRS = { videos: path.join(COURSE_DIR, "videos"), thumbs: path.join(COURSE_DIR, "thumbs"), resources: path.join(COURSE_DIR, "resources") };

function upload(field: string, dir: string, maxMb: number, allowed: RegExp, message: string) {
  const m = multer({
    storage: multer.diskStorage({
      destination: (_req, _file, cb) => { fs.mkdirSync(dir, { recursive: true }); cb(null, dir); },
      filename: (_req, file, cb) => cb(null, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${file.originalname.replace(/[^\w.-]+/g, "_")}`),
    }),
    limits: { fileSize: maxMb * 1024 * 1024 },
    fileFilter: (_req, file, cb) => (allowed.test(file.mimetype) || allowed.test(file.originalname) ? cb(null, true) : cb(badRequest(message))),
  }).single(field);
  return (req: Request, res: Response, next: NextFunction) =>
    m(req, res, (err: unknown) => {
      if (err instanceof multer.MulterError) return next(new HttpError(err.code === "LIMIT_FILE_SIZE" ? 413 : 400, err.code === "LIMIT_FILE_SIZE" ? `File is too large (max ${maxMb} MB)` : err.message));
      next(err);
    });
}
const videoUpload = upload("file", DIRS.videos, 500, /video\/(mp4|quicktime|webm|x-matroska)|\.(mp4|mov|webm|mkv)$/i, "Video lessons must be MP4, MOV or WEBM");
const thumbUpload = upload("thumbnail", DIRS.thumbs, 5, /image\/(png|jpe?g|webp)|\.(png|jpe?g|webp)$/i, "Thumbnail must be a PNG, JPG or WEBP image");
const resourceUpload = upload("file", DIRS.resources, 50, /\.(pdf|zip|fig|docx?|pptx?|xlsx?|png|jpe?g|txt|md|py|ipynb|csv)$/i, "Unsupported resource type");
const removeFile = (p?: string | null) => { if (p) fs.promises.unlink(p).catch(() => {}); };
/** helmet() sends Cross-Origin-Resource-Policy: same-origin; the website (port 3000) embeds these files, so allow it here only */
const embeddable = (res: Response) => res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");

// ───────────────────────── shared queries ─────────────────────────
const cardInclude = {
  instructor: { select: { id: true, name: true, headline: true, isVerified: true } },
  sections: { select: { lessons: { select: { type: true, durationMin: true, videoPath: true, body: true, quiz: true } } } },
} as const;

const fullInclude = {
  instructor: { select: { id: true, name: true, headline: true, isVerified: true, ratingAvg: true, ratingCount: true, createdAt: true } },
  sections: { orderBy: { order: "asc" as const }, include: { lessons: { orderBy: { order: "asc" as const }, include: { resources: true } } } },
};

/** The course, only if the signed-in user owns it and it can still be edited */
async function myEditableCourse(id: string, userId: string) {
  const c = await prisma.videoCourse.findUnique({ where: { id } });
  if (!c) throw notFound("Course not found");
  if (c.instructorId !== userId) throw forbidden("Only the course's instructor can edit it");
  if (c.status === "PENDING_REVIEW") throw conflict("The course is waiting for admin review — it can't be edited right now");
  if (c.status === "PUBLISHED") throw conflict("Published courses can't be edited");
  return c;
}
async function mySection(id: string, userId: string) {
  const s = await prisma.videoSection.findUnique({ where: { id }, include: { _count: { select: { lessons: true } } } });
  if (!s) throw notFound("Section not found");
  await myEditableCourse(s.courseId, userId);
  return s;
}
async function myLesson(id: string, userId: string) {
  const l = await prisma.videoLesson.findUnique({ where: { id }, include: { section: true } });
  if (!l) throw notFound("Lesson not found");
  await myEditableCourse(l.section.courseId, userId);
  return l;
}

/** Editor view of a course: everything + publishing checklist */
async function editorView(id: string) {
  const c = await prisma.videoCourse.findUniqueOrThrow({ where: { id }, include: fullInclude });
  const lessons = c.sections.flatMap((s) => s.lessons);
  return {
    ...c, thumbnailPath: undefined, level: levelLabel(c.level),
    thumbnailUrl: c.thumbnailPath ? `/courses/${c.id}/thumbnail` : null,
    sections: c.sections.map((s) => ({
      id: s.id, title: s.title, order: s.order,
      lessons: s.lessons.map((l) => ({
        id: l.id, title: l.title, type: l.type, order: l.order, durationMin: l.durationMin, isPreview: l.isPreview, summary: l.summary,
        body: l.body, quiz: l.quiz, videoName: l.videoName, videoBytes: l.videoBytes, hasVideo: !!l.videoPath,
        state: lessonReady(l) ? "UPLOADED" : "DRAFT", resources: l.resources.map(({ id: rid, name, bytes }) => ({ id: rid, name, bytes })),
      })),
    })),
    summary: { sections: c.sections.length, lessons: lessons.length, totalMinutes: lessons.reduce((n, l) => n + l.durationMin, 0) },
    checklist: publishChecklist(c),
  };
}

// ───────────────────────── marketplace (public) ─────────────────────────

/** API 2.1 – Search & filter courses */
r.get("/", optionalAuth, async (req, res) => {
  const q = parse(z.object({
    search: z.string().trim().max(100).optional(),
    category: z.string().trim().optional(),
    level: z.string().trim().optional(),
    maxPrice: z.coerce.number().int().min(0).optional(),
    free: z.enum(["true", "false"]).optional(),
    sort: z.enum(["popular", "rating", "newest", "price_low", "price_high"]).default("popular"),
  }), req.query);
  const level = q.level && q.level.toLowerCase() !== "all" ? LEVELS[q.level.toLowerCase()] : undefined;
  if (q.level && q.level.toLowerCase() !== "all" && !level) throw badRequest("level must be Beginner, Intermediate or Advanced");
  const where = {
    status: "PUBLISHED" as const,
    ...(q.search ? { OR: [
      { title: { contains: q.search, mode: "insensitive" as const } },
      { description: { contains: q.search, mode: "insensitive" as const } },
      { category: { contains: q.search, mode: "insensitive" as const } },
      { instructor: { name: { contains: q.search, mode: "insensitive" as const } } },
    ] } : {}),
    ...(q.category && q.category !== "All" ? { category: { equals: q.category, mode: "insensitive" as const } } : {}),
    ...(level ? { level } : {}),
    ...(q.free === "true" ? { priceBdt: 0 } : q.maxPrice !== undefined ? { priceBdt: { lte: q.maxPrice } } : {}),
  };
  const orderBy = {
    popular: { learners: "desc" as const }, rating: { ratingAvg: "desc" as const }, newest: { publishedAt: "desc" as const },
    price_low: { priceBdt: "asc" as const }, price_high: { priceBdt: "desc" as const },
  }[q.sort];
  const courses = await prisma.videoCourse.findMany({ where, orderBy, include: cardInclude });
  const [wish, owned] = req.user
    ? await Promise.all([
        prisma.courseWishlist.findMany({ where: { userId: req.user.id }, select: { courseId: true } }),
        prisma.courseEnrollment.findMany({ where: { userId: req.user.id }, select: { courseId: true } }),
      ])
    : [[], []];
  const w = new Set(wish.map((x) => x.courseId)), o = new Set(owned.map((x) => x.courseId));
  ok(res, { count: courses.length, courses: courses.map((c) => courseCard(c, { wishlisted: w.has(c.id), owned: o.has(c.id) })) });
});

/** Topic chips with counts */
r.get("/categories", async (_req, res) => {
  const g = await prisma.videoCourse.groupBy({ by: ["category"], where: { status: "PUBLISHED" }, _count: true });
  ok(res, CATEGORIES.map((name) => ({ name, count: g.find((x) => x.category === name)?._count ?? 0 })));
});

// ───────────────────────── instructor: my courses ─────────────────────────

/** "Teach a course" tab: my courses with status, learners and earnings */
r.get("/teach/mine", requireAuth, async (req, res) => {
  const list = await prisma.videoCourse.findMany({
    where: { instructorId: req.user!.id }, orderBy: { updatedAt: "desc" },
    include: { ...cardInclude, enrollments: { select: { pricePaid: true } } },
  });
  ok(res, list.map((c) => ({
    ...courseCard(c), status: c.status, reviewNote: c.reviewNote, updatedAt: c.updatedAt, checklist: publishChecklist(c),
    sales: c.enrollments.length, earningsBdt: Math.round(c.enrollments.reduce((n, e) => n + e.pricePaid, 0) * INSTRUCTOR_SHARE),
  })));
});

// ───────────────────────── admin review ─────────────────────────

r.get("/admin/pending", requireAuth, requireRole("ADMIN"), async (_req, res) => {
  const list = await prisma.videoCourse.findMany({ where: { status: "PENDING_REVIEW" }, orderBy: { submittedAt: "asc" }, include: cardInclude });
  ok(res, list.map((c) => ({ ...courseCard(c), submittedAt: c.submittedAt })));
});

r.post("/admin/:id/review", requireAuth, requireRole("ADMIN"), async (req, res) => {
  const { decision, note } = parse(z.object({ decision: z.enum(["APPROVE", "REJECT"]), note: z.string().trim().max(500).optional() }), req.body);
  const c = await prisma.videoCourse.findUnique({ where: { id: String(req.params.id) } });
  if (!c) throw notFound("Course not found");
  if (c.status !== "PENDING_REVIEW") throw conflict(`Course is ${c.status}, not waiting for review`);
  if (decision === "REJECT" && !note) throw badRequest("Tell the instructor why (note) when rejecting");
  const updated = await prisma.videoCourse.update({
    where: { id: c.id },
    data: decision === "APPROVE" ? { status: "PUBLISHED", publishedAt: new Date(), reviewNote: note ?? null } : { status: "REJECTED", reviewNote: note },
  });
  await notify(c.instructorId, decision === "APPROVE" ? "Course approved 🎉" : "Course needs changes",
    decision === "APPROVE" ? `"${c.title}" is now live in the Course Marketplace.` : `"${c.title}" was not approved: ${note}`);
  ok(res, { id: updated.id, status: updated.status, reviewNote: updated.reviewNote });
});

// ───────────────────────── create / edit (instructor) ─────────────────────────

const basics = z.object({
  title: z.string().trim().min(3, "Title is too short").max(120),
  subtitle: z.string().trim().max(200).optional().nullable(),
  description: z.string().trim().max(5000).optional().nullable(),
  category: z.enum(CATEGORIES),
  level: z.string().transform((v, ctx) => LEVELS[v.toLowerCase()] ?? (ctx.addIssue({ code: "custom", message: "Beginner, Intermediate or Advanced" }), z.NEVER)),
  language: z.string().trim().min(2).max(40).default("English"),
  priceBdt: z.number().int().min(0).max(100000).nullable().optional(),
  compareAtBdt: z.number().int().min(0).max(100000).nullable().optional(),
  allowPreview: z.boolean().optional(),
  thumbColor: z.enum(THUMB_COLORS).nullable().optional(),
  whatYouLearn: z.array(z.string().trim().min(2).max(120)).max(8).optional(),
});

/** API 2.6 – Create a new course (starts as a DRAFT) */
r.post("/", requireAuth, async (req, res) => {
  if (req.user!.role === "ADMIN") throw forbidden("Admins review courses, they don't create them");
  const b = parse(basics, req.body);
  const c = await prisma.videoCourse.create({ data: { ...b, instructorId: req.user!.id, whatYouLearn: b.whatYouLearn ?? [] } });
  ok(res, { message: "Course draft created", course: await editorView(c.id) }, 201);
});

/** Editor data (owner or admin) */
r.get("/:id/edit", requireAuth, async (req, res) => {
  const c = await prisma.videoCourse.findUnique({ where: { id: String(req.params.id) }, select: { instructorId: true } });
  if (!c) throw notFound("Course not found");
  if (c.instructorId !== req.user!.id && req.user!.role !== "ADMIN") throw forbidden("Only the course's instructor can open the editor");
  ok(res, await editorView(String(req.params.id)));
});

/** Save draft – basics + pricing */
r.patch("/:id", requireAuth, async (req, res) => {
  const c = await myEditableCourse(String(req.params.id), req.user!.id);
  const b = parse(basics.partial(), req.body);
  if (b.compareAtBdt != null && (b.priceBdt ?? c.priceBdt ?? 0) >= b.compareAtBdt) throw badRequest("The 'was' price must be higher than the price");
  await prisma.videoCourse.update({ where: { id: c.id }, data: b });
  ok(res, await editorView(c.id));
});

r.post("/:id/thumbnail", requireAuth, thumbUpload, async (req, res) => {
  const c = await myEditableCourse(String(req.params.id), req.user!.id).catch((e) => { removeFile(req.file?.path); throw e; });
  if (!req.file) throw badRequest('Attach an image in the "thumbnail" field');
  removeFile(c.thumbnailPath);
  await prisma.videoCourse.update({ where: { id: c.id }, data: { thumbnailPath: req.file.path } });
  ok(res, await editorView(c.id));
});

r.get("/:id/thumbnail", async (req, res) => {
  const c = await prisma.videoCourse.findUnique({ where: { id: String(req.params.id) }, select: { thumbnailPath: true } });
  if (!c?.thumbnailPath || !fs.existsSync(c.thumbnailPath)) throw notFound("No thumbnail");
  embeddable(res);
  res.sendFile(path.resolve(c.thumbnailPath));
});

/** Delete a draft course */
r.delete("/:id", requireAuth, async (req, res) => {
  const c = await myEditableCourse(String(req.params.id), req.user!.id);
  if (await prisma.courseEnrollment.count({ where: { courseId: c.id } })) throw conflict("Learners own this course, it can't be deleted");
  await prisma.videoCourse.delete({ where: { id: c.id } });
  ok(res, { deletedId: c.id });
});

/** API 2.7 – Add a section to the curriculum */
r.post("/:id/sections", requireAuth, async (req, res) => {
  const c = await myEditableCourse(String(req.params.id), req.user!.id);
  const { title } = parse(z.object({ title: z.string().trim().min(2).max(120) }), req.body);
  const count = await prisma.videoSection.count({ where: { courseId: c.id } });
  const section = await prisma.videoSection.create({ data: { courseId: c.id, title, order: count + 1 } });
  ok(res, { message: "Section added", section, course: await editorView(c.id) }, 201);
});

r.patch("/sections/:id", requireAuth, async (req, res) => {
  const s = await mySection(String(req.params.id), req.user!.id);
  const { title } = parse(z.object({ title: z.string().trim().min(2).max(120) }), req.body);
  await prisma.videoSection.update({ where: { id: s.id }, data: { title } });
  ok(res, await editorView(s.courseId));
});

r.delete("/sections/:id", requireAuth, async (req, res) => {
  const s = await mySection(String(req.params.id), req.user!.id);
  const files = await prisma.videoLesson.findMany({ where: { sectionId: s.id }, select: { videoPath: true, resources: { select: { path: true } } } });
  await prisma.$transaction([
    prisma.videoSection.delete({ where: { id: s.id } }),
    prisma.videoSection.updateMany({ where: { courseId: s.courseId, order: { gt: s.order } }, data: { order: { decrement: 1 } } }),
  ]);
  files.forEach((f) => { removeFile(f.videoPath); f.resources.forEach((x) => removeFile(x.path)); });
  ok(res, await editorView(s.courseId));
});

const quizSchema = z.array(z.object({
  question: z.string().trim().min(3).max(300),
  options: z.array(z.string().trim().min(1).max(200)).min(2).max(5),
  answer: z.number().int().min(0),
}).refine((q) => q.answer < q.options.length, "answer must point at one of the options")).min(1).max(20);

const lessonFields = z.object({
  title: z.string().trim().min(2).max(150),
  type: z.string().transform((v) => v.toUpperCase()).pipe(z.enum(["VIDEO", "TEXT", "QUIZ"])),
  durationMin: z.coerce.number().int().min(0).max(600).default(0),
  isPreview: z.union([z.boolean(), z.enum(["true", "false"]).transform((v) => v === "true")]).default(false),
  summary: z.string().trim().max(500).optional(),
  body: z.string().trim().max(20000).optional(),
  quiz: z.union([quizSchema, z.string().transform((v, ctx) => { try { return quizSchema.parse(JSON.parse(v)); } catch { ctx.addIssue({ code: "custom", message: "quiz must be a JSON list of {question, options, answer}" }); return z.NEVER; } })]).optional(),
});

/** API 2.8 – Upload a lesson (video file, text or quiz) into a section. A video lesson without a file is saved as a draft. */
r.post("/sections/:id/lessons", requireAuth, videoUpload, async (req, res) => {
  try {
    const s = await mySection(String(req.params.id), req.user!.id);
    const b = parse(lessonFields, req.body);
    if (req.file && b.type !== "VIDEO") throw badRequest("Only VIDEO lessons take a file");
    const lesson = await prisma.videoLesson.create({
      data: {
        sectionId: s.id, title: b.title, type: b.type, order: s._count.lessons + 1, durationMin: b.durationMin, isPreview: b.isPreview, summary: b.summary,
        body: b.type === "TEXT" ? b.body : null, quiz: b.type === "QUIZ" ? b.quiz : undefined,
        ...(req.file ? { videoPath: req.file.path, videoName: req.file.originalname, videoBytes: req.file.size } : {}),
      },
    });
    ok(res, { message: lessonReady(lesson) ? "Lesson uploaded" : "Lesson saved as draft (add its content to publish)", lesson: { ...lesson, videoPath: undefined, state: lessonReady(lesson) ? "UPLOADED" : "DRAFT" }, course: await editorView(s.courseId) }, 201);
  } catch (e) {
    removeFile(req.file?.path);
    throw e;
  }
});

/** Edit a lesson (title, preview flag, text, quiz, duration) or move it up / down */
r.patch("/lessons/:id", requireAuth, async (req, res) => {
  const l = await myLesson(String(req.params.id), req.user!.id);
  const b = parse(lessonFields.omit({ type: true }).partial().extend({ move: z.enum(["up", "down"]).optional() }), req.body);
  const { move, ...data } = b;
  if (move) {
    const other = await prisma.videoLesson.findFirst({ where: { sectionId: l.sectionId, order: move === "up" ? l.order - 1 : l.order + 1 } });
    if (other) await prisma.$transaction([
      prisma.videoLesson.update({ where: { id: other.id }, data: { order: l.order } }),
      prisma.videoLesson.update({ where: { id: l.id }, data: { order: other.order } }),
    ]);
  }
  if (Object.keys(data).length) await prisma.videoLesson.update({ where: { id: l.id }, data: { ...data, quiz: l.type === "QUIZ" ? data.quiz : undefined, body: l.type === "TEXT" ? data.body : undefined } });
  ok(res, await editorView(l.section.courseId));
});

/** Upload / replace the video of an existing lesson (turns a draft into "Uploaded") */
r.post("/lessons/:id/video", requireAuth, videoUpload, async (req, res) => {
  try {
    const l = await myLesson(String(req.params.id), req.user!.id);
    if (l.type !== "VIDEO") throw badRequest("This is not a video lesson");
    if (!req.file) throw badRequest('Attach the video in the "file" field');
    const { durationMin } = parse(z.object({ durationMin: z.coerce.number().int().min(0).max(600).optional() }), req.body);
    removeFile(l.videoPath);
    await prisma.videoLesson.update({ where: { id: l.id }, data: { videoPath: req.file.path, videoName: req.file.originalname, videoBytes: req.file.size, ...(durationMin !== undefined ? { durationMin } : {}) } });
    ok(res, await editorView(l.section.courseId));
  } catch (e) {
    removeFile(req.file?.path);
    throw e;
  }
});

r.delete("/lessons/:id", requireAuth, async (req, res) => {
  const l = await myLesson(String(req.params.id), req.user!.id);
  const files = await prisma.lessonResource.findMany({ where: { lessonId: l.id }, select: { path: true } });
  await prisma.$transaction([
    prisma.videoLesson.delete({ where: { id: l.id } }),
    prisma.videoLesson.updateMany({ where: { sectionId: l.sectionId, order: { gt: l.order } }, data: { order: { decrement: 1 } } }),
  ]);
  removeFile(l.videoPath);
  files.forEach((f) => removeFile(f.path));
  ok(res, await editorView(l.section.courseId));
});

/** Downloadable resources attached to a lesson */
r.post("/lessons/:id/resources", requireAuth, resourceUpload, async (req, res) => {
  try {
    const l = await myLesson(String(req.params.id), req.user!.id);
    if (!req.file) throw badRequest('Attach the file in the "file" field');
    await prisma.lessonResource.create({ data: { lessonId: l.id, name: req.file.originalname, path: req.file.path, bytes: req.file.size } });
    ok(res, await editorView(l.section.courseId), 201);
  } catch (e) {
    removeFile(req.file?.path);
    throw e;
  }
});

r.delete("/resources/:id", requireAuth, async (req, res) => {
  const f = await prisma.lessonResource.findUnique({ where: { id: String(req.params.id) } });
  if (!f) throw notFound("Resource not found");
  const l = await myLesson(f.lessonId, req.user!.id);
  await prisma.lessonResource.delete({ where: { id: f.id } });
  removeFile(f.path);
  ok(res, await editorView(l.section.courseId));
});

/** API 2.9 – Submit the course for admin review */
r.post("/:id/submit", requireAuth, async (req, res) => {
  const c0 = await myEditableCourse(String(req.params.id), req.user!.id);
  const c = await prisma.videoCourse.findUniqueOrThrow({ where: { id: c0.id }, include: { sections: { include: { lessons: true } } } });
  const failed = publishChecklist(c).filter((x) => x.key !== "approval" && !x.done);
  if (failed.length) throw new HttpError(422, "Course is not ready to publish", failed.map((x) => ({ field: x.key, message: `${x.label}${x.detail ? ` (${x.detail})` : ""}` })));
  await prisma.videoCourse.update({ where: { id: c.id }, data: { status: "PENDING_REVIEW", submittedAt: new Date(), reviewNote: null } });
  const admins = await prisma.user.findMany({ where: { role: "ADMIN" }, select: { id: true } });
  await Promise.all(admins.map((a) => notify(a.id, "Course waiting for review", `"${c.title}" was submitted for the marketplace.`)));
  ok(res, { message: "Course submitted for review", status: "PENDING_REVIEW", course: await editorView(c.id) });
});

// ───────────────────────── media (video stream, resource download) ─────────────────────────

r.get("/lessons/:id/video", async (req, res) => {
  const l = await prisma.videoLesson.findUnique({ where: { id: String(req.params.id) }, include: { section: { include: { course: true } } } });
  if (!l?.videoPath) throw notFound("This lesson has no video");
  if (!(await canOpenLesson(await mediaUser(req), l))) throw forbidden("Buy the course to watch this lesson");
  if (!fs.existsSync(l.videoPath)) throw notFound("Video file is missing on the server");
  embeddable(res);
  res.sendFile(path.resolve(l.videoPath)); // supports Range requests, so the player can seek
});

r.get("/resources/:id/download", async (req, res) => {
  const f = await prisma.lessonResource.findUnique({ where: { id: String(req.params.id) }, include: { lesson: { include: { section: { include: { course: true } } } } } });
  if (!f) throw notFound("Resource not found");
  const user = await mediaUser(req);
  const c = f.lesson.section.course;
  const allowed = user && (user.id === c.instructorId || user.role === "ADMIN" || (await prisma.courseEnrollment.findUnique({ where: { userId_courseId: { userId: user.id, courseId: c.id } } })));
  if (!allowed) throw forbidden("Resources are for learners who bought the course");
  if (!fs.existsSync(f.path)) throw notFound("File is missing on the server");
  res.download(path.resolve(f.path), f.name);
});

// ───────────────────────── Q&A ─────────────────────────

r.get("/:id/questions", requireAuth, async (req, res) => {
  const courseId = String(req.params.id);
  const c = await prisma.videoCourse.findUnique({ where: { id: courseId }, select: { instructorId: true } });
  if (!c) throw notFound("Course not found");
  const owns = c.instructorId === req.user!.id || !!(await prisma.courseEnrollment.findUnique({ where: { userId_courseId: { userId: req.user!.id, courseId } } }));
  if (!owns) throw forbidden("Only learners of this course can see its Q&A");
  ok(res, await prisma.videoCourseQuestion.findMany({ where: { courseId }, orderBy: { createdAt: "desc" }, include: { user: { select: { id: true, name: true } } } }));
});

r.post("/:id/questions", requireAuth, async (req, res) => {
  const courseId = String(req.params.id);
  const { body, lessonId } = parse(z.object({ body: z.string().trim().min(5, "Ask a bit more").max(1000), lessonId: z.string().uuid().optional() }), req.body);
  const e = await prisma.courseEnrollment.findUnique({ where: { userId_courseId: { userId: req.user!.id, courseId } }, include: { course: true } });
  if (!e) throw forbidden("Buy the course to ask questions");
  const q = await prisma.videoCourseQuestion.create({ data: { courseId, userId: req.user!.id, lessonId, body }, include: { user: { select: { id: true, name: true } } } });
  await notify(e.course.instructorId, "New question on your course", `${req.user!.name} asked about "${e.course.title}"`);
  ok(res, q, 201);
});

r.patch("/questions/:qid/answer", requireAuth, async (req, res) => {
  const { answer } = parse(z.object({ answer: z.string().trim().min(2).max(2000) }), req.body);
  const q = await prisma.videoCourseQuestion.findUnique({ where: { id: String(req.params.qid) }, include: { course: true } });
  if (!q) throw notFound("Question not found");
  if (q.course.instructorId !== req.user!.id) throw forbidden("Only the instructor can answer");
  const updated = await prisma.videoCourseQuestion.update({ where: { id: q.id }, data: { answer, answeredAt: new Date() } });
  await notify(q.userId, "Your question was answered", `On "${q.course.title}"`);
  ok(res, updated);
});

// ───────────────────────── wishlist & purchase ─────────────────────────

r.post("/:id/wishlist", requireAuth, async (req, res) => {
  const courseId = String(req.params.id);
  if (!(await prisma.videoCourse.findUnique({ where: { id: courseId }, select: { id: true } }))) throw notFound("Course not found");
  const key = { userId_courseId: { userId: req.user!.id, courseId } };
  const has = await prisma.courseWishlist.findUnique({ where: key });
  if (has) await prisma.courseWishlist.delete({ where: key });
  else await prisma.courseWishlist.create({ data: { userId: req.user!.id, courseId } });
  ok(res, { wishlisted: !has });
});

/**
 * API 2.3 – Purchase full access. Payment is the same mock gateway as Member 2's subscriptions:
 * card 4242 4242 4242 4242 succeeds, 4000 0000 0000 0002 is declined (402). Free courses skip the card.
 */
r.post("/:id/purchase", requireAuth, async (req, res) => {
  const { cardNumber } = parse(z.object({ cardNumber: z.string().trim().optional() }), req.body ?? {});
  const course = await prisma.videoCourse.findUnique({ where: { id: String(req.params.id) } });
  if (!course || course.status !== "PUBLISHED") throw notFound("Course not available");
  if (course.instructorId === req.user!.id) throw badRequest("Instructors can't buy their own course");
  if (await prisma.courseEnrollment.findUnique({ where: { userId_courseId: { userId: req.user!.id, courseId: course.id } } })) throw conflict("You already own this course");
  const price = course.priceBdt ?? 0;
  if (price > 0) {
    const card = (cardNumber ?? "").replace(/\s/g, "");
    if (!/^\d{16}$/.test(card)) throw badRequest("Enter a 16-digit card number (test card: 4242 4242 4242 4242)");
    if (card === "4000000000000002") throw new HttpError(402, "Your card was declined (mock test card 4000 0000 0000 0002)");
  }
  const paymentRef = price > 0 ? `MOCK-${Date.now().toString(36).toUpperCase()}` : "FREE";
  const [enrollment] = await prisma.$transaction([
    prisma.courseEnrollment.create({ data: { userId: req.user!.id, courseId: course.id, pricePaid: price, paymentRef } }),
    prisma.videoCourse.update({ where: { id: course.id }, data: { learners: { increment: 1 } } }),
  ]);
  await notify(course.instructorId, "New course sale 🎉", `${req.user!.name} bought "${course.title}" (${fmtBdt(price)})`);
  ok(res, {
    message: `Purchase complete — you now have full access to ${course.title}`,
    enrollment,
    receipt: { course: course.title, amount: price ? fmtBdt(price) : "Free", paymentRef, paidAt: enrollment.enrolledAt },
  }, 201);
});

// ───────────────────────── course preview (keep last: "/:id") ─────────────────────────

/** API 2.2 – Preview a course: details + outline. Locked lessons don't expose their content. */
r.get("/:id", optionalAuth, async (req, res) => {
  const c = await prisma.videoCourse.findUnique({ where: { id: String(req.params.id) }, include: fullInclude });
  if (!c) throw notFound("Course not found");
  const isOwner = req.user?.id === c.instructorId;
  if (c.status !== "PUBLISHED" && !isOwner && req.user?.role !== "ADMIN") throw notFound("Course not found");
  const [enrollment, wish, other] = await Promise.all([
    req.user ? prisma.courseEnrollment.findUnique({ where: { userId_courseId: { userId: req.user.id, courseId: c.id } } }) : null,
    req.user ? prisma.courseWishlist.findUnique({ where: { userId_courseId: { userId: req.user.id, courseId: c.id } } }) : null,
    prisma.videoCourse.findMany({ where: { instructorId: c.instructorId, status: "PUBLISHED" }, select: { learners: true, ratingAvg: true, ratingCount: true } }),
  ]);
  const lessons = c.sections.flatMap((s) => s.lessons);
  const previewLesson = c.allowPreview ? lessons.find((l) => l.isPreview && l.type === "VIDEO" && l.videoPath) : undefined;
  const rated = other.filter((o) => o.ratingCount > 0);
  ok(res, {
    ...courseCard({ ...c, sections: c.sections }, { wishlisted: !!wish, owned: !!enrollment }),
    subtitle: c.subtitle, description: c.description, language: c.language, status: c.status, updatedAt: c.updatedAt,
    offerEndsAt: c.compareAtBdt ? c.offerEndsAt : null, allowPreview: c.allowPreview, whatYouLearn: c.whatYouLearn,
    isOwner, enrollmentId: enrollment?.id ?? null,
    previewLesson: previewLesson ? { id: previewLesson.id, title: previewLesson.title, durationMin: previewLesson.durationMin } : null,
    summary: { sections: c.sections.length, lessons: lessons.length, totalMinutes: lessons.reduce((n, l) => n + l.durationMin, 0) },
    includes: {
      videoMinutes: lessons.filter((l) => l.type === "VIDEO").reduce((n, l) => n + l.durationMin, 0),
      articlesAndResources: lessons.filter((l) => l.type === "TEXT").length + lessons.reduce((n, l) => n + l.resources.length, 0),
      quizzes: lessons.filter((l) => l.type === "QUIZ").length,
    },
    instructor: {
      ...c.instructor, courses: other.length, learners: other.reduce((n, o) => n + o.learners, 0),
      avgRating: rated.length ? Math.round((rated.reduce((n, o) => n + o.ratingAvg, 0) / rated.length) * 10) / 10 : 0,
      years: Math.max(1, new Date().getFullYear() - c.instructor.createdAt.getFullYear()),
    },
    sections: c.sections.map((s) => ({
      id: s.id, title: s.title, order: s.order,
      totalMinutes: s.lessons.reduce((n, l) => n + l.durationMin, 0),
      lessons: s.lessons.map((l) => {
        const preview = c.allowPreview && l.isPreview;
        return { id: l.id, title: l.title, type: l.type, durationMin: l.durationMin, isPreview: preview, locked: !(preview || enrollment || isOwner), hasVideo: !!l.videoPath };
      }),
    })),
  });
});

export default r;
