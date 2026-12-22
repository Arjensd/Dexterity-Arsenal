# Module 3 walkthrough (read before meeting the faculty)

**Project:** Dexterity Arsenal · CSE471 · Group 04 · Section 10. It's the same project as Modules 1 and 2: one website, one API, one database. It's built on the latest GitHub `main`, which also has Farhan's reviews and Jitsi video rooms.

| Tag in code | Member | Module 3 feature | Part of this guide |
|---|---|---|---|
| `[M1] Module 3` | Amed Rawnak Ishrak Bhuban (22299140) | #1 Task-Based Hiring Marketplace | **A** |
| `[M4] Module 3` | Md. Abdullah (22299119) | #4 Task Milestone & Work Submission Management | **B** |
| `[M4]` (Module 1 extra) | Md. Abdullah (22299119) | Skill Assessment Quiz – completes Module 1 #4 "AI-Powered **Skill Assessment** & Resume Parsing" | **C** |
| `[M1]` (extra) | Amed Rawnak Ishrak Bhuban (22299140) | Course Completion Certificates (not in the feature list) | **D** |

**Before any demo:** run `./reset-data.sh` once. It creates the new tables and reloads every member's demo data. Then run `./start.sh`.
**Postman:** the whole collection (folders 0–11) passes: **285 requests / 449 tests**.

The two Module 3 features fit together like this:
- Rawnak's marketplace: a client posts a task, freelancers apply, and the client hires one at an agreed price.
- Abdullah's feature: that hired task becomes a **project**, which is split into **milestones** that are submitted, reviewed and paid one at a time.
- The `Task` table (tagged `[M1]`) is the hand-over point between the two. Hiring someone in Rawnak's marketplace creates the project in Abdullah's workspace, with the hire as the first entry in its activity feed.

---

## A. [M1] Task-Based Hiring Marketplace (Rawnak)

**Requirement (from the project doc):**
- Clients can post project/task descriptions with specific budgets and deadlines.
- Skilled users can apply for tasks, negotiate project terms, and complete work on a freelance basis.

There was no Figma for Module 3, so the screens follow the project's design system. They're the **Tasks** item in the sidebar, with three tabs: Browse tasks, My tasks and Post a task.

### A1. Demo data (log in as **Rawnak**, open **Tasks**)

| Situation | Rawnak is… | What to show |
|---|---|---|
| *Build a portfolio website for my design studio* (budget BDT 25,000) | **client** | 4 proposals. Abdullah's is mid-negotiation: 22,000 → Rawnak 20,000 → Abdullah **21,000**, and it's Rawnak's turn. **Hire for BDT 21,000** opens Abdullah's milestone workspace |
| *Python script to clean our class attendance sheets* (BDT 3,000) | client | 1 fresh proposal (Nusrat) |
| *Python script to rename and sort 2,000 photos* (client: Nusrat) | **freelancer** | Nusrat countered his 4,000 with 3,500, so it's **his turn**: accept or counter |
| *Translate 20 pages of course notes to Bangla* (client: Lina) | freelancer | Declined, with the client's reason |

There are 11 open tasks across 6 categories to browse. Abdullah's four milestone projects also have the proposals they were hired from.

### A2. How it works

```
Client  ─► /tasks/new          POST /api/tasks                          → Task (OPEN)
Freelancer ─► /tasks/:id        POST /api/tasks/:id/applications         → TaskApplication + first TaskOffer (= the bid)
Either side ─► counter-offer    POST /api/tasks/applications/:id/offers  → previous OPEN offer becomes SUPERSEDED
The other side ─► accept        POST /api/tasks/offers/:id/accept        → HIRED: task IN_PROGRESS at the agreed amount,
                                                                           other proposals declined, [M4] workspace starts
```

- **Models:**
  - `Task` (posted by the client)
  - `TaskApplication` (one per freelancer per task: cover letter, bid, delivery days, status `PENDING → NEGOTIATING → HIRED | REJECTED | WITHDRAWN`)
  - `TaskOffer` (every price and delivery time either side proposed: `OPEN`, `SUPERSEDED`, `ACCEPTED` or `DECLINED`)
