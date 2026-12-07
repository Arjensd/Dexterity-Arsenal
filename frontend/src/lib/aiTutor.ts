// [M4] Member 4 – Md. Abdullah (22299119) · Module 2 / Feature 4 – AI Learning Assistant: types + helpers
export interface CourseContext {
  courseId: string; title: string; skills: string[]; subscribed: boolean; plan: string | null;
  progress: { percent: number; label: string } | null; currentLesson: string | null;
}
export interface ConversationRow { id: string; title: string; courseId: string | null; courseTitle: string; lesson: string | null; updatedAt: string; messages: number }
export interface TutorMessage { id: string; role: "user" | "assistant"; content: string; model: string | null; helpful: boolean | null; createdAt: string }
export interface Conversation { id: string; title: string; courseId: string | null; courseTitle: string; lesson: string | null; messages: TutorMessage[]; suggestions: string[] }
export interface Guidance {
  topic: string;
  progress: { percent: number; label: string; subscribed: boolean } | null;
  quiz: { question: string; options: string[]; answer: number; why: string };
  takeaways: string[];
  recommended: { kind: "practice" | "class" | "resource" | "session" | "subscribe"; title: string; detail: string; href?: string }[];
}

export type LessonType = "video" | "article" | "quiz" | "live" | "assignment";
export interface OutlineLesson { order: number; title: string; type: LessonType; durationMin: number }
export interface OutlineModule { order: number; title: string; weeks: string; lessons: OutlineLesson[] }
export interface Outline {
  id: string; topic: string; level: string; moduleCount: number; durationWeeks: number; formats: string[]; goals: string | null;
  usedProfileSkills: boolean; modules: OutlineModule[]; learningOutcomes: string[]; totalLessons: number;
  generatedBy: string; generationMs: number; status: "DRAFT" | "SAVED_TO_COURSE"; liveCourseId: string | null; updatedAt: string;
}
export interface OutlineRow { id: string; topic: string; level: string; moduleCount: number; totalLessons: number; status: Outline["status"]; updatedAt: string; liveCourse: { id: string; status: "DRAFT" | "PUBLISHED" } | null }

export const relTime = (iso: string) => {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "Just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 172800) return "Yesterday";
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} days ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};
export const fmtWhen = (iso: string) => {
  const d = new Date(iso);
  return `${d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })} · ${d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
};
