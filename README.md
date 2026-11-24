# Coderz Academy Assessment Portal

A MERN learning portal with Student and Admin accounts, grouped courses, assessments, revision, daily practice, and an AI-assisted course studio.

## Run locally

Requirements: Node.js 20+ and MongoDB running locally (or a MongoDB connection string).

1. Copy `.env.example` to `.env` and set `MONGODB_URI` if your database is not at the default local URL.
2. Install dependencies with `npm install`.
3. Start the app with `npm run dev`. The server loads the built-in courses from its bundled files, so a fresh database needs no course seed. Keep the Git repository private to protect assessment answer keys. Existing seeded modules take precedence and retain their IDs. Published AI content and built-in modules edited through the admin UI are stored in MongoDB. Set `BUILTIN_CONTENT=mongodb` to run a database-only installation using the legacy seed commands.
4. Start the API and React app with `npm run dev`.
5. Open the Vite URL shown in the terminal (normally `http://localhost:5173`). Use `/admin` to set up the first admin account with the code in `.local/admin-setup-code.txt`, then enroll students from the admin workspace. Students sign in on the main page with roll number and DOB (DDMMYYYY).

Built-in module slugs and question positions determine stable IDs for new installations. Preserve those identifiers when revising the bundled content. Older databases keep their seeded copies by default, so switching on file-backed content alone does not reclaim existing storage.

The API listens on port 5000 by default. Set `VITE_API_URL` in a client `.env` file to point the UI at a different API URL.

## Included in this pilot

- Five ordered Python modules with study notes, learning objectives, worked examples, and practice links.
- A 25-question bank per module, with all 25 questions included in each new multiple-choice attempt; the API selects questions, saves each attempt, and calculates the score.
- An 80% pass threshold, topic-level review, attempt history, retakes, and backend-enforced sequential unlocking.
- Account-based progress protected by server sessions and role authorization. Student registration can keep the previous anonymous progress from the current browser; subsequent logins use the same account progress across devices.
- Expanded study notes and one practical exercise per module.
- Validated answer payloads and atomic submission to prevent double submission.

Admin and Student authentication, an admin dashboard, progress reports, and an AI-assisted draft/review/publish workflow are included. Batch assignment, a final course assessment, email verification, and an email-based password-reset service are not implemented.

## Verification

With local MongoDB running, run `npm test` for API flow, course content, and browser identity checks. Tests create and remove their own uniquely named temporary database; they do not use the app database. Run `npm run build` for the client production build.

Both `http://localhost:5173` and `http://127.0.0.1:5173` are accepted by default. Set `CLIENT_ORIGIN` to a comma-separated list to configure other browser origins.

## Computer Basics

Use the course selector to switch between Python Foundations and Computer Basics. On mobile the selector is in the top bar. Each course keeps its own module progress and attempt history. Course switching is disabled while answering or reviewing a test.

Computer Basics adapts the supplied `1.COMPUTER INTRODUCTION.pdf` into five modules:

1. Introduction & Generations (PDF pages 2?9)
2. Devices & Memory (pages 9?14)
3. Hardware, Software & OS (pages 14?16)
4. Computer Types & Character Codes (pages 17?20)
5. Files & Folders (pages 21?27)

Each module has objectives, study notes, a worked example, a practical task, and 25 questions. Attempts contain 10 randomly selected questions, with an 80% pass mark, answer review, retakes, and sequential unlocking. Each lesson links to the original handbook, served from `client/public/resources/computer-introduction.pdf`.

The adapted notes correct outdated or oversimplified claims about ASCII, generation technologies, file-extension length, and multi-user operating systems. Original PDF content remains unchanged.

`npm run seed:computer` adds only Computer Basics using insert-only upserts; existing Python content, attempts, and question IDs are preserved. The standard seed command also includes Computer Basics for fresh installations.

Direct course link: `http://127.0.0.1:5173/?subject=computer-basics`.

## Notepad Basics

A third course is available in My subjects and the course selector:

1. Getting Started with Notepad
2. Create, Save & Reopen Files
3. Editing & Keyboard Shortcuts
4. Find, Replace & Reading Tools
5. Printing & Practical Checkpoint

Each module includes objectives, original notes, a worked example, a practical task, and 25 questions. 25-question attempts use the same 80% pass threshold, review, retake, and sequential-unlocking rules. Version-dependent tabs, session restoration, and optional Markdown features are described without requiring them for beginner practice. Session recovery is distinguished from explicit file saving.

The course includes links to Microsoft Support and Windows Insider documentation. Practice takes place in the user's Windows Notepad app; the website does not launch or control that app. The final notice is a sample exercise, not a scheduled event.

Use `npm run seed:notepad` to add this course without changing existing content or progress. The main seed command includes it for new installations. Direct link: `http://127.0.0.1:5173/?subject=notepad`.

## Immediate question feedback

Choose an option and click Check answer to see whether it is correct, the correct option, and its explanation. Checked answers are persisted and locked for that attempt. Returning to a question keeps its feedback visible. Check all questions, review, then Finish assessment to save the final score and unlock eligible modules. Retakes start a fresh attempt.

The API exposes `POST /api/attempts/:attemptId/check` with `studentId`, `questionId`, and `selectedIndex`. Feedback is returned only after recording the answer. Repeating the same answer is safe; changing a checked answer is rejected. Final submission also rejects changes to checked answers. Existing whole-attempt clients remain supported.

## Local API reliability

The server dev command runs `node index.js`. This avoids a crash observed in Node 20.11.0 experimental watch mode on Windows (`paths[1]` received null). Restart the API after changing backend files; the Vite client still updates automatically. If modules fail to load, check the API is running on port 5000 and use Try again on the loading error screen.

## MS Word Basics

The fourth course is available under My subjects:

