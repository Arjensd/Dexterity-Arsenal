# Module 2 walkthrough (read before meeting the faculty)

**Project:** Dexterity Arsenal · CSE471 · Group 04 · Section 10. Everything is in the same project as Module 1: one website, one API, one database.

| Tag in code | Member | Module 2 feature | Part of this guide |
|---|---|---|---|
| `[M1] Module 2` | Amed Rawnak Ishrak Bhuban (22299140) | #1 Course Creation & Marketplace | **A** |
| `[M4] Module 2` | Md. Abdullah (22299119) | #4 AI-Powered Learning Assistant | **B** |
| `[M2]` | Md. Jubair Hossain (21301573) | #2 Live Course Subscription Model (already in the base) | – |

**Before any demo:** run `./reset-data.sh` once. It creates the new tables and reloads every member's demo data. Then run `./start.sh`.
**Postman:** the whole collection (folders 0–11) passes: **285 requests / 449 tests**.

---

## A. [M1] Course Creation & Marketplace (Rawnak)

**Requirement (from the project doc):**
- Instructors can create, upload and sell structured video or text courses.
- Learners can search courses by topic, preview outlines, purchase full access and track their completion progress.

**Figma frames followed:**
- 2.1 Course Marketplace
- 2.2 Course Preview
- 2.3 My Learning & progress
- 2.4 Create a course
- 2.5 Submitted for review

**APIs:** the 9 endpoints from Rawnak's Assignment 03 (API 2.1–2.9) are all here, with the same paths under `/api/courses` and `/api/enrollments`.
- They are rewritten in the project's style: UUIDs, a JWT instead of `userId`/`instructorId` in the body, zod validation and `{ success, data }` responses.
- A few endpoints the screens need were added: wishlist, quiz check, notes, Q&A, lesson video/resource upload, and admin review.

### A1. Demo accounts (password `Password123!`)

| Account | What's seeded |
|---|---|
| **rawnak@** (button "Rawnak · Skill Exchange") | **Learner:** owns *UI/UX Design Fundamentals with Figma* with 7 of 32 lessons done (22 %) and a 5-day streak, stopped at lesson 2.3, which has 2 PDF resources. His wishlist has *Advanced Prototyping in Figma*. **Instructor:** has a DRAFT *Python for Beginners: Zero to Projects*. 4 of its lessons are ready; "2.2 Writing your first function" still needs its video. |
| admin@ | Reviews courses. *Figma Auto Layout Masterclass* (by Lamia) is already waiting for review. |
| learner@ (Lina) | Finished *JavaScript Essentials* (100 %). |

The marketplace has 13 published courses in 7 topics, from verified and new instructors. Two of them are free.

### A2. How it works

```
Instructor ─► /course-marketplace/teach/:id ─► POST /api/courses · /:id/sections · /sections/:id/lessons (multer upload)
                                             └► POST /api/courses/:id/submit ─► PENDING_REVIEW ─► admin POST /api/courses/admin/:id/review ─► PUBLISHED
Learner ─► /course-marketplace ─► GET /api/courses?search&category&level&maxPrice&sort
        ─► /course-marketplace/:id ─► GET /api/courses/:id (locked lessons hide their content) ─► POST /:id/purchase (mock card)
        ─► /course-marketplace/learning/:id ─► /api/enrollments/... (complete, quiz, notes, progress)
```

- **Models:**
  - `VideoCourse` → `VideoSection` → `VideoLesson` (VIDEO / TEXT / QUIZ) → `LessonResource`
  - `CourseEnrollment` → `LessonProgress`
  - plus `LessonNote`, `VideoCourseQuestion` and `CourseWishlist`
  - These are *self-paced* courses. They're separate from Jubair's subscription-based `LiveCourse`, so they're named `VideoCourse` to avoid clashing.
- **Publishing checklist** (`publishChecklist()`):
  - title, category and level
  - a thumbnail (a gradient or an uploaded image)
  - a price (0 = free)
  - at least **5 lessons with content**: a video file, text, or quiz questions
  - admin approval
- **Who can open a lesson** (`canOpenLesson()`):
  - the course owner and admins
  - learners who bought the course
  - anyone, for a free-preview lesson when the course allows previews
