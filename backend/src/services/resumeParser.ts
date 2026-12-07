/**
 * [M4] Member 4 – Md. Abdullah (22299119)
 * MODULE 1 / FEATURE 4 – Resume parsing service.
 *
 *  • Uses the Affinda Resume Parser API when AFFINDA_API_KEY + AFFINDA_WORKSPACE are set.
 *  • Otherwise uses the built-in LOCAL parser below: it reads the real text of the uploaded
 *    PDF (unpdf) or DOCX (mammoth) and extracts skills, work experience, education and
 *    certifications using section detection + a skills dictionary.
 */
import fs from "node:fs/promises";
import { HttpError } from "../lib/errors";

export interface ParsedSkill { name: string; confidence: number }
export interface ParsedExperience { jobTitle: string; organization: string | null; dates: string | null; description: string | null }
export interface ParsedEducation { degree: string | null; institution: string | null; dates: string | null }
export interface ParsedCertification { name: string; issuer: string | null; issued: string | null; documentAttached: boolean; proofFile?: string; proofPath?: string }
export interface ParsedResume {
  name: string | null; email: string | null; phone?: string | null; headline?: string | null; summary: string | null;
  skills: ParsedSkill[]; experience: ParsedExperience[]; education: ParsedEducation[]; certifications: ParsedCertification[];
  pages: number | null; sourceFile: string;
}
export interface ParseResult { parser: string; confidence: number; data: ParsedResume }

export const parserMode = () => (process.env.AFFINDA_API_KEY && process.env.AFFINDA_WORKSPACE ? "affinda" : "local");