- **Negotiation rules:**
  - Only the client and that freelancer can negotiate (403 for anyone else).
  - Only the *other* side can accept an offer (400 if you try your own).
  - Only the *current* offer can be accepted; a replaced one gives 409.
  - Repeating the same terms is refused (400).
  - Both screens show **whose turn it is**: "Your turn to reply" or "Waiting for…".
- **Hiring is one transaction:**
  - The task changes from `OPEN` to `IN_PROGRESS` only if it's still open, so two accepts at once can't hire two people.
  - The agreed amount and the hired freelancer are saved.
  - Every other proposal is declined with "Another freelancer was hired".
  - The hire is written to the project's activity feed.
- **Skill match:**
  - Each proposal shows the % of the task's skills the freelancer has. Skills come from their profile (resume) and the skills they teach in Skill Exchange.
  - **✓ Assessed** marks skills they passed in Abdullah's Skill Assessment.
  - Browse can sort by **Best match for me**.
- **Notifications:** new proposal, counter-offer, offer declined, hired, not selected, proposal withdrawn, task cancelled.
- **Freelance work** continues in the milestone workspace (part B): the client plans milestones, and the freelancer submits work and gets paid per milestone.

### A3. Files (all tagged `[M1] Module 3`)

| Layer | File |
|---|---|
| Model | `backend/prisma/schema.prisma`: `Task`, `TaskApplication`, `TaskOffer`, enums `TaskStatus`, `ApplicationStatus`, `OfferStatus` |
| Controller | `backend/src/routes/tasks.ts` (`/api/tasks`), mounted in `app.ts` |
| Seed | `seedTaskMarketplace()` in `backend/prisma/seed.ts` |
| View | `frontend/src/app/(app)/tasks/page.tsx` (browse), `tasks/new/page.tsx` (post), `tasks/[id]/page.tsx` (detail, proposals, negotiation, hire), `tasks/mine/page.tsx` (my tasks), `frontend/src/components/tasks/bits.tsx`, `frontend/src/lib/tasks.ts`, "Tasks" nav item |
| Tests | Postman folder **10** (41 requests) |

### A4. Demo script (about 6 minutes)

1. Log in as **Rawnak** and open **Tasks**.
   - The list is sorted by **Best match for me**, and the green chips are skills he has.
   - Filter by **Design** and a budget.
2. **Post a task:**
   - Fill in the title, category, description, skills (click a suggestion), budget and deadline, and watch the preview on the right.
   - Click **Post task**. The new task shows "Proposals (0)".
3. **Client side:** go to **My tasks** and open *Build a portfolio website*.
   - Show the 4 proposals sorted by skill match, Abdullah's "React.js assessed" badge, and the negotiation thread (crossed-out older offers, then the current one).
   - Click **Hire for BDT 21,000** and confirm. The banner reads "You hired Md. Abdullah", and the other proposals are now "Not selected".
   - Click **Open project workspace**. That's Abdullah's milestone feature, ready for planning.
4. **Freelancer side:** go to **My tasks → I applied**. The photo-script task says "Your turn to reply".
   - Open it, click **Counter-offer** and send 3,800 for 4 days. It now shows "Waiting for Nusrat Jahan".
5. **Applying:** log in as **Abdullah**, open *Fix bugs in a React Native expense tracker*, fill the proposal form and send it.
6. **Postman:** run folder 10.

### A5. Likely viva questions

- **How does negotiation work?** Every price and delivery time is a `TaskOffer`. A new offer replaces (supersedes) the open one. Whoever didn't make the current offer can accept it, decline it, or counter.
- **What if two people click "accept" at the same time?** The hire runs in a `$transaction` that only updates a task that's still `OPEN`. The second request finds `count = 0` and gets a 409.
- **How does it connect to the other features?**
  - Hiring creates the project for Abdullah's milestones.
  - Proposals show Abdullah's skill-assessment badges.
  - Skills come from Abdullah's resume parser and Rawnak's own Skill Exchange.
  - Notifications use Jubair's bell.
- **Can someone apply to their own task, or twice?** No. Their own task gives 400; a second proposal gives 409 (`@@unique([taskId, freelancerId])`).

---

## B. [M4] Task Milestone & Work Submission Management (Abdullah)

