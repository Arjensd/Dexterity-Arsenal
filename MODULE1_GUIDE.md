# Module 1 walkthrough (read before meeting the faculty)

**Project:** Dexterity Arsenal · CSE471 · Group 04 · Section 10
**This repo:** Member 2's project (the base) with Member 1 and Member 4 added in, as one website, one API and one database.

| Tag in code | Member | Module 1 feature |
|---|---|---|
| `[M1]` | Amed Rawnak Ishrak Bhuban (22299140) | #1 Skill Exchange & Partner Matching |
| `[M2]` | Md. Jubair Hossain (21301573) | #2 Session Scheduling & Calendar Integration (+ Module 2 #2 Live Course Subscriptions) |
| `[M4]` | Md. Abdullah (22299119) | #4 AI-Powered Skill Assessment & Resume Parsing |
| *(untagged)* | Member 2's base | Auth (JWT), layout/Shell, UI kit, admin verification, notifications |

**Stack:**
- **Backend:** Node.js, Express 5, TypeScript, Prisma 7 and PostgreSQL, on port 4000.
- **Frontend:** Next.js 15 (App Router), TypeScript and Tailwind v4, on port 3000.

---

## 1. Running it (macOS)

1. Open **Postgres.app** and click **Start**.
2. In Terminal, from the `Dexterity-Arsenal` folder, run `./setup-and-run.sh` the **first time only**.
   - It creates the database `dexterity` and both `.env` files, installs packages, creates the tables and seeds the data.
   - It then starts both servers and opens http://localhost:3000/login.
3. After that, run `./start.sh` each time. Keep the window open; **Ctrl+C** stops both servers.
4. Before the demo, run `./reset-data.sh` to reset every member's demo data.

All accounts use the password `Password123!`. The login page has one-click buttons:

| Button | Account | Use it for |
|---|---|---|
| Rawnak · Skill Exchange | rawnak@dexterity.test | **[M1]** demo |
| Abdullah · Resume Parser | abdullah@dexterity.test | **[M4]** demo |
| Learner / Instructor / Admin | learner@ / jubair@ / admin@dexterity.test | **[M2]** demo; Admin approves Abdullah's verification |

## 2. How the pieces fit together

```
Browser (Next.js page) ──fetch + JWT──▶ Express route (backend/src/routes) ──▶ Prisma ──▶ PostgreSQL
                                                     └─▶ services/ (matching engine, resume parser, Google Calendar, payments)
```

- **Model:** `backend/prisma/schema.prisma`. There is one shared `User`; each member's fields and tables are commented with their tag.
- **Controller / router:** `backend/src/routes/*.ts`.
  - Every route uses Member 2's helpers: `requireAuth` for login, `parse()` with zod for validation, and `ok()` for responses.
  - Every response looks like `{ success, data }`.
- **View:** `frontend/src/app/(app)/**/page.tsx` plus `frontend/src/components/**`, built with Member 2's UI kit (Button, Card, Badge, Avatar, Tabs, toasts).
- **Login is real**, using Member 2's JWT auth. The signed-in user comes from the token, so no `userId` is sent in request bodies.

### How the three features connect

- **[M1] notifications:** a new exchange request, an accept and a decline all trigger Member 2's in-app **notifications** (the bell).
- **[M4] admin review:** submitting a profile for verification makes the user an unverified **instructor**, which puts them in Member 2's **admin pending list**.
- **[M4] approval:** when the admin approves with `PATCH /api/admin/instructors/:id/verify`, the user's `VerificationRequest` closes, they become **verified**, and they appear in the Marketplace, where learners can book sessions with them (Member 2's feature).
- **Shared skills:** Member 2's seeded people (Tanvir Ahmed, Nusrat, Jubair, Lina) also have teach/learn skills, so they appear as skill-exchange partners.

## 3. Who owns which file

