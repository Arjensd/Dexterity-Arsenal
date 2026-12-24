/**
 * Demo data. WARNING: wipes all tables first. Run with:  npm run seed
 * Every account uses the password:  Password123!
 */
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma";
import { countLessons, generateOutline } from "../src/services/ai"; // [M4] Module 2

const PASSWORD = "Password123!";
const DAY = 86_400_000;

/** Build a Date for "N days from today at HH:MM Asia/Dhaka (UTC+6)". */
function dhaka(dayOffset: number, hh: number, mm = 0) {
  const base = new Date(Date.now() + dayOffset * DAY);
  return new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate(), hh - 6, mm));
}

async function main() {
  await prisma.$transaction([
    // [M1] + [M4] tables first (they reference users)
    prisma.tutorMessage.deleteMany(), prisma.tutorConversation.deleteMany(), prisma.courseOutline.deleteMany(), // [M4] Module 2
    prisma.skillAssessment.deleteMany(), // [M4] Skill Assessment Quiz
    prisma.courseCertificate.deleteMany(), prisma.taskOffer.deleteMany(), prisma.taskApplication.deleteMany(), // [M1] certificates + Module 3
    prisma.taskActivity.deleteMany(), prisma.submissionFile.deleteMany(), prisma.milestoneSubmission.deleteMany(), prisma.taskMilestone.deleteMany(), prisma.task.deleteMany(), // [M4]/[M1] Module 3
    prisma.courseWishlist.deleteMany(), prisma.videoCourseQuestion.deleteMany(), prisma.lessonNote.deleteMany(), prisma.lessonProgress.deleteMany(), // [M1] Module 2
    prisma.courseEnrollment.deleteMany(), prisma.lessonResource.deleteMany(), prisma.videoLesson.deleteMany(), prisma.videoSection.deleteMany(), prisma.videoCourse.deleteMany(),
    prisma.verificationRequest.deleteMany(), prisma.resume.deleteMany(), prisma.partnerReview.deleteMany(),
    prisma.exchange.deleteMany(), prisma.exchangeRequest.deleteMany(), prisma.exchangePreference.deleteMany(), prisma.exchangeSkill.deleteMany(),
    prisma.courseQuestion.deleteMany(), prisma.courseResource.deleteMany(), prisma.liveClass.deleteMany(),
    prisma.subscription.deleteMany(), prisma.subscriptionPlan.deleteMany(), prisma.liveCourse.deleteMany(),
    prisma.sessionBooking.deleteMany(), prisma.availabilitySlot.deleteMany(),
    prisma.notification.deleteMany(), prisma.user.deleteMany(),
  ]);

  const passwordHash = await bcrypt.hash(PASSWORD, 10);
  type UserSeed = Omit<Parameters<typeof prisma.user.create>[0]["data"], "passwordHash">;
  const mk = (data: UserSeed) => prisma.user.create({ data: { ...data, passwordHash } as Parameters<typeof prisma.user.create>[0]["data"] });

  await mk({ name: "Platform Admin", email: "admin@dexterity.test", role: "ADMIN", isVerified: true });
  const learner = await mk({ name: "Lina Rahman", email: "learner@dexterity.test", phone: "01700000001", role: "LEARNER" });
  const learner2 = await mk({ name: "Omar Faruk", email: "learner2@dexterity.test", phone: "01700000002", role: "LEARNER" });

  const jubair = await mk({
    name: "Jubair Hossain Nahin", email: "jubair@dexterity.test", phone: "01700000010", role: "INSTRUCTOR", isVerified: true,
    headline: "Full-Stack Developer", ratingAvg: 4.9, ratingCount: 3284,
    bio: "8 years building production web apps. I mentor beginners into job-ready developers.",
    skills: ["React", "HTML", "Python", "JavaScript", "Node.js"],
  });
  const nusrat = await mk({
    name: "Nusrat Jahan", email: "nusrat@dexterity.test", phone: "01700000011", role: "INSTRUCTOR", isVerified: true,
    headline: "Data Scientist", ratingAvg: 4.8, ratingCount: 1210,
    bio: "Applied ML engineer. Love turning messy data into decisions.",
    skills: ["Python", "Pandas", "Machine Learning", "SQL"],
  });
  const tanvir = await mk({
    name: "Tanvir Ahmed", email: "tanvir@dexterity.test", phone: "01700000012", role: "INSTRUCTOR", isVerified: true,
    headline: "Product Designer", ratingAvg: 4.7, ratingCount: 642,
    bio: "Design systems, UX research and Figma power-user.",
    skills: ["Figma", "UX Research", "Design Systems"],
  });
  // Unverified instructor - used in the admin-verification Postman walkthrough.
  await mk({ name: "Pending Instructor", email: "pending@dexterity.test", role: "INSTRUCTOR", isVerified: false, headline: "Awaiting verification", skills: ["Go"] });

  // ── Availability slots: next 14 days ──
  for (let d = 1; d <= 14; d++) {
    const dow = new Date(Date.now() + d * DAY).getUTCDay(); // 5 = Fri (weekend in BD)
    const slots: Parameters<typeof prisma.availabilitySlot.create>[0]["data"][] = [];
    if (dow !== 5) {
      slots.push(
        { instructorId: jubair.id, title: "Code Review & Mentoring", startsAt: dhaka(d, 8), endsAt: dhaka(d, 10), mode: "ONLINE" },
        { instructorId: jubair.id, title: "Career Guidance Call", startsAt: dhaka(d, 10, 30), endsAt: dhaka(d, 12, 30), mode: "ONLINE" },
        { instructorId: jubair.id, title: "In-person Pair Programming", startsAt: dhaka(d, 16), endsAt: dhaka(d, 18), mode: "OFFLINE", address: "Banani Road 11, Dhaka" },
        { instructorId: jubair.id, title: "Evening Mentoring", startsAt: dhaka(d, 19), endsAt: dhaka(d, 21), mode: "ONLINE" },
      );
    }
    if (d % 3 === 0) {
      slots.push({ instructorId: jubair.id, title: "Live Workshop: Build a REST API", startsAt: dhaka(d, 22), endsAt: dhaka(d, 23, 30), mode: "ONLINE", format: "GROUP", capacity: 10 });
    }
    if (d % 2 === 0) {
      slots.push({ instructorId: nusrat.id, title: "Data Science Q&A", startsAt: dhaka(d, 15), endsAt: dhaka(d, 16), mode: "ONLINE" });
      slots.push({ instructorId: tanvir.id, title: "Portfolio Review", startsAt: dhaka(d, 14), endsAt: dhaka(d, 15, 30), mode: "OFFLINE", address: "Gulshan 2, Dhaka" });
    }
    for (const s of slots) {
      await prisma.availabilitySlot.create({
        data: {
          ...s, capacity: s.capacity ?? 1,
          googleEventId: `mock_seed_${Math.random().toString(16).slice(2)}`,
          meetLink: s.mode === "ONLINE" ? `https://meet.google.com/abc-${Math.random().toString(36).slice(2, 6)}-xyz` : null,
        },
      });
    }
  }

  // ── Live courses ──
  const plan = (tier: "BASIC" | "PRO" | "MAX", price: number, features: string[], hasResources: boolean, hasPriorityQA: boolean) => ({
    tier, name: `${tier[0]}${tier.slice(1).toLowerCase()} Plan`, priceCents: Math.round(price * 100), features, hasResources, hasPriorityQA,
  });

  const fullstack = await prisma.liveCourse.create({
    data: {
      instructorId: jubair.id, title: "Full-Stack Development Course", coverColor: "violet",
      description: "Master Full Stack Development in 8 weeks! Learn modern front-end and back-end technologies, build responsive web applications, work with databases, and deploy real-world projects. Perfect for aspiring developers who want practical, hands-on experience and the confidence to build complete web applications from scratch.",
      whatYouGet: ["Weekly live classes with screen-sharing and code-alongs", "Real-world projects deployed to production", "Direct feedback on your code", "Certificate of completion", "Access to a private community"],
      faqs: [
        { q: "Do I need prior experience?", a: "No. We start from HTML/CSS basics and ramp up quickly." },
        { q: "Can I switch plans later?", a: "Yes, upgrade or downgrade any time from your Subscriptions page." },
        { q: "What if I miss a live class?", a: "Recordings are shared with every subscriber after each class." },
      ],
      skills: ["React", "HTML", "Python", "JavaScript", "Node.js"],
      plans: { create: [
        plan("BASIC", 9.99, ["Weekly live classes", "Class recordings"], false, false),
        plan("PRO", 14.99, ["Everything in Basic", "Downloadable resources & source code"], true, false),
        plan("MAX", 24.99, ["Everything in Pro", "Priority Q&A with the instructor", "Monthly 1:1 code review"], true, true),
      ] },
    },
  });
  for (let i = 0; i < 6; i++) {
    await prisma.liveClass.create({ data: {
      courseId: fullstack.id, title: ["HTML & CSS Foundations", "JavaScript Deep Dive", "React Components & State", "Node.js & Express APIs", "PostgreSQL & Prisma", "Deploying to Production"][i],
      description: `Week ${i + 1} live session`, startsAt: dhaka(2 + i * 7, 20), durationMin: 90,
      meetingLink: `https://meet.jit.si/DexterityArsenal-fullstack-week${i + 1}`,
    } });
  }
  await prisma.courseResource.createMany({ data: [
    { courseId: fullstack.id, title: "Week 1 Slides & Starter Code", fileUrl: "https://example.com/resources/week1.zip", fileType: "zip" },
    { courseId: fullstack.id, title: "React Cheat Sheet", fileUrl: "https://example.com/resources/react-cheatsheet.pdf", fileType: "pdf" },
    { courseId: fullstack.id, title: "REST API Project Template", fileUrl: "https://example.com/resources/api-template.zip", fileType: "zip" },
  ] });

  await prisma.liveCourse.create({
    data: {
      instructorId: nusrat.id, title: "Data Science with Python", coverColor: "indigo",
      description: "A live, project-driven path from Python basics to your first machine-learning models. Clean data, explore it, visualise it and ship predictions.",
      whatYouGet: ["Live weekly cohort sessions", "Kaggle-style projects", "Model deployment walkthroughs"],
      faqs: [{ q: "Is maths required?", a: "High-school level is enough to begin." }],
      skills: ["Python", "Pandas", "Machine Learning"],
      plans: { create: [
        plan("BASIC", 12.99, ["Weekly live sessions"], false, false),
        plan("PRO", 19.99, ["Live sessions", "Notebooks & datasets"], true, false),
        plan("MAX", 29.99, ["Everything in Pro", "Priority Q&A"], true, true),
      ] },
      classes: { create: [{ title: "Intro to Pandas", startsAt: dhaka(4, 20), durationMin: 60, meetingLink: "https://meet.jit.si/DexterityArsenal-ds-1" }] },
    },
  });
  await prisma.liveCourse.create({
    data: {
      instructorId: tanvir.id, title: "UI/UX Design Bootcamp", coverColor: "fuchsia",
      description: "Learn user research, wireframing and high-fidelity design in Figma with live critique every week.",
      whatYouGet: ["Live design critiques", "Figma templates", "Portfolio feedback"],
      faqs: [], skills: ["Figma", "UX Research"],
      plans: { create: [
        plan("BASIC", 8.99, ["Weekly live critique"], false, false),
        plan("PRO", 13.99, ["Critique", "Figma template library"], true, false),
      ] },
      classes: { create: [{ title: "Design Thinking Kickoff", startsAt: dhaka(3, 19), durationMin: 75, meetingLink: "https://meet.jit.si/DexterityArsenal-ux-1" }] },
    },
  });

  await seedSkillExchangeAndResumes(mk, { jubair, nusrat, tanvir, learner });
  await seedAiAssistant(fullstack.id, jubair.id); // [M4] Module 2
  await seedCourseMarketplace(); // [M1] Module 2
  await seedTaskMilestones(); // [M4] Module 3
  await seedSkillAssessments(); // [M4] Module 1 – Skill Assessment Quiz
  await seedTaskMarketplace(); // [M1] Module 3 – Task-Based Hiring Marketplace
  await seedCertificates(); // [M1] extra – Course Completion Certificates

  console.log("Seeded. Accounts (password: " + PASSWORD + "):");
  console.log("  admin@dexterity.test | learner@dexterity.test | learner2@dexterity.test");
  console.log("  jubair@dexterity.test | nusrat@dexterity.test | tanvir@dexterity.test | pending@dexterity.test");
  console.log("  [M1] rawnak@dexterity.test (Skill Exchange + Course Marketplace + Task Marketplace + Certificates demo) | [M4] abdullah@dexterity.test (Resume Parser + Skill Assessment + AI Tutor + Task Milestones demo)");
  void learner; void learner2;
}

