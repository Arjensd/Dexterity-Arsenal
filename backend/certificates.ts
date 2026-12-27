import { Router } from "express";
import crypto from "crypto";
import { requireAuth } from "../middleware/auth";
import { prisma } from "../lib/prisma";
import { ok } from "../lib/http";
const router = Router();

// Helper to create a deterministic, verifiable code without needing a new DB table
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

router.get("/me", requireAuth, async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, role: true },
    });

    if (!user) return res.status(404).json({ error: "User not found" });

    // Count activity from existing tables safely
    const [sessionsAsLearner, sessionsAsInstructor, reviewsGiven] =
      await Promise.all([
        prisma.booking.count({ where: { learnerId: userId } }).catch(() => 0),
        prisma.sessionSlot
          .count({ where: { instructorId: userId } })
          .catch(() => 0),
        prisma.review.count({ where: { authorId: userId } }).catch(() => 0),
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

export default router;
