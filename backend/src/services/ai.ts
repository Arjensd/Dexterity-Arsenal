/**
 * [M4] Member 4 – Md. Abdullah (22299119)
 * MODULE 2 / FEATURE 4 – AI-Powered Learning Assistant: the AI service.
 *
 *  • With OPENAI_API_KEY set, every answer, quiz and outline comes from the OpenAI Chat Completions API.
 *  • Without a key, "Dexter offline" is used: answers are built from the knowledge base in
 *    tutorKnowledge.ts (topics of the platform's courses) and outlines from course templates,
 *    so the whole feature still works for demos and tests.
 */
import { DOMAIN_OF_SKILL, TOPICS, type Topic } from "./tutorKnowledge";

export const aiMode = () => (process.env.OPENAI_API_KEY ? "openai" : "offline");
const MODEL = () => process.env.OPENAI_MODEL || "gpt-4o-mini";
export const OFFLINE_MODEL = "dexter-offline";

export async function openai(messages: { role: string; content: string }[], json = false): Promise<string> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body: JSON.stringify({ model: MODEL(), messages, temperature: 0.4, ...(json ? { response_format: { type: "json_object" } } : {}) }),
  });
  if (!res.ok) throw new Error(`OpenAI error ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = (await res.json()) as { choices: { message: { content: string } }[] };
  return data.choices[0].message.content;
}

// ───────────────────────── topic matching (offline) ─────────────────────────

export interface TutorContext { courseTitle: string; lesson?: string | null; courseSkills?: string[]; progress?: string | null; plan?: string | null }

/** Best topic for a piece of text; falls back to the course's domain, then to the previous topic. */
export function findTopic(text: string, ctx: TutorContext, previous?: string | null): Topic {
  const q = ` ${text.toLowerCase()} `;
  let best: { t: Topic; score: number } | null = null;
  for (const t of TOPICS) {
    const score = t.keywords.reduce((s, k) => s + (q.includes(k) ? k.length : 0), 0);
    if (score && (!best || score > best.score)) best = { t, score };
  }
  if (best) return best.t;
  if (previous) { const p = TOPICS.find((t) => t.id === previous); if (p) return p; }
  const lessonHit = ctx.lesson ? findTopicStrict(ctx.lesson) : null;
  if (lessonHit) return lessonHit;
  const domain = DOMAIN_OF_SKILL([ctx.courseTitle]) ?? DOMAIN_OF_SKILL(ctx.courseSkills ?? []) ?? "web";
  return TOPICS.find((t) => t.domain === domain)!;
}
function findTopicStrict(text: string) {
  const q = ` ${text.toLowerCase()} `;
  return TOPICS.find((t) => t.keywords.some((k) => q.includes(k))) ?? null;
}

const takeawaysBlock = (t: Topic) => `### Key takeaways\n${t.takeaways.map((x) => `- ${x}`).join("\n")}`;

function offlineAnswer(question: string, ctx: TutorContext, previousTopic?: string | null) {
  const q = question.toLowerCase();
  const topic = findTopic(question, ctx, previousTopic);
  let content: string;
  if (/\b(example|code|show me|snippet|demo)\b/.test(q) && topic.code) {
    content = `Sure! Here's an example for **${topic.title}**:\n\n\`\`\`${topic.code.lang}\n${topic.code.text}\n\`\`\`\n\nNotice: ${topic.code.note}\n\n${takeawaysBlock(topic)}`;
  } else if (/\b(quiz|test me|check my|question for me)\b/.test(q)) {
    const z = topic.quiz;
    content = `Quick check on **${topic.title}**:\n\n**${z.question}**\n- A) ${z.options[0]}\n- B) ${z.options[1]}\n- C) ${z.options[2]}\n\nReply with A, B or C — or open **Learning guidance** to answer it with one click.`;
  } else if (/\b(summar|recap|tl;?dr|key points)\b/.test(q)) {
    content = `Here's a summary of **${ctx.lesson || topic.title}**:\n\n${topic.explain.map((e) => `- ${e}`).join("\n")}\n\n**Rule of thumb:** ${topic.rule}`;
  } else if (/^(a|b|c)\)?[.!]?$/i.test(question.trim())) {
    const pick = "abc".indexOf(question.trim()[0].toLowerCase());
    const z = topic.quiz;
    content = pick === z.answer
      ? `✅ Correct — **${z.options[z.answer]}**. ${z.why}`
      : `Not quite. The answer is **${"ABC"[z.answer]}) ${z.options[z.answer]}** — ${z.why}`;
  } else {
    content = `Great question! Here's the short version:\n\n${topic.explain.map((e) => `- ${e}`).join("\n")}\n\n**Rule of thumb:** ${topic.rule}`;
  }
  return { content, topicId: topic.id, topic };
}

