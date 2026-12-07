"use client";
// [M4] Member 4 – Md. Abdullah (22299119)
// MODULE 2 / FEATURE 4 – AI-Powered Learning Assistant: Learner mode (AI tutor) / Instructor mode (outline generator)
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { GraduationCap, Presentation, Sparkles } from "lucide-react";
import { api } from "@/lib/api";
import { useRequireAuth } from "@/lib/auth";
import { Badge, cx, Skeleton } from "@/components/ui";
import { TutorChat } from "@/components/ai-tutor/TutorChat";
import { OutlineGenerator } from "@/components/ai-tutor/OutlineGenerator";

function AiAssistant() {
  const { ready, user } = useRequireAuth();
  const params = useSearchParams();
  const router = useRouter();
  const mode = params.get("mode") === "instructor" ? "instructor" : "learner";
  const [aiMode, setAiMode] = useState<string>("");
  useEffect(() => { api<{ mode: string }>("/ai-tutor/mode").then((d) => setAiMode(d.mode)).catch(() => {}); }, []);
  const isInstructor = user?.role === "INSTRUCTOR";

  return (
    <div className="max-w-[1120px]">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-3">{mode === "learner" ? "AI Tutor" : "AI Course Outline Generator"}
            {aiMode && <Badge tone={aiMode === "openai" ? "success" : "neutral"} dot={false}><Sparkles className="h-3 w-3" /> {aiMode === "openai" ? "OpenAI" : "Dexter offline"}</Badge>}
          </h1>
          <p className="mt-1 text-sub">{mode === "learner" ? "Ask questions about your course and get instant, personalised explanations." : "Describe your course and let AI draft a structured outline you can edit."}</p>
        </div>
        <div className="inline-flex gap-1 rounded-full bg-muted p-1" role="tablist" aria-label="Mode">
          <button role="tab" aria-selected={mode === "learner"} onClick={() => router.push("/ai-tutor")}
            className={cx("flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-bold transition", mode === "learner" ? "bg-white text-primary shadow-sm" : "text-sub hover:text-ink-900")}>
            <GraduationCap className="h-4 w-4" /> Learner mode
          </button>
          <button role="tab" aria-selected={mode === "instructor"} onClick={() => router.push("/ai-tutor?mode=instructor")}
            className={cx("flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-bold transition", mode === "instructor" ? "bg-white text-primary shadow-sm" : "text-sub hover:text-ink-900")}>
            <Presentation className="h-4 w-4" /> Instructor mode
          </button>
        </div>
      </div>

      {!ready || !user ? <Skeleton className="h-[600px] w-full" /> : mode === "learner" ? <TutorChat key={user.id} /> : isInstructor ? <OutlineGenerator key={user.id} /> : (
        <div className="rounded-[28px] bg-white p-10 text-center shadow-card">
          <Presentation className="mx-auto h-10 w-10 text-primary" />
          <h3 className="mt-3">Instructor mode is for instructors</h3>
          <p className="mx-auto mt-1 max-w-md text-sub">Switch your role to Instructor from the profile menu, or become a verified instructor with the Resume Parser, to generate course outlines.</p>
          <button onClick={() => router.push("/resume-parser")} className="mt-4 text-sm font-bold text-primary hover:underline">Open Resume Parser →</button>
        </div>
      )}
    </div>
  );
}

export default function AiTutorPage() {
  return <Suspense><AiAssistant /></Suspense>;
}