1. Getting Started & Saving Documents
2. Text & Paragraph Formatting
3. Page Layout & Lists
4. Tables & Pictures
5. Proofing, Printing & Final Practice

Each module includes study notes, objectives, an example, a practice task, and 25 questions. 25-question tests use immediate feedback, locked checked answers, an 80% pass threshold, retakes, and sequential unlocking. The final practice project is a sample one-page training notice; practical Word documents are not automatically uploaded or graded.

Lessons reference Microsoft Support pages, linked inside the app. Commands focus on Windows desktop Word, with differences for web, Mac, and installed versions explained. Practise in an available Word app; this portal does not install or control Word.

`npm run seed:word` adds the course with insert-only upserts, preserving other content, attempts, and question IDs. The main seed command also includes Word for new installations.

Direct course link: `http://127.0.0.1:5173/?subject=ms-word`.

## MS Excel Basics

The fifth subject includes five modules: Workbooks, Worksheets & Cells; Data Entry & Formatting; Formulas & Cell References; Functions, Sorting & Filtering; and Charts, Printing & Final Practice. Each has objectives, notes, a worked example, practice, and 25 questions.

25-question attempts include immediate feedback and locked answers, an 80% pass threshold, retakes, and sequential unlocking. Exercises use a fictional supplies workbook with expected amounts 100, 30, and 20 and total 150. Formulas are English examples; localized function names, separators, and platforms may differ. Practical work is completed separately in Excel, not automatically graded by this portal.

Official Microsoft references are linked inside the lessons. Use `npm run seed:excel` to insert the new subject without modifying existing courses, attempts, or question IDs. Fresh installations also receive Excel through the main seed command.

Direct link: `http://127.0.0.1:5173/?subject=ms-excel`.

## C Programming Basics

The sixth subject includes C Basics, Variables & Output; Operators & Conditionals; Loops & Repetition; Functions & Scope; Arrays, Strings & Pointer Basics; and Debugging & Missing Logic. Each module includes objectives, notes, a full C example, practice, and 25 questions.

The course uses standard C11-compatible code and explains array bounds, null-terminated strings, format specifiers, and valid pointer access. It does not assume a fixed int size or a numeric result for undefined behavior. Practical programs run in the learner's own compiler environment; this portal does not execute submitted C code.

Assessments with up to 25 questions include immediate feedback, locked checked answers, 80% passing, retakes, and sequential unlocking. GNU, GCC, and WG14 references are linked in the lessons.

Use `npm run seed:c` to add only C without changing existing content, progress, or question IDs. The main seed command includes it for fresh installations. Direct link: `http://127.0.0.1:5173/?subject=c`.

`npm test` also compiles the seven C worked programs and selected numeric quiz examples when GCC is available. Set `CC` to a GCC-compatible compiler path if needed; this compiler check skips when no compiler is found, while the API and question-bank checks still run.

## C++ Programming and Java Programming

C++ Programming and Java Programming are available as the seventh and eighth subjects, with seven modules and 175 questions each. Both use the existing immediate-answer feedback, locked checked answers, retakes, 80% passing, and sequential module unlocking. Existing course and module display titles no longer contain the word Basics; IDs and existing progress are unchanged.

C++ covers syntax and streams; operators and loops; functions and references; strings, arrays and vectors; and classes and objects. Complete examples target C++17.

Java covers syntax and JVM execution; operators and loops; methods and arrays; strings, collections and exceptions; and classes and constructors. Complete examples target Java 17-compatible syntax with the traditional main method.

Practice is done in a separate compiler or development environment. The portal does not run uploaded code. Microsoft C++ and official Java references are linked within the lessons.

Use `npm run seed:cpp` and `npm run seed:java` to insert the new courses without replacing prior content or attempts. `node server/migrate-titles.js` updates only old module titles and is safe to repeat. Main seeding also includes these courses and the title migration.

Direct links: `http://127.0.0.1:5173/?subject=cpp` and `http://127.0.0.1:5173/?subject=java`.

Compiler checks run when compatible tools are available: GCC for C, g++ for C++17, and javac/java for Java 17 examples. `CXX`, `JAVAC`, and `JAVA` can override their executable paths. A missing tool skips that language's compiler check.

## MySQL

MySQL is the ninth learning subject, with five modules:

1. Databases, Tables & Keys
2. Insert, Update & Delete
3. Select, Filter & Sort
4. Aggregates & Grouped Summaries
5. Joins, Relationships & NULL

Each includes objectives, notes, a worked query, practice, and 25 questions. Assessments with up to 25 questions use immediate feedback, locked answers, 80% passing, retakes, and sequential unlocking.

Lessons reference the official MySQL 8.4 manual. The sample SQL can be opened from the lesson resource link or `client/public/resources/mysql-practice.sql`. Each example creates independent temporary tables; run practice in a disposable session with appropriate permissions. The app remains backed by MongoDB and does not run learner SQL or require MySQL to display lessons.

Use `npm run seed:mysql` to insert the new course without replacing other content or attempts. Main seeding also includes it. Direct link: `http://127.0.0.1:5173/?subject=mysql`.

The portable SQL examples have expected result sets and an optional Python/SQLite cross-check. That check verifies the common SQL example outputs, not MySQL-specific types, constraints, collations, autocommit, or server behavior. Native MySQL execution was not tested on this machine because no MySQL tool/server was available.

## Full Stack Development group

Open Course groups > Full Stack Development, or use http://127.0.0.1:5173/?group=full-stack. The group contains HTML, CSS, JavaScript, React, MySQL, MongoDB, Spring Boot, Express.js, Node.js, and Django. Core Learning keeps the existing courses accessible. My subjects also offers group filters.

Nine new subjects each include five modules, with objectives, notes, contextual code examples, practice tasks, and ten questions per module: 45 new modules and 450 questions. Assessments retain immediate answer feedback, locked checked answers, 80% passing, retakes, and sequential unlocking within each subject. Official learning references are linked in the app. Framework practice takes place in a separate project; the portal does not execute learner code.