// ─────────────────────────────────────────────────────────────────────────────
// [M1] Member 1 – Skill Exchange demo data   ·   [M4] Member 4 – Resume Parser demo account
// ─────────────────────────────────────────────────────────────────────────────
type Lvl = "BEGINNER" | "INTERMEDIATE" | "ADVANCED" | "EXPERT";
type ExchangeSeed = {
  teach: [string, Lvl, number?, string?][];
  learn: [string, Lvl, string?][];
  pref: { format: string; sessionType?: string; days: string[]; timeSlot: string; location?: string };
};

async function seedSkillExchangeAndResumes(
  mk: (data: Parameters<typeof prisma.user.create>[0]["data"] extends infer D ? Omit<D, "passwordHash"> : never) => ReturnType<typeof prisma.user.create>,
  existing: { jubair: { id: string }; nusrat: { id: string }; tanvir: { id: string }; learner: { id: string } },
) {
  const give = async (userId: string, x: ExchangeSeed, languages: string[], location?: string) => {
    await prisma.exchangeSkill.createMany({ data: [
      ...x.teach.map(([name, level, years, note]) => ({ userId, name, level, years: years ?? null, note: note ?? null, type: "TEACH" as const })),
      ...x.learn.map(([name, level, note]) => ({ userId, name, level, note: note ?? null, type: "LEARN" as const })),
    ] });
    await prisma.exchangePreference.create({ data: { userId, sessionType: "ONE_ON_ONE", ...x.pref } });
    await prisma.user.update({ where: { id: userId }, data: { languages, location } });
  };

  // [M1] the Skill Exchange demo user
  const rawnak = await mk({ name: "Amed Rawnak Ishrak Bhuban", email: "rawnak@dexterity.test", phone: "01700000020", role: "LEARNER", headline: "CSE Student · Python tutor", ratingAvg: 4.8, ratingCount: 9, isVerified: true });
  await give(rawnak.id, {
    teach: [["Python Programming", "ADVANCED", 3, "Taught 12 peers"], ["Data Structures & Algorithms", "ADVANCED", 2, "CSE coursework + contests"], ["Excel & Data Analysis", "INTERMEDIATE", 1, "Pivot tables, charts"]],
    learn: [["UI/UX Design", "BEGINNER", "Goal: design app screens in Figma"], ["Guitar", "BEGINNER", "Goal: play basic chords"], ["Public Speaking", "INTERMEDIATE", "Goal: present confidently"]],
    pref: { format: "ONLINE", days: ["Mon", "Wed", "Sat"], timeSlot: "Evenings · 6–9 PM", location: "Mohakhali, Dhaka" },
  }, ["Bangla", "English"], "Mohakhali, Dhaka");

  // [M4] the Resume Parser demo user – starts with an empty profile; the parser fills it
  const abdullah = await mk({ name: "Md. Abdullah", email: "abdullah@dexterity.test", phone: "01700000021", role: "LEARNER", headline: "Frontend Developer", ratingAvg: 4.7, ratingCount: 8 });
  await give(abdullah.id, { teach: [["UI/UX Design", "INTERMEDIATE", 2], ["React.js", "ADVANCED", 2]], learn: [["Python Programming", "BEGINNER"]],
    pref: { format: "ONLINE", days: ["Sat", "Sun"], timeSlot: "Evenings · 8–10 PM" } }, ["Bangla", "English"], "Dhaka");

  // Member 2's seeded people also take part in skill exchange
  await give(existing.tanvir.id, { teach: [["UI/UX Design", "EXPERT", 6], ["Figma", "EXPERT", 5], ["User Research", "ADVANCED", 4]], learn: [["Python Programming", "BEGINNER"], ["SQL", "BEGINNER"]],
    pref: { format: "ONLINE", days: ["Mon", "Wed", "Thu"], timeSlot: "Evenings · 7–9 PM" } }, ["Bangla", "English"], "Dhaka");
  await give(existing.nusrat.id, { teach: [["Machine Learning", "EXPERT", 5], ["Data Visualization", "ADVANCED", 4]], learn: [["Public Speaking", "BEGINNER"]],
    pref: { format: "ONLINE", days: ["Tue", "Thu"], timeSlot: "Evenings · 8–10 PM" } }, ["Bangla", "English"], "Dhaka");
  await give(existing.jubair.id, { teach: [["React.js", "EXPERT", 8], ["Node.js", "EXPERT", 7]], learn: [["Guitar", "BEGINNER"]],
    pref: { format: "BOTH", days: ["Fri", "Sat"], timeSlot: "Mornings · 9–11 AM" } }, ["Bangla", "English"], "Banani, Dhaka");
  await give(existing.learner.id, { teach: [["Public Speaking", "ADVANCED", 3]], learn: [["Python Programming", "BEGINNER"]],
    pref: { format: "ONLINE", days: ["Wed", "Sat"], timeSlot: "Evenings · 7–9 PM" } }, ["Bangla", "English"], "Uttara, Dhaka");

  // extra skill-exchange partners
  const partners: [string, string, string, string, number, number, boolean, string[], ExchangeSeed][] = [
    ["Tanvir Hasan", "tanvir.hasan", "Music Teacher", "Dhanmondi, Dhaka", 4.8, 21, true, ["Bangla", "English"],
      { teach: [["Guitar", "EXPERT", 5]], learn: [["Data Structures & Algorithms", "BEGINNER"]], pref: { format: "BOTH", days: ["Sat", "Sun"], timeSlot: "Evenings · 6–8 PM" } }],
    ["Sadia Islam", "sadia", "Debate Coach", "Gulshan, Dhaka", 4.7, 18, true, ["Bangla", "English"],
      { teach: [["Public Speaking", "EXPERT", 4]], learn: [["Excel & Data Analysis", "BEGINNER"]], pref: { format: "ONLINE", days: ["Wed", "Fri"], timeSlot: "Evenings · 7–9 PM" } }],
    ["Rafiul Karim", "rafiul", "Frontend Developer", "Online", 4.6, 14, false, ["English"],
      { teach: [["UI/UX Design", "ADVANCED", 3]], learn: [["Data Structures & Algorithms", "INTERMEDIATE"]], pref: { format: "ONLINE", days: ["Mon"], timeSlot: "Evenings · 7–9 PM" } }],
    ["Farzana Kabir", "farzana", "UX Researcher", "Banani, Dhaka", 4.8, 11, true, ["English"],
      { teach: [["UI/UX Design", "ADVANCED", 4], ["User Research", "EXPERT", 5]], learn: [["Excel & Data Analysis", "BEGINNER"]], pref: { format: "ONLINE", sessionType: "SMALL_GROUP", days: ["Wed", "Sat"], timeSlot: "Mornings · 9–11 AM" } }],
    ["Tasnim Rahman", "tasnim", "Toastmasters Area Director", "Banani, Dhaka", 4.9, 27, true, ["Bangla", "English"],
      { teach: [["Public Speaking", "EXPERT", 6]], learn: [["Data Structures & Algorithms", "BEGINNER"]], pref: { format: "ONLINE", days: ["Mon", "Wed"], timeSlot: "Evenings · 8–10 PM" } }],
    ["Lamia Akter", "lamia", "UI Designer at Shohoz", "Mirpur, Dhaka", 4.6, 12, true, ["Bangla"],
      { teach: [["UI/UX Design", "ADVANCED", 3], ["Figma", "ADVANCED", 3]], learn: [["Data Structures & Algorithms", "BEGINNER"]], pref: { format: "BOTH", days: ["Mon", "Sat"], timeSlot: "Afternoons · 3–5 PM" } }],
    ["Mahir Hossain", "mahir", "Session Guitarist", "Uttara, Dhaka", 4.5, 9, false, ["Bangla"],
      { teach: [["Guitar", "ADVANCED", 7]], learn: [["Python Programming", "BEGINNER"]], pref: { format: "OFFLINE", days: ["Fri", "Sat"], timeSlot: "Evenings · 6–8 PM", location: "Uttara, Dhaka" } }],
    ["Arif Chowdhury", "arif", "Graphic Designer", "Chattogram", 4.3, 6, false, ["Bangla", "English"],
      { teach: [["UI/UX Design", "INTERMEDIATE", 2]], learn: [["Excel & Data Analysis", "BEGINNER"]], pref: { format: "ONLINE", days: ["Sun", "Tue"], timeSlot: "Evenings · 9–11 PM" } }],
    ["Shafin Ahmed", "shafin", "Student debater", "Mohammadpur, Dhaka", 4.2, 3, false, ["Bangla"],
      { teach: [["Public Speaking", "INTERMEDIATE", 2]], learn: [["Python Programming", "BEGINNER"]], pref: { format: "OFFLINE", days: ["Sat"], timeSlot: "Mornings · 10–12 AM", location: "Mohammadpur, Dhaka" } }],
  ];
  const id: Record<string, string> = {};
  for (const [name, handle, headline, location, ratingAvg, ratingCount, isVerified, languages, x] of partners) {
    const u = await mk({ name, email: `${handle}@dexterity.test`, role: "LEARNER", headline, ratingAvg, ratingCount, isVerified });
    await give(u.id, x, languages, location);
    id[handle] = u.id;
  }

  // read-only reviews for partner profiles (full review system = Module 2 / Feature 3)
  await prisma.partnerReview.createMany({ data: [
    { userId: existing.tanvir.id, reviewerName: "Mahir H.", rating: 5, comment: "Super patient and structured. My Figma skills improved a lot in 4 sessions.", context: "Figma ⇄ JavaScript" },
    { userId: existing.tanvir.id, reviewerName: "Farzana K.", rating: 5, comment: "Great at explaining UX thinking with real examples from his work.", context: "UI/UX ⇄ Statistics" },
    { userId: id["tanvir.hasan"], reviewerName: "Lamia A.", rating: 5, comment: "Made chords click in the first week. Highly recommend!", context: "Guitar ⇄ Figma" },
    { userId: id.sadia, reviewerName: "Tasnim R.", rating: 4, comment: "Practical drills that actually helped me before my presentation.", context: "Public Speaking ⇄ SQL" },
  ] });

  // [M1] requests for Rawnak: two pending, one declined (archived) and one active exchange
  const ago = (h: number) => new Date(Date.now() - h * 3_600_000);
  await prisma.exchangeRequest.create({ data: { senderId: id["tanvir.hasan"], receiverId: rawnak.id, senderTeaches: "Guitar", senderLearns: "Data Structures & Algorithms", format: "ONLINE", schedule: "Weekly · Sat, 6:00 PM", sessions: 6, createdAt: ago(2),
    message: "Hey Amed! I'm preparing for coding interviews and would love DSA help. I've taught guitar for 5 years — happy to start from basic chords!" } });
  await prisma.exchangeRequest.create({ data: { senderId: id.sadia, receiverId: rawnak.id, senderTeaches: "Public Speaking", senderLearns: "Excel & Data Analysis", format: "ONLINE", schedule: "Weekly · Wed, 7:30 PM", sessions: 4, createdAt: ago(26),
    message: "I coach debate and need Excel for my research data. Let's swap — I can help you present with confidence." } });
  await prisma.exchangeRequest.create({ data: { senderId: id.shafin, receiverId: rawnak.id, senderTeaches: "Public Speaking", senderLearns: "Python Programming", format: "OFFLINE", schedule: "Weekly · Sat, 10:00 AM", sessions: 4, createdAt: ago(120), status: "DECLINED", respondedAt: ago(100) } });
  const active = await prisma.exchangeRequest.create({ data: { senderId: id.rafiul, receiverId: rawnak.id, senderTeaches: "UI/UX Design", senderLearns: "Data Structures & Algorithms", format: "ONLINE", schedule: "Weekly · Mon, 7:00 PM", sessions: 6, createdAt: ago(400), status: "ACCEPTED", respondedAt: ago(390) } });
  await prisma.exchange.create({ data: { requestId: active.id, totalSessions: 6, completedSessions: 3, firstSessionAt: ago(380) } });
}

