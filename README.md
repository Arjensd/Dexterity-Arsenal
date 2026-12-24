# CSE471_Project

## Dexterity Arsenal - CSE471 Group 04 (Section 10)

One project, every member's features. Each file / block is tagged with its owner:
`[M1]` Amed Rawnak Ishrak Bhuban (22299140) · `[M2]` Md. Jubair Hossain (21301573) · `[M4]` Md. Abdullah (22299119).
Untagged files are Member 2's base website structure (auth, layout, UI kit).

| Module | Feature | Member | Status |
|---|---|---|---|
| Module 1 | **#1 Skill Exchange & Partner Matching** | M1 - Rawnak | Backend + UI + Postman |
| Module 1 | **#2 Session Scheduling & Calendar Integration** | M2 - Jubair | Backend + UI + Postman |
| Module 1 | **#4 AI-Powered Skill Assessment & Resume Parsing** | M4 - Abdullah | Backend + UI + Postman |
| Module 2 | **#2 Live Course Subscription Model** | M2 - Jubair | Backend + UI + Postman |

**Quick start on macOS (Postgres.app):** open Postgres.app → Start, then in Terminal run `./setup-and-run.sh` once.
After that use `./start.sh` (API on :4000, website on :3000) and `./reset-data.sh` before a demo.
The manual steps below still work on any OS.

```
dexterity-arsenal/
├── backend/    Node.js + Express + TypeScript + Prisma 7 + PostgreSQL
│   ├── prisma/ schema.prisma, seed.ts
│   ├── src/    routes/, services/ (Google Calendar, payments, [M1] matching, [M4] resume parser), middleware/, lib/
│   └── postman/  Dexterity-Arsenal.postman_collection.json  +  POSTMAN-GUIDE.md
└── frontend/   Next.js 15 (App Router) + TypeScript + Tailwind v4
```

---

## 1. Run it (about 5 minutes)

**You need:** Node.js 20+ (22 recommended) and PostgreSQL 14+.

### Step 1 - Create the database
```bash
psql -U postgres -c "CREATE DATABASE dexterity;"
```

### Step 2 - Backend
```bash
cd backend
cp .env.example .env          # then edit DATABASE_URL if your Postgres password is not "postgres"
npm install
npm run setup                 # = prisma generate + prisma db push + seed demo data
npm run dev                   # API on http://localhost:4000
```
Check: open http://localhost:4000/api/health - you should see `{"success":true,...}`.

> `prisma generate` / `db push` download Prisma's engine on first run, so you need internet once.
> Prefer migration files? Use `npx prisma migrate dev --name init` instead of `db push`.

### Step 3 - Frontend (new terminal)
```bash
cd frontend
cp .env.local.example .env.local
npm install
npm run dev                   # http://localhost:3000
```

### Demo accounts (all use password `Password123!`)
| Email | Role |
|---|---|
| learner@dexterity.test | Learner (Lina) |
| learner2@dexterity.test | Learner (Omar) |
| jubair@dexterity.test | Instructor - verified, has slots + the Full-Stack course |
| nusrat@dexterity.test / tanvir@dexterity.test | Instructors - verified |
| pending@dexterity.test | Instructor - **not** verified (for the admin demo) |
| admin@dexterity.test | Admin |
| rawnak@dexterity.test | **[M1]** Skill Exchange demo (has teach/learn skills, 2 incoming requests, 1 active exchange) |
| abdullah@dexterity.test | **[M4]** Resume Parser demo (empty profile - upload `backend/sample/Abdullah_Resume_2026.pdf`) |

The login page has one-click buttons for Learner / Instructor / Admin / Rawnak / Abdullah.
Re-run `npm run seed` at any time to reset all demo data.

---

## 2. What was built (mapped to the requirements doc)

### Module 1 / Feature 2 - Session Scheduling & Calendar Integration
| Requirement | How it is implemented |
|---|---|
| Learners book 1-on-1 or group sessions | `ONE_ON_ONE` / `GROUP` slots with a capacity; `POST /sessions/slots/:id/book` |
| Online or offline | `ONLINE` (Google Meet link) or `OFFLINE` (address) - the "Session Type" panel in the design |
| Integrated with Google Calendar API | `services/googleCalendar.ts` creates the event + Meet link, adds/removes attendees on book/cancel, deletes on slot cancel |
| Availability updates dynamically; only open slots bookable | Slots carry `spotsLeft / isFull / available`; the UI greys out Full / Booked slots and refreshes after every booking |
| No double booking | Overlap checks (instructor-vs-instructor, learner-vs-learner, instructor-vs-own-bookings) + Postgres advisory locks so simultaneous requests cannot over-book |
| Notifications | In-app bell notifications for booking, cancellation, new subscriber, etc. |