MySQL uses the existing subject, lesson IDs, question bank, and assessment history in both groups. It is not duplicated. Run `npm run seed:fullstack` to insert only the nine new subjects without replacing existing content or attempts. The main seed command includes them for fresh installations.

Validation includes complete API assessment flows for all nine subjects, repeat-seed identity checks, MySQL preservation, JavaScript example syntax/output, React JSX compilation, and the client production build. Spring Boot and Django examples have not been run in their framework environments.

## Data Analyst group

Open Course groups > Data Analyst, use the My subjects group filter, or visit http://127.0.0.1:5173/?group=data-analyst.

The group contains MS Excel, MySQL, Python Foundations, Statistics for Data Analysis, Advanced Excel & Power Query, NumPy & Pandas, Data Visualization, Power BI, SQL for Analytics, and Data Analysis Projects. Excel, MySQL, and Python reuse their existing subject/module/question IDs and assessment history across groups.

The seven new subjects each have five modules with objectives, study notes, a worked example, a practice task, and ten questions: 35 new modules and 350 questions. Assessments retain immediate feedback, locked checked answers, 80% passing, retakes, and sequential module unlocking within each subject. The reused courses keep their original question banks.

The project course links a fictional four-order CSV at `client/public/resources/data-analyst-orders.csv`. Expected checks: four unique orders, three customers, revenue 200, North revenue 120, January revenue 150, average order value 50, and one repeat customer within the sample window. The sample is for learning calculations, not broad business conclusions. Practical files are completed outside the portal and are not automatically graded.

Use `npm run seed:data-analyst` to insert only the seven new subjects without replacing existing content or attempts. Fresh-install main seeding includes the group content too. Restart the API after backend changes; the client supports direct group URLs.

Validation covers the complete seven-subject quiz/retake/unlock flow, repeated seeding, existing course and attempt preservation, Python calculations, NumPy/pandas results, noninteractive Matplotlib/Seaborn rendering, and portable analytical SQL result sets using SQLite. Example tests run through `server/analyst-examples.test.js`; library checks skip if the optional Python packages are unavailable. Excel, Power Query, Power BI/DAX, and native MySQL execution were not runtime-tested. Practice requires the relevant external tools; Python library examples require NumPy, pandas, Matplotlib, and Seaborn in the learner's own environment. Official references are linked within each subject.

## Data Science group

Open Course groups > Data Science, use the My subjects filter, or visit http://127.0.0.1:5173/?group=data-science.

The ten subjects are Python Foundations, MySQL, Statistics for Data Analysis, NumPy & Pandas, Data Visualization, Mathematics for Data Science, Data Preparation & Feature Engineering, Machine Learning, Model Evaluation & Tuning, and Data Science Projects. The first five reuse existing lesson IDs, question banks, scores, and attempt history across groups.

The five new subjects contain five modules each with objectives, notes, a worked example, practice, and ten explained questions: 25 new modules and 250 questions. Assessments retain immediate feedback, locked checked answers, 80% passing, retakes, and sequential unlocking within each subject. Topics include linear algebra and derivatives, train-only preparation, encoding and scaling, regression and classification, trees, clustering, PCA, metrics, cross-validation, tuning, error analysis, and reproducible reports.

The project resource at `client/public/resources/data-science-projects.zip` contains three runnable starter scripts (regression, Iris classification, and synthetic clustering), a README, requirements, and a model-card template. Scripts use generated or bundled datasets without network dataset downloads. Run practice in your own Python environment; the portal does not run uploaded code or automatically grade project files. Example requirements vary by lesson: standard Python for basic calculations, scikit-learn for model examples, and NumPy/pandas for applicable examples. The ZIP contains setup instructions and compatible dependency ranges. Record exact versions for reproducibility.

Use `npm run seed:data-science` to insert only the five new subjects without replacing existing courses or attempts. Main seeding also includes them for fresh installations. Restart the API manually after backend changes. Avoid full main reseeding on an existing installation when preserving Python question IDs is required.

Validation includes complete assessment/retake/unlock flows for all five new subjects, repeat-seed identity preservation, unchanged shared-course progress, nine standard Python examples, sixteen scikit-learn examples, training-only transformation checks, project baselines, and starter ZIP consistency. Library tests optionally use `.local/science-tools` when present or the configured Python environment; they skip when required packages are absent. Verified here with scikit-learn 1.7.2, NumPy 2.2.6, and pandas 2.3.3. Teaching dataset results do not establish performance for a real deployment. Official references are linked within subjects.

## Personal revision and daily practice

The course dashboard now includes a personal revision plan and daily practice. Open the dedicated **Revision & practice** navigation item to focus on these features.

Revision uses finished module assessments and checked practice answers for the current browser's learner ID. For each current question it keeps the latest answer, then groups missed questions by subject, module, and topic. Correcting a question in a later assessment or daily session can remove that mistake from the plan. Topics with larger missed fractions are prioritized; the panel shows up to six recommendations with direct links to unlocked lesson notes. Locked modules and stale/deleted question snapshots are excluded. New learners receive an introduction and a link to their first available lesson.

Daily practice saves one set per learner per calendar day in **Asia/Kolkata**, resetting at midnight India time. Selection targets up to three missed questions, fills with questions from previously studied material, and falls back to unlocked lessons in the selected course. If the eligible pool has fewer than five questions, the UI reports the actual number. Questions are unique within a set and shared subjects are not duplicated by group membership. The set persists across refreshes and course changes; use Resume practice to continue, or Refresh plan after a date change or work in another tab.

Checking an answer saves and locks it before revealing correctness, the correct option, and an explanation. Checked answers survive reloads. Finish daily practice becomes available after all answers are checked, saves the result, and refreshes revision recommendations. Completed sets remain available for answer review that day. Practice is stored in a separate collection and never changes module assessment scores, pass status, or sequential unlocking. Existing anonymous browser identity behavior is retained; there is no new login or AI service dependency.

