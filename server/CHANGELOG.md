<!-- fixes and documentation changes -->

# Changes

## 2026-12-03

### Documentation

- Refactored `doc.md` into a client-facing Hear Me user guide.
- Removed developer-oriented architecture, API, database, environment setup, ML pipeline, and repository structure details.
- Added guidance for account registration, mood check-ins, journal use, privacy, crisis support, limitations, FAQ items, and feedback.

### Backend startup fixes

- Updated `server/routes/auth.py` to import `current_user` from `server/guard.py`.
- Replaced undefined authentication imports and calls:
  - `create_session_token` with `start_session`
  - `verify_password` with `check_password`
  - direct cookie deletion with `end_session`
- Updated registration, login, logout, deactivate, and delete-account flows to use the existing security helpers consistently.
- Renamed `server/routes/healthy.py` to `server/routes/health.py`.
- Updated `server/main.py` to import the health router using the `health` module name.

### Developer guide

- Replaced the detailed product documentation in `server/system_dev_guide.md` with a simplified developer guide.
- Added concise project overview, technology summary and repository structure.
- Added frontend and backend setup commands for Windows.
- Added required environment variable examples, secret-key generation and full application startup steps.
- Added API, authentication, development conventions, roadmap and verification guidance.



# Change log

## 2026-12-05

### Fixed

- Replaced the invalid rewrite entry with explicit source-to-destination rewrites for the `/ui` pages, including `/home`, `/checkin`, `/journal`, and `/resources`.
- Fixed the `CrisisBanner` import to use its named export.
- Moved dashboard shared helpers into `app/ui/dashboard/shared.tsx` and corrected their imports.
- Added the missing research and wellbeing disclaimer.
- Removed staff navigation links to dashboard detail pages that do not currently have route files.

### Changed

- Redesigned the public landing and signed-in home into a feed-inspired wellbeing flow with quick actions for check-ins, journaling, and support.
- Updated dark mode to use a neutral charcoal palette with a warmer accent.
- Refined the navigation bar for mobile and added the Hear Me icon as its brand mark.

## 2026-12-15

### Added

- Added the youth community feed with groups, post creation, mood selection, group filtering, and following feeds.
- Added post and comment details, replies, upvotes, reposts, reports, and member profiles with follow controls and a Hearts score.
- Added APIs for community groups, posts, comments, profiles, follows, and publishing a private journal draft as a post.
- Added an aggregated staff sentiment endpoint for check-ins, posts, comments, and private journal entries, with a minimum-contributor privacy threshold.
- Added email validation and password visibility controls to account forms.

### Changed

- Updated youth navigation and route access for Community and Profile, and revised registration consent to explain that posts and comments are visible to same-age-group members.
- Improved the community mood picker and group-tag selector.
- Routed production API calls through the same-origin `/api` rewrite so the session cookie is available to both browser API requests and frontend route middleware.
- Updated the developer guide with current routes, community and journal behavior, and production cookie configuration.

### Fixed

- Fixed profile loading to use the username-based profile and user-post APIs, and aligned the displayed score with the `Hearts` response field.
- Fixed indentation in the staff sentiment query and restored the disclaimer component's JSX return.
- Configured secure production session cookies with `SameSite=None` for cross-site frontend/API requests while retaining `SameSite=Lax` for local HTTP.

### Known issue

- The Webpack production build passes compilation, TypeScript, and static page generation, but the installed Next.js version then exits on its security advisory. No dependency upgrade was included.



## 2026-12-19

### Added

- Added a training and evaluation pipeline in `server/ml/` that compares a keyword baseline, TF-IDF with logistic regression, and a frozen multilingual BERT encoder with a logistic-regression head, using a per-dataset manifest and user-level splits.
- Added behaviour-only (K-Means) and combined evaluation, which runs only when a dataset has user and timestamp columns.
- Added `data/manifest_sentiment.json` for AfriSenti Swahili (negative vs not negative). Each run saves its metrics, splits, predictions and report under `server/artifacts/runs/`.
- Added `server/thesis/` scripts that produce system facts, pilot usage counts (small cells hidden) and functional test results.
- Added `/dashboard/clusters` and `/dashboard/models` endpoints that read the latest training run.

### Changed

- Made the trained model opt-in at runtime (`ENABLE_MODEL=1`). The keyword baseline and crisis-phrase safety net stay the default.
- Kept ML packages out of `requirements.txt` so the deployed API stays light.

### Removed

- Removed the temporary dataset download script and the unused `datasets` package.

### Known issues

- Behaviour clustering is not evaluated yet, because AfriSenti has no user or timestamp columns.
- Labels are sentiment, not clinical distress, and the Swahili tweets are not specific to Kenya.


### Added

- Staff sentiment page now shows self-reported mood instead of an emotion panel, because no emotion-labelled training data exists.
- Optional trained-model scoring (`ENABLE_MODEL=1`) for new entries. It feeds aggregate sentiment only. The support-link flag still comes from the keyword rules, never from the model.
- The model loads once at API startup when enabled.

### Changed

- Compared two frozen multilingual encoders with validation-tuned thresholds. TF-IDF was the strongest baseline on validation, so the encoder is a research prototype, not a decision-maker.

### Removed

- Removed the unused full fine-tuning script. The encoder is frozen; only the classification head is trained.