/**
 * [M4] Member 4 – Md. Abdullah (22299119)
 * MODULE 2 / FEATURE 4 – offline knowledge base for "Dexter", the AI tutor.
 * Used when OPENAI_API_KEY is not set, so the tutor still gives real, course-related answers
 * for the topics taught in the platform's live courses (web dev, data science, UI/UX).
 */
export interface Topic {
  id: string;
  title: string;
  keywords: string[]; // matched against the question + course context
  domain: "web" | "data" | "design";
  explain: string[]; // short bullet points
  rule: string; // rule of thumb
  code?: { lang: string; text: string; note: string };
  takeaways: string[];
  quiz: { question: string; options: [string, string, string]; answer: 0 | 1 | 2; why: string };
}

export const TOPICS: Topic[] = [
  // ───────────── web ─────────────
  {
    id: "server-client", title: "Server vs Client Components", domain: "web",
    keywords: ["server component", "client component", "use client", "rsc", "next.js", "nextjs", "app router"],
    explain: [
      "**Server Components** render on the server. They can fetch data directly (e.g. from your database) and send zero JavaScript to the browser.",
      "**Client Components** run in the browser and start with `\"use client\"`. Use them when you need state, effects or event handlers like onClick.",
    ],
    rule: "Start with Server Components, and add \"use client\" only where you need interactivity.",
    code: { lang: "tsx", note: "ProductsPage talks to the database directly — no API route needed. LikeButton needs useState and onClick, so it must be a Client Component.", text:
`// app/products/page.tsx  –  Server Component (default)
export default async function ProductsPage() {
  const products = await db.product.findMany();
  return <ProductList items={products} />;
}

// components/LikeButton.tsx  –  Client Component
"use client";
export function LikeButton() {
  const [liked, setLiked] = useState(false);
  return <button onClick={() => setLiked(!liked)}>Like</button>;
}` },
    takeaways: ["Server Components = data fetching, zero client JS", "Client Components = interactivity (state, events, browser APIs)", "You can nest Client Components inside Server Components"],
    quiz: { question: "Which component can use useState?", options: ["Server Component", "Client Component", "Both of them"], answer: 1, why: "Client Components handle state; Server Components can't use hooks." },
  },
  {
    id: "react-state", title: "React state & useState", domain: "web",
    keywords: ["usestate", "state", "re-render", "rerender", "react component", "react", "hook", "props"],
    explain: [
      "**State** is data a component remembers between renders. Changing it with the setter re-renders the component.",
      "**Props** are inputs passed from a parent; a component should never modify its own props.",
    ],
    rule: "Keep state as close as possible to where it's used, and lift it up only when two components need it.",
    code: { lang: "jsx", note: "Clicking calls setCount, React re-renders Counter with the new value.", text:
`function Counter() {
  const [count, setCount] = useState(0);
  return (
    <button onClick={() => setCount(count + 1)}>
      Clicked {count} times
    </button>
  );
}` },
    takeaways: ["useState returns [value, setter]", "Calling the setter triggers a re-render", "Props flow down, events flow up"],
    quiz: { question: "What happens when you call a state setter like setCount?", options: ["Nothing until the page reloads", "The component re-renders with the new value", "The value changes but the UI stays the same"], answer: 1, why: "Updating state schedules a re-render with the new value." },
  },
  {
    id: "use-effect", title: "useEffect & cleanup", domain: "web",
    keywords: ["useeffect", "effect", "cleanup", "side effect", "subscription", "interval"],
    explain: [
      "**useEffect** runs code after React renders — for side effects like fetching, timers or subscriptions.",
      "The **dependency array** controls when it re-runs; returning a function gives you a **cleanup** that runs before the next effect or on unmount.",
    ],
    rule: "If an effect starts something (timer, listener, socket), its cleanup must stop it.",
    code: { lang: "jsx", note: "Without the cleanup, every re-mount would add another interval.", text:
`useEffect(() => {
  const id = setInterval(() => setSeconds((s) => s + 1), 1000);
  return () => clearInterval(id); // cleanup
}, []); // [] = run once after the first render` },
    takeaways: ["Effects run after render", "Dependencies decide when it re-runs", "Always clean up timers and listeners"],
    quiz: { question: "When does an effect with an empty dependency array [] run?", options: ["After every render", "Once, after the first render", "Never"], answer: 1, why: "[] means no dependencies change, so it runs once after mount (and cleans up on unmount)." },
  },
  {
    id: "js-async", title: "Promises & async/await", domain: "web",
    keywords: ["promise", "async", "await", "fetch", "callback", "asynchronous", "javascript", "js"],
    explain: [
      "A **Promise** represents a value that will be ready later (resolved) or an error (rejected).",
      "**async/await** lets you write that code top-to-bottom: `await` pauses the async function until the promise settles.",
    ],
    rule: "Wrap awaited calls in try/catch, and run independent requests in parallel with Promise.all.",
    code: { lang: "js", note: "Both requests start at once; total time ≈ the slower one, not the sum.", text:
`async function loadDashboard() {
  try {
    const [user, courses] = await Promise.all([
      fetch("/api/me").then((r) => r.json()),
      fetch("/api/courses").then((r) => r.json()),
    ]);
    return { user, courses };
  } catch (err) {
    console.error("Failed to load", err);
  }
}` },
    takeaways: ["await only works inside async functions", "Errors become exceptions — use try/catch", "Promise.all runs things in parallel"],
    quiz: { question: "What does Promise.all do?", options: ["Runs promises one after another", "Runs promises in parallel and waits for all", "Cancels slow promises"], answer: 1, why: "It starts them together and resolves when every promise has resolved." },
  },
  {
    id: "css-layout", title: "Flexbox vs CSS Grid", domain: "web",
    keywords: ["flexbox", "flex", "grid", "css", "layout", "html", "responsive", "tailwind"],
    explain: [
      "**Flexbox** lays items out in one direction (a row or a column) — great for nav bars, buttons and centring.",
      "**Grid** works in two dimensions (rows and columns) — great for page layouts and card galleries.",
    ],
    rule: "One direction → Flexbox. Rows and columns at the same time → Grid.",
    code: { lang: "css", note: "auto-fill + minmax makes the gallery responsive without media queries.", text:
`.toolbar { display: flex; justify-content: space-between; align-items: center; }

.gallery {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 16px;
}` },
    takeaways: ["Flexbox = 1D, Grid = 2D", "justify-content = main axis, align-items = cross axis", "minmax + auto-fill gives responsive grids"],
    quiz: { question: "Which is the better fit for a responsive card gallery with rows and columns?", options: ["Flexbox", "CSS Grid", "Floats"], answer: 1, why: "Grid controls rows and columns together." },
  },
  {
    id: "express-api", title: "REST APIs with Node.js & Express", domain: "web",
    keywords: ["express", "node", "node.js", "api", "rest", "route", "middleware", "endpoint", "backend"],
    explain: [
      "A **REST API** exposes resources at URLs and uses HTTP methods: GET reads, POST creates, PATCH/PUT updates, DELETE removes.",
      "In Express, **middleware** runs before your route handler — for parsing JSON, auth, logging or validation.",
    ],
    rule: "Validate input at the edge, return the right status code (201 created, 404 not found, 422 invalid).",
    code: { lang: "js", note: "requireAuth runs first; the handler only sees signed-in users.", text:
`const app = express();
app.use(express.json());

app.get("/api/courses", async (req, res) => {
  res.json(await db.course.findMany());
});

app.post("/api/courses", requireAuth, async (req, res) => {
  if (!req.body.title) return res.status(422).json({ error: "title is required" });
  const course = await db.course.create({ data: req.body });
  res.status(201).json(course);
});` },
    takeaways: ["HTTP method = the action, URL = the resource", "Middleware runs in order before handlers", "Use meaningful status codes"],
    quiz: { question: "Which status code fits a successful POST that created a record?", options: ["200 OK", "201 Created", "204 No Content"], answer: 1, why: "201 means a new resource was created." },
  },
  {
    id: "sql-joins", title: "SQL JOINs", domain: "web",
    keywords: ["sql", "join", "inner join", "left join", "query", "postgres", "postgresql", "database", "table"],
    explain: [
      "**INNER JOIN** returns only rows that match in both tables.",
      "**LEFT JOIN** returns every row from the left table, with NULLs where the right table has no match.",
    ],
    rule: "Ask: \"Do I want rows with no match?\" — if yes, LEFT JOIN; if no, INNER JOIN.",
    code: { lang: "sql", note: "Courses with zero students still appear, with student_count = 0.", text:
`SELECT c.title, COUNT(e.id) AS student_count
FROM courses c
LEFT JOIN enrollments e ON e.course_id = c.id
GROUP BY c.title
ORDER BY student_count DESC;` },
    takeaways: ["INNER = only matches", "LEFT = everything from the left + matches", "Aggregate with GROUP BY after joining"],
    quiz: { question: "You want every course listed, even ones with no enrollments. Which JOIN?", options: ["INNER JOIN", "LEFT JOIN (courses on the left)", "CROSS JOIN"], answer: 1, why: "LEFT JOIN keeps all rows from the left table." },
  },
  {
    id: "prisma", title: "Prisma relations", domain: "web",
    keywords: ["prisma", "orm", "relation", "include", "schema", "model", "migration"],
    explain: [
      "In Prisma, a **relation** is declared on both models; the side holding the foreign key uses `@relation(fields, references)`.",
      "Use **include** to load related records in one query, and **select** to return only the fields you need.",
    ],
    rule: "Fetch exactly what the page needs — include relations instead of looping with extra queries (the N+1 problem).",
    code: { lang: "ts", note: "One query returns each course with its instructor's name and its plans.", text:
`const courses = await prisma.liveCourse.findMany({
  where: { status: "PUBLISHED" },
  include: {
    instructor: { select: { name: true } },
    plans: true,
  },
});` },
    takeaways: ["Foreign key side uses @relation", "include = load relations", "Avoid N+1 queries"],
    quiz: { question: "How do you load a course together with its plans in one Prisma query?", options: ["Two separate findMany calls", "findMany with include: { plans: true }", "A raw SQL string only"], answer: 1, why: "include loads the relation in the same query." },
  },
  {
    id: "deploy", title: "Deploying to production", domain: "web",
    keywords: ["deploy", "deployment", "vercel", "production", "environment variable", "env", "hosting", "ci"],
    explain: [
      "Deploying means building your app and running it on a server (e.g. **Vercel** for Next.js) with production settings.",
      "Secrets like database URLs go in **environment variables**, never in your code or git.",
    ],
    rule: "If it works locally but not in production, check environment variables and the build logs first.",
    takeaways: ["Build → upload → run", "Secrets live in env vars", "Read the build logs when something fails"],
    quiz: { question: "Where should a database password live in a deployed app?", options: ["Hard-coded in the source", "In an environment variable", "In the README"], answer: 1, why: "Env vars keep secrets out of the codebase." },
  },
  // ───────────── data ─────────────
  {
    id: "python-basics", title: "Python lists & dictionaries", domain: "data",
    keywords: ["python", "list", "dict", "dictionary", "loop", "comprehension", "function"],
    explain: [
      "A **list** is an ordered collection you access by position: `scores[0]`.",
      "A **dictionary** maps keys to values: `student[\"name\"]` — perfect for records.",
    ],
    rule: "Use a list for \"many of the same thing\", a dict for \"one thing with named fields\".",
    code: { lang: "python", note: "A list of dicts is the shape most JSON and CSV data takes.", text:
`students = [
    {"name": "Lina", "score": 88},
    {"name": "Omar", "score": 74},
]
passed = [s["name"] for s in students if s["score"] >= 75]
print(passed)  # ['Lina']` },
    takeaways: ["Lists are ordered, dicts are keyed", "List comprehensions filter and transform", "List of dicts = table-like data"],
    quiz: { question: "Which structure best stores one student's name and score together?", options: ["A list", "A dictionary", "A string"], answer: 1, why: "A dict holds named fields for one record." },
  },
  {
    id: "pandas", title: "Pandas DataFrames & groupby", domain: "data",
    keywords: ["pandas", "dataframe", "groupby", "csv", "data cleaning", "missing values", "pd."],
    explain: [
      "A **DataFrame** is a table: rows are records, columns are fields. Load one with `pd.read_csv`.",
      "**groupby** splits rows into groups, applies a function (mean, sum, count) and combines the result.",
    ],
    rule: "Clean first (dropna / fillna, fix types), then group and aggregate.",
    code: { lang: "python", note: "One line answers \"what is the average score per course?\".", text:
`import pandas as pd

df = pd.read_csv("results.csv")
df = df.dropna(subset=["score"])
avg = df.groupby("course")["score"].mean().sort_values(ascending=False)
print(avg.head())` },
    takeaways: ["DataFrame = table", "Clean missing values before analysing", "groupby → aggregate → sort"],
    quiz: { question: "What does df.groupby(\"course\")[\"score\"].mean() return?", options: ["The overall mean score", "The mean score for each course", "The number of courses"], answer: 1, why: "groupby computes the mean separately per course." },
  },
  {
    id: "ml-split", title: "Train/test split & overfitting", domain: "data",
    keywords: ["machine learning", "ml", "model", "train", "test", "overfitting", "scikit", "sklearn", "accuracy", "regression", "classification"],
    explain: [
      "You **train** a model on one part of the data and **test** it on data it has never seen — that test score is what matters.",
      "**Overfitting** is when a model memorises the training data: great training score, poor test score.",
    ],
    rule: "Never judge a model on the data it was trained on.",
    code: { lang: "python", note: "A big gap between the two scores is the classic sign of overfitting.", text:
`from sklearn.model_selection import train_test_split
from sklearn.tree import DecisionTreeClassifier

X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
model = DecisionTreeClassifier(max_depth=4).fit(X_train, y_train)
print("train:", model.score(X_train, y_train))
print("test: ", model.score(X_test, y_test))` },
    takeaways: ["Hold out test data", "Overfitting = train ≫ test", "Simpler models (e.g. limited depth) generalise better"],
    quiz: { question: "Training accuracy 99%, test accuracy 62%. What's most likely happening?", options: ["Underfitting", "Overfitting", "The model is perfect"], answer: 1, why: "A large train–test gap means the model memorised the training data." },
  },
  {
    id: "data-viz", title: "Choosing the right chart", domain: "data",
    keywords: ["visualization", "visualisation", "chart", "plot", "matplotlib", "seaborn", "graph", "histogram"],
    explain: [
      "**Line chart** → change over time. **Bar chart** → compare categories. **Histogram** → distribution of one variable. **Scatter** → relationship between two variables.",
      "Label axes and units, and start bar charts at zero.",
    ],
    rule: "Pick the chart from the question you're answering, not from what looks fancy.",
    code: { lang: "python", note: "A bar chart compares categories side by side.", text:
`import matplotlib.pyplot as plt

avg.plot(kind="bar")
plt.ylabel("Average score")
plt.title("Average score per course")
plt.tight_layout()
plt.show()` },
    takeaways: ["Time → line, categories → bar", "Distribution → histogram", "Always label axes"],
    quiz: { question: "Which chart shows how monthly sign-ups changed over a year?", options: ["Pie chart", "Line chart", "Histogram"], answer: 1, why: "Line charts show change over time." },
  },
  // ───────────── design ─────────────
  {
    id: "user-research", title: "User research basics", domain: "design",
    keywords: ["user research", "ux research", "interview", "persona", "usability", "ux", "user experience", "survey"],
    explain: [
      "**User research** finds out what people actually need before you design: interviews, surveys and observing real use.",
      "**Usability testing** gives people tasks on your prototype and watches where they struggle.",
    ],
    rule: "Ask about past behaviour (\"tell me about the last time…\"), not opinions about the future.",
    takeaways: ["Research before designing", "5 users find most usability problems", "Observe behaviour, don't just ask opinions"],
    quiz: { question: "Which interview question gives the most reliable insight?", options: ["Would you use this feature?", "Tell me about the last time you booked a tutor.", "Do you like the colour blue?"], answer: 1, why: "Past behaviour is far more reliable than predictions or opinions." },
  },
  {
    id: "wireframes", title: "Wireframes vs high-fidelity designs", domain: "design",
    keywords: ["wireframe", "wireframing", "low fidelity", "high fidelity", "prototype", "mockup", "ui design", "ui/ux"],
    explain: [
      "A **wireframe** is a low-fidelity sketch of layout and content — fast to make and easy to throw away.",
      "A **high-fidelity** design adds real colours, type, images and spacing; a **prototype** links screens so people can click through.",
    ],
    rule: "Get the structure right in wireframes before spending time on visuals.",
    takeaways: ["Low-fi = structure, high-fi = look & feel", "Prototypes make designs testable", "Iterate cheaply early"],
    quiz: { question: "What is the main purpose of a wireframe?", options: ["Final colours and branding", "Layout and content structure", "Production-ready code"], answer: 1, why: "Wireframes focus on structure, not visuals." },
  },
  {
    id: "figma-layout", title: "Figma Auto Layout & components", domain: "design",
    keywords: ["figma", "auto layout", "component", "variant", "design system", "frame", "constraints"],
    explain: [
      "**Auto Layout** makes a frame grow and shrink with its content — like Flexbox for designers (direction, gap, padding).",
      "**Components** are reusable elements; **variants** hold their states (default, hover, disabled) in one place.",
    ],
    rule: "If you copy-paste something three times, make it a component.",
    takeaways: ["Auto Layout ≈ Flexbox", "Components keep designs consistent", "Variants model states"],
    quiz: { question: "A button should resize when its label gets longer. Which Figma feature?", options: ["Constraints", "Auto Layout", "Masks"], answer: 1, why: "Auto Layout resizes frames to fit their content." },
  },
];

/** Which domain (web / data / design) some text is about – the domain with the most keyword hits wins. */
const DOMAIN_WORDS: Record<Topic["domain"], RegExp> = {
  web: /react|next|html|css|javascript|typescript|node|express|web|full[- ]?stack|frontend|backend|api|sql|prisma|tailwind|vercel/g,
  data: /python|pandas|numpy|data science|data analysis|machine learning|\bml\b|statistic|matplotlib|scikit|analytics/g,
  design: /figma|\bux\b|\bui\b|ui\/ux|design|wireframe|prototype|user research/g,
};
export const DOMAIN_OF_SKILL = (texts: string[]): Topic["domain"] | null => {
  const s = texts.join(" ").toLowerCase();
  let best: Topic["domain"] | null = null, bestN = 0;
  for (const d of Object.keys(DOMAIN_WORDS) as Topic["domain"][]) {
    const n = (s.match(DOMAIN_WORDS[d]) ?? []).length;
    if (n > bestN) { best = d; bestN = n; }
  }
  return best;
};
