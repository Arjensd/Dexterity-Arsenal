"use client";
// [M4] Member 4 – Md. Abdullah (22299119)
// Module 2 / Feature 4 – Learner mode: chat with Dexter (history, course context, suggestions)
// + the personalised "Learning guidance" panel (progress, quick quiz, recommended next).
// API: GET /ai-tutor/contexts · GET/POST /ai-tutor/conversations · GET/DELETE /ai-tutor/conversations/:id
//      POST /ai-tutor/conversations/:id/messages · POST …/regenerate · PATCH /ai-tutor/messages/:id · GET …/guidance
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, BookOpen, CalendarDays, Check, ChevronRight, Copy, Crown, Download, MessageSquare, Plus, RefreshCw, Send, Sparkles, Target, ThumbsDown, ThumbsUp, Trash2, Users, X } from "lucide-react";
import { api } from "@/lib/api";
import { fmtWhen, relTime, type Conversation, type ConversationRow, type CourseContext, type Guidance, type TutorMessage } from "@/lib/aiTutor";
import { Button, Card, cx, Skeleton, useToast } from "@/components/ui";
import { ChatMarkdown } from "./ChatMarkdown";

const Bot = ({ size = 36 }: { size?: number }) => (
  <div className="grid shrink-0 place-items-center rounded-full bg-primary text-white" style={{ width: size, height: size }}><Sparkles style={{ width: size * 0.45, height: size * 0.45 }} /></div>
);

