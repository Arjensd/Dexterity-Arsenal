// [M4] Member 4 – Md. Abdullah (22299119)
// MODULE 1 / FEATURE 4 (part 2) – Skill Assessment Quiz: types + helpers

export type AssessmentStatus = "IN_PROGRESS" | "PASSED" | "FAILED" | "EXPIRED";
export interface Rules { questions: number; passMark: number; minutes: number; cooldownHours: number }

export interface SkillRow {
  skill: string; key: string; available: boolean; source: "bank" | "openai" | null;
  status: AssessmentStatus | "NOT_TAKEN"; bestScore: number | null; attempts: number; lastAt: string | null; retryAt: string | null; attemptId: string | null;
}
export interface Overview {
  rules: Rules; skills: SkillRow[]; more: SkillRow[]; badges: string[];
  history: { id: string; skill: string; status: AssessmentStatus; score: number | null; total: number; startedAt: string; submittedAt: string | null }[];
}
export interface Attempt {
  id: string; skill: string; status: AssessmentStatus; source: string; total: number; passMark: number; startedAt: string; expiresAt: string; serverNow: string;
  score?: number; submittedAt?: string; passed?: boolean; retryAt?: string | null;
  questions: { q: string; options: string[]; chosen?: number | null; answer?: number; correct?: boolean; why?: string }[];
}

export function untilText(iso: string) {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return "now";
  const total = Math.ceil(ms / 60_000); // whole minutes, rounded up
  const h = Math.floor(total / 60), m = total % 60;
  return h ? (m ? `${h} h ${m} min` : `${h} h`) : `${m} min`;
}
export const clock = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
