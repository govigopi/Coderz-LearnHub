# Assessment portal progress

Last resumed: 2026-11-17.

## Current state

- React/Vite client and Express/MongoDB API implement the Python study, quiz, review, score, retake, and sequential module unlocking flow.
- The previously empty assessment database now contains the included five Python modules and 125 questions. No existing attempts were present.
- Fixed lesson assessment labels to show the actual ten-question attempt size, supplied by the API, rather than the 25-question bank size.
- Production client build passes.
- Local UI: http://127.0.0.1:5173; API: http://localhost:5000/api.
- Local runtime logs live in `.local/`, which is ignored.

## History recovered

The saved Coderz Academy history found on this machine concerns a separate project at `H:/Coderz Learning`. No earlier assessment-specific conversation was found. Use this project's README and source as its current specification.

## Remaining scope

The README describes this as a student pilot. Authentication, trainer/admin dashboards, batch assignment, and the final assessment remain unimplemented. Select the next feature explicitly before expanding the pilot.

## Running again

MongoDB must be running. Use the README commands (`npm run dev`). On this session, the npm launcher encountered a Windows permission error, so the installed Node executable was used directly:

```powershell
# API, from the server directory
& 'C:/Program Files/nodejs/node.exe' --watch index.js

# UI, from the project root, in a separate terminal
& 'C:/Program Files/nodejs/node.exe' node_modules/vite/bin/vite.js client --host 127.0.0.1

# Production build, from the project root
& 'C:/Program Files/nodejs/node.exe' node_modules/vite/bin/vite.js build client
```

## Review improvements (2026-11-17)

- Each browser now keeps its own anonymous student ID instead of sharing demo progress. This is browser-local identity, not verified authentication.
- Added answer/identity validation and atomic submission to reject concurrent duplicates.
- Fixed local CORS for both localhost and 127.0.0.1; configured origins may be comma-separated.
- Added an initial-load retry and clearer connection errors.
- Dashboard question counts now match the actual attempt size.
- Corrected the missing Boolean question snippet and added supplementary notes plus a practice task to each module. Applied content updates without regenerating question IDs or changing attempts.
- Added 12 passing automated checks using an isolated temporary MongoDB database and browser storage mocks. Client production build passes.
- Run all checks with `npm test` when MongoDB is running. Node can also run them directly: `node --test server/flow.test.js client/identity.test.mjs`.

## Computer Basics course added

Adapted the supplied 28-page Computer Introduction PDF into five modules and 125 questions. Added course discovery and responsive course selection, course-specific headings and progress, PDF references, practice tasks, and an insert-only Computer Basics seed command. The original PDF is bundled with the client. Python progress is preserved. Automated coverage now includes the complete Computer Basics pass/retake/unlock flow and repeated seed checks.

## Notepad Basics added

Added a third course with five modules and 125 questions, based on Microsoft online documentation and original practice exercises. Added official source links to lessons, a Notepad-specific practice prompt, direct course loading, and an insert-only seed. Extended isolated API coverage to the complete Notepad retake/unlock flow and seed idempotency. Existing courses and attempts are preserved.

## Immediate question feedback added

All courses now offer Check answer on each question. The API records and locks the selected answer before revealing correctness, the correct option, and the explanation. Identical retries are safe; changing a checked answer or overwriting it during final submission is rejected. Concurrent checks and submissions are protected with atomic updates and attempt revision checks. The quiz preserves feedback when navigating questions, requires all ten to be checked before final review, and uses Finish assessment for the final score and module unlocking. Validation: 18 automated checks passed, including locking, repeat requests, concurrent checks, and scoring. Production build passed.

## Module loading restored

The API stopped because Node 20.11.0 experimental watch mode crashed on a Windows file event. Restarted the API without watch mode and changed the server dev command to plain Node to avoid the same failure. Verified the live API returns all five modules for each of Python, Computer Basics, and Notepad, and the client responds with HTTP 200. Restart the API manually after backend changes.

## MS Word Basics added

Added MS Word Basics as the fourth subject, with five modules and 125 questions. Modules cover saving documents, text and paragraph formatting, page layout and lists, tables and pictures, and proofing/printing with a final practice project. Lessons link to Microsoft Support sources and focus on Windows desktop commands while noting platform differences. Existing immediate-feedback behavior is included. The Word-only seed uses insert-only upserts and preserves prior content and attempts. Restarted the API without watch mode so the catalog includes Word. Verified the live catalog, all five modules, first lesson, and direct course URL. Validation: 20 automated checks and the client production build passed.

## MS Excel Basics added

Added MS Excel Basics as the fifth subject with five modules and 125 questions. Modules cover the worksheet grid and saving, entry and formatting, formulas and references, functions with sorting/filtering, and charts/printing with a final practice project. Worked sample amounts are 100, 30, and 20, totaling 150. Official Microsoft references are linked in the lessons. Excel uses the existing immediate-feedback and locking flow, 80% threshold, retakes, and sequential unlocking. The dedicated Excel seed preserves existing courses, attempts, and question IDs. Restarted the API without watch mode. Validation: 23 automated checks and the production build passed, including independent arithmetic checks.

## C Programming Basics added

Added C Programming Basics as the sixth subject with five modules and 125 questions. Topics: C syntax, variables and output; operators and conditionals; loops; functions and scope; arrays, strings, and pointer basics. Examples target standard C11 and include complete programs, practical exercises, and GNU/GCC/WG14 references. Added C-only insert-only seeding and fresh-install seeding. All prior courses and attempts are preserved. Restarted the API without watch mode and verified all five live C modules.

Validation: 25 API/content/browser-identity checks passed and the client production build passed. An additional GCC check compiled the five worked programs and 12 numeric quiz snippets together with -std=c11 -Wall -Wextra -Werror -pedantic, ran them, and matched all expected output (26 checks total). Compiling them together avoids repeated slow Windows compiler starts. No C code execution was added to the web app.

## C++ and Java added; display titles cleaned

Removed Basics from subject display names and module titles. IDs, URLs, question IDs, and student attempts are preserved. Module-title migration changes titles only and is idempotent. Python Foundations retains its name because it did not contain Basics.

Added C++ Programming and Java Programming as subjects seven and eight, each with five modules and 125 questions. Includes notes, objectives, full programs, practice, official references, immediate feedback, locked answers, retakes, 80% passing, and sequential unlocking. C++ targets portable C++17; Java targets Java 17-compatible syntax. Practice code runs outside the web app.

New commands: npm run seed:cpp and npm run seed:java. Main seeding includes both courses and title cleanup. node server/migrate-titles.js changes legacy titles only.

Validation: 31 API/content/browser identity checks passed, including complete flows for both new subjects and title-migration identity preservation. Production build passed. All five C++ programs compiled with strict C++17 warnings and matched output; all five Java programs compiled using --release 17 -Xlint:all -Werror and matched output. Java compiler artifacts use a unique directory under .local because the sandbox denied class-file output in the system temporary directory. Restarted the API without watch mode.

## MySQL subject added

Added MySQL as the ninth subject, with five modules and 125 questions: Databases/Tables/Keys, Insert/Update/Delete, Select/Filter/Sort, Aggregates/Grouping, and Joins/Relationships/NULL. Each has objectives, notes, worked SQL, practice tasks, official MySQL 8.4 references, and the existing immediate-feedback/retake/unlock flow. Added client/public/resources/mysql-practice.sql with session-local temporary table exercises. The assessment app continues to use MongoDB and does not run learner SQL.

Added insert-only npm run seed:mysql and fresh-install seed integration, preserving existing courses and attempts. Restarted the API without watch mode and ensured the frontend is running.

Validation: 34 API/content/browser identity/portable SQL checks passed and the production build passed. Sample result sets were cross-checked using SQLite for their common SQL subset; native MySQL server behavior, types, collation, autocommit, and constraints were not runtime-tested because MySQL tools were not available. Live catalog, five MySQL modules, course URL, and SQL download were checked.

## Full Stack Development group added

Added Course groups navigation and My subjects filters for Core Learning and Full Stack Development. The new group contains HTML, CSS, JavaScript, React, MySQL, MongoDB, Spring Boot, Express.js, Node.js, and Django. MySQL is cross-listed using its existing subject ID, modules, questions, and history; no duplicate course was created. Group URLs support direct loading with ?group=full-stack.

Added nine subjects with five lessons and ten questions per lesson (45 new modules, 450 questions), including notes, objectives, code examples, practice tasks, official references, and the existing immediate-feedback/unlock flow. Added group discovery APIs and insert-only seed:fullstack, also integrated into fresh-install seeding. Seeded the live database and restarted the API without watch mode.

Validation: 38 API/content/browser identity/portable SQL/JavaScript/React checks passed and the client production build passed. Tests complete all nine new assessment flows, confirm repeat seeding preserves question IDs, and confirm existing MySQL documents and progress are unchanged. Live group API lists all ten subjects with five modules each, and the frontend URL responds with HTTP 200. Headless Edge visual smoke testing could not run because its GPU process failed; no rendered-browser verification is claimed. Spring Boot and Django framework execution was not tested.

## Data Analyst group added

