/**
 * [M1] Member 1 – Amed Rawnak Ishrak Bhuban (22299140)
 * MODULE 3 / FEATURE 1 – Task-Based Hiring Marketplace
 *
 * Clients post tasks with a budget and a deadline. Freelancers apply with a proposal (bid + delivery time).
 * Both sides negotiate the terms with counter-offers; accepting the other side's latest offer hires the
 * freelancer at those terms. The hired task then becomes a project in Member 4's milestone workspace (/api/task-work).
 */
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { badRequest, conflict, forbidden, notFound, parse } from "../lib/errors";
import { ok } from "../lib/http";
import { optionalAuth, requireAuth } from "../middleware/auth";
import { notify } from "../services/notify";
import { assessedSkills, isAssessed } from "./skillAssessments"; // [M4] "✓ Assessed" skills shown on proposals

const r = Router();
export const TASK_CATEGORIES = ["Programming", "Design", "Writing", "Data Science", "Marketing", "Video & Audio", "Business", "Other"] as const;
const bdt = (n: number) => `BDT ${n.toLocaleString("en-US")}`;
const DAY = 86_400_000;
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");

/** Skills a user can offer: profile skills (resume) + skills they teach in Skill Exchange */
async function skillsOf(userId: string) {
  const [u, teach] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { skills: true } }),
    prisma.exchangeSkill.findMany({ where: { userId, type: "TEACH" }, select: { name: true } }),
  ]);
  return [...new Set([...(u?.skills ?? []), ...teach.map((t) => t.name)])];
}
/** % of the task's skills the freelancer has */
function skillMatch(taskSkills: string[], mine: string[]) {
  if (!taskSkills.length) return { percent: 0, matched: [] as string[] };
  const have = new Set(mine.map(norm));
  const matched = taskSkills.filter((s) => have.has(norm(s)) || [...have].some((h) => h.length > 2 && (norm(s).includes(h) || h.includes(norm(s)))));
  return { percent: Math.round((matched.length / taskSkills.length) * 100), matched };
}

const cardInclude = {
  client: { select: { id: true, name: true, isVerified: true, ratingAvg: true, ratingCount: true } },
  _count: { select: { applications: { where: { status: { in: ["PENDING", "NEGOTIATING", "HIRED"] as ("PENDING" | "NEGOTIATING" | "HIRED")[] } } } } },
};
type CardTask = {
  id: string; clientId: string; title: string; description: string; category: string; skills: string[]; budgetBdt: number; deadline: Date; status: string; createdAt: Date;
  hiredUserId: string | null; agreedAmountBdt: number | null; client: { id: string; name: string; isVerified: boolean; ratingAvg: number; ratingCount: number }; _count: { applications: number };
};
function card(t: CardTask, me?: { id: string; skills?: string[]; application?: { id: string; status: string } | null }) {
  return {
    id: t.id, title: t.title, category: t.category, skills: t.skills, budgetBdt: t.budgetBdt, deadline: t.deadline, status: t.status, createdAt: t.createdAt,
    preview: t.description.length > 180 ? `${t.description.slice(0, 177)}…` : t.description,
    daysLeft: Math.ceil((t.deadline.getTime() - Date.now()) / DAY), client: t.client, proposals: t._count.applications,
    isMine: me?.id === t.clientId, myApplication: me?.application ?? null,
    match: me?.skills ? skillMatch(t.skills, me.skills) : null,
    hired: t.hiredUserId ? { amountBdt: t.agreedAmountBdt } : null,
  };
}
/** whose move it is in a negotiation */
function turn(offers: { fromUserId: string; status: string }[], clientId: string) {
  const open = [...offers].reverse().find((o) => o.status === "OPEN");
  if (!open) return null;
  return open.fromUserId === clientId ? "FREELANCER" : "CLIENT";
}

// ───────────────────────── browse (public) ─────────────────────────

