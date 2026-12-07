/**
 * [M4] Member 4 – Md. Abdullah (22299119)
 * MODULE 1 / FEATURE 4 – AI-Powered Skill Assessment & Resume Parsing
 *
 * Upload a resume (PDF/DOCX) → parse it (Affinda API, or the built-in local parser) →
 * review / correct the extracted data. Applying it to the profile and submitting for
 * instructor verification lives in routes/instructorProfile.ts.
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
import { parseResume, parserMode, type ParsedResume } from "../services/resumeParser";

export const UPLOAD_DIR = path.join(process.cwd(), "uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const MAX_SIZE = 10 * 1024 * 1024; // 10 MB

/** multer → our HttpError (so the normal error handler returns a clean JSON message) */
export const fileUpload = (field: string, allowed: RegExp, message: string, dir = UPLOAD_DIR) => {
  fs.mkdirSync(dir, { recursive: true });
  const m = multer({
    storage: multer.diskStorage({
      // re-created on every upload, so deleting the uploads/ folder never breaks the server
      destination: (_req, _file, cb) => { fs.mkdirSync(dir, { recursive: true }); cb(null, dir); },
      filename: (_req, file, cb) => cb(null, `${Date.now()}-${file.originalname.replace(/[^\w.-]+/g, "_")}`),
    }),
    limits: { fileSize: MAX_SIZE },
    fileFilter: (_req, file, cb) => (allowed.test(file.mimetype) || allowed.test(file.originalname) ? cb(null, true) : cb(badRequest(message))),
  }).single(field);
  return (req: Request, res: Response, next: NextFunction) =>
    m(req, res, (err: unknown) => {
      if (err instanceof multer.MulterError) return next(new HttpError(err.code === "LIMIT_FILE_SIZE" ? 413 : 400, err.code === "LIMIT_FILE_SIZE" ? "File is too large (max 10 MB)" : err.message));
      next(err);
    });
};

const r = Router();

r.get("/mode", (_req, res) => ok(res, { mode: parserMode() }));

r.use(requireAuth);

async function myResume(id: string, userId: string) {
  const resume = await prisma.resume.findUnique({ where: { id } });
  if (!resume) throw notFound("Resume not found");
  if (resume.userId !== userId) throw forbidden("This resume belongs to another account");
  return resume;
}

/** Upload a resume – multipart form-data: resume=<PDF/DOCX>, autoFill=true|false */
r.post("/upload", fileUpload("resume", /pdf|msword|officedocument\.wordprocessingml|\.docx?$/i, "Only PDF or DOCX files are allowed"), async (req, res) => {
  if (!req.file) throw badRequest('Attach the resume file in the "resume" field');
  const resume = await prisma.resume.create({
    data: {
      userId: req.user!.id,
      fileName: req.file.originalname,
      fileSize: req.file.size,
      mimeType: req.file.mimetype,
      filePath: req.file.path,
      autoFill: req.body?.autoFill !== "false",
    },
  });
  ok(res, resume, 201);
});

/** My uploaded resumes (newest first) */
r.get("/", async (req, res) => {
  ok(res, await prisma.resume.findMany({
    where: { userId: req.user!.id }, orderBy: { uploadedAt: "desc" },
    select: { id: true, fileName: true, fileSize: true, status: true, uploadedAt: true, parsedAt: true },
  }));
});

/** Parse an uploaded resume */
r.post("/:id/parse", async (req, res) => {
  const resume = await myResume(String(req.params.id), req.user!.id);
  await prisma.resume.update({ where: { id: resume.id }, data: { status: "PARSING" } });
  try {
    const result = await parseResume(resume.filePath, resume.fileName, resume.mimeType);
    const updated = await prisma.resume.update({
      where: { id: resume.id },
      data: { status: "PARSED", parser: result.parser, confidence: result.confidence, parsedData: result.data as object, parsedAt: new Date() },
    });
    ok(res, {
      resumeId: updated.id, status: updated.status, parser: updated.parser, confidence: updated.confidence,
      found: {
        skills: result.data.skills.length, experience: result.data.experience.length,
        certifications: result.data.certifications.length, education: result.data.education.length,
      },
      skills: result.data.skills.map((s) => s.name),
    });
  } catch (e) {
    await prisma.resume.update({ where: { id: resume.id }, data: { status: "FAILED" } });
    if (e instanceof HttpError) throw e;
    throw new HttpError(502, `Parsing failed: ${(e as Error).message}`);
  }
});

