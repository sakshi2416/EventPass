# AI Prompts & Session Evidence

## Tools Used
- **Google Antigravity** (AI coding assistant integrated in the IDE)

## Prompt & Export Limitation Notice
Exact raw IDE conversation export files were not automatically written into this repository by the IDE runtime. Rather than fabricating or reconstructing synthetic chat transcripts, this note documents what actually occurred:

1. **Initial Setup (User-authored baseline):**
   - Backend registration (`POST /api/auth/register`), `sql.js` database setup, and initial registration & smoke tests were created prior to the full-project takeover.
2. **AI-Assisted Development Sessions (via Google Antigravity):**
   - **Repository & Git Setup:** Configured root `.gitignore`, verified `backend/node_modules` exclusion, and established feature-by-feature Git commits with AI co-author trailers.
   - **TDD Feature Cycles:**
     - Authentication login, JWT middleware, role-based access control, centralized error handling, and idempotent admin seeding.
     - Admin event CRUD, seat additions, booked-seat reduction guard, and multi-filter event search.
     - Transactional ticket booking, booking history, and owner-only pre-event cancellation with concurrent race-condition tests.
     - Responsive React + Vite frontend (`HomePage`, `RegisterPage`, `LoginPage`, `MyBookingsPage`, `AdminDashboardPage`) and Vitest + React Testing Library interaction tests.
     - SQLite disk persistence verification across server restarts, GitHub Actions CI workflow, screenshots, and documentation.

If your assessment submission requires an exported IDE conversation file, export the active conversation transcript directly from your IDE history and place it in this `prompts/` folder without altering its contents.