// ───────────────────────── Affinda ─────────────────────────
/* eslint-disable @typescript-eslint/no-explicit-any */
async function parseWithAffinda(filePath: string, fileName: string): Promise<ParseResult> {
  const buf = await fs.readFile(filePath);
  const form = new FormData();
  form.append("file", new Blob([buf]), fileName);
  form.append("workspace", process.env.AFFINDA_WORKSPACE!);
  form.append("wait", "true");

  const res = await fetch(`${process.env.AFFINDA_BASE_URL || "https://api.affinda.com"}/v3/documents`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.AFFINDA_API_KEY}` },
    body: form,
  });
  if (!res.ok) throw new Error(`Affinda error ${res.status}: ${await res.text()}`);
  const doc: any = await res.json();
  const d = doc.data || {};
  return {
    parser: "affinda",
    confidence: 0.9,
    data: {
      name: d.candidateName?.raw || d.name?.raw || null,
      email: d.email?.[0]?.raw || null,
      summary: d.summary?.raw || null,
      skills: (d.skill || d.skills || []).map((s: any) => ({ name: s.parsed?.name || s.raw || s.name, confidence: s.confidence ?? 0.9 })),
      experience: (d.workExperience || []).map((w: any) => ({
        jobTitle: w.parsed?.jobTitle?.raw || w.jobTitle,
        organization: w.parsed?.organization?.raw || w.organization || null,
        dates: w.parsed?.dates?.raw || null,
        description: w.parsed?.jobDescription?.raw || null,
      })),
      education: (d.education || []).map((e: any) => ({ degree: e.parsed?.degree?.raw || null, institution: e.parsed?.organization?.raw || null, dates: e.parsed?.dates?.raw || null })),
      certifications: (d.certification || []).map((c: any) => ({ name: c.raw || c.parsed, issuer: null, issued: null, documentAttached: false })),
      pages: d.pages?.length || null,
      sourceFile: fileName,
    },
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

// ───────────────────────── text extraction ─────────────────────────
async function extractText(filePath: string, mimeType: string, fileName: string) {
  const buf = await fs.readFile(filePath);
  if (/pdf/i.test(mimeType) || /\.pdf$/i.test(fileName)) {
    const { extractText: pdfText, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(new Uint8Array(buf));
    const { totalPages, text } = await pdfText(pdf, { mergePages: true });
    return { text, pages: totalPages };
  }
  const mammoth = await import("mammoth");
  const { value } = await (mammoth.default ?? mammoth).extractRawText({ buffer: buf });
  return { text: value, pages: Math.max(1, Math.round(value.length / 3000)) };
}

// ───────────────────────── skills dictionary ─────────────────────────
// [canonical name, ...aliases] – aliases are matched as whole words, case-insensitive
const SKILLS: string[][] = [
  ["React.js", "react", "reactjs"], ["Next.js", "nextjs", "next js"], ["Vue.js", "vue", "vuejs"], ["Angular"], ["Svelte"],
  ["JavaScript", "js", "es6"], ["TypeScript", "ts"], ["HTML", "html5"], ["CSS", "css3"], ["Tailwind CSS", "tailwind"], ["Bootstrap"], ["Sass", "scss"],
  ["Redux"], ["Node.js", "node", "nodejs"], ["Express.js", "express", "expressjs"], ["NestJS"], ["Django"], ["Flask"], ["FastAPI"], ["Spring Boot", "spring"],
  ["Laravel"], ["PHP"], ["Ruby on Rails", "rails"], [".NET", "asp.net", "dotnet"], ["GraphQL"], ["REST APIs", "rest api", "restful", "rest"],
  ["Python"], ["Java"], ["C++", "cpp"], ["C#"], ["C"], ["Go", "golang"], ["Rust"], ["Kotlin"], ["Swift"], ["Dart"], ["Flutter"], ["React Native"], ["R"],
  ["MATLAB"], ["Bash", "shell scripting"], ["SQL"], ["PostgreSQL", "postgres"], ["MySQL"], ["MongoDB", "mongo"], ["SQLite"], ["Redis"], ["Firebase"], ["Supabase"],
  ["Prisma ORM", "prisma"], ["Docker"], ["Kubernetes", "k8s"], ["AWS", "amazon web services"], ["Azure"], ["Google Cloud", "gcp"], ["Vercel"], ["Linux"],
  ["Git & GitHub", "git", "github", "gitlab"], ["CI/CD"], ["Jest"], ["Cypress"], ["Selenium"], ["Unit Testing"],
  ["Machine Learning", "ml"], ["Deep Learning"], ["TensorFlow"], ["PyTorch"], ["scikit-learn", "sklearn"], ["Pandas"], ["NumPy"], ["Data Analysis"],
  ["Data Visualization"], ["Power BI"], ["Tableau"], ["Excel", "microsoft excel", "ms excel"], ["Statistics"], ["NLP", "natural language processing"], ["Computer Vision"],
  ["Data Structures & Algorithms", "data structures", "algorithms", "dsa"], ["OOP", "object oriented programming"], ["System Design"],
  ["UI/UX Design", "ui/ux", "ux design", "ui design", "user experience"], ["Figma"], ["Adobe XD"], ["Photoshop", "adobe photoshop"], ["Illustrator", "adobe illustrator"],
  ["Canva"], ["Wireframing"], ["Prototyping"], ["User Research"], ["Design Systems"], ["Graphic Design"], ["Video Editing", "premiere pro"],
  ["Agile", "scrum"], ["Jira"], ["Project Management"], ["Leadership"], ["Communication"], ["Public Speaking"], ["Teamwork"], ["Mentoring"],
  ["Teaching"], ["Technical Writing"], ["SEO"], ["Digital Marketing"], ["Content Writing"], ["Problem Solving"],
];
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const DICT = SKILLS.map(([name, ...aliases]) => ({
  name,
  re: new RegExp(`(^|[^A-Za-z0-9+#.])(${[name, ...aliases].map(esc).join("|")})(?=$|[^A-Za-z0-9+#])`, "i"),
}));
// short/ambiguous names only count when listed in the Skills section
const AMBIGUOUS = new Set(["C", "R", "Go", "Communication", "Teamwork", "Leadership", "Problem Solving", "Teaching", "REST APIs"]);
// soft skills can't be checked from a resume alone → always flagged for the user's review
const SOFT = new Set(["Communication", "Leadership", "Teamwork", "Technical Writing", "Public Speaking", "Problem Solving", "Mentoring", "Teaching", "Content Writing"]);

// pick the LONGEST alias that matches, so "Tailwind CSS" wins over "CSS"
function canonical(token: string) {
  let best: { name: string; len: number } | null = null;
  for (const d of DICT) {
    const m = ` ${token} `.match(d.re);
    if (m && token.length <= m[2].length + 12 && (!best || m[2].length > best.len)) best = { name: d.name, len: m[2].length };
  }
  return best?.name;
}