Added the approved ten-subject Data Analyst group: MS Excel, MySQL, Python Foundations, Statistics for Data Analysis, Advanced Excel & Power Query, NumPy & Pandas, Data Visualization, Power BI, SQL for Analytics, and Data Analysis Projects. The first three reuse existing subjects and all their lessons, scores, and attempt history. Added group navigation, a DA badge, the My subjects filter, and direct ?group=data-analyst loading.

Added seven subjects with five modules and ten questions each (35 modules, 350 questions), with objectives, notes, worked examples, practice, and official references. Existing instant-feedback, answer locking, 80% passing, retakes, and sequential unlocking apply. Added a downloadable four-order fictional CSV for the project course, with explicitly stated metric definitions and sample limitations. Practical project files are completed outside the app and are not automatically graded.

Added insert-only seed:data-analyst plus fresh-install seed integration. Seeded the running database while comparing all existing module documents and attempts before/after; they remained unchanged. Restarted the API without watch mode and verified the live group contains ten subjects with five modules each. Both the group URL and practice CSV respond with HTTP 200.

Validation: 42 checks passed with no failures or skips, and the production client build passed. New tests cover all seven subject flows, 70% retakes and locked next lessons, immediate correct/incorrect feedback, 80% passes and unlocking, repeat-seed stability, and unchanged shared course progress. Executed eight standard Python examples, five NumPy/pandas examples, five noninteractive chart examples, CSV consistency checks, and five portable SQL result sets using SQLite. Native MySQL, Excel/Power Query, and Power BI/DAX execution were not tested; no rendered-browser verification is claimed.



## Data Science work paused at user request (2026-11-17)

Approved scope: add a Data Science group with ten subjects. Reuse Python Foundations (python), MySQL (mysql), Statistics for Data Analysis (statistics), NumPy & Pandas (numpy-pandas), and Data Visualization (data-visualization), preserving all existing lessons and progress. Add Mathematics for Data Science, Data Preparation & Feature Engineering, Machine Learning, Model Evaluation & Tuning, and Data Science Projects. Each new subject has five modules with ten explained MCQs, notes, objectives, examples, and practice: 25 modules and 250 questions. Existing groups must remain available.

Completed draft content, not yet integrated or tested:
- server/content/science-science-math.json
- server/content/science-feature-engineering.json
- server/content/science-machine-learning.json
- server/content/science-model-evaluation.json
- server/content/science-science-projects.json

Author scripts are .local/author_science_math.py, author_science_features.py, author_science_ml.py, author_science_evaluation.py, and author_science_projects.py, using .local/science_writer.py. JSON question layout is topic, prompt, correct option, three distractors, explanation, matching the analyst loader format. Lessons use standard Python or scikit-learn; feature-pipeline example also uses pandas. Scikit-learn 1.7.2 and dependencies were installed only into .local/science-tools for runtime verification (network escalation approved automatically). Use that folder on PYTHONPATH for example tests and verify pandas/NumPy compatibility. No global dependency changes were made.

Pending when resumed: review content; create data-science loader and insert-only seed; add exactly five new subject metadata entries and a ten-subject data-science group; update client group URL allowlist, DS badge, and shared-progress note; add package seed script and fresh-install seed integration. Build downloadable starter project ZIP from the regression/classification/clustering lesson examples plus requirements and a guide; link it from the project subject. Existing lesson examples are independently runnable and use generated data or bundled Iris, with no dataset download.

Add tests following Data Analyst coverage: seed idempotency and stable question IDs, unchanged existing module/attempt documents, shared course progress, all five new subjects' ten-question feedback/retake/80%-pass/unlock flow, curriculum validation, and actual Python/scikit-learn example outputs. The existing Data Analyst API test asserts groups.length === 3; adding a fourth group requires updating this expectation (prefer comparing configured group IDs). Its catalog count of 25 remains correct before the new science seed test runs; after science seeding expect 30 distinct subjects. Tests use isolated temporary MongoDB databases and drop them afterward.

Then run the affected tests and production build, seed only the new science subjects into the live database with preservation checks, restart the existing plain-Node API on port 5000, verify all ten subjects/five modules via the group API, the frontend direct URL ?group=data-science, and the project ZIP download. Do not rerun the full main seed on the existing database, because the older Python seed replaces question IDs. Update README and this progress log with final evidence and limitations. Earlier headless Edge attempts failed due to GPU process failure; do not claim rendered-browser verification without evidence.

At pause: the running app still contains the completed Core Learning, Full Stack Development, and Data Analyst groups. No Data Science group, seed, or UI integration has been applied; no Data Science content has been seeded. User explicitly requested stopping until tomorrow morning. Resume only when asked.

## Data Science group completed (2026-11-18)

Resumed the saved checkpoint at the user's request. Added the approved ten-subject Data Science group, direct ?group=data-science loading, DS group badge, and My subjects filter. Python Foundations, MySQL, Statistics for Data Analysis, NumPy & Pandas, and Data Visualization reuse all existing lessons and progress. Added Mathematics for Data Science, Data Preparation & Feature Engineering, Machine Learning, Model Evaluation & Tuning, and Data Science Projects: 25 new modules and 250 explained questions, with objectives, notes, examples, practice, immediate feedback, retakes, 80% passing, and sequential unlocking.

Added insert-only seed:data-science, fresh-install seeding, subject metadata and official references. Added data-science-projects.zip with three runnable teaching scripts, requirements, setup guidance, and a model-card template. Projects use generated regression data, bundled Iris, and generated clustering data without network dataset downloads. The portal does not execute uploaded projects or automatically grade their files.

Validation: 46 checks passed with no failures or skips and the production client build passed. Tests completed all five new assessment flows, checked 70% retakes and 80% unlocking with immediate feedback, and verified repeat-seed stability and unchanged existing lesson/attempt records and shared-course progress. Executed all 25 examples (nine standard Python and sixteen scikit-learn), verified preparation uses training-only statistics, compared project baselines, and checked the ZIP against the lesson code. Local test dependencies: scikit-learn 1.7.2, NumPy 2.2.6, pandas 2.3.3. No global Python package changes were required.

Seeded only the new science subjects into the live database, comparing all prior module and attempt documents before/after; they remained unchanged. Restarted the API without watch mode and ensured the frontend is running. Live checks show four course groups, ten Data Science subjects with five modules each, and HTTP 200 for the group page and starter ZIP. No rendered-browser verification is claimed. This completion supersedes the earlier pause checkpoint.

## Personal revision plan and daily practice completed (2026-11-18)

Added a personal revision panel to the dashboard and a dedicated Revision & practice page. Recommendations group the latest known incorrect answers by subject/module/topic, prioritize missed fractions, link to unlocked lesson notes, and update when later answers resolve mistakes. Finished assessments and checked practice answers provide evidence. Locked lessons and stale questions are ignored; cold starts provide a first-lesson action.

Added one persistent daily set per learner/day in Asia/Kolkata (midnight India reset). Mixes up to three missed questions with studied-material review and unlocked selected-course starter questions as needed. A separate PracticeSession model stores immutable question snapshots and checked answers, with a unique studentId/dayKey index. Practice has immediate feedback, locked answers, reload/course-switch resume, finish scoring, and completed-answer review. It does not create or modify assessment attempts or unlock modules. No existing course reseeding was performed.

Added learning-plan and practice APIs, client API helpers, LearningCoach.jsx, dashboard and navigation integration, and responsive styles. API writes use learner filters, atomic checked-answer insertion, and version-protected completion. Unchecked answers are never exposed through public practice responses.

Validation: 51 targeted checks passed with no failures or skips (existing course API flows, browser identity, and new coach tests); the production build passed. Coach coverage includes date boundaries, latest evidence, same-topic separation, locked/stale exclusions, weak/review balance, duplicate prevention, concurrent requests, answer locking, resume, cross-learner denial, invalid/incomplete answers, completion idempotency, cold start, historical sessions, sparse pools, and unchanged course records/progress. Restarted the plain-Node API; live learning-plan returns the India day/timezone and the dashboard/component respond with HTTP 200. No rendered-browser verification is claimed.

## Admin/Student login and AI course studio completed (2026-11-18)

Added Admin and Student sign-in, Student registration, first-admin setup requiring a local code, salted-scrypt passwords, opaque HttpOnly cookie sessions, seven-day expiry, logout, CSRF/origin validation, and API-enforced roles. All learning APIs require a session and bind studentId to the authenticated principal. Optional one-time browser-progress import binds the old random learner ID to a student account without rewriting historical records. Client requests include cookies and CSRF and use account identity; the old browser ID is retained only for legacy registration import.

Added AuthGate, an admin workspace with overview, AI builder, saved drafts, editable module/question previews, publish controls, question-bank viewing, student reports, and AI configuration. The generator uses the documented OpenAI Responses API with strict JSON schema and local validation. Supports 1?5 modules and 10/15/25 questions each, new grouped subjects or appended modules in an existing subject. Drafts contain objectives, notes, examples, practice, and explained answer keys. No provider key is configured yet, so live generation shows a connection step rather than fake content.

Saved AI keys are encrypted with AES-256-GCM using APP_SECRET or .local/credential-key.txt; they are never returned after saving. Added root/server dotenv loading and .env.example settings. The first admin setup code is in .local/admin-setup-code.txt; the user chooses their own email/password in the UI. No production account or credentials were created by the agent. Vite now permits filesystem access only to client assets/dependencies and denies private/server paths, including .local files.