### Module 2 / Feature 2 - Live Course Subscription Model
| Requirement | How it is implemented |
|---|---|
| Recurring monthly subscription | `Subscription` with 30-day periods; auto-renews unless cancelled |
| Live sessions, downloadable resources, priority Q&A | Gated per plan: classes (all plans), resources (`hasResources`), priority Q&A (`hasPriorityQA`) |
| Basic / Pro / Max tiers ($9.99 / $14.99 / $24.99 in the design) | `SubscriptionPlan` per course, instructor sets price + perks |
| Subscribe, upgrade/downgrade, cancel | `checkout`, `PATCH /:id/plan`, `cancel` (keeps access to period end), `resume` |
| Instructor tools | Schedule classes (auto Jitsi link), add resources, answer a priority-sorted Q&A queue, subscriber list + MRR |

### [M1] Module 1 / Feature 1 - Skill Exchange & Partner Matching
| Requirement | How it is implemented |
|---|---|
| List skills to teach and skills to learn | `ExchangeSkill` (TEACH / LEARN, level, years, note) + `ExchangePreference` (format, session type, days, time, location, languages) |
| Matching engine finds compatible partners | `services/matching.ts`: only **mutual** partners; score = skill fit (50 + partner level) + schedule overlap (25) + rating (10) + format (5); filters + sort |
| Send requests to connect | `ExchangeRequest` (send / accept / decline / cancel, one pending per pair, receiver-only accept) + in-app notifications |
| Set up mutual peer-to-peer exchange sessions | Accepting creates an `Exchange` in a transaction with the first session date + session progress |

### [M4] Module 1 / Feature 4 - AI-Powered Skill Assessment & Resume Parsing
| Requirement | How it is implemented |
|---|---|
| Resume Parser API (Affinda) extracts skills, experience, certifications | `services/resumeParser.ts`: Affinda when `AFFINDA_API_KEY` is set, otherwise a built-in parser that reads the real PDF (unpdf) / DOCX (mammoth) text; per-skill confidence, low ones flagged for review |
| Automatically populates the professional profile | `POST /instructor-profile/apply-resume` fills `headline`, `bio`, `skills`, experience, education, certifications + profile strength |
| Simplifies the verification process | Certificate proofs, `VerificationRequest` (VR-xxxxx), shows up in Member 2's admin pending list; approving it verifies the instructor |

### [M1] Module 2 / Feature 1 - Course Creation & Marketplace
| Requirement | How it is implemented |
|---|---|
| Instructors create, upload and sell structured video or text courses | `VideoCourse` → `VideoSection` → `VideoLesson` (VIDEO upload via multer / TEXT / QUIZ) + `LessonResource`; publishing checklist (basics, thumbnail, price, ≥ 5 ready lessons) → `POST /courses/:id/submit` → admin `POST /courses/admin/:id/review` publishes it |
| Learners search courses by topic and preview outlines | `GET /courses?search&category&level&maxPrice&free&sort`; `GET /courses/:id` returns the outline with free-preview lessons, while locked lessons expose no content |
| Purchase full access | `POST /courses/:id/purchase` with the same mock card gateway as Member 2 (4242 ok / 4000…0002 declined); `CourseEnrollment` unique per learner + course, inside a transaction |
| Track completion progress | `LessonProgress` per lesson → `GET /enrollments/:id/progress` (overall %, per section, minutes, next lesson, daily streak); quizzes are checked on the server |

