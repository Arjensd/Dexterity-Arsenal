/**
 * [M4] Member 4 – Md. Abdullah (22299119)
 * MODULE 1 / FEATURE 4 – AI-Powered Skill Assessment (part 2): Skill Assessment Quiz
 *
 * The skills on a user's profile (parsed from the resume) and the skills they teach in Skill Exchange can be
 * assessed with a timed quiz: 5 questions, 5 minutes, pass mark 4/5. Answers are checked on the server.
 * Passing gives the skill a "✓ Assessed" badge on the public instructor profile; after a fail or a timeout
 * the same skill can be retried after 24 hours.
 */
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { HttpError, conflict, notFound, parse } from "../lib/errors";
import { ok } from "../lib/http";
import { requireAuth } from "../middleware/auth";
import { notify } from "../services/notify";
import { aiMode, generateAssessment } from "../services/ai";
import { BANKS, bankFor, drawQuestions } from "../services/skillBank";

const r = Router();
export const QUIZ = { questions: 5, passMark: 4, minutes: 5, cooldownHours: 24 } as const;
const GRACE_MS = 15_000; // network delay allowed after the timer ends
const COOLDOWN_MS = QUIZ.cooldownHours * 3_600_000;

type Stored = { q: string; options: string[]; answer: number; why: string }[];
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");
const keyOf = (skill: string) => bankFor(skill)?.key ?? `ai:${norm(skill)}`;

/** Labels of every skill a user has passed (used for the badges on public profiles) */
export async function assessedSkills(userId: string) {
  const rows = await prisma.skillAssessment.findMany({ where: { userId, status: "PASSED" }, select: { skill: true, skillKey: true }, distinct: ["skillKey"] });
  return rows.map((x) => x.skill);
}
/** Is this profile skill covered by a passed assessment? ("React" is covered by a passed "React.js") */
export const isAssessed = (skill: string, passedLabels: string[]) => passedLabels.some((p) => keyOf(p) === keyOf(skill));

async function expireStale(userId: string) {
  const stale = await prisma.skillAssessment.findMany({ where: { userId, status: "IN_PROGRESS", expiresAt: { lt: new Date(Date.now() - GRACE_MS) } } });
  for (const a of stale) await prisma.skillAssessment.update({ where: { id: a.id }, data: { status: "EXPIRED", submittedAt: a.expiresAt, score: 0 } });
}

/** Skills on the profile + skills taught in Skill Exchange, without duplicates */
async function mySkills(userId: string) {
  const [u, teach] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { skills: true } }),
    prisma.exchangeSkill.findMany({ where: { userId, type: "TEACH" }, select: { name: true } }),
  ]);
  const seen = new Map<string, string>();
  for (const s of [...u.skills, ...teach.map((t) => t.name)]) {
    const k = keyOf(s);
    if (!seen.has(k)) seen.set(k, bankFor(s)?.label ?? s);
  }
  return [...seen.entries()].map(([key, label]) => ({ key, label }));
}

function attemptView(a: { id: string; skill: string; status: string; total: number; score: number | null; startedAt: Date; expiresAt: Date; submittedAt: Date | null; source: string; questions: unknown; answers: unknown }) {
  const qs = a.questions as Stored;
  const base = { id: a.id, skill: a.skill, status: a.status, source: a.source, total: a.total, passMark: QUIZ.passMark, startedAt: a.startedAt, expiresAt: a.expiresAt, serverNow: new Date() };
  if (a.status === "IN_PROGRESS") return { ...base, questions: qs.map(({ q, options }) => ({ q, options })) }; // no answers while the quiz runs
  const chosen = (a.answers as (number | null)[] | null) ?? [];
  return {
    ...base, score: a.score ?? 0, submittedAt: a.submittedAt, passed: a.status === "PASSED",
    retryAt: a.status === "PASSED" ? null : new Date((a.submittedAt ?? a.expiresAt).getTime() + COOLDOWN_MS),
    questions: qs.map((q, i) => ({ q: q.q, options: q.options, chosen: chosen[i] ?? null, answer: q.answer, correct: chosen[i] === q.answer, why: q.why })),
  };
}

// ───────────────────────── public: badges of a user ─────────────────────────
r.get("/badges/:userId", async (req, res) => ok(res, await assessedSkills(String(req.params.userId))));

r.use(requireAuth);