Backend routes: GET `/api/learning-plan`, POST `/api/practice/daily`, GET `/api/practice/:sessionId`, POST `/api/practice/:sessionId/check`, and POST `/api/practice/:sessionId/finish`. All use the existing learner-ID convention. A unique learner/day index prevents duplicate sets under concurrent starts; atomic checks and versioned completion protect saved answers. No course reseeding or existing-content migration is needed.

Validation: `server/learning-coach.test.js` covers India-day boundaries, latest-evidence revision, same-named topics across courses, locked/stale content exclusion, deterministic mixed selection, simultaneous starts/checks/completion, saved resumes, another learner's access, invalid inputs, cold starts, historical sessions, sparse banks, and unchanged assessment records/unlocks. The targeted run with course flow and client identity tests passed 51 checks, and the client production build passed. Live learning-plan, dashboard, and component endpoints were checked. Rendered-browser interaction was not verified.

## Admin and Student accounts; AI course studio

The app now requires an account for courses, assessments, practice, and progress. The main sign-in page is student-only; admin sign-in and first-time setup are available separately at `/admin`, with no admin link or role selector on the student page. Public student registration is disabled. Administrators enroll students, and roles are enforced by the API rather than the browser.

### First admin setup

1. Start the app and open http://127.0.0.1:5173/.
2. Open http://127.0.0.1:5173/admin and choose **Set up the first admin account**.
3. Open `.local/admin-setup-code.txt` on the server computer, copy its code, and enter your own name, email, and password. The password must contain 10?128 characters. There are no default admin credentials.
4. The setup endpoint closes after the first admin is created. An optional `ADMIN_SETUP_CODE` environment variable overrides the local code.

Students sign in using the roll number and date of birth registered by an administrator. DOB passwords use DDMMYYYY (for example, 5 March 2004 is 05032004). Admins continue to use email/password. Existing student accounts can be converted through Edit enrollment without replacing their learning identity or history. Passwords are hashed with salted scrypt. Opaque server sessions use HttpOnly SameSite cookies, expire after seven days, and are revoked on logout. Protected writes require CSRF tokens and permitted browser origins. Client-supplied learner IDs cannot select another account's records. Public self-registration is disabled.


### Create lessons and questions with AI

1. Sign in as Admin and open **AI connection**. Enter an OpenAI API key and a supported model ID (default `gpt-4.1-mini`), then save. Alternatively set `OPENAI_API_KEY` and optional `OPENAI_MODEL` in the server environment or root `.env`. An environment key takes precedence over a saved key.
2. Open **AI course builder** and describe the subject or topic. Choose a new subject and course group, or append modules to an existing subject. Choose 1?5 modules, 10/15/25 questions per module, and a learning level.
3. Generate a draft. Each module includes objectives, notes, a worked example and explanation, a practice task, and multiple-choice questions with four options, one answer key, difficulty, topic, and explanations. Generation uses the OpenAI Responses API with structured output and server validation; only the topic/settings are sent, not student records.
4. Review and edit the draft's lesson fields and questions. Save it or publish it to students. Generated code examples are displayed, not executed or automatically validated. Human review is part of publishing.
5. A published new course appears in its chosen group (or New Courses). Appended modules retain the target subject's prior question IDs and assessment history and follow its sequential unlocking. Existing published banks are viewable under **Courses & questions**; this release adds new modules rather than editing or deleting historical banks.

Drafts are private and persisted while generation runs. An admin can have one generation in flight. Provider failures, refusals, malformed content, and incomplete outputs remain unpublished; no simulated content is substituted. Optimistic versions protect edits, publishing is idempotent, and pending modules stay hidden until a final publication-state switch. Interrupted generation is marked failed on restart; interrupted publication is recovered or rolled back without touching pre-existing modules. Publishing to the same subject is serialized with a database constraint.

**Student progress** lists registered learners, their assessment counts, distinct passed modules, and recent assessment activity. Student accounts cannot access these reports, AI settings, drafts, or publishing APIs.

### Configuration and data preservation

API keys saved through the admin UI are encrypted using AES-256-GCM. The server uses `APP_SECRET`, or a generated `.local/credential-key.txt`; keep that secret stable and backed up with the database. The setup code and encryption key are outside public assets, ignored by Git, and blocked by the Vite filesystem configuration. Root `.env` and optional `server/.env` are loaded by the API entrypoint; existing environment variables take precedence. Use HTTPS in a deployed environment with `NODE_ENV=production` so session cookies are Secure. Local Vite/API requests use the same hostname with credentialed CORS.

No course reseeding or history migration is needed. Existing course, attempt, and daily-practice documents were compared before and after the live restart and remained unchanged. New collections hold users, login sessions, generated-course metadata, drafts, and encrypted AI settings. Email verification and email-based password recovery are not implemented.

Validation: 67 targeted checks passed across the authenticated course/practice regression suite, account/admin suite, and client identity/session tests; the production build passed. Coverage includes role escalation attempts, session identity binding, CSRF/origin checks, logout/expiry, cross-session progress, legacy import uniqueness, encrypted settings, structured-output parsing with a mocked provider, editable drafts, publication visibility/idempotency/rollback, append preservation, concurrency, failures, and restart recovery. Live checks confirm the login app responds with HTTP 200, unauthenticated course/admin requests return 401, and existing private setup/key/server-source paths return 403. Actual paid AI generation was not exercised because no API key is configured; connect one in the admin UI. Rendered-browser interaction was not verified.



## Separate student and admin entry pages