/** Parsing status / progress */
r.get("/:id/status", async (req, res) => {
  const resume = await myResume(String(req.params.id), req.user!.id);
  const done = resume.status === "PARSED";
  ok(res, {
    resumeId: resume.id, fileName: resume.fileName, status: resume.status,
    progress: done ? 100 : resume.status === "PARSING" ? 68 : 0,
    steps: ["Reading document structure", "Extracting skills & keywords", "Detecting work experience", "Verifying certifications"].map((step) => ({ step, done })),
    parsedAt: resume.parsedAt,
  });
});

/** The extracted (parsed) data */
r.get("/:id/parsed", async (req, res) => {
  const resume = await myResume(String(req.params.id), req.user!.id);
  if (resume.status !== "PARSED") throw conflict(`Resume is not parsed yet (status: ${resume.status})`);
  const data = resume.parsedData as unknown as ParsedResume;
  ok(res, {
    resumeId: resume.id, fileName: resume.fileName, fileSize: resume.fileSize, autoFill: resume.autoFill,
    parser: resume.parser, confidence: resume.confidence,
    needsReview: data.skills.filter((s) => s.confidence < 0.7).map((s) => s.name),
    data,
  });
});

/** Edit / correct the extracted data before it goes on the profile */
const skillSchema = z.union([z.string().trim().min(1).transform((name) => ({ name, confidence: 1 })), z.object({ name: z.string().trim().min(1), confidence: z.number().min(0).max(1) })]);
r.put("/:id/parsed", async (req, res) => {
  const resume = await myResume(String(req.params.id), req.user!.id);
  if (resume.status !== "PARSED") throw conflict("Resume must be parsed before editing");
  const changes = parse(z.object({
    summary: z.string().trim().max(2000).nullable().optional(),
    skills: z.array(skillSchema).max(60).optional(),
    experience: z.array(z.object({ jobTitle: z.string().trim().min(1), organization: z.string().nullable().optional(), dates: z.string().nullable().optional(), description: z.string().nullable().optional() })).optional(),
    education: z.array(z.object({ degree: z.string().nullable().optional(), institution: z.string().nullable().optional(), dates: z.string().nullable().optional() })).optional(),
    certifications: z.array(z.object({ name: z.string().trim().min(1), issuer: z.string().nullable().optional(), issued: z.string().nullable().optional(), documentAttached: z.boolean().default(false) })).optional(),
  }), req.body);
  if (!Object.keys(changes).length) throw badRequest("Send at least one of: skills, experience, education, certifications, summary");
  const updated = await prisma.resume.update({
    where: { id: resume.id },
    data: { parsedData: { ...(resume.parsedData as object), ...changes } as object },
  });
  ok(res, { updatedFields: Object.keys(changes), data: updated.parsedData });
});

/** The original uploaded file (for the "View" button) */
r.get("/:id/file", async (req, res) => {
  const resume = await myResume(String(req.params.id), req.user!.id);
  if (!fs.existsSync(resume.filePath)) throw notFound("File missing on disk");
  res.setHeader("Content-Type", resume.mimeType);
  res.setHeader("Content-Disposition", `inline; filename="${encodeURIComponent(resume.fileName)}"`);
  fs.createReadStream(resume.filePath).pipe(res);
});

/** Remove an uploaded resume */
r.delete("/:id", async (req, res) => {
  const resume = await myResume(String(req.params.id), req.user!.id);
  if (await prisma.verificationRequest.count({ where: { resumeId: resume.id } })) throw conflict("This resume is attached to a verification request");
  await prisma.resume.delete({ where: { id: resume.id } });
  fs.promises.unlink(resume.filePath).catch(() => {});
  ok(res, { message: `Removed ${resume.fileName}`, deletedId: resume.id });
});

export default r;
