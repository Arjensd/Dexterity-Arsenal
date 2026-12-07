/**
 * [M4] Member 4 – Md. Abdullah (22299119)
 * MODULE 1 / FEATURE 4 – auto-populating the instructor profile from a parsed resume,
 * certificate proofs, and submitting the profile for admin verification
 * (the admin approves it with Member 2's PATCH /api/admin/instructors/:id/verify).
 */
import { Router } from "express";
import path from "node:path";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { badRequest, conflict, notFound, parse } from "../lib/errors";
import { ok } from "../lib/http";
import { requireAuth } from "../middleware/auth";
import { notify } from "../services/notify";
import { fileUpload, UPLOAD_DIR } from "./resumes";
import type { ParsedCertification, ParsedResume } from "../services/resumeParser";

const r = Router();
r.use(requireAuth);

const profileSelect = {
  id: true, name: true, email: true, role: true, headline: true, bio: true, skills: true, isVerified: true,
  experience: true, certifications: true, education: true, profileStrength: true, autoFilledFromResume: true, verificationStatus: true,
} as const;

/** Profile strength (0–100). Certifications only count fully once their proofs are attached. */
export function profileStrength(u: { headline?: string | null; bio?: string | null; skills?: string[]; experience?: unknown; certifications?: unknown; education?: unknown }) {
  let s = 20;
  if (u.headline) s += 10;
  if (u.bio) s += 10;
  if ((u.skills?.length ?? 0) >= 5) s += 20;
  if (Array.isArray(u.experience) && u.experience.length) s += 15;
  const certs = (Array.isArray(u.certifications) ? u.certifications : []) as ParsedCertification[];
  if (certs.length) s += Math.round(10 * (certs.filter((c) => c.documentAttached).length / certs.length));
  if (Array.isArray(u.education) && u.education.length) s += 10;
  return Math.min(s, 100);
}

/** My auto-generated profile (+ resumes + latest verification request) */
r.get("/", async (req, res) => {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: req.user!.id },
    select: {
      ...profileSelect,
      resumes: { select: { id: true, fileName: true, fileSize: true, status: true, uploadedAt: true }, orderBy: { uploadedAt: "desc" } },
      verificationRequests: { orderBy: { submittedAt: "desc" }, take: 1 },
    },
  });
  ok(res, user);
});

/**
 * Auto-populate my profile from a parsed resume.
 *   autoFill = true  → replace headline / bio / skills / experience / education / certifications
 *   autoFill = false → only fill the fields that are still empty
 * Skills below 0.7 confidence that the user did not confirm are NOT copied.
 */
r.post("/apply-resume", async (req, res) => {
  const body = parse(z.object({ resumeId: z.string().uuid(), autoFill: z.boolean().optional(), headline: z.string().trim().max(120).optional() }), req.body);
  const resume = await prisma.resume.findUnique({ where: { id: body.resumeId } });
  if (!resume || resume.userId !== req.user!.id) throw notFound("Resume not found for this user");
  if (resume.status !== "PARSED") throw conflict("Resume must be parsed first");
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id }, select: profileSelect });

  const d = resume.parsedData as unknown as ParsedResume;
  const fromResume = {
    headline: body.headline || d.headline || `${d.experience[0]?.jobTitle || "Professional"} · Instructor`,
    bio: d.summary,
    skills: d.skills.filter((s) => s.confidence >= 0.7).map((s) => s.name).slice(0, 20),
    experience: d.experience,
    education: d.education,
    certifications: d.certifications,
  };
  const overwrite = body.autoFill ?? resume.autoFill;
  const empty = (v: unknown) => v === null || v === undefined || (Array.isArray(v) && !v.length);
  const data = Object.fromEntries(Object.entries(fromResume).filter(([k]) => overwrite || empty(user[k as keyof typeof user])));
  const merged = { ...user, ...data };
  const profile = await prisma.user.update({
    where: { id: user.id },
    data: { ...data, autoFilledFromResume: true, profileStrength: profileStrength(merged) } as object,
    select: profileSelect,
  });
  ok(res, { message: overwrite ? "Profile auto-filled from resume" : "Empty profile fields filled from resume", profile });
});