// ───────────────────────── tutor ─────────────────────────

export async function tutorReply(args: { history: { role: string; content: string }[]; question: string; ctx: TutorContext; previousTopic?: string | null; learnerName: string }) {
  const local = offlineAnswer(args.question, args.ctx, args.previousTopic);
  if (aiMode() === "openai") {
    const system = `You are Dexter, a friendly AI tutor on the Dexterity Arsenal learning platform. The learner (${args.learnerName}) is taking the live course "${args.ctx.courseTitle}"${args.ctx.lesson ? `, current lesson: "${args.ctx.lesson}"` : ""}${args.ctx.courseSkills?.length ? `, which covers ${args.ctx.courseSkills.join(", ")}` : ""}${args.ctx.progress ? `. Progress: ${args.ctx.progress}` : ""}${args.ctx.plan ? ` on the ${args.ctx.plan} plan` : ""}. Pitch the answer at that stage of the course. Explain clearly and briefly using Markdown (short bullets, **bold** for key terms, fenced code blocks for code). When useful, end with a "### Key takeaways" list of 2-3 bullets.`;
    try {
      const content = await openai([{ role: "system", content: system }, ...args.history.slice(-12), { role: "user", content: args.question }]);
      return { content, model: MODEL(), topicId: local.topicId, topic: local.topic };
    } catch (e) {
      console.warn("[M4] OpenAI failed, answering offline:", (e as Error).message); // bad key / quota → demo keeps working
    }
  }
  return { content: local.content, model: OFFLINE_MODEL, topicId: local.topicId, topic: local.topic };
}

export function suggestionsFor(topic: Topic, lesson?: string | null) {
  const related = TOPICS.filter((t) => t.domain === topic.domain && t.id !== topic.id)[0];
  return ["Explain with a code example", "Quiz me on this", `Summarize ${lesson ? lesson : topic.title}`, ...(related ? [`What about ${related.title}?`] : [])];
}

// ───────────────────────── quiz (learning guidance panel) ─────────────────────────

export interface Quiz { topic: string; question: string; options: string[]; answer: number; why: string }

export async function makeQuiz(topic: Topic, ctx: TutorContext): Promise<Quiz> {
  if (aiMode() === "openai") {
    try {
      const raw = await openai([{ role: "user", content: `Write one multiple-choice question that checks understanding of "${topic.title}" for the course "${ctx.courseTitle}". Return JSON {"question": string, "options": [3 short strings], "answer": index 0-2, "why": one sentence}.` }], true);
      const j = JSON.parse(raw) as Quiz;
      if (Array.isArray(j.options) && j.options.length === 3) return { ...j, topic: topic.title };
    } catch { /* fall back to the built-in question */ }
  }
  return { topic: topic.title, question: topic.quiz.question, options: [...topic.quiz.options], answer: topic.quiz.answer, why: topic.quiz.why };
}

// ───────────────────────── course outline generator (instructor) ─────────────────────────

export interface OutlineLesson { order: number; title: string; type: "video" | "article" | "quiz" | "live" | "assignment"; durationMin: number }
export interface OutlineModule { order: number; title: string; weeks: string; lessons: OutlineLesson[] }
export interface OutlineParams { topic: string; level: string; modules: number; durationWeeks: number; formats: string[]; goals?: string | null; skills: string[] }
export interface Outline { modules: OutlineModule[]; learningOutcomes: string[] }

