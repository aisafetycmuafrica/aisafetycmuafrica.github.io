# Local Development Setup

The current M0 bootstrap provides a React/Vite frontend shell, a FastAPI API,
a MySQL database, Alembic migrations, an admin shell, and organization, team,
and program APIs, their admin pages, and public organization, team, and program
pages. The remaining modules and production
deployment are still planned; see
[roadmap.md](roadmap.md).

## Docker development

Install Docker Engine and Docker Compose. From the repository root:

```bash
docker compose up --build
```

- Frontend: http://localhost:5173
- API health: http://localhost:8000/api/v1/health
- API documentation: http://localhost:8000/docs
- MySQL: `127.0.0.1:3306`, database and user `asica`, password `asica`
- MySQL test database: `asica_test`, created with the MySQL data volume

These are **local development credentials only**, not production secrets.
The services bind published ports to localhost. Compose waits for MySQL before
starting the backend, and the health endpoint executes a database query. The
frontend calls `/api/v1/health` through Vite's development proxy; the proxy
uses the `backend` service name inside Docker, not browser-side `localhost`.
Source changes reload the frontend and backend. Frontend dependencies are
installed from the lockfile each time its container starts.

To start the optional database browser:

```bash
docker compose --profile tools up -d adminer
```

Open http://localhost:8080 and use server `db` and the credentials above.
Stop services with `docker compose down`; the named MySQL volume is retained.
To remove all development database contents, explicitly use
`docker compose down --volumes`.

The test database initialization script runs only when MySQL initializes a new
volume. If an existing volume predates it, create `asica_test` and grant access
to the local `asica` user before running tests. Apply schema migrations from the
backend working directory with `alembic upgrade head`.
For future schema changes, generate a migration candidate with
`alembic revision --autogenerate -m "describe the schema change"`, review and
edit its operations, then apply it with `alembic upgrade head`. Alembic's
opaque revision IDs and `down_revision` graph establish migration identity and
dependencies; they are not sequential release numbers. Import new model modules
in `backend/alembic/env.py` before autogenerating so their tables are included
in `Base.metadata`. Keep a single migration head.
Tests use the separately provisioned database in `DATABASE_URL_TEST`; never
point it at a database containing data you need.

Run the current checks:

```bash
docker compose exec backend alembic upgrade head
docker compose exec backend sh -c 'DATABASE_URL="$DATABASE_URL_TEST" alembic upgrade head'
docker compose exec backend pytest
docker compose exec backend ruff check app tests
docker compose exec frontend npm run lint
docker compose exec frontend npm run format:check
docker compose exec frontend npm run typecheck
docker compose exec frontend npm test -- --coverage
docker compose exec frontend npm run build
```

## Running without Docker for the apps

Python 3.12+, Node.js 22.22.2+ and npm are required. You can still use Docker for
MySQL with `docker compose up -d db`, or provide your own MySQL database.
Copy `backend/.env.example` to `backend/.env` and adjust it if needed. The
example uses `127.0.0.1` for the database because the API runs on the host;
Compose supplies its own settings using the `db` service name.
The backend reads its `.env` file automatically; environment variables take
precedence. Configure a unique random `JWT_SECRET` of at least 32 characters
before using authentication. Never commit real credentials. Other secret
settings are for planned features and may remain empty.

After applying migrations, create the first administrator interactively:

```bash
cd backend
python -m app.cli create-admin --email admin@example.com --name "Administrator"
```

In Compose, run this from the repository root:

```bash
docker compose exec backend python -m app.cli create-admin --email admin@example.com --name "Administrator"
```

The command prompts for a password and confirmation.

With the frontend and API running, open `http://localhost:5173/admin/login`
and sign in with that account. The admin shell includes a media library and
user management, organization settings, team, and programs; the remaining module
pages are placeholders. Only administrators can access organization settings
and user management or delete team members and programs. Editors can manage
team and program content. Sign out from the admin top bar. The access token is
kept in session storage for the current browser tab and cleared on sign-out.
The organization migration seeds a profile with its name and otherwise empty
content; an administrator can populate it from the Organization page. Image
uploads must finish before saving the associated record. Team reordering applies
to the full list, including members outside the selected group.

Media uploads additionally require separate R2 public and private staging buckets
and the R2 variables in `backend/.env.example`. The token must have object access
to both buckets. Configure staging CORS and expiry as described in
[architecture.md](architecture.md#image-uploads-cloudflare-r2). For local
uploads, the staging bucket CORS policy must allow `PUT` and the `Content-Type`
header from the frontend origin, such as `http://localhost:5173`; add
`http://127.0.0.1:5173` if using that origin too. Preserve any existing rules.
Never put credentials or signed upload URLs in frontend environment variables,
logs, or issue reports.

In one terminal:

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
uvicorn app.main:app --reload --port 8000
```

In another terminal:

```bash
cd frontend
npm ci
npm run dev
```

The frontend defaults to `/api/v1` and proxies `/api` to
`http://127.0.0.1:8000`. Copy `frontend/.env.example` to `frontend/.env` to
override those values. `VITE_API_URL` is exposed in the browser and must not
contain secrets. Production API URLs and deployment are not yet configured.
The public Home, About, Team, and program detail pages read from the API.
Populate the profile and publish programs in the admin before previewing their
content; only visible team members and published programs appear publicly.
Other public module routes remain placeholders, and the legacy site remains live
until cutover. To check a production build and deep links locally, run
`npm run build && npm run preview` from `frontend/`. The build also includes a
GitHub Pages `404.html` redirect that restores deep-link paths, queries and
fragments.
The [issue #11 home-page comparison](screenshots/issue11-home-comparison.png)
shows the legacy page beside the React implementation using fixture API data.

## Legacy static site

The existing site remains the live site until cutover. From the repository
root, run `python -m http.server 8001` and open http://localhost:8001/. The root
entry redirects to `legacy/index.html`. Original pages and assets also remain
at their previous paths for existing links. Keep those copies and `legacy/`
in sync when making content fixes until cutover.

## Troubleshooting

| Problem | Fix |
|---------|-----|
| A published port is in use | Stop the conflicting service or adjust the local port mapping in `docker-compose.yaml`. |
| Database not ready | Run `docker compose ps` and `docker compose logs db`; initial MySQL setup can take time. |
| Health endpoint returns 503 | Check the database logs and the `DATABASE_URL` used by the backend. |
| Browser cannot reach the API | Check `docker compose logs frontend backend` and the Vite proxy target. |