export function TutorChat() {
  const toast = useToast();
  const [contexts, setContexts] = useState<CourseContext[] | null>(null);
  const [courseId, setCourseId] = useState("");
  const [list, setList] = useState<ConversationRow[]>([]);
  const [convo, setConvo] = useState<Conversation | null>(null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [guide, setGuide] = useState<Guidance | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const loadList = useCallback(() => api<ConversationRow[]>("/ai-tutor/conversations").then(setList), []);
  const open = useCallback(async (id: string) => {
    const c = await api<Conversation>(`/ai-tutor/conversations/${id}`);
    setConvo(c); setGuide(null); setPicked(null);
    if (c.courseId) setCourseId(c.courseId);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const [ctx, convos] = await Promise.all([api<CourseContext[]>("/ai-tutor/contexts"), api<ConversationRow[]>("/ai-tutor/conversations")]);
        setContexts(ctx); setList(convos);
        setCourseId(ctx[0]?.courseId ?? "");
        if (convos[0]) await open(convos[0].id);
      } catch (e) { toast("error", (e as Error).message); }
    })();
  }, [open, toast]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [convo?.messages.length, sending]);

  const loadGuide = useCallback(async (id: string) => {
    try { setGuide(await api<Guidance>(`/ai-tutor/conversations/${id}/guidance`)); setPicked(null); } catch (e) { toast("error", (e as Error).message); }
  }, [toast]);
  useEffect(() => { if (guideOpen && convo) loadGuide(convo.id); }, [guideOpen, convo?.id, loadGuide]); // eslint-disable-line react-hooks/exhaustive-deps

  const newChat = async () => {
    if (!courseId) return toast("error", "Pick a course first.");
    try {
      const c = await api<Conversation>("/ai-tutor/conversations", { method: "POST", body: { courseId } });
      setConvo(c); setGuide(null); await loadList();
    } catch (e) { toast("error", (e as Error).message); }
  };

  const ask = async (text: string, e?: FormEvent) => {
    e?.preventDefault();
    const content = text.trim();
    if (!content || sending) return;
    let c = convo;
    if (!c) {
      if (!courseId) return toast("error", "Pick a course first.");
      c = await api<Conversation>("/ai-tutor/conversations", { method: "POST", body: { courseId } });
    }
    const optimistic: TutorMessage = { id: `tmp-${Date.now()}`, role: "user", content, model: null, helpful: null, createdAt: new Date().toISOString() };
    setConvo({ ...c, messages: [...c.messages, optimistic] }); setInput(""); setSending(true);
    try {
      const r = await api<{ question: TutorMessage; reply: TutorMessage; suggestions: string[] }>(`/ai-tutor/conversations/${c.id}/messages`, { method: "POST", body: { content } });
      setConvo((x) => x && { ...x, messages: [...x.messages.filter((m) => m.id !== optimistic.id), r.question, r.reply], suggestions: r.suggestions });
      loadList();
      if (guideOpen) loadGuide(c.id);
    } catch (err) {
      setConvo((x) => x && { ...x, messages: x.messages.filter((m) => m.id !== optimistic.id) }); setInput(content);
      toast("error", (err as Error).message);
    } finally { setSending(false); }
  };

  const regenerate = async () => {
    if (!convo) return;
    setSending(true);
    try {
      const r = await api<{ reply: TutorMessage; suggestions: string[] }>(`/ai-tutor/conversations/${convo.id}/regenerate`, { method: "POST" });
      setConvo((x) => x && { ...x, messages: x.messages.map((m) => (m.id === r.reply.id ? r.reply : m)), suggestions: r.suggestions });
    } catch (e) { toast("error", (e as Error).message); } finally { setSending(false); }
  };
  const rate = async (m: TutorMessage, helpful: boolean) => {
    const value = m.helpful === helpful ? null : helpful;
    setConvo((x) => x && { ...x, messages: x.messages.map((y) => (y.id === m.id ? { ...y, helpful: value } : y)) });
    api(`/ai-tutor/messages/${m.id}`, { method: "PATCH", body: { helpful: value } }).catch(() => {});
  };
  const remove = async (id: string) => {
    try {
      await api(`/ai-tutor/conversations/${id}`, { method: "DELETE" });
      const rest = list.filter((x) => x.id !== id); setList(rest);
      if (convo?.id === id) { if (rest[0]) await open(rest[0].id); else setConvo(null); }
    } catch (e) { toast("error", (e as Error).message); }
  };

  if (!contexts) return <div className="grid gap-5 lg:grid-cols-[260px_1fr]"><Skeleton className="h-[640px]" /><Skeleton className="h-[640px]" /></div>;
  const ctx = contexts.find((x) => x.courseId === courseId);
  const lastAssistant = convo ? [...convo.messages].reverse().find((m) => m.role === "assistant") : undefined;

  return (
    <div className={cx("grid items-stretch gap-5", guideOpen ? "lg:grid-cols-[1fr_310px]" : "lg:grid-cols-[260px_1fr]")}>
      {/* ───────── history + course context ───────── */}
      {!guideOpen && (
        <Card className="flex h-[680px] flex-col p-4">
          <Button className="w-full" onClick={newChat}><Plus className="h-4 w-4" /> New chat</Button>
          <div className="mb-2 mt-5 text-[11px] font-bold uppercase tracking-wider text-mute">Recent</div>
          <div className="scroll-thin -mx-1 flex-1 space-y-1 overflow-y-auto px-1">
            {list.length === 0 && <p className="px-2 text-xs text-mute">No chats yet — ask your first question.</p>}
            {list.map((c) => (
              <div key={c.id} className={cx("group flex items-start gap-2.5 rounded-2xl px-3 py-2.5 transition", convo?.id === c.id ? "bg-primary-soft" : "hover:bg-surface")}>
                <MessageSquare className={cx("mt-0.5 h-4 w-4 shrink-0", convo?.id === c.id ? "text-primary" : "text-mute")} />
                <button onClick={() => open(c.id)} className="min-w-0 flex-1 text-left">
                  <div className={cx("truncate text-sm font-semibold", convo?.id === c.id ? "text-primary" : "text-ink-900")}>{c.title}</div>
                  <div className="text-[11px] text-mute">{relTime(c.updatedAt)}</div>
                </button>
                <button onClick={() => remove(c.id)} title="Delete chat" className="hidden rounded-full p-1 text-mute hover:bg-danger/10 hover:text-danger group-hover:block"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            ))}
          </div>
          <div className="mt-3 border-t border-ink-100 pt-3">
            <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-mute">Course context</div>
            <select value={courseId} onChange={(e) => setCourseId(e.target.value)} aria-label="Course context" className="w-full rounded-2xl border border-ink-300/70 bg-white px-3 py-2.5 text-sm font-semibold">
              {contexts.map((c) => <option key={c.courseId} value={c.courseId}>{c.title}{c.subscribed ? " ✓" : ""}</option>)}
            </select>
            {ctx?.progress && (
              <div className="mt-2">
                <div className="text-[11px] text-sub">{ctx.subscribed ? `Progress: ${ctx.progress.label}` : "Not subscribed · general help only"}</div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-primary-soft"><div className="h-full rounded-full bg-primary" style={{ width: `${ctx.subscribed ? ctx.progress.percent : 0}%` }} /></div>
              </div>
            )}
          </div>
        </Card>
      )}

      {/* ───────── chat ───────── */}
      <Card className="flex h-[680px] flex-col overflow-hidden">
        <div className="flex items-center gap-3 border-b border-ink-100 px-5 py-3.5">
          <Bot size={40} />
          <div className="min-w-0 flex-1">
            <div className="font-bold">Dexter · AI Tutor</div>
            <div className="flex items-center gap-1.5 truncate text-xs text-sub"><span className="h-2 w-2 rounded-full bg-success" /> Online · {convo?.courseTitle ?? ctx?.title ?? "Pick a course"}</div>
          </div>
          {convo?.lesson && <span className="hidden items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-xs font-bold text-primary md:inline-flex"><BookOpen className="h-3.5 w-3.5" /> {convo.lesson}</span>}
          {convo && <Button size="sm" variant={guideOpen ? "primary" : "secondary"} onClick={() => setGuideOpen((g) => !g)}><Target className="h-3.5 w-3.5" /> Learning guidance</Button>}
        </div>

        <div className="scroll-thin flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {!convo && (
            <div className="grid h-full place-items-center text-center">
              <div><Bot size={56} /><h3 className="mt-3">Ask Dexter anything</h3><p className="mt-1 max-w-sm text-sm text-sub">Pick a course on the left and ask a question — Dexter answers in the context of that course.</p></div>
            </div>
          )}
          {convo?.messages.map((m) => m.role === "user" ? (
            <div key={m.id} className="flex justify-end"><div className="max-w-[78%] rounded-3xl rounded-br-md bg-primary px-4 py-3 text-[14px] text-white">{m.content}</div></div>
          ) : (
            <div key={m.id} className="flex gap-3">
              <Bot size={32} />
              <div className="min-w-0 max-w-[85%]">
                <div className="rounded-3xl rounded-tl-md bg-surface px-4 py-3"><ChatMarkdown content={m.content} /></div>
                {m.model !== "greeting" && (
                  <div className="mt-1.5 flex items-center gap-3 pl-1 text-[11px] text-mute">
                    <button onClick={() => rate(m, true)} className={cx("inline-flex items-center gap-1 hover:text-primary", m.helpful === true && "font-bold text-primary")}><ThumbsUp className="h-3 w-3" /> Helpful</button>
                    <button onClick={() => rate(m, false)} className={cx("inline-flex items-center gap-1 hover:text-danger", m.helpful === false && "font-bold text-danger")}><ThumbsDown className="h-3 w-3" /></button>
                    <button onClick={() => { navigator.clipboard?.writeText(m.content); toast("success", "Copied."); }} className="inline-flex items-center gap-1 hover:text-primary"><Copy className="h-3 w-3" /> Copy</button>
                    {m.id === lastAssistant?.id && <button onClick={regenerate} disabled={sending} className="inline-flex items-center gap-1 hover:text-primary disabled:opacity-50"><RefreshCw className="h-3 w-3" /> Regenerate</button>}
                  </div>
                )}
              </div>
            </div>
          ))}
          {sending && (
            <div className="flex gap-3"><Bot size={32} /><div className="flex items-center gap-1 rounded-3xl bg-surface px-4 py-3">{[0, 1, 2].map((i) => <span key={i} className="h-2 w-2 animate-bounce rounded-full bg-primary/60" style={{ animationDelay: `${i * 120}ms` }} />)}</div></div>
          )}
          {convo && !sending && convo.suggestions.length > 0 && (
            <div className="pl-11">
              <div className="mb-2 text-xs font-semibold text-sub">Suggested follow-ups</div>
              <div className="flex flex-wrap gap-2">
                {convo.suggestions.map((s, i) => (
                  <button key={s} onClick={() => ask(s)} className="inline-flex items-center gap-1 rounded-full border border-primary-light bg-white px-3.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary-soft">
                    {i === 0 && <Sparkles className="h-3 w-3" />}{s}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form onSubmit={(e) => ask(input, e)} className="border-t border-ink-100 px-5 py-3">
          <div className="flex items-center gap-2 rounded-full border border-ink-300/70 bg-white py-1.5 pl-5 pr-1.5 focus-within:border-primary">
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder={convo && convo.messages.length > 1 ? "Ask a follow-up question…" : "Ask Dexter anything about this course…"}
              className="flex-1 bg-transparent text-[15px] focus:outline-none" aria-label="Message Dexter" />
            <button type="submit" disabled={!input.trim() || sending} aria-label="Send" className="grid h-10 w-10 place-items-center rounded-full bg-primary text-white disabled:opacity-40"><Send className="h-4 w-4" /></button>
          </div>
          <p className="mt-1.5 text-center text-[11px] text-mute">Dexter can make mistakes. Double-check important information with your instructor.</p>
        </form>
      </Card>

      {/* ───────── learning guidance ───────── */}
      {guideOpen && (
        <Card className="flex h-[680px] flex-col p-5">
          <div className="flex items-start justify-between">
            <div><h3 className="leading-tight">Learning guidance</h3><div className="text-xs font-semibold text-primary">Personalised by AI</div></div>
            <button onClick={() => setGuideOpen(false)} aria-label="Close guidance" className="rounded-full p-1.5 text-mute hover:bg-muted"><X className="h-4 w-4" /></button>
          </div>
          {!guide ? <div className="mt-4 space-y-3"><Skeleton className="h-20" /><Skeleton className="h-40" /><Skeleton className="h-32" /></div> : (
            <div className="scroll-thin -mx-1 mt-4 flex-1 space-y-5 overflow-y-auto px-1">
              {guide.progress && (
                <div className="rounded-2xl bg-surface p-3.5">
                  <div className="text-xs text-sub">Course progress</div>
                  <div className="mt-0.5 flex items-baseline gap-2"><span className="text-2xl font-extrabold">{guide.progress.subscribed ? guide.progress.percent : 0}%</span><span className="text-xs text-sub">{guide.progress.subscribed ? guide.progress.label : "not subscribed"}</span></div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-primary-soft"><div className="h-full rounded-full bg-primary" style={{ width: `${guide.progress.subscribed ? guide.progress.percent : 0}%` }} /></div>
                </div>
              )}
              <div>
                <div className="text-sm font-bold">Check your understanding</div>
                <div className="mb-2.5 mt-0.5 text-xs text-sub">{guide.quiz.question}</div>
                <div className="space-y-2">
                  {guide.quiz.options.map((o, i) => {
                    const right = picked !== null && i === guide.quiz.answer, wrong = picked === i && i !== guide.quiz.answer;
                    return (
                      <button key={o} disabled={picked !== null} onClick={() => setPicked(i)}
                        className={cx("flex w-full items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-left text-sm transition", right ? "border-success bg-success/10 font-semibold text-[#15803d]" : wrong ? "border-danger bg-danger/10 text-danger" : "border-ink-100 hover:border-primary-light")}>
                        {right ? <Check className="h-4 w-4 shrink-0" /> : <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-muted text-[10px] font-bold text-sub">{"ABC"[i]}</span>}
                        {o}
                      </button>
                    );
                  })}
                </div>
                {picked !== null && <p className={cx("mt-2 text-xs font-semibold", picked === guide.quiz.answer ? "text-[#15803d]" : "text-danger")}>{picked === guide.quiz.answer ? "Correct! " : "Not quite. "}{guide.quiz.why}</p>}
                {picked !== null && <button onClick={() => convo && loadGuide(convo.id)} className="mt-1 text-xs font-bold text-primary hover:underline">Another question</button>}
              </div>
              <div>
                <div className="mb-2 text-sm font-bold">Recommended next</div>
                <div className="space-y-1">
                  {guide.recommended.map((r) => {
                    const Icon = { practice: Target, class: CalendarDays, resource: Download, session: Users, subscribe: Crown }[r.kind];
                    const body = (
                      <div className="flex items-center gap-3 rounded-2xl px-2 py-2 hover:bg-surface">
                        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary"><Icon className="h-4 w-4" /></div>
                        <div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold">{r.title}</div><div className="truncate text-[11px] text-sub">{r.kind === "class" ? `Next live class · ${fmtWhen(r.detail.split("· ")[1])}` : r.detail}</div></div>
                        {r.href && <ChevronRight className="h-4 w-4 text-mute" />}
                      </div>
                    );
                    return r.href ? <Link key={r.title} href={r.href}>{body}</Link> : <div key={r.title}>{body}</div>;
                  })}
                </div>
              </div>
            </div>
          )}
          <Button variant="outline" size="sm" className="mt-3 w-full" onClick={() => setGuideOpen(false)}><ArrowLeft className="h-3.5 w-3.5" /> Back to conversation</Button>
        </Card>
      )}
    </div>
  );
}
