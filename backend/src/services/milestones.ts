/**
 * [M4] Member 4 – Md. Abdullah (22299119)
 * MODULE 3 / FEATURE 4 – Task Milestone & Work Submission Management: shared helpers
 * (who may open a project, the workspace view, totals, deadlines, the activity log and plan suggestions).
 */
import { prisma } from "../lib/prisma";
import { forbidden, notFound, conflict } from "../lib/errors";
import type { MilestoneStatus } from "../generated/prisma/client";

export type ProjectRole = "CLIENT" | "FREELANCER" | "ADMIN";
const DAY = 86_400_000;

/** A hired task, and the signed-in user's role in it (client, hired freelancer or admin) */
export async function projectFor(taskId: string, user: { id: string; role: string }) {
  const task = await prisma.task.findUnique({ where: { id: taskId } });
  if (!task) throw notFound("Project not found");
  const role: ProjectRole | null = task.clientId === user.id ? "CLIENT" : task.hiredUserId === user.id ? "FREELANCER" : user.role === "ADMIN" ? "ADMIN" : null;
  if (!role) throw forbidden("Only the client and the hired freelancer can open this project");
  if (!task.hiredUserId || task.agreedAmountBdt == null) throw conflict("Nobody has been hired for this task yet");
  return { task, role };
}

export const isOverdue = (m: { dueDate: Date; status: MilestoneStatus }) => m.status !== "APPROVED" && m.dueDate.getTime() < Date.now();
export const daysLeft = (d: Date) => Math.ceil((d.getTime() - Date.now()) / DAY);

export function log(taskId: string, actorId: string | null, type: string, message: string, milestoneId?: string) {
  return prisma.taskActivity.create({ data: { taskId, actorId, type, message, milestoneId } });
}

/** Money and progress of a project's milestone plan */
export function totals(agreed: number, ms: { amountBdt: number; status: MilestoneStatus; releasedBdt: number }[]) {
  const planned = ms.reduce((n, m) => n + m.amountBdt, 0);
  const released = ms.reduce((n, m) => n + m.releasedBdt, 0);
  const approved = ms.filter((m) => m.status === "APPROVED").length;
  return {
    agreedBdt: agreed, plannedBdt: planned, unplannedBdt: agreed - planned, releasedBdt: released, inEscrowBdt: agreed - released,
    approved, total: ms.length, percent: ms.length ? Math.round((approved / ms.length) * 100) : 0,
  };
}

/** Full workspace of one hired project */
export async function workspace(taskId: string, role: ProjectRole) {
  const t = await prisma.task.findUniqueOrThrow({
    where: { id: taskId },
    include: {
      client: { select: { id: true, name: true, headline: true, isVerified: true } },
      hiredUser: { select: { id: true, name: true, headline: true, isVerified: true, ratingAvg: true } },
      milestones: {
        orderBy: { order: "asc" },
        include: { submissions: { orderBy: { version: "desc" }, include: { files: { select: { id: true, name: true, bytes: true, mime: true } } } } },
      },
      activities: { orderBy: { createdAt: "desc" }, take: 60, include: { actor: { select: { id: true, name: true } } } },
    },
  });
  const sum = totals(t.agreedAmountBdt ?? 0, t.milestones);
  const next = t.milestones.find((m) => m.status !== "APPROVED");
  return {
    me: role,
    task: {
      id: t.id, title: t.title, description: t.description, category: t.category, skills: t.skills, budgetBdt: t.budgetBdt,
      agreedAmountBdt: t.agreedAmountBdt, deadline: t.deadline, status: t.status, planStatus: t.planStatus, hiredAt: t.hiredAt, completedAt: t.completedAt,
    },
    client: t.client, freelancer: t.hiredUser,
    milestones: t.milestones.map((m) => ({
      id: m.id, order: m.order, title: m.title, description: m.description, deliverables: m.deliverables, amountBdt: m.amountBdt,
      dueDate: m.dueDate, status: m.status, startedAt: m.startedAt, approvedAt: m.approvedAt, releasedBdt: m.releasedBdt,
      overdue: isOverdue(m), daysLeft: daysLeft(m.dueDate), revisions: m.submissions.filter((s) => s.status === "REVISION_REQUESTED").length,
      submissions: m.submissions.map((s) => ({
        id: s.id, version: s.version, message: s.message, links: s.links, status: s.status, feedback: s.feedback, reviewedAt: s.reviewedAt, createdAt: s.createdAt, files: s.files,
      })),
    })),
    totals: sum,
    nextDeadline: next ? { milestoneId: next.id, title: next.title, dueDate: next.dueDate, overdue: isOverdue(next), daysLeft: daysLeft(next.dueDate) } : null,
    activity: t.activities.map((a) => ({ id: a.id, type: a.type, message: a.message, milestoneId: a.milestoneId, createdAt: a.createdAt, actor: a.actor })),
  };
}