r.get("/categories", async (_req, res) => {
  const g = await prisma.task.groupBy({ by: ["category"], where: { status: "OPEN" }, _count: true });
  ok(res, TASK_CATEGORIES.map((name) => ({ name, count: g.find((x) => x.category === name)?._count ?? 0 })));
});

/** Search & filter open tasks */
r.get("/", optionalAuth, async (req, res) => {
  const q = parse(z.object({
    search: z.string().trim().max(100).optional(),
    category: z.string().trim().optional(),
    skill: z.string().trim().max(50).optional(),
    minBudget: z.coerce.number().int().min(0).optional(),
    maxBudget: z.coerce.number().int().min(0).optional(),
    sort: z.enum(["newest", "budget_high", "budget_low", "deadline", "best_match"]).default("newest"),
  }), req.query);
  const where = {
    status: "OPEN" as const,
    deadline: { gt: new Date() },
    ...(q.category && q.category !== "All" ? { category: q.category } : {}),
    ...(q.skill ? { skills: { has: q.skill } } : {}),
    ...(q.minBudget !== undefined || q.maxBudget !== undefined ? { budgetBdt: { ...(q.minBudget !== undefined ? { gte: q.minBudget } : {}), ...(q.maxBudget !== undefined ? { lte: q.maxBudget } : {}) } } : {}),
    ...(q.search ? { OR: [
      { title: { contains: q.search, mode: "insensitive" as const } },
      { description: { contains: q.search, mode: "insensitive" as const } },
      { skills: { hasSome: [q.search] } },
    ] } : {}),
  };
  const orderBy = { newest: { createdAt: "desc" as const }, budget_high: { budgetBdt: "desc" as const }, budget_low: { budgetBdt: "asc" as const }, deadline: { deadline: "asc" as const }, best_match: { createdAt: "desc" as const } }[q.sort];
  const tasks = await prisma.task.findMany({ where, orderBy, include: cardInclude });
  const me = req.user;
  const [mySkills, myApps] = me
    ? await Promise.all([skillsOf(me.id), prisma.taskApplication.findMany({ where: { freelancerId: me.id, taskId: { in: tasks.map((t) => t.id) } }, select: { id: true, taskId: true, status: true } })])
    : [undefined, []];
  let out = tasks.map((t) => card(t, me ? { id: me.id, skills: mySkills, application: myApps.find((a) => a.taskId === t.id) ?? null } : undefined));
  if (q.sort === "best_match" && me) out = out.sort((a, b) => (b.match?.percent ?? 0) - (a.match?.percent ?? 0));
  ok(res, { count: out.length, tasks: out });
});

// ───────────────────────── my tasks ─────────────────────────

r.get("/mine", requireAuth, async (req, res) => {
  const me = req.user!.id;
  const [posted, applied] = await Promise.all([
    prisma.task.findMany({
      where: { clientId: me }, orderBy: { createdAt: "desc" },
      include: { ...cardInclude, hiredUser: { select: { id: true, name: true } }, applications: { select: { status: true, offers: { select: { fromUserId: true, status: true }, orderBy: { createdAt: "asc" } } } } },
    }),
    prisma.taskApplication.findMany({
      where: { freelancerId: me }, orderBy: { updatedAt: "desc" },
      include: { task: { include: cardInclude }, offers: { orderBy: { createdAt: "asc" } } },
    }),
  ]);
  ok(res, {
    posted: posted.map((t) => ({
      ...card(t, { id: me }), hiredUser: t.hiredUser, planStatus: t.planStatus,
      waitingForYou: t.applications.filter((a) => (a.status === "PENDING" || a.status === "NEGOTIATING") && turn(a.offers, me) === "CLIENT").length,
    })),
    applied: applied.map((a) => {
      const open = [...a.offers].reverse().find((o) => o.status === "OPEN");
      return {
        id: a.id, status: a.status, bidBdt: a.bidBdt, deliveryDays: a.deliveryDays, createdAt: a.createdAt, rejectReason: a.rejectReason,
        task: card(a.task, { id: me }), latestOffer: open ? { amountBdt: open.amountBdt, deliveryDays: open.deliveryDays, fromClient: open.fromUserId === a.task.clientId } : null,
        yourTurn: (a.status === "PENDING" || a.status === "NEGOTIATING") && turn(a.offers, a.task.clientId) === "FREELANCER",
      };
    }),
  });
});

