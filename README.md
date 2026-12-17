# JobFit Resume Builder

[**Live Demo**](https://jobfit-warcraft433.onrender.com/) | [API health](https://jobfit-api-warcraft433.onrender.com/actuator/health)

JobFit helps applicants tailor a resume to a job posting using experience they have already recorded. The hosted app uses the TailorCV name. The first sign-in may take a few minutes while Render starts the API.

## How it works

1. Create a career profile with skills, projects, education and experience.
2. Paste a job description. Review the profile records behind each match, the gaps and the requirements the rules could not evaluate.
3. Save a tailored version, export it as PDF or DOCX and track the application.

The matcher uses a rule-based skill catalog. It leaves postings without recognized criteria unscored. A fit score describes profile coverage and cannot predict a hiring decision.

![Job analysis showing matches and gaps](docs/screenshots/job-analysis.png)

## Architecture

The React and TypeScript frontend calls a Java 21 and Spring Boot REST API. Spring Security authenticates requests with an HttpOnly JWT cookie and checks CSRF tokens on writes. Services scope records to the signed-in user. Flyway manages the PostgreSQL schema.

## Run locally

With Docker Compose installed, copy [.env.example](.env.example) to `.env`. Set a unique `DATABASE_PASSWORD` and a random `JWT_SECRET` of at least 32 bytes. Keep the file out of Git.

```sh
docker compose up --build
```

Open http://localhost:5173 and create an account. Run `docker compose down` to stop the stack.

## Tests and documentation

Run `mvn test` in `backend/` with Java 21. In `frontend/`, run `npm ci`, `npm run lint` and `npm run build` with Node.js 20 or later.

[Browser tests](docs/TESTING.md) | [Architecture](docs/ARCHITECTURE.md) | [API](docs/API.md) | [Database](docs/DATABASE.md) | [Security](docs/SECURITY.md) | [Deployment](docs/DEPLOYMENT.md)
