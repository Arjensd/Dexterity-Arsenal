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

  console.log("Seeded. Accounts (password: " + PASSWORD + "):");
  console.log("  admin@dexterity.test | learner@dexterity.test | learner2@dexterity.test");
  console.log("  jubair@dexterity.test | nusrat@dexterity.test | tanvir@dexterity.test | pending@dexterity.test");
  console.log("  [M1] rawnak@dexterity.test (Skill Exchange demo) | [M4] abdullah@dexterity.test (Resume Parser demo)");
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

main().then(() => prisma.$disconnect()).catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1); });