Generated course metadata gates visibility of inserted modules until publication completes. Appending leaves prior banks and progress intact. Added concurrency constraints, versioned saves, idempotent publish, failure cleanup, and restart recovery. One failed test run found a duplicate index name; corrected it and removed only that run's uniquely named test database. Provider integration tests use a controlled mock and do not call a paid API.

Validation: 67 targeted checks passed across the authenticated course/practice regression suite, admin/account suite, and client session tests; production build passed. Covers setup races, registration role isolation, passwords/sessions, CSRF/origin/principal checks, cross-login progress, legacy import, provider formatting/errors, encrypted settings, drafts, validation, publication/rollback/append, reports, generation overlap, and interrupted-job recovery. Restarted API and Vite. Live login app returns 200, anonymous course/admin/me requests return 401, and actual setup-code/encryption-key/server-source filesystem URLs return 403. Existing live modules, assessment attempts, and daily-practice documents were hash-compared before/after and are unchanged. No course reseeding occurred. No live paid AI generation or rendered-browser interaction was verified. User next steps: create first Admin in the UI with the local setup code, then add an OpenAI API key under AI connection.



## Student-only main login; separate admin entry (2026-11-18)

Removed the role selector, Admin tab, setup link, and admin introductory copy from the public student sign-in page. Main `/` now offers only student sign-in and registration. Administrator sign-in and first-time setup live at `/admin` (also accepts `/admin/`), without a link on the student page. Only the admin entry requests setup status. An authenticated student visiting the admin entry receives an access message, a return-to-learning link, and an explicit sign-out option; admin sessions opening the main page redirect to `/admin`. Existing server-side role enforcement is unchanged.

Updated README setup instructions and entry-page documentation. Verification: both client identity/session checks passed; production build passed; live `/`, `/admin`, and `/admin/` return HTTP 200; the admin API still returns 401 without a session. No account, course, question, or progress data changed. Rendered-browser interaction was not verified.


## Admin enrollment, DOB login, scoped courses, and prepared WhatsApp completed (2026-11-18)

User confirmed the academy website as www.coderzacademy.tech and chose prepared WhatsApp messages first. Implemented admin-only student registration with name, normalized unique roll number, DOB, WhatsApp contact/consent, and assigned enrollment courses. Public self-registration now returns 403; student login uses roll + DOB password DDMMYYYY. Admin email/password login remains separate at /admin. DOB is hashed for verification and encrypted for requested credential messages. Editing existing students keeps learning identity/history; roll/DOB changes revoke sessions.

Added Enrollment courses, Enrollments & progress, and WhatsApp admin sections. Enrollment courses select reusable subjects and optionally particular module IDs; students see enrolled course names and allowed material only. Added an optional enrollment context so selecting one course does not show modules granted solely by another enrollment. Enforced access for catalog/module reads, starts, old attempt checks/submission, revision evidence, and stored practice snapshots. Removed material is inaccessible without deleting history; a revoked daily set is blocked until the next daily reset. Archive/restore preserves records. Existing anonymous records are untouched; legacy registered students can be converted via Edit enrollment.

Added activity tracking, a configurable seven-day inactivity filter, results review, and prepared enrollment/reminder messages. Registration produces a WhatsApp link with roll/DOB login details when consent is present; admin presses Send in WhatsApp. Reminders contain no password. Logs store status/kind/identifiers, not credential text. Prepared is not labeled delivered. Optional future Cloud API support uses encrypted tokens, approved-template settings, deduplication, and acceptance/uncertainty statuses; live mode remains link and autoWelcome false. No real messages or student accounts were created by verification.

The academy website is a React SPA. Read its public main bundle as bounded static data (never executing it), locating 27 course records. Added Cheerio 1.0.0 and @babel/parser 7.29.14, both compatible with the current Node runtime. Implemented HTML/structured-data and React literal import, public DNS-pinned fetching, redirect/size checks, stable source IDs, and insert-only imports. Imported all 27 actual course records, plus the requested C/C++/Python certification example: 28 active enrollment courses, nine Needs subject mapping. Those programs cannot be enrolled until their mapping is reviewed/saved. Re-import and startup seeding retain custom names, Java additions, module rules, and archived state. No existing lesson bank was reseeded.

Validation: 81 targeted checks passed across enrollment, auth/admin, course/practice regressions, and client account/context tests; production build passed. Verified selected-only modules, multi-course contexts, direct URL/old-attempt/practice denials, duplicate rolls, DOB resets/session revocation, inactivity accounting, consent, prepared text, mock provider sends/deduplication, safe website parsing, pending mappings, and repeat-import/seed preservation. Live website importer found 27 courses from one page and one public script. Live app/admin pages return 200; self-registration returns 403; unknown roll/DOB login returns 401; health is connected. Imported course counts verified (28, nine pending mapping, one example); messaging mode verified link. Existing module, assessment, and practice documents were hash-compared and are unchanged.

Stopped the old sandbox-launched API with default permissions after an elevated Stop-Process attempt failed; then started the updated API hidden with outbound network access for the confirmed website importer/existing AI integration. No lingering EADDRINUSE error remains. Vite continues serving updated client code with private-file restrictions. README and .env.example updated. Owner next steps: sign in to /admin, customize enrollment courses, register/convert students, and set the public/reachable student login URL under WhatsApp before sharing credentials. No rendered-browser verification was performed.

## My progress page fixed (2026-11-18)

The sidebar previously only attempted to scroll to a dashboard activity element, so clicking it from other screens did nothing. Replaced that action with a dedicated ProgressPage and authenticated GET /api/progress. Added completion totals, expandable subject/module results, latest and best scores, assessment history, completed daily practice, refresh/retry, and explicit empty states. Admin preview explains that student reports are under Enrollments & progress.

The endpoint uses session-bound student identity and current enrollment/module visibility. Hidden modules, other students' attempts, unfinished attempts/practice, and practice sets containing revoked material are excluded. A passed module remains complete after a later failed retake. Responses contain no question banks or answer keys.

Validation: eight targeted progress/client checks passed, including real isolated MongoDB/API fixtures for scope, retakes, completed practice, empty accounts, and authorization. Production client build passed. Restarted the API; health reports connected and startup logs are clean. The live ProgressPage source returns 200; unauthenticated progress requests return 401. Rendered-browser interaction was not verified.

## Development auto-login enabled (2026-11-18)

Added explicitly enabled, loopback-only /api/auth/dev-login for dedicated development student/admin identities. AuthGate automatically enters the matching role at / or /admin and shows links to switch views. Existing students and administrator credentials are untouched. Preview student gets a distinct all-subjects enrollment. Normal cookie sessions, CSRF validation, role authorization, and course scoping remain in use. Disabling the flag or running production rejects both the bypass and previously issued preview sessions. Preview admin does not prevent real first-admin setup. Enabled DEV_AUTO_LOGIN=true locally; example defaults false.

Validation: isolated MongoDB integration test passed for disabled/enabled entry, role validation, dedicated accounts, repeat entry, initial setup, production rejection, and session rejection after disable. Production client build passed.

## UI and workflow refresh (2026-11-19)

Student navigation is now Home, My courses, Practice, My progress, and Help. Courses mean enrolled qualifications; Python and similar banks are subjects, containing modules. Home prioritizes Continue learning, daily practice, enrolled-course completion, and recent results. Subject pages retain the module path and provide course/subject navigation. Removed inactive notification/activity controls and the future-final-assessment placeholder. Help explains login, module unlocking, assessment resume, and how to request academy support. The trainer control now opens Help.

Assessments save each selected answer to MongoDB before showing it as saved. Opening an unfinished module offers Resume assessment; existing checked answers and their feedback are restored, while unchecked answer keys stay private. Refreshing assessment/lesson URLs restores the saved session (resuming from the first unchecked question). Final submission still grades the same immutable question snapshot and uses the existing 80% pass rule. Immediate feedback remains enabled and is labeled as a learning assessment. Saved module assessments and daily practice remain separate. Previously submitted attempts cannot be resumed. Changed/revoked enrollment permissions apply to checkpoints too. A pending request triggers the browser's leave warning; navigation controls are disabled while answers save.

Admin opens Academy overview with readiness and follow-up information, rather than AI creation. Students has name/roll search, enrollment/activity filters, a three-stage registration form, and student profiles with Overview, Courses, Results, and Messages tabs. Mobile student tables become labeled cards. Content studio publishes subjects and directs admins to enrollment mapping; publishing alone does not grant new subjects to all students. Course access changes and archive actions show an affected-student count and preserve history. Draft, enrollment, and course-edit screens warn before losing unsaved work.

Retained purple branding, increased text sizes and contrast, added keyboard focus/skip navigation, replaced the tiny mobile sidebar with a labeled menu, increased control sizes, and respected reduced-motion preferences. No real student registrations, messages, or assessment results were created during this UI refresh. Existing question banks were not reseeded.

Validation: 102 checks passed across assessment resume, course/assessment flows, enrollment, auth/admin, practice, progress, development login, client identity, and five rendered-markup checks. Production build passed. Local API health is connected; student catalog and active-attempt route verified; student/admin pages return 200. No connected browser/document surface was available for visual or interactive browser QA; rendered-markup tests do not replace that verification.

