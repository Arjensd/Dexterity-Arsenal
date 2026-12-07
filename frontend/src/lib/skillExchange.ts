// [M1] Member 1 – Amed Rawnak Ishrak Bhuban (22299140) · Skill Exchange & Partner Matching – types + helpers
export type Level = "BEGINNER" | "INTERMEDIATE" | "ADVANCED" | "EXPERT";
export type ExFormat = "ONLINE" | "OFFLINE" | "BOTH";

export interface ExSkill { id: string; name: string; type: "TEACH" | "LEARN"; level: Level; years: number | null; note: string | null }
export interface ExPreference { format: ExFormat; sessionType: "ONE_ON_ONE" | "SMALL_GROUP"; days: string[]; timeSlot: string | null; location: string | null }
export interface MySkills { userId: string; name: string; languages: string[]; location: string | null; teach: ExSkill[]; learn: ExSkill[]; preference: ExPreference | null; profileComplete: number }

export interface Partner { id: string; name: string; headline: string | null; location: string | null; languages: string[]; ratingAvg: number; ratingCount: number; isVerified: boolean }
export interface SkillRef { skill: string; level: Level }
export interface Match {
  partner: Partner; matchPercent: number; theyTeachYou: SkillRef[]; youTeachThem: SkillRef[]; sharedDays: string[];
  format: ExFormat; sessionType: string; timeSlot: string | null; reasons: string[]; requestStatus: "PENDING" | "ACCEPTED" | null;
}
export interface MatchResult { count: number; total: number; skillCounts: { skill: string; count: number }[]; matches: Match[] }

export interface PartnerProfile extends Partner {
  exchanges: number;
  teaches: { skill: string; level: Level; onYourLearnList: boolean }[];
  wantsToLearn: { skill: string; level: Level; youTeachIt: boolean }[];
  availability: ExPreference | null;
  reviews: { id: string; reviewerName: string; rating: number; comment: string; context: string | null }[];
  viewer: { teaches: string[]; days: string[]; timeSlot: string | null };
  pendingRequest: { id: string; sentByYou: boolean } | null;
  match: { matchPercent: number; reasons: string[]; theyTeachYou: SkillRef[]; youTeachThem: SkillRef[]; sharedDays: string[] };
}

export interface Person { id: string; name: string; headline: string | null; email: string; ratingAvg: number }
export interface ExRequest {
  id: string; senderId: string; receiverId: string; senderTeaches: string; senderLearns: string; format: "ONLINE" | "OFFLINE";
  schedule: string; sessions: number; message: string | null; status: "PENDING" | "ACCEPTED" | "DECLINED" | "CANCELLED";
  createdAt: string; sender: Person; receiver: Person; matchPercent: number | null;
}
export interface ActiveExchange {
  id: string; partner: Person; youTeach: string; youLearn: string; completedSessions: number; totalSessions: number;
  percent: number; schedule: string; format: string; nextSessionAt: string | null;
}
export interface AcceptResult {
  message: string;
  exchange: { id: string; partner: { id: string; name: string }; youTeach: string; partnerTeaches: string; totalSessions: number; firstSessionAt: string | null; format: string };
}

export const levelLabel = (l: string) => l.charAt(0) + l.slice(1).toLowerCase();
export const shortSkill = (s: string) => s.replace("Data Structures & Algorithms", "Data Structures");
export const fmtFormat = (f: string) => (f === "OFFLINE" ? "Offline" : f === "BOTH" ? "Online / Offline" : "Online");
export const ago = (iso: string) => {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} hour${s >= 7200 ? "s" : ""} ago`;
  if (s < 172800) return "Yesterday";
  return `${Math.floor(s / 86400)} days ago`;
};
/** "Sat, 5 Dec · 6:00 PM" */
export const fmtSession = (iso: string | null) => {
  if (!iso) return "—";
  const x = new Date(iso);
  const h = x.getHours() % 12 || 12;
  return `${x.toLocaleDateString("en-GB", { weekday: "short" })}, ${x.toLocaleDateString("en-GB", { day: "numeric", month: "short" })} · ${h}:${String(x.getMinutes()).padStart(2, "0")} ${x.getHours() < 12 ? "AM" : "PM"}`;
};