**Requirement (from the project doc):**
- Clients can divide hired projects into multiple milestones with individual deadlines and deliverables.
- Service providers can submit completed work for each milestone.
- Clients can review submissions, request revisions, and approve completed work before proceeding to the next milestone.

**Integration:** PostgreSQL / Prisma (internal system functionality). There was no Figma for Module 3, so the screens follow the same design system as the rest of the project.

### B1. Demo accounts (password `Password123!`)

Log in with **Abdullah · Resume Parser** and open **My Projects** in the sidebar.

| Project | Abdullah is… | State | What to show |
|---|---|---|---|
| *Next.js booking dashboard for a dental clinic* (client: Lina, BDT 40,000, 4 milestones) | **freelancer** | Milestone 1 approved (BDT 6,000 released). Milestone 2 "Frontend pages" came back with **Revision requested** ("week starts on Saturday, use teal") | Submit **revision v2** with `backend/sample/task-work/clinic-dashboard-v2.png` |
| *Logo & brand kit for Dexterity Study Circle* (freelancer: Lamia, BDT 12,000, 3 milestones) | **client** | Milestone 2 "Refined design" is **Awaiting review**: Lamia sent a PNG + PDF | **Approve & release BDT 4,800** → milestone 3 starts automatically |
| *10 blog posts about effective study habits* (freelancer: Arif, BDT 8,000) | **client** | Just hired, **no plan yet** | **Suggest a plan** → edit → **Lock plan & start work** |
| *Fix Prisma migrations & seed script* (client: Jubair) | freelancer | **Completed** | History: 2/2 milestones, BDT 5,000 earned |

Log in as **Learner** (Lina) to review Abdullah's v2 from the client's side.

### B2. How it works

```
Client (task owner) ─► /projects/:id ─► POST /api/task-work/:taskId/suggest-plan · /milestones · /milestones/bulk · PATCH/DELETE /milestones/:id
                                    └► POST /api/task-work/:taskId/start      (plan must add up to the agreed amount → milestone 1 = IN_PROGRESS)
Freelancer (hired) ─► POST /api/task-work/milestones/:id/submissions   (message + links + files → SUBMITTED, version n)
Client             ─► POST /api/task-work/submissions/:id/review
                        ├─ REQUEST_REVISION (feedback) → milestone REVISION_REQUESTED → freelancer submits v(n+1)
                        └─ APPROVE → milestone APPROVED, amount released → next milestone IN_PROGRESS (or project COMPLETED)
```

- **Milestone states:**
  - `PENDING` ("Not started")
  - `IN_PROGRESS`
  - `SUBMITTED` ("Awaiting review")
  - `REVISION_REQUESTED`
  - `APPROVED`
- **One milestone is active at a time.** Submitting to a later one gives **409** "starts after the previous one is approved".
- **Money:**
  - The milestones must add up exactly to the agreed amount before work can start (otherwise **422**, with "Plan the remaining BDT 500").
  - New milestones can never push the total above the agreed amount.
  - Approving a milestone releases its amount from a **mock escrow**: "Released" goes up and "In escrow" goes down. Real payments are Module 3 #2 (Jubair).
- **Versions:** each submission gets a number (v1, v2…). The client's feedback is kept on each one, and earlier versions can be expanded.
- **Locks:**
  - Approved milestones can't be edited.
  - A milestone's amount is locked once work was submitted.
  - Only milestones that haven't started can be reordered or deleted.
  - After the last approval the whole project is **COMPLETED** and read-only.
- **Deadlines:**
  - Each milestone shows "due in 3 days" or "2 days overdue" (in red).
  - The client can extend a deadline. That's logged and the freelancer is notified.
- **Notifications** use Member 2's bell: plan started, work submitted, revision requested, approved and paid, next milestone started, project completed.
- **Activity feed:** every action is written to `TaskActivity` and shown on the right of the workspace.
- **Files:**
  - Up to 5 files per submission, 25 MB each (`multer`, with a file-type filter). A failed request deletes the files it just saved.
  - Downloads check that you're the client, the freelancer or an admin. Images show as previews.
- **Suggest a plan:** picks phases from the task's category and text (web development, design, writing, data, or general). It splits the agreed amount and the time until the deadline between them. Nothing is saved until the client edits and confirms.

### B3. Files (all tagged `[M4] Module 3`)