// ───────────────────────── post / edit / cancel (client) ─────────────────────────

const taskBody = z.object({
  title: z.string().trim().min(8, "Give the task a clear title (8+ characters)").max(120),
  description: z.string().trim().min(30, "Describe the task in at least 30 characters").max(5000),
  category: z.enum(TASK_CATEGORIES),
  skills: z.array(z.string().trim().min(1).max(40)).min(1, "Add at least one skill").max(10),
  budgetBdt: z.number().int().min(500, "Budget must be at least BDT 500").max(10_000_000),
  deadline: z.coerce.date(),
});
const checkDeadline = (d: Date) => {
  if (d.getTime() < Date.now() + DAY / 2) throw badRequest("The deadline must be at least a day from now");
  if (d.getTime() > Date.now() + 366 * DAY) throw badRequest("The deadline must be within a year");
};

r.post("/", requireAuth, async (req, res) => {
  if (req.user!.role === "ADMIN") throw forbidden("Admins can't post tasks");
  const b = parse(taskBody, req.body);
  checkDeadline(b.deadline);
  const t = await prisma.task.create({ data: { ...b, skills: [...new Set(b.skills)], clientId: req.user!.id } });
  ok(res, { message: "Task posted", task: t }, 201);
});

async function myOpenTask(id: string, userId: string) {
  const t = await prisma.task.findUnique({ where: { id } });
  if (!t) throw notFound("Task not found");
  if (t.clientId !== userId) throw forbidden("Only the client who posted the task can do this");
  if (t.status !== "OPEN") throw conflict(`The task is ${t.status.toLowerCase().replace("_", " ")} — it can't be changed`);
  return t;
}

r.patch("/:id", requireAuth, async (req, res) => {
  const t = await myOpenTask(String(req.params.id), req.user!.id);
  const b = parse(taskBody.partial(), req.body);
  if (b.deadline) checkDeadline(b.deadline);
  ok(res, await prisma.task.update({ where: { id: t.id }, data: { ...b, ...(b.skills ? { skills: [...new Set(b.skills)] } : {}) } }));
});

r.post("/:id/cancel", requireAuth, async (req, res) => {
  const t = await myOpenTask(String(req.params.id), req.user!.id);
  const open = await prisma.taskApplication.findMany({ where: { taskId: t.id, status: { in: ["PENDING", "NEGOTIATING"] } }, select: { id: true, freelancerId: true } });
  await prisma.$transaction([
    prisma.task.update({ where: { id: t.id }, data: { status: "CANCELLED" } }),
    prisma.taskApplication.updateMany({ where: { id: { in: open.map((a) => a.id) } }, data: { status: "REJECTED", rejectReason: "The client cancelled the task" } }),
    prisma.taskOffer.updateMany({ where: { applicationId: { in: open.map((a) => a.id) }, status: "OPEN" }, data: { status: "DECLINED" } }),
  ]);
  await Promise.all(open.map((a) => notify(a.freelancerId, "Task cancelled", `"${t.title}" was cancelled by the client`)));
  ok(res, { message: "Task cancelled", status: "CANCELLED" });
});

// ───────────────────────── apply / withdraw (freelancer) ─────────────────────────

