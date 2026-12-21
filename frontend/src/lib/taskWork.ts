// [M4] Member 4 – Md. Abdullah (22299119)
// MODULE 3 / FEATURE 4 – Task Milestone & Work Submission Management: types + helpers

export type MilestoneStatus = "PENDING" | "IN_PROGRESS" | "SUBMITTED" | "REVISION_REQUESTED" | "APPROVED";
export type ProjectRole = "CLIENT" | "FREELANCER" | "ADMIN";

export interface Totals { agreedBdt: number; plannedBdt: number; unplannedBdt: number; releasedBdt: number; inEscrowBdt: number; approved: number; total: number; percent: number }
interface Person { id: string; name: string; headline?: string | null; isVerified?: boolean; ratingAvg?: number }

export interface ProjectRow {
  id: string; title: string; category: string; status: "IN_PROGRESS" | "COMPLETED" | "CANCELLED" | "OPEN"; planStatus: "DRAFT" | "ACTIVE";
  deadline: string; updatedAt: string; myRole: "CLIENT" | "FREELANCER"; client: Person; freelancer: Person | null; totals: Totals;
  current: { id: string; title: string; status: MilestoneStatus; dueDate: string; overdue: boolean; daysLeft: number } | null;
  action: string | null;
}

export interface SubmissionT {
  id: string; version: number; message: string; links: string[]; status: "PENDING_REVIEW" | "REVISION_REQUESTED" | "APPROVED";
  feedback: string | null; reviewedAt: string | null; createdAt: string; files: { id: string; name: string; bytes: number; mime: string }[];
}
export interface MilestoneT {
  id: string; order: number; title: string; description: string | null; deliverables: string[]; amountBdt: number; dueDate: string;
  status: MilestoneStatus; startedAt: string | null; approvedAt: string | null; releasedBdt: number; overdue: boolean; daysLeft: number; revisions: number;
  submissions: SubmissionT[];
}
export interface Workspace {
  me: ProjectRole;
  task: { id: string; title: string; description: string; category: string; skills: string[]; budgetBdt: number; agreedAmountBdt: number; deadline: string; status: ProjectRow["status"]; planStatus: "DRAFT" | "ACTIVE"; hiredAt: string; completedAt: string | null };
  client: Person; freelancer: Person;
  milestones: MilestoneT[];
  totals: Totals;
  nextDeadline: { milestoneId: string; title: string; dueDate: string; overdue: boolean; daysLeft: number } | null;
  activity: { id: string; type: string; message: string; milestoneId: string | null; createdAt: string; actor: { id: string; name: string } | null }[];
}
export interface MilestoneDraft { title: string; description?: string | null; deliverables: string[]; amountBdt: number; dueDate: string }

export const STATUS: Record<MilestoneStatus, { label: string; tone: "neutral" | "primary" | "info" | "warning" | "success" }> = {
  PENDING: { label: "Not started", tone: "neutral" },
  IN_PROGRESS: { label: "In progress", tone: "primary" },
  SUBMITTED: { label: "Awaiting review", tone: "info" },
  REVISION_REQUESTED: { label: "Revision requested", tone: "warning" },
  APPROVED: { label: "Approved", tone: "success" },
};

export const bdt = (n: number) => `BDT ${n.toLocaleString("en-US")}`;
export const fmtDate = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
export const fmtDateTime = (d: string) => new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
export function dueText(daysLeft: number, overdue: boolean) {
  if (overdue) return `${-daysLeft || 1} day${Math.abs(daysLeft) === 1 || daysLeft === 0 ? "" : "s"} overdue`;
  if (daysLeft <= 0) return "due today";
  if (daysLeft === 1) return "due tomorrow";
  return `due in ${daysLeft} days`;
}
export function ago(d: string) {
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  const days = Math.floor(s / 86400);
  return days === 1 ? "yesterday" : `${days} days ago`;
}
/** value for <input type="date"> */
export const dateInput = (d: string | Date) => { const x = new Date(d); return new Date(x.getTime() - x.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
/** a picked date → 6 pm local time that day */
export const endOfDay = (v: string) => { const d = new Date(`${v}T18:00:00`); return d.toISOString(); };
