# Member 4 — In-class demo guide

**Project:** Dexterity Arsenal · CSE471 · Group 04 · Section 10  
**Presenter:** Md. Abdullah (22299119)  
**Features:** Module 3 Task Milestone & Work Submission Management, plus the Skill Assessment Quiz

Use the main [Module 3 guide](./MODULE3_GUIDE.md) for implementation details, account data, API flow and the full viva notes. This file is a short, presentation-ready run sheet.

## Before class

1. Start PostgreSQL.
2. From the project root, run `./reset-data.sh` once to reload the demo data, then `./start.sh`.
3. Use the demo password `Password123!`.
4. Sign in as **Abdullah · Resume Parser** (`abdullah@dexterity.test`). The seeded account is used for both features.

## Demo 1 — Milestone workspace (about 6 minutes)

### 1. Introduce the feature

Explain that a hired task becomes a project. The client divides the agreed price into milestones; the freelancer submits work; the client approves it or requests a revision. Only one milestone can be active at a time.

### 2. Show the project dashboard

Open **My Projects** from the sidebar. Point out the dashboard totals and the tabs for projects where Abdullah is the client or freelancer.

### 3. Show the freelancer workflow

Open **Next.js booking dashboard for a dental clinic**:

- Show the first milestone already approved, and the second milestone's revision request and client feedback.
- Submit revision v2 using `backend/sample/task-work/clinic-dashboard-v2.png`. Add a short message and any required link/details, then submit.
- Point out the new submission version, updated milestone state and activity feed.

### 4. Show the client workflow

Open **Logo & brand kit for Dexterity Study Circle**:

- Show Lamia's submitted work and its image/PDF files.
- Approve the submission and release **BDT 4,800**.
- Point out that the next milestone starts and that the released/escrow totals update.

### 5. Show planning and validation

Open **10 blog posts about effective study habits**:

- Choose **Suggest a plan**, then change an amount so the total no longer matches the agreed price.
- Explain that work cannot start until the milestone plan totals exactly **BDT 8,000**.
- Restore the total, save the plan and lock it to start work.
- If time allows, extend a deadline and show the activity entry.

### Key points to say

- The client and hired freelancer have different permissions; an unrelated user cannot open the project.
- Submissions are versioned. A revision request requires feedback.
- Approving a milestone releases its mock-escrow amount and starts the next milestone. The final approval completes the project.
- File access is restricted to project participants and admins. This demo records amounts; it does not transfer real money.

## Demo 2 — Skill Assessment Quiz (about 3 minutes)

### 1. Show the overview

Open **Skill Assessment**. Point out the seeded React.js pass and badge, the Node.js retry cooldown, and skills that can be assessed.

### 2. Take a quiz

- Choose **SQL** and start the assessment.
- Show the timer, question progress and answer navigation.
- Submit the answers. On the result screen, show the score and explanations, including the correct answer.
- Return to the overview and point out the updated status/history.

### 3. Show a public badge

Open **Market Place → Jubair Hossain Nahin**. Show the **Assessed** labels on skills for which Jubair has passed.

### Key points to say

- The server sends questions without correct answers; it scores the submitted answers and only then returns explanations.
- A pass is at least 4 out of 5. Failed attempts have a 24-hour retry cooldown.
- Each attempt has a server-enforced five-minute deadline.

## If something goes wrong

- Reset the demo data with `./reset-data.sh`, then restart using `./start.sh`.
- If the sample submission file is unavailable, choose an allowed local file and explain the intended file-upload step; don't claim the upload succeeded unless the workspace shows it.
- If the class is short on time, prioritize one revision submission, one client approval, and the quiz result. Explain plan validation rather than completing every planning interaction.

## Likely questions

**How do you enforce milestone order?**  
Only the next unapproved milestone can be worked on. The server rejects a submission to a later milestone until the previous one is approved.

**How is approval kept consistent?**  
Approval updates the submission and milestone, releases the amount and advances the project together in a database transaction.

**Can a client change the agreed amount after work begins?**  
The plan must equal the agreed amount before work starts; milestone amounts are locked after submission, and approved milestones cannot be edited.

**How is a quiz badge matched to a profile skill?**  
Skill aliases map equivalent names (for example, React and React.js) to the same assessment bank key.

**Where is this implemented?**  
The full model, service, route, view and test references are in sections B3 and C3 of [MODULE3_GUIDE.md](./MODULE3_GUIDE.md).
