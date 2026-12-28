/**
 * [M1] Member 1 – Amed Rawnak Ishrak Bhuban (22299140)
 * EXTRA FEATURE – Course Completion Certificates
 *
 * [M3] Member 3 – Activity Badges (/me)
 */
import { Router } from "express";
import crypto, { randomInt } from "node:crypto";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { HttpError, notFound, parse } from "../lib/errors";
import { ok } from "../lib/http";
import { requireAuth } from "../middleware/auth";
import { notify } from "../services/notify";
import { progressFor } from "../services/courseCatalog";

const r = Router();
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O or 1/I – easy to read and type
const newCode = () =>
  `DA-${new Date().getFullYear()}-${Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("")}`;

// Helper to create a deterministic, verifiable code for activity badges
function makeVerifyCode(userId: string, key: string) {
  return (
    "DA-" +
    crypto
      .createHash("sha256")
      .update(`${userId}:${key}`)
      .digest("hex")
      .slice(0, 8)
      .toUpperCase()
  );
}

const publicView = (c: {
  code: string;
  learnerName: string;
  courseTitle: string;
  instructorName: string;
  totalMinutes: number;
  lessons: number;
  issuedAt: Date;
  courseId: string;
}) => ({
  valid: true,
  code: c.code,
  learnerName: c.learnerName,
  courseTitle: c.courseTitle,
  instructorName: c.instructorName,
  totalMinutes: c.totalMinutes,
  lessons: c.lessons,
  issuedAt: c.issuedAt,
  courseId: c.courseId,
});

/** Public: check a certificate code (no login) */
r.get("/verify/:code", async (req, res) => {
  const code = String(req.params.code).trim().toUpperCase();
  const c = await prisma.courseCertificate.findUnique({ where: { code } });
  if (!c) throw notFound(`No certificate with code ${code}`);
  ok(res, publicView(c));
});

r.use(requireAuth);

/** Member 3: Activity badges for current user */
r.get("/me", async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, role: true },
    });

    if (!user) return res.status(404).json({ error: "User not found" });

    const [sessionsAsLearner, sessionsAsInstructor, reviewsGiven] =
      await Promise.all([
        prisma.sessionBooking.count({ where: { learnerId: userId } }).catch(() => 0),
        prisma.availabilitySlot
          .count({ where: { instructorId: userId } })
          .catch(() => 0),
        prisma.review.count({ where: { reviewerId: userId } }).catch(() => 0),
      ]);

    const totalSessions = sessionsAsLearner + sessionsAsInstructor;

    const badges = [
      {
        id: "welcome-member",
        title: "Dexterity Member",
        category: "Community",
        description: "Joined Dexterity Arsenal and set up your learning profile.",
        earned: true,
        progress: 1,
        target: 1,
        code: makeVerifyCode(userId, "welcome-member"),
        issuedAt: new Date().toISOString(),
      },
      {
        id: "first-session",
        title: "First Live Session",
        category: "Sessions",
        description: "Booked or hosted your first 1-on-1 live session.",
        earned: totalSessions >= 1,
        progress: Math.min(totalSessions, 1),
        target: 1,
        code: totalSessions >= 1 ? makeVerifyCode(userId, "first-session") : null,
        issuedAt: totalSessions >= 1 ? new Date().toISOString() : null,
      },
      {
        id: "active-learner",
        title: "Dedicated Collaborator",
        category: "Milestone",
        description: "Completed or scheduled 5 sessions on the platform.",
        earned: totalSessions >= 5,
        progress: Math.min(totalSessions, 5),
        target: 5,
        code: totalSessions >= 5 ? makeVerifyCode(userId, "active-learner") : null,
        issuedAt: totalSessions >= 5 ? new Date().toISOString() : null,
      },
      {
        id: "reviewer",
        title: "Helpful Reviewer",
        category: "Feedback",
        description: "Submitted at least 1 review to help the community.",
        earned: reviewsGiven >= 1,
        progress: Math.min(reviewsGiven, 1),
        target: 1,
        code: reviewsGiven >= 1 ? makeVerifyCode(userId, "reviewer") : null,
        issuedAt: reviewsGiven >= 1 ? new Date().toISOString() : null,
      },
    ];

    ok(res, {
      userName: user.name,
      role: user.role,
      stats: {
        earnedCount: badges.filter((b) => b.earned).length,
        totalCount: badges.length,
        totalSessions,
        reviewsGiven,
      },
      badges,
    });
  } catch (err) {
    next(err);
  }
});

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
      cert = await prisma.courseCertificate.create({
        data: {
          code: newCode(),
          userId: me.id,
          courseId,
          learnerName: me.name,
          courseTitle: e.course.title,
          instructorName: e.course.instructor.name,
          totalMinutes: p.totalMinutes,
          lessons: p.totalLessons,
        },
      });
    } catch (err) {
      if ((err as { code?: string }).code !== "P2002") throw err;
      const again = await prisma.courseCertificate.findUnique({ where: { userId_courseId: { userId: me.id, courseId } } });
      if (again) return ok(res, { message: "You already have this certificate", certificate: publicView(again) });
    }
  }
  if (!cert) throw new HttpError(500, "Couldn't create a unique certificate code, please try again");
  await notify(me.id, "Certificate issued 🎓", `"${cert.courseTitle}" · code ${cert.code}`);
  ok(res, { message: "Certificate issued", certificate: publicView(cert) }, 201);
});

export default r;