r.post("/:id/applications", requireAuth, async (req, res) => {
  const b = parse(z.object({
    coverLetter: z.string().trim().min(30, "Tell the client why you're a good fit (30+ characters)").max(3000),
    bidBdt: z.number().int().min(100).max(10_000_000),
    deliveryDays: z.number().int().min(1).max(365),
  }), req.body);
  const t = await prisma.task.findUnique({ where: { id: String(req.params.id) } });
  if (!t) throw notFound("Task not found");
  if (t.clientId === req.user!.id) throw badRequest("You can't apply to your own task");
  if (req.user!.role === "ADMIN") throw forbidden("Admins can't apply to tasks");
  if (t.status !== "OPEN" || t.deadline < new Date()) throw conflict("This task is no longer taking proposals");
  if (await prisma.taskApplication.findUnique({ where: { taskId_freelancerId: { taskId: t.id, freelancerId: req.user!.id } } })) throw conflict("You already sent a proposal for this task");
  const a = await prisma.taskApplication.create({
    data: { taskId: t.id, freelancerId: req.user!.id, ...b, offers: { create: { fromUserId: req.user!.id, amountBdt: b.bidBdt, deliveryDays: b.deliveryDays, message: "My proposal" } } },
    include: { offers: true },
  });
  await notify(t.clientId, "New proposal", `${req.user!.name} applied to "${t.title}" (${bdt(b.bidBdt)}, ${b.deliveryDays} days)`);
  ok(res, { message: "Proposal sent", application: a }, 201);
});

async function applicationFor(id: string) {
  const a = await prisma.taskApplication.findUnique({ where: { id }, include: { task: true } });
  if (!a) throw notFound("Proposal not found");
  return a;
}
const activeApp = (a: { status: string; task: { status: string } }) => {
  if (a.task.status !== "OPEN") throw conflict("The task is no longer open");
  if (a.status !== "PENDING" && a.status !== "NEGOTIATING") throw conflict(`This proposal is ${a.status.toLowerCase()}`);
};

r.post("/applications/:id/withdraw", requireAuth, async (req, res) => {
  const a = await applicationFor(String(req.params.id));
  if (a.freelancerId !== req.user!.id) throw forbidden("Only the freelancer can withdraw their proposal");
  activeApp(a);
  await prisma.$transaction([
    prisma.taskApplication.update({ where: { id: a.id }, data: { status: "WITHDRAWN" } }),
    prisma.taskOffer.updateMany({ where: { applicationId: a.id, status: "OPEN" }, data: { status: "DECLINED" } }),
  ]);
  await notify(a.task.clientId, "Proposal withdrawn", `${req.user!.name} withdrew from "${a.task.title}"`);
  ok(res, { message: "Proposal withdrawn", status: "WITHDRAWN" });
});

r.post("/applications/:id/reject", requireAuth, async (req, res) => {
  const { reason } = parse(z.object({ reason: z.string().trim().max(300).optional() }), req.body ?? {});
  const a = await applicationFor(String(req.params.id));
  if (a.task.clientId !== req.user!.id) throw forbidden("Only the client can decline proposals");
  activeApp(a);
  await prisma.$transaction([
    prisma.taskApplication.update({ where: { id: a.id }, data: { status: "REJECTED", rejectReason: reason || null } }),
    prisma.taskOffer.updateMany({ where: { applicationId: a.id, status: "OPEN" }, data: { status: "DECLINED" } }),
  ]);
  await notify(a.freelancerId, "Proposal declined", `Your proposal for "${a.task.title}" was declined${reason ? `: ${reason}` : ""}`);
  ok(res, { message: "Proposal declined", status: "REJECTED" });
});

// ───────────────────────── negotiation ─────────────────────────

