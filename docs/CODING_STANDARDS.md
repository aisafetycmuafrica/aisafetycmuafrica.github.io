# Coding Standards - ASICA Website

This document is the single source of truth for code quality rules in this repo. Every
tool config, AI instruction, and PR checklist item traces back to a rule defined here.

| | |
|---|---|
| **Frontend** | React 18 + TypeScript 5 + Vite, in `frontend/` |
| **Backend** | Python 3.12 + FastAPI + SQLAlchemy 2 (sync, PyMySQL driver), in `backend/` |
| **Database** | MySQL 8, migrations with Alembic |
| **Images** | Cloudflare R2 (presigned uploads from the browser) |
| **Hosting** | Vercel (API); GitHub Pages (frontend, moving to Vercel later) |
| **Team** | @godsakani, @rnjema (more contributors joining as they claim issues) |

**Scope.** These rules apply to everything under `frontend/`, `backend/`, `.github/` and
`docs/`. The legacy static site at the repo root (`*.html`, `assets/`) is frozen until
cutover (see [roadmap](cms/roadmap.md#cutover-plan)): content fixes only, no new code.

Related docs: [CMS overview](cms/README.md), [architecture](cms/architecture.md),
[data model](data-model/README.md), [diagrams](diagrams/DIAGRAMS.md), [API](cms/api.md), [setup](cms/setup.md).

---

## File Header

Every source file (`.py`, `.ts`, `.tsx`) begins with an author comment as the very
first line, above all imports:

```python
# Author: Full Name <email@example.edu>
```

```typescript
// Author: Full Name <email@example.edu>
```

When others edit the file, add a second line:

```python
# Author: Full Name <email@example.edu>
# Contributors: Name2 <name2@example.edu>, Name3 <name3@example.edu>
```

Generated files (Alembic revisions, lockfiles, Vite config scaffolding) keep their
generated first line; add the header only if you substantially edit them.

---

## General Rules (Frontend and Backend)

- **Language versions:** Python 3.12, TypeScript 5, ES2022 target
- **Max line length:** 88 characters (backend, enforced by ruff) / 100 characters
  (frontend, enforced by Prettier)
- **No commented-out code** in the repo: delete it, git history keeps it
- **No debug statements:** no `print()` (Python) or `console.log()` (TypeScript) in
  production code; use the logger (`logging` in Python, `src/lib/logger.ts` in the
  frontend)
- **No emojis** in source code, comments, commit messages, PR titles or descriptions,
  or committed documentation
- **Docstrings required** on all public functions:
  - Python: `"""Does X given Y."""`
  - TypeScript: `/** Does X given Y. */`
- **Comments explain why**, not what the code already says
- **Indentation:** 4 spaces for Python, 2 spaces for TypeScript/JSON/YAML/CSS/HTML
  (enforced by `.editorconfig`)
- **Line endings:** LF on all platforms (enforced by `.editorconfig`)
- **Encoding:** UTF-8 with a trailing newline on every file

---

## Naming and File Structure

### Backend

Code lives in `backend/app/`. Public (read-only) and admin (authenticated) routers for the
same resource sit in `routers/public/` and `routers/admin/`.

| Item | Convention | Example |
|---|---|---|
| Python files | `snake_case` | `event_router.py`, `event_services.py` |
| Directories | `snake_case` | `models/`, `routers/`, `services/` |
| Classes | `PascalCase` | `class EventRead` |
| Functions / methods | `snake_case` | `def get_current_user()` |
| Variables | `snake_case` | `access_token` |
| Constants | `UPPER_SNAKE_CASE` | `MAX_UPLOAD_BYTES` |
| Environment variables | `UPPER_SNAKE_CASE` | `DATABASE_URL` |
| ORM model files | `<resource>_models.py` | `event_models.py` |
| Schema files | `<resource>_schemas.py` | `event_schemas.py` |
| Router files | `<resource>_router.py` | `routers/admin/event_router.py` |
| Service files | `<resource>_services.py` | `event_services.py` |
| Test files | `test_<resource>.py` | `test_events.py` |
| Schema classes | `<Resource>Create`, `<Resource>Update`, `<Resource>Read` | `PostUpdate` |

### Frontend

| Item | Convention | Example |
|---|---|---|
| Component files | `PascalCase.tsx` | `EventCard.tsx` |
| Component names | `PascalCase` | `function EventCard()` |
| Utility / hook files | `camelCase.ts` | `useAuth.ts`, `formatDate.ts` |
| API module files | `camelCase.ts` | `src/api/events.ts`, `src/api/auth.ts` |
| CSS Module files | `PascalCase.module.css` | `EventCard.module.css` |
| Type files | `camelCase.ts` | `src/types/index.ts` |
| Test files | `<Component>.test.tsx` | `EventCard.test.tsx` |
| Directories | `camelCase` | `pages/`, `admin/`, `api/` |
| Variables / functions | `camelCase` | `fetchEvents` |
| Interfaces / types | `PascalCase` | `interface EventRead` |

---

## Backend Standards (Python / FastAPI)

- **Layers:** routers handle HTTP only; business rules live in `services/`; database
  shapes in `models/`; request and response shapes in `schemas/`
- **Sync handlers:** the MySQL driver (PyMySQL) is synchronous, so route handlers and
  service functions are plain `def`; FastAPI runs them in a thread pool. Never declare an
  `async def` handler that touches the database session or any other blocking call
- **Imports:** stdlib, then third-party, then local, one blank line between groups
  (enforced by ruff `I` rules)
- **Type annotations** on every function signature, parameters and return type
- **Schemas:** Pydantic models for every request and response; no raw `dict` in route
  handlers
- **Exceptions:** no bare `except:`; catch specific types. Services raise domain errors;
  routers map them to HTTP status codes and the standard error shape
  ([api.md](cms/api.md#errors))
- **Dependencies:** inject the DB session, current user and role checks with
  `Depends()` (`get_db`, `get_current_user`, `require_role`)
- **Migrations:** every schema change ships with an Alembic migration; never edit a
  migration that has been merged to `main`; keep a single head
- **Concurrency:** check-then-write rules (unique slugs, contact rate limits) run under a
  database constraint or a row lock, never a read alone
- **Time:** store and compare datetimes in UTC, timezone-aware; the frontend formats
  them for Africa/Kigali
- **Serverless limits (Vercel):** no background threads or long-running jobs; keep the
  engine pool small (`pool_pre_ping=True`); never accept file uploads through the API
  (images go browser to R2)

---

## Frontend Standards (React / TypeScript)

- **Strict mode:** `strict: true` in `tsconfig.json`; no `@ts-ignore` without a comment
  on the same line saying why
- **No `any`:** use typed interfaces from `src/types/`
- **CSS Modules for components:** no inline `style={{}}`, except to set CSS custom
  properties from data. The only global CSS is `src/index.css`, which holds the design
  tokens and the stylesheet ported from `assets/style.css`. Each new component has its
  own `ComponentName.module.css`
- **One component per file**, and the file name matches the component name
- **Hook rules** enforced by the linter: no hooks inside conditions or loops
- **API calls** live in `src/api/` modules; components never call `fetch` directly
- **Markdown** is rendered only through the shared `Markdown` component, with raw HTML
  disabled
- **Accessibility:** every input has a label; errors are linked with
  `aria-describedby`; interactive elements are reachable by keyboard; every image has
  alt text (the media library requires it)
- **User-facing text** is plain and specific ("Add a date or a date label for this
  event."), not technical ("starts_at is required")

---

## Secrets and Sensitive Information

- **Never commit `.env` files**; they are in `.gitignore`. Commit a `.env.example` with
  placeholder values instead (`backend/.env.example`, `frontend/.env.example`)
- **Never hardcode secrets** (passwords, API keys, tokens) in source code
- **Never log secret values**, not even while debugging
- **`VITE_*` variables are public:** they are bundled into the frontend, so only put
  values there that anyone may see (API URL, Turnstile site key)
- A secret that was committed is **compromised**: rotate it first, then remove it from
  history

| Environment | How secrets are provided |
|---|---|
| Local dev | Copy `.env.example` to `.env` and fill in dev values from a maintainer |
| CI | Repository secrets, referenced as `${{ secrets.NAME }}` |
| Production | Vercel project environment variables (API); GitHub Actions variables for the frontend build |

---

## Git and Pull Request Standards

### Branch naming

Branches start with a prefix, then the issue number, then a short name.

| Prefix | Use for |
|---|---|
| `feature/` | New functionality |
| `fix/` | Bug fixes |
| `chore/` | Dependencies, config, tooling |
| `docs/` | Documentation only |

Example: `feature/12-events-api`, `fix/31-guest-talk-status`

### Commit messages

- [Conventional Commits](https://www.conventionalcommits.org/) format:
  `type(scope): Subject`
- **Types:** `feat`, `fix`, `docs`, `chore`, `refactor`, `test`, `ci`
- **Scopes:** `backend`, `frontend`, `admin`, `infra`, `org`, `events`, `blog`,
  `contact`, `projects`, `cms`, `about`
- Subject in the imperative present tense, starting with a capital letter; whole first
  line at most 72 characters; no emojis
- **Good:** `feat(events): Add events CRUD endpoints`
- **Bad:** `Added events`, `fixes`, `wip`, `feat: stuff`
- Optional body after a blank line, explaining *why*:

```
fix(contact): Count submissions under a row lock

Two submissions from the same address at once could both pass the
read-only rate-limit check. The lock serializes them.
```

### Milestone and release tags

- Maintainers tag completed milestones and releases, not every PR. Tags identify
  reviewed commits on `main`; they do not themselves deploy or change the live site.
- Use annotated tags named `vMAJOR.MINOR.PATCH`. `v0.1.0` marks the M0 CMS
  foundations, not the production cutover.
- While pre-1.0, use a patch increment for compatible fixes and a minor increment
  for new milestones or breaking changes. Agree on `v1.0.0` when the team considers
  the product stable. Prereleases can use a suffix such as `-rc.1`.
- Before tagging, confirm the milestone's issues are closed, their PRs merged,
  required checks passed, and the intended commit is on `main`. Coordinate the
  version with the team and have an authorized maintainer create and push the tag.
  For example:

  ```bash
  git fetch origin main --tags
  git log -1 origin/main
  git tag -a v0.2.0 origin/main -m "Describe the completed milestone"
  git push origin refs/tags/v0.2.0
  ```

- Announce the tag and its scope to the team. Never silently move or overwrite a
  published tag; coordinate a new tag if a correction is needed. A Git tag does
  not automatically update package versions or create a GitHub Release.

### Pull requests

- Reference an issue: `Closes #n` in the description
- At least **1 approving review** before merge; nobody merges their own work alone
- Branch **up to date with `main`** and **CI green** before merge
- Keep PRs focused: aim for under **400 changed lines**; split larger features
- Stacked PRs say so at the top ("Merge #n first")
- Request a new review when a PR changes meaningfully after an approval
- Resolve review conversations before merging
- Merge method: **merge commit**, the same for every PR

### PR description template

GitHub fills every new PR description from
[`.github/pull_request_template.md`](../.github/pull_request_template.md). Keep all its
sections: what the PR does, changes, type of change, how to test, the checklist, and
related issues (`Closes #n`). Write "None" rather than deleting a section.

### Branch protection on `main`

- Pull request with 1 approval required
- Required checks: `Backend lint and tests` and `Frontend lint and tests` (the job names in
  [`.github/workflows/backend.yml`](../.github/workflows/backend.yml) and
  [`frontend.yml`](../.github/workflows/frontend.yml)); both run on every PR and skip
  themselves, still passing, when their folder is untouched
- Branch must be up to date with `main`
- No force pushes, no deleting `main`

---

## Testing Standards

### General

- Test names say exactly what is tested:
  `test_login_returns_jwt_on_valid_credentials`, not `test_login`
- Order: happy path first, then error cases, then auth and role guards
- Tests are independent: no test relies on state from another
- A bug fix comes with a test that fails without the fix

### Backend (pytest + httpx)

- One test file per router; shared fixtures in `tests/conftest.py`
- Call routes with FastAPI's `TestClient` (built on httpx); no live server
- Tests run against a real MySQL test database (`DATABASE_URL_TEST`), not SQLite, so
  constraints behave as in production; external services (R2, Turnstile, email) are
  mocked
- Minimum cases per endpoint:
  - valid request returns `200` or `201`
  - invalid input returns `422`
  - no token on a protected route returns `401`
  - wrong role returns `403`
  - unknown id or slug returns `404`

### Frontend (Vitest + React Testing Library)

- Test files sit next to the component
- Use `render`, `screen` and `userEvent`; test what the user sees and does
- Mock API modules with `vi.mock`; no real HTTP requests
- Minimum cases per component:
  - it renders
  - a user action triggers the right API call
  - an API error is shown to the user

### Coverage

- **80% line coverage** is the CI gate
- Run locally:
  ```bash
  cd backend && pytest --cov=app --cov-report=term-missing
  cd frontend && npm run test -- --coverage
  ```

---

## Documentation

- `README.md` (root): what the project is and how to install, configure, run and test it
- [`docs/cms/api.md`](cms/api.md): every endpoint with its request, response and status
  codes (FastAPI's `/docs` is generated from the code and must agree with it)
- [`docs/data-model/`](data-model/README.md): the tables and their constraints, with the ER diagram
- [`docs/diagrams/`](diagrams/DIAGRAMS.md): architecture, planning and UML diagrams (PlantUML source + PNG); a PR that changes the design updates the matching diagram
- Design decisions are recorded with their reason in
  [`docs/cms/architecture.md#decisions`](cms/architecture.md#decisions)
- Docs change in the same PR as the code they describe

---

## AI-Assisted Work

- Every AI-assisted change is reviewed and understood by its author before it is pushed
- AI usage is recorded in `docs/AI_USAGE_LOG.md` when the team or a course requires it
- AI tools follow this document; when they disagree, this document wins
- No AI attribution lines in commits, PRs or issues (no "Co-Authored-By" AI trailers);
  the human author owns the change
- Never paste secrets, credentials or private data into an AI tool
