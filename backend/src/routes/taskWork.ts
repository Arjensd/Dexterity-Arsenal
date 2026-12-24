/**
 * [M4] Member 4 – Md. Abdullah (22299119)
 * MODULE 3 / FEATURE 4 – Task Milestone & Work Submission Management
 *
 * Client:     divides a hired project into milestones (deliverables, deadline, amount), starts the work,
 *             reviews each submission → approve (releases the milestone's payment) or request a revision.
 * Freelancer: submits work (message, links, files) for the active milestone; re-submits after a revision.
 * Milestones run in order: the next one starts only after the previous one is approved.
 * (The task and the hire itself come from Member 1's Task-Based Hiring Marketplace.)
 */
import { Router, type NextFunction, type Request, type Response } from "express";
import fs from "node:fs";
import path from "node:path";
import multer from "multer";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { HttpError, badRequest, conflict, forbidden, notFound, parse } from "../lib/errors";
import { ok } from "../lib/http";
import { requireAuth } from "../middleware/auth";
import { notify } from "../services/notify";
import { mediaUser } from "../services/courseCatalog"; // [M1] helper: JWT from ?token= for file downloads
import { actionFor, daysLeft, isOverdue, log, projectFor, suggestPlan, totals, workspace } from "../services/milestones";

const r = Router();
const bdt = (n: number) => `BDT ${n.toLocaleString("en-US")}`;

// ───────────────────────── uploads ─────────────────────────
const DIR = path.join(process.cwd(), "uploads", "task-work");
const MAX_FILES = 5, MAX_MB = 25;
const filesUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => { fs.mkdirSync(DIR, { recursive: true }); cb(null, DIR); },
    filename: (_req, file, cb) => cb(null, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${file.originalname.replace(/[^\w.-]+/g, "_")}`),
  }),
  limits: { fileSize: MAX_MB * 1024 * 1024, files: MAX_FILES },
  fileFilter: (_req, file, cb) =>
    /\.(pdf|zip|rar|7z|png|jpe?g|gif|webp|svg|fig|psd|ai|docx?|xlsx?|pptx?|csv|txt|md|json|js|ts|tsx|py|ipynb|html|css|mp4|mov)$/i.test(file.originalname)
      ? cb(null, true) : cb(badRequest(`${file.originalname}: this file type isn't allowed`)),
}).array("files", MAX_FILES);
const upload = (req: Request, res: Response, next: NextFunction) =>
  filesUpload(req, res, (err: unknown) => {
    if (err instanceof multer.MulterError) {
      return next(new HttpError(err.code === "LIMIT_FILE_SIZE" ? 413 : 400,
        err.code === "LIMIT_FILE_SIZE" ? `Each file can be at most ${MAX_MB} MB` : err.code === "LIMIT_FILE_COUNT" || err.code === "LIMIT_UNEXPECTED_FILE" ? `At most ${MAX_FILES} files per submission` : err.message));
    }
    next(err);
  });
const cleanup = (files?: Express.Multer.File[]) => files?.forEach((f) => fs.promises.unlink(f.path).catch(() => {}));