const TEMPLATES: Record<Topic["domain"] | "generic", [string, string[]][]> = {
  web: [
    ["Foundations of {t}", ["How {t} works", "Setting up your dev environment", "Project structure & routing", "Styling with {s0}"]],
    ["Components & State", ["Thinking in components", "Props and state", "Handling events & forms", "Reusable UI patterns"]],
    ["Data Fetching & APIs", ["REST APIs with {s1}", "Fetching and caching data", "Loading & error states", "Calling your own API"]],
    ["Databases with {s2}", ["Modelling your data", "Relations and queries", "Validation and migrations", "Seeding test data"]],
    ["Authentication & Authorization", ["Sign-up and login flows", "Sessions & JWT", "Role-based access", "Protecting routes"]],
    ["Payments & Integrations", ["Calling third-party APIs", "Webhooks", "Payments with Stripe", "Emails & notifications"]],
    ["Testing & Quality", ["Unit testing", "Integration tests", "Debugging techniques", "Code review practice"]],
  ],
  data: [
    ["Python for {t}", ["Python refresher", "Jupyter notebooks", "Lists, dicts & functions", "Reading files"]],
    ["Data Wrangling with Pandas", ["DataFrames 101", "Cleaning missing values", "Grouping & aggregating", "Merging datasets"]],
    ["Exploratory Analysis & Visualisation", ["Asking good questions", "Choosing the right chart", "Matplotlib & Seaborn", "Telling a story with data"]],
    ["Statistics Essentials", ["Distributions", "Correlation vs causation", "Sampling", "Hypothesis testing"]],
    ["Machine Learning Basics", ["Train/test split", "Regression", "Classification", "Evaluating models"]],
    ["Improving Models", ["Feature engineering", "Overfitting & regularisation", "Cross-validation", "Model selection"]],
  ],
  design: [
    ["Foundations of {t}", ["What great UX looks like", "Design thinking", "Heuristics & principles", "Tour of {s0}"]],
    ["User Research", ["Planning research", "User interviews", "Personas & journeys", "Synthesising insights"]],
    ["Information Architecture & Wireframes", ["Site maps & user flows", "Low-fidelity wireframes", "Content hierarchy", "Wireframe critique"]],
    ["Visual Design & Design Systems", ["Typography & colour", "Spacing & grids", "Components & variants", "Building a mini design system"]],
    ["Prototyping & Usability Testing", ["Interactive prototypes", "Writing test tasks", "Running a usability test", "Iterating on feedback"]],
    ["Handoff & Portfolio", ["Developer handoff", "Accessibility checks", "Case-study writing", "Portfolio review"]],
  ],
  generic: [
    ["Foundations of {t}", ["How {t} works", "Key terminology", "Setting up", "First hands-on exercise"]],
    ["Core Concepts", ["Building blocks", "Common patterns", "Tools of the trade", "Practice lab"]],
    ["Applying {t}", ["Planning real work", "Step-by-step walkthrough", "Common mistakes", "Mini project"]],
    ["Going Further", ["Advanced techniques", "Quality & best practices", "Troubleshooting", "Case study"]],
    ["Professional Practice", ["Working with others", "Feedback & iteration", "Presenting your work", "Next steps"]],
  ],
};
const DEFAULT_SKILLS: Record<keyof typeof TEMPLATES, string[]> = {
  web: ["Tailwind CSS", "Node.js", "PostgreSQL & Prisma"], data: ["Pandas", "scikit-learn", "Matplotlib"], design: ["Figma", "FigJam", "Maze"], generic: ["", "", ""],
};

function domainOf(p: OutlineParams): keyof typeof TEMPLATES {
  // the topic decides (then the learning goals); profile skills never change the subject
  return DOMAIN_OF_SKILL([p.topic]) ?? DOMAIN_OF_SKILL([p.goals ?? ""]) ?? "generic";
}
const weekLabel = (i: number, count: number, weeks: number) => {
  const start = Math.floor((i * weeks) / count) + 1;
  const end = Math.max(start, Math.floor(((i + 1) * weeks) / count));
  return start === end ? `Week ${start}` : `Weeks ${start}–${end}`;
};

