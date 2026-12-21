import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { notFound, parse } from "../lib/errors";
import { ok } from "../lib/http";
import { requireAuth, requireRole } from "../middleware/auth";
import { assessedSkills } from "./skillAssessments"; // [M4]
import { notify } from "../services/notify";

// Minimal admin tooling so instructors can be verified (full admin panel = common workflow #2).
const r = Router();
r.use(requireAuth, requireRole("ADMIN"));

r.get("/instructors/pending", async (_req, res) => {
  const list = await prisma.user.findMany({
    where: { role: "INSTRUCTOR", isVerified: false },
    select: {
      id: true, name: true, email: true, headline: true, skills: true, createdAt: true,
      // [M4] resume-based application (if the instructor applied through the Resume Parser)
      profileStrength: true, verificationStatus: true,
      verificationRequests: { where: { status: "PENDING" }, select: { id: true, requestCode: true, portfolioUrl: true, submittedAt: true }, take: 1 },
    },
  });
  // [M4] Skill Assessment: show which skills the applicant has already passed
  ok(res, await Promise.all(list.map(async (u) => ({ ...u, assessedSkills: await assessedSkills(u.id) }))));
});

r.patch("/instructors/:id/verify", async (req, res) => {
  const { approved } = parse(z.object({ approved: z.boolean() }), req.body);
  const id = String(req.params.id);
  const u = await prisma.user.findFirst({ where: { id, role: "INSTRUCTOR" } });
  if (!u) throw notFound("Instructor not found");
  const updated = await prisma.user.update({
    where: { id },
    data: { isVerified: approved, verificationStatus: approved ? "APPROVED" : "REJECTED" }, // [M4] keep the resume verification status in sync
    select: { id: true, name: true, isVerified: true },
  });
  // [M4] close the instructor's pending resume verification request, if any
  await prisma.verificationRequest.updateMany({
    where: { userId: id, status: "PENDING" },
    data: { status: approved ? "APPROVED" : "REJECTED", reviewedAt: new Date() },
  });
  await notify(id, approved ? "Profile verified" : "Verification rejected",
    approved ? "You are now visible in search and bookable by learners." : "Your instructor application was not approved.");
  ok(res, updated);
});

export default r;