Students use http://127.0.0.1:5173/ for roll-number/DOB sign-in; accounts are registered by the administrator. That page contains no Admin tab, setup link, or admin promotional text. Administrators bookmark http://127.0.0.1:5173/admin for sign-in and first-time setup. A student session visiting `/admin` receives an access message and a link back to learning; its session is not silently replaced. An admin session opening the main entry redirects to `/admin`. Server-side role checks continue to protect every admin API.


## Admin-managed enrollment, course access, and WhatsApp

### Register and support a student

Open `/admin` and choose **Enrollments & progress**. Register a name, unique roll number, date of birth, WhatsApp number including country code, and one or more ready enrollment courses. Confirm messaging consent where applicable. Registration prepares a welcome message containing the roll number, DOB password in DDMMYYYY format, course names, and student-login URL. Use **Open WhatsApp and send** to open the prepared message and press Send yourself. No WhatsApp Business API connection is needed for this selected mode. A prepared/opened message is not recorded as delivered.

Student login has no self-registration or email/password option. Admin login remains at `/admin` with email/password. Roll numbers are trimmed and normalized to uppercase; DOB dates are validated and normalized. DOB passwords are salted-scrypt hashes, and the original DOB is encrypted for administrator-requested credential messages. Student/profile list APIs do not expose DOB or hashes; message logs do not store credential text. Changing a student's roll number or DOB revokes their existing sessions. Editing an existing student preserves the same learning identity and historical results. Older email-based student accounts appear as Needs enrollment until an administrator supplies roll number, DOB, WhatsApp contact, and course assignment.

Progress includes assessment count, distinct passed modules, completed practice sessions, and last activity. Login and learning requests update activity; admin profile edits and prepared messages do not. The default inactivity threshold is seven days and can be adjusted in the report or WhatsApp settings. Filter to inactive students, inspect their results, and prepare a WhatsApp reminder from their row. This release does not run an automatic inactivity-message scheduler.

Before sharing messages, set **Admin > WhatsApp > Student login URL** (or `PUBLIC_APP_URL`) to an address students can actually reach. The local development URL only works on the same computer; use a reachable deployed or academy-network address for real students. The academy marketing website is the source of course information, not automatically the hosted assessment-portal address.

### Customize course subjects and modules

**Enrollment courses** is separate from the reusable subject/question banks. The requested example, Certification in Advanced Python Programming, starts with C, C++, and Python. Select Customize to add Java, remove subjects, or choose particular modules. All modules includes future additions to that subject; Choose specific modules pins the selected module IDs. Students see assigned course names in Course groups and only their permitted subjects. Opening a specific enrollment also scopes the subject/module view to that enrollment, even when another assigned course includes different modules of the same subject.

Access is checked in the API catalog, module reads, attempt creation/check/submission, revision planning, and daily-practice retrieval/check/completion. Hidden material cannot be reached by guessing IDs or reusing an old attempt. Selected modules form their own ordered unlocking path, so a selected module is not blocked by an excluded prerequisite. Removing assignments or archiving courses changes access without deleting lesson banks, grades, or practice history. Restore a course to reinstate its assignment-based access. If today's immutable practice set contains newly removed material, it is hidden and blocked; a fresh set becomes available the next day while assigned lessons remain usable.

### Academy website import

Imported the 27 courses found in the public course data at https://www.coderzacademy.tech/ (canonical https://coderzacademy.tech/). Together with the requested example, the live app has 28 enrollment courses. Nine imported courses are marked Needs subject mapping because their main topic does not yet have a complete matching bank, or no bank is available. These cannot be assigned until an administrator customizes and saves their subject mapping. Use the AI course builder to create additional subject banks when needed; importing course names does not manufacture missing lesson content.

Use Find website courses to preview the current catalog and Import selected courses to add it. HTML structured data and public React course-data literals are supported. JavaScript is parsed as data, never executed. Imports are bounded and use DNS-pinned public-only HTTP requests, with redirect/address checks and size limits. Suggested subject mappings come from course names and syllabus text and should be reviewed. Stable source IDs prevent duplicate imports after an admin renames a course; imports never overwrite custom subject choices or restore archived programs. The example seed similarly preserves later edits, renames, and archiving.

### Messaging configuration

Prepared messages are the configured default, as requested. The optional Cloud API configuration is available for a future connection, using encrypted tokens and administrator-supplied API version, phone ID, language, and approved template names. Template body parameters are enrollment: name, roll, DOB password, login URL, course names; reminder: name, course names, login URL. An accepted API response is not confirmed delivery. No real WhatsApp message was sent during development or verification.

### Verification

81 targeted checks passed across account, enrollment, course/quiz/practice regression, and client identity/session runs; the production build passed. New checks cover DOB normalization, admin-only registration, exact subject/module scoping, multi-enrollment module separation, old-attempt/practice revocation, inactivity, consent, prepared-message handling, mocked provider idempotency, import safety, and preservation of customized/imported courses across re-import or seed runs. Live checks confirm the app/admin pages return 200, public registration returns 403, an unknown roll/DOB login returns 401, the database is connected, and prepared-message mode is selected. Existing module, assessment, and practice records were hash-compared before/after and remain unchanged. Website retrieval/import was verified against the actual academy site. No real-student account or message was created for smoke testing; rendered-browser interactions were not verified.

## Student My progress

The sidebar My progress button opens a dedicated page with completion totals, per-subject module results, best/latest assessment scores, recent assessments, and completed daily practice. Refresh reloads saved results. Passing an assessment counts toward completion; opening a lesson alone does not. Results follow the student's permitted subjects/modules and the currently selected enrollment course. Empty accounts show guidance instead of a blank page. Admin learning preview displays the administrator's own learning activity; use Admin > Enrollments & progress for student reports.

## Development auto-login