/** Attach a proof document to one certification – form-data: proof=<file> */
r.post("/certifications/:index/proof",
  fileUpload("proof", /pdf|image\/(png|jpe?g)|\.(pdf|png|jpe?g)$/i, "Proofs must be a PDF, PNG or JPG", path.join(UPLOAD_DIR, "proofs")),
  async (req, res) => {
    if (!req.file) throw badRequest('Attach the proof file in the "proof" field');
    const i = Number(req.params.index);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id }, select: profileSelect });
    const certs = [...((user.certifications as unknown as ParsedCertification[]) ?? [])];
    if (!Number.isInteger(i) || !certs[i]) throw notFound("Certification not found");
    certs[i] = { ...certs[i], documentAttached: true, proofFile: req.file.originalname, proofPath: req.file.path };
    const strength = profileStrength({ ...user, certifications: certs });
    await prisma.user.update({ where: { id: user.id }, data: { certifications: certs as object[], profileStrength: strength } });
    ok(res, { message: `Proof attached to "${certs[i].name}"`, certifications: certs, profileStrength: strength });
  });

/** Submit my profile for instructor verification */
r.post("/verification", async (req, res) => {
  const body = parse(z.object({
    resumeId: z.string().uuid(),
    portfolioUrl: z.string().trim().url("Portfolio link must be a full URL (https://…)").optional().or(z.literal("").transform(() => undefined)),
  }), req.body);
  const userId = req.user!.id;
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: profileSelect });
  if (user.role === "ADMIN") throw conflict("Admin accounts cannot apply as instructors");
  if (!user.autoFilledFromResume) throw conflict("Apply a parsed resume to your profile before submitting");
  if (user.isVerified) throw conflict("You are already a verified instructor");
  const resume = await prisma.resume.findUnique({ where: { id: body.resumeId } });
  if (!resume || resume.userId !== userId) throw notFound("Resume not found for this user");
  const pending = await prisma.verificationRequest.findFirst({ where: { userId, status: "PENDING" } });
  if (pending) throw conflict(`A request is already pending (${pending.requestCode})`);

  let requestCode: string;
  do requestCode = `VR-${Math.floor(10000 + Math.random() * 90000)}`;
  while (await prisma.verificationRequest.findUnique({ where: { requestCode } }));

  const request = await prisma.verificationRequest.create({ data: { requestCode, userId, resumeId: body.resumeId, portfolioUrl: body.portfolioUrl ?? null } });
  // Becomes an (unverified) instructor → shows up in the admin's pending list (common workflow #2).
  await prisma.user.update({ where: { id: userId }, data: { verificationStatus: "PENDING", role: "INSTRUCTOR" } });
  await notify(userId, "Submitted for verification", `Request ${requestCode} is with the admin team. We'll let you know once it's reviewed.`);
  const admins = await prisma.user.findMany({ where: { role: "ADMIN" }, select: { id: true } });
  for (const a of admins) await notify(a.id, "New instructor application", `${user.name} submitted ${requestCode} (resume-verified profile).`);
  ok(res, request, 201);
});

/** A verification request with its checklist */
r.get("/verification/:id", async (req, res) => {
  const v = await prisma.verificationRequest.findUnique({ where: { id: String(req.params.id) }, include: { user: { select: profileSelect } } });
  if (!v || (v.userId !== req.user!.id && req.user!.role !== "ADMIN")) throw notFound("Verification request not found");
  const certs = (v.user.certifications as unknown as ParsedCertification[]) ?? [];
  ok(res, {
    requestCode: v.requestCode, status: v.status, submittedAt: v.submittedAt, reviewedAt: v.reviewedAt,
    applicant: { id: v.user.id, name: v.user.name, headline: v.user.headline },
    checklist: {
      resumeUploaded: true,
      skillsExtracted: v.user.skills.length,
      workHistoryAdded: Array.isArray(v.user.experience) && v.user.experience.length > 0,
      certificateProofs: `${certs.filter((c) => c.documentAttached).length} of ${certs.length}`,
      portfolioLink: v.portfolioUrl,
    },
  });
});

export default r;
