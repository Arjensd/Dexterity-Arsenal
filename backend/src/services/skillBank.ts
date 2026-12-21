/**
 * [M4] Member 4 – Md. Abdullah (22299119)
 * MODULE 1 / FEATURE 4 – AI-Powered Skill Assessment: built-in question bank.
 * Each assessment draws 5 random questions for a skill and shuffles the options.
 * Skills without a bank can be assessed with OpenAI-generated questions when OPENAI_API_KEY is set.
 */
export interface BankQuestion { q: string; options: string[]; answer: number; why: string }
export interface SkillBank { key: string; label: string; aliases: string[]; questions: BankQuestion[] }

/** Every question below is written with the right option first; options are shuffled when a quiz is created */
const Q = (q: string, options: string[], why: string): BankQuestion => ({ q, options, answer: 0, why });

export const BANKS: SkillBank[] = [
  { key: "react", label: "React.js", aliases: ["react", "reactjs"], questions: [
    Q("What does useState return?", ["The current state and a function to update it", "Only the current state", "A ref object", "A promise"], "useState returns a pair: [value, setValue]."),
    Q("When does useEffect(fn, []) run?", ["Once, after the first render", "Before every render", "After every re-render", "Never"], "An empty dependency list means the effect runs only after the component first mounts."),
    Q("Why do list items need a key prop?", ["So React can track which items changed", "To style them", "For screen readers", "Keys are ignored by React"], "Keys let React match list items between renders."),
    Q("How should you increase a counter based on its previous value?", ["setCount(c => c + 1)", "count++", "setCount(count++)", "this.count += 1"], "The updater form always uses the latest state."),
    Q("What are props?", ["Read-only inputs passed from a parent component", "Local state that a component changes", "Global variables", "CSS classes"], "Props flow down from parent to child and shouldn't be changed by the child."),
    Q("What makes a component re-render?", ["Its state or props change", "Calling console.log", "Importing it in another file", "Declaring a constant inside it"], "React re-renders when state or props change."),
    Q("What is the cleanup function returned from useEffect for?", ["Undoing side effects like timers and subscriptions", "Deleting the component", "Resetting props", "Clearing the console"], "Cleanup runs before the effect re-runs and when the component unmounts."),
    Q("Which hook keeps a mutable value without causing a re-render?", ["useRef", "useState", "useMemo", "useContext"], "Changing ref.current doesn't trigger a render."),
  ] },
  { key: "javascript", label: "JavaScript", aliases: ["javascript", "js", "es6", "ecmascript"], questions: [
    Q("What is typeof null?", ['"object"', '"null"', '"undefined"', '"number"'], "A long-standing JavaScript quirk: typeof null is \"object\"."),
    Q("How does === differ from ==?", ["=== compares without type conversion", "=== assigns a value", "== is the stricter one", "They behave the same"], "=== checks value and type; == converts types first."),
    Q("Which keyword declares a block-scoped variable that can't be reassigned?", ["const", "var", "let", "static"], "const is block-scoped and can't be reassigned."),
    Q("What does Array.prototype.map return?", ["A new array", "The same array, changed", "undefined", "The array's length"], "map builds a new array from the callback's results."),
    Q("What does await do inside an async function?", ["Pauses that function until the promise settles", "Blocks the whole browser", "Starts a new thread", "Cancels the promise"], "Only the async function waits; the rest of the page keeps running."),
    Q("What is [1, 2, 3].filter(n => n > 1)?", ["[2, 3]", "[1]", "[true, true]", "2"], "filter keeps the elements where the callback returns true."),
    Q("What is a closure?", ["A function that remembers variables from where it was created", "A closed browser tab", "A settled promise", "A class with private fields"], "Inner functions keep access to their outer scope."),
    Q('What is "5" + 3?', ['"53"', "8", "NaN", "An error"], "With a string, + concatenates."),
  ] },
  { key: "typescript", label: "TypeScript", aliases: ["typescript", "ts"], questions: [
    Q("What does the type string | number mean?", ["A value that is a string or a number", "A value that is both at once", "An array of strings and numbers", "A function type"], "| makes a union type."),
    Q("What does the ? in name?: string mean?", ["The property is optional", "The property is private", "The property is a getter", "The value is always null"], "Optional properties can be left out."),
    Q("When are TypeScript types checked?", ["At compile time – they're removed in the JavaScript output", "Only at runtime", "By the browser", "Never"], "Types are erased; checking happens when compiling."),
    Q("Which type is the safe choice for a value you must check before using?", ["unknown", "any", "never", "void"], "unknown forces you to narrow the type first; any turns checking off."),
    Q("What does a generic like first<T>(items: T[]): T give you?", ["The return type follows the array's element type", "It only accepts numbers", "It turns off type checking", "It makes T optional"], "Generics keep the relationship between input and output types."),
    Q("What does readonly on a property do?", ["Stops it being reassigned after creation", "Hides it from JSON", "Makes it private", "Computes it lazily"], "readonly properties can't be assigned again."),
    Q('What does as const do to ["a", "b"]?', ["Makes it a readonly tuple of the literal types", "Turns it into an object", "Copies the array", "Nothing"], 'The type becomes readonly ["a", "b"].'),
  ] },
  { key: "node", label: "Node.js", aliases: ["node", "nodejs", "express", "expressjs", "restapis", "restapi"], questions: [
    Q("What is Node.js?", ["A JavaScript runtime that runs outside the browser", "A database", "A CSS framework", "A web browser"], "Node runs JavaScript on servers and computers."),
    Q("In Express middleware, what does next() do?", ["Passes control to the next middleware or route", "Sends the response", "Restarts the server", "Skips every remaining route"], "Middleware calls next() to continue the chain."),
    Q("Which file lists a project's dependencies?", ["package.json", "node_modules.txt", "index.js", "tsconfig.json"], "npm reads dependencies from package.json."),
    Q("Why can Node handle many connections at once?", ["Its event loop uses non-blocking I/O", "It starts a thread per request", "It runs on the GPU", "It caches every response"], "Waiting for I/O doesn't block other requests."),
    Q("How do you read a JSON request body in Express?", ["app.use(express.json())", "req.readJSON()", "res.json()", "JSON.parse(req)"], "express.json() parses the body into req.body."),
    Q("Which HTTP status means a new resource was created?", ["201", "200", "204", "301"], "201 Created."),
    Q("Where should API keys and passwords go?", ["Environment variables (.env, not committed)", "Hard-coded in the source", "package.json", "Frontend code"], "Keep secrets out of the code and the repository."),
    Q("What does res.status(404).json({ error }) send?", ["A JSON response with status 404", "A redirect", "An HTML page", "Nothing until next() is called"], "status() sets the code and json() sends the body."),
  ] },
  { key: "sql", label: "SQL", aliases: ["sql", "postgresql", "postgres", "mysql", "sqlite", "prisma", "prismaorm", "databases"], questions: [
    Q("Which clause filters rows before they're grouped?", ["WHERE", "HAVING", "ORDER BY", "GROUP BY"], "WHERE filters rows; HAVING filters groups."),
    Q("What does an INNER JOIN return?", ["Only rows that match in both tables", "Every row of the left table", "Every row of both tables", "Only unmatched rows"], "INNER JOIN keeps matches only."),
    Q("What does a LEFT JOIN keep?", ["Every row of the left table, matched or not", "Only matched rows", "Every row of the right table", "Only rows with NULLs"], "Unmatched left rows get NULLs for the right table's columns."),
    Q("Which statement changes existing rows?", ["UPDATE", "INSERT", "ALTER", "SELECT"], "UPDATE ... SET ... WHERE ..."),
    Q("What does a PRIMARY KEY guarantee?", ["Each row is unique and the key isn't NULL", "Rows are sorted", "Duplicates are allowed", "It points to another table"], "Primary keys identify each row."),
    Q("What does SELECT category, COUNT(*) ... GROUP BY category give?", ["The number of rows in each category", "The total number of rows", "Only distinct categories", "The sum of a column"], "COUNT(*) is computed per group."),
    Q("Which clause filters groups after aggregation?", ["HAVING", "WHERE", "LIMIT", "JOIN"], "e.g. HAVING COUNT(*) > 5."),
    Q("Why use parameterized queries?", ["To prevent SQL injection", "To make queries slower", "To skip indexes", "To avoid transactions"], "User input is sent separately from the SQL text."),
  ] },
  { key: "python", label: "Python", aliases: ["python", "python3", "pythonprogramming", "pandas"], questions: [
    Q("What is len([1, 2, 3])?", ["3", "2", "[3]", "An error"], "len counts the items."),
    Q("Which of these is immutable?", ["tuple", "list", "dict", "set"], "Tuples can't be changed after creation."),
    Q("What does range(3) produce?", ["0, 1, 2", "1, 2, 3", "0, 1, 2, 3", "3"], "range stops before the end value."),
    Q("How do you start a function definition?", ["def add(a, b):", "function add(a, b)", "fn add(a, b)", "def add(a, b) {"], "def, a name, parameters and a colon."),
    Q("What does a dict store?", ["Key–value pairs", "Only numbers in order", "Only strings", "Only functions"], "e.g. {\"name\": \"Lina\"}."),
    Q("What is [x * 2 for x in [1, 2]]?", ["[2, 4]", "[1, 2, 1, 2]", "4", "[2]"], "A list comprehension applies the expression to each item."),
    Q("What is None?", ["Python's value for \"nothing\"", "Zero", "An empty string", "The same as False"], "None is its own type, NoneType."),
    Q("Which keywords handle exceptions?", ["try / except", "try / catch", "begin / rescue", "on error"], "Python uses try/except."),
  ] },
  { key: "uiux", label: "UI/UX Design", aliases: ["uiuxdesign", "uiux", "uxdesign", "uidesign", "ux", "ui", "figma", "uxresearch", "productdesign", "wireframing", "prototyping"], questions: [
    Q("What is a user persona?", ["A fictional profile that represents a group of real users", "The designer's portfolio", "A login screen", "A colour palette"], "Personas keep the team focused on real needs."),
    Q("What are wireframes mainly for?", ["Planning layout and structure before visual detail", "Choosing final colours", "Writing code", "Marketing copy"], "Low-fidelity layouts are quick to change."),
    Q("What is usability testing?", ["Watching real users try tasks with the design", "Checking code for bugs", "A/B testing prices", "Reading analytics only"], "You learn where people actually struggle."),
    Q("What's a comfortable touch target size on mobile?", ["About 44–48 px", "10 px", "20 px", "200 px"], "Apple and Google guidelines recommend roughly 44–48 px."),
    Q("Why keep a clear visual hierarchy?", ["So users notice the most important things first", "To use more colours", "To fill empty space", "To hide the navigation"], "Size, weight and spacing guide attention."),
    Q("What is the WCAG AA minimum contrast for normal text?", ["4.5:1", "1.5:1", "2:1", "10:1"], "Large text can go down to 3:1."),
    Q("What is a user flow?", ["The steps a user takes to complete a goal", "A CSS animation", "A server log", "A brand guide"], "Flows show the path through screens."),
    Q("What is Auto Layout in Figma for?", ["Frames that resize and space their content automatically", "Exporting code", "Adding comments", "Animating prototypes"], "It works like CSS flexbox."),
  ] },
  { key: "git", label: "Git & GitHub", aliases: ["git", "github", "gitgithub", "versioncontrol"], questions: [
    Q("What does git commit do?", ["Saves the staged changes as a snapshot in history", "Uploads to GitHub", "Deletes a branch", "Stages files"], "Commits are local until you push."),
    Q("What does git push do?", ["Sends local commits to a remote repository", "Downloads changes", "Creates a branch", "Undoes a commit"], "Push uploads your commits."),
    Q("What is a branch?", ["A separate line of development", "A backup file", "A remote server", "A release tag"], "Branches let work happen in parallel."),
    Q("What is a pull request?", ["A request to review and merge a branch's changes", "The command that downloads code", "A fork", "A merge conflict"], "Teammates review before merging."),
    Q("What does git pull do?", ["Fetches from the remote and merges (or rebases)", "Pushes and commits", "Clones a repository", "Stashes changes"], "pull = fetch + merge by default."),
    Q("Which file tells git what to ignore?", [".gitignore", ".gitconfig", "README.md", ".env"], "e.g. node_modules and .env go in .gitignore."),
    Q("When does a merge conflict happen?", ["When two branches change the same lines differently", "On every merge", "When a file is new", "When you push"], "Git can't decide which change to keep."),
  ] },
  { key: "htmlcss", label: "HTML & CSS", aliases: ["html", "css", "htmlcss", "html5", "css3", "tailwind", "tailwindcss", "responsivedesign"], questions: [
    Q("Which tag is for the main heading of a page?", ["<h1>", "<head>", "<header>", "<title>"], "<head> and <title> aren't visible headings."),
    Q("With flexbox, what does justify-content: center centre?", ["Items along the main axis", "Items along the cross axis", "Only text", "Only images"], "align-items handles the cross axis."),
    Q("What's the CSS box model order from the inside out?", ["content, padding, border, margin", "margin, border, padding, content", "content, margin, border, padding", "padding, content, border, margin"], "Margin is the outermost layer."),
    Q("Why add alt text to images?", ["For screen readers and when the image doesn't load", "Only for SEO", "To set the image size", "CSS requires it"], "alt describes the image."),
    Q("Which unit is relative to the root font size?", ["rem", "px", "em", "vh"], "em is relative to the parent instead."),
    Q("What is a media query for?", ["Applying styles at certain screen sizes", "Embedding videos", "Loading fonts", "Importing JavaScript"], "e.g. @media (max-width: 640px)."),
    Q("Which selector has the highest specificity?", ["#id", ".class", "p (element)", "* (universal)"], "IDs beat classes, which beat elements."),
  ] },
];

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");
/** "React", "ReactJS", "React.js" → the React bank */
export function bankFor(skill: string) {
  const n = norm(skill);
  return BANKS.find((b) => b.aliases.includes(n) || norm(b.label) === n) ?? null;
}

function shuffle<T>(a: T[]) {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; }
  return x;
}

/** n random questions with shuffled options (the answer index follows the right option) */
export function drawQuestions(bank: SkillBank, n = 5) {
  return shuffle(bank.questions).slice(0, n).map((q) => {
    const order = shuffle(q.options.map((_, i) => i));
    return { q: q.q, options: order.map((i) => q.options[i]), answer: order.indexOf(q.answer), why: q.why };
  });
}