### [M4] Module 2 / Feature 4 - AI-Powered Learning Assistant
| Requirement | How it is implemented |
|---|---|
| AI tutor answers learner questions in real time (OpenAI) | `services/ai.ts` calls OpenAI Chat Completions when `OPENAI_API_KEY` is set; otherwise **Dexter offline** answers from `services/tutorKnowledge.ts` (16 topics: explanation, code example, takeaways, quiz). Chats are stored in `TutorConversation` / `TutorMessage` |
| Answers are personalised to the learner's course and progress | Each chat is tied to a live course; progress ("Lesson 3 of 8") comes from Member 2's `LiveClass` dates + the learner's subscription. The learning-guidance panel gives a quiz, takeaways and "recommended next" (next live class, PRO resource, an instructor's open slot) |
| AI helps instructors generate course outlines | `POST /course-outlines/generate` (topic, level, modules, weeks, formats, goals, profile skills from the [M4] resume profile) → `CourseOutline`; refine with AI, edit/reorder by hand, then **Save as live course** creates a DRAFT `LiveCourse` in Member 2's My Live Courses |

### [M1] Module 3 / Feature 1 - Task-Based Hiring Marketplace
| Requirement | How it is implemented |
|---|---|
| Clients post tasks with budgets and deadlines | `POST /tasks` (title, category, description, skills, budget, deadline) → `Task` (OPEN); browse with `GET /tasks?search&category&minBudget&maxBudget&sort` (incl. **best match** for my skills) |
| Skilled users apply | `POST /tasks/:id/applications` (cover letter, bid, delivery days) → `TaskApplication` + its first `TaskOffer`; the client sees skill match % and **✓ Assessed** skills ([M4]) |
| Negotiate project terms | `POST /tasks/applications/:id/offers` (counter-offer, replaces the open one), `POST /tasks/offers/:id/decline`; whose turn it is is shown on both sides |
| Work on a freelance basis | `POST /tasks/offers/:id/accept` – accepting the **other side's** latest offer hires the freelancer (one transaction: task IN_PROGRESS at the agreed amount, others declined) → the project continues in [M4]'s milestone workspace |

### [M1] Extra feature - Course Completion Certificates
| What | How it is implemented |
|---|---|
| Certificate at 100 % | `POST /certificates/claim` checks `progressFor()` = 100 % of the course's lessons, then stores a `CourseCertificate` with a unique code (`DA-2026-XXXXXX`) and a snapshot of names/numbers |
| Print / PDF | `/certificates/:code` is a landscape certificate page with print CSS (**Print / Save as PDF**) |
| Public verification | `GET /certificates/verify/:code` (no login) – anyone can confirm a certificate; `/certificates` has a "Verify a certificate" box |

### [M4] Module 1 / Feature 4 (part 2) - Skill Assessment Quiz
| What | How it is implemented |
|---|---|
| Assess the skills on a profile | `GET /skill-assessments` lists the profile skills (parsed resume) + Skill Exchange teach skills; `POST /skill-assessments/start` draws 5 random questions from the built-in bank (`services/skillBank.ts`, 9 skills) or asks OpenAI for skills without a bank |
| Fair, timed quiz | 5 minutes, checked on the server (answers never sent before submit), pass mark 4/5, one quiz at a time, 24 h cooldown after a fail or timeout (429), expired attempts can't be submitted (409) |
| Badge | A passed skill shows **✓ Assessed** on the public instructor profile (`GET /instructors/:id` → `assessedSkills`) and in the admin's pending-instructor list |

### [M4] Module 3 / Feature 4 - Task Milestone & Work Submission Management
| Requirement | How it is implemented |
|---|---|
| Clients divide hired projects into milestones with deadlines and deliverables | `TaskMilestone` (title, deliverables, amount, deadline) on a hired `Task` ([M1] Module 3). The client plans them by hand or with **Suggest a plan**; they must add up to the agreed amount before **Lock plan & start work** |
| Service providers submit completed work for each milestone | `POST /task-work/milestones/:id/submissions` (message + links + up to 5 files via multer); each submission is a numbered version (`MilestoneSubmission`, `SubmissionFile`) |
| Clients review submissions, request revisions and approve | `POST /task-work/submissions/:id/review` → `APPROVE` (milestone approved, its amount released from the mock escrow) or `REQUEST_REVISION` (feedback required) |
| Approve before proceeding to the next milestone | Only one milestone is active at a time; approving it starts the next one, approving the last completes the project. Every step is logged (`TaskActivity`) and notifies the other person |