function lessonsFor(titles: string[], formats: string[], seed: number): OutlineLesson[] {
  const video = formats.includes("Video lessons"), text = formats.includes("Text articles");
  const out: OutlineLesson[] = titles.map((title, j) => ({
    order: j + 1, title,
    type: video && (!text || j % 2 === 0) ? "video" : "article",
    durationMin: 10 + ((seed + j) % 4) * 2,
  }));
  if (formats.includes("Live sessions")) out.push({ order: out.length + 1, title: "Live Q&A session", type: "live", durationMin: 45 });
  if (formats.includes("Assignments")) out.push({ order: out.length + 1, title: "Hands-on assignment", type: "assignment", durationMin: 60 });
  if (formats.includes("Quizzes")) out.push({ order: out.length + 1, title: `Module ${seed + 1} quiz`, type: "quiz", durationMin: 10 });
  return out;
}

function offlineOutline(p: OutlineParams): Outline {
  const domain = domainOf(p);
  const tpl = TEMPLATES[domain];
  const skills = DEFAULT_SKILLS[domain];
  const fill = (s: string) => s.replace(/\{t\}/g, p.topic).replace(/\{s(\d)\}/g, (_, i) => skills[Number(i)] || p.topic);
  // profile skills (from the resume parser) that fit this course get their own hands-on lessons
  const relevant = p.skills.filter((sk) => domain !== "generic" && DOMAIN_OF_SKILL([sk]) === domain).slice(0, 3);
  const count = Math.max(2, Math.min(p.modules, 10));
  const modules: OutlineModule[] = [];
  for (let i = 0; i < count; i++) {
    const last = i === count - 1;
    const [title, lessons] = last
      ? [`Capstone: Build & Ship a ${p.topic} Project`, ["Project brief & planning", "Build sprint", "Peer review", "Final presentation"]]
      : tpl[i % tpl.length];
    let lessonTitles = lessons.map(fill);
    if (p.level === "Beginner" && i === 0) lessonTitles = ["Course overview & prerequisites", ...lessonTitles];
    if (p.level === "Advanced" && !last) lessonTitles = [...lessonTitles, "Deep dive: edge cases & trade-offs"];
    if (i === 1 && relevant.length) lessonTitles = [...lessonTitles, ...relevant.map((sk) => `Hands-on with ${sk}`)];
    modules.push({ order: i + 1, title: fill(title), weeks: weekLabel(i, count, p.durationWeeks), lessons: lessonsFor(lessonTitles, p.formats, i) });
  }
  const outcomes = [
    `Explain the core concepts of ${p.topic}`,
    ...(p.goals ? [p.goals.split(/[.!?](?:\s|$)|\n/)[0].trim().replace(/^learners should be able to /i, "").replace(/^\w/, (c) => c.toUpperCase())] : []),
    `Build complete projects at ${p.level.toLowerCase()} level${relevant.length ? ` using ${relevant.join(", ")}` : ""}`,
    "Apply best practices for quality, testing and security",
    `Ship and present a capstone ${p.topic} project`,
  ].filter(Boolean).slice(0, 5);
  return { modules, learningOutcomes: outcomes };
}

const OUTLINE_JSON = `{"modules":[{"order":1,"title":"...","weeks":"Week 1","lessons":[{"order":1,"title":"...","type":"video|article|quiz|live|assignment","durationMin":12}]}],"learningOutcomes":["..."]}`;