Development auto-login is optional and is currently disabled (DEV_AUTO_LOGIN=false in .env). When enabled, Open / for the dedicated development student or /admin for the dedicated development administrator; the development banner links between both views. Student preview uses a separate all-subjects enrollment, and its progress is separate from existing students. Refreshing either entry creates a normal cookie/CSRF session for the corresponding preview role. Sign out shows the regular form until refresh. Set DEV_AUTO_LOGIN=false and restart the API to restore ordinary login. NODE_ENV=production always disables this entry and rejects existing development-account sessions; only loopback API connections qualify. The preview administrator does not count as the first real administrator for setup.

## Updated learning and administration workflows

Students start at Home, then use My courses > Subjects > Modules. Practice, My progress, and Help are dedicated destinations. My courses displays enrollment qualifications; the sidebar selector is labeled Choose subject. Home shows a clear next learning step and course progress. On mobile, Menu opens labeled navigation.

Module assessments save every selection on the server. Open the lesson and choose Resume assessment to restore an unfinished attempt, including checked-answer feedback. Current lesson/assessment destinations are included in the URL for refresh and browser history. Submission ends resumability; results remain in My progress. Access revocations also block saved attempts. These are learning assessments with immediate feedback, not a separate exam mode.

Admin starts at Overview. Students provides search/filter controls, a Student details > Assign courses > Review registration flow, and profiles with Overview, Courses, Results, and Messages. Content studio creates/reviews/publishes subjects; Enrollment courses determines which students receive them. Unsaved-change prompts protect draft/enrollment/course editing. Changing course access or archiving shows the number of assigned students affected.

UI checks: `node --test client/ux-render.test.cjs`. Resume/security checks: `node --test server/assessment-resume.test.js`. These use rendered HTML and isolated MongoDB fixtures respectively; visual browser/mobile interaction still needs a manual pass.

## Batches, assignments, and projects

1. In **Admin > Batches**, create a batch, select registered students, assign ready enrollment courses, and optionally set a trainer and dates. Batch courses add to the students' individual enrollments. Use View progress for completion within those batch courses. Archiving a batch removes its inherited access and retains historical results.
2. In **Admin > Assignments & projects**, choose the batch/course, enter a task and marking criteria, optional subject/module and due date, then Save draft. Review the draft and Publish. Drafts are editable; published work is read-only. New batch members see published work too.
3. Students use **Assignments** to submit text, a project link, or one file up to **1 MB**. Use an HTTP(S) project link for larger work. Late submissions are accepted and labeled. Unsubmitted form content is not autosaved; leaving with edits triggers a warning.
4. Admins open Review submissions, download work, and either grade it with feedback or Request changes. Returned work can be resubmitted; previous revisions, files, and feedback remain available. Practical marks are separate from module assessments. Admin student profiles also show practical results.

Files are private MongoDB records and are served only as authenticated downloads. Source files and archives are never executed. Course/batch removal or assignment archiving prevents student access to the task/files; admins retain the submission record. There is no new trainer login role—trainer name is descriptive batch information. Empty development accounts need a batch membership and published assignment before anything appears in their Assignments page.

Coursework tests: `node --test server/coursework.test.js`. No new file-upload dependency or external storage service is required. Production backups must include the new Batch, Assignment, Submission, and SubmissionFile collections along with the existing database.

## Question-bank quality checks

See QUESTION_AUDIT.md for the full-bank audit and correction counts. server/question-corrections.json contains reviewed prompt/explanation corrections; question-quality.js applies them to each source loader and validates choices, answer indices, explanations, code fences, and known dangling references. Run `node --test server/question-quality.test.js` for the whole bank. Future AI questions must include their own required code/data because assessment order is randomized.

Existing installations can apply `node server/migrations/question-context-audit.js`. This matches exact original prompts and choices, updates only prompt/explanation fields, and refreshes unfinished snapshots. Completed snapshots and scores remain historical. Do not reseed the database to apply wording fixes. Changes made after this audit still need content review; automated checks cannot establish all factual correctness.

## Finding a module test

Students can open Take a test directly from the sidebar, or use Take test/View all tests on Home. Search by subject or module. Ready to take shows unlocked unfinished modules; All module tests also shows passed and locked modules, with an explanation of what unlocks each. Passed tests can be retaken for revision.

Select Take test to open the short test-details page, then Start test now or Resume test. Study lesson first remains available separately. Browsing test details creates no assessment attempt. Module cards and the top of lesson pages also offer direct test actions. Existing enrollment permissions, sequential unlocking, saved answers, grading, and retake rules continue to apply.

## Current sign-in pages

Automatic development login is now off. Students open / and use an administrator-registered roll number and DOB password in DDMMYYYY format. Administrators open /admin and use their existing email/password. Show password is available on both pages. The admin entry is kept off the student page. Existing preview sessions do not grant access while DEV_AUTO_LOGIN=false. The local admin setup code is only for first-account setup, not a login password.

## Choose your own administrator password

Sign in at /admin, then open Account settings (or /admin?tab=account). Enter the current password, choose a different password of 10–128 characters, confirm it, and select Change password. Other sessions for that administrator are signed out; the current session remains active. Student credentials, other admin accounts, course access, and learning history are unchanged. If the current password is forgotten, use Forgot password? on the admin sign-in page with the private owner recovery code.

Verification: `node --test server/password-change.test.js` uses an isolated MongoDB database and does not modify real admin credentials.

## Customize enrollment course modules

In Admin > Enrollment courses, Customize opens a dedicated editor immediately. Every module in each selected subject is listed with a checkbox, even when All modules is active. Unchecking a module switches that subject to a fixed selection; excluded modules stay visible. Choose All modules, including future additions to restore automatic inclusion. Use Browse available subjects to add another bank, or Remove subject to remove its access from this course. Save course customization applies access changes while preserving historical results. Course name and description are expandable while editing; new-course details start open.

## Main course order and subject combinations