/** Counter-offer (client or the freelancer). Replaces the previous open offer. */
r.post("/applications/:id/offers", requireAuth, async (req, res) => {
  const b = parse(z.object({
    amountBdt: z.number().int().min(100).max(10_000_000),
    deliveryDays: z.number().int().min(1).max(365),
    message: z.string().trim().max(1000).optional(),
  }), req.body);
  const a = await applicationFor(String(req.params.id));
  const isClient = a.task.clientId === req.user!.id, isFreelancer = a.freelancerId === req.user!.id;
  if (!isClient && !isFreelancer) throw forbidden("Only the client and this freelancer can negotiate");
  activeApp(a);
  const open = await prisma.taskOffer.findFirst({ where: { applicationId: a.id, status: "OPEN" }, orderBy: { createdAt: "desc" } });
  // (sending a new offer while your own is still open simply replaces it)
  if (open && open.amountBdt === b.amountBdt && open.deliveryDays === b.deliveryDays) throw badRequest("That's the same as the current offer — accept it instead");
  const offer = await prisma.$transaction(async (tx) => {
    await tx.taskOffer.updateMany({ where: { applicationId: a.id, status: "OPEN" }, data: { status: "SUPERSEDED" } });
    await tx.taskApplication.update({ where: { id: a.id }, data: { status: "NEGOTIATING" } });
    return tx.taskOffer.create({ data: { applicationId: a.id, fromUserId: req.user!.id, ...b } });
  });
  await notify(isClient ? a.freelancerId : a.task.clientId, "New counter-offer", `${req.user!.name} proposed ${bdt(b.amountBdt)} in ${b.deliveryDays} days for "${a.task.title}"`);
  ok(res, { message: "Counter-offer sent", offer }, 201);
});

async function openOffer(id: string, userId: string) {
  const o = await prisma.taskOffer.findUnique({ where: { id }, include: { application: { include: { task: true, freelancer: { select: { id: true, name: true } } } } } });
  if (!o) throw notFound("Offer not found");
  const a = o.application;
  if (a.task.clientId !== userId && a.freelancerId !== userId) throw forbidden("Only the client and this freelancer can answer offers");
  if (o.fromUserId === userId) throw badRequest("You can't accept or decline your own offer — wait for the other side");
  if (o.status !== "OPEN") throw conflict(`This offer was already ${o.status.toLowerCase()}`);
  activeApp(a);
  return o;
}

r.post("/offers/:id/decline", requireAuth, async (req, res) => {
  const o = await openOffer(String(req.params.id), req.user!.id);
  await prisma.taskOffer.update({ where: { id: o.id }, data: { status: "DECLINED" } });
  await notify(o.fromUserId, "Offer declined", `Your offer of ${bdt(o.amountBdt)} for "${o.application.task.title}" was declined`);
  ok(res, { message: "Offer declined — send a counter-offer to keep negotiating" });
});

/** Accept the other side's offer → the freelancer is hired at these terms */
r.post("/offers/:id/accept", requireAuth, async (req, res) => {
  const o = await openOffer(String(req.params.id), req.user!.id);
  const a = o.application, t = a.task;
  const others = await prisma.taskApplication.findMany({ where: { taskId: t.id, id: { not: a.id }, status: { in: ["PENDING", "NEGOTIATING"] } }, select: { id: true, freelancerId: true } });
  const hiredAt = new Date();
  await prisma.$transaction(async (tx) => {
      // guard against two accepts at once: only an OPEN task can be hired
      const updated = await tx.task.updateMany({ where: { id: t.id, status: "OPEN" }, data: { status: "IN_PROGRESS", hiredUserId: a.freelancerId, agreedAmountBdt: o.amountBdt, hiredAt, planStatus: "DRAFT" } });
      if (updated.count !== 1) throw conflict("Someone was already hired for this task");
      await tx.taskOffer.update({ where: { id: o.id }, data: { status: "ACCEPTED" } });
      await tx.taskApplication.update({ where: { id: a.id }, data: { status: "HIRED" } });
      await tx.taskApplication.updateMany({ where: { id: { in: others.map((x) => x.id) } }, data: { status: "REJECTED", rejectReason: "Another freelancer was hired" } });
      await tx.taskOffer.updateMany({ where: { applicationId: { in: others.map((x) => x.id) }, status: "OPEN" }, data: { status: "DECLINED" } });
      // [M4] start the project's activity feed in the milestone workspace
      await tx.taskActivity.create({ data: { taskId: t.id, actorId: t.clientId, type: "HIRED", message: `Hired ${a.freelancer.name} for ${bdt(o.amountBdt)} (${o.deliveryDays} days)` } });
  });
  await notify(a.freelancerId, "You're hired! 🎉", `"${t.title}" – ${bdt(o.amountBdt)}, ${o.deliveryDays} days. The client will now plan the milestones.`);
  if (req.user!.id === a.freelancerId) await notify(t.clientId, "Offer accepted", `${a.freelancer.name} accepted ${bdt(o.amountBdt)} for "${t.title}" — plan the milestones next`);
  await Promise.all(others.map((x) => notify(x.freelancerId, "Proposal not selected", `Another freelancer was hired for "${t.title}"`)));
  ok(res, { message: `Hired ${a.freelancer.name} for ${bdt(o.amountBdt)}`, taskId: t.id, projectUrl: `/projects/${t.id}`, agreedAmountBdt: o.amountBdt });
});