- Videos stream with HTTP Range (seeking works). `<video>` can't send headers, so the same JWT goes in `?token=`.
- **Payment:**
  - It uses the same mock gateway as Jubair's subscriptions: card `4242 4242 4242 4242` succeeds and `4000 0000 0000 0002` is declined (402).
  - A purchase runs in a transaction: it creates the enrollment, adds 1 to `learners`, and notifies the instructor.
- **Progress:**
  - per section and overall (%), plus minutes watched
  - the next unfinished lesson, and where you stopped (`lastLessonId`)
  - a daily streak
  - at 100 %, a "Course completed" notification
- **Quiz answers never leave the server.** The learner sends answers to `POST /enrollments/:id/lessons/:lessonId/quiz`. They're only told which ones are wrong, and the lesson completes when all are right.
- **Instructor earnings** are 85 % of each sale, shown on the "Teach a course" tab.

### A3. Files (all tagged `[M1] Module 2`)

| Layer | File |
|---|---|
| Model | `backend/prisma/schema.prisma`: `VideoCourse`, `VideoSection`, `VideoLesson`, `LessonResource`, `CourseEnrollment`, `LessonProgress`, `LessonNote`, `VideoCourseQuestion`, `CourseWishlist`, plus enums `VideoCourseStatus`, `CourseLevel`, `LessonType` |
| Service | `backend/src/services/courseCatalog.ts`: cards, checklist, access rules, progress and streak |
| Controller | `backend/src/routes/courses.ts` (marketplace, instructor, uploads, admin review, Q&A, purchase), `backend/src/routes/learning.ts` (My Learning), mounted in `app.ts` |
| Seed | `backend/prisma/seed.ts` → `seedCourseMarketplace()`; sample media in `backend/sample/course/` (demo videos + PDFs) |
| View | `frontend/src/app/(app)/course-marketplace/` (`page.tsx` marketplace, `[id]` preview, `learning/` + `learning/[id]` player, `teach/` + `teach/[id]` editor), `frontend/src/components/course-marketplace/bits.tsx`, `frontend/src/lib/courseMarketplace.ts`, "Courses" nav item in `Shell.tsx` |
| Tests | Postman folder **7** (46 requests), `backend/postman/POSTMAN-GUIDE.md` |

### A4. Demo script (about 7 minutes)

1. Log in with **Rawnak · Skill Exchange** and click **Courses** in the sidebar.
2. **Marketplace (2.1).**
   - Type "design" in the search box, click the **Design** chip, then change **Level**, **Price** and **Sort**.
   - Click the ♥ on a card to add it to the wishlist.
3. **Preview (2.2).**
   - Open *User Research & Usability Testing*. Click the play button to watch the free preview; locked lessons show a padlock.
   - Click **Buy now**. Try card `4000 0000 0000 0002` to show the decline, then `4242 4242 4242 4242`.
   - You land in the player with "Purchase complete".
4. **My Learning (2.3).**
   - Go to **My learning** and click **Continue** on *UI/UX Design Fundamentals*. It opens lesson 2.3 with 22 % and a 5-day streak.
   - Play the video and open **Resources** to download the PDF.
   - Click **Mark as complete** and watch the % and the section count go up.
   - Click **Next lesson** until the section quiz. Answer it (right answers: option 2, then option 1).
   - Show **Notes** and **Q&A**.
5. **Create a course (2.4).**
   - Go to **Teach a course** and click **Edit** on *Python for Beginners*. The checklist says "4 of 5".
   - On lesson 2.2 click **Draft · upload video**, pick `backend/sample/course/lesson-1-1-installing-python.mp4` and watch the upload %.
   - Optional: drag a video into the dashed drop zone, use **Add lesson → Quiz**, change the price, pick a thumbnail colour, then **Save draft**.
6. **Submitted (2.5).**
   - Click **Submit for review** to open the modal. The editor is now locked.
7. **Admin approval.** In Postman, run folder 7's admin requests, or call `POST /api/courses/admin/:id/review {"decision":"APPROVE"}` as admin.
   - Rawnak gets a "Course approved" notification, and the course appears in the marketplace.

### A5. Likely viva questions

- **Where's MVC?**
  - Model = the Prisma models above.
  - Controller = `routes/courses.ts`, `routes/learning.ts` and `services/courseCatalog.ts`.
  - View = the Next.js pages.