### Things I added so your two features can run on their own
Minimal **auth** (register/login/JWT, swappable Learner <-> Instructor role), **instructor verification** by admin (only verified instructors are searchable), and **notifications**. Your teammates will replace/extend these with the full versions of the "common workflows"; the tables are intentionally small.

---

## 3. Mock vs. real integrations
| Integration | Default (no setup) | Real mode |
|---|---|---|
| Google Calendar | **Mock** - fake event IDs + fake `meet.google.com` links, logged to the console | Fill `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN` in `.env` (see below) |
| Payments | **Mock checkout page** (`/checkout/:id`); card `4242...` succeeds, `4000 0000 0000 0002` is declined | Set `STRIPE_SECRET_KEY` + `STRIPE_WEBHOOK_SECRET`; users are redirected to Stripe Checkout and the webhook `/api/subscriptions/webhook` activates them |

| AI Learning Assistant [M4] | **Dexter offline** - built-in tutor knowledge base + outline templates (no key, no cost) | Set `OPENAI_API_KEY` (and optionally `OPENAI_MODEL`, default `gpt-4o-mini`) in `backend/.env` and restart the backend |

`GET /api/health` tells you which mode is active (`googleCalendar`, `payments`, `resumeParser`, `aiAssistant`).

**Getting Google credentials:** Google Cloud Console -> create a project -> enable *Google Calendar API* -> OAuth consent screen -> create an *OAuth client ID* (Web) with redirect `https://developers.google.com/oauthplayground` -> open the OAuth Playground, use your own client ID/secret (gear icon), authorise scope `https://www.googleapis.com/auth/calendar.events`, exchange the code, and copy the **refresh token**. Events are created on the calendar identified by `GOOGLE_CALENDAR_ID` (default `primary`).

---

## 4. Connecting the features with Postman - full walkthrough
See **`backend/postman/POSTMAN-GUIDE.md`** (step by step, with the expected result of every request).
Quick version: import `backend/postman/Dexterity-Arsenal.postman_collection.json`, start the backend, and run the folders **in order** (0 -> 1 -> ... -> 11). Folder 4 = [M1] Skill Exchange, folder 5 = [M4] Resume Parsing, folder 6 = [M4] Module 2 AI Learning Assistant, folder 7 = [M1] Module 2 Course Creation & Marketplace (uses `backend/sample/course/*.mp4`), folder 8 = [M4] Module 3 Task Milestones (uses `backend/sample/task-work/*`), folder 9 = [M4] Skill Assessment Quiz, folder 10 = [M1] Task-Based Hiring Marketplace, folder 11 = [M1] Course Completion Certificates (pick `backend/sample/Abdullah_Resume_2026.pdf` for the two file fields if Postman asks). Every request has automated tests and stores tokens / IDs in collection variables for the next request.

---

