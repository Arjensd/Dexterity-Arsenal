/**
 * [M1] Member 1 – Amed Rawnak Ishrak Bhuban (22299140)
 * MODULE 1 / FEATURE 1 – Skill Exchange & Partner Matching
 *
 * Users list skills they can teach and skills they want to learn. The matching engine
 * (services/matching.ts) finds MUTUAL partners; users send exchange requests, and an accepted
 * request becomes an Exchange with session progress. The signed-in user comes from the JWT.
 */
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { badRequest, conflict, forbidden, notFound, parse } from "../lib/errors";
import { ok } from "../lib/http";
import { requireAuth } from "../middleware/auth";
import { nextSessionFromSchedule, scoreMatch, type MatchUser } from "../services/matching";
import { notify } from "../services/notify";

const r = Router();
r.use(requireAuth);

// ───────────────────────── helpers ─────────────────────────

const matchSelect = {
  id: true, name: true, headline: true, location: true, languages: true, ratingAvg: true, ratingCount: true, isVerified: true,
  exchangeSkills: { orderBy: { createdAt: "asc" as const } }, exchangePref: true,
} as const;
const person = { select: { id: true, name: true, headline: true, email: true, ratingAvg: true } } as const;

const loadUser = async (id: string) => {
  const u = await prisma.user.findUnique({ where: { id }, select: matchSelect });
  if (!u) throw notFound("User not found");
  return u as MatchUser;
};