- **How do you stop people watching paid lessons?** The preview API returns `locked: true` and no content. The video route checks `canOpenLesson()` (403 otherwise). Quiz answers are never sent to the browser.
- **How are uploads handled?**
  - `multer` with a type filter (MP4/MOV/WEBM, max 500 MB; images 5 MB; resources 50 MB).
  - A failed request deletes the file it just saved, and deleting a lesson deletes its files.
  - The browser reads the video's length before uploading and shows a progress bar (XHR `upload.onprogress`).
- **Why admin review?** So only checked courses reach the marketplace. Any signed-in user can *create* a course, but it can't be sold until an admin approves it. Editing is locked while it's in review or published (409).
- **Double purchase / buying your own course?** `@@unique([userId, courseId])` → 409. Buying your own course → 400. The enrollment and the learner count are updated in one `$transaction`.
- **Ratings?** They're seeded. The rating & review system is Module 2 · Member 3; it will update `ratingAvg` / `ratingCount`.

### A6. Known limitations

- Payments are the mock gateway (no real Stripe or bKash), like Jubair's subscriptions.
- There's no admin **web page** for course review yet; use Postman or the API.
- Lessons reorder with ↑/↓ buttons, not drag and drop. Files are stored on disk in `backend/uploads/courses/`. There's no certificate PDF yet; the completion badge and notification are shown instead.

---

## B. [M4] AI-Powered Learning Assistant (Abdullah)

**Feature:** Module 2 · #4 **AI-Powered Learning Assistant**. Owner: Md. Abdullah (22299119). In the code, look for `[M4] Module 2`.
**Requirement (from the project doc):**
- An AI tutor (OpenAI API) that answers learner questions in real time.
- Learning guidance personalised to the learner's course and progress.
- AI that helps instructors generate course outlines.

**Figma frames followed:** 2.1 AI Tutor chat, 2.2 Learning guidance panel, 2.3 Course Outline Generator form, 2.4 Generated outline, 2.5 "Outline saved" modal.

### B1. Running it

It runs the same way as Module 1. Run `./reset-data.sh` once; it creates the 3 new tables and loads the new demo data. Then run `./start.sh`.
- **No key needed.** When `OPENAI_API_KEY` is empty, the assistant runs as **"Dexter offline"**: a built-in knowledge base and outline templates. The header badge says *Dexter offline*.
- **With a real key**, put these in `backend/.env` and restart:
  ```
  OPENAI_API_KEY=sk-...
  OPENAI_MODEL=gpt-4o-mini
  ```
  The badge then says *OpenAI*, and answers, quizzes, outlines and free-text "Refine with AI" come from the model.
- `GET /api/health` returns `"aiAssistant": "offline" | "openai"`.

Demo accounts (password `Password123!`):

| Account | Role | Seeded for Module 2 |
|---|---|---|
| abdullah@dexterity.test | learner | PRO subscription to *Full-Stack Development Course* (Lesson 3 of 8), 2 old chats ("useEffect cleanup explained", "SQL joins practice") |
| jubair@dexterity.test | instructor | 2 outlines: "REST APIs with Node.js" (already saved → DRAFT course), "Intro to Python for Data Analysis" (outline only) |

### B2. How it fits into the project

```
Learner ──► /ai-tutor (Learner mode) ──► /api/ai-tutor/*  ──► services/ai.ts ──► OpenAI  (or tutorKnowledge.ts offline)
                                             │ reads LiveCourse, LiveClass, Subscription, Resource, AvailabilitySlot  ← Member 2
Instructor ► /ai-tutor?mode=instructor ──► /api/course-outlines/* ──► services/ai.ts (generateOutline / refineOutline)
                                             │ reads InstructorProfile.skills  ← my Module 1 resume parser
                                             └ "Save as live course" creates a DRAFT LiveCourse + Basic plan ← Member 2's My Live Courses
```

- **Personalisation.** Progress = how many of the course's `LiveClass` dates are in the past ("Lesson 3 of 8"). The current lesson is the next class. The plan comes from `getEntitlement` (Member 2).
- **Guidance panel.** It shows:
  - course progress
  - a 3-option quiz on the current topic
  - "Recommended next":
    - a practice task
    - the next live class
    - a resource (PRO/PREMIUM only)
    - a subscribe prompt if not subscribed
    - the instructor's open session slot
- **Outlines.** The topic decides the template (web / data / design / generic). Level, number of modules, weeks and formats shape the lessons. The goals become an outcome. Profile skills that fit the topic become "Hands-on with X" lessons.

