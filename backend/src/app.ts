import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { env, googleConfigured, stripeConfigured } from "./config/env";
import { errorHandler, notFoundHandler } from "./middleware/error";
import { ok } from "./lib/http";
import authRoutes from "./routes/auth";
import instructorRoutes from "./routes/instructors";
import adminRoutes from "./routes/admin";
import notificationRoutes from "./routes/notifications";
import sessionRoutes from "./routes/sessions";
import liveCourseRoutes from "./routes/liveCourses";
import subscriptionRoutes, { stripeWebhook } from "./routes/subscriptions";
import skillExchangeRoutes from "./routes/skillExchange"; // [M1] Member 1
import resumeRoutes from "./routes/resumes"; // [M4] Member 4
import instructorProfileRoutes from "./routes/instructorProfile"; // [M4] Member 4
import { parserMode } from "./services/resumeParser"; // [M4] Member 4
import aiTutorRoutes from "./routes/aiTutor"; // [M4] Member 4 – Module 2
import courseOutlineRoutes from "./routes/courseOutlines"; // [M4] Member 4 – Module 2
import videoCourseRoutes from "./routes/courses"; // [M1] Module 2
import learningRoutes from "./routes/learning"; // [M1] Module 2
import reviewRoutes from "./routes/reviews";
import taskWorkRoutes from "./routes/taskWork"; // [M4] Member 4 – Module 3
import skillAssessmentRoutes from "./routes/skillAssessments"; // [M4] Member 4 – Module 1 (Skill Assessment Quiz)
import taskRoutes from "./routes/tasks"; // [M1] Member 1 – Module 3 (Task-Based Hiring Marketplace)
import certificateRoutes from "./routes/certificates"; // [M1] Member 1 – extra: Course Completion Certificates
import analyticsRoutes from "./routes/analytics";
import { aiMode } from "./services/ai"; // [M4] Member 4 – Module 2

export const app = express();

app.use(helmet());
app.use(cors({ origin: env.clientUrl.split(","), credentials: true }));
if (env.nodeEnv !== "test") app.use(morgan("dev"));

// Stripe needs the raw body for signature verification - must come BEFORE express.json().
app.post("/api/subscriptions/webhook", express.raw({ type: "application/json" }), stripeWebhook);
app.use(express.json());

app.get("/api/health", (_req, res) =>
  ok(res, {
    status: "up",
    time: new Date().toISOString(),
    googleCalendar: googleConfigured ? "google" : "mock",
    payments: stripeConfigured ? "stripe" : "mock",
    resumeParser: parserMode(), // [M4] "affinda" or "local"
    aiAssistant: aiMode(), // [M4] Module 2: "openai" or "offline"
  }),
);

app.use("/api/auth", authRoutes);
app.use("/api/instructors", instructorRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/sessions", sessionRoutes);
app.use("/api/live-courses", liveCourseRoutes);
app.use("/api/subscriptions", subscriptionRoutes);
app.use("/api/skill-exchange", skillExchangeRoutes); // [M1] Skill Exchange & Partner Matching
app.use("/api/resumes", resumeRoutes); // [M4] Resume upload & parsing
app.use("/api/instructor-profile", instructorProfileRoutes); // [M4] Auto-filled profile & verification
app.use("/api/ai-tutor", aiTutorRoutes); // [M4] Module 2: AI tutor (learner)
app.use("/api/course-outlines", courseOutlineRoutes); // [M4] Module 2: AI course outline generator (instructor)
app.use("/api/courses", videoCourseRoutes); // [M1] Module 2: Course Creation & Marketplace
app.use("/api/enrollments", learningRoutes); // [M1] Module 2: My Learning & progress tracking
app.use("/api/reviews", reviewRoutes);
app.use("/api/skill-assessments", skillAssessmentRoutes); // [M4] Module 1: Skill Assessment Quiz
app.use("/api/tasks", taskRoutes); // [M1] Module 3: Task-Based Hiring Marketplace
app.use("/api/certificates", certificateRoutes); // [M1] extra: Course Completion Certificates
app.use("/api/task-work", taskWorkRoutes); // [M4] Module 3: Task Milestone & Work Submission Management
app.use("/api/analytics", analyticsRoutes);
app.use(notFoundHandler);
app.use(errorHandler);

