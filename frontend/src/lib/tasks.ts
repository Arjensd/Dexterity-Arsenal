// [M1] Member 1 – Amed Rawnak Ishrak Bhuban (22299140)
// MODULE 3 / FEATURE 1 – Task-Based Hiring Marketplace: types + helpers

export const TASK_CATEGORIES = ["Programming", "Design", "Writing", "Data Science", "Marketing", "Video & Audio", "Business", "Other"] as const;
export type AppStatus = "PENDING" | "NEGOTIATING" | "HIRED" | "REJECTED" | "WITHDRAWN";

export interface TaskCard {
  id: string; title: string; category: string; skills: string[]; budgetBdt: number; deadline: string; status: "OPEN" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
  createdAt: string; preview: string; daysLeft: number; proposals: number; isMine: boolean;
  client: { id: string; name: string; isVerified: boolean; ratingAvg: number; ratingCount: number };
  myApplication: { id: string; status: AppStatus } | null;
  match: { percent: number; matched: string[] } | null;
  hired: { amountBdt: number | null } | null;
}
export interface Offer { id: string; fromUserId: string; amountBdt: number; deliveryDays: number; message: string | null; status: "OPEN" | "ACCEPTED" | "DECLINED" | "SUPERSEDED"; createdAt: string; fromUser: { id: string; name: string } }
export interface Proposal {
  id: string; status: AppStatus; coverLetter: string; bidBdt: number; deliveryDays: number; createdAt: string; rejectReason: string | null;
  turn: "CLIENT" | "FREELANCER" | null; offers: Offer[];
  freelancer: { id: string; name: string; headline: string | null; isVerified: boolean; ratingAvg: number; ratingCount: number; role: string };
  match?: { percent: number; matched: string[] }; assessed?: string[]; completedProjects?: number;
}
export interface TaskDetail extends TaskCard {
  description: string; hiredUser: { id: string; name: string; headline: string | null } | null; agreedAmountBdt: number | null; hiredAt: string | null;
  canApply: boolean; projectUrl: string | null; applications: Proposal[] | null; myApplication: (Proposal & { id: string; status: AppStatus }) | null;
}
export interface MyTasks {
  posted: (TaskCard & { hiredUser: { id: string; name: string } | null; planStatus: string; waitingForYou: number })[];
  applied: { id: string; status: AppStatus; bidBdt: number; deliveryDays: number; createdAt: string; rejectReason: string | null; task: TaskCard; latestOffer: { amountBdt: number; deliveryDays: number; fromClient: boolean } | null; yourTurn: boolean }[];
}

export const APP_STATUS: Record<AppStatus, { label: string; tone: "neutral" | "primary" | "info" | "warning" | "success" | "danger" }> = {
  PENDING: { label: "Proposal sent", tone: "info" },
  NEGOTIATING: { label: "Negotiating", tone: "warning" },
  HIRED: { label: "Hired", tone: "success" },
  REJECTED: { label: "Not selected", tone: "danger" },
  WITHDRAWN: { label: "Withdrawn", tone: "neutral" },
};
export const bdt = (n: number) => `BDT ${n.toLocaleString("en-US")}`;
export const ago = (d: string) => {
  const days = Math.floor((Date.now() - new Date(d).getTime()) / 864e5);
  return days <= 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`;
};
export const daysLeftText = (n: number) => (n <= 0 ? "due today" : n === 1 ? "1 day left" : `${n} days left`);