// ───────────────────────── task detail (keep last: "/:id") ─────────────────────────

r.get("/:id", optionalAuth, async (req, res) => {
  const t = await prisma.task.findUnique({
    where: { id: String(req.params.id) },
    include: { ...cardInclude, hiredUser: { select: { id: true, name: true, headline: true } } },
  });
  if (!t) throw notFound("Task not found");
  const me = req.user;
  const isClient = me?.id === t.clientId;
  if (t.status === "CANCELLED" && !isClient) throw notFound("Task not found");
  const appInclude = {
    freelancer: { select: { id: true, name: true, headline: true, isVerified: true, ratingAvg: true, ratingCount: true, role: true } },
    offers: { orderBy: { createdAt: "asc" as const }, include: { fromUser: { select: { id: true, name: true } } } },
  };
  const view = (a: { id: string; status: string; coverLetter: string; bidBdt: number; deliveryDays: number; createdAt: Date; rejectReason: string | null; offers: { fromUserId: string; status: string }[] }) => ({
    ...a, turn: a.status === "PENDING" || a.status === "NEGOTIATING" ? turn(a.offers, t.clientId) : null,
  });
  let applications = null, myApplication = null;
  if (isClient) {
    const apps = await prisma.taskApplication.findMany({ where: { taskId: t.id, status: { not: "WITHDRAWN" } }, orderBy: { createdAt: "asc" }, include: appInclude });
    applications = await Promise.all(apps.map(async (a) => {
      const [skills, passed, done] = await Promise.all([
        skillsOf(a.freelancerId), assessedSkills(a.freelancerId),
        prisma.task.count({ where: { hiredUserId: a.freelancerId, status: "COMPLETED" } }),
      ]);
      const m = skillMatch(t.skills, skills);
      return { ...view(a), match: m, assessed: m.matched.filter((s) => isAssessed(s, passed)), completedProjects: done };
    }));
  } else if (me) {
    const a = await prisma.taskApplication.findUnique({ where: { taskId_freelancerId: { taskId: t.id, freelancerId: me.id } }, include: appInclude });
    myApplication = a ? view(a) : null;
  }
  const mySkills = me && !isClient ? await skillsOf(me.id) : null;
  ok(res, {
    ...card(t, me ? { id: me.id, skills: mySkills ?? undefined, application: myApplication ? { id: myApplication.id, status: myApplication.status } : null } : undefined),
    description: t.description, isMine: isClient,
    hiredUser: t.hiredUser, agreedAmountBdt: t.agreedAmountBdt, hiredAt: t.hiredAt,
    canApply: !!me && !isClient && !myApplication && t.status === "OPEN" && t.deadline > new Date() && me.role !== "ADMIN",
    projectUrl: t.hiredUserId && (isClient || me?.id === t.hiredUserId) ? `/projects/${t.id}` : null,
    applications, myApplication,
  });
});

export default r;