export async function generateOutline(p: OutlineParams): Promise<Outline & { generatedBy: string; generationMs: number }> {
  const started = Date.now();
  if (aiMode() === "openai") {
    const prompt = `Create a structured course outline as JSON exactly like ${OUTLINE_JSON}.
Topic: ${p.topic}. Level: ${p.level}. Number of modules: ${p.modules} (the last one a capstone). Duration: ${p.durationWeeks} weeks (spread "weeks" labels across them).
Lesson formats to use: ${p.formats.join(", ")}. Learning goals: ${p.goals || "n/a"}. Instructor's skills to build on: ${p.skills.join(", ") || "n/a"}.
4-6 lessons per module, 3-5 learning outcomes.`;
    try {
      const o = JSON.parse(await openai([{ role: "user", content: prompt }], true)) as Outline;
      return { ...normalise(o), generatedBy: MODEL(), generationMs: Date.now() - started };
    } catch (e) {
      console.warn("[M4] OpenAI failed, using the offline outline:", (e as Error).message);
    }
  }
  return { ...offlineOutline(p), generatedBy: OFFLINE_MODEL, generationMs: Date.now() - started };
}

/** Refine an existing outline with an instruction ("Add a module on testing", "Shorten to 6 weeks"...). */
export async function refineOutline(o: Outline & { durationWeeks: number; level: string; topic: string; formats: string[] }, instruction: string) {
  const started = Date.now();
  if (aiMode() === "openai") {
    const prompt = `Here is a course outline as JSON: ${JSON.stringify({ modules: o.modules, learningOutcomes: o.learningOutcomes })}
Apply this change and return the full updated outline as JSON in the same shape (${OUTLINE_JSON}): "${instruction}".
Current duration: ${o.durationWeeks} weeks, level: ${o.level}. If the duration or level changes, include "durationWeeks" (number) and "level" in the JSON too.`;
    try {
      const r = JSON.parse(await openai([{ role: "user", content: prompt }], true)) as Outline & { durationWeeks?: number; level?: string };
      return { ...normalise(r), durationWeeks: r.durationWeeks ?? o.durationWeeks, level: r.level ?? o.level, applied: [instruction], generatedBy: MODEL(), generationMs: Date.now() - started };
    } catch (e) {
      console.warn("[M4] OpenAI failed, refining offline:", (e as Error).message);
    }
  }
  return { ...offlineRefine(o, instruction), generatedBy: OFFLINE_MODEL, generationMs: Date.now() - started };
}