### B3. Files (all tagged `[M4] Module 2`)

| Layer | File |
|---|---|
| Model | `backend/prisma/schema.prisma`: `TutorConversation`, `TutorMessage`, `CourseOutline`, enum `OutlineStatus` |
| Service | `backend/src/services/ai.ts` (OpenAI client + offline tutor + outline generator/refiner), `backend/src/services/tutorKnowledge.ts` (16 topics) |
| Controller | `backend/src/routes/aiTutor.ts`, `backend/src/routes/courseOutlines.ts`, mounted in `backend/src/app.ts` |
| Seed | `backend/prisma/seed.ts` → `seedAiAssistant()` |
| View | `frontend/src/app/(app)/ai-tutor/page.tsx`, `.../ai-tutor/outlines/[id]/page.tsx`, `frontend/src/components/ai-tutor/{TutorChat,OutlineGenerator,ChatMarkdown}.tsx`, `frontend/src/lib/aiTutor.ts`, nav item in `components/Shell.tsx` |
| Tests | Postman folder **6** (22 requests), `backend/postman/POSTMAN-GUIDE.md` |

### B4. Demo script (about 6 minutes)

1. Run `./reset-data.sh`, then `./start.sh`. Log in as **Abdullah** and open **AI Tutor**.
2. **Chat (2.1).**
   - Point out the history on the left and the course context with "Lesson 3 of 8".
   - Click **New chat**. Ask: *"What's the difference between Server Components and Client Components in Next.js?"*
   - Click **Explain with a code example** (code block + key takeaways).
   - Try 👍 **Helpful**, **Copy** and **Regenerate**.
3. **Guidance (2.2).**
   - Click **Learning guidance**: progress 25 %, quiz, recommended next.
   - Answer the quiz (green = right) and click **Another question**. **Back to conversation**.
4. **Outline generator (2.3).**
   - Switch to **Instructor mode**. It says you need to be an instructor, so log in as **Jubair**, open **AI Tutor → Instructor mode**.
   - Fill the form: topic "Full-Stack Web Development with Next.js", Intermediate, 6 modules, 8 weeks, goals text, keep "Use skills from my profile" on. Click **Generate**.
5. **Generated outline (2.4).**
   - Expand modules and rename a lesson with the pencil.
   - **Edit outline** → move/delete a lesson.
   - **Refine with AI → Add a module on testing** (6 → 7 modules).
6. **Save (2.5).**
   - Click **Save as live course** and then **Open the course**. It's a DRAFT in Member 2's **My Live Courses**.
   - Back on the outline, editing is now locked.
7. **Postman:** run the collection. 285 requests / 449 tests pass; folder 6 is this feature.

### B5. Likely viva questions

- **Where is OpenAI called?** `openai()` in `services/ai.ts`. It does a `fetch` to `https://api.openai.com/v1/chat/completions` with the key from `.env`, the system prompt (course, lesson, progress, plan, learner name) and the last 12 messages. Outlines ask for JSON (`response_format: json_object`).
- **What if there's no key or OpenAI fails?** `aiMode()` returns `offline`, and the same functions answer from `tutorKnowledge.ts`/templates. The response's `model` field says `dexter-offline`, so it's honest about it.
- **How is it personalised?** By course context + progress from Member 2's live classes + subscription plan, + the previous topic in the chat. Instructor outlines use the instructor's parsed resume skills (my Module 1).
- **Security?**
  - Every route needs a JWT, and chats are owner-only (404 for others).
  - Outlines are `requireRole("INSTRUCTOR")` (403 for learners).
  - zod validation returns 422.
  - A saved outline is locked (409).
  - The chat Markdown renderer escapes HTML (no `dangerouslySetInnerHTML` of model output).
- **Why save as DRAFT?** The instructor still has to add plans, classes and resources before learners can see it. That's Member 2's publishing flow.

### B6. Known limitations

- Offline mode only knows 16 topics (web, data, design). Anything else gets a general study answer and suggestions. Free-text refine offline only understands the preset kinds of instruction (hands-on, beginner, advanced, testing, "add a module on X", "remove module N", "N weeks"). Other instructions return 422 with a hint.
- Answers aren't streamed word-by-word; the "typing" dots show while waiting.
- Drag-to-reorder uses ↑/↓ buttons in Edit mode instead of drag & drop.