## Batches and practical assignments (2026-11-19)

Admin > Batches creates student groups with trainer name, optional start/end dates, ready enrollment courses, and selected registered students. Members inherit the union of batch courses and individual enrollments. Batch changes are version-checked, and archive/removal immediately removes inherited access without deleting individual enrollments or history. The batch progress report scopes assessment completion to the current batch courses and reports practical submissions/grades separately. Student directory reports, course filters, profile course names, and prepared WhatsApp course names include active batch enrollments.

Admin > Assignments & projects creates an assignment/project draft for one batch/course, optionally one subject/module, with instructions/marking criteria, optional due date, and maximum marks (1–1000). Drafts are private and editable. Publish makes work visible to current members; later-added members also see published work. Published work is read-only; archive stops student visibility/submission/file access, while admins retain submissions. Changing course mappings or archiving its batch/course also removes access.

Student > Assignments supports text, an HTTP(S) project link, and/or one supported file up to 1 MB per revision. Late work is accepted and labeled. Files are stored privately in MongoDB and downloaded as attachments through authenticated routes, never served by Vite or executed. Owner/admin access is checked against saved submission references; students also need current batch/course access. Allowed uploads include PDF/Office documents, text/CSV/source/notebook files, ZIP, and PNG/JPEG. Larger work should use a project link. Student submission forms warn about unsaved work; unsubmitted drafts are not autosaved.

Submitted revisions lock pending review. Admins grade with feedback or request changes; only returned work can be revised. All revisions, old files, marks, and feedback are retained. Version checks reject stale/concurrent updates; duplicate first submissions are blocked by a unique index. Practical marks never pass assessment modules or alter quiz scores. Practical results also appear in admin student profiles. Submission and assignment reading update student activity. Trainer is a descriptive batch field, not a third login role.

Validation: 68 checks passed across coursework/private-file lifecycle, upload validation including the 1 MB boundary, enrollment/course access, assessment resume, progress, admin/auth, development login, client identity, and rendered-markup checks. Production build passed. Live API health is connected; admin batch/coursework and student assignment routes respond successfully; student/admin pages return 200. No real batch, published work, student submission, or WhatsApp send was created during verification. Existing banks were not reseeded. Browser visual/interactive QA remains unverified because no connected browser surface was available.

## Self-contained C quiz questions (2026-11-19)

Rewrote the C loops sum-output question as “What is the output of the following C code?” with the actual lesson program embedded: total starts at zero, the loop adds integers 1 through 5, and printf displays 15. The adjacent question about which values are added also includes the program. Added precise explanations instead of the generic sample-text advice. A reusable QuestionPrompt renders fenced code safely as escaped text in an accessible, scrollable code block for assessments and daily practice. Improved Correct/Selected badge contrast.

Applied the targeted migrations/self-contained-c-loops.js update to the live database: two bank questions and one active assessment snapshot updated. Question IDs, option ordering, answer keys, checked selections, and completed assessment/practice snapshots remain unchanged. Migration is idempotent; no reseeding. Refresh and resume an active test to fetch the corrected prompt.

Validation: isolated MongoDB migration test passed, including unchanged grades/identities/choices, active-session updates, and idempotency. Production client build passed. Notification icon and ST avatar remain placeholders; suggested next work is real assignment/deadline/review notifications and a student profile panel. These controls were reviewed, not implemented in this change.

## Whole-bank question-context audit (2026-11-19)

Checked 2,175 questions in 150 modules across 30 subjects. Corrected 240 questions across 25 subjects with missing code, sample data, worksheet inputs, project briefs, or cross-question context. Updated affected explanations and clarified C++ boolean comparison versus numeric std::cout output. Full details are in QUESTION_AUDIT.md. Corrections are stored in server/question-corrections.json and applied consistently by every static content loader, including Python. Future AI drafts receive stand-alone question instructions and a validation check for known dangling example references.

Added question-quality.js, full-bank structural/context tests, and migrations/question-context-audit.js. The live migration matched and updated all 240 questions with no skips, plus four active-attempt snapshot updates. No reseeding. Before/after hashes prove question IDs, answer choices/keys, completed assessment documents, completed practice, and active selections unchanged. Source and live bank checks report no remaining detected issues. Historical submitted snapshots retain their original wording.

Validation: 41 bank-quality/assessment API checks passed; compiler/runtime/example and auth checks also passed. A test exposed a missing reference pattern in the new guard; the rule was corrected and the affected quality tests passed on rerun. C, C++, Java, JavaScript/JSX, Python Analyst/Science calculations, and portable SQL examples were verified; portable SQL checks use SQLite, not a MySQL server. Production build passed. Restarted the API after confirming no active AI generation jobs, to activate future-generation guardrails. Visual browser QA remains unverified.

## Tests made easy to find (2026-11-20)

Added a dedicated Take a test destination beside Home in student navigation. TestsPage lists only permitted subject/module tests, with name/subject search, ready/all/passed filters, locked-module explanations, and explicit Take test/Retake test actions. Opening a test first loads its details and existing unfinished attempt; it does not create a new attempt. The preparation page places Start test now or Resume test near the top, with Study lesson first as a separate action and clear question count, 80% pass rule, no timer, saved selections, and answer-locking rules.

Home now prioritizes Take test plus Study lesson and offers View all tests even after the active subject is complete. Subject dashboards and module cards show distinct study/test actions; lesson pages have a test shortcut above notes, including on mobile. Moved the full revision coach below the module list to reduce distraction. New screens and quiz questions reset scroll position. Removed the nonfunctional notification control and replaced hard-coded ST avatars with account initials.

Validation: 22 targeted identity, rendered-markup, and assessment-resume checks passed; final production build passed. Browser verification used the agent-browser skill/tool for the first time this session. Home/test-list content and navigation were inspected; a screenshot exposed an overly tall test-list introduction, which was condensed. Browser DOM clicks verified searching/opening the C module and resuming its existing saved attempt into the quiz, without selecting/submitting answers. At 390x844, the Resume test button was visible at y=493–545 and the document did not overflow horizontally. No Vite error overlay was present. Screenshot: .local/test-ready-mobile.png. Native automation click/wait commands were unreliable on this Windows host; a fresh browser session and DOM event dispatch completed the check. App/API are running; no question content or completed grades changed.

## Student and admin sign-in enabled (2026-11-20)

Disabled local development auto-login by setting DEV_AUTO_LOGIN=false and restarting the verified API. Student sign-in remains at / with roll number + DOB password DDMMYYYY. Admin email/password sign-in remains at /admin, without an admin link on the student page. Existing real accounts/passwords are retained; preview sessions are rejected while the development flag is off. Added a Show password checkbox for both roles and used Coderz LearnHub branding and page title. Setup-code fields remain masked. No credentials were reset or exposed.

Validation: 16 authentication/development-login checks passed and production build passed. Live /auth/status reports developmentAutoLogin=false, setupRequired=false; the development bypass route returns 404. Browser inspection confirmed the student sign-in fields, password visibility toggle, branding, and absence of an admin link. Separate admin fields were checked in the browser. Normal accounts continue to use existing credentials; the local setup file is not a sign-in password.

## Admin account password changes (2026-11-20)

Added Admin > Account settings (deep link /admin?tab=account) with current password, new password, confirmation, show/hide, password-manager hints, clear-form action, success/error feedback, and unsaved-change protection. Uses the signed-in admin identity only. POST /api/auth/change-password enforces authentication, admin role, CSRF/origin controls, current-password verification, matching confirmation, a different 10–128-character password, account-bound rate limiting, salted scrypt hashing, and compare-and-set updates for concurrent changes. Other sessions for that account are deleted; the current session remains signed in. No new password is returned, logged, or stored as plaintext.

Validation: seven isolated MongoDB password-change checks passed, covering authorization/CSRF, invalid inputs, current-password checks, hashed storage, session preservation/revocation, old/new login behavior, unrelated-account isolation, and rate-limit identity binding. Twelve rendered-markup checks plus two identity checks and one development-login check passed (22 distinct checks). Production build passed. Restarted API to activate the new route and limiter. No real admin password was changed during development/testing, and all test accounts/databases were isolated. Interactive browser verification of the new account form was not performed.

## Enrollment course Customize fixed (2026-11-20)

Customize previously populated a form below the entire course catalog; selected subjects' module names were hidden until specific-module mode was chosen. Replaced that flow with a dedicated CourseEditor that takes the place of the course list, scrolls/focuses its heading, and lists every module for each selected subject immediately. Module checkboxes remain visible in both all-modules and specific-module modes. Unchecking a module converts that subject to an explicit selection; choosing all modules restores future-module inclusion. Excluded modules remain visible. Empty explicit selections disable saving with an explanation. Subjects can be removed or added from a searchable bank picker. Existing-course name/description fields are in an expandable section so modules get priority. Save/cancel/back and unsaved-change prompts remain in place.

Fixed checkbox sizing across admin enrollment controls (18px, no flex stretching), including Show archived courses from the user's screenshot. No backend access rules, course IDs, question banks, student enrollments, or history were changed by this UI fix.