/** What the signed-in user should do next in a project (shown on the project list) */
export function actionFor(role: ProjectRole, planStatus: string, status: string, ms: { status: MilestoneStatus }[]) {
  if (status === "COMPLETED") return null;
  if (planStatus === "DRAFT") return role === "CLIENT" ? "Plan milestones" : "Waiting for the client's plan";
  if (role === "CLIENT" && ms.some((m) => m.status === "SUBMITTED")) return "Review submitted work";
  if (role === "FREELANCER" && ms.some((m) => m.status === "REVISION_REQUESTED")) return "Revision requested";
  if (role === "FREELANCER" && ms.some((m) => m.status === "IN_PROGRESS")) return "Submit work";
  if (role === "FREELANCER" && ms.some((m) => m.status === "SUBMITTED")) return "Waiting for review";
  return null;
}

// ───────────────────────── plan suggestion ─────────────────────────

const TEMPLATES: { match: RegExp; phases: [string, number, string[]][] }[] = [
  { match: /web|app|frontend|backend|next|react|node|api|software|programming|develop|dashboard|website/i, phases: [
    ["Wireframes & project setup", 0.15, ["Wireframes for the main screens", "Repository and project setup"]],
    ["Frontend pages", 0.35, ["Responsive pages built from the wireframes", "Link to a preview deployment"]],
    ["Backend & integration", 0.3, ["API endpoints connected to the database", "Frontend wired to the API"]],
    ["Testing & handover", 0.2, ["Bug fixes from the client's testing", "Source code + short handover guide"]],
  ] },
  { match: /design|logo|brand|ui|ux|figma|illustrat|graphic/i, phases: [
    ["Research & first concepts", 0.3, ["Mood board", "2–3 first concepts"]],
    ["Refined design", 0.4, ["Chosen concept refined with feedback", "Colour and type choices"]],
    ["Final files", 0.3, ["Final files (PNG, SVG, PDF)", "Short usage guide"]],
  ] },
  { match: /writ|blog|article|content|copy|translat|edit/i, phases: [
    ["Outline & samples", 0.25, ["Topic outline", "One sample piece for approval"]],
    ["First drafts", 0.45, ["All drafts delivered", "Sources listed"]],
    ["Final edits", 0.3, ["Edited final versions", "SEO titles and summaries"]],
  ] },
  { match: /data|analysis|excel|python|machine|ml|report|research/i, phases: [
    ["Data collection & cleaning", 0.3, ["Cleaned dataset", "Notes on the data"]],
    ["Analysis", 0.4, ["Analysis notebook / workbook", "Charts of the key results"]],
    ["Report", 0.3, ["Final report", "Short presentation of findings"]],
  ] },
];

/** Splits the agreed amount and the time until the task deadline into sensible milestones (client can edit before saving) */
export function suggestPlan(t: { title: string; description: string; category: string; agreedAmountBdt: number; deadline: Date }) {
  const text = `${t.category} ${t.title} ${t.description}`;
  const phases = TEMPLATES.find((x) => x.match.test(text))?.phases ?? [
    ["Kick-off & first draft", 0.3, ["Agreed scope written down", "First draft"]],
    ["Main work", 0.45, ["Main deliverable"]],
    ["Final delivery", 0.25, ["Final files", "Changes from the client's feedback"]],
  ] as [string, number, string[]][];
  const start = Date.now();
  const end = Math.max(t.deadline.getTime(), start + phases.length * 2 * DAY);
  let used = 0, timeAcc = 0;
  return phases.map(([title, weight, deliverables], i) => {
    const last = i === phases.length - 1;
    const amount = last ? t.agreedAmountBdt - used : Math.round((t.agreedAmountBdt * weight) / 100) * 100;
    used += amount;
    timeAcc += weight;
    const due = new Date(last ? end : start + (end - start) * timeAcc);
    due.setHours(18, 0, 0, 0);
    return { title, deliverables, amountBdt: amount, dueDate: due.toISOString() };
  });
}