function profileComplete(u: MatchUser) {
  const p = u.exchangePref;
  const checks = [
    u.exchangeSkills.some((s) => s.type === "TEACH"), u.exchangeSkills.some((s) => s.type === "LEARN"), u.exchangeSkills.length >= 4,
    !!p?.format, !!p?.sessionType, (p?.days ?? []).length > 0, !!p?.timeSlot, u.languages.length > 0, !!(p?.location || u.location),
    u.exchangeSkills.every((s) => s.type === "LEARN" || s.years),
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

const LEVEL = z.string().trim().toUpperCase().pipe(z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED", "EXPERT"]));

// ───────────────────────── skills & preferences ─────────────────────────

/** My teach & learn lists + exchange preferences */
r.get("/me", async (req, res) => {
  const u = await loadUser(req.user!.id);
  ok(res, {
    userId: u.id, name: u.name, languages: u.languages, location: u.location,
    teach: u.exchangeSkills.filter((s) => s.type === "TEACH"),
    learn: u.exchangeSkills.filter((s) => s.type === "LEARN"),
    preference: u.exchangePref,
    profileComplete: profileComplete(u),
  });
});

/** Add a skill I can teach or want to learn */
r.post("/skills", async (req, res) => {
  const body = parse(z.object({
    name: z.string().trim().min(1).max(60),
    type: z.string().trim().toUpperCase().pipe(z.enum(["TEACH", "LEARN"])),
    level: LEVEL,
    years: z.coerce.number().int().min(0).max(60).optional(),
    note: z.string().trim().max(120).optional(),
  }), req.body);
  const exists = await prisma.exchangeSkill.findFirst({ where: { userId: req.user!.id, type: body.type, name: { equals: body.name, mode: "insensitive" } } });
  if (exists) throw conflict(`"${body.name}" is already in your ${body.type === "TEACH" ? "teach" : "learn"} list`);
  const skill = await prisma.exchangeSkill.create({ data: { ...body, userId: req.user!.id } });
  ok(res, skill, 201);
});

async function ownSkill(id: string, userId: string) {
  const s = await prisma.exchangeSkill.findUnique({ where: { id } });
  if (!s) throw notFound("Skill not found");
  if (s.userId !== userId) throw forbidden("This is not your skill");
  return s;
}

/** Update a skill (name, level, years, note) */
r.patch("/skills/:id", async (req, res) => {
  const s = await ownSkill(String(req.params.id), req.user!.id);
  const data = parse(z.object({
    name: z.string().trim().min(1).max(60).optional(),
    level: LEVEL.optional(),
    years: z.union([z.coerce.number().int().min(0).max(60), z.literal("").transform(() => null), z.null()]).optional(),
    note: z.string().trim().max(120).nullable().optional(),
  }), req.body);
  if (!Object.keys(data).length) throw badRequest("Nothing to update (send name, level, years or note)");
  ok(res, await prisma.exchangeSkill.update({ where: { id: s.id }, data: { ...data, note: data.note === "" ? null : data.note } }));
});

/** Remove a skill */
r.delete("/skills/:id", async (req, res) => {
  const s = await ownSkill(String(req.params.id), req.user!.id);
  await prisma.exchangeSkill.delete({ where: { id: s.id } });
  ok(res, { message: `Removed "${s.name}" from ${s.type === "TEACH" ? "teach" : "learn"} list`, deletedId: s.id });
});

/** Save exchange preferences (format, session type, days, time, location, languages) */
r.put("/preferences", async (req, res) => {
  const body = parse(z.object({
    format: z.enum(["ONLINE", "OFFLINE", "BOTH"]).optional(),
    sessionType: z.enum(["ONE_ON_ONE", "SMALL_GROUP"]).optional(),
    days: z.array(z.enum(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"])).optional(),
    timeSlot: z.string().trim().max(60).optional(),
    location: z.string().trim().max(120).nullable().optional(),
    languages: z.array(z.string().trim().min(1)).max(10).optional(),
  }), req.body);
  const { languages, ...pref } = body;
  const userId = req.user!.id;
  const preference = await prisma.exchangePreference.upsert({ where: { userId }, update: pref, create: { userId, ...pref } });
  if (languages) await prisma.user.update({ where: { id: userId }, data: { languages } });
  ok(res, preference);
});

// ───────────────────────── matching engine ─────────────────────────

/** Compatible partners. Query: skills, minMatch, formats, minRating, verifiedOnly, matchesSchedule, sort */
r.get("/matches", async (req, res) => {
  const q = parse(z.object({
    skills: z.string().optional(),
    minMatch: z.coerce.number().min(0).max(100).optional(),
    formats: z.string().optional(),
    minRating: z.coerce.number().min(0).max(5).optional(),
    verifiedOnly: z.enum(["true", "false"]).optional(),
    matchesSchedule: z.enum(["true", "false"]).optional(),
    sort: z.enum(["best", "rating", "reviews"]).default("best"),
  }), req.query);
  const me = await loadUser(req.user!.id);
  const others = (await prisma.user.findMany({ where: { id: { not: me.id }, role: { not: "ADMIN" } }, select: matchSelect })) as MatchUser[];
  const all = others.map((o) => scoreMatch(me, o)).filter((m): m is NonNullable<typeof m> => !!m);

  // counts for the "Skills I want" filter (before filtering)
  const skillCounts = me.exchangeSkills.filter((s) => s.type === "LEARN").map((s) => ({
    skill: s.name,
    count: all.filter((m) => m.theyTeachYou.some((t) => t.skill.toLowerCase() === s.name.toLowerCase())).length,
  }));

  let matches = all;
  const skills = (q.skills ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (skills.length) matches = matches.filter((m) => m.theyTeachYou.some((s) => skills.some((k) => s.skill.toLowerCase().includes(k))));
  if (q.minMatch) matches = matches.filter((m) => m.matchPercent >= q.minMatch!);
  if (q.formats) {
    const formats = q.formats.toUpperCase().split(",");
    matches = matches.filter((m) => m.format === "BOTH" || formats.includes(m.format));
  }
  if (q.minRating) matches = matches.filter((m) => m.partner.ratingAvg >= q.minRating!);
  if (q.verifiedOnly === "true") matches = matches.filter((m) => m.partner.isVerified);
  if (q.matchesSchedule === "true") matches = matches.filter((m) => m.sharedDays.length > 0);
  const sorters = {
    best: (a: (typeof all)[0], b: (typeof all)[0]) => b.matchPercent - a.matchPercent || b.partner.ratingAvg - a.partner.ratingAvg,
    rating: (a: (typeof all)[0], b: (typeof all)[0]) => b.partner.ratingAvg - a.partner.ratingAvg,
    reviews: (a: (typeof all)[0], b: (typeof all)[0]) => b.partner.ratingCount - a.partner.ratingCount,
  };
  matches.sort(sorters[q.sort]);

  // mark partners I already have a pending / active request with
  const open = await prisma.exchangeRequest.findMany({
    where: { status: { in: ["PENDING", "ACCEPTED"] }, OR: [{ senderId: me.id }, { receiverId: me.id }] },
  });
  const result = matches.map((m) => {
    const x = open.find((o) => o.senderId === m.partner.id || o.receiverId === m.partner.id);
    return { ...m, requestStatus: x ? x.status : null };
  });
  ok(res, { count: result.length, total: all.length, skillCounts, matches: result });
});

/** Partner profile with "why you match", skills, reviews and availability */
r.get("/partners/:id", async (req, res) => {
  const partnerId = String(req.params.id);
  if (partnerId === req.user!.id) throw badRequest("That's you!");
  const [partner, viewer] = await Promise.all([loadUser(partnerId), loadUser(req.user!.id)]);
  const reviews = await prisma.partnerReview.findMany({ where: { userId: partnerId }, orderBy: { createdAt: "desc" }, take: 3 });
  const exchanges = await prisma.exchange.count({ where: { request: { OR: [{ senderId: partnerId }, { receiverId: partnerId }] } } });
  const pending = await prisma.exchangeRequest.findFirst({
    where: { status: "PENDING", OR: [{ senderId: viewer.id, receiverId: partnerId }, { senderId: partnerId, receiverId: viewer.id }] },
  });
  const m = scoreMatch(viewer, partner);
  const vLearn = viewer.exchangeSkills.filter((s) => s.type === "LEARN").map((s) => s.name.toLowerCase());
  const vTeach = viewer.exchangeSkills.filter((s) => s.type === "TEACH").map((s) => s.name.toLowerCase());
  ok(res, {
    id: partner.id, name: partner.name, headline: partner.headline, location: partner.location, languages: partner.languages,
    ratingAvg: partner.ratingAvg, ratingCount: partner.ratingCount, isVerified: partner.isVerified, exchanges,
    teaches: partner.exchangeSkills.filter((s) => s.type === "TEACH").map((s) => ({ skill: s.name, level: s.level, onYourLearnList: vLearn.includes(s.name.toLowerCase()) })),
    wantsToLearn: partner.exchangeSkills.filter((s) => s.type === "LEARN").map((s) => ({ skill: s.name, level: s.level, youTeachIt: vTeach.includes(s.name.toLowerCase()) })),
    availability: partner.exchangePref,
    reviews,
    viewer: { teaches: viewer.exchangeSkills.filter((s) => s.type === "TEACH").map((s) => s.name), days: viewer.exchangePref?.days ?? [], timeSlot: viewer.exchangePref?.timeSlot ?? null },
    pendingRequest: pending ? { id: pending.id, sentByYou: pending.senderId === viewer.id } : null,
    match: m
      ? { matchPercent: m.matchPercent, reasons: m.reasons, theyTeachYou: m.theyTeachYou, youTeachThem: m.youTeachThem, sharedDays: m.sharedDays }
      : { matchPercent: 0, reasons: ["No mutual skills yet"], theyTeachYou: [], youTeachThem: [], sharedDays: [] },
  });
});

// ───────────────────────── exchange requests ─────────────────────────

/** Send an exchange request */
r.post("/requests", async (req, res) => {
  const body = parse(z.object({
    receiverId: z.string().uuid(),
    teachSkill: z.string().trim().min(1),
    learnSkill: z.string().trim().min(1),
    format: z.enum(["ONLINE", "OFFLINE"]).default("ONLINE"),
    schedule: z.string().trim().min(3).max(80),
    sessions: z.coerce.number().int().min(1).max(20).default(6),
    message: z.string().trim().max(1000).optional(),
  }), req.body);
  const senderId = req.user!.id;
  if (senderId === body.receiverId) throw badRequest("You cannot send a request to yourself");
  const [sender, receiver] = await Promise.all([loadUser(senderId), loadUser(body.receiverId)]);
  const has = (u: MatchUser, name: string) => u.exchangeSkills.some((s) => s.type === "TEACH" && s.name.toLowerCase() === name.toLowerCase());
  if (!has(sender, body.teachSkill)) throw badRequest(`You don't list "${body.teachSkill}" as a skill you teach`);
  if (!has(receiver, body.learnSkill)) throw badRequest(`${receiver.name} doesn't teach "${body.learnSkill}"`);
  const duplicate = await prisma.exchangeRequest.findFirst({
    where: { status: "PENDING", OR: [{ senderId, receiverId: body.receiverId }, { senderId: body.receiverId, receiverId: senderId }] },
  });
  if (duplicate) throw conflict("You already have a pending request with this partner");

  const request = await prisma.exchangeRequest.create({
    data: {
      senderId, receiverId: body.receiverId, senderTeaches: body.teachSkill, senderLearns: body.learnSkill,
      format: body.format, schedule: body.schedule, sessions: body.sessions, message: body.message || null,
    },
    include: { receiver: person },
  });
  await notify(body.receiverId, "New skill exchange request",
    `${sender.name} wants to teach you ${body.teachSkill} in exchange for ${body.learnSkill}.`);
  ok(res, request, 201);
});

/** List my received / sent / archived requests (with the match % for each) */
r.get("/requests", async (req, res) => {
  const { box } = parse(z.object({ box: z.enum(["received", "sent", "archived"]).default("received") }), req.query);
  const userId = req.user!.id;
  const where =
    box === "received" ? { receiverId: userId, status: "PENDING" as const }
    : box === "sent" ? { senderId: userId, status: "PENDING" as const }
    : { OR: [{ senderId: userId }, { receiverId: userId }], status: { in: ["DECLINED" as const, "CANCELLED" as const] } };
  const requests = await prisma.exchangeRequest.findMany({ where, orderBy: { createdAt: "desc" }, include: { sender: person, receiver: person } });
  const me = await loadUser(userId);
  const others = (await prisma.user.findMany({
    where: { id: { in: requests.map((x) => (x.senderId === userId ? x.receiverId : x.senderId)) } }, select: matchSelect,
  })) as MatchUser[];
  ok(res, requests.map((x) => {
    const other = others.find((o) => o.id === (x.senderId === userId ? x.receiverId : x.senderId));
    return { ...x, matchPercent: other ? scoreMatch(me, other)?.matchPercent ?? null : null };
  }));
});

/** Accept / decline (receiver) or cancel (sender) a pending request */
r.patch("/requests/:id", async (req, res) => {
  const { action } = parse(z.object({ action: z.enum(["accept", "decline", "cancel"]) }), req.body);
  const id = String(req.params.id);
  const request = await prisma.exchangeRequest.findUnique({ where: { id }, include: { sender: person, receiver: person } });
  if (!request) throw notFound("Request not found");
  const userId = req.user!.id;
  if (action === "cancel" && request.senderId !== userId) throw forbidden("Only the sender can cancel this request");
  if (action !== "cancel" && request.receiverId !== userId) throw forbidden("Only the receiver can respond to this request");
  if (request.status !== "PENDING") throw conflict(`Request is already ${request.status.toLowerCase()}`);

  if (action !== "accept") {
    const updated = await prisma.exchangeRequest.update({
      where: { id }, data: { status: action === "cancel" ? "CANCELLED" : "DECLINED", respondedAt: new Date() },
    });
    if (action === "decline") await notify(request.senderId, "Exchange request declined", `${request.receiver.name} declined your skill exchange request.`);
    return ok(res, { message: action === "cancel" ? "Request cancelled" : "Request declined", request: updated });
  }

  const firstSessionAt = nextSessionFromSchedule(request.schedule);
  const [, exchange] = await prisma.$transaction([
    prisma.exchangeRequest.update({ where: { id }, data: { status: "ACCEPTED", respondedAt: new Date() } }),
    prisma.exchange.create({ data: { requestId: id, totalSessions: request.sessions, firstSessionAt } }),
  ]);
  await notify(request.senderId, "It's a match!",
    `${request.receiver.name} accepted your exchange: you teach ${request.senderTeaches}, they teach ${request.senderLearns}.`);
  ok(res, {
    message: "It's a match! Exchange set up",
    exchange: {
      id: exchange.id,
      partner: { id: request.sender.id, name: request.sender.name },
      youTeach: request.senderLearns,
      partnerTeaches: request.senderTeaches,
      totalSessions: exchange.totalSessions,
      firstSessionAt: exchange.firstSessionAt,
      format: request.format,
      status: exchange.status,
    },
  });
});

// ───────────────────────── active exchanges ─────────────────────────

r.get("/exchanges", async (req, res) => {
  const userId = req.user!.id;
  const exchanges = await prisma.exchange.findMany({
    where: { status: "ACTIVE", request: { OR: [{ senderId: userId }, { receiverId: userId }] } },
    include: { request: { include: { sender: person, receiver: person } } },
    orderBy: { createdAt: "desc" },
  });
  ok(res, exchanges.map((e) => {
    const iAmSender = e.request.senderId === userId;
    return {
      id: e.id,
      partner: iAmSender ? e.request.receiver : e.request.sender,
      youTeach: iAmSender ? e.request.senderTeaches : e.request.senderLearns,
      youLearn: iAmSender ? e.request.senderLearns : e.request.senderTeaches,
      completedSessions: e.completedSessions,
      totalSessions: e.totalSessions,
      percent: Math.round((e.completedSessions / e.totalSessions) * 100),
      schedule: e.request.schedule,
      format: e.request.format,
      nextSessionAt: nextSessionFromSchedule(e.request.schedule),
    };
  }));
});

/** Mark the next session of an exchange as done (completes the exchange at the end) */
r.patch("/exchanges/:id/complete-session", async (req, res) => {
  const e = await prisma.exchange.findUnique({ where: { id: String(req.params.id) }, include: { request: true } });
  if (!e) throw notFound("Exchange not found");
  if (![e.request.senderId, e.request.receiverId].includes(req.user!.id)) throw forbidden("You are not part of this exchange");
  if (e.status !== "ACTIVE") throw conflict("Exchange is already completed");
  const completedSessions = e.completedSessions + 1;
  const updated = await prisma.exchange.update({
    where: { id: e.id },
    data: { completedSessions, status: completedSessions >= e.totalSessions ? "COMPLETED" : "ACTIVE" },
  });
  ok(res, { message: updated.status === "COMPLETED" ? "Exchange completed 🎉" : `Session ${completedSessions} marked as done`, exchange: updated });
});

export default r;
