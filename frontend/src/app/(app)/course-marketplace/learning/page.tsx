"use client";
// [M1] Member 1 – Amed Rawnak Ishrak Bhuban (22299140)
// MODULE 2 / FEATURE 1 – My Learning: every course I bought with its completion progress
import Link from "next/link";
import { useEffect, useState } from "react";
import { Award, Flame, Play } from "lucide-react";
import { api } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { duration, type LearningRow } from "@/lib/courseMarketplace";
import { CoursesHeader, Thumb } from "@/components/course-marketplace/bits";
import { CertificateButton } from "@/components/course-marketplace/CertificateButton"; // [M1] extra feature
import { Card, EmptyState, Progress, Skeleton } from "@/components/ui";

export default function MyLearning() {
  const { ready } = useRequireAuth();
  const [rows, setRows] = useState<LearningRow[] | null>(null);
  useEffect(() => { if (ready) api<LearningRow[]>("/enrollments").then(setRows).catch(() => setRows([])); }, [ready]);

  return (
    <div className="max-w-[1120px]">
      <CoursesHeader title="My Learning" subtitle="Continue where you left off and track your completion progress." active={1}>
        <Link href="/certificates" className="mt-2 inline-flex items-center gap-1.5 text-sm font-bold text-primary"><Award className="h-4 w-4" /> My certificates →</Link>
      </CoursesHeader>
      {!rows ? <div className="grid gap-5 md:grid-cols-2"><Skeleton className="h-44 rounded-3xl" /><Skeleton className="h-44 rounded-3xl" /></div>
        : rows.length === 0 ? (
          <EmptyState title="You haven't bought a course yet" hint="Find a course in the marketplace — free preview lessons let you try before you buy."
            action={<Link href="/course-marketplace" className="font-bold text-primary">Browse courses →</Link>} />
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {rows.map(({ enrollmentId, course, progress: p }) => (
              <Card key={enrollmentId} className="flex gap-4 p-4">
                <Thumb course={course} showTitle={false} className="h-[120px] w-[150px] shrink-0 rounded-2xl" />
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="truncate font-bold text-ink-900">{course.title}</div>
                  <div className="text-xs text-sub">with {course.instructor.name}</div>
                  <div className="mt-3 flex items-center gap-2">
                    <span className="text-lg font-extrabold text-primary">{p.percent}%</span>
                    <span className="text-xs text-sub">{p.completedLessons} of {p.totalLessons} lessons · {duration(p.completedMinutes)} of {duration(p.totalMinutes)}</span>
                  </div>
                  <div className="mt-1.5"><Progress value={p.percent} /></div>
                  <div className="mt-auto flex items-center gap-2 pt-3">
                    {p.percent === 100 ? <CertificateButton courseId={course.id} label="Certificate" /* [M1] extra feature */ />
                      : p.streakDays > 0 && <span className="flex items-center gap-1 rounded-full bg-warning/15 px-2.5 py-1 text-xs font-bold text-[#b45309]"><Flame className="h-3.5 w-3.5" /> {p.streakDays}-day streak</span>}
                    <Link href={`/course-marketplace/learning/${course.id}`} className="ml-auto flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-sm font-bold text-white"><Play className="h-3.5 w-3.5 fill-current" /> {p.completedLessons ? "Continue" : "Start"}</Link>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
    </div>
  );
}