Validation: 29 rendering/enrollment checks passed, production build passed. Browser verification used the actual EnrollmentManager and CourseEditor with an isolated in-memory API fixture, not real admin credentials or live course writes. Verified Customize replaces the list and displays all four fixture modules; unchecking switches to selected mode; save/reopen retains the exclusion; add/remove subject and restoring all modules work. Mobile 390x844 verification showed no horizontal overflow and 18px checkboxes. Final layout puts module rows before secondary access settings. Live Vite serves the updated CourseEditor and AdminDashboard successfully. Screenshot fixture: .local/course-customize-mobile.png. Temporary QA server/browser were used for this flow; no live course was edited.

## MS-Office course mapping updated (2026-11-20)

At the user's request, the existing MS-Office enrollment course now grants only Computer (computer-basics), Notepad, MS Word, and MS Excel, in that order. Removed Advanced Excel from this course and added Notepad. All modules are included: verified five per subject, 20 total. Existing course identity/name/import metadata and historical results are preserved. The separate Advanced Excel bank and other course mappings are retained. This is a live enrollment mapping change; refresh the admin/student page to load it. No application code or lesson banks changed.

## Preferred course order and whole-subject checkboxes (2026-11-20)

Saved persistent enrollment-course sortOrder: 1 MS-Office, 2 C/C++/Python Programming Course, 3 C/C++/JAVA Programming Course, 4 Full Stack Web Development, 5 Data Analytics program, 6 Data Science Program. All remaining existing courses received default priority 1000 and follow alphabetically; new courses default to 1000. Updated admin enrollment options, enrollment lists, batch course options, and student enrollment groups to use the stored order. Editing a course without an explicit sortOrder preserves its existing priority; the course-details form now supports adjusting it.

CourseEditor now starts with always-visible whole-subject checkboxes (C, C++, Python, Java, and all other available banks), search, inclusion/module counts, and instructions for combining several subjects into one enrollment. Unchecking a subject removes its access/rules from this course; checking a new subject includes all modules. Individual-module customization remains optional below. Selected subject groups respect the course's subject order. The C/C++/Python course now contains exactly those three subjects; removed the imported NumPy/Pandas suggestion from this course. MS Office retains Computer, Notepad, Word, Excel. Other mappings were preserved.

Live data migration verified all six expected course identities before updating. Before/after hashes confirm module banks, assessment/practice documents, and student course-ID assignments unchanged. Course IDs/import metadata/history remain intact. No Java bank was automatically added to every Python student; the UI permits that choice when the admin saves it. A global course edit applies to all students assigned that course; a separate custom course can be used for an individual combination.

Validation: 48 distinct rendering, enrollment, course-order, and coursework checks passed; production build passed. New isolated API tests cover admin selector/student order, legacy edits retaining priority, invalid sort values, a single C/C++/Python/Java enrollment, and whole-subject removal retaining grades. Browser fixture verified adding Java by checkbox, saving all four subject IDs in one course, reopening, and removing Python while retaining Java. No real admin course edits were made by browser testing. Restarted API for the new ordering; health connected and updated editor returns 200.


## Responsive review across all tabs (2026-11-20)

Checked 54 populated admin/student screens and workflow states at each of 320, 390, 768, 1024 and 1366 pixels: 270 browser checks passed without document overflow, escaped visible controls, runtime errors or Vite overlays. Coverage includes every navigation tab, registration steps, student profile tabs, course/module customization, batch progress, assignment editing/review/submission states, AI draft and published question editors, settings, lessons, code questions, per-answer feedback, quiz review/results, daily practice, courses and progress. These are layout/workflow checks, not a claim that every external integration was exercised.

Fixed subject dashboard grid children refusing to shrink on phones, allowed module headings/actions to wrap, and removed the body minimum width that could exceed a narrow viewport with a desktop scrollbar. Wide tables and code retain local scrolling; no global overflow masking. Visually inspected the corrected phone dashboard. QA used a separate disposable database and mocked external providers; no live student/course records were changed and no WhatsApp messages or paid AI requests were sent.

Validation: production build passed; full automated suite passed (2 client tests and 134 server tests). Detailed local browser results: .local/responsive-audit-results.json.

Student and admin sign-in layouts also passed at all five widths (10 additional checks; 280 total). QA browser closed and disposable fixture database/server cleanup requested.


## Admin forgotten-password recovery (2026-11-20)

Added Forgot password? to /admin with a dedicated recovery form: admin email, private owner recovery code, new password and confirmation. A separate recovery code is generated locally at startup (or supplied through ADMIN_RECOVERY_CODE); it is never exposed by the API. Reset validates passwords, rejects student accounts, uses constant-time code comparison, throttles requests across varying emails, hashes the new password, and revokes all sessions for the target admin. Successful recovery returns to sign-in without automatic login. Existing change-password and student login flows are retained. No real account password was reset during development.

Validation: 29 authentication/recovery tests passed in disposable databases; production build passed. Browser checks passed at 320, 390, 768 and 1366 pixels, including client confirmation validation, back navigation and absence of the recovery link on student sign-in. Phone screenshot visually inspected. Running API restarted and health confirmed. This is owner-code recovery; email recovery requires a configured email delivery service.


## Visible subject lesson/question navigation (2026-11-20)

Fixed the admin Subjects & questions action appearing unresponsive because the selected content was appended below the entire subject list. View lessons & questions now opens a dedicated SubjectLibrary detail screen, focuses/scrolls to its subject heading, displays loading/error/retry states, expands the first module, and offers Back to subjects. It displays learning objectives, notes, worked examples, practice tasks, every answer choice and explanation, with QuestionPrompt rendering fenced code. Request cleanup prevents stale responses after returning to the list or changing subjects. Add modules retains its existing builder action. No server data or learning history changed.

Validation: production build passed. All 30 subject buttons opened correct content at both 390 and 1366 pixels (60 checks), with complete answer choices and no page overflow/runtime errors. Browser retry check recovered from a simulated 503. Phone view inspected visually. Verification used a disposable local database and fake admin account.


## Admin published-question editing (2026-11-20)

Added Edit question to each published question in Subjects & questions. Admins can edit topic, difficulty, full prompt/code, four answer choices, correct answer and explanation, preview, save or cancel. Unsaved changes use the app navigation guard. Save feedback and local errors remain next to the question. The authenticated admin-only API validates fields, question quality, duplicate choices/prompts, visibility and IDs; atomic module revision checks reject stale/concurrent writes. Updates retain question/module IDs and affect new sessions only, preserving all existing assessment/practice snapshots and scores. No reseeding or existing-bank migration performed.

Validation: 19 targeted tests passed covering permissions/CSRF/origin, invalid inputs, stale writes, unchanged snapshots/history, new assessment content and the existing question-quality/resume flows. Production build passed. Browser checks at 390 and 1366 pixels verified editing, saving, persisted reload, duplicate-choice errors, cancel and no overflow; phone screenshot visually inspected. Disposable QA database only, with no real question edits. Running API restarted to activate endpoint.


## Module 6: Debugging & Missing Logic (2026-11-20)

Added module six only to C, C++, Python and Java, with 25 original questions per subject (13 missing-logic and 12 bug-repair exercises), objectives, debugging notes, a worked example and practice. Questions embed complete programs and give explicit repairs/explanations, covering common algorithm bugs plus language-specific pointer/string/container/type mistakes. Normal ten-question random assessments, immediate feedback, sequential unlocking and admin editing apply. Source loaders now include six modules per language; total source bank is 154 modules and 2275 questions.

Applied the dedicated append-only migration to the live local DB, inserting four modules and 100 questions. SHA-256 comparisons confirmed every original module/question, assessment, practice session, course mapping and student course assignment remained unchanged. Repeating the migration preserves IDs and admin edits; explicit module selections stay as configured. Local verification report: .local/add-debugging-report.json. No full reseed performed.

Validation: every one of the 100 corrected programs compiled/executed successfully with expected output in C11, C++17, Python and Java 17-compatible compilation. Quality/structure, migration idempotence, authentication, question editing and other regression checks passed. Updated the affected five-module test expectations and reran the complete API/curriculum flow file: 38 checks passed. Browser verification confirmed all four admin banks contain module six with 25 editable questions, and all four student tests unlock after preceding modules, start and show inline code plus answer feedback without page overflow. Inspected phone screenshot. Browser tests used a separate disposable DB; no real student attempts were created.


## Student assessments include all 25 questions (2026-11-20)

Increased the new-assessment selection limit from ten to 25, keeping shuffled order and unique questions. Modules with 25 questions now show the complete bank; smaller banks use their actual available count. Module/test-list metadata follows this limit. Pass mark remains 80% (20/25), and daily practice is unchanged. Existing attempt snapshots and historical results were not migrated. Saved-test details and lesson counts now use the actual pending-attempt count, with a notice explaining older smaller tests and the full-set retake.

Validation: 54 assessment, resume, scoring, unlock and curriculum checks passed in temporary databases, including 19/25 failing at 76%, 20/25 passing at 80%, all 25 unique IDs, answer-key privacy, smaller banks and legacy ten-question resume. Production build passed. Browser verification completed all 25 per-question checks, reviewed 25/25 and submitted successfully at phone width; desktop quiz controls also passed overflow checks. Verified legacy test details and visually inspected phone review. API restarted to activate the setting; no real student test data changed.


## Student entry no longer redirects an existing admin session (2026-11-20)