## 5. API cheat-sheet (base URL `http://localhost:4000/api`)
| Method & path | Who | Purpose |
|---|---|---|
| POST `/auth/register`, `/auth/login` · GET `/auth/me` · PATCH `/auth/role` | any | Auth + role swap |
| GET `/instructors`, `/instructors/:id` | public | Verified instructors |
| **POST `/sessions/slots`** | instructor | Publish availability (conflict-checked, Calendar event + Meet link) |
| GET `/sessions/slots/mine` | instructor | My slots + attendees |
| DELETE `/sessions/slots/:id` | instructor | Cancel slot (notifies booked learners) |
| **GET `/sessions/slots?instructorId=&from=&to=&mode=&availableOnly=`** | public | Live availability |
| **POST `/sessions/slots/:id/book`** | learner | Book (capacity + clash safe) |
| GET `/sessions/bookings/mine` · PATCH `/sessions/bookings/:id/cancel` | learner | My bookings / cancel |
| GET `/sessions/calendar/status` | public | `mock` or `google` |
| GET `/live-courses` · `/live-courses/:id` | public | Browse / detail with plans |
| POST `/live-courses` · PATCH `/live-courses/:id` | instructor | Create / edit course + tiers |
| POST/GET `/live-courses/:id/classes` | instructor / subscriber | Live classes (links hidden from non-subscribers) |
| POST/GET `/live-courses/:id/resources` | instructor / subscriber | Resources (locked unless plan allows) |
| POST/GET `/live-courses/:id/questions` · PATCH `.../:qid/answer` | subscriber / instructor | Q&A (priority first) |
| GET `/live-courses/:id/subscribers` | instructor | Subscribers + MRR |
| **POST `/subscriptions/checkout`** | learner | Choose a plan -> checkout URL |
| POST `/subscriptions/:id/confirm-mock` | learner | Mock payment (mock mode only) |
| GET `/subscriptions` · PATCH `/:id/plan` · POST `/:id/cancel` · POST `/:id/resume` | learner | Manage subscription |
| GET `/admin/instructors/pending` · PATCH `/admin/instructors/:id/verify` | admin | Verify instructors |
| GET `/notifications` · POST `/notifications/read-all` | any | The bell |
| **[M1]** GET `/skill-exchange/me` · POST `/skill-exchange/skills` · PATCH/DELETE `/skill-exchange/skills/:id` · PUT `/skill-exchange/preferences` | any | My teach / learn lists + preferences |
| **[M1]** GET `/skill-exchange/matches?skills=&minMatch=&formats=&minRating=&verifiedOnly=&matchesSchedule=&sort=` | any | Matching engine |
| **[M1]** GET `/skill-exchange/partners/:id` | any | Partner profile + "why you match" |
| **[M1]** POST/GET `/skill-exchange/requests` · PATCH `/skill-exchange/requests/:id` (`accept`/`decline`/`cancel`) | any | Exchange requests |
| **[M1]** GET `/skill-exchange/exchanges` · PATCH `/skill-exchange/exchanges/:id/complete-session` | any | Active exchanges |
| **[M4]** GET `/resumes/mode` · POST `/resumes/upload` · GET `/resumes` · DELETE `/resumes/:id` | any | Upload resume (PDF/DOCX, form-data `resume`) |
| **[M4]** POST `/resumes/:id/parse` · GET `/resumes/:id/status` · GET/PUT `/resumes/:id/parsed` · GET `/resumes/:id/file` | owner | Parse + review extracted data |
| **[M4]** GET `/instructor-profile` · POST `/instructor-profile/apply-resume` · POST `/instructor-profile/certifications/:i/proof` | owner | Auto-filled profile + proofs |
| **[M4]** POST `/instructor-profile/verification` · GET `/instructor-profile/verification/:id` | owner / admin | Submit for verification |
| **[M1]** GET `/courses` · `/courses/categories` · `/courses/:id` | public | Marketplace search / topics / course preview |
| **[M1]** POST `/courses/:id/wishlist` · POST `/courses/:id/purchase` | learner | Wishlist, buy full access (mock card) |
| **[M1]** GET `/courses/lessons/:id/video` · `/courses/resources/:id/download` (`?token=`) | buyer / preview | Stream a lesson, download a resource |
| **[M1]** GET `/enrollments` · `/enrollments/course/:courseId` · `/enrollments/:id/progress` | buyer | My Learning, lesson player, progress |
| **[M1]** POST/DELETE `/enrollments/:id/lessons/:lessonId/complete` · POST `.../quiz` · PUT `.../note` · PUT `/enrollments/:id/position` | buyer | Complete lessons, quizzes, notes, resume position |
| **[M1]** GET/POST `/courses/:id/questions` · PATCH `/courses/questions/:qid/answer` | buyer / instructor | Course Q&A |
| **[M1]** POST `/courses` · GET `/courses/teach/mine` · GET `/courses/:id/edit` · PATCH/DELETE `/courses/:id` · POST `/courses/:id/thumbnail` | instructor | Create / edit a course |
| **[M1]** POST `/courses/:id/sections` · PATCH/DELETE `/courses/sections/:id` · POST `/courses/sections/:id/lessons` (form-data `file`) | instructor | Curriculum + lesson upload |
| **[M1]** PATCH/DELETE `/courses/lessons/:id` · POST `/courses/lessons/:id/video` · POST `/courses/lessons/:id/resources` · DELETE `/courses/resources/:id` | instructor | Edit / reorder lessons, upload video & resources |
| **[M1]** POST `/courses/:id/submit` · GET `/courses/admin/pending` · POST `/courses/admin/:id/review` | instructor / admin | Submit for review, approve / reject |
| **[M1]** GET `/tasks` · `/tasks/categories` · `/tasks/:id` | public (more when signed in) | Browse / filter / task detail (client sees proposals, freelancer sees own proposal) |
| **[M1]** POST `/tasks` · PATCH `/tasks/:id` · POST `/tasks/:id/cancel` · GET `/tasks/mine` | client / any | Post, edit, cancel; my posted tasks + my proposals |
| **[M1]** POST `/tasks/:id/applications` · POST `/tasks/applications/:id/withdraw` · POST `/tasks/applications/:id/reject` | freelancer / client | Apply, withdraw, decline |
| **[M1]** POST `/tasks/applications/:id/offers` · POST `/tasks/offers/:id/accept` · POST `/tasks/offers/:id/decline` | both parties | Counter-offer, accept (= hire), decline |
| **[M1]** GET `/certificates/verify/:code` · GET `/certificates` · POST `/certificates/claim` `{courseId}` | public / learner | Verify, my certificates, claim at 100 % |
| **[M4]** GET `/skill-assessments` · POST `/skill-assessments/start` `{skill}` | any | My skills + status / start (or resume) a quiz |
| **[M4]** GET `/skill-assessments/:id` · POST `/skill-assessments/:id/submit` `{answers}` | owner | Running quiz (no answers) or result / submit |
| **[M4]** GET `/skill-assessments/badges/:userId` | public | Skills a user has passed |
| **[M4]** GET `/task-work` (`?role=client\|freelancer`) · GET `/task-work/:taskId` | client / freelancer / admin | My hired projects; project workspace (milestones, submissions, money, activity) |
| **[M4]** POST `/task-work/:taskId/suggest-plan` · POST `/task-work/:taskId/milestones` · POST `.../milestones/bulk` · POST `/task-work/:taskId/start` | client | Plan milestones, start work |
| **[M4]** PATCH/DELETE `/task-work/milestones/:id` (`{move}` to reorder, `{dueDate}` to extend) | client | Edit, reorder, extend or delete a milestone |
| **[M4]** POST `/task-work/milestones/:id/submissions` (form-data `files`, `message`, `links`) | freelancer | Submit work / a revision |
| **[M4]** POST `/task-work/submissions/:id/review` (`APPROVE` \| `REQUEST_REVISION`) | client | Approve (release payment) or ask for changes |
| **[M4]** GET `/task-work/files/:id/download?token=` | client / freelancer / admin | Download a submitted file |
| **[M4]** GET `/ai-tutor/mode` | public | `openai` or `offline` |
| **[M4]** GET `/ai-tutor/contexts` | any | Courses to ask about (subscribed first, with progress) |
| **[M4]** GET/POST `/ai-tutor/conversations` · GET/DELETE `/ai-tutor/conversations/:id` | owner | Chat history / new chat for a course |
| **[M4]** POST `/ai-tutor/conversations/:id/messages` · POST `.../regenerate` · PATCH `/ai-tutor/messages/:id` | owner | Ask, regenerate, helpful 👍/👎 |
| **[M4]** GET `/ai-tutor/conversations/:id/guidance` | owner | Progress, quiz, recommended next |
| **[M4]** POST `/course-outlines/generate` · GET `/course-outlines` · GET/PATCH/DELETE `/course-outlines/:id` | instructor | Generate / list / edit outlines |
| **[M4]** POST `/course-outlines/:id/refine` · `/regenerate` · `/save` | instructor | Refine with AI, regenerate, save as DRAFT live course |

All responses: `{ "success": true, "data": ... }` or `{ "success": false, "error": { "message", "details?" } }`.

---

## 6. Troubleshooting
| Symptom | Fix |
|---|---|
| `Can't reach database server` | Postgres isn't running, or `DATABASE_URL` in `backend/.env` is wrong |
| `Missing required env var: DATABASE_URL` | You forgot `cp .env.example .env` |
| Frontend says "Cannot reach the server" | Backend isn't running on port 4000, or `NEXT_PUBLIC_API_URL` is wrong |
| CORS error in browser | `CLIENT_URL` in `backend/.env` must equal the frontend origin (default `http://localhost:3000`) |
| Postman: 401 everywhere | Run folder **0. Setup & Login** first |
| Postman: slot creation 409 | A previous run left a slot at that time - re-run (dates are random) or `npm run seed` to reset |
| Prisma "client not generated" | `npm run prisma:generate` |
