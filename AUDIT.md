# LerenGO ELITE engineering audit · 17 December 2026

## 1. Project health

**READY WITH LIMITATIONS** for a single persistent Node host after launch configuration. Local app verified with Node 24.22.0, npm 11.19.1 and installed Chrome. The application runs native JavaScript modules directly. There is no compilation, separate static build or TypeScript project. Nothing was deployed externally.

The HTTP server serves an HTML template and local assets, a JSON API and permission-checked photos. SQLite stores content, inbox submissions, employee credentials and audit rows. Server memory holds sessions and request counters. Public pages load approved content, the administrator manages records, and members submit private profile revisions for review. Three.js renders the intro and scene models. Canvas draws the water layer. Web Audio generates the score.

The inspection covered the first-party source, shared schema and page copy, styles, templates, startup script, manifest, lockfile, assets and license inventory, tests and documentation. Private storage, prior ZIPs, Git internals, generated data and dependency implementations were excluded from source review. The two shipped Three.js files matched local 0.187.0 package files by SHA-256. No real credentials were read into the report or used by the tests.

## 2. Defects and repairs

| Evidence or cause | Change |
| --- | --- |
| Writes could return success for nonexistent or mismatched records | Check IDs, record kinds and affected reviews before success and audit. Reject linked employees marked as samples. |
| Domain rename could partially update related records | Commit the rename, changes to related content and audit together. Test rename, reverse rename, linked deletion protection and cascade. |
| Session checked before asynchronous body read | Recheck revocation and expiry after receipt. Use server-provided remaining time for the UI, including temporary credentials. |
| Malformed JSON and server faults shared an error response | Reject malformed fields and JSON early. Log only the error name or code on internal failures. Added request timeout and method checks. |
| Configuration could break same-origin submissions or place storage under static files | Normalize HTTPS origins with a trailing slash, reject unusable admin credentials and block storage inside public/. Redirect direct index.html requests to the rendered page. |
| Backup could initialize missing data and run startup schema changes | Require an existing database and snapshot before initialization. Restore tested in separate storage. |
| Impossible calendar dates, inconsistent event order, invalid settings email or credential-bearing links could pass | Validate on the server and share rules with forms. Correct the archived event seed for fresh previews. |
| Login fields trimmed passwords and review notes had inconsistent limits | Preserve password input and support 5,000-character review notes. |
| Management fetch failures appeared as logouts and overlapping tab requests could paint stale screens | Handle network errors separately, ignore stale loads, prevent repeated account operations and show export and logout errors. |
| Mobile home overflow of 78 px at 390 px viewport | Contain the enlarged WebGL canvas within its launch section. Let long content wrap. Rechecked widths. |
| Broken remote portraits, stale expanded results, drag swallowing later clicks and unused gallery observers | Fall back to initials, reset filter state, clear drag suppression and disconnect observers when filtering. |
| Intro timeout could interrupt replay. The intro kept rendering while paused. | Clear fallback timer after initialization and honor the pause state. |
| Full photo data and unrelated content were processed on public reads and submissions | Filter private records in SQL, substitute permission-checked image paths in the public query and fetch settings directly on submission. Use maps for admin lookups. |
| Old cached modules could mix with updated code | Refresh entry versions and require JS and CSS revalidation. |
| Test port conflicts and incomplete coverage | Allocate loopback ports dynamically and add isolated production and browser suites. |

## 3. Feature verification inventory

