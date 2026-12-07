"use client";
// [M1] Member 1 â€“ Amed Rawnak Ishrak Bhuban (22299140)
// MODULE 2 / FEATURE 1 â€“ Course Preview: free preview video, learning outcomes, outline, instructor, purchase card (Figma 2.2)
import Link from "next/link";
import { use, useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft, Award, BarChart3, Check, ChevronDown, Clock, CreditCard, FileText, Globe, Heart, HelpCircle, Lock, Pencil, Play, PlayCircle, ShieldCheck, ShoppingCart, Video,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { bdt, duration, hours, mediaUrl, price, type CourseDetail, type LessonType } from "@/lib/courseMarketplace";
import { CourseTabs, CoursesHeader, Stars, Thumb } from "@/components/course-marketplace/bits";
import { Modal } from "@/components/Modal";
import { ReviewSection } from "@/components/ReviewSection";
import { Avatar, Button, Card, cx, inputCls, Label, Skeleton, useToast } from "@/components/ui";

const LessonIcon = ({ type, className }: { type: LessonType; className?: string }) =>
  type === "VIDEO" ? <Play className={cx("fill-current", className)} /> : type === "TEXT" ? <FileText className={className} /> : <HelpCircle className={className} />;

export default function CoursePreview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { user } = useAuth();
  const toast = useToast();
  const [c, setC] = useState<CourseDetail | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [playing, setPlaying] = useState<{ id: string; title: string } | null>(null);
  const [buying, setBuying] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  const load = useCallback(() => api<CourseDetail>(`/courses/${id}`).then((d) => { setC(d); setOpen((o) => (Object.keys(o).length ? o : { [d.sections[0]?.id ?? ""]: true })); }).catch((e) => setError(e.message)), [id]);
  useEffect(() => { load(); }, [load]);

  const play = (l: { id: string; title: string }) => {
    setPlaying(l);
    window.scrollTo({ top: 0, behavior: "smooth" });
    setTimeout(() => videoRef.current?.play().catch(() => {}), 50);
  };
  const wishlist = async () => {
    if (!user) return router.push(`/login?next=/course-marketplace/${id}`);
    const r = await api<{ wishlisted: boolean }>(`/courses/${id}/wishlist`, { method: "POST" });
    setC((x) => x && { ...x, wishlisted: r.wishlisted });
    toast("success", r.wishlisted ? "Added to your wishlist" : "Removed from your wishlist");
  };
  const buy = () => (user ? setBuying(true) : router.push(`/login?next=/course-marketplace/${id}`));

  if (error) return <div className="max-w-[1120px]"><CoursesHeader title="Course" active={0} /><Card className="p-10 text-center text-sub">{error}</Card></div>;
  if (!c) return <div className="max-w-[1120px] space-y-4"><Skeleton className="h-12 w-1/2" /><div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]"><Skeleton className="h-[640px] rounded-3xl" /><Skeleton className="h-[420px] rounded-3xl" /></div></div>;

  const off = c.compareAtBdt ? Math.round((1 - c.priceBdt / c.compareAtBdt) * 100) : 0;
  const daysLeft = c.offerEndsAt ? Math.max(1, Math.ceil((new Date(c.offerEndsAt).getTime() - Date.now()) / 864e5)) : null;
  const preview = playing ?? c.previewLesson;

  return (
    <div className="max-w-[1120px]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link href="/course-marketplace" className="flex items-center gap-1.5 text-sm font-bold text-primary"><ArrowLeft className="h-4 w-4" /> Back to marketplace</Link>
        <CourseTabs active={0} />
      </div>
      {c.status !== "PUBLISHED" && (
        <div className="mb-4 rounded-2xl bg-warning/15 px-5 py-3 text-sm font-semibold text-[#b45309]">Preview only â€” this course is {c.status.replace("_", " ").toLowerCase()} and not visible to learners yet.</div>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="overflow-hidden">
          {/* hero: free preview video */}
          {preview && playing ? (
            <div className="bg-black">
              <video ref={videoRef} key={preview.id} src={mediaUrl(`/courses/lessons/${preview.id}/video`)} controls className="aspect-video w-full" />
              <div className="flex items-center justify-between bg-ink-900 px-5 py-2.5 text-sm text-white"><span className="font-semibold">Free preview Â· {preview.title}</span><button onClick={() => setPlaying(null)} className="text-white/70 hover:text-white">Close</button></div>
            </div>
          ) : (
            <Thumb course={c} showTitle={false} className="aspect-[2.4/1]">
              {c.previewLesson ? (
                <button onClick={() => play(c.previewLesson!)} className="absolute inset-0 grid place-items-center" aria-label="Play free preview">
                  <span className="grid h-16 w-16 place-items-center rounded-full bg-white text-primary shadow-pop transition hover:scale-105"><Play className="ml-1 h-7 w-7 fill-current" /></span>
                  <span className="absolute bottom-4 rounded-full bg-black/50 px-3 py-1 text-xs font-bold">Free preview Â· {duration(c.previewLesson.durationMin)}</span>
                </button>
              ) : <div className="absolute inset-0 grid place-items-center text-sm font-bold text-white/80">No preview video</div>}
            </Thumb>
          )}

          <div className="space-y-6 p-6">
            <div>
              <div className="flex gap-2">
                <span className="rounded-full bg-primary-soft px-3 py-1 text-xs font-bold text-primary">{c.category}</span>
                {c.badge && <span className="rounded-full bg-[#fff7ed] px-3 py-1 text-xs font-bold text-[#c2410c]">{c.badge}</span>}
                <span className="rounded-full bg-muted px-3 py-1 text-xs font-bold text-sub">{c.level}</span>
              </div>
              <h1 className="mt-3 text-[28px]">{c.title}</h1>
              {c.subtitle && <p className="mt-1.5 text-sub">{c.subtitle}</p>}
              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                <span className="flex items-center gap-2"><Avatar name={c.instructor.name} size={28} /><b className="text-ink-900">{c.instructor.name}</b>{c.instructor.headline && <span className="text-sub">Â· {c.instructor.headline}</span>}</span>
                <Stars avg={c.ratingAvg} count={c.learners} className="text-sm" />
                <span className="text-sub">Updated {new Date(c.updatedAt).toLocaleDateString("en-GB", { month: "short", year: "numeric" })}</span>
                <span className="flex items-center gap-1 text-sub"><Globe className="h-3.5 w-3.5" /> {c.language}</span>
              </div>
            </div>

            {c.whatYouLearn.length > 0 && (
              <section>
                <h3 className="text-lg font-bold">What you&apos;ll learn</h3>
                <ul className="mt-3 grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
                  {c.whatYouLearn.map((w) => <li key={w} className="flex gap-2.5 text-sm text-ink-700"><Check className="mt-0.5 h-4 w-4 shrink-0 text-success" strokeWidth={3} /> {w}</li>)}
                </ul>
              </section>
            )}

            <section>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-lg font-bold">Course outline</h3>
                <span className="text-xs text-sub">{c.summary.sections} sections Â· {c.summary.lessons} lessons Â· {duration(c.summary.totalMinutes)} total</span>
              </div>
              <div className="mt-3 space-y-2.5">
                {c.sections.map((s) => {
                  const isOpen = !!open[s.id];
                  return (
                    <div key={s.id} className={cx("overflow-hidden rounded-2xl border", isOpen ? "border-primary-light/60 bg-primary-soft/40" : "border-ink-100")}>
                      <button onClick={() => setOpen((o) => ({ ...o, [s.id]: !isOpen }))} aria-expanded={isOpen} className="flex w-full items-center gap-3 px-4 py-3.5 text-left">
                        <ChevronDown className={cx("h-4 w-4 shrink-0 text-sub transition", isOpen && "rotate-180")} />
                        <span className="flex-1 font-bold text-ink-900">Section {s.order}: {s.title}</span>
                        <span className="text-xs text-sub">{s.lessons.length} lessons Â· {duration(s.totalMinutes)}</span>
                      </button>
                      {isOpen && (
                        <ul className="space-y-0.5 px-4 pb-3">
                          {s.lessons.map((l) => (
                            <li key={l.id} className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm">
                              <LessonIcon type={l.type} className="h-3.5 w-3.5 shrink-0 text-primary" />
                              <span className={cx("flex-1", l.locked ? "text-ink-700" : "font-semibold text-ink-900")}>{l.type === "TEXT" && !l.title.startsWith("Reading") ? `Reading: ${l.title}` : l.title}</span>
                              {l.isPreview && l.hasVideo && !c.owned ? (
                                <button onClick={() => play(l)} className="rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-bold text-primary hover:bg-primary hover:text-white">Preview</button>
                              ) : l.locked ? <Lock className="h-3.5 w-3.5 text-mute" aria-label="Locked" /> : null}
                              <span className="w-12 text-right text-xs text-sub">{l.type === "QUIZ" ? `${l.durationMin} q` : `${l.durationMin} min`}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {c.description && c.description !== c.subtitle && (
              <section><h3 className="text-lg font-bold">About this course</h3><p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-700">{c.description}</p></section>
            )}
          </div>
        </Card>

        <div className="space-y-5 lg:sticky lg:top-4">
          <Card className="p-6">
            <div className="flex flex-wrap items-baseline gap-2.5">
              <span className={cx("text-[30px] font-extrabold", c.priceBdt === 0 ? "text-success" : "text-ink-900")}>{price(c.priceBdt)}</span>
              {c.compareAtBdt && <span className="text-sm text-mute line-through">{bdt(c.compareAtBdt)}</span>}
              {off > 0 && <span className="rounded-full bg-danger/10 px-2.5 py-0.5 text-xs font-bold text-[#b91c1c]">{off}% off</span>}
            </div>
            {daysLeft && <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-danger"><Clock className="h-4 w-4" /> Offer ends in {daysLeft} day{daysLeft > 1 ? "s" : ""}</p>}

            <div className="mt-5 space-y-3">
              {c.isOwner ? (
                <Link href={`/course-marketplace/teach/${c.id}`} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary font-bold text-white"><Pencil className="h-4 w-4" /> This is your course â€” open editor</Link>
              ) : c.owned ? (
                <Link href={`/course-marketplace/learning/${c.id}`} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-success font-bold text-white"><PlayCircle className="h-5 w-5" /> You own this course â€” continue</Link>
              ) : (
                <Button size="lg" className="w-full" onClick={buy} disabled={c.status !== "PUBLISHED"}>
                  <ShoppingCart className="h-5 w-5" /> {c.priceBdt === 0 ? "Enroll for free" : "Buy now â€” full access"}
                </Button>
              )}
              {!c.isOwner && !c.owned && (
                <Button variant="outline" size="lg" className="w-full" onClick={wishlist}>
                  <Heart className={cx("h-5 w-5", c.wishlisted && "fill-primary")} /> {c.wishlisted ? "In your wishlist" : "Add to wishlist"}
                </Button>
              )}
            </div>
            <p className="mt-3 text-center text-xs text-mute">Secure checkout Â· 7-day refund guarantee</p>

            <h4 className="mt-6 text-sm font-bold text-ink-900">This course includes</h4>
            <ul className="mt-3 space-y-3 text-sm text-ink-700">
              <li className="flex items-center gap-3"><Video className="h-4 w-4 text-primary" /> {hours(c.includes.videoMinutes)} of on-demand video</li>
              <li className="flex items-center gap-3"><FileText className="h-4 w-4 text-primary" /> {c.includes.articlesAndResources} articles & downloadable resources</li>
              {c.includes.quizzes > 0 && <li className="flex items-center gap-3"><HelpCircle className="h-4 w-4 text-primary" /> {c.includes.quizzes} section {c.includes.quizzes === 1 ? "quiz" : "quizzes"}</li>}
              <li className="flex items-center gap-3"><BarChart3 className="h-4 w-4 text-primary" /> Progress tracking & completion badge</li>
              <li className="flex items-center gap-3"><Award className="h-4 w-4 text-primary" /> Certificate of completion</li>
              <li className="flex items-center gap-3"><Globe className="h-4 w-4 text-primary" /> Lifetime access on web & mobile</li>
            </ul>
          </Card>

          <Card className="p-6">
            <h4 className="text-sm font-bold text-ink-900">Your instructor</h4>
            <div className="mt-4 flex items-center gap-3">
              <Avatar name={c.instructor.name} size={52} />
              <div>
                <div className="font-bold text-ink-900">{c.instructor.name}</div>
                <div className="text-xs text-sub">{c.instructor.headline ?? "Instructor"} Â· {c.instructor.years} yr{c.instructor.years > 1 ? "s" : ""} on Dexterity</div>
              </div>
            </div>
            {c.instructor.isVerified && <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-success/15 px-3 py-1 text-xs font-bold text-[#15803d]"><ShieldCheck className="h-3.5 w-3.5" /> Verified instructor</span>}
            <p className="mt-3 text-xs text-sub">{c.instructor.courses} course{c.instructor.courses === 1 ? "" : "s"} Â· {c.instructor.learners.toLocaleString()} learners{c.instructor.avgRating ? ` Â· ${c.instructor.avgRating} avg rating` : ""}</p>
          </Card>
        </div>
      </div>
      <ReviewSection courseId={id} onSubmitted={load} />

      <PurchaseModal course={c} open={buying} onClose={() => setBuying(false)} onDone={() => router.push(`/course-marketplace/learning/${c.id}?purchased=1`)} />
    </div>
  );
}

/** Mock checkout (same test cards as Member 2's subscription checkout) */
function PurchaseModal({ course, open, onClose, onDone }: { course: CourseDetail; open: boolean; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [card, setCard] = useState("4242 4242 4242 4242");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const free = course.priceBdt === 0;
  const pay = async () => {
    setBusy(true); setErr("");
    try {
      const r = await api<{ message: string }>(`/courses/${course.id}/purchase`, { method: "POST", body: free ? {} : { cardNumber: card } });
      toast("success", r.message);
      onDone();
    } catch (e) {
      setErr((e as Error).message);
    } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} className="max-w-md">
      <div className="p-7">
        <h3 className="text-xl font-extrabold">{free ? "Enroll in this course" : "Checkout"}</h3>
        <div className="mt-4 flex items-center gap-3 rounded-2xl bg-muted p-3">
          <Thumb course={course} showTitle={false} className="h-12 w-16 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1"><div className="truncate text-sm font-bold">{course.title}</div><div className="text-xs text-sub">{course.instructor.name}</div></div>
          <div className="text-right font-extrabold">{price(course.priceBdt)}</div>
        </div>
        {!free && (
          <div className="mt-5 space-y-3">
            <div>
              <Label>Card number</Label>
              <div className="relative"><CreditCard className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" /><input value={card} onChange={(e) => setCard(e.target.value)} className={cx(inputCls, "pl-11")} inputMode="numeric" aria-label="Card number" /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Expiry</Label><input defaultValue="12/29" className={inputCls} aria-label="Expiry" /></div>
              <div><Label>CVC</Label><input defaultValue="123" className={inputCls} aria-label="CVC" /></div>
            </div>
            <p className="text-xs text-mute">Test mode: 4242 4242 4242 4242 succeeds Â· 4000 0000 0000 0002 is declined.</p>
          </div>
        )}
        {err && <p className="mt-4 rounded-xl bg-danger/10 px-4 py-2.5 text-sm font-semibold text-[#b91c1c]">{err}</p>}
        <Button size="lg" className="mt-6 w-full" loading={busy} onClick={pay}>
          {free ? "Enroll now" : `Pay ${bdt(course.priceBdt)}`}
        </Button>
        <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-mute"><ShieldCheck className="h-3.5 w-3.5" /> Secure checkout Â· 7-day refund guarantee</p>
      </div>
    </Modal>
  );
}

