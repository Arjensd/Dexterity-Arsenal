// [M4] Member 4 – Md. Abdullah (22299119) · AI Skill Assessment & Resume Parsing – types + helpers
import { API_URL, ApiError, tokenStore } from "./api";

export interface ParsedSkill { name: string; confidence: number }
export interface ParsedExperience { jobTitle: string; organization: string | null; dates: string | null; description: string | null }
export interface ParsedEducation { degree: string | null; institution: string | null; dates: string | null }
export interface ParsedCertification { name: string; issuer: string | null; issued: string | null; documentAttached: boolean; proofFile?: string }
export interface ParsedData {
  name: string | null; email: string | null; headline?: string | null; summary: string | null; pages: number | null; sourceFile: string;
  skills: ParsedSkill[]; experience: ParsedExperience[]; education: ParsedEducation[]; certifications: ParsedCertification[];
}
export interface ResumeRow { id: string; fileName: string; fileSize: number; status: "UPLOADED" | "PARSING" | "PARSED" | "FAILED"; uploadedAt: string }
export interface ParsedResponse { resumeId: string; fileName: string; fileSize: number; autoFill: boolean; parser: string; confidence: number; needsReview: string[]; data: ParsedData }
export interface ParseResponse { resumeId: string; status: string; parser: string; confidence: number; skills: string[]; found: { skills: number; experience: number; certifications: number; education: number } }
export interface InstructorProfile {
  id: string; name: string; email: string; role: string; headline: string | null; bio: string | null; skills: string[]; isVerified: boolean;
  experience: ParsedExperience[] | null; certifications: ParsedCertification[] | null; education: ParsedEducation[] | null;
  profileStrength: number; autoFilledFromResume: boolean; verificationStatus: "NOT_SUBMITTED" | "PENDING" | "APPROVED" | "REJECTED";
  resumes: ResumeRow[];
  verificationRequests: { id: string; requestCode: string; status: string; portfolioUrl: string | null; submittedAt: string }[];
}

export const fmtSize = (b: number) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

/** multipart upload with progress (fetch has no upload progress, so XMLHttpRequest) */
export function uploadWithProgress<T>(path: string, form: FormData, onProgress: (p: number) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_URL}${path}`);
    const token = tokenStore.get();
    if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      const json = JSON.parse(xhr.responseText || "{}");
      if (xhr.status < 300 && json.success) resolve(json.data as T);
      else reject(new ApiError(xhr.status, json?.error?.details?.[0]?.message ?? json?.error?.message ?? `Upload failed (${xhr.status})`));
    };
    xhr.onerror = () => reject(new ApiError(0, `Cannot reach the server. Is the backend running on ${API_URL}?`));
    xhr.send(form);
  });
}

/** Opens the original uploaded resume (the file route needs the auth header, so fetch → blob → new tab) */
export async function openResumeFile(resumeId: string) {
  const tab = window.open("", "_blank");
  const res = await fetch(`${API_URL}/resumes/${resumeId}/file`, { headers: { Authorization: `Bearer ${tokenStore.get()}` } });
  if (!res.ok) { tab?.close(); throw new ApiError(res.status, "Could not open the file"); }
  const url = URL.createObjectURL(await res.blob());
  if (tab) tab.location.href = url; else window.open(url, "_blank");
}