**[M1] Rawnak:**
- `backend/src/routes/skillExchange.ts`
- `backend/src/services/matching.ts`
- schema models `ExchangeSkill`, `ExchangePreference`, `ExchangeRequest`, `Exchange`, `PartnerReview`
- `frontend/src/app/(app)/skill-exchange/**`
- `frontend/src/components/skill-exchange/*`
- `frontend/src/lib/skillExchange.ts`

**[M4] Abdullah:**
- `backend/src/routes/resumes.ts` and `backend/src/routes/instructorProfile.ts`
- `backend/src/services/resumeParser.ts`
- schema models `Resume`, `VerificationRequest`
- the M4 fields on `User`
- `frontend/src/app/(app)/resume-parser/**`
- `frontend/src/components/resume-parser/Stepper.tsx`
- `frontend/src/lib/resumeParser.ts`

**Small edits to Member 2's files** (each marked with a comment):
- `app.ts`: mount the routes and add the parser mode to `/api/health`.
- `admin.ts`: the pending list shows the resume request, and approval closes it.
- `seed.ts`: adds M1/M4 demo data.
- `Shell.tsx`: two nav items.
- `login/page.tsx`: two demo buttons.
- `(app)/page.tsx`: two home cards.

Running `git diff` shows exactly what changed.

## 4. [M1] Skill Exchange & Partner Matching

| Screen (Figma) | Where | What to show |
|---|---|---|
| My Skills | `/skill-exchange` | Add, edit and delete teach/learn skills with a level. Set format, session type, days, time, languages and location, then **Save changes** |
| Partner Matches | **Find Partners** tab | Ranked cards with match %, "They teach you ⇄ You teach them", shared days. Filters: skills, minimum match, format, 4.5★+, verified only, matches my schedule. Sort |
| Partner Profile + Request | `/skill-exchange/partners/:id` | "Why you're a 91% match", skills, reviews. The form takes teach/learn skill, format, schedule, number of sessions and a message |
| Requests | **Requests** tab | Received (Accept / Decline / Message), Sent (Cancel) and Archived. Active exchanges show progress and **Mark next session as done** |
| Exchange Confirmed | Popup after Accept | "It's a match!", both skills and the first session date |

**How the matching score works** (`services/matching.ts`, maximum 99):
- A partner only counts if the exchange is **mutual**.
- **Skill fit: 50 + 4/6/8/10**, for the partner's level (Beginner → Expert).
- **Schedule: up to 25**, for the share of your days you have in common.
- **Rating: up to 10.**
- **Format: 5**, if your online/offline choices are compatible.
- Ties are broken by rating.

**Rules:**
- No duplicate skills in the same list.
- You can only propose skills you actually teach, and only for skills the partner teaches.
- Only **one pending** request is allowed between two people (either direction).
- Only the receiver can accept or decline; only the sender can cancel.
- Accepting creates the exchange in a **transaction**.

## 5. [M4] AI Skill Assessment & Resume Parsing

| Screen (Figma) | Where | What to show |
|---|---|---|
| Upload | `/resume-parser` | Drag & drop or browse a PDF/DOCX (max 10 MB) with a real progress bar, the auto-fill checkbox and the trash button |
| AI Parsing | `/resume-parser/:id/parsing` | 4 stages, a % bar and skills appearing live. Moves on automatically |
| Review | `/resume-parser/:id/review` | Amber chip = needs review (click to confirm), × to remove, + to add. Edit/add experience and certificates. **View** opens the original file. Summary and confidence % |
| Profile & Verify | `/resume-parser/:id/profile` | Profile preview, profile strength, **Upload proof** per certificate, checklist, portfolio link, **Submit for Verification** |
| Submitted | Popup | Request ID such as `VR-34278`. After the admin approves, the page shows "Verified instructor" |