// ───────────────────────── file download (before requireAuth: <a> can't send headers, so ?token=) ─────────────────────────
r.get("/files/:id/download", async (req, res) => {
  const user = await mediaUser(req);
  if (!user) throw new HttpError(401, "Sign in to download this file");
  const f = await prisma.submissionFile.findUnique({ where: { id: String(req.params.id) }, include: { submission: { include: { milestone: true } } } });
  if (!f) throw notFound("File not found");
  await projectFor(f.submission.milestone.taskId, user);
  if (!fs.existsSync(f.path)) throw notFound("File is missing on the server");
  res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
  if (req.query.inline === "1" && /^image\//.test(f.mime)) return res.sendFile(path.resolve(f.path));
  res.download(path.resolve(f.path), f.name);
});

r.use(requireAuth);

// ───────────────────────── projects ─────────────────────────

/** My hired projects (as client or as freelancer) with progress and what I need to do */
r.get("/", async (req, res) => {
  const { role } = parse(z.object({ role: z.enum(["all", "client", "freelancer"]).default("all") }), req.query);
  const me = req.user!.id;
  const where = role === "client" ? { clientId: me } : role === "freelancer" ? { hiredUserId: me } : { OR: [{ clientId: me }, { hiredUserId: me }] };
  const list = await prisma.task.findMany({
    where: { ...where, hiredUserId: role === "client" || role === "all" ? { not: null } : me },
    orderBy: { updatedAt: "desc" },
    include: {
      client: { select: { id: true, name: true } }, hiredUser: { select: { id: true, name: true } },
      milestones: { orderBy: { order: "asc" }, select: { id: true, title: true, status: true, amountBdt: true, releasedBdt: true, dueDate: true } },
    },
  });
  ok(res, list.map((t) => {
    const myRole = t.clientId === me ? "CLIENT" : "FREELANCER";
    const next = t.milestones.find((m) => m.status !== "APPROVED");
    return {
      id: t.id, title: t.title, category: t.category, status: t.status, planStatus: t.planStatus, deadline: t.deadline, updatedAt: t.updatedAt,
      myRole, client: t.client, freelancer: t.hiredUser,
      totals: totals(t.agreedAmountBdt ?? 0, t.milestones),
      current: next ? { id: next.id, title: next.title, status: next.status, dueDate: next.dueDate, overdue: isOverdue(next), daysLeft: daysLeft(next.dueDate) } : null,
      action: actionFor(myRole, t.planStatus, t.status, t.milestones),
    };
  }));
});

/** Project workspace: milestones, submissions, files, money, activity */
r.get("/:taskId", async (req, res) => {
  const { role } = await projectFor(String(req.params.taskId), req.user!);
  ok(res, await workspace(String(req.params.taskId), role));
});

/** Suggested milestones for the plan (not saved – the client edits them first) */
r.post("/:taskId/suggest-plan", async (req, res) => {
  const { task, role } = await projectFor(String(req.params.taskId), req.user!);
  if (role !== "CLIENT") throw forbidden("Only the client plans the milestones");
  ok(res, suggestPlan({ ...task, agreedAmountBdt: task.agreedAmountBdt! }));
});

// ───────────────────────── plan (client) ─────────────────────────

const milestoneBody = z.object({
  title: z.string().trim().min(3, "Title is too short").max(120),
  description: z.string().trim().max(2000).optional().nullable(),
  deliverables: z.array(z.string().trim().min(2).max(200)).min(1, "List at least one deliverable").max(10),
  amountBdt: z.number().int().min(100, "At least BDT 100").max(10_000_000),
  dueDate: z.coerce.date(),
});

async function clientProject(taskId: string, user: { id: string; role: string }) {
  const p = await projectFor(taskId, user);
  if (p.role !== "CLIENT") throw forbidden("Only the client can change the milestone plan");
  if (p.task.status === "COMPLETED" || p.task.status === "CANCELLED") throw conflict(`The project is ${p.task.status.toLowerCase()}`);
  return p;
}

/** Add a milestone (to the draft plan, or at the end of an active one) */
r.post("/:taskId/milestones", async (req, res) => {
  const { task } = await clientProject(String(req.params.taskId), req.user!);
  const b = parse(milestoneBody, req.body);
  if (b.dueDate.getTime() < Date.now()) throw badRequest("The deadline must be in the future");
  const ms = await prisma.taskMilestone.findMany({ where: { taskId: task.id }, orderBy: { order: "asc" } });
  const planned = ms.reduce((n, m) => n + m.amountBdt, 0);
  if (planned + b.amountBdt > task.agreedAmountBdt!) throw new HttpError(422, `Milestones can't add up to more than the agreed ${bdt(task.agreedAmountBdt!)}`, [{ field: "amountBdt", message: `Only ${bdt(task.agreedAmountBdt! - planned)} is left to plan` }]);
  // in an active plan where everything so far is approved, the new milestone starts straight away
  const startNow = task.planStatus === "ACTIVE" && ms.every((m) => m.status === "APPROVED");
  const m = await prisma.taskMilestone.create({
    data: { taskId: task.id, order: ms.length + 1, ...b, description: b.description ?? null, status: startNow ? "IN_PROGRESS" : "PENDING", startedAt: startNow ? new Date() : null },
  });
  await log(task.id, req.user!.id, "MILESTONE_ADDED", `Added milestone ${m.order}: ${m.title} (${bdt(m.amountBdt)})`, m.id);
  if (task.planStatus === "ACTIVE") await notify(task.hiredUserId!, "New milestone added", `"${m.title}" was added to "${task.title}"`);
  ok(res, await workspace(task.id, "CLIENT"), 201);
});

/** Use the suggested plan in one go (draft plans only) */
r.post("/:taskId/milestones/bulk", async (req, res) => {
  const { task } = await clientProject(String(req.params.taskId), req.user!);
  if (task.planStatus !== "DRAFT") throw conflict("The plan is already active — add milestones one by one");
  const { milestones } = parse(z.object({ milestones: z.array(milestoneBody).min(1).max(12) }), req.body);
  const sum = milestones.reduce((n, m) => n + m.amountBdt, 0);
  if (sum > task.agreedAmountBdt!) throw new HttpError(422, `Milestones can't add up to more than the agreed ${bdt(task.agreedAmountBdt!)}`);
  await prisma.$transaction([
    prisma.taskMilestone.deleteMany({ where: { taskId: task.id } }),
    ...milestones.map((m, i) => prisma.taskMilestone.create({ data: { taskId: task.id, order: i + 1, ...m, description: m.description ?? null } })),
  ]);
  await log(task.id, req.user!.id, "PLAN_CREATED", `Planned ${milestones.length} milestones (${bdt(sum)})`);
  ok(res, await workspace(task.id, "CLIENT"), 201);
});

/** Edit a milestone, extend its deadline, or move it up / down */
r.patch("/milestones/:id", async (req, res) => {
  const m = await prisma.taskMilestone.findUnique({ where: { id: String(req.params.id) }, include: { _count: { select: { submissions: true } } } });
  if (!m) throw notFound("Milestone not found");
  const { task } = await clientProject(m.taskId, req.user!);
  const b = parse(milestoneBody.partial().extend({ move: z.enum(["up", "down"]).optional() }), req.body);
  if (m.status === "APPROVED") throw conflict("Approved milestones can't be changed");
  const { move, dueDate, ...fields } = b;
  if (fields.amountBdt !== undefined && fields.amountBdt !== m.amountBdt) {
    if (m._count.submissions > 0) throw conflict("Work was already submitted for this milestone — its amount is locked");
    const others = await prisma.taskMilestone.aggregate({ where: { taskId: task.id, id: { not: m.id } }, _sum: { amountBdt: true } });
    if ((others._sum.amountBdt ?? 0) + fields.amountBdt > task.agreedAmountBdt!) throw new HttpError(422, `Milestones can't add up to more than the agreed ${bdt(task.agreedAmountBdt!)}`);
  }
  if (dueDate && dueDate.getTime() < Date.now()) throw badRequest("The new deadline must be in the future");
  if (move) {
    const other = await prisma.taskMilestone.findFirst({ where: { taskId: task.id, order: move === "up" ? m.order - 1 : m.order + 1 } });
    if (!other) throw badRequest(`It's already the ${move === "up" ? "first" : "last"} milestone`);
    if (m.status !== "PENDING" || other.status !== "PENDING") throw conflict("Only milestones that haven't started can be reordered");
    await prisma.$transaction([
      prisma.taskMilestone.update({ where: { id: other.id }, data: { order: m.order } }),
      prisma.taskMilestone.update({ where: { id: m.id }, data: { order: other.order } }),
    ]);
  }
  await prisma.taskMilestone.update({ where: { id: m.id }, data: { ...fields, ...(dueDate ? { dueDate } : {}) } });
  if (dueDate && dueDate.getTime() !== m.dueDate.getTime()) {
    const msg = `Deadline of "${m.title}" moved to ${dueDate.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`;
    await log(task.id, req.user!.id, "DEADLINE_CHANGED", msg, m.id);
    if (task.planStatus === "ACTIVE") await notify(task.hiredUserId!, "Milestone deadline changed", msg);
  } else if (Object.keys(fields).length) await log(task.id, req.user!.id, "MILESTONE_EDITED", `Edited milestone ${m.order}: ${fields.title ?? m.title}`, m.id);
  ok(res, await workspace(task.id, "CLIENT"));
});

r.delete("/milestones/:id", async (req, res) => {
  const m = await prisma.taskMilestone.findUnique({ where: { id: String(req.params.id) }, include: { _count: { select: { submissions: true } } } });
  if (!m) throw notFound("Milestone not found");
  const { task } = await clientProject(m.taskId, req.user!);
  if (m.status !== "PENDING" || m._count.submissions) throw conflict("Only milestones that haven't started can be deleted");
  await prisma.$transaction([
    prisma.taskMilestone.delete({ where: { id: m.id } }),
    prisma.taskMilestone.updateMany({ where: { taskId: task.id, order: { gt: m.order } }, data: { order: { decrement: 1 } } }),
  ]);
  await log(task.id, req.user!.id, "MILESTONE_REMOVED", `Removed milestone: ${m.title}`);
  ok(res, await workspace(task.id, "CLIENT"));
});

/** Lock the plan and start milestone 1 – the milestones must add up to the agreed amount */
r.post("/:taskId/start", async (req, res) => {
  const { task } = await clientProject(String(req.params.taskId), req.user!);
  if (task.planStatus === "ACTIVE") throw conflict("Work has already started");
  const ms = await prisma.taskMilestone.findMany({ where: { taskId: task.id }, orderBy: { order: "asc" } });
  if (!ms.length) throw new HttpError(422, "Add at least one milestone first");
  const planned = ms.reduce((n, m) => n + m.amountBdt, 0);
  if (planned !== task.agreedAmountBdt) throw new HttpError(422, `The milestones add up to ${bdt(planned)} but the agreed amount is ${bdt(task.agreedAmountBdt!)}`, [{ field: "amountBdt", message: planned < task.agreedAmountBdt! ? `Plan the remaining ${bdt(task.agreedAmountBdt! - planned)}` : "Lower some amounts" }]);
  await prisma.$transaction([
    prisma.task.update({ where: { id: task.id }, data: { planStatus: "ACTIVE", planLockedAt: new Date() } }),
    prisma.taskMilestone.update({ where: { id: ms[0].id }, data: { status: "IN_PROGRESS", startedAt: new Date() } }),
  ]);
  await log(task.id, req.user!.id, "WORK_STARTED", `Plan locked with ${ms.length} milestone${ms.length > 1 ? "s" : ""} · milestone 1 "${ms[0].title}" started`, ms[0].id);
  await notify(task.hiredUserId!, "Work can start 🚀", `"${task.title}": milestone 1 "${ms[0].title}" is due ${ms[0].dueDate.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`);
  ok(res, await workspace(task.id, "CLIENT"));
});

// ───────────────────────── work submission (freelancer) ─────────────────────────

const LOCKED: Record<string, string> = {
  PENDING: "This milestone starts after the previous one is approved",
  SUBMITTED: "Your work is waiting for the client's review",
  APPROVED: "This milestone is already approved",
};

r.post("/milestones/:id/submissions", upload, async (req, res) => {
  const files = req.files as Express.Multer.File[] | undefined;
  try {
    const m = await prisma.taskMilestone.findUnique({ where: { id: String(req.params.id) }, include: { task: true, _count: { select: { submissions: true } } } });
    if (!m) throw notFound("Milestone not found");
    const { role, task } = await projectFor(m.taskId, req.user!);
    if (role !== "FREELANCER") throw forbidden("Only the hired freelancer submits work");
    if (task.planStatus !== "ACTIVE") throw conflict("The client hasn't started the project yet");
    if (LOCKED[m.status]) throw conflict(LOCKED[m.status]);
    const raw = req.body.links;
    const linkList: unknown = typeof raw === "string" ? (raw.trim().startsWith("[") ? JSON.parse(raw) : raw.split(/\s*\n\s*|\s*,\s*/).filter(Boolean)) : raw ?? [];
    const b = parse(z.object({
      message: z.string().trim().min(10, "Describe what you delivered (at least 10 characters)").max(5000),
      links: z.array(z.string().trim().url("Links must be full URLs (https://…)")).max(10).default([]),
    }), { message: req.body.message, links: linkList });
    if (!files?.length && !b.links.length) throw badRequest("Attach at least one file or link with your work");
    const version = m._count.submissions + 1;
    const sub = await prisma.$transaction(async (tx) => {
      const s = await tx.milestoneSubmission.create({
        data: {
          milestoneId: m.id, freelancerId: req.user!.id, version, message: b.message, links: b.links,
          files: { create: (files ?? []).map((f) => ({ name: f.originalname, path: f.path, bytes: f.size, mime: f.mimetype })) },
        },
      });
      await tx.taskMilestone.update({ where: { id: m.id }, data: { status: "SUBMITTED" } });
      return s;
    });
    await log(task.id, req.user!.id, "SUBMITTED", `Submitted ${version > 1 ? `revision v${version}` : "work"} for milestone ${m.order}: ${m.title}${files?.length ? ` · ${files.length} file${files.length > 1 ? "s" : ""}` : ""}`, m.id);
    await notify(task.clientId, "Work submitted for review", `${req.user!.name} submitted ${version > 1 ? `v${version} of ` : ""}"${m.title}" on "${task.title}"`);
    ok(res, { message: version > 1 ? `Revision v${version} submitted` : "Work submitted for review", submissionId: sub.id, project: await workspace(task.id, "FREELANCER") }, 201);
  } catch (e) {
    cleanup(files);
    throw e;
  }
});

// ───────────────────────── review (client) ─────────────────────────

r.post("/submissions/:id/review", async (req, res) => {
  const { decision, feedback } = parse(z.object({ decision: z.enum(["APPROVE", "REQUEST_REVISION"]), feedback: z.string().trim().max(3000).optional() }), req.body);
  const s = await prisma.milestoneSubmission.findUnique({ where: { id: String(req.params.id) }, include: { milestone: true } });
  if (!s) throw notFound("Submission not found");
  const { task } = await clientProject(s.milestone.taskId, req.user!);
  if (s.status !== "PENDING_REVIEW" || s.milestone.status !== "SUBMITTED") throw conflict("This submission was already reviewed");
  const m = s.milestone;

  if (decision === "REQUEST_REVISION") {
    if (!feedback || feedback.length < 5) throw badRequest("Tell the freelancer what to change (feedback)");
    await prisma.$transaction([
      prisma.milestoneSubmission.update({ where: { id: s.id }, data: { status: "REVISION_REQUESTED", feedback, reviewedAt: new Date() } }),
      prisma.taskMilestone.update({ where: { id: m.id }, data: { status: "REVISION_REQUESTED" } }),
    ]);
    await log(task.id, req.user!.id, "REVISION_REQUESTED", `Asked for changes on v${s.version} of "${m.title}"`, m.id);
    await notify(task.hiredUserId!, "Revision requested", `"${m.title}": ${feedback}`);
    return ok(res, { message: "Revision requested", project: await workspace(task.id, "CLIENT") });
  }

  // approve → release this milestone's money, start the next one, or complete the project
  const next = await prisma.taskMilestone.findFirst({ where: { taskId: task.id, order: { gt: m.order }, status: "PENDING" }, orderBy: { order: "asc" } });
  const done = !next && (await prisma.taskMilestone.count({ where: { taskId: task.id, id: { not: m.id }, status: { not: "APPROVED" } } })) === 0;
  await prisma.$transaction([
    prisma.milestoneSubmission.update({ where: { id: s.id }, data: { status: "APPROVED", feedback: feedback || null, reviewedAt: new Date() } }),
    prisma.taskMilestone.update({ where: { id: m.id }, data: { status: "APPROVED", approvedAt: new Date(), releasedBdt: m.amountBdt } }),
    ...(next ? [prisma.taskMilestone.update({ where: { id: next.id }, data: { status: "IN_PROGRESS", startedAt: new Date() } })] : []),
    ...(done ? [prisma.task.update({ where: { id: task.id }, data: { status: "COMPLETED", completedAt: new Date() } })] : []),
  ]);
  await log(task.id, req.user!.id, "APPROVED", `Approved "${m.title}" · ${bdt(m.amountBdt)} released`, m.id);
  await notify(task.hiredUserId!, "Milestone approved 💸", `"${m.title}" was approved and ${bdt(m.amountBdt)} was released to you`);
  if (next) {
    await log(task.id, null, "MILESTONE_STARTED", `Milestone ${next.order} "${next.title}" started`, next.id);
    await notify(task.hiredUserId!, "Next milestone started", `"${next.title}" is due ${next.dueDate.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`);
  }
  if (done) {
    await log(task.id, null, "COMPLETED", `Project completed · ${bdt(task.agreedAmountBdt!)} paid in total`);
    await Promise.all([task.clientId, task.hiredUserId!].map((u) => notify(u, "Project completed 🎉", `"${task.title}" is complete — leave a review for each other`)));
  }
  ok(res, { message: done ? "Approved — the project is complete" : `Approved — ${bdt(m.amountBdt)} released${next ? `, "${next.title}" started` : ""}`, project: await workspace(task.id, "CLIENT") });
});

export default r;
