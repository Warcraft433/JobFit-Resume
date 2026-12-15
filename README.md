# JobFit Resume

[Open the live demo](https://jobfit-warcraft433.onrender.com/) · [API health](https://jobfit-api-warcraft433.onrender.com/actuator/health)

JobFit Resume is a multi-user job-search workspace built with Java and React. It helps a candidate keep one structured career profile, compare that profile with a job posting, see which saved records support each detected requirement, and carry the result into a tailored resume and application tracker.

The project focuses on a practical candidate problem: job descriptions are dense and inconsistent, and applicants often receive little feedback. It makes the parts a candidate can control easier to inspect: relevant evidence, gaps, uncategorized requirements, and application progress. It does not predict hiring outcomes or claim to reproduce an employer's ATS.

## Features

- Career profile for skills, work and internship experience, education, projects, certifications, achievements, and contact links.
- Job description analysis with a deterministic skill catalog spanning technology, data, finance, marketing, sales, customer success, HR, product/design, operations, project management, and transferable skills.
- Requirement-level `MATCHED`, `GAP`, and `NOT_EVALUATED` states, with citations to user-provided profile records and coverage counts for requirements the current catalog cannot classify.
- Heuristic fit score across applicable dimensions only. Scores are omitted when a posting contains no recognized criteria; they are guidance, not ATS scores or hiring predictions.
- Profile-grounded resume generation with PDF and DOCX exports, plus saved resume versions.
- Application tracker for saved roles and progress through the job-search pipeline.
- Cookie-only JWT browser authentication, CSRF checks on state-changing requests, password change, account deletion with password confirmation, and user-scoped records.

All analysis and resume assistance is deterministic. No generative AI provider, job-board scraping, external profile connection, or file upload is used. Profile evidence is supplied by the candidate and is not independently verified.

## Technology and architecture

| Area | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite, React Router, Axios |
| API | Java 21, Spring Boot 3, Spring Security, Spring Data JPA |
| Database | PostgreSQL 16 for the local full-stack setup; H2 for quick development and automated tests |
| Schema | Flyway versioned SQL migrations |
| Documents | OpenHTMLtoPDF for PDF; Apache POI for DOCX |
| Local orchestration | Docker Compose: PostgreSQL, Spring Boot, Nginx-served frontend |

The browser calls the versioned REST API through `/api/v1`. Spring Security reads the JWT only from the HttpOnly `jobfit_token` cookie. The API also issues an `XSRF-TOKEN`; the frontend sends it as `X-XSRF-TOKEN` on state-changing requests. Services obtain the user identity from the security context and query records by that user ID. Flyway owns schema changes; Hibernate validates the migrated schema at startup.

```mermaid
flowchart LR
  Browser[React + TypeScript] -->|same-origin /api/v1| API[Spring Boot REST API]
  API --> Security[Cookie JWT + CSRF + user scoping]
  Security --> Services[Profile · Matching · Resume · Applications]
  Services --> DB[(PostgreSQL / H2)]
  Services --> Export[PDF + DOCX exporters]
```

## Screenshots

![Job description analysis with matched profile evidence and role gaps](docs/screenshots/job-analysis.png)

This screenshot is produced by the maintained synthetic local journey. Older images in `e2e_tests/screenshots` are historical and should not be treated as current product evidence.

## Run locally

### Prerequisites

- Java 21
- Maven 3.9+
- Node.js 20+ and npm
- Docker Desktop for the PostgreSQL-backed full-stack run

### Full stack with PostgreSQL (recommended)

From the repository root, create an untracked `.env` from `.env.example`; set a unique `DATABASE_PASSWORD` and a random `JWT_SECRET` of at least 32 bytes. Do not commit `.env`.

```powershell
Copy-Item .env.example .env
# Edit .env and replace DATABASE_PASSWORD and JWT_SECRET
docker compose up --build
```

Open the frontend at [http://localhost:5173](http://localhost:5173). The API health check is [http://localhost:8080/actuator/health](http://localhost:8080/actuator/health). Compose waits for PostgreSQL before starting the API, and Flyway applies migrations on startup. Data persists in the `postgres_data` volume. Stop services with `docker compose down`; use `docker compose down -v` only when you intentionally want to erase the local database volume.

### Quick backend development with H2

```powershell
cd backend
mvn spring-boot:run
```

The dev profile uses an in-memory H2 database and starts the API on port `8080`.

### Frontend development server

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Vite listens on port `3000` and proxies `/api` to `http://localhost:8080`.

## Tests and quality checks

```powershell
cd backend
mvn test
cd ../frontend
npm run build
npm run lint
```

Backend tests cover authentication/CSRF, cookie-only access, password change and account deletion, user isolation, role skill recognition, degree parsing, experience calculations, and PDF/DOCX generation. The frontend build runs TypeScript checking. Lint warnings are reported by `oxlint`; see the command output before treating lint as clean.

For a browser journey, start the H2 backend and Vite frontend as described above, install the Playwright Chromium browser once, then run:

```powershell
npx playwright install chromium
node e2e_tests/secure_local_journey.js
```

The test creates disposable synthetic accounts and checks cookie/CSRF auth, profile records, explainable matching, resume exports, tracking, account isolation, and mobile layout.

The Compose PostgreSQL journey and browser automation are separate checks from the H2 test suite. Do not treat old E2E reports under `e2e_tests/reports` as evidence for the current source.

## API and database references

- API routes, request examples, and response envelopes: [`docs/API.md`](docs/API.md)
- Security and cookie/CSRF behavior: [`docs/SECURITY.md`](docs/SECURITY.md)
- Database entities and Flyway migrations: [`docs/DATABASE.md`](docs/DATABASE.md)
- Architecture and module boundaries: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- Testing approach: [`docs/TESTING.md`](docs/TESTING.md)

The demo runs on Render and Neon. The free backend sleeps after inactivity, so the first sign-in can take a few minutes. See the [deployment guide](docs/DEPLOYMENT.md).

## Resume wording (only after you can explain each part)

> Built a multi-user Java full-stack job-search workspace with Spring Boot, PostgreSQL, React, and TypeScript. Implemented cookie-based authentication with CSRF protection, tenant-scoped REST APIs, Flyway migrations, explainable job-fit analysis with profile-record evidence, and PDF/DOCX resume generation.

Add measurable outcomes only after recording real test coverage, usage, or deployment results; avoid claims about employer ATS accuracy.

## License

MIT. See [`LICENSE`](LICENSE).
