# Testing and verification

## Backend

Run the automated suite with Java 21 and Maven:

```powershell
cd backend
mvn test
```

The H2 dev/test profile applies Flyway migrations and verifies:

- Registration, duplicate-email rejection, login, HttpOnly cookie issuance, missing/invalid CSRF rejection, cookie-only authentication, and bearer-only rejection.
- Password change and account deletion with current-password checks.
- Cross-user access to saved jobs.
- Role skill aliases, degree parsing, experience calculations, no-score behavior for insufficient recognized information, and PDF/DOCX generation.

`UserIsolationIntegrationTest` covers saved-job ownership. The synthetic journey also checks that a second account receives empty profile subsection collections and cannot read another account's job, analysis, resume, or application.

## Frontend

```powershell
cd frontend
npm run build
npm run lint
```

`build` runs TypeScript project checks and Vite production bundling. `lint` currently completes with warnings in shared auth/theme exports and existing date/effect patterns; it is not warning-free.

## Browser and PostgreSQL verification

Run the maintained synthetic account journey against a locally running backend and frontend. Start the H2 backend and Vite frontend in separate terminals, then from the repository root run:

```powershell
node e2e_tests/secure_local_journey.js
```

This journey creates disposable randomized synthetic accounts, verifies an HttpOnly cookie and no JWT in local storage, checks skill evidence and unclassified requirements, creates a resume, checks PDF/DOCX signatures, verifies account separation for jobs and applications, and exercises mobile-width navigation, exports, application tracking, password change, logout, and password-confirmed account deletion in Chromium. It refreshes CSRF tokens before each write to match the server's cookie behavior. Do not use production or real applicant accounts for it.

The full local setup uses Docker Compose from the repository root:

```powershell
docker compose up --build
```

After it starts, verify `/actuator/health`, run the synthetic journey with `E2E_API_URL` and `E2E_WEB_URL` pointed at the Compose ports, then restart Compose and confirm persisted data remains. The `e2e_tests` screenshots and reports dated October 2026 are historical and should not be used as evidence for current source.

For Compose, set the browser URL to Nginx's port and keep the API base with its trailing slash:

```powershell
$env:E2E_API_URL = 'http://localhost:8080/api/v1/'
$env:E2E_WEB_URL = 'http://localhost:5173'
node e2e_tests/secure_local_journey.js
```

H2 tests and the local browser journey do not prove PostgreSQL compatibility, Compose networking, or restart persistence. Mark those checks complete only after they actually run against the Compose stack.

## Test artifacts and applicant data

Use generated synthetic accounts and profile records. Never commit `.env`, tokens, passwords, production records, or exports containing real applicant information. Historical screenshots and reports are not guaranteed to match the current UI or security behavior.
