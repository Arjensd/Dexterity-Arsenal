# Module 2 walkthrough – Member 4 (read before meeting the faculty)

**Feature:** Module 2 · #4 **AI-Powered Learning Assistant**. Owner: Md. Abdullah (22299119). In the code, look for `[M4] Module 2`.
**Requirement (from the project doc):**
- An AI tutor (OpenAI API) that answers learner questions in real time.
- Learning guidance personalised to the learner's course and progress.
- AI that helps instructors generate course outlines.

**Figma frames followed:** 2.1 AI Tutor chat, 2.2 Learning guidance panel, 2.3 Course Outline Generator form, 2.4 Generated outline, 2.5 "Outline saved" modal.

---

## 1. Running it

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

## 2. How it fits into the project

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

## 3. Files (all tagged `[M4] Module 2`)

| Layer | File |
|---|---|
| Model | `backend/prisma/schema.prisma`: `TutorConversation`, `TutorMessage`, `CourseOutline`, enum `OutlineStatus` |
| Service | `backend/src/services/ai.ts` (OpenAI client + offline tutor + outline generator/refiner), `backend/src/services/tutorKnowledge.ts` (16 topics) |
| Controller | `backend/src/routes/aiTutor.ts`, `backend/src/routes/courseOutlines.ts`, mounted in `backend/src/app.ts` |
| Seed | `backend/prisma/seed.ts` → `seedAiAssistant()` |
| View | `frontend/src/app/(app)/ai-tutor/page.tsx`, `.../ai-tutor/outlines/[id]/page.tsx`, `frontend/src/components/ai-tutor/{TutorChat,OutlineGenerator,ChatMarkdown}.tsx`, `frontend/src/lib/aiTutor.ts`, nav item in `components/Shell.tsx` |
| Tests | Postman folder **6** (22 requests), `backend/postman/POSTMAN-GUIDE.md` |

## 4. Demo script (about 6 minutes)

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
7. **Postman:** run the collection. 122 requests / 196 tests pass; folder 6 is this feature.

## 5. Likely viva questions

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

## 6. Known limitations

- Offline mode only knows 16 topics (web, data, design). Anything else gets a general study answer and suggestions. Free-text refine offline only understands the preset kinds of instruction (hands-on, beginner, advanced, testing, "add a module on X", "remove module N", "N weeks"). Other instructions return 422 with a hint.
- Answers aren't streamed word-by-word; the "typing" dots show while waiting.
- Drag-to-reorder uses ↑/↓ buttons in Edit mode instead of drag & drop.