Enrollment courses display MS Office first, then C/C++/Python, C/C++/Java, Full Stack, Data Analyst, and Data Science. Other courses follow. Stored display priorities are 1–6 for these courses and 1000 by default for others. Adjust Display order under a course's expandable details to change its position; lower values sort first. Student lists show assigned courses only, in the same relative order.

Customize now provides whole-subject checkboxes at the top. Check C, C++, Python, and Java to include all four in a single course, rather than requiring two separate enrollments. Optional module-level controls remain below. Course customization affects everyone enrolled in that course; create a separate custom course if a combination should apply to only one student. Removing a subject changes access while preserving prior learning records.


## Forgotten admin password

Open /admin and select Forgot password?. Enter the existing admin email, private recovery code, and a new password of 10?128 characters twice. The app resets only that administrator and revokes all their existing sessions; sign in again with the chosen password. Student credentials and learning records are unaffected.

This uses owner-assisted recovery rather than email delivery. The server creates .local/admin-recovery-code.txt at startup; the owner must keep that code private and backed up. It is different from the first-admin setup code. Never commit or publish it. A hosted installation can supply ADMIN_RECOVERY_CODE through its private environment instead. The code is an owner credential, reusable until rotated; rotate it through the hosting environment, or securely replace the local file, if it is disclosed. The API never returns the code. Reset requests are origin-checked and limited to ten per IP per fifteen minutes across email addresses.

Verification: node --test server/password-recovery.test.js server/password-change.test.js server/auth-admin.test.js uses disposable databases and leaves real account passwords unchanged.


## Edit published questions

In Admin > Subjects & questions, open View lessons & questions, expand a module and select Edit question. Edit the topic, difficulty, prompt (including fenced code), four answer choices, correct answer and explanation. Preview the question and select Save question. Cancel discards the draft with confirmation when changed. Leaving the subject or admin tab warns about unsaved edits.

Edits update the live question bank for new assessment/practice sessions. Existing saved assessments, practice sessions, checked answers and submitted results retain their original snapshots and scores. Question and module identities remain unchanged. Conflicting edits return an error; reopen the subject to load its current version before trying again. Published edits live in MongoDB; do not reseed or replace the database to deploy a frontend change.


## Sixth language module: Debugging & Missing Logic

C, C++, Python and Java now each have a sixth module with a worked debugging lesson, practice task and 25 original code questions: 13 missing-logic exercises and 12 bug-repair exercises. Each embeds a complete program and explains the correct replacement. Coverage includes initialization, loop boundaries/progress, conditions, aggregates, digit algorithms, swaps and language-specific string/container/type mistakes. The assessment with up to 25 shuffled questions, immediate feedback, 80% pass mark and module unlocking apply. Module six unlocks after the preceding assigned module is passed. Admins can edit these questions through Subjects & questions.

For an existing installation run npm run add:debugging -w server. This append-only migration creates just the four new modules, retains existing IDs/content/results and does not overwrite later admin edits when repeated. It rejects a conflicting module-six order instead of replacing content. Do not run the full Python seed to apply this update. Courses granting all subject modules automatically include the new module; explicitly pinned module selections remain as configured and can include module six through course customization.

Verification: debugging-modules.test.js repairs each question using its selected option and executes all 100 corrected programs with GCC C11, C++17, Python and Java 17-compatible compilation, matching stated outputs. Its disposable-database migration test also checks preservation and repeatability. The source bank now contains 158 modules and 2375 questions.


## Student tests now include the full 25-question bank

New module assessments select up to 25 unique questions in shuffled order. A 25-question module therefore presents its entire bank, matching the admin view. Modules with fewer available questions use all of them without duplicating content. The pass threshold remains 80%: 20 correct answers out of 25. Daily practice remains separate and unchanged.

Existing saved attempts retain their original question snapshots and count; the test details show the actual saved count and explain when a new test uses more questions. Finish an older saved test, then retake to receive the full set. Submitted results and historical scores are unchanged. No question-bank or student-data migration is needed for this setting.


## My account and session expiry

Select your name/avatar in the student sidebar or top bar, or your name in the admin header, to open My account. It shows your name, role, roll number, registered contact details, active direct/batch courses, batches, last sign-in and exact session expiry, with a Log out button. Passwords, DOB credentials and session secrets are omitted. Student contact/enrollment corrections remain controlled by the administrator.

Sessions expire seven days after sign-in; normal activity does not extend them and there is no inactivity timeout. The server rejects expired sessions even before database cleanup. The UI schedules return to sign-in at expiry and checks again when a sleeping/background tab regains focus or visibility. Manual logout revokes the current server session. Opening/closing My account preserves assessment/editor state; manual logout respects unsaved-edit confirmation and is disabled during a save.


## Student dashboard landing page

Student sign-in opens Dashboard. It summarizes unique assigned module tests, passed/remaining/ready counts, saved tests in progress, average score and overall completion. Remaining includes locked tests; average score uses completed attempts. Shared modules are counted once across overlapping enrollments.

Use Take a test at the top, Resume test for a saved attempt, or the ready-test list for a new test/required retake. Recent scores show individual attempts; Scores by subject expands to show latest/best results per module. Passed status is preserved after a lower retake. Course cards respect their own module selections. Dashboard actions use the student's overall assigned access instead of retaining an unrelated course filter. Daily practice and assignments remain available through shortcuts and keep separate scores. Refresh dashboard reloads current data, and blank/error states provide clear next steps.

The authenticated /api/dashboard endpoint returns only the signed-in user's visible progress and safe test metadata; it excludes question text, answer keys, hidden subjects and other students' attempts. No course mappings or historical records are changed by the dashboard.


## Speedometer completion gauges

Dashboard overall course completion now uses a semicircular gauge, based on passed module tests. Saved-test cards show a separate question-completion gauge. During an assessment, checking each answer advances the dial using checked questions divided by that attempt's actual question count: 1/25 is 4%, 5/25 is 20%, and 25/25 is 100%. Both correct and incorrect checked answers count as completed; merely choosing an option or navigating does not. Saved feedback restores the gauge on resume. At 100%, students still review and submit to save their score. Completion does not change the 80% pass requirement.