| Layer | File |
|---|---|
| Model | `backend/prisma/schema.prisma`: `TaskMilestone`, `MilestoneSubmission`, `SubmissionFile`, `TaskActivity`, enums `MilestonePlanStatus`, `MilestoneStatus`, `SubmissionStatus`, plus `planStatus`/`milestones` on `Task`. The `Task` model itself is `[M1]` |
| Service | `backend/src/services/milestones.ts`: who can open a project, the workspace view, totals, deadlines, activity log, plan suggestion |
| Controller | `backend/src/routes/taskWork.ts`, mounted at `/api/task-work` in `app.ts` |
| Seed | `backend/prisma/seed.ts` → `seedTaskMilestones()`; sample files in `backend/sample/task-work/` |
| View | `frontend/src/app/(app)/projects/page.tsx` (My Projects), `frontend/src/app/(app)/projects/[id]/page.tsx` (workspace), `frontend/src/components/task-work/modals.tsx` (milestone form, plan, submit work, review), `frontend/src/lib/taskWork.ts`, "My Projects" item in `Shell.tsx` |
| Tests | Postman folder **8** (44 requests), `backend/postman/POSTMAN-GUIDE.md` |

### B4. Demo script (about 6 minutes)

1. Run `./reset-data.sh`, then `./start.sh`. Log in as **Abdullah** and open **My Projects**.
   - Point out the 4 stat cards: active projects, need your action, earned as freelancer, paid as client.
   - Use the tabs to show "I hired someone" and "I was hired".
2. **Freelancer side:** open *Next.js booking dashboard*.
   - The summary shows 25 %, BDT 6,000 released and BDT 34,000 in escrow.
   - In the milestone timeline, milestone 2 shows the client's feedback in amber.
   - Click **Submit revision v2**: tick the deliverables, type a message, add the link and drop in `clinic-dashboard-v2.png` (watch the upload %). Submit.
   - The milestone now says "Awaiting review", and the activity feed and Lina's bell are updated.
3. **Client side:** go to **My Projects → Logo & brand kit**.
   - Show Lamia's v1 with the image preview and the PDF download.
   - Click **Approve & release BDT 4,800** and add a note. Milestone 3 "Final files" starts by itself, and Released goes to BDT 8,400.
4. **Planning:** open *10 blog posts*.
   - Click **Suggest a plan** and change an amount. The total turns amber when it no longer matches the agreed BDT 8,000; change it back.
   - Click **Save this plan**, then **Lock plan & start work**. Milestone 1 is now in progress, and Arif gets a notification.
   - Use the pencil to extend a deadline. It appears in the activity feed.
5. **Request a revision:** log out and log in as **Learner** (Lina). Open the dental clinic project.
   - On v2 click **Request revision**. Without feedback the button stays disabled; write something and send it.
6. **Postman:** run the collection; folder 8 is this feature. Show 403 for the outsider, 409 for the locked milestone and 422 for the over-budget plan.

### B5. Likely viva questions

- **Where's MVC?**
  - Model = the Prisma models above.
  - Controller = `routes/taskWork.ts` plus `services/milestones.ts`.
  - View = the two Next.js pages and the modals.
- **How do you make sure milestones go in order?**
  - Only the first unapproved milestone is `IN_PROGRESS`, and submitting anywhere else returns 409.
  - Approving runs in one `$transaction`: it marks the submission and milestone approved, releases the amount, and starts the next milestone or completes the project.
- **Who can do what?**
  - `projectFor()` works out your role from the task: the client (`clientId`), the hired freelancer (`hiredUserId`) or an admin. Anyone else gets 403.
  - Only the client plans, reviews and approves; only the freelancer submits.
  - The signed-in user always comes from the JWT, never from the request body.
- **Why must the plan add up to the agreed amount?** So the whole agreed price is covered by deliverables before work starts, and every taka is released against an approved milestone.
- **What stops the client changing the price after work was done?** The amount is locked once any version was submitted, approved milestones are read-only, and a completed project is read-only.
- **How are files kept private?** They're stored outside the public folder. The download route checks the JWT (sent as `?token=`, because a plain link can't send headers) and the user's role in the project.

### B6. Known limitations