/** My skills with their assessment status, other available assessments, my history */
r.get("/", async (req, res) => {
  const me = req.user!.id;
  await expireStale(me);
  const [skills, attempts] = await Promise.all([mySkills(me), prisma.skillAssessment.findMany({ where: { userId: me }, orderBy: { startedAt: "desc" } })]);
  const now = Date.now();
  const row = (key: string, label: string) => {
    const mine = attempts.filter((a) => a.skillKey === key);
    const passed = mine.find((a) => a.status === "PASSED");
    const running = mine.find((a) => a.status === "IN_PROGRESS");
    const last = mine.find((a) => a.status !== "IN_PROGRESS");
    const retryAt = !passed && last ? new Date((last.submittedAt ?? last.expiresAt).getTime() + COOLDOWN_MS) : null;
    const bank = bankFor(label);
    return {
      skill: label, key, available: !!bank || aiMode() === "openai", source: bank ? "bank" : aiMode() === "openai" ? "openai" : null,
      status: passed ? "PASSED" : running ? "IN_PROGRESS" : last ? last.status : "NOT_TAKEN",
      bestScore: mine.reduce<number | null>((b, a) => (a.score != null && (b == null || a.score > b) ? a.score : b), null),
      attempts: mine.filter((a) => a.status !== "IN_PROGRESS").length, lastAt: last?.submittedAt ?? null,
      retryAt: retryAt && retryAt.getTime() > now ? retryAt : null, attemptId: running?.id ?? null,
    };
  };
  const mineKeys = new Set(skills.map((s) => s.key));
  ok(res, {
    rules: QUIZ,
    skills: skills.map((s) => row(s.key, s.label)),
    more: BANKS.filter((b) => !mineKeys.has(b.key)).map((b) => row(b.key, b.label)),
    badges: [...new Set(attempts.filter((a) => a.status === "PASSED").map((a) => a.skill))],
    history: attempts.filter((a) => a.status !== "IN_PROGRESS").slice(0, 20).map((a) => ({ id: a.id, skill: a.skill, status: a.status, score: a.score, total: a.total, startedAt: a.startedAt, submittedAt: a.submittedAt })),
  });
});

/** Start (or resume) an assessment for a skill */
r.post("/start", async (req, res) => {
  const { skill } = parse(z.object({ skill: z.string().trim().min(1).max(60) }), req.body);
  const me = req.user!.id;
  await expireStale(me);
  const bank = bankFor(skill);
  const key = keyOf(skill);
  const label = bank?.label ?? skill;
  if (!bank && aiMode() !== "openai") throw notFound(`There's no assessment for "${skill}" yet (add an OpenAI key to generate one)`);

  const attempts = await prisma.skillAssessment.findMany({ where: { userId: me }, orderBy: { startedAt: "desc" } });
  if (attempts.some((a) => a.skillKey === key && a.status === "PASSED")) throw conflict(`You already passed the ${label} assessment`);
  const running = attempts.find((a) => a.status === "IN_PROGRESS");
  if (running && running.skillKey === key) return ok(res, attemptView(running)); // resume
  if (running) throw new HttpError(409, `Finish your ${running.skill} assessment first`, [{ field: "attemptId", message: running.id }]);
  const last = attempts.find((a) => a.skillKey === key);
  if (last) {
    const retryAt = new Date((last.submittedAt ?? last.expiresAt).getTime() + COOLDOWN_MS);
    if (retryAt.getTime() > Date.now()) {
      const hours = Math.ceil((retryAt.getTime() - Date.now()) / 3_600_000);
      throw new HttpError(429, `You can retry ${label} in ${hours} hour${hours > 1 ? "s" : ""}`, [{ field: "retryAt", message: retryAt.toISOString() }]);
    }
  }

  let questions: Stored;
  let source = "bank";
  if (bank) questions = drawQuestions(bank, QUIZ.questions);
  else {
    try { questions = await generateAssessment(label, QUIZ.questions); source = "openai"; }
    catch (e) { throw new HttpError(503, `Couldn't generate questions for "${label}" right now: ${(e as Error).message}`); }
  }
  const a = await prisma.skillAssessment.create({
    data: { userId: me, skill: label, skillKey: key, source, questions, total: questions.length, expiresAt: new Date(Date.now() + QUIZ.minutes * 60_000) },
  });
  ok(res, attemptView(a), 201);
});

/** One attempt: the running quiz (no answers) or the finished result (with answers + explanations) */
r.get("/:id", async (req, res) => {
  await expireStale(req.user!.id);
  const a = await prisma.skillAssessment.findUnique({ where: { id: String(req.params.id) } });
  if (!a || a.userId !== req.user!.id) throw notFound("Assessment not found");
  ok(res, attemptView(a));
});

/** Submit answers (index per question, null = unanswered) */
r.post("/:id/submit", async (req, res) => {
  const a = await prisma.skillAssessment.findUnique({ where: { id: String(req.params.id) } });
  if (!a || a.userId !== req.user!.id) throw notFound("Assessment not found");
  if (a.status !== "IN_PROGRESS") throw conflict("This assessment was already submitted");
  if (Date.now() > a.expiresAt.getTime() + GRACE_MS) {
    await prisma.skillAssessment.update({ where: { id: a.id }, data: { status: "EXPIRED", submittedAt: a.expiresAt, score: 0 } });
    throw conflict("Time is up — this attempt expired");
  }
  const qs = a.questions as Stored;
  const { answers } = parse(z.object({ answers: z.array(z.number().int().min(0).max(5).nullable()).length(qs.length, `Send one answer per question (${qs.length})`) }), req.body);
  const score = qs.reduce((n, q, i) => n + (answers[i] === q.answer ? 1 : 0), 0);
  const passed = score >= QUIZ.passMark;
  const done = await prisma.skillAssessment.update({ where: { id: a.id }, data: { answers, score, status: passed ? "PASSED" : "FAILED", submittedAt: new Date() } });
  if (passed) await notify(a.userId, "Skill assessed ✓", `You passed the ${a.skill} assessment (${score}/${qs.length}). The badge now shows on your profile.`);
  ok(res, attemptView(done));
});

export default r;
