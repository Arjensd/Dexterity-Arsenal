// [M1] Member 1 – Amed Rawnak Ishrak Bhuban (22299140)
// MODULE 2 / FEATURE 1 – Course Creation & Marketplace: types + helpers shared by the course pages
import { API_URL, ApiError, tokenStore } from "./api";

export type LessonType = "VIDEO" | "TEXT" | "QUIZ";
export const CATEGORIES = ["Design", "Programming", "Data Science", "Music", "Business", "Languages", "Soft Skills"] as const;
export const LEVELS = ["Beginner", "Intermediate", "Advanced"] as const;

export interface CourseCardT {
  id: string; title: string; category: string; level: string; priceBdt: number; compareAtBdt: number | null;
  thumbColor: string | null; thumbnailUrl: string | null; learners: number; ratingAvg: number; ratingCount: number;
  lessons: number; totalMinutes: number; badge: "Bestseller" | "New" | null; wishlisted: boolean; owned: boolean;
  instructor: { id: string; name: string; headline: string | null; isVerified: boolean };
}

export interface CourseDetail extends CourseCardT {
  subtitle: string | null; description: string | null; language: string; status: string; updatedAt: string; offerEndsAt: string | null;
  allowPreview: boolean; whatYouLearn: string[]; isOwner: boolean; enrollmentId: string | null;
  previewLesson: { id: string; title: string; durationMin: number } | null;
  summary: { sections: number; lessons: number; totalMinutes: number };
  includes: { videoMinutes: number; articlesAndResources: number; quizzes: number };
  instructor: CourseCardT["instructor"] & { courses: number; learners: number; avgRating: number; years: number };
  sections: { id: string; title: string; order: number; totalMinutes: number; lessons: { id: string; title: string; type: LessonType; durationMin: number; isPreview: boolean; locked: boolean; hasVideo: boolean }[] }[];
}

export interface Progress {
  enrollmentId: string; courseId: string; percent: number; completedLessons: number; totalLessons: number;
  completedMinutes: number; totalMinutes: number; streakDays: number;
  sections: { id: string; title: string; done: number; total: number }[];
  nextLesson: { id: string; title: string } | null;
}

export interface PlayerLesson {
  id: string; title: string; type: LessonType; order: number; durationMin: number; summary: string | null; hasVideo: boolean;
  body: string | null; quiz: { question: string; options: string[] }[] | null; resources: { id: string; name: string; bytes: number }[]; completed: boolean;
}
export interface Player {
  enrollmentId: string; lastLessonId: string | null; paymentRef: string; enrolledAt: string;
  course: { id: string; title: string; subtitle: string | null; category: string; level: string; instructor: { id: string; name: string; headline: string | null } };
  sections: { id: string; title: string; order: number; lessons: PlayerLesson[] }[];
  notes: Record<string, string>;
  progress: Progress;
}

export interface ChecklistItem { key: string; label: string; done: boolean; detail?: string; pending?: boolean }
export interface EditorLesson {
  id: string; title: string; type: LessonType; order: number; durationMin: number; isPreview: boolean; summary: string | null; body: string | null;
  quiz: { question: string; options: string[]; answer: number }[] | null; videoName: string | null; videoBytes: number | null; hasVideo: boolean;
  state: "UPLOADED" | "DRAFT"; resources: { id: string; name: string; bytes: number }[];
}
export interface EditorCourse {
  id: string; title: string; subtitle: string | null; description: string | null; category: string; level: string; language: string;
  priceBdt: number | null; compareAtBdt: number | null; allowPreview: boolean; thumbColor: string | null; thumbnailUrl: string | null;
  whatYouLearn: string[]; status: "DRAFT" | "PENDING_REVIEW" | "PUBLISHED" | "REJECTED"; reviewNote: string | null; updatedAt: string;
  sections: { id: string; title: string; order: number; lessons: EditorLesson[] }[];
  summary: { sections: number; lessons: number; totalMinutes: number };
  checklist: ChecklistItem[];
}
export interface TeachRow extends CourseCardT { status: EditorCourse["status"]; reviewNote: string | null; updatedAt: string; checklist: ChecklistItem[]; sales: number; earningsBdt: number }
export interface LearningRow { enrollmentId: string; enrolledAt: string; course: CourseCardT; progress: Progress }

export const bdt = (n: number) => `BDT ${n.toLocaleString("en-US")}`;
export const price = (n: number) => (n === 0 ? "Free" : bdt(n));
export function duration(min: number) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}
export const hours = (min: number) => (min >= 60 ? `${Math.round(min / 60)} h` : `${min} min`);
export const fileSize = (b: number) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

/** <video src> and <a download> can't send the Authorization header, so media URLs carry the token */
export function mediaUrl(path: string) {
  const t = tokenStore.get();
  return `${API_URL}${path}${t ? `${path.includes("?") ? "&" : "?"}token=${encodeURIComponent(t)}` : ""}`;
}

/** Thumbnail gradients (Figma cards) */
export const THUMBS: Record<string, string> = {
  violet: "from-[#4f46e5] via-[#7c3aed] to-[#a78bfa]", sky: "from-[#2563eb] via-[#3b82f6] to-[#8b5cf6]",
  orange: "from-[#f59e0b] via-[#f97316] to-[#ef4444]", pink: "from-[#db2777] via-[#c026d3] to-[#8b5cf6]",
  emerald: "from-[#0ea5e9] via-[#10b981] to-[#22c55e]", indigo: "from-[#312e81] via-[#4f46e5] to-[#818cf8]",
};
export const thumbFor = (color: string | null, category?: string) =>
  THUMBS[color ?? ""] ?? THUMBS[{ Design: "pink", Programming: "orange", "Data Science": "indigo", Music: "emerald", Business: "orange", Languages: "sky", "Soft Skills": "sky" }[category ?? ""] ?? "violet"];

/** multipart upload with a progress callback ("Uploading 64%") */
export function uploadWithProgress<T>(path: string, form: FormData, onProgress: (pct: number) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_URL}${path}`);
    const t = tokenStore.get();
    if (t) xhr.setRequestHeader("Authorization", `Bearer ${t}`);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      const json = (() => { try { return JSON.parse(xhr.responseText); } catch { return null; } })();
      if (xhr.status >= 200 && xhr.status < 300 && json?.success) resolve(json.data as T);
      else reject(new ApiError(xhr.status, json?.error?.details?.[0]?.message ?? json?.error?.message ?? "Upload failed"));
    };
    xhr.onerror = () => reject(new ApiError(0, "Cannot reach the server"));
    xhr.send(form);
  });
}

/** Read a video's length in the browser before uploading it */
export function videoMinutes(file: File): Promise<number> {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () => { URL.revokeObjectURL(v.src); resolve(Math.max(1, Math.round(v.duration / 60))); };
    v.onerror = () => resolve(0);
    v.src = URL.createObjectURL(file);
  });
}