Gauges include a numeric percentage, exact counts, accessible progress values and reduced-motion support. They use native SVG and add no chart library or external image dependency.


## Module 7: Syntax & Code Structure

C, C++, Python and Java each now include a separate seventh module containing 25 original syntax-completion questions, objectives, syntax notes, a worked example and a practice task. Each question shows a complete program with one __SYNTAX__ placeholder, four choices and a specific explanation. Coverage includes declarations, literals, assignment/output, conditions, loop headers, functions, arrays/indexing and language-specific pointer/reference/object/collection syntax. Python also includes indentation-related headers, dictionaries, tuples, sets, comprehensions, lambdas and exception handlers.

Module six remains Debugging & Missing Logic with its existing 25 questions. The new module uses all 25 questions per new student attempt and unlocks after module six is passed. Admins can edit its questions through Subjects & questions. The four language subjects now each have seven modules and 175 questions.

For existing installations, npm run add:syntax -w server appends only the four syntax modules. It preflights conflicts and prerequisites, preserves existing IDs, admin edits, grades and course mappings, and skips already-existing syntax modules on repeat. Explicit course module selections remain unchanged; enable module seven in course customization when needed. Do not run a full reseed to apply this content update. The source bank contains 158 modules and 2375 questions.

Validation: syntax-modules.test.js compiles/executes all 100 selected completions and matches their stated output in C11, C++17, Python and Java 17-compatible compilation, and checks append safety/idempotence. Existing question-quality, worked-example and seven-module assessment flow checks also pass.


## Simplified student dashboard

The dashboard now starts with YOUR PROGRESS / Overall course completion and its gauge, followed by a compact passed/remaining/total count. One next-step card prioritizes the latest saved test, otherwise the next available test. Additional saved tests are collapsed under Other saved tests. Resume goes directly to the first unchecked question; a fully checked saved test opens review for submission. New tests retain their test-details screen.

A short Latest results list shows each module once and omits modules already shown in the next-step/saved-test area. Full module scores, course lists, practice and assignments are available from the existing navigation; repeated subject/module grids, course cards and six separate dashboard statistics were removed. The dashboard hides the subject picker to keep overall progress and the next action clear.


## Guided Lesson > Test > Next module flow

The dashboard Continue learning card shows the assigned course, subject and module with a small three-step path. Its primary action follows the student's state: Study lesson for new material, Review lesson after an unsuccessful test, Take/Retake test after opening the lesson, Resume test for unfinished work, and Review & submit for a fully checked saved attempt. A pass recommends the next available lesson in that subject. Lower retakes preserve an earlier passing result. Recent scores include a short next-step hint.

Opening a lesson records a private, server-side LessonActivity visit for that student/module. It persists across sessions/devices and does not mark the module passed, create an assessment, change grades or gate access to existing test routes. After a failed test, the dashboard recommends a fresh lesson review. The authenticated lesson-opened endpoint enforces assigned module access, sequential unlocking and CSRF. The server initializes the activity collection's unique student/module index at startup; no reseed or learning-history migration is required.

Course progression: students pass all selected tests in each subject (80% minimum per test) before the next subject opens. Customize an enrollment course and use Learning order to arrange subjects. Tests within each subject also open sequentially. Existing passing results are retained; independently enrolled courses provide independent learning paths.

WhatsApp without an API: Admin > WhatsApp lets you edit welcome/reminder templates and set the student login URL, app name and optional Play Store listing. Download the helper ZIP there, extract it, load the extracted folder in Chrome extensions (Developer mode > Load unpacked), and refresh the app. Keep one compatible helper enabled. Register students with messaging consent and prepare login details, or use Login details / WhatsApp reminder in Students. Review/edit the draft, open WhatsApp Web, verify the recipient and press Send. The mobile button works without the extension. Opening a draft is not delivery confirmation. See coderz-whatsapp-helper/README.md for existing-CRM compatibility and hosted-origin setup.

MongoDB Atlas storage: built-in module questions are served from project files on fresh installations. Existing seeded modules and edited or generated content can still occupy MongoDB storage. New test/practice history compresses immutable question snapshots automatically, retaining existing inline history compatibility. Admin > Account settings > Database storage shows logical data plus indexes and offers Check older history / Compress old test history. Compression preserves grades, answers, question versions and saved progress. Free Atlas still has a fixed storage limit; uploaded assignment files also count. ATLAS_STORAGE_BUDGET_MB configures the planning meter only. Connect Atlas with MONGODB_URI when ready; do not run full question seeds against existing edited banks. CLI compaction: node server/compact-history.js --dry-run; use --apply only when ready to write verified, lossless compression.

After a passed assessment, a trophy card celebrates module, subject or course completion and offers the next assigned lesson or subject. Course order and module selections control the next step; failed attempts keep their review/retake actions.

Course certificates: Students can open Certificates or use the final course-completion card to preview/download PDF or PNG after every assigned module test in every subject is passed (80% minimum). Certificates use the official academy logo and original authorized signature, without a QR code. A small permanent metadata record preserves the award; files are generated on download and do not fill Atlas with images/PDFs. Existing awards remain accessible after curriculum changes or unenrollment. Signer/version assets are defined in the certificate renderer and award record.

Current Windows local development database: .local/mongo-app-data on H:, port 27019, selected by the private root .env. It is a checksum-verified copy made while the former C: database/service was stopped; the original is preserved. LOCAL_MONGODB_WORKSPACE=true lets server startup launch this local database automatically if needed. Other deployments leave it false; Atlas MONGODB_URI bypasses local startup. C: remains full and should be cleaned up for normal Windows/npm operation. Private database files and the previous environment backup are in .local (Git ignored).