| Feature | Verified scope |
| --- | --- |
| Home and navigation | Chrome visited all 14 routes, checked rendered internal anchor targets, mobile menu and Escape. Desktop hero, intro skip and replay, jump link, motion controls, model and card spin actions, water canvas activation and music toggles exercised. |
| About, domains and opportunities | Domain-to-event navigation, dropdowns, deadline, empty result, search, reset, event modal, close, gallery arrows, keyboard, drag and expanded view. |
| Our Team | Search, published card, details, photo decode, star display, awards and WhatsApp destination. No external message sent. |
| Achievements, Projects, News and Participation | Page or private tab access, API CRUD, publication gates and internal-only visibility. News creation and deletion via dashboard. |
| Organisers, contact, policies and joining | Invitation subject prefill, invalid and valid form submission, required fields, consent, honeypot and application open/closed behavior. |
| Admin | Login, tabs, record search, page copy editing and public reflection, review, JSON download, issue ID, disable and enable in Chrome. Reset, invalidation, duplicate prevention, exports and logout in API suite. |
| Member | Temporary credential activation, personal login, PNG/JPEG browser conversion, remove, edit, pending review, publication, private photo denial, unauthorized role and rating changes, disabled access and reset. |
| Settings, domains and page copy | Schema validation and real create/read/update/delete for every content kind against temporary production storage. Domain references, settings and approved visibility checked. |
| Infrastructure | HTTPS-origin rules, secure cookie attributes, robots and sitemap routes, invalid submissions, rate limit, database integrity, foreign keys, backup restore and session isolation. |

## 4. Test results

- PASS — npm run lint using ESLint recommended rules for first-party JavaScript and test modules.
- PASS — npm test running test.mjs and qa/production.mjs. Real database, HTTP, password hashing, schema checks and restore. No mocked service responses.
- PASS — node qa/browser.mjs using Playwright Core and installed Chrome. All routes at 390 px, additional home, team and join checks at 320, 768, 1024 and 1440 px. Desktop motion journey at 1366 × 840. Chrome logged expected 403s for anonymous protected session probes. No unexpected page exceptions or server errors reported on the final run.
- PASS — npm audit for the application, separate QA lockfile and isolated three@0.187.0 manifest reported zero known advisories. Root npm ls also found leftover extraneous authoring tools. They are outside the application dependency graph and were left intact.
- PASS — restarted local server returned HTTP 200 for home, admin, member, site API, versioned app.js, team, opportunities and join.
- Not applicable — independent production build and static type checker. Production-mode startup and behavior were tested over loopback with a test HTTPS origin. TLS termination itself was not tested.

## 5. Changed files

| Files | Purpose |
| --- | --- |
| server.mjs | HTTP, config, authentication, validation, SQLite, backup and public data handling |
| seed.mjs | Fix new preview event date |
| public/schema.js, public/ui.js | Shared checks, notes and password handling, API errors |
| public/portal.js | Request ordering, session timing, lookups and dashboard errors |
| public/app.js, public/index.html | Photo fallback, navigation, filtered results, application gating, retry and versioning |
| public/experience.css, public/experience.js, public/intro.js | Mobile layout, animation lifecycle, gallery and input cleanup |
| package.json, test.mjs | Repeatable commands and isolated tests |
| qa/fixture.mjs, qa/production.mjs, qa/browser.mjs | Server fixture, production checks and browser journeys |
| qa/package.json, qa/package-lock.json, qa/eslint.config.mjs | Pinned test-only tools and lint configuration |
| .gitignore, README.md, AUDIT.md | Private files, operations guide and this report |

## 6. Remaining issues and verification limits

- Use one persistent Node process behind HTTPS. Configure SITE_URL, ADMIN_PASSWORD, private DATA_DIR and trusted proxy IP forwarding. Sessions and rate counters reset on restart. Plain serverless deployment needs shared durable data and session infrastructure.
- Existing preview data was not migrated. Old archived sample dates may require correction when edited. Previously exported ZIP files are historical. Use the current workspace.
- External destinations, WhatsApp delivery, public DNS, TLS, MFA, retention operations and off-host backups were not verified. Email delivery and external identity providers are not implemented integrations.
- Chrome automation exercises representative journeys and does not establish visual quality for every animation frame, actual audio output, physical touch devices, every individual control permutation, Safari or Firefox. No sustained concurrency benchmark, full one-hour or 24-hour wait, independent penetration test or full image decoder audit was performed.
- Synchronous SQLite and password hashing, and full admin datasets including portraits, limit scalability. Monitor latency and memory under expected load. Use a separate production database with approved content and policies.

## 7. Verdict

**READY WITH LIMITATIONS** for local review and single-host staging. Public launch remains conditional on deployment configuration, approval of content and a live HTTPS smoke test.