Removed the AuthGate initialization redirect from / to /admin when the browser already holds an admin cookie. Each entry now accepts only its expected session role: / displays student sign-in for an existing admin session, and /admin displays admin sign-in for an existing student session. A matching session still opens its own workspace. Visiting another entry does not automatically revoke the prior session; submitting that entry's credentials selects the active browser account. Backend role authorization is unchanged.

Validation: production build passed. Disposable-browser regression verified admin cookie -> student entry -> actual student login stays at / with a student API identity; student cookie -> /admin -> actual admin login opens the admin workspace; repeated navigation to / again shows student sign-in without redirecting or revoking the existing session. No live accounts were used. Live development auto-login remains false.


## Clickable account details and automatic session expiry (2026-11-20)

Added AccountProfile to student sidebar/name and top-bar avatar plus the admin header name. A native modal dialog shows the signed-in user's details, active direct/batch courses, batches, contact fields, last sign-in, exact session expiry and logout. It handles loading/retry, keyboard modal focus, close/restore focus, responsive overflow and unsaved-change confirmation on logout. No passwords, encrypted DOB, or session secrets are returned by the authenticated own-profile endpoint. Logout is disabled during a save.

Retained the existing fixed seven-day expiry policy (no inactivity timeout). Login/current-session responses now include expiry metadata, and AuthGate schedules return to sign-in at expiry, checks again on focus/visibility after sleep, and clears cached identity/credentials. Server expiry validation and manual revocation remain authoritative; no existing sessions or user data migrated.

Validation: new own-profile/expiry tests passed, including direct+batch course scoping, anonymous/foreign-account rejection, sensitive-field omission and rejection before TTL cleanup. Existing authentication/password-change checks and both client identity tests passed. Production build passed. Browser verified student/admin dialogs at 320/390/768/1366, focus restoration, both manual logout flows with server-session rejection, and automatic UI expiry via simulated clock advancement. All QA used a disposable DB and fake accounts. API restarted to activate metadata/profile route.


## Student dashboard landing with tests and scores (2026-11-20)

Replaced the student Home view with Dashboard and made explicit student sign-in open it. Added six summary cards (unique total module tests, passed, remaining, ready, saved/in-progress and average score), overall completion, saved-test resume cards, prioritized ready/retake actions, recent individual scores, expandable subject/module latest+best scores, exact per-course progress, and practice/assignment shortcuts. A prominent Take a test action is visible above the metrics, with refresh/retry/empty states. Dashboard-wide actions clear stale course filters before opening tests or detailed progress. Existing deep links still restore saved learning while explicit sign-in returns to Dashboard.

Added authenticated /api/dashboard using the same assigned-content filters as progress. It deduplicates shared modules, preserves passed status after a lower retake, counts saved attempts once per module, excludes locked tests from start actions and respects each course's explicit module rules. No answer keys or other students' data are exposed. Assessment size is shared through assessment-policy.js; the limit remains 25. No database migration or live learning-data edits were performed.

Validation: 19 dashboard/progress/assessment tests passed, including overlapping courses, latest/best scores, latest resumable attempt, lock rules, exact course selections, identity privacy, empty enrollments and 25-question behavior. Final production build passed. Browser verified sign-in from a stale progress URL lands on Dashboard, resume/start/result navigation, layouts at 320/390/768/1024/1366, small-phone test shortcut visibility, and opening a Java test after a different enrollment filter. Phone/desktop screenshots inspected. QA used disposable databases/fake accounts; running API restarted to activate the endpoint.


## Speedometer-style completion gauges (2026-11-20)

Added reusable native-SVG ProgressGauge with semicircular track, animated fill/needle, numeric percentage, exact counts and accessible progress values. Dashboard overall course completion uses passed modules; saved-test cards show checked-question completion. Quiz progress now reflects checked answers instead of question position, advancing after each checked answer regardless of correctness. Selecting an option or navigating does not count. The gauge uses the actual snapshot question count, preserves progress on resume, handles empty totals and supports reduced motion. At 100%, the UI instructs students to review and submit; completion stays separate from score/pass status. No backend logic, question data or grades changed.

Validation: production build passed. Disposable-browser check verified 0% before checking, 4% after an incorrect first answer, 8% after two, no advancement on selection/navigation, saved-dashboard/resume restoration at 8%, and every step through all 25 questions to 100%. Layouts passed at 320/390/768/1366 without overflow or runtime errors. Phone gauge screenshots at 8% and 100% inspected visually. All verification used a disposable QA database and fake accounts.


## Dedicated syntax module seven for four languages (2026-11-20)

Used the user's allowed new-module option: added Syntax & Code Structure as module seven in C, C++, Python and Java. Each has 25 original standalone syntax-completion questions, explanatory answer keys, objectives, syntax notes, a worked example and practice. Coverage includes declarations, strings/chars, punctuation, conditions, loops, function definitions/calls/returns, arrays and language-specific pointer/reference/object/collection constructs. Python adds dictionaries, tuples, sets, comprehensions, lambda/class/exception syntax. Existing module six debugging/missing-logic content is retained. All four subjects now have seven modules and 175 questions; the full source bank has 158 modules and 2375 questions.

Applied the dedicated append-only migration to the live DB after preflight and tests. Inserted four modules and 100 questions; SHA-256 comparisons confirmed all original modules/questions, assessments, practice sessions, course mappings and student course assignments were unchanged. Repeat runs skip existing syntax modules and preserve admin edits; conflicting order seven placement is rejected before insertion. Explicit module rules remain as configured. Local migration verification: .local/add-syntax-report.json. No full reseed performed.

Validation: all 100 completed syntax programs compiled/executed with their stated output under C11/C++17/Python/Java 17-compatible compilation. All 50 targeted syntax, migration, question-quality, worked-example and seven-module assessment-flow checks passed. Disposable-browser verification showed all four admin banks with seven modules and 25 editable syntax questions, then all four student syntax tests unlocked after preceding modules and displayed full code plus immediate feedback without overflow. Phone screenshot inspected. No real student attempts were created.


## Simplified student dashboard UX (2026-11-20)

Moved YOUR PROGRESS / Overall course completion to the first dashboard section, combining its gauge with compact passed/remaining/total counts. Replaced six statistic cards, long ready-test lists, repeated subject/module score grids, course cards and duplicated shortcut cards with one next-step card and a short latest-results list. The next step prioritizes a saved test, then a ready/retake test; other saved tests are collapsed. Recent scores show each module once and exclude tests already shown in the next-step/saved area. Full modules, courses and scores remain in their dedicated navigation sections. Dashboard subject controls/context are hidden to avoid implying a subject filter on overall progress.

Added direct dashboard resume: one click opens the first unchecked question from the existing saved snapshot. A fully checked saved test opens review directly; new tests still use test details. Blank enrollments show assignment guidance and omit an empty results panel. No backend/data changes or removed learning content.

Validation: final production build passed. Disposable-browser checks at 320/390/768/1024/1366 verified progress-first ordering, absence of repeated sections/modules, collapsed secondary saved tests, hidden subject controls, and no overflow/runtime errors. Verified one-click resume restoring question 3 of 25, new-test details, direct review for 25 checked answers, and empty enrollment guidance. Phone and desktop screenshots inspected visually. No real account/student records were changed.


## Guided learning card and next-step feedback (2026-11-20)

Updated the single dashboard Continue learning card to include course/subject/module context and a compact Lesson > Test > Next module indicator. The primary action changes automatically between Study/Review lesson, Take/Retake test, Resume test and Review & submit. Opening lessons records a private, idempotent server-side visit; it never counts as a pass or creates an attempt. After a failed test the recommendation asks for a fresh review; a pass prefers the next lesson in the same subject. Existing passing results survive lower retakes. Latest results include useful next-step guidance, without adding another module list.

Added LessonActivity with a unique student/module index and the authenticated lesson-opened endpoint with own-account, CSRF, assignment and lock checks. Dashboard recommendations use actual visits, scores and pending snapshots, and identify a matching enrolled course respecting module rules. New activity is stored only when a lesson is opened; no existing grades/content/enrollments were migrated. API restarted to activate the endpoint/index.

Validation: 28 learning-flow/dashboard/progress/resume tests passed. Production build passed. Disposable-browser checks covered Study lesson -> persistent lesson record -> Take test across reload, direct resume, 72% review guidance, 88% pass advancing to the next module, direct completed-test review, and responsive layouts at 320/390/768/1024/1366 with no overflow/runtime errors. Phone screenshot visually inspected. All QA used fake accounts and disposable databases.

## Sequential course learning (2026-11-21)

Students now unlock assigned tests in order, then unlock the next subject only after passing every assigned test in the previous subject. For MS Office the sequence is Computer > Notepad > MS Word > MS Excel. The existing 80% pass requirement applies. Explicit module selections are respected, historical passing results survive lower retakes, and independently enrolled courses grant independent paths. Course-specific views enforce their own prerequisites. Locked subjects remain visible with disabled buttons and prerequisite messages; saved future attempts cannot bypass locks. Admin course customization includes Learning order controls to move subjects up/down without removing results.

Validation: full regression completed with 191 server tests passed, one skipped, no failures (client identity checks also passed). Targeted lock/enrollment/assessment tests and production build passed. Disposable browser verification covered locked subject buttons, Computer passes unlocking Notepad while Word/Excel remain locked, and widths 320/390/768/1024/1366 with no overflow/runtime errors. Local API restarted; health reports connected. No real grades or course mappings were changed. QA screenshots/logs are in .local/course-sequence-* and .local/course-lock-*.