function offlineRefine(o: Outline & { durationWeeks: number; level: string; topic: string; formats: string[] }, instruction: string) {
  const ins = instruction.toLowerCase();
  let modules: OutlineModule[] = structuredClone(o.modules);
  let outcomes = [...o.learningOutcomes];
  let { durationWeeks, level } = o;
  const applied: string[] = [];
  const capstoneIdx = () => modules.findIndex((m) => /capstone/i.test(m.title));
  const insertBeforeCapstone = (m: OutlineModule) => { const i = capstoneIdx(); modules.splice(i >= 0 ? i : modules.length, 0, m); };

  if (/hands[- ]?on|project|practical|exercise/.test(ins)) {
    modules.forEach((m) => { if (!/capstone/i.test(m.title) && !m.lessons.some((l) => l.type === "assignment")) m.lessons.push({ order: 0, title: `Hands-on project: ${m.title}`, type: "assignment", durationMin: 60 }); });
    outcomes.push("Build a portfolio of hands-on projects");
    applied.push("Added a hands-on project to every module");
  }
  if (/beginner|easier|simpler|no experience/.test(ins)) {
    level = "Beginner";
    if (!/prerequisite/i.test(modules[0].lessons[0]?.title ?? "")) modules[0].lessons.unshift({ order: 0, title: "Course overview & prerequisites", type: "article", durationMin: 10 });
    modules.forEach((m) => { m.lessons = m.lessons.filter((l) => !/deep dive/i.test(l.title)); });
    applied.push("Made it beginner-friendly (level, prerequisites, removed deep dives)");
  }
  if (/advanced|harder|deeper/.test(ins)) {
    level = "Advanced";
    modules.forEach((m) => { if (!/capstone/i.test(m.title) && !m.lessons.some((l) => /deep dive/i.test(l.title))) m.lessons.push({ order: 0, title: "Deep dive: edge cases & trade-offs", type: "article", durationMin: 18 }); });
    applied.push("Raised the level to Advanced with deep-dive lessons");
  }
  if (/test/.test(ins) && !modules.some((m) => /testing/i.test(m.title))) {
    insertBeforeCapstone({ order: 0, title: "Testing & Quality", weeks: "", lessons: lessonsFor(["Why we test", "Unit testing", "Integration & end-to-end tests", "Debugging techniques"], o.formats, modules.length) });
    outcomes.push("Write automated tests and debug with confidence");
    applied.push("Added a module on testing");
  }
  const addModule = ins.match(/add (?:a |another )?module (?:on|about|for) ([^.,;]+)/);
  if (addModule && !/test/.test(addModule[1])) {
    const name = addModule[1].trim().replace(/^\w/, (c) => c.toUpperCase());
    insertBeforeCapstone({ order: 0, title: name, weeks: "", lessons: lessonsFor([`Introduction to ${name}`, `${name} in practice`, `Common pitfalls with ${name}`, `${name} lab`], o.formats, modules.length) });
    applied.push(`Added a module on ${name}`);
  }
  const removeModule = ins.match(/remove (?:module )?(\d+)/);
  if (removeModule) {
    const n = Number(removeModule[1]);
    if (n >= 1 && n <= modules.length && modules.length > 2) { applied.push(`Removed module ${n} (${modules[n - 1].title})`); modules.splice(n - 1, 1); }
  }
  const weeks = ins.match(/(\d+)\s*weeks?/);
  if (weeks) {
    const w = Math.max(1, Math.min(52, Number(weeks[1])));
    if (w !== durationWeeks) { applied.push(`Changed duration to ${w} weeks`); durationWeeks = w; }
  }
  if (!applied.length) return { error: `Offline mode can't follow "${instruction}" yet. Try: "Add more hands-on projects", "Make it beginner-friendly", "Add a module on testing", "Add a module on Docker", "Remove module 3" or "Shorten to 6 weeks" — or set OPENAI_API_KEY for free-form edits.` } as const;

  modules = modules.map((m, i) => ({ ...m, order: i + 1, weeks: weekLabel(i, modules.length, durationWeeks), lessons: m.lessons.map((l, j) => ({ ...l, order: j + 1 })) }));
  return { modules, learningOutcomes: [...new Set(outcomes)].slice(0, 6), durationWeeks, level, applied };
}

function normalise(o: Outline): Outline {
  const modules = (o.modules ?? []).map((m, i) => ({
    order: i + 1, title: String(m.title ?? `Module ${i + 1}`), weeks: String(m.weeks ?? ""),
    lessons: (m.lessons ?? []).map((l, j) => ({
      order: j + 1, title: String(l.title ?? `Lesson ${j + 1}`),
      type: (["video", "article", "quiz", "live", "assignment"].includes(l.type) ? l.type : "article") as OutlineLesson["type"],
      durationMin: Number(l.durationMin) || 10,
    })),
  }));
  return { modules, learningOutcomes: (o.learningOutcomes ?? []).map(String) };
}

export const countLessons = (modules: OutlineModule[]) => modules.reduce((n, m) => n + m.lessons.length, 0);

/** [M4] Module 1 – Skill Assessment: OpenAI writes questions for a skill that has no built-in bank */
export async function generateAssessment(skill: string, n = 5) {
  const prompt = `Write ${n} multiple-choice questions that test practical knowledge of "${skill}" for a freelancer/instructor profile. ` +
    `Return JSON {"questions":[{"q":"...","options":["...","...","...","..."],"answer":0,"why":"one short sentence"}]} with exactly 4 options each, ` +
    `answer = index of the correct option, mixed positions, no trick questions.`;
  const raw = JSON.parse(await openai([{ role: "user", content: prompt }], true)) as { questions?: { q: string; options: string[]; answer: number; why: string }[] };
  const qs = (raw.questions ?? []).filter((q) => q.q && Array.isArray(q.options) && q.options.length >= 3 && q.answer >= 0 && q.answer < q.options.length).slice(0, n);
  if (qs.length < n) throw new Error("OpenAI returned too few questions");
  return qs;
}
