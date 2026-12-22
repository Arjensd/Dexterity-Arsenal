/**
 * [M1] Member 1 – Amed Rawnak Ishrak Bhuban (22299140)
 * EXTRA FEATURE – Course Completion Certificates
 *
 * A learner who has completed every lesson of a video course (Module 2 / Feature 1) can claim a certificate.
 * Each certificate gets a unique code (e.g. DA-2026-7K3QX9) that anyone can check on the public
 * verification page, so employers and clients can trust it. Names and numbers are copied at issue time.
 */
import { Router } from "express";
import { randomInt } from "node:crypto";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { HttpError, notFound, parse } from "../lib/errors";
import { ok } from "../lib/http";
import { requireAuth } from "../middleware/auth";
import { notify } from "../services/notify";
import { progressFor } from "../services/courseCatalog";

const r = Router();
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O or 1/I – easy to read and type
const newCode = () => `DA-${new Date().getFullYear()}-${Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("")}`;

const publicView = (c: { code: string; learnerName: string; courseTitle: string; instructorName: string; totalMinutes: number; lessons: number; issuedAt: Date; courseId: string }) => ({
  valid: true, code: c.code, learnerName: c.learnerName, courseTitle: c.courseTitle, instructorName: c.instructorName,
  totalMinutes: c.totalMinutes, lessons: c.lessons, issuedAt: c.issuedAt, courseId: c.courseId,
});

/** Public: check a certificate code (no login) */
r.get("/verify/:code", async (req, res) => {
  const code = String(req.params.code).trim().toUpperCase();
  const c = await prisma.courseCertificate.findUnique({ where: { code } });
  if (!c) throw notFound(`No certificate with code ${code}`);
  ok(res, publicView(c));
});

r.use(requireAuth);

/** My certificates + finished courses whose certificate I haven't claimed yet */
r.get("/", async (req, res) => {
  const me = req.user!.id;
  const [certs, enrollments] = await Promise.all([
    prisma.courseCertificate.findMany({ where: { userId: me }, orderBy: { issuedAt: "desc" } }),
    prisma.courseEnrollment.findMany({ where: { userId: me }, include: { course: { select: { id: true, title: true } } } }),
  ]);
  const have = new Set(certs.map((c) => c.courseId));
  const ready = [];
  for (const e of enrollments.filter((x) => !have.has(x.courseId))) {
    const p = await progressFor(e.id);
    if (p && p.totalLessons > 0 && p.percent === 100) ready.push({ courseId: e.courseId, courseTitle: e.course.title });
  }
  ok(res, { certificates: certs.map(publicView), readyToClaim: ready });
});

/** Claim the certificate of a course I completed (returns the existing one if already claimed) */
r.post("/claim", async (req, res) => {
  const { courseId } = parse(z.object({ courseId: z.string().uuid() }), req.body);
  const me = req.user!;
  const existing = await prisma.courseCertificate.findUnique({ where: { userId_courseId: { userId: me.id, courseId } } });
  if (existing) return ok(res, { message: "You already have this certificate", certificate: publicView(existing) });
  const e = await prisma.courseEnrollment.findUnique({
    where: { userId_courseId: { userId: me.id, courseId } },
    include: { course: { include: { instructor: { select: { name: true } } } } },
  });
  if (!e) throw notFound("You don't own this course");
  const p = (await progressFor(e.id))!;
  if (p.totalLessons === 0 || p.percent < 100) {
    throw new HttpError(422, `Complete every lesson first (${p.completedLessons} of ${p.totalLessons} done)`, [{ field: "progress", message: `${p.percent}%` }]);
  }
  let cert = null;
  for (let i = 0; i < 5 && !cert; i++) {
    try {
      cert = await prisma.courseCertificate.create({ data: {
        code: newCode(), userId: me.id, courseId, learnerName: me.name, courseTitle: e.course.title, instructorName: e.course.instructor.name,
        totalMinutes: p.totalMinutes, lessons: p.totalLessons,
      } });
    } catch (err) {
      if ((err as { code?: string }).code !== "P2002") throw err; // unique clash on the code → try a new one
      const again = await prisma.courseCertificate.findUnique({ where: { userId_courseId: { userId: me.id, courseId } } });
      if (again) return ok(res, { message: "You already have this certificate", certificate: publicView(again) });
    }
  }
  if (!cert) throw new HttpError(500, "Couldn't create a unique certificate code, please try again");
  await notify(me.id, "Certificate issued 🎓", `"${cert.courseTitle}" · code ${cert.code}`);
  ok(res, { message: "Certificate issued", certificate: publicView(cert) }, 201);
});

export default r;