- Payments are a mock escrow (released amounts are recorded, no real money moves). Real payment processing is Module 3 #2 (Jubair).
- There are no in-project chat threads; communication is through submission messages, feedback and notifications.
- Hired tasks come from Rawnak's marketplace (part A); the 4 demo projects were seeded already hired.

---

## C. [M4] Skill Assessment Quiz (Abdullah – completes Module 1 #4)

**Why:** Abdullah's Module 1 feature is "AI-Powered **Skill Assessment** & Resume Parsing". Resume parsing extracts skills; this part **assesses** them. A skill on a profile is only a claim. Passing a short quiz turns it into a **✓ Assessed** badge that learners see on the instructor's profile, and admins see when verifying instructors.

### C1. Demo data (log in as **Abdullah**, open **Skill Assessment** in the sidebar)

| Skill | State |
|---|---|
| React.js | **Passed 5/5** 3 days ago, so it has a badge |
| Node.js | **Failed 2/5** 3 hours ago, so it shows "Retry in 21 h" |
| TypeScript, SQL, UI/UX Design | Not taken yet. UI/UX Design comes from his Skill Exchange teach skills |
| Next.js | No built-in quiz, so it's locked (with an OpenAI key, AI writes one) |

Jubair (React, JavaScript, Node.js), Nusrat (Python, SQL) and Tanvir (Figma, via UI/UX Design) have badges on their Marketplace profiles.

### C2. How it works

```
/skill-assessment ─► GET  /api/skill-assessments           (my skills + status, more quizzes, history, badges)
                  ─► POST /api/skill-assessments/start      {skill}  → 5 random questions, options shuffled, 5-minute deadline
/skill-assessment/:id ─► POST /api/skill-assessments/:id/submit {answers}  → scored on the server → PASSED (≥ 4/5) / FAILED
Marketplace profile ─► GET /api/instructors/:id → assessedSkills → "✓ Assessed" next to each covered skill
```

- **Question bank:** `services/skillBank.ts` has 9 skills with 7–8 questions each:
  - React.js, JavaScript, TypeScript, Node.js, SQL, Python, UI/UX Design, Git & GitHub, HTML & CSS
  - Aliases mean "React", "ReactJS", "PostgreSQL" and "Figma" find the right bank.
  - Skills without a bank use OpenAI (`generateAssessment()` in `services/ai.ts`) when a key is set.
- **Fairness:**
  - The questions and option order are random for every attempt.
  - The correct answers stay in the database until you submit.
  - The timer uses the **server's** clock, so changing the computer's clock doesn't help. When it reaches 0:00 the answers are submitted automatically, and a late submit is rejected (409, "Time is up").
- **Rules:**
  - Only one quiz can run at a time (409, which also points to the running quiz).
  - A passed skill can't be retaken (409).
  - After a fail or a timeout, the same skill can be retried after **24 hours** (429, with the retry time).
- **After submitting:** you see every question with the right answer, your answer and a one-line explanation. Passing also sends a notification.

### C3. Files (all tagged `[M4]`)

| Layer | File |
|---|---|
| Model | `SkillAssessment` + enum `AssessmentStatus` in `backend/prisma/schema.prisma` |
| Service | `backend/src/services/skillBank.ts` (question bank, aliases, random draw), `generateAssessment()` in `backend/src/services/ai.ts` |
| Controller | `backend/src/routes/skillAssessments.ts` (`/api/skill-assessments`), plus small tagged additions in `routes/instructors.ts` and `routes/admin.ts` (badges) |
| Seed | `seedSkillAssessments()` in `backend/prisma/seed.ts` |
| View | `frontend/src/app/(app)/skill-assessment/page.tsx` (skills, badges, history), `.../skill-assessment/[id]/page.tsx` (timed quiz + result), `frontend/src/lib/skillAssessment.ts`, badge on `instructors/[id]/page.tsx`, "Skill Assessment" nav item |
| Tests | Postman folder **9** (20 requests) |

### C4. Demo script (about 3 minutes)

1. As **Abdullah**, open **Skill Assessment**. Point out the rules (5 questions, 5 minutes, pass with 4/5, retry after 24 h), the React.js badge and the Node.js cooldown.
2. Click **Take assessment** on **SQL**.
   - Show the timer and the progress bar. Answer and click **Next**; you can jump back with the bars.
   - **Submit answers** to see the result page: the score ring, the badge if you passed, and the explanations.
