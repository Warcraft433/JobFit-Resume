# JobFit public deployment

[Live demo](https://jobfit-warcraft433.onrender.com/) · [Spring Boot health](https://jobfit-api-warcraft433.onrender.com/actuator/health)

The [Render Blueprint](../render.yaml) builds the React static site and Docker API from main. Both use HTTPS. Browser requests go to /api/v1 on the frontend origin. The API rewrite precedes the React Router fallback so session cookies and CSRF tokens work on one origin.

## Database and secrets

Use a dedicated Neon PostgreSQL 16 project in Singapore with pooling enabled. Enter the following values in Render's Blueprint setup.

- DATABASE_URL follows the format `jdbc:postgresql://<pooled-host>/jobfit?sslmode=verify-full&sslfactory=org.postgresql.ssl.DefaultJavaSSLFactory`.
- DATABASE_USERNAME and DATABASE_PASSWORD come from the Neon connection panel. Keep credentials out of the URL and repository.
- Render generates JWT_SECRET. Rotate any previously exposed credentials before reuse.

## Deploy and verify

Apply the Blueprint once per environment. For a new environment, match the API rewrite destination and CORS_ALLOWED_ORIGINS to the assigned service URLs. Verify Flyway migration success, the health response and both service deployments. Keep the database credentials on the API only.

Render's free API can sleep after 15 minutes of inactivity. Allow several minutes for Java to start. The Neon free project showed 1 GB of storage at creation and scales down when idle. Monitor usage in both dashboards.

## Public smoke checks

Run these checks against the public URLs after both services are deployed:

1. Open the Render site URL and refresh `/login`, `/dashboard`, and `/profile` directly; each should load the SPA.
2. Register a new account, reload the page, and confirm the session remains authenticated without a token in local storage.
3. Confirm browser developer tools show the `jobfit_token` cookie as `HttpOnly`, `Secure`, and `SameSite=Lax`; confirm the `XSRF-TOKEN` cookie is present and state-changing requests include `X-XSRF-TOKEN`.
4. Save and reload profile data; analyze a job; generate a resume; download PDF and DOCX; create and update an application.
5. Register a second account and confirm it cannot read the first account's jobs, profile, resumes, or applications.
6. Log out and reopen a protected page to confirm it requires login.
7. Check the browser and API logs for failed requests, CORS or database errors.
