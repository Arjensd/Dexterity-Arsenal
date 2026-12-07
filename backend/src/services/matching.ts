/**
 * [M1] Member 1 – Amed Rawnak Ishrak Bhuban (22299140)
 * MODULE 1 / FEATURE 1 – Skill-matching engine.
 *
 * A partner only counts when the exchange is MUTUAL: they teach something on your learn list
 * AND want to learn something you teach. Score (max 99):
 *   50 + 4/6/8/10  skill fit (partner's level, beginner → expert, in what they teach you)
 *   up to 25       schedule overlap (shared available days / your available days)
 *   up to 10       partner rating (ratingAvg / 5)
 *   5              compatible format (online / offline / both)
 */
import type { ExchangePreference, ExchangeSkill, User } from "../generated/prisma/client";

export type MatchUser = Pick<User, "id" | "name" | "headline" | "location" | "languages" | "ratingAvg" | "ratingCount" | "isVerified"> & {
  exchangeSkills: ExchangeSkill[];
  exchangePref: ExchangePreference | null;
};

const norm = (s: string) => s.trim().toLowerCase();
const LEVEL_BONUS: Record<string, number> = { BEGINNER: 4, INTERMEDIATE: 6, ADVANCED: 8, EXPERT: 10 };
const fmtName = (f: string) => ({ ONLINE: "Online", OFFLINE: "Offline", BOTH: "Online or offline" })[f] ?? f;

export function scoreMatch(me: MatchUser, other: MatchUser) {
  const myTeach = me.exchangeSkills.filter((s) => s.type === "TEACH");
  const myLearn = me.exchangeSkills.filter((s) => s.type === "LEARN");
  const theirTeach = other.exchangeSkills.filter((s) => s.type === "TEACH");
  const theirLearn = other.exchangeSkills.filter((s) => s.type === "LEARN");

  const theyTeachYou = theirTeach.filter((t) => myLearn.some((l) => norm(l.name) === norm(t.name)));
  const youTeachThem = myTeach.filter((t) => theirLearn.some((l) => norm(l.name) === norm(t.name)));
  if (!theyTeachYou.length || !youTeachThem.length) return null;

  const myDays = me.exchangePref?.days ?? [];
  const theirDays = other.exchangePref?.days ?? [];
  const sharedDays = myDays.filter((d) => theirDays.includes(d));
  const a = me.exchangePref?.format, b = other.exchangePref?.format;
  const sameFormat = !a || !b || a === "BOTH" || b === "BOTH" || a === b;
  const sharedLanguages = me.languages.filter((l) => other.languages.includes(l));

  const skillScore = 50 + Math.max(...theyTeachYou.map((s) => LEVEL_BONUS[s.level] ?? 4));
  const scheduleScore = myDays.length ? Math.round((sharedDays.length / myDays.length) * 25) : 12;
  const ratingScore = Math.round((other.ratingAvg / 5) * 10);
  const formatScore = sameFormat ? 5 : 0;
  const matchPercent = Math.min(99, skillScore + scheduleScore + ratingScore + formatScore);
  const first = other.name.split(" ")[0];
  const slot = other.exchangePref?.timeSlot?.split("·").pop()?.trim();

  return {
    partner: {
      id: other.id, name: other.name, headline: other.headline, location: other.location, languages: other.languages,
      ratingAvg: other.ratingAvg, ratingCount: other.ratingCount, isVerified: other.isVerified,
    },
    matchPercent,
    theyTeachYou: theyTeachYou.map((s) => ({ skill: s.name, level: s.level })),
    youTeachThem: youTeachThem.map((s) => ({ skill: s.name, level: s.level })),
    sharedDays,
    sharedLanguages,
    format: other.exchangePref?.format ?? "ONLINE",
    sessionType: other.exchangePref?.sessionType ?? "ONE_ON_ONE",
    timeSlot: other.exchangePref?.timeSlot ?? null,
    reasons: [
      `${first} teaches ${theyTeachYou.map((s) => s.name).join(", ")} — on your learn list`,
      `Wants to learn ${youTeachThem.map((s) => s.name).join(", ")} — you teach it (${youTeachThem.map((s) => s.level.toLowerCase()).join(", ")})`,
      sharedDays.length ? `${sharedDays.length} overlapping day(s): ${sharedDays.join(" & ")}${slot ? `, ${slot}` : ""}` : "No overlapping days yet",
      sameFormat ? `Both prefer ${fmtName(b ?? "ONLINE")}${sharedLanguages.length ? ` · ${sharedLanguages.join(" / ")}` : ""}` : "Different preferred format",
    ],
  };
}

/** "Weekly · Mon & Wed, 7:00 PM" → the next Monday or Wednesday at 19:00 (server local time). */
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export function nextSessionFromSchedule(schedule: string, from = new Date()): Date | null {
  const days = DAYS.map((d, i) => (new RegExp(`\\b${d}`, "i").test(schedule) ? i : -1)).filter((i) => i >= 0);
  const t = schedule.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  let hour = 19, minute = 0;
  if (t) {
    minute = Number(t[2]);
    hour = t[3] ? (Number(t[1]) % 12) + (t[3].toUpperCase() === "PM" ? 12 : 0) : Number(t[1]);
  }
  for (let add = 0; add <= 7; add++) {
    const d = new Date(from);
    d.setDate(d.getDate() + add);
    d.setHours(hour, minute, 0, 0);
    if ((days.length === 0 || days.includes(d.getDay())) && d > from) return d;
  }
  return null;
}
