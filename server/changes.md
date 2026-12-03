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