// ─────────────────────────────────────────────────────────────────────────────
// [M4] Member 4 – Module 2 / Feature 4: AI Learning Assistant demo data
// ─────────────────────────────────────────────────────────────────────────────
async function seedAiAssistant(fullstackId: string, jubairId: string) {
  const abdullah = await prisma.user.findUniqueOrThrow({ where: { email: "abdullah@dexterity.test" } });
  // Abdullah is a Pro subscriber of the Full-Stack course → the tutor has real course context + progress
  const pro = await prisma.subscriptionPlan.findFirstOrThrow({ where: { courseId: fullstackId, tier: "PRO" } });
  const start = new Date(Date.now() - 20 * DAY);
  await prisma.subscription.create({ data: { learnerId: abdullah.id, courseId: fullstackId, planId: pro.id, status: "ACTIVE", currentPeriodStart: start, currentPeriodEnd: new Date(start.getTime() + 30 * DAY) } });
  // two earlier classes so progress isn't 0%
  for (const [i, title] of ["Course Kickoff & Setup", "Git & GitHub Workflow"].entries()) {
    await prisma.liveClass.create({ data: { courseId: fullstackId, title, startsAt: new Date(Date.now() - (14 - i * 7) * DAY), durationMin: 90, meetingLink: `https://meet.jit.si/DexterityArsenal-fullstack-past${i + 1}` } });
  }
  const chat = async (title: string, ageH: number, lesson: string, topic: string, turns: [string, string][]) => {
    const at = (k: number) => new Date(Date.now() - ageH * 3_600_000 + k * 60_000);
    await prisma.tutorConversation.create({ data: {
      userId: abdullah.id, courseId: fullstackId, courseTitle: "Full-Stack Development Course", lesson, title, lastTopic: topic,
      createdAt: at(0), updatedAt: at(turns.length * 2),
      messages: { create: [
        { role: "assistant", model: "greeting", content: `Hi Abdullah! I'm Dexter, your AI tutor for **Full-Stack Development Course**. Ask me anything about ${lesson} — or pick one of the suggestions below.`, createdAt: at(0) },
        ...turns.flatMap(([q, a], k) => [{ role: "user", content: q, createdAt: at(2 * k + 1) }, { role: "assistant", model: "dexter-offline", content: a, createdAt: at(2 * k + 2) }]),
      ] },
    } });
  };
  await chat("useEffect cleanup explained", 26, "React Components & State", "use-effect", [["Why do I need a cleanup in useEffect?", "Great question! Here's the short version:\n\n- **useEffect** runs code after React renders — for side effects like fetching, timers or subscriptions.\n- The **dependency array** controls when it re-runs; returning a function gives you a **cleanup** that runs before the next effect or on unmount.\n\n**Rule of thumb:** If an effect starts something (timer, listener, socket), its cleanup must stop it."]]);
  await chat("SQL joins practice", 72, "PostgreSQL & Prisma", "sql-joins", [["When should I use LEFT JOIN instead of INNER JOIN?", "Great question! Here's the short version:\n\n- **INNER JOIN** returns only rows that match in both tables.\n- **LEFT JOIN** returns every row from the left table, with NULLs where the right table has no match.\n\n**Rule of thumb:** Ask: \"Do I want rows with no match?\" — if yes, LEFT JOIN; if no, INNER JOIN."]]);

  // Jubair (instructor) has two earlier AI outlines: one saved as a draft live course, one still a draft outline
  for (const [topic, level, modules, weeks, save] of [["REST APIs with Node.js", "Intermediate", 5, 6, true], ["Intro to Python for Data Analysis", "Beginner", 5, 6, false]] as const) {
    const o = await generateOutline({ topic, level, modules, durationWeeks: weeks, formats: ["Video lessons", "Text articles", "Quizzes"], skills: [] });
    const outline = await prisma.courseOutline.create({ data: {
      instructorId: jubairId, topic, level, durationWeeks: weeks, formats: ["Video lessons", "Text articles", "Quizzes"],
      modules: o.modules as object[], learningOutcomes: o.learningOutcomes, moduleCount: o.modules.length, totalLessons: countLessons(o.modules),
      generatedBy: o.generatedBy, generationMs: o.generationMs, createdAt: new Date(Date.now() - (save ? 9 : 2) * DAY), updatedAt: new Date(Date.now() - (save ? 9 : 2) * DAY),
    } });
    if (save) {
      const course = await prisma.liveCourse.create({ data: {
        instructorId: jubairId, title: topic, status: "DRAFT", description: `A ${level.toLowerCase()} live course on ${topic}, drafted with the AI outline generator.`,
        whatYouGet: o.learningOutcomes, skills: ["Node.js", "Express", "REST"], faqs: [],
        plans: { create: [{ tier: "BASIC", name: "Basic Plan", priceCents: 999, features: ["Weekly live classes", "Class recordings"] }] },
      } });
      await prisma.courseOutline.update({ where: { id: outline.id }, data: { status: "SAVED_TO_COURSE", liveCourseId: course.id } });
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// [M1] Member 1 – Module 2 / Feature 1: Course Creation & Marketplace demo data
// ─────────────────────────────────────────────────────────────────────────────
type LessonSeed = [title: string, type: "VIDEO" | "TEXT" | "QUIZ", min: number, preview?: boolean];
type CourseSeed = {
  by: string; title: string; subtitle: string; category: string; level: "BEGINNER" | "INTERMEDIATE" | "ADVANCED"; price: number; was?: number;
  color: string; learners: number; rating: number; ratingCount: number; publishedDaysAgo: number; learn: string[]; sections: [string, LessonSeed[]][];
};

async function seedCourseMarketplace() {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const user = (handle: string) => prisma.user.findUniqueOrThrow({ where: { email: `${handle}@dexterity.test` } });
  // sample media → uploads/courses (reset-data.sh wipes uploads/, the seed puts the demo files back)
  const dir = (d: string) => { const p = path.join(process.cwd(), "uploads", "courses", d); fs.mkdirSync(p, { recursive: true }); return p; };
  const sample = (f: string) => path.join(process.cwd(), "sample", "course", f);
  const copy = (f: string, d: string, as = f) => { const to = path.join(dir(d), as); fs.copyFileSync(sample(f), to); return { path: to, bytes: fs.statSync(to).size }; };
  const sharedVideo = copy("demo-lesson.mp4", "videos", "seed-demo-lesson.mp4");

  const quiz = (topic: string) => [
    { question: `Which of these is the best first step when learning ${topic}?`, options: ["Memorise every term", "Understand the core idea with a small example", "Skip the basics"], answer: 1 },
    { question: "What helps you remember a new skill best?", options: ["Practising it on a small project", "Reading about it once", "Watching without trying"], answer: 0 },
  ];
  const text = (title: string) => `### ${title}\n\nThis reading summarises the key ideas of the section.\n\n- Start with the goal: what problem are we solving?\n- Work through a small, concrete example.\n- Write down one thing you will try in your own project.\n\n**Tip:** keep your notes in the Notes tab next to the lesson.`;

  async function course(c: CourseSeed, status: "PUBLISHED" | "PENDING_REVIEW" = "PUBLISHED") {
    const ins = await user(c.by);
    const vc = await prisma.videoCourse.create({ data: {
      instructorId: ins.id, title: c.title, subtitle: c.subtitle, description: c.subtitle, category: c.category, level: c.level, language: "Bangla + English",
      priceBdt: c.price, compareAtBdt: c.was ?? null, offerEndsAt: c.was ? new Date(Date.now() + 2 * DAY) : null, thumbColor: c.color, whatYouLearn: c.learn,
      status, learners: c.learners, ratingAvg: c.rating, ratingCount: c.ratingCount,
      submittedAt: new Date(Date.now() - (c.publishedDaysAgo + 2) * DAY), publishedAt: status === "PUBLISHED" ? new Date(Date.now() - c.publishedDaysAgo * DAY) : null,
      createdAt: new Date(Date.now() - (c.publishedDaysAgo + 5) * DAY),
    } });
    const lessons: { id: string; title: string }[] = [];
    for (const [si, [stitle, ls]] of c.sections.entries()) {
      const s = await prisma.videoSection.create({ data: { courseId: vc.id, title: stitle, order: si + 1 } });
      for (const [li, [title, type, min, preview]] of ls.entries()) {
        const l = await prisma.videoLesson.create({ data: {
          sectionId: s.id, title, type, order: li + 1, durationMin: min, isPreview: !!preview,
          ...(type === "VIDEO" ? { videoPath: sharedVideo.path, videoName: "lesson.mp4", videoBytes: sharedVideo.bytes } : {}),
          ...(type === "TEXT" ? { body: text(title) } : {}), ...(type === "QUIZ" ? { quiz: quiz(c.title) } : {}),
        } });
        lessons.push(l);
      }
    }
    return { ...vc, lessons };
  }

  const V = (t: string, m: number, p?: boolean): LessonSeed => [t, "VIDEO", m, p];
  const T = (t: string, m: number): LessonSeed => [t, "TEXT", m];
  const Q = (t: string, m: number): LessonSeed => [t, "QUIZ", m];

  // Figma 2.2 / 2.3 flagship course: 5 sections · 32 lessons
  const uiux = await course({
    by: "tanvir", title: "UI/UX Design Fundamentals with Figma", subtitle: "Go from zero to designing real app screens: research, wireframes, visual design and clickable prototypes.",
    category: "Design", level: "BEGINNER", price: 1999, was: 3499, color: "pink", learners: 1240, rating: 4.9, ratingCount: 1240, publishedDaysAgo: 60,
    learn: ["Understand UX research and user personas", "Create wireframes and user flows", "Apply color, typography and layout", "Build interactive prototypes in Figma"],
    sections: [
      ["Introduction to UX & UI", [V("Welcome & course overview", 4, true), V("What is UX vs UI?", 9, true), T("Reading: The design process", 8), V("Tour of Figma", 15), Q("Section 1 quiz", 12)]],
      ["User Research & Personas", [V("What is user research?", 9), V("Interviews & surveys", 14), V("Creating user personas", 16), V("Empathy maps", 11), V("Journey mapping", 17), Q("Section quiz", 10)]],
      ["Wireframing & User Flows", [V("Low vs high fidelity", 12), V("Sketching wireframes", 18), V("User flows in FigJam", 21), T("Reading: Information architecture", 10), V("Wireframing a sign-up flow", 24), V("Feedback & iteration", 15), Q("Section quiz", 10)]],
      ["Visual Design in Figma", [V("Color theory for UI", 17), V("Typography that reads well", 16), V("Spacing & layout grids", 19), V("Auto layout", 22), V("Components & variants", 24), T("Reading: Accessibility basics", 9), V("Designing the home screen", 25), Q("Section quiz", 10)]],
      ["Prototyping & Handoff", [V("Prototype connections", 14), V("Smart animate", 13), V("Usability testing your prototype", 18), V("Developer handoff", 16), T("Reading: Building your portfolio", 12), Q("Final quiz", 15)]],
    ],
  });
  const personas = uiux.lessons.find((l) => l.title === "Creating user personas")!;
  for (const f of ["Persona_Template.pdf", "User_Research_Plan.pdf"]) {
    const c = copy(f, "resources", `seed-${f}`);
    await prisma.lessonResource.create({ data: { lessonId: personas.id, name: f, path: c.path, bytes: c.bytes } });
  }

  const S3 = (a: string, b: string, c: string, topic: string): [string, LessonSeed[]][] => [
    [a, [V(`Welcome to ${topic}`, 5, true), V(`${a}: the big picture`, 12), T(`Reading: ${a} cheat sheet`, 8)]],
    [b, [V(`${b} step by step`, 16), V(`${b} in practice`, 18), V(`Common mistakes`, 11)]],
    [c, [V(`${c} walkthrough`, 20), T(`Reading: Next steps`, 7), Q("Final quiz", 10)]],
  ];
  const catalogue: CourseSeed[] = [
    { by: "lamia", title: "Design Systems for Product Teams", subtitle: "Build and scale a design system your developers will love.", category: "Design", level: "INTERMEDIATE", price: 2499, color: "sky", learners: 612, rating: 4.7, ratingCount: 612, publishedDaysAgo: 90, learn: ["Plan tokens, components and documentation", "Build a component library in Figma", "Roll a system out to a team"], sections: S3("Foundations & tokens", "Components & variants", "Documentation & rollout", "design systems") },
    { by: "tanvir", title: "User Research & Usability Testing", subtitle: "Plan studies, run interviews and turn findings into design decisions.", category: "Design", level: "BEGINNER", price: 1499, was: 1999, color: "orange", learners: 430, rating: 4.8, ratingCount: 430, publishedDaysAgo: 10, learn: ["Write a research plan", "Run user interviews", "Test prototypes with real users"], sections: S3("Research planning", "Interviews & surveys", "Usability testing", "user research") },
    { by: "lamia", title: "Mobile App UI: From Wireframe to Prototype", subtitle: "Design a complete mobile app in Figma, screen by screen.", category: "Design", level: "INTERMEDIATE", price: 2999, color: "violet", learners: 905, rating: 4.6, ratingCount: 905, publishedDaysAgo: 120, learn: ["Design for iOS and Android", "Build reusable mobile components", "Prototype gestures and transitions"], sections: S3("Mobile patterns", "Designing the screens", "Prototyping on device", "mobile UI") },
    { by: "arif", title: "UX Writing: Words That Work", subtitle: "Write clear buttons, errors and onboarding that users understand.", category: "Design", level: "BEGINNER", price: 0, color: "emerald", learners: 221, rating: 4.5, ratingCount: 221, publishedDaysAgo: 45, learn: ["Write clear microcopy", "Fix confusing error messages", "Set a voice & tone"], sections: S3("Why words matter", "Microcopy", "Voice & tone", "UX writing") },
    { by: "tanvir", title: "Advanced Prototyping in Figma", subtitle: "Variables, conditional logic and realistic interactions.", category: "Design", level: "ADVANCED", price: 2199, color: "pink", learners: 377, rating: 4.9, ratingCount: 377, publishedDaysAgo: 75, learn: ["Use variables and conditions", "Build realistic micro-interactions", "Prototype complete user journeys"], sections: S3("Variables", "Conditional logic", "Advanced interactions", "advanced prototyping") },
    { by: "nusrat", title: "Python for Data Analysis with Pandas", subtitle: "Clean, explore and visualise real datasets with Python.", category: "Data Science", level: "BEGINNER", price: 1799, was: 2499, color: "indigo", learners: 1530, rating: 4.8, ratingCount: 1530, publishedDaysAgo: 150, learn: ["Load and clean data with Pandas", "Group, filter and summarise", "Make clear charts"], sections: S3("Python & Jupyter basics", "Pandas DataFrames", "Charts & reporting", "data analysis") },
    { by: "nusrat", title: "Machine Learning Basics", subtitle: "Train your first models with scikit-learn — no heavy maths.", category: "Data Science", level: "INTERMEDIATE", price: 2499, color: "violet", learners: 860, rating: 4.7, ratingCount: 860, publishedDaysAgo: 100, learn: ["Split data the right way", "Train and evaluate models", "Avoid overfitting"], sections: S3("How ML works", "Training models", "Evaluating models", "machine learning") },
    { by: "jubair", title: "JavaScript Essentials", subtitle: "The modern JavaScript you need before React and Node.js.", category: "Programming", level: "BEGINNER", price: 1299, color: "orange", learners: 2104, rating: 4.9, ratingCount: 2104, publishedDaysAgo: 200, learn: ["Variables, functions and arrays", "Async code with promises", "Work with the DOM"], sections: S3("JavaScript basics", "Functions & arrays", "Async JavaScript", "JavaScript") },
    { by: "mahir", title: "Guitar for Absolute Beginners", subtitle: "Your first chords, strumming patterns and songs.", category: "Music", level: "BEGINNER", price: 999, color: "emerald", learners: 318, rating: 4.6, ratingCount: 318, publishedDaysAgo: 30, learn: ["Hold and tune the guitar", "Play 8 open chords", "Strum along to songs"], sections: S3("Getting started", "Chords & strumming", "Your first songs", "guitar") },
    { by: "tasnim", title: "Public Speaking with Confidence", subtitle: "Structure talks, handle nerves and speak like a leader.", category: "Soft Skills", level: "BEGINNER", price: 1199, color: "sky", learners: 540, rating: 4.8, ratingCount: 540, publishedDaysAgo: 20, learn: ["Structure a clear talk", "Handle stage fright", "Use voice and body language"], sections: S3("Structuring a talk", "Delivery", "Q&A and nerves", "public speaking") },
    { by: "tasnim", title: "Spoken English for Professionals", subtitle: "Meetings, interviews and presentations in confident English.", category: "Languages", level: "INTERMEDIATE", price: 799, color: "indigo", learners: 690, rating: 4.5, ratingCount: 690, publishedDaysAgo: 140, learn: ["Speak up in meetings", "Answer interview questions", "Present in English"], sections: S3("Everyday office English", "Meetings & calls", "Interviews & presentations", "spoken English") },
    { by: "jubair", title: "Freelancing 101: Your First Client", subtitle: "Profiles, proposals and pricing for new freelancers.", category: "Business", level: "BEGINNER", price: 0, color: "orange", learners: 1180, rating: 4.7, ratingCount: 1180, publishedDaysAgo: 160, learn: ["Build a winning profile", "Write proposals that get replies", "Price your work"], sections: S3("Getting started", "Proposals", "Pricing & delivery", "freelancing") },
  ];
  const made: Record<string, Awaited<ReturnType<typeof course>>> = {};
  for (const c of catalogue) made[c.title] = await course(c);

  // Waiting for admin review (Postman folder 7 approves it)
  await course({ by: "lamia", title: "Figma Auto Layout Masterclass", subtitle: "Responsive components with auto layout, constraints and variants.", category: "Design", level: "INTERMEDIATE", price: 1599, color: "violet", learners: 0, rating: 0, ratingCount: 0, publishedDaysAgo: 0, learn: ["Master auto layout", "Build responsive components", "Combine variants and constraints"], sections: S3("Auto layout basics", "Responsive components", "Real-world layouts", "auto layout") }, "PENDING_REVIEW");

  // Rawnak bought the UI/UX course: section 1 done + 2 lessons of section 2, one lesson a day → 5-day streak (Figma 2.3)
  const rawnak = await user("rawnak");
  const e = await prisma.courseEnrollment.create({ data: { userId: rawnak.id, courseId: uiux.id, pricePaid: 1999, paymentRef: "MOCK-SEED01", enrolledAt: new Date(Date.now() - 7 * DAY), lastLessonId: personas.id } });
  const doneLessons = uiux.lessons.slice(0, 7);
  for (const [i, l] of doneLessons.entries()) {
    await prisma.lessonProgress.create({ data: { enrollmentId: e.id, lessonId: l.id, completedAt: new Date(Date.now() - Math.max(0, 4 - Math.floor(i / 1.5)) * DAY - 3_600_000) } });
  }
  await prisma.lessonNote.create({ data: { userId: rawnak.id, lessonId: uiux.lessons[1].id, body: "UX = how it works and feels, UI = how it looks. Both start from the user's goal." } });

  // other learners (so instructors see sales, and Lina has a finished course)
  const lina = await user("learner");
  const js = made["JavaScript Essentials"];
  const le = await prisma.courseEnrollment.create({ data: { userId: lina.id, courseId: js.id, pricePaid: 1299, paymentRef: "MOCK-SEED02", enrolledAt: new Date(Date.now() - 20 * DAY) } });
  await prisma.lessonProgress.createMany({ data: js.lessons.map((l, i) => ({ enrollmentId: le.id, lessonId: l.id, completedAt: new Date(Date.now() - (19 - i) * DAY) })) });
  await prisma.courseEnrollment.create({ data: { userId: lina.id, courseId: uiux.id, pricePaid: 1999, paymentRef: "MOCK-SEED03" } });
  const abdullah = await user("abdullah");
  await prisma.courseEnrollment.create({ data: { userId: abdullah.id, courseId: js.id, pricePaid: 1299, paymentRef: "MOCK-SEED04" } });
  await prisma.courseWishlist.create({ data: { userId: rawnak.id, courseId: made["Advanced Prototyping in Figma"].id } });

  // Rawnak's own draft (Figma 2.4): 4 lessons ready + "2.2 Writing your first function" still needs its video
  const draft = await prisma.videoCourse.create({ data: {
    instructorId: rawnak.id, title: "Python for Beginners: Zero to Projects", subtitle: "Learn Python from scratch and build 5 real projects.",
    description: "Learn Python from scratch and build 5 real projects.", category: "Programming", level: "BEGINNER", language: "Bangla + English",
    priceBdt: 1499, thumbColor: "emerald", whatYouLearn: ["Write Python programs from scratch", "Use loops, functions and lists", "Build 5 small projects"],
  } });
  const ownVideo = (as: string) => copy("demo-lesson.mp4", "videos", as);
  const s1 = await prisma.videoSection.create({ data: { courseId: draft.id, title: "Getting started with Python", order: 1 } });
  const v1 = ownVideo("seed-py-1-1.mp4"), v2 = ownVideo("seed-py-1-2.mp4"), v3 = ownVideo("seed-py-2-1.mp4");
  await prisma.videoLesson.create({ data: { sectionId: s1.id, order: 1, title: "Installing Python & VS Code", type: "VIDEO", durationMin: 8, isPreview: true, videoPath: v1.path, videoName: "installing-python.mp4", videoBytes: v1.bytes } });
  await prisma.videoLesson.create({ data: { sectionId: s1.id, order: 2, title: "Variables & data types", type: "VIDEO", durationMin: 12, videoPath: v2.path, videoName: "variables.mp4", videoBytes: v2.bytes } });
  const cheat = await prisma.videoLesson.create({ data: { sectionId: s1.id, order: 3, title: "Python syntax cheat sheet", type: "TEXT", durationMin: 5, body: "### Python syntax cheat sheet\n\n- `print()` shows output, `input()` reads it\n- Indentation (4 spaces) marks a block\n- `if / elif / else`, `for`, `while`\n- `def name(args):` defines a function" } });
  const cs = copy("Python_Syntax_Cheat_Sheet.pdf", "resources", "seed-Python_Syntax_Cheat_Sheet.pdf");
  await prisma.lessonResource.create({ data: { lessonId: cheat.id, name: "Python_Syntax_Cheat_Sheet.pdf", path: cs.path, bytes: cs.bytes } });
  const s2 = await prisma.videoSection.create({ data: { courseId: draft.id, title: "Control flow & functions", order: 2 } });
  await prisma.videoLesson.create({ data: { sectionId: s2.id, order: 1, title: "If/else and loops", type: "VIDEO", durationMin: 17, videoPath: v3.path, videoName: "if-else-loops.mp4", videoBytes: v3.bytes } });
  await prisma.videoLesson.create({ data: { sectionId: s2.id, order: 2, title: "Writing your first function", type: "VIDEO", durationMin: 0 } });
}

// ─────────────────────────────────────────────────────────────────────────────
// [M4] Member 4 – Module 3 / Feature 4: Task Milestone & Work Submission demo data
// (the hired tasks themselves belong to [M1] Module 3 – Task-Based Hiring Marketplace)
// ─────────────────────────────────────────────────────────────────────────────
async function seedTaskMilestones() {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const user = (h: string) => prisma.user.findUniqueOrThrow({ where: { email: `${h}@dexterity.test` } });
  const [abdullah, lina, lamia, arif, jubair] = await Promise.all(["abdullah", "learner", "lamia", "arif", "jubair"].map(user));
  const dir = path.join(process.cwd(), "uploads", "task-work");
  fs.mkdirSync(dir, { recursive: true });
  const file = (name: string, mime: string) => {
    const to = path.join(dir, `seed-${name}`);
    fs.copyFileSync(path.join(process.cwd(), "sample", "task-work", name), to);
    return { name, path: to, bytes: fs.statSync(to).size, mime };
  };
  const at = (days: number, hour = 11) => { const d = new Date(Date.now() + days * DAY); d.setHours(hour, 0, 0, 0); return d; };
  const act = (taskId: string, actorId: string | null, type: string, message: string, createdAt: Date, milestoneId?: string) =>
    prisma.taskActivity.create({ data: { taskId, actorId, type, message, createdAt, milestoneId } });

  // 1) Abdullah is the FREELANCER – milestone 2 came back with a revision request (demo: he submits v2)
  const clinic = await prisma.task.create({ data: {
    clientId: lina.id, hiredUserId: abdullah.id, title: "Next.js booking dashboard for a dental clinic",
    description: "SmileCare Dental needs a web dashboard where reception staff can see the appointment calendar, add bookings and track no-shows. Next.js + PostgreSQL, deployed on Vercel.",
    category: "Programming", skills: ["Next.js", "React", "PostgreSQL", "Prisma"], budgetBdt: 45000, agreedAmountBdt: 40000,
    deadline: at(24), status: "IN_PROGRESS", hiredAt: at(-12), planStatus: "ACTIVE", planLockedAt: at(-11), createdAt: at(-16),
  } });
  const c1 = await prisma.taskMilestone.create({ data: { taskId: clinic.id, order: 1, title: "Wireframes & project setup", description: "Agree on the screens before any code is written.", deliverables: ["Wireframes for dashboard, calendar and booking form", "Repository with Next.js + Prisma setup"], amountBdt: 6000, dueDate: at(-8), status: "APPROVED", startedAt: at(-11), approvedAt: at(-8), releasedBdt: 6000 } });
  await prisma.milestoneSubmission.create({ data: { milestoneId: c1.id, freelancerId: abdullah.id, version: 1, message: "Wireframes for the 3 main screens are in the PDF. The repo is set up with Next.js 15, Prisma and a seeded database.", links: ["https://github.com/abdullah-dev/smilecare-dashboard"], status: "APPROVED", feedback: "Looks great, go ahead!", reviewedAt: at(-8), createdAt: at(-9), files: { create: [file("clinic-wireframes.pdf", "application/pdf")] } } });
  const c2 = await prisma.taskMilestone.create({ data: { taskId: clinic.id, order: 2, title: "Frontend pages", description: "Dashboard, appointment calendar and booking form, responsive.", deliverables: ["Dashboard with today's numbers", "Monthly appointment calendar", "Booking form with validation", "Preview deployment link"], amountBdt: 14000, dueDate: at(3, 18), status: "REVISION_REQUESTED", startedAt: at(-8) } });
  await prisma.milestoneSubmission.create({ data: { milestoneId: c2.id, freelancerId: abdullah.id, version: 1, message: "All three pages are done and deployed to a preview link. Screenshot of the calendar attached.", links: ["https://smilecare-preview.vercel.app"], status: "REVISION_REQUESTED", feedback: "Nice work! Two changes please: our week starts on Saturday, and the buttons should use our teal brand colour (#0D9488) instead of purple.", reviewedAt: at(-1, 15), createdAt: at(-2, 20), files: { create: [file("clinic-dashboard-v1.png", "image/png")] } } });
  const c3 = await prisma.taskMilestone.create({ data: { taskId: clinic.id, order: 3, title: "Backend & integration", deliverables: ["Appointments API with Prisma", "Pages connected to the API", "Login for reception staff"], amountBdt: 12000, dueDate: at(13, 18) } });
  await prisma.taskMilestone.create({ data: { taskId: clinic.id, order: 4, title: "Testing & handover", deliverables: ["Fixes from the clinic's testing", "Source code + handover guide"], amountBdt: 8000, dueDate: at(22, 18) } });
  await act(clinic.id, lina.id, "HIRED", "Hired Md. Abdullah for BDT 40,000", at(-12));
  await act(clinic.id, lina.id, "PLAN_CREATED", "Planned 4 milestones (BDT 40,000)", at(-11, 10));
  await act(clinic.id, lina.id, "WORK_STARTED", 'Plan locked with 4 milestones · milestone 1 "Wireframes & project setup" started', at(-11, 10), c1.id);
  await act(clinic.id, abdullah.id, "SUBMITTED", "Submitted work for milestone 1: Wireframes & project setup · 1 file", at(-9), c1.id);
  await act(clinic.id, lina.id, "APPROVED", 'Approved "Wireframes & project setup" · BDT 6,000 released', at(-8), c1.id);
  await act(clinic.id, null, "MILESTONE_STARTED", 'Milestone 2 "Frontend pages" started', at(-8), c2.id);
  await act(clinic.id, abdullah.id, "SUBMITTED", "Submitted work for milestone 2: Frontend pages · 1 file", at(-2, 20), c2.id);
  await act(clinic.id, lina.id, "REVISION_REQUESTED", 'Asked for changes on v1 of "Frontend pages"', at(-1, 15), c2.id);
  void c3;

  // 2) Abdullah is the CLIENT – milestone 2 is waiting for his review (demo: approve → BDT 4,800 released)
  const brand = await prisma.task.create({ data: {
    clientId: abdullah.id, hiredUserId: lamia.id, title: "Logo & brand kit for Dexterity Study Circle",
    description: "A simple, friendly logo and a one-page brand guide for our university study group (social media + posters).",
    category: "Design", skills: ["Logo design", "Figma", "Branding"], budgetBdt: 15000, agreedAmountBdt: 12000,
    deadline: at(12), status: "IN_PROGRESS", hiredAt: at(-9), planStatus: "ACTIVE", planLockedAt: at(-9), createdAt: at(-13),
  } });
  const b1 = await prisma.taskMilestone.create({ data: { taskId: brand.id, order: 1, title: "Research & first concepts", deliverables: ["Mood board", "2–3 first logo concepts"], amountBdt: 3600, dueDate: at(-5, 18), status: "APPROVED", startedAt: at(-9), approvedAt: at(-5), releasedBdt: 3600 } });
  await prisma.milestoneSubmission.create({ data: { milestoneId: b1.id, freelancerId: lamia.id, version: 1, message: "Here are three first directions with a short mood board. My favourite is the circle mark.", links: ["https://www.figma.com/file/brand-study-circle"], status: "APPROVED", feedback: "Let's go with the circle mark (A) and try a blue version too.", reviewedAt: at(-5), createdAt: at(-6) } });
  const b2 = await prisma.taskMilestone.create({ data: { taskId: brand.id, order: 2, title: "Refined design", description: "Refine the chosen circle mark in two colourways.", deliverables: ["Chosen concept refined with feedback", "Colour and typeface choices"], amountBdt: 4800, dueDate: at(2, 18), status: "SUBMITTED", startedAt: at(-5) } });
  await prisma.milestoneSubmission.create({ data: { milestoneId: b2.id, freelancerId: lamia.id, version: 1, message: "Refined the circle mark in violet and sky blue, and wrote down the colours and type in a one-page guide. Let me know which colourway you prefer!", links: [], createdAt: at(-1, 19), files: { create: [file("logo-refined.png", "image/png"), file("brand-guide.pdf", "application/pdf")] } } });
  await prisma.taskMilestone.create({ data: { taskId: brand.id, order: 3, title: "Final files", deliverables: ["Final logo files (PNG, SVG, PDF)", "Social media profile & cover images"], amountBdt: 3600, dueDate: at(10, 18) } });
  await act(brand.id, abdullah.id, "HIRED", "Hired Lamia Akter for BDT 12,000", at(-9, 9));
  await act(brand.id, abdullah.id, "WORK_STARTED", 'Plan locked with 3 milestones · milestone 1 "Research & first concepts" started', at(-9, 10), b1.id);
  await act(brand.id, lamia.id, "SUBMITTED", "Submitted work for milestone 1: Research & first concepts", at(-6), b1.id);
  await act(brand.id, abdullah.id, "APPROVED", 'Approved "Research & first concepts" · BDT 3,600 released', at(-5), b1.id);
  await act(brand.id, lamia.id, "SUBMITTED", "Submitted work for milestone 2: Refined design · 2 files", at(-1, 19), b2.id);

  // 3) Abdullah is the CLIENT – just hired, no plan yet (demo: "Suggest a plan" → edit → Start work)
  const blog = await prisma.task.create({ data: {
    clientId: abdullah.id, hiredUserId: arif.id, title: "10 blog posts about effective study habits",
    description: "Ten 800-word blog posts for students: spaced repetition, Pomodoro, active recall, sleep, exam planning… Friendly tone, simple English, SEO titles.",
    category: "Writing", skills: ["Content writing", "SEO", "Education"], budgetBdt: 10000, agreedAmountBdt: 8000,
    deadline: at(21), status: "IN_PROGRESS", hiredAt: at(-1), planStatus: "DRAFT", createdAt: at(-4),
  } });
  await act(blog.id, abdullah.id, "HIRED", "Hired Arif Chowdhury for BDT 8,000", at(-1));

  // 4) Abdullah was the FREELANCER on a finished project (history)
  const fix = await prisma.task.create({ data: {
    clientId: jubair.id, hiredUserId: abdullah.id, title: "Fix Prisma migrations & seed script",
    description: "Our Prisma migrations fail on a fresh database and the seed script is slow. Fix both and document the steps.",
    category: "Programming", skills: ["Prisma", "PostgreSQL", "TypeScript"], budgetBdt: 6000, agreedAmountBdt: 5000,
    deadline: at(-18), status: "COMPLETED", hiredAt: at(-30), completedAt: at(-20), planStatus: "ACTIVE", planLockedAt: at(-30), createdAt: at(-33),
  } });
  for (const [i, [title, amount, due]] of ([["Fix the migrations", 3000, -25], ["Faster seed script + README", 2000, -20]] as [string, number, number][]).entries()) {
    const m = await prisma.taskMilestone.create({ data: { taskId: fix.id, order: i + 1, title, deliverables: [title], amountBdt: amount, dueDate: at(due + 1, 18), status: "APPROVED", startedAt: at(due - 4), approvedAt: at(due), releasedBdt: amount } });
    await prisma.milestoneSubmission.create({ data: { milestoneId: m.id, freelancerId: abdullah.id, version: 1, message: `${title}: done, see the pull request.`, links: ["https://github.com/Arjensd/Dexterity-Arsenal/pulls"], status: "APPROVED", reviewedAt: at(due), createdAt: at(due - 1) } });
  }
  await act(fix.id, null, "COMPLETED", "Project completed · BDT 5,000 paid in total", at(-20));
}

// ─────────────────────────────────────────────────────────────────────────────
// [M4] Member 4 – Module 1 / Feature 4 (part 2): Skill Assessment Quiz demo data
// ─────────────────────────────────────────────────────────────────────────────
async function seedSkillAssessments() {
  const { bankFor, drawQuestions } = await import("../src/services/skillBank");
  const user = (h: string) => prisma.user.findUniqueOrThrow({ where: { email: `${h}@dexterity.test` } });
  const [abdullah, jubair, nusrat, tanvir] = await Promise.all(["abdullah", "jubair", "nusrat", "tanvir"].map(user));
  // Abdullah's profile skills (normally filled from his parsed resume – re-parsing replaces them)
  await prisma.user.update({ where: { id: abdullah.id }, data: { skills: ["React.js", "Next.js", "TypeScript", "Node.js", "SQL"] } });
  /** a finished attempt with `correct` right answers */
  const attempt = async (userId: string, skill: string, correct: number, hoursAgo: number) => {
    const bank = bankFor(skill)!;
    const qs = drawQuestions(bank, 5);
    const answers = qs.map((q, i) => (i < correct ? q.answer : (q.answer + 1) % q.options.length));
    const done = new Date(Date.now() - hoursAgo * 3_600_000);
    await prisma.skillAssessment.create({ data: {
      userId, skill: bank.label, skillKey: bank.key, questions: qs, answers, score: correct, total: 5,
      status: correct >= 4 ? "PASSED" : "FAILED", startedAt: new Date(done.getTime() - 4 * 60_000), expiresAt: new Date(done.getTime() + 60_000), submittedAt: done,
    } });
  };
  await attempt(abdullah.id, "React.js", 5, 72); // passed 3 days ago → badge
  await attempt(abdullah.id, "Node.js", 2, 3); // failed 3 hours ago → retry in ~21 h
  // verified instructors with badges (shown on their Marketplace profiles)
  await attempt(jubair.id, "JavaScript", 5, 240);
  await attempt(jubair.id, "Node.js", 4, 200);
  await attempt(jubair.id, "React", 3, 190); // failed once…
  await attempt(jubair.id, "React", 4, 160); // …passed later
  await attempt(nusrat.id, "Python", 5, 300);
  await attempt(nusrat.id, "SQL", 4, 280);
  await attempt(tanvir.id, "Figma", 5, 150);
}

// ─────────────────────────────────────────────────────────────────────────────
// [M1] Member 1 – Module 3 / Feature 1: Task-Based Hiring Marketplace demo data
// ─────────────────────────────────────────────────────────────────────────────
async function seedTaskMarketplace() {
  const user = (h: string) => prisma.user.findUniqueOrThrow({ where: { email: `${h}@dexterity.test` } });
  const [rawnak, abdullah, jubair, nusrat, tanvir, lina, omar, lamia, arif, mahir, tasnim, farzana] = await Promise.all(
    ["rawnak", "abdullah", "jubair", "nusrat", "tanvir", "learner", "learner2", "lamia", "arif", "mahir", "tasnim", "farzana"].map(user));
  const ago = (days: number, hour = 10) => { const d = new Date(Date.now() - days * DAY); d.setHours(hour, 0, 0, 0); return d; };
  const task = (clientId: string, title: string, category: string, skills: string[], budgetBdt: number, inDays: number, postedDaysAgo: number, description: string) =>
    prisma.task.create({ data: { clientId, title, category, skills, budgetBdt, deadline: new Date(Date.now() + inDays * DAY), createdAt: ago(postedDaysAgo), description } });
  /** a proposal with its negotiation: offers = [fromUserId, amount, days, message?][]; the last one stays OPEN unless closed */
  const apply = async (taskId: string, freelancerId: string, coverLetter: string, offers: [string, number, number, string?][], status: "PENDING" | "NEGOTIATING" | "HIRED" | "REJECTED" | "WITHDRAWN" = offers.length > 1 ? "NEGOTIATING" : "PENDING", daysAgo = 2, rejectReason?: string) => {
    const a = await prisma.taskApplication.create({ data: { taskId, freelancerId, coverLetter, bidBdt: offers[0][1], deliveryDays: offers[0][2], status, rejectReason, createdAt: ago(daysAgo) } });
    for (const [i, [from, amountBdt, deliveryDays, message]] of offers.entries()) {
      const last = i === offers.length - 1;
      await prisma.taskOffer.create({ data: { applicationId: a.id, fromUserId: from, amountBdt, deliveryDays, message: message ?? (i === 0 ? "My proposal" : null), createdAt: new Date(ago(daysAgo).getTime() + i * 5 * 3_600_000),
        status: !last ? "SUPERSEDED" : status === "HIRED" ? "ACCEPTED" : status === "PENDING" || status === "NEGOTIATING" ? "OPEN" : "DECLINED" } });
    }
    return a;
  };

  // 1) Rawnak is the CLIENT – 4 proposals, negotiating with Abdullah (demo: accept 21,000 → hired → milestone workspace)
  const site = await task(rawnak.id, "Build a portfolio website for my design studio", "Programming", ["Next.js", "React.js", "Tailwind CSS", "Responsive design"], 25000, 20, 3,
    "I run a small design studio and need a fast portfolio website: home, projects gallery with filters, about, and a contact form that emails me. Must look great on phones. Please share similar work.");
  await apply(site.id, abdullah.id, "I build Next.js + Tailwind sites every week — see the SmileCare dashboard I'm doing now. I can deliver all pages in 10 days with a preview link after day 4.",
    [[abdullah.id, 22000, 10], [rawnak.id, 20000, 12, "Could you do BDT 20,000 if I give you 2 more days?"], [abdullah.id, 21000, 12, "Let's meet in the middle at 21,000 with 12 days."]], "NEGOTIATING", 3);
  await apply(site.id, jubair.id, "Full-stack developer with 8 years of experience. I'll deliver a polished site in a week, including SEO basics.", [[jubair.id, 24000, 7]], "PENDING", 2);
  await apply(site.id, lamia.id, "I'm a UI designer and can design + build it in Framer or Next.js. Portfolio sites are my favourite projects.", [[lamia.id, 18000, 14]], "PENDING", 2);
  await apply(site.id, mahir.id, "I'm learning web development and would love to build this at a lower price. I'll work carefully.", [[mahir.id, 12000, 21]], "PENDING", 1);
  // 2) Rawnak is the CLIENT – a small fresh task
  const sheets = await task(rawnak.id, "Python script to clean our class attendance sheets", "Data Science", ["Python", "Pandas", "Excel"], 3000, 7, 1,
    "We have 12 Excel attendance sheets with different column names and typos in student IDs. I need a Python script that merges them into one clean sheet and flags duplicates.");
  await apply(sheets.id, nusrat.id, "Data scientist here — this is a 2-hour job with Pandas. I'll include a short README so you can rerun it every semester.", [[nusrat.id, 2500, 2]], "PENDING", 0);

  // 3) Rawnak is the FREELANCER – the client countered; it's Rawnak's move (demo: accept or counter)
  const photos = await task(nusrat.id, "Python script to rename and sort 2,000 photos", "Programming", ["Python", "Automation"], 4500, 9, 4,
    "My field-work photos have random names. I need a script that renames them by date taken (EXIF) and sorts them into folders by month. Windows and Mac.");
  await apply(photos.id, rawnak.id, "I teach Python and write automation scripts like this often. I'll use Pillow for EXIF dates and test it on both Windows and Mac.",
    [[rawnak.id, 4000, 5], [nusrat.id, 3500, 5, "Budget is a bit tight this month — would BDT 3,500 work?"]], "NEGOTIATING", 3);
  // 4) Rawnak is the FREELANCER – declined
  const translate = await task(lina.id, "Translate 20 pages of course notes to Bangla", "Writing", ["Translation", "Bangla", "English"], 5000, 14, 6,
    "English lecture notes on biology need a natural Bangla translation for first-year students. Diagrams don't need changes.");
  await apply(translate.id, rawnak.id, "Native Bangla speaker; I translate my own Python tutorials. I can finish in a week.", [[rawnak.id, 5000, 7]], "REJECTED", 5, "I need someone with translation experience in biology.");
  await apply(translate.id, tasnim.id, "I've translated two textbooks for BRAC University. Sample attached on request.", [[tasnim.id, 5500, 8]], "PENDING", 5);

  // more open tasks to browse
  const rn = await task(jubair.id, "Fix bugs in a React Native expense tracker", "Programming", ["React Native", "JavaScript", "Firebase"], 12000, 12, 2,
    "Our expense tracker app crashes when adding photos on Android and the monthly totals are off by one day. Fix both and add a simple test.");
  await apply(rn.id, arif.id, "I've shipped two React Native apps with Firebase. I can find the crash quickly.", [[arif.id, 11000, 6]], "PENDING", 1);
  await task(farzana.id, "Run 5 usability tests on our signup flow", "Design", ["User Research", "UI/UX Design"], 8000, 15, 2,
    "Recruit 5 university students, run moderated tests on our app's signup flow (Figma prototype) and send a short report with the top problems and recordings.");
  await task(tasnim.id, "Edit 3 YouTube videos about public speaking", "Video & Audio", ["Video editing", "Premiere Pro"], 7500, 8, 1,
    "Three 12-minute talking-head videos: cut mistakes, add captions in English, simple title cards and background music. Raw footage on Google Drive.");
  await task(omar.id, "Logo for my tea stall 'Cha Adda'", "Design", ["Logo design", "Illustrator"], 3500, 6, 0,
    "A friendly, simple logo for a roadside tea stall that will go on cups and a banner. Warm colours, Bangla + English name.");
  await task(mahir.id, "Write product descriptions for 30 guitars", "Writing", ["Copywriting", "SEO"], 4000, 10, 3,
    "Short, honest descriptions (80–120 words) for 30 guitars in our online shop, with SEO titles. Specs sheet provided.");
  await task(tanvir.id, "Excel dashboard for monthly sales", "Data Science", ["Excel", "Data visualization"], 6500, 9, 4,
    "Turn our raw monthly sales export into an Excel dashboard with pivot tables, a few charts and a month selector.");
  await task(lamia.id, "Facebook ads for a clothing brand launch", "Marketing", ["Facebook Ads", "Copywriting"], 10000, 11, 1,
    "Set up and run a 2-week Facebook/Instagram ad campaign for our Eid collection launch, including 3 ad copies and weekly reports.");

  // the hired projects of Member 4's milestone demo get the proposals they were hired from
  for (const t of await prisma.task.findMany({ where: { hiredUserId: { not: null } } })) {
    await apply(t.id, t.hiredUserId!, "I've done similar work before and can start right away.", [[t.hiredUserId!, t.budgetBdt, 14], [t.clientId, t.agreedAmountBdt!, 14, "Can we agree on this amount?"]], "HIRED", Math.ceil((Date.now() - (t.hiredAt ?? new Date()).getTime()) / DAY) + 1);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// [M1] Member 1 – extra feature: Course Completion Certificates demo data
// ─────────────────────────────────────────────────────────────────────────────
async function seedCertificates() {
  const user = (h: string) => prisma.user.findUniqueOrThrow({ where: { email: `${h}@dexterity.test` } });
  const [rawnak, lina] = await Promise.all([user("rawnak"), user("learner")]);
  const course = (title: string) => prisma.videoCourse.findFirstOrThrow({ where: { title }, include: { instructor: true, sections: { include: { lessons: true } } } });
  // Lina finished JavaScript Essentials 18 days ago → certificate already issued (verify demo: DA-2026-LNA7JS)
  const js = await course("JavaScript Essentials");
  const jsLessons = js.sections.flatMap((s) => s.lessons);
  await prisma.courseCertificate.create({ data: {
    code: "DA-2026-LNA7JS", userId: lina.id, courseId: js.id, learnerName: lina.name, courseTitle: js.title, instructorName: js.instructor.name,
    totalMinutes: jsLessons.reduce((n, l) => n + l.durationMin, 0), lessons: jsLessons.length, issuedAt: new Date(Date.now() - 18 * DAY),
  } });
  // Rawnak finished the free "UX Writing" course but hasn't claimed the certificate yet (claim demo)
  const ux = await course("UX Writing: Words That Work");
  const e = await prisma.courseEnrollment.create({ data: { userId: rawnak.id, courseId: ux.id, pricePaid: 0, paymentRef: "FREE", enrolledAt: new Date(Date.now() - 12 * DAY) } });
  const uxLessons = ux.sections.flatMap((s) => s.lessons);
  await prisma.lessonProgress.createMany({ data: uxLessons.map((l, i) => ({ enrollmentId: e.id, lessonId: l.id, completedAt: new Date(Date.now() - (11 - Math.floor(i / 1.2)) * DAY) })) });
}

main().then(() => prisma.$disconnect()).catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1); });