3. Back on the list: the SQL card and the history table are updated. If you failed, it says "Retry in 24 h".
4. Open **Market Place → Jubair Hossain Nahin**. React, JavaScript and Node.js have **✓ Assessed**, and HTML doesn't.

### C5. Likely viva questions

- **Can a user cheat by reading the page?** No. The quiz API never sends `answer` or `why` while it runs; they're only revealed after the server has scored the attempt.
- **What if they change their computer clock or wait out the timer?** The deadline is `expiresAt` on the server. A submit more than 15 seconds after it is rejected, and an abandoned quiz is marked `EXPIRED` the next time the list loads.
- **Why a cooldown?** Questions are drawn from a small bank, so instant retakes would let people memorise answers. 24 hours makes the badge mean something.
- **How does "React" on a profile match a passed "React.js"?** Both map to the same bank key (`bankFor()` aliases). The instructor API returns exactly which profile skills are covered.

---

## D. [M1] Extra feature: Course Completion Certificates (Rawnak)

**Why:** this isn't in the project's feature list. It closes the gap noted in Module 2 ("no certificate yet"). A learner who finishes a whole course in Rawnak's Course Marketplace gets a certificate that anyone can check.

### D1. Demo data
- **Rawnak** has finished the free course *UX Writing: Words That Work* (9 of 9 lessons) but hasn't claimed the certificate yet.
- **Lina** already has a certificate for *JavaScript Essentials*, code **`DA-2026-LNA7JS`**.

### D2. How it works

```
My Learning (100 %) ─► "Certificate" ─► POST /api/certificates/claim {courseId}  → checks progressFor() = 100 %
                                                                               → CourseCertificate (unique code DA-YYYY-XXXXXX)
/certificates/:code ─► GET /api/certificates/verify/:code   (public, no login)  → printable certificate + "Verified" banner
```

- **Claiming:**
  - You can only claim when **every lesson** is complete; otherwise you get 422 with "x of y done".
  - Each person gets one certificate per course (`@@unique([userId, courseId])`); claiming again returns the same one.
- **The code:**
  - Format `DA-<year>-` plus 6 characters, using an alphabet without 0/O or 1/I so it's easy to read and type.
  - The code is unique; a clash is retried automatically.
- **A snapshot:** the learner's name, course title, instructor, lesson count and hours are **copied at issue time**, so the certificate never changes later.
- **Print / Save as PDF:** a print stylesheet prints only the certificate, on landscape A4, without the website around it. No extra PDF library was needed.
- **Verifying:**
  - Anyone can open `/certificates/<code>` or type a code on **Certificates → Verify a certificate**.
  - An unknown code shows "No certificate found".

### D3. Files (all tagged `[M1]`)

| Layer | File |
|---|---|
| Model | `CourseCertificate` in `backend/prisma/schema.prisma` |
| Controller | `backend/src/routes/certificates.ts` (`/api/certificates`), mounted in `app.ts` |
| Seed | `seedCertificates()` in `backend/prisma/seed.ts` |
| View | `frontend/src/app/(app)/certificates/page.tsx` (verify box, my certificates, ready to claim), `certificates/[code]/page.tsx` (the certificate), `components/course-marketplace/CertificateButton.tsx` (on My Learning cards and in the lesson player at 100 %), `frontend/src/lib/certificates.ts` |
| Tests | Postman folder **11** (12 requests) |

### D4. Demo script (about 2 minutes)

1. As **Rawnak**, open **Courses → My learning**. *UX Writing* is at 100 %, so click **Certificate**.
2. The certificate opens. Point out the "Verified" banner and the code, then click **Print / Save as PDF**.
3. Click **Copy verification link**, sign out, and paste it. The certificate still opens, because verification is public.
4. On **/certificates**, type `DA-2026-LNA7JS` (Lina's), then a made-up code to show "No certificate found".

### D5. Likely viva questions

- **Can someone fake a certificate?** They could edit a screenshot, but not the record. The code only verifies if it's in our database, and the page shows the stored name and course.
- **Why copy the names instead of joining the tables?** A certificate is a historical record. If the course is renamed later, issued certificates must still show what was completed.