**The parser** (`services/resumeParser.ts`):
1. With `AFFINDA_API_KEY` and `AFFINDA_WORKSPACE` in `backend/.env`, it calls the **Affinda API**.
2. Otherwise it reads the **real text** of the uploaded file, using `unpdf` for PDFs and `mammoth` for DOCX files.
3. It finds the Summary, Skills, Experience, Education and Certifications sections by their headings.
4. Skills are matched against a dictionary of about 120 skills with aliases, picking the longest match.
   - A known skill in the Skills section gets ~0.9 confidence.
   - An unknown word or a soft skill gets ~0.6, which means **needs review**.
5. Unconfirmed low-confidence skills are **not** added to the profile.
6. Overall confidence = 50% average skill confidence + 50% how many sections were found.
7. A scanned image returns a clear **422** error.

**Profile strength:**
- Starts at 20, then adds:
  - headline +10
  - bio +10
  - 5 or more skills +20
  - experience +15
  - certificate proofs up to +10
  - education +10
- Example: 85% without proofs, 90% with one of two proofs uploaded.

## 6. Demo script (about 8 minutes)

1. Run `./reset-data.sh`, then `./start.sh`, and open http://localhost:3000/login.
2. **[M1]** Log in with **Rawnak · Skill Exchange**.
   1. Open **Skill Exchange** and add a skill, change a level, toggle a day, then **Save changes**.
   2. Click **Find Matching Partners**, move the slider and tick "4.5 stars".
   3. **View profile** on Tanvir Ahmed and click **Send Request**. Requests shows "Request sent to Tanvir Ahmed".
   4. **Accept** Tanvir Hasan's request to show "It's a match!". Then **Go to my exchanges**, **Open exchange** and **Mark next session as done**.
3. **[M2]** Show Jubair's features: Marketplace → book a session, and Live courses → subscribe.
4. **[M4]** Sign out (avatar → Sign out) and log in with **Abdullah · Resume Parser**.
   1. Open **Resume Parser** and upload `backend/sample/Abdullah_Resume_2026.pdf`, then **Parse Resume with AI**.
   2. On Review, click the amber **Technical Writing** chip to confirm it, then **Confirm & Build Profile**.
   3. **Upload proof** on a certificate (strength goes 85 → 90), paste a GitHub link and **Submit for Verification** to get the Request ID.
   4. Optional: upload `backend/sample/Rawnak_Resume_2026.docx` too. A different file gives different results, which shows the parser really reads the file.
5. **Admin approval:** in Postman, run folder 5's last 3 requests, or call `PATCH /api/admin/instructors/:id/verify` as admin. Abdullah's bell shows "Profile verified", and he appears in the Marketplace.
6. **Postman:** import `backend/postman/Dexterity-Arsenal.postman_collection.json` and **Run** it. All 232 requests and 372 tests pass (folders 6–7 are Module 2, folder 8 is Module 3, folder 9 is the Skill Assessment Quiz; see `MODULE2_GUIDE.md` and `MODULE3_GUIDE.md`).

## 7. Likely viva questions

- **Where's MVC?** Model = Prisma schema. Controller = `routes/*.ts` plus `services/`. View = Next.js pages and components.
- **How does login work?** JWT from `/api/auth/login`. `requireAuth` reads the Bearer token and sets `req.user`.
- **How do you stop duplicate or invalid requests?**
  - zod validation returns 422.
  - A pending-pair check returns 409.
  - Accept and decline are receiver-only (403).
  - Accepting runs in `prisma.$transaction`.
- **Where's the Affinda API?** `parseWithAffinda()`. It switches on with the env keys. We have no paid key, so the built-in parser reads the file.
- **How does M4 connect to admin verification?** Submitting makes the user an unverified instructor. They appear in `/api/admin/instructors/pending`, and approving sets `isVerified` and closes the `VerificationRequest`.
- **Why are reviews read-only?** The rating & review system is Module 2 · Member 3. `PartnerReview` is seed data for the profile page.

## 8. Known limitations

- **Message** on a request opens your email app (`mailto:`); in-app chat isn't part of Module 1.
- There's no admin **web page** for approvals yet (that's common workflow #2). Use Postman or the API.
- Uploads are stored in `backend/uploads/` on disk. Cloudinary is planned for later.