// ───────────────────────── local parser ─────────────────────────
const HEADINGS: Record<string, RegExp> = {
  summary: /^(summary|professional summary|profile|about( me)?|objective|career objective)$/i,
  skills: /^(skills|technical skills|key skills|core skills|skills & tools|skills and tools|tools & technologies|technologies|competencies)$/i,
  experience: /^(experience|work experience|professional experience|employment( history)?|work history|career history)$/i,
  education: /^(education|academic background|academics|education & training)$/i,
  certifications: /^(certifications?|certificates?|licenses?( & certifications)?|courses & certifications|training)$/i,
  projects: /^(projects|personal projects|academic projects)$/i,
  other: /^(awards|achievements|languages|interests|references|publications|volunteering|activities|extracurricular activities)$/i,
};
const MONTH = "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?";
const DATE = `(?:${MONTH}\\s*)?(?:19|20)\\d{2}`;
const RANGE_RE = new RegExp(`\\(?\\s*(${DATE}\\s*(?:-|–|—|to)\\s*(?:${DATE}|present|current|now|ongoing))\\s*\\)?`, "i");
const SINGLE_DATE_RE = new RegExp(`\\(?\\s*(${DATE})\\s*\\)?`, "i");

function splitSections(lines: string[]) {
  const sections: Record<string, string[]> = { header: [] };
  let current = "header";
  for (const line of lines) {
    const clean = line.replace(/[:•▪■\-–—]+$/g, "").trim();
    const key = clean.length < 40 ? Object.keys(HEADINGS).find((k) => HEADINGS[k].test(clean)) : undefined;
    if (key) { current = key; sections[key] = sections[key] || []; continue; }
    (sections[current] = sections[current] || []).push(line);
  }
  return sections;
}

// "Junior Frontend Developer - Brain Station 23 (Jan 2025 - Present)" → { a, b, dates }
function splitEntry(line: string, dateRe = RANGE_RE) {
  const m = line.match(dateRe);
  const dates = m ? m[1].replace(/\s*(-|–|—|to)\s*/i, " – ").replace(/\b\w/g, (c) => c.toUpperCase()) : null;
  const rest = (m ? line.replace(m[0], " ") : line).replace(/[|,–—-]\s*$/, "").replace(/\s{2,}/g, " ").trim();
  const parts = rest.split(/\s+(?:-|–|—|\||@|at)\s+|,\s+/i).map((s) => s.trim()).filter(Boolean);
  return { a: parts[0] || rest, b: parts.slice(1).join(", ") || null, dates };
}

const isBullet = (l: string) => /^[•▪■●◦*\-–]\s+/.test(l);
const stripBullet = (l: string) => l.replace(/^[•▪■●◦*\-–]\s+/, "").trim();

function parseExperience(lines: string[] = []): ParsedExperience[] {
  const items: (ParsedExperience & { _desc: string[] })[] = [];
  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (RANGE_RE.test(line) && !isBullet(line)) {
      let { a, b } = splitEntry(line);
      const { dates } = splitEntry(line);
      // date on its own line → the title is on the line above
      if (!a || a.length < 3) {
        const prevItem = items[items.length - 1];
        const prev = prevItem?._desc.length ? prevItem._desc.pop() : lines[i - 1];
        ({ a, b } = splitEntry(prev || ""));
      }
      items.push({ jobTitle: a, organization: b, dates, description: null, _desc: [] });
    } else if (items.length) {
      items[items.length - 1]._desc.push(stripBullet(line));
    }
  });
  return items.map(({ _desc, ...e }) => ({ ...e, description: _desc.join(" ").trim() || null }));
}

function parseEducation(lines: string[] = []): ParsedEducation[] {
  const out: ParsedEducation[] = [];
  for (const raw of lines) {
    const line = stripBullet(raw);
    const prev = out[out.length - 1];
    if (!/(b\.?\s?sc|bachelor|m\.?\s?sc|master|ph\.?d|diploma|hsc|ssc|a levels?|o levels?|degree|b\.?a\b|bba|mba|b\.?tech|m\.?tech|university|college|school)/i.test(line)) {
      if (prev && !prev.institution) prev.institution = line;
      continue;
    }
    const { a, b, dates } = splitEntry(line, RANGE_RE.test(line) ? RANGE_RE : SINGLE_DATE_RE);
    const isPlace = /(university|college|school|institute)/i.test(a) && !b;
    // "BRAC University" on one line, "B.Sc. in CSE, 2022 – 2026" on the next → one entry
    if (!isPlace && prev && !prev.degree) Object.assign(prev, { degree: a, dates: prev.dates || dates, institution: prev.institution || b });
    else if (!isPlace) out.push({ degree: a, institution: b, dates });
    else if (prev && !prev.institution) Object.assign(prev, { institution: a, dates: prev.dates || dates });
    else out.push({ degree: null, institution: a, dates });
  }
  return out;
}

function parseCertifications(lines: string[] = []): ParsedCertification[] {
  return lines.map(stripBullet).filter((l) => l.length > 4).map((line) => {
    const { a, b, dates } = splitEntry(line, SINGLE_DATE_RE);
    return { name: a, issuer: b, issued: dates, documentAttached: false };
  });
}

function parseSkills(sections: Record<string, string[]>, fullText: string): ParsedSkill[] {
  const found = new Map<string, number>(); // name → confidence
  // 1) explicit Skills section: every listed item is a skill (unknown words need review)
  const listed = (sections.skills || []).join(", ")
    .split(/[,;|•·▪\n]|\s{2,}/).map((s) => s.replace(/^[^:]{2,25}:\s*/, "").replace(/[.()]+$/g, "").trim())
    .filter((s) => s.length >= 1 && s.length <= 40);
  for (const token of listed) {
    const known = canonical(token);
    if (known && SOFT.has(known)) found.set(known, 0.62);
    else if (known) found.set(known, 0.9 + (known.length % 9) / 100); // 0.90 – 0.98
    else if (/[a-z]/i.test(token) && token.split(" ").length <= 4) found.set(token.replace(/\b\w/g, (c) => c.toUpperCase()), 0.58);
  }
  // 2) skills mentioned elsewhere (experience, summary, projects).
  //    Already-found names are blanked out first so "Tailwind CSS" doesn't also count as "CSS".
  let rest = fullText;
  for (const name of found.keys()) rest = rest.replace(new RegExp(esc(name), "gi"), " ");
  for (const d of DICT) {
    if (found.has(d.name) || AMBIGUOUS.has(d.name) || SOFT.has(d.name)) continue;
    const hits = (rest.match(new RegExp(d.re.source, "gi")) || []).length;
    if (hits) found.set(d.name, hits > 1 ? 0.8 : 0.68);
  }
  return [...found].map(([name, confidence]) => ({ name, confidence: Number(confidence.toFixed(2)) }));
}

export function parseLocally(text: string, pages: number, fileName: string): ParseResult {
  const lines = text.split(/\r?\n/).map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
  if (lines.join("").length < 40) throw new HttpError(422, "Couldn't read any text from this file. Is it a scanned image? Try a text-based PDF or DOCX.");
  const sections = splitSections(lines);

  const header = sections.header || [];
  const name = header.find((l) => /^[A-Za-z.\s'-]{3,40}$/.test(l) && l.split(" ").length <= 5) || null;
  const email = text.match(/[\w.+-]+@[\w-]+\.[\w.]+/)?.[0] || null;
  const phone = text.match(/(?:\+?88[-\s]?)?01[3-9]\d{2}[-\s]?\d{6}|\+\d{1,3}[\s-]?\d{3,4}[\s-]?\d{3,4}[\s-]?\d{3,4}/)?.[0] || null;
  const headline = header.filter((l) => l !== name).map((l) => l.split("|")[0].trim()).find((l) => l && !/@|\d{5,}/.test(l)) || null;

  const skills = parseSkills(sections, text);
  const experience = parseExperience(sections.experience);
  const education = parseEducation(sections.education);
  const certifications = parseCertifications(sections.certifications);
  const summary = (sections.summary || []).join(" ").trim() || null;

  // overall confidence = average skill confidence (50%) + how many key sections were found (50%)
  const avg = skills.length ? skills.reduce((s, k) => s + k.confidence, 0) / skills.length : 0.5;
  const coverage = [skills.length, experience.length, education.length, certifications.length].filter(Boolean).length / 4;
  const confidence = Number((0.5 * avg + 0.5 * coverage).toFixed(2));

  return {
    parser: "local (set AFFINDA_API_KEY to use Affinda)",
    confidence,
    data: { name, email, phone, headline, summary, skills, experience, education, certifications, pages, sourceFile: fileName },
  };
}

export async function parseResume(filePath: string, fileName: string, mimeType: string): Promise<ParseResult> {
  if (parserMode() === "affinda") return parseWithAffinda(filePath, fileName);
  const { text, pages } = await extractText(filePath, mimeType, fileName);
  return parseLocally(text, pages, fileName);
}
