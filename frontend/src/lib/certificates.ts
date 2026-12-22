// [M1] Member 1 – Amed Rawnak Ishrak Bhuban (22299140)
// EXTRA FEATURE – Course Completion Certificates: types + claim helper
import { api } from "./api";

export interface Certificate {
  valid: true; code: string; learnerName: string; courseTitle: string; instructorName: string;
  totalMinutes: number; lessons: number; issuedAt: string; courseId: string;
}
export interface MyCertificates { certificates: Certificate[]; readyToClaim: { courseId: string; courseTitle: string }[] }

/** Claim (or fetch the already-issued) certificate of a completed course */
export const claimCertificate = (courseId: string) =>
  api<{ message: string; certificate: Certificate }>("/certificates/claim", { method: "POST", body: { courseId } });

export const hoursText = (min: number) => (min >= 60 ? `${Math.round((min / 60) * 10) / 10} hours` : `${min} minutes`);
