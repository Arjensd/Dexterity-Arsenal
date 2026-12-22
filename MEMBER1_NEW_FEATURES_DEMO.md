# Member 1 — New Module 3 features demo

**Project:** Dexterity Arsenal · CSE471 · Group 04 · Section 10  
**Presenter:** Amed Rawnak Ishrak Bhuban (22299140)  
**Features covered:** Task-Based Hiring Marketplace and course-completion certificates

This run sheet is based on the feature summary supplied for the latest Member 1 work. The current checkout does not contain those marketplace or certificate routes/pages yet; use the updated build and demo data before presenting. The existing Member 1 course feature is documented in section A of [MODULE2_GUIDE.md](./MODULE2_GUIDE.md).

## Before class

1. Start PostgreSQL.
2. Use the project’s updated setup/reset process to load the latest demo data, then start the app.
3. Use `Password123!` for the seeded demo accounts documented in the module guides.
4. Have one client account for posting a task, one freelancer account for applying, and one learner account with a course completed to 100%.

## Demo 1 — Task-based hiring marketplace (about 5 minutes)

### 1. Introduce the feature

Explain the workflow: a client posts a task, freelancers submit applications, and the client and freelancer can negotiate through an offer/counter-offer thread. Accepting the final offer hires the freelancer and hands the task into the milestone workspace.

### 2. Post and browse a task

- Sign in as the client and open the task marketplace.
- Show the task-browsing view and post a short task with a clear title, description, category and budget.
- Point out that a task is separate from a course and is intended for a client to hire a freelancer.

### 3. Apply and negotiate

- Sign in as a freelancer and open the posted task.
- Submit an application with a short proposal and offer.
- Return to the client account and open the received applications.
- Use the offer/counter-offer thread to send a counter-offer, then sign back in as the freelancer and respond.
- As the client, accept the agreed offer.

### 4. Show the result of hiring

- Show that the task now has a hired freelancer and agreed amount.
- Open the milestone/project area and point out that the hired task is available there for work planning.
- Show the activity feed entry recording the hire.

### Key points to say

- Applications and negotiation keep the proposal and agreed price attached to the task.
- The client chooses which applicant to hire by accepting the negotiated offer.
- Hiring connects the marketplace to Member 4's milestone workspace; milestone planning and work submission continue there.

## Demo 2 — Course certificates (about 2 minutes)

### 1. Claim a certificate

- Sign in as a learner whose course progress is **100%**.
- Open the completed course in **My Learning** and use **Get certificate**.
- Show the certificate confirmation/details and the newly issued certificate code.

### 2. View and verify

- Open the learner's certificates page/list and show the claimed certificate.
- Open the public certificate-verification page while signed out (or in a private browser window).
- Enter the certificate code and show the public verification result.
- If desired, enter a made-up code to demonstrate the not-found response; distinguish that expected result from a valid certificate.

### Key points to say

- A certificate can be claimed after the learner completes the course.
- The learner can find their certificates later from their certificate list.
- A public verifier can check a certificate by its code without logging in.

## Suggested closing

“The task marketplace supports hiring from application through negotiation, and hands the accepted work to the milestone workflow. Course completion has a separate certificate flow: claim it at 100%, keep it in your list, and let others verify it by code.”

## Presenter checklist

- Confirm the latest Member 1 feature build and reset demo data before class; these features are not present in the checkout used to prepare this guide.
- Confirm which seeded account owns the task to be demonstrated and which learner has a course at 100%.
- Test the application, counter-offer, hire, certificate claim and public verification once before presenting.
- Do not show credentials or API keys during the demo.