## Compact account dropdown (2026-11-21)

Replaced the centered account presentation with a compact dropdown positioned beside the clicked name/avatar, clamped to phone/tablet/desktop viewports. Removed visible role, roll number, last sign-in, expiry and session explanatory text as requested. Kept name/avatar, available contact details, enrolled courses/batches and Log out. Native dialog keyboard focus, Escape, outside-click dismissal and focus restoration remain. Authentication/session expiry policy is unchanged. Production build verified.

## Midnight and Cyan layout (2026-11-21)

Applied the user's selected theme 4 across student and admin interfaces: midnight navy background, layered slate cards, cyan primary controls, pale text and consistent dark forms/dialogs. Converted legacy hardcoded light colors to the dark palette, retained distinct green pass/red error/amber warning states, and kept code examples on dark readable panels. Dashboard now places Continue learning beside Latest results on wide screens and stacks them on phone/tablet widths. Gauges, sidebar selection, sign-in, account dropdown, course locks and admin course controls follow the same theme. Focus rings and native form dark color scheme are included; data/authentication/grades unchanged.

Validation: production build passed. Disposable browser checks passed for student Dashboard/My courses/Take a test/My progress and admin Overview/Students/Enrollment courses/Subjects & questions/Account settings at 320/390/768/1024/1366, plus account dropdown (46 scenes). Additional sign-in, lesson, quiz and checked-answer responsive checks passed. Dashboard desktop/phone and lesson screenshots inspected. QA files: .local/midnight-*. Previous stylesheet backup: .local/styles-before-midnight.css.

## Light/Dark appearance settings (2026-11-21)

Added shared Appearance controls with Light and Dark buttons to the top of the account dropdown under Settings, plus admin Account settings. Choice updates instantly, persists per browser/device using coderz-theme localStorage, and synchronizes across open tabs. Default remains Midnight/Cyan dark. Light mode uses white cards, pale background, dark text and teal accents while preserving the same responsive dashboard layout. Initial HTML applies the saved theme before app rendering; browser color scheme and theme-color follow the selection. Storage-denied browsers still switch for the current page. Authentication/session/student data unchanged.

Validation: production build passed. Disposable browser checks verified both choices, pressed states, local persistence after reload, student dashboard/tests at 320/390/768/1024/1366, account settings, admin settings and mobile layouts with no overflow/runtime errors. Light dashboard/settings screenshots inspected. Logs and screenshots: .local/theme-switch-* and .local/theme-light-* / theme-dark-*.

## Light default (2026-11-21)

Changed initial appearance and unavailable/cleared-storage fallback to Light, including the pre-render HTML theme and browser theme-color. Explicitly saved Dark preferences remain respected; Appearance still switches either way. Production build passed.

## WhatsApp helper and editable admin messages (2026-11-21)

Integrated a compatible local copy of the supplied CRM extension as coderz-whatsapp-helper (2.1.0); original H:\Institute Mangement App files remain untouched. Added exact localhost/127.0.0.1 port 5173 origins alongside the existing CRM origins, preserving PDF flows, manual Send behavior and restricted host access. Public ZIP is available from Admin > WhatsApp. Admin must extract/install or update one Chrome extension copy and refresh the app. Hosted LearnHub origins require explicit allowlisting after deployment.

Admin > WhatsApp now configures app name, student login URL, optional Play Store listing, inactivity threshold and editable welcome/reminder templates. Placeholders personalize student names, roll numbers, DOB login passwords (welcome only), courses, app details, passed-test count and inactivity days. Sample previews and Restore default controls are provided, with unsaved-change protection. Play Store is blank until the user publishes it; the optional download line appears only when configured. Invalid URLs/placeholders and oversized messages are rejected server-side. Existing Business API functionality is retained under Advanced; helper/link mode makes no provider calls.

Registration prepares the welcome draft when selected and consent is recorded. Existing student Login details/WhatsApp reminder actions use the new templates. Drafts are editable per message, with recipient display, live helper status, Copy, Reset, WhatsApp Web (helper tab reuse/direct intended chat) and mobile fallback. Admin reviews the recipient and presses Send in WhatsApp. No manual delivery confirmation is claimed; message logs store metadata without message text/DOB. Source scores and enrollments are unchanged.

Validation: 32 targeted extension/template/enrollment/admin authorization tests passed, including mocked tab reuse, origin rejection, no provider calls in link mode, reminder password exclusion and optional download rendering. Final production build passed. Disposable browser checks verified save/reload templates, sample previews, editable encoded recipient links, helper detection, actual registration welcome values and layouts at 320/390/768/1024/1366 with no overflow/runtime errors. Screenshots inspected. No real WhatsApp links were clicked or messages sent. Local API restarted to activate settings; ZIP download checked against source archive. QA logs/screenshots: .local/whatsapp-*.

## Official Coderz LearnHub branding (2026-11-21)

Replaced dummy c./coderz academy app logos with shared BrandLogo using the academy's supplied computer silhouette and the Coderz LearnHub wordmark. Reconstructed the simple symbol as a scalable SVG; original PNG preserved under public/branding. Official blue/teal is used in Light mode; a white/cyan treatment keeps the same shape readable in Dark mode. Student sidebar/home label, student/admin sign-in, admin header and recovery all use the same component. Browser favicon, application-name metadata, description and mobile touch icon updated. Subject badges and personal avatars retain their separate meanings.

Reusable files: client/public/branding/computer-symbol.svg, coderz-learnhub.svg, coderz-learnhub-dark.svg, coderz-learnhub.png, app-icon-192.png, app-icon-512.png, favicon.svg. SVG/PNG export is code-native vector rendering based on the supplied logo; no generative image model was used.

Validation: final production build passed. Actual shared component and CSS checked in 18 isolated presentation contexts: Light/Dark x login/student-sidebar/admin-header x 320/768/1366 widths, with asset loads and no overflow/runtime errors. Screenshots and exported PNG inspected. Full disposable app fixture could not start: MongoDB reported available disk space 519979008 bytes below its 524288000 minimum. Therefore branding was verified with a read-only static component preview instead; no real student data was changed. Logs: .local/branding-*. Static preview stopped after export.

## Atlas-friendly history and learning milestones (2026-11-21)

Questions stay editable in MongoDB module banks. New assessment and daily-practice question snapshots now use gzip-json-v1 binary storage with an explicit count, preserving immutable question versions and backward-compatible reads of existing inline snapshots. Shared Mongoose middleware hydrates normal/lean/projected queries without persisting a second inline copy. Resumes, answer locks, checks, grades and historical question edits remain intact. Compaction verifies every question snapshot before a conditional update, retains other fields/timestamps and never deletes grades. Admin Account settings > Database storage includes data/index/total usage against a configurable 512 MB planning budget, an 80% warning and preview/apply lossless compression of older history. CLI alternative: node server/compact-history.js --dry-run (default), --apply to write. Existing live history was not automatically migrated. No Atlas connection or cloud data transfer was performed.

Measured source-bank sample: 158 modules, 1315089 bytes of source JSON; representative attempt snapshot BSON payloads reduced from 1162419 to 280507 bytes (76% reduction). This is a snapshot-payload measurement, not a promise of total database savings or unlimited Atlas capacity. Uploaded practical-work files and indexes still consume quota. Atlas Free documentation checked: 0.5 GB / 512 MB total logical data plus indexes; https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/ . Configuring ATLAS_STORAGE_BUDGET_MB only changes the admin planning meter, not Atlas capacity.

Passed test submissions now return an assigned-course completion state: module, all assigned modules in a subject, or entire course. The congratulations/trophy card shows score and progress, and offers Continue to next module / Continue to next subject, Continue later or Back to dashboard. Targets respect course order, module selections, historical passes and server-side locks. Next-subject buttons open the first available lesson directly with correct course context and record its private lesson visit. Failed results retain review/retake flow. A recommendation lookup failure cannot erase the committed grade. Heading focus, reduced-motion support and responsive layouts included.

Validation: 54 targeted storage/resume/full-assessment/practice/course-access/admin checks passed, plus final 3 storage/compaction checks after dependency cleanup. Production build passed. Disposable browser verification submitted fully checked tests through the UI and verified module/subject/course cards, Computer -> next Computer lesson -> Notepad subject transitions, final dashboard action, responsive cards at 320/390/768/1366, admin storage stats and actual old-record compaction preserving score/questions. Trophy/official-logo screenshot inspected after final refinements. QA used a separate mongod on 127.0.0.1:27018 with H:\Coderz Assessment\.local\mongo-storage-qa because the main C: MongoDB disk was below its free-space threshold. No real student grades were created or altered. API restarted to activate code. Logs/screenshots: .local/storage-*, .local/completion-*.

## Guided question feedback and transitions (2026-11-21)

Extracted QuizPage into a shared component and added a gentle checkmark pop for correct answers, supportive learning feedback for incorrect answers, a nearby highlighted Next question button, forward/back question entrance transitions and focus/scroll handling. Explanations remain visible until the learner proceeds. Checked-question counts drive the gauge and question dots. After all questions are checked, a completion message offers Review answers; final assessment submission remains explicit.

