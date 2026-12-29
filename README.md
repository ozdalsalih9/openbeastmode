# Open Beast Mode

## Build and verify

With Node.js 22 or later, run `npm ci` and `npm test`. The tests exercise the workout planner, build the static site, then check links, unique metadata, language clusters, structured data, and the sitemap. Run `npm run build` for a build alone.

Serve the contents of **dist/** at the origin root. The files in public/ are source templates. The Caddyfile serves the production build from /srv/openbeastmode and proxies the coach, counter, account and optional reminder endpoints. After deployment run `node tests/seo.cjs --live` against https://openbeastmode.com.

## Quick workouts and favorites

Use the star on a movement card or its video guide. The favorites filter (`/#favorites`) uses a local guest list or the signed-in account across languages and devices. Quick workout (`/#quick`) lets guests and members choose up to ten movements, preview technique, reorder intervals, and set work time, recovery and rounds. The estimate includes a five-second countdown, both sides where applicable and no final rest. Leaving the tab pauses the timer.

The editor keeps the current selection locally and shows the last five routines. Finishing at least one interval and reaching the summary adds the workout to the calendar, weekly totals, streaks and active-time chart. This does not advance the strength plan or create rep or weight records. Hiding recent workouts does not delete calendar entries. Delete an individual run on its calendar day.

The encrypted collections table is independent of the plan snapshot and its downloadable backup. The account service creates it at startup. Per-account changes are queued locally until the service acknowledges them. Each run is keyed by its completion timestamp and keeps its local calendar date. Previous member-specific runs import on first use. Guest workouts and the old shared favorites list can be moved from the dashboard using Save to account. Guest copies are removed after successful sync. Account deletion also deletes the collection.
 If browser storage is blocked the choices last only on the current page. Screen wake lock is opt-in for each live strength, cardio or quick workout on supported devices. Pausing or exiting releases the lock.

## Beast Challenges and Muscle Analytics

The free `/#challenges` section and `/#muscles` progress view use the same language prefix as the planner. The copy for all 20 languages is in `scripts/beast-copy.json`. Guests can participate without a plan. A paused session stays in that browser, scoped to the guest or current account. Confirmed sessions use the collection sync and calendar, and never advance the four-week plan. The calendar delete action also removes the session's challenge credit.

The adult programs alternate two sessions per level. Project Titan, Iron Core and Zero Equipment target 36, 12 and 24 sessions respectively. Day counts are approximate. The push-up challenge adds the logged reps of the prescribed push-up variation across sessions. The engine requires a full intervening day and allows at most three challenge sessions per rolling seven days across all routes. It cannot detect outside training. Use these sessions in place of overlapping work.

Progression in `public/beast-engine.js` uses recorded reps, hold time, load, units and set difficulty. Repeated success at the top of a loaded range prompts a small increase. Hard sessions, long breaks, lighter weeks and the user's readiness can lower volume. The schedules are site-specific design choices informed by the references linked in the preview, including [ACSM's resistance training review](https://pubmed.ncbi.nlm.nih.gov/41843416/).

Analytics separates direct sets, assisting sets and timed quick-work intervals over 7, 28 or 90 local calendar days. The change column compares direct sets with the preceding equal period. Performance trends compare daily bests for the same exercise at the same recorded resistance. These data describe recorded training volume and performance.

Run `node tests/beast.cjs` for program simulations and measurement checks. Run `python -m unittest discover -s tests -p test_members.py` with the account dependencies installed to verify collection validation and account isolation.

### Challenge badges and Instagram Stories

The medal shelf in `/#challenges` reads confirmed guest or account trials. The lion, helmet, phoenix and fist correspond to the four routes in order. Completing the target lights the medal, including for pre-existing records. Removing a session can take a challenge below its goal and lock its badge again. Draft sessions have no effect.

After the first recorded session, tap the medal for an individual story or use the share button below the shelf for the whole collection. The 1080 × 1920 PNG is composed locally from the challenge codes, scores, goals, percentages and completion flags. Users can save a file or choose a destination on devices with file sharing. The image contains no account identifiers or profile data.

### Friend challenges and worldwide rankings

Open `/#friends` or `/#leaderboard` in any of the supported languages. Guests can read the top 50. Sign in to participate. The private link opens a confirmation screen. Anyone with the link can accept once within seven days. The server serializes acceptance and clears the invitation token. Either person can end the comparison. This preserves their training logs. Each account can have up to 20 pending or active matches.

Each account can issue three new invitations in a rolling 24 hours. An unused invitation for the same route is reused. Ending or accepting a challenge does not refund a slot. The server records issuance times in the same SQLite transaction as the invitation.

Both participants see aliases and cumulative progress towards the chosen target, including older sessions. Pending invitations do not expose workout progress to recipients. The open panel checks for changes every five seconds while visible and supports manual refresh. The worldwide ranking uses a separate random alias and requires explicit opt-in. Each route adds its whole percentage of completion, capped at 100 points. Tied scores share a rank. Participants outside the first 50 see their own position too. Results are self-reported.

Select Live duel on an accepted match to share session state with that opponent. The preview still requires the normal readiness check. During the workout, the browser sends the set count, set goal and work, rest, paused or done state on changes and every 2.5 seconds while visible. Live counters expire after 15 seconds without a heartbeat. They reside in the single Waitress process and have no effect on scores. A multi-process deployment would need a shared ephemeral store. The ordinary workout action keeps live sharing off.

The membership API creates the duel and ranking tables at startup. Collection writes and deletes refresh the corresponding scores in the same transaction. Opting out removes the public row. Deleting an account cascades to invitations, comparisons and ranking entries. Run the membership tests against a temporary database to check access, invitation expiry, private progress, ties and removal.

## Optional accounts

[Open the dashboard](https://openbeastmode.com/#dashboard) to see the next session, weekly activity, records, streak and six-week chart. Guests can use the planner, dashboard, local saves and backup files without signing in. No account request runs on a guest visit. Registration shows the number of workouts to transfer. It submits a validated snapshot of the guest profile, plan, workout history and any saved live draft with the registration. The browser removes the old guest save only after success and only if unchanged. A different browser's guest history stays separate on sign-in. Use Add workouts to copy missing entries into the account.

Usernames are 3 to 24 ASCII letters, numbers and underscores, starting with a letter or digit. Passwords are 10 to 128 characters after NFC normalization. Store the one-time recovery code separately. There is no email reset. Resetting or changing a password invalidates all prior sessions and replaces the code. Sign out on shared devices. Account settings also support permanent deletion with username and password confirmation.

The browser keeps the active member's local cache separate by account ID. A revision check protects against overwriting a newer server save. If both devices made edits, choose which plan to continue. Missing sessions are merged by workout ID if both saves exist. Local changes that could not sync can resume on the next sign-in to the same account in this browser. A server snapshot is limited to 4 MiB. Export a backup before clearing site data. Only the selected account or guest save is used by the calendar, charts, timer and backup tools.

### Self-hosting the account service

- Run `python -m unittest discover -s tests -p test_members.py` with Python 3.12 and the cryptography package. The tests use disposable SQLite databases. The static site still supports guest training without this backend.
- On Ubuntu, provide the system python3-cryptography package. Put members.py in /srv/obm-members and Waitress 3.0.2 in /srv/obm-members/vendor/waitress with its license. Keep the Python service and private database outside the document root.
- On the first installation only, create a root-only /etc/obm-members/workouts.key containing 32 random bytes. Never replace a key while its database is in use. Install obm-members.service under /etc/systemd/system, reload systemd and start it. The service listens on 127.0.0.1 port 9188. Use the Caddyfile proxy with TLS. Its origin must match SITE in members.py. Requests require an exact origin and a custom header.
- The service stores salted scrypt password hashes, hashed session tokens and recovery codes, and AES-GCM encrypted training snapshots. Usernames, revision numbers and timestamps are plain database metadata. The server holds the decryption key. Browser caches and exported files are not encrypted by the application.
- A restorable service backup requires a consistent SQLite backup of /var/lib/obm-members/members.sqlite3 and the matching key stored separately. Use SQLite's backup API for a running service. Do not put either file in the web root or version control. Invalidate old sessions when restoring a backup.

## Exercise engine and demos

New plans use version 4 in public/plan.js. The selected region controls which movement families are protected and receive extra sets. The weekly number counts direct working sets only. Mixed core work combines curl variations with bracing. Stability excludes those curls and the hollow hold, including from swaps. Hardcore is a separate intensity setting for regular and advanced adults aged 18–64 who report normal or fresh recovery. It can add sets, raise the low end of a rep range or change exercise difficulty. The time limit can leave room for fewer accessories.

The programming principles follow the [2026 ACSM position stand](https://pubmed.ncbi.nlm.nih.gov/41843416/). Movement selection and cues draw on the [ACE exercise library](https://www.acefitness.org/resources/everyone/exercise-library/) and [Mayo Clinic core exercises](https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/core-strength/art-20546851). Session limits, intensity eligibility and exact prescriptions are product choices. The illustrations are generated by the project.

Existing saved plans retain their original exercises until rebuilt. Adult generated sessions budget five minutes to warm up, 30 seconds per setup, the midpoint of each repetition range, both sides and the prescribed rest between sets. The times are estimates. Manual routines retain the entered sets and targets.

The current workout can use a final set recorded for each movement. The planner matches past entries by exercise ID and keeps the target within its prescribed range. Rep counts and loads stay on the device. The optional coach request uses a workout summary, the selected effort and a performance category for the first movement.

Each movement needs a matching MP4 and WebP file in public/form. The files are included in the static build. The Python renderer runs offline and is only needed to regenerate the media. With Python 3.13, a working OpenGL 3.3 context, NumPy, ModernGL, PyAV and OpenCV installed, run `python scripts/motion.py` from this folder. To render individual clips, pass their IDs, for example `python scripts/motion.py slow bird`. Inspect the range of motion and the coaching cue together before shipping a change.

Exercise IDs also appear in PDF links such as [Tempo push-up](https://openbeastmode.com/tr/#form-slow). Keep old IDs resolvable when changing the catalog. The links never include an individual plan.

## Live workouts and muscle map

The live session engine in public/session.js records individual sets, tracks wall-clock rest deadlines and validates drafts against the exact plan, including swaps and accepted coach adjustments. The interface in public/live.js reuses the exercise videos and the saved plan from the active account or the guest key `obm.training.v1`. Temporary workouts stay in memory. Saving the plan also enables draft recovery on the same browser. Finishing an adult session keeps its detailed set log and passes the final set of each exercise to progression. Youth sessions omit the load input and advance the schedule without retaining a completed log.

The [muscle map](https://openbeastmode.com/#anatomy) uses the primary region of each exercise in public/library.js. The weekly map sums planned sets for those regions. Color levels use thirds of the highest region total for that plan. The two silhouettes share the same movement mapping.

## Workout history

The [progress dashboard](https://openbeastmode.com/#progress) opens from navigation or the current plan. The calendar groups completed workouts by local date. Older journal entries stay undated until their owner supplies a date. Manual records only include the values entered. Live records include each completed set. Youth sessions retain the date and activity without set measurements.

The saved plan keeps a separate archive in the same browser save. Repeating the block or saving a replacement plan retains that history. Undo removes the corresponding completion from the active block. Deleting the browser save removes the archive too. A progress chart uses the highest recorded daily load or reps for one exercise, normalizing units to the active plan. Timed movements use seconds and unilateral counts are per side. Days without a measurement are omitted.

### Weekly overview and data transfer

The [overview](https://openbeastmode.com/#overview) groups dated workouts from Monday to Sunday. Selecting a day opens the calendar. A personal record links to the actual best day in the exercise chart. In an empty week, the latest active week is one tap away. The calendar can open the story preview for the selected day’s week. The first measurement is a baseline. Tied results do not count as records. A running streak counts consecutive active weeks, keeping the previous streak during the current unfinished week. Only recorded sets and timed sessions contribute to those totals.

Share week renders a 1080 × 1920 PNG on the device using dates, counts and activity markers. The preview can be downloaded or handed to the platform share sheet where file sharing is supported. No social platform is contacted automatically.

The [transfer dialog](https://openbeastmode.com/#transfer) exports a private, unencrypted JSON file. It includes the current profile, plan, recorded workouts and a paused copy of any live session. Form fields that were never logged are excluded. On another browser, choose the file, review its date and workout count, and choose how to import it. On an existing saved plan, Add workouts imports only missing completed sessions. A repeated import skips known workout IDs, preserving local date corrections, the plan, its undo history and any active session. Restoring the entire backup replaces both plan and history after confirmation. A change in another tab invalidates a pending preview. The file is validated before writing. Restored plans sync automatically only for signed-in members. Keep the file private and back up an existing plan before replacing it.

## Rest intervals and energy estimates

The planner keeps its original set budget. Standard adult muscle and endurance sessions with normal or fresh recovery use 90 seconds for movements that had 120 seconds. Strength sessions, worn-out recovery, supervised youth sessions, ages 65+ and other rest values retain their prescriptions. A live save is checked against its exact original prescription if the new defaults differ. Legacy timing only applies until the current workout ends. The existing +15 second button remains available.

For ages 19–59, [Compendium conditioning activities](https://pacompendium.com/conditioning-exercise/) supply the general or self-reported vigorous bodyweight and lifting categories. For ages 60+ the [older adult table](https://pacompendium.com/older-adult-compendium/) supplies separate calisthenics and resistance values. No calorie estimate is presented under 19. Estimated gross kcal use MET × resting oxygen in mL/kg/min × kg × minutes / 200. The oxygen reference is 3.5 for the adult table and 2.7 for the older adult table. These are population estimates. No sensor, automatic intensity inference, calibration or individual metabolic measurement is involved.

The workout clock includes ordinary inter-set breaks and excludes explicit pauses. For a manual completion, a planned-time preview stays separate from measured time. Use Adjust estimate on the last completion to enter the actual duration (1–240 minutes). A correction changes the estimate and preserves the original live timer. Estimates longer than four hours require entering a duration. Only confirmed times or live workouts contribute calories to weekly totals. Old workouts are never backfilled from a newer profile. Energy stays in local history and its private JSON backup. The weekly share image excludes body mass and energy.

## Rest sounds and reminders

The live timer cues the final three seconds and the transition to the next set using Web Audio. The device remembers the mute setting. Browsers may suspend audio in the background. The bell opens #notifications. A saved plan can generate a local calendar file, even with push disabled. Imported events are a snapshot and must be updated separately if the plan changes.

Web Push requires HTTPS and an explicit opt-in per browser. The browser computes up to four weeks of local workout times, capped at the remaining number of sessions. Reopening the site or updating a saved plan reconciles the schedule on that device. The service receives the subscription endpoint and UTC minutes. The worker shows a localized message and opens the dashboard on tap. The user can request one test reminder per minute on an active subscription. This leaves the schedule unchanged. The interface distinguishes provider acceptance from a message received by the browser. It does not intercept page requests.

### Self-hosting reminders

- Install reminders.py in /srv/obm-reminders. Use the system Python cryptography package and the read-only Waitress dependency described above. Update the vendor path if hosting without accounts.
- Create /etc/obm-reminders with root-only access. On first install generate a 64-byte random binary push.key in that directory with mode 0600. Keep it private and stable through deploys. It protects the encrypted queue and supplies the VAPID identity for existing subscriptions.
- Install obm-reminders.service under /etc/systemd/system, reload systemd, enable and start the service. Caddy forwards /api/reminders/* to loopback port 9190 without cookies. Verify that /api/reminders/key returns the public key and that /reminder-worker.js serves JavaScript at the site root.
- Run `python -m unittest discover -s tests -p "test_*.py"` from the repository root with cryptography installed. The scheduler tests use a temporary database and a simulated push service.

## Planner version 5

New automatic plans use the technical difficulty in public/plan.js for both prescriptions and substitutions. The directory reads the same table. A ceiling limits technical complexity while the load, repetition range and progression targets control effort. Custom routines keep their own choices. Profiles saved with older planner versions retain their original sessions until explicitly rebuilt.

The upper-body preference reserves one lower-body slot per workout. Four-day plans alternate pushing and pulling. This split and the attendance thresholds are product choices. Research on [exercise order](https://pubmed.ncbi.nlm.nih.gov/32077380/) and [resistance training](https://pubmed.ncbi.nlm.nih.gov/41843416/) informed sequencing and progression.

The signed-in dashboard derives a preview from dated sessions in the local account archive. It counts distinct dates, looks for repeated weekdays with recovery gaps, and reviews logged effort. A break of at least 14 days triggers a conservative return. Confirming a preview starts a new block and retains the archive. Live sessions block the offer. Use tests/matching.cjs and tests/advice.cjs to verify the rules.

## Exercise guides

The [video library](https://openbeastmode.com/exercises/) has an index, ten muscle group guides and 250 video pages in each of 20 languages. Each group guide links to every exercise for which that group is the primary target. Exercise pages link to related movements, muscle guides and relevant sample workouts. Search accepts local and English names. Instructions, video links and exercise lists are present in the HTML before JavaScript runs.

Keep the variant IDs, names and cues in scripts/variations.txt aligned with public/plan.js. Use scripts/motion.py to render a clip and poster for each new ID. Update public/lang, scripts/group-copy.json and scripts/muscles.cjs when editing the localized guides. New plans record the catalog version so that reopening an existing plan preserves its original exercise selection.

The build reads exercise information from the same source as the planner. Keep the public paths in scripts/movement-paths.json stable when changing translations. Each released timestamp is the first deployment of that clip. When replacing the video, update its timestamp and use the same versioned video and poster paths for the planner, player, metadata and sitemap. Build checks read durations from the MP4 movie headers. The live check verifies all planner and sample pages plus a library and a video page in every language against the tested local build.

## Localized pages

- Edit the planner and the first three examples in scripts/pages.json. The beginner gym and home abs pages use scripts/guide-copy.json. The three-day bodyweight and gym glute programs use scripts/extra-plans.json for paths, titles, descriptions and training notes in all 20 languages. Their weekday examples, exercise alternatives and weekly totals are generated from the same plans used for the PDFs. The static links work without JavaScript.
- Update the content revision in scripts/build.cjs only for a material change to the pages it covers. When updating fewer pages, set their dates individually. Keep the sitemap at /sitemap.xml. The shared interface and workout translations live in public/lang.
- The routes, example profiles, language links, breadcrumbs and sitemap come from scripts/build.cjs. Keep old URLs working with a permanent redirect when changing a slug. Update the Caddyfile legacy language routes when adding locales.
- English uses / and doubles as the x-default language. Other planners use /{language}/. Each workout example links directly to equivalent examples in all languages.
- Only example data ships in the generated HTML. Keep saved plans and API URLs out of the sitemap. Submit clean page URLs and use the player's exact media paths in video entries.

### Search engine verification and IndexNow

Keep the Bing verification meta tag on the canonical root, the Yandex verification HTML file and the IndexNow public proof file in deployments. Keep these proofs out of the sitemap. Preserve the existing Google verification file on the server during a static release.

Install `scripts/indexnow.py` as `/srv/obm-indexnow/indexnow.py` and both `obm-indexnow.*` units in `/etc/systemd/system/`. Run `systemctl daemon-reload` and `systemctl enable --now obm-indexnow.timer`. The timer runs every 15 minutes. State lives in `/var/lib/obm-indexnow/state.json`. A new installation uses the current sitemap as a baseline. For a release in progress, an optional `initial.xml` next to the script can supply the immediately preceding sitemap on first run.

Publish page files first, then atomically replace the sitemap. Maintain accurate lastmod values for substantive edits. The service compares public URLs, their revisions and video metadata. It submits changes to the shared endpoint and preserves pending changes on errors. Inspect `journalctl -u obm-indexnow.service` and the search engine dashboards for results. A receipt confirms submission only.

### Traffic sources

The protected `/admin` report counts unique browsers per source and page views for each Istanbul calendar period. The same browser can appear under multiple sources. Explicit utm_source takes priority over the referring hostname. An untagged internal navigation or missing referrer retains the current tab's source for up to 30 minutes after its last page load. The server accepts named categories only. Raw URLs and campaign values stay out of the counters. For links shared in apps, use a recognized source such as `?utm_source=instagram`. Historical aggregates cannot be split retroactively.

After a build, run `node tests/measure.cjs`, `python tests/test_measure.py`, `python tests/test_indexnow.py` and `node tests/seo.cjs`. IndexNow tests mock outbound submissions.

### Visitor traffic checks

Deploy the Caddyfile, measure.py and measure.css together with shell.js and both visitor-check assets. Caddy calls a loopback-only check for new visitor counter writes. The metrics service checks page views and event writes directly. Both proxies replace the pass header with the value from the short-lived verification cookie. Keep /internal/visitor off public routes. The check does not gate public HTML, media, sitemap access or workout actions.

Automation user agents and short bursts are signals only. The admin report shows request counts, including retries, from the time the checks started. Do not subtract these counts from unique visitors. A flagged browser can answer a single-use arithmetic question and receive a 30-minute HttpOnly pass. This is a low-friction check for basic automation. The in-memory request windows, challenges and passes reset on service restart. Do not log challenge responses, cookies or raw addresses.
