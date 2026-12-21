# Module 3 walkthrough (read before meeting the faculty)

**Project:** Dexterity Arsenal · CSE471 · Group 04 · Section 10. It's the same project as Modules 1 and 2: one website, one API, one database. It's built on the latest GitHub `main`, which also has Farhan's reviews and Jitsi video rooms.

| Tag in code | Member | Module 3 feature | Part of this guide |
|---|---|---|---|
| `[M1] Module 3` | Amed Rawnak Ishrak Bhuban (22299140) | #1 Task-Based Hiring Marketplace | **A** (comes next) |
| `[M4] Module 3` | Md. Abdullah (22299119) | #4 Task Milestone & Work Submission Management | **B** |
| `[M4]` (Module 1 extra) | Md. Abdullah (22299119) | Skill Assessment Quiz – completes Module 1 #4 "AI-Powered **Skill Assessment** & Resume Parsing" | **C** |

**Before any demo:** run `./reset-data.sh` once. It creates the new tables and reloads every member's demo data. Then run `./start.sh`.
**Postman:** the whole collection (folders 0–9) passes: **232 requests / 372 tests**.

The two Module 3 features fit together like this:
- Rawnak's marketplace: a client posts a task, freelancers apply, and the client hires one at an agreed price.
- Abdullah's feature: that hired task becomes a **project**, which is split into **milestones** that are submitted, reviewed and paid one at a time.
- The `Task` table (tagged `[M1]`) is the hand-over point between the two. Until Rawnak's part is built, the hired tasks are created by the demo data.

---

## A. [M1] Task-Based Hiring Marketplace (Rawnak)

*To be added with Rawnak's Module 3 feature.*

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
- Until Rawnak's marketplace is built, hired tasks come from the demo data.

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