Added Test preferences to the student account Settings and quiz Test settings. Auto-next after correct answers is off by default, persists per browser/device and synchronizes UI controls. When enabled, only a newly checked correct answer can advance after a visible five-second countdown. Stay on this question, window blur/hidden tab, navigation and leaving the quiz cancel the timer. Incorrect answers, resumed/revisited answers and final review never auto-advance. New motion is disabled under prefers-reduced-motion.

Validation: real QuizPage browser harness with fake data verified default manual waiting, correct/incorrect feedback, focus on next question, final review, countdown cancellation, timed advance after a correct answer, background cancellation, stored preferences and resumed checked-answer suppression. Responsive checks passed at 320/390/768/1024/1366 and Dark phone mode, with no overflow/runtime errors. Separate Chrome reduced-motion session verified card/icon/button animations are none. No real student records were touched. Final production build passed using direct Vite: node ../node_modules/vite/bin/vite.js build from client. npm's build invocation hit ENOSPC because C: was nearly full (241664 free bytes observed); this is a real local machine capacity issue, separate from Atlas storage. Direct Vite built successfully on H:. Logs/screenshots: .local/quiz-animation-*, .local/quiz-feedback-*, .local/quiz-reduced-motion.log.

## Course completion certificates and local database recovery (2026-11-21)

Added server-validated course completion certificates with the official computer symbol, Coderz Academy / Coderz LearnHub branding and the user's original signature asset reused from the other app (matching CAINT031.png). No QR or Google branding is included. The layout is a clean landscape Certificate of Completion; it does not make the sample's internship/duration claims. Student name, course, subject names, roll number, completion/issue dates, unique certificate ID and Govindarajan J / Head of Institution appear on the certificate. Long names/course titles fit the layout. Dates use Asia/Kolkata.

Students unlock certificates only after submitted passing scores >=80 for every currently assigned module in every subject of an active direct/batch course. Explicit module selections are respected; empty/unmapped/incomplete courses cannot issue. The server derives all recipient/course fields, ignores forged body data, limits list/read/issue to own student awards, and uniquely indexes studentId+courseId and certificateId. Concurrent PDF/PNG requests yield one award. The record snapshots requirement IDs and names, and remains available after later retakes, course edits, archival or unenrollment. No DOB or password is exposed.

Only small certificate metadata/requirements are stored in MongoDB. PDF and PNG are generated on demand in the student's browser using a shared canvas layout; pdf-lib is lazy-loaded for a real one-page landscape A4 PDF. No per-student binary files are stored in Atlas. Available via Certificates navigation, a compact dashboard panel and the final course-completion card. Preview is responsive, theme-independent paper, keyboard accessible and works under React StrictMode. Signature asset: client/public/certificates/govindarajan-signature-v1.png. Renderer: client/src/certificate-renderer.js.

Validation: 12 final certificate/course-lock/storage tests passed. Covered incomplete/empty courses, exact selected modules, direct/batch access, ownership/admin rejection, forged names, concurrent issuance, historical permanence and failed retakes. Browser submitted a real disposable final assessment, generated both files through the real download controls, decoded the PDF as a single landscape A4 page, confirmed one award row, previewed at 320/390/768/1024/1366, and verified Certificates/dashboard entry points. Actual sample PDF ~156 KB and PNG ~307 KB; PNG and UI screenshots visually inspected. No real student certificate was issued. Production build passed. Certificate/storage/helper tests are included in the standard server test script. QA files: .local/certificate-* and .local/course-certificate-sample.*.

Local activation initially failed because C: was full and the Windows MongoDB service was stopped (127.0.0.1:27017 refused connections). Restored this app using a reversible offline copy from C:\Program Files\MongoDB\Server\8.0\data to H:\Coderz Assessment\.local\mongo-app-data. All 886 source files were SHA-256 verified before startup; original database and Windows service configuration unchanged. Root .env was privately backed up to .local/env-before-workspace-mongo, then changed to mongodb://127.0.0.1:27019/coderz_assessment_portal with LOCAL_MONGODB_WORKSPACE=true. Windows development startup now auto-starts this specific local MongoDB on loopback when needed; Atlas/production connections bypass the helper. The active copied database contains the original 4 users, 158 modules and 9 attempts. API health reports connected. Certificate unique indexes were prepared without creating any production awards. H: data remains ignored by Git; C: still needs general housekeeping independently. The disposable QA MongoDB uses port 27018 and is separate from the real app's 27019 database.

## LearnHub-first logo typography and sample certificate (2026-11-21)

Swapped Coderz/LearnHub logo size emphasis globally: default 14/20 px, sidebar/admin 13/19 px, sign-in/recovery 17/26 px. The official symbol and Light/Dark palette are retained. Updated light/dark standalone SVGs and regenerated the PNG wordmark. Certificate header now uses Coderz (27 px) above LearnHub (43 px), plus a small By Coderz Academy issuer line, replacing the former large CODERZ ACADEMY text.

Generated a clearly marked Sample Student / CLH-SAMPLE-2026 MS Office certificate with the real production renderer and original signature, without issuing any database award. Files: .local/coderz-learnhub-certificate-sample.png and .pdf. Sample PNG visually inspected; PDF decoded and verified as one page. Logo computed sizes and no-overflow/runtime errors verified across sign-in/admin/sidebar contexts in Light/Dark at 320/768/1366. Final production build passed, including the refreshed standalone logo PNG. No student data or certificate IDs changed.

## Logo color matches Sign in button (2026-11-21)

Changed the official computer mark and both Coderz/LearnHub wordmark lines to the primary Sign in button color: Light teal #0e7490 and Dark cyan #22d3ee. BrandLogo now uses the same SVG silhouette inline with currentColor, so theme changes update the symbol and text together without color filters. The smaller Coderz / larger LearnHub sizes remain. Updated standalone light/dark SVG logos, the fixed-light paper certificate header, favicon and regenerated logo/app-icon PNGs. The original supplied academy artwork and signature remain untouched.

Validated exact computed logo color against the primary button background across all three brand contexts at 320/768/1366 in Light/Dark. Regenerated and verified the sample certificate PNG/PDF, with no database award created. Final production build passed. Logs: .local/logo-button-color-*. Sample paths remain .local/coderz-learnhub-certificate-sample.png and .pdf.

## Dark pastel green branding (2026-11-21)

Changed only the logo palette to dark pastel/sage green: #527a63 for Light mode and paper/download assets, #8eaf98 for readable Dark mode branding. The official computer silhouette and both wordmark lines share --brand-logo; Coderz remains smaller and LearnHub larger. Buttons retain their existing primary palette. Updated certificate header, standalone SVGs, favicon and regenerated the PNG/app-icon assets and sample certificate. No student data or certificate IDs changed.

Validation: computed logo colors checked in actual shared sign-in/admin/sidebar components in both modes at 390px; retained font hierarchy verified. Sample PNG/PDF regenerated through the production renderer with a one-page PDF check. Final production build passed. QA logs: .local/logo-sage-*.

## Montserrat logo typography (2026-11-21)

Changed the shared Coderz LearnHub wordmark to Montserrat while preserving smaller Coderz / larger LearnHub sizing and pastel green Light/Dark colors. The variable Latin font is self-hosted at client/public/branding/montserrat-latin-variable.woff2 (~38 KB), preloaded from index.html and declared in the app stylesheet. Official Google Fonts OFL license is saved alongside it. Standalone light/dark SVGs embed the font and license so downloads retain the correct face. Certificate rendering waits for Montserrat before drawing the two logo words; other certificate/app typography is unchanged.

Regenerated the standalone PNG logo and sample certificate PDF/PNG. Actual computed font families, loaded font status, color and relative sizes were checked across sign-in/admin/sidebar in Light/Dark at 320/1366. Sample PDF verified as one page; logo PNG visually inspected. Production build passed. No database changes or student certificates issued. QA logs: .local/logo-montserrat-*. Sample files retain .local/coderz-learnhub-certificate-sample.png/.pdf.

## Uppercase CODERZ wordmark (2026-11-21)

Changed visible Coderz logo text to CODERZ in the shared app component, standalone SVGs and certificate header. Montserrat, relative word sizes and green colors are preserved. Regenerated logo PNG and sample certificate PDF/PNG. Actual shared logos were checked for uppercase text in Light/Dark at 320px; font loading, colors and hierarchy passed. Production build passed. No database changes. QA: .local/logo-uppercase-*.

## Official computer loading indicators (2026-11-21)

Added a shared official computer SVG and gentle loading animation for startup, student/admin pages, forms, test actions and certificate preparation. Shared API activity uses a reference counter with cleanup on success/failure; a nonblocking indicator appears after 180ms when no local loader is visible. Certificate preview/download preparation also tracks local rendering work. Light/Dark colors and reduced-motion preferences are respected. No database changes.

Validation: all 5 identity/loading tests passed, including concurrent requests and error cleanup. Browser checks passed for real AuthGate loading/sign-in failure, inline actions, overlapping requests, error recovery and certificate preview preparation. Light/Dark layouts checked at 320, 390, 768, 1024 and 1366px without horizontal overflow or runtime errors. Reduced-motion browser check and final production build passed. QA logs: .local/computer-loader-*. Mock preview used no database.
