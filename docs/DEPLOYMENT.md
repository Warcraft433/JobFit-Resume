# Public Deployment Guide

**Deferred draft:** no public deployment has been created or verified. This guide describes a proposed Vercel/Render/Neon setup from an earlier phase; treat provider names, sample URLs, service settings, and plan limits below as unverified until the deployment work is resumed and rechecked. The current project completion phase is local-only.

This is a free-tier demo configuration, not an uptime-guaranteed production service. Render spins down a free web service after 15 minutes without inbound traffic; waking it takes about a minute. Render's free PostgreSQL expires after 30 days, so this setup uses Neon instead. Neon Free currently includes 100 compute-hours per project each month and 1 GB database storage per project. Vercel Hobby is for personal, non-commercial use. Review the current [Render free limits](https://render.com/docs/free), [Neon Free plan limits](https://neon.com/blog/neon-free-plan-1-gb-per-project), and [Vercel Hobby terms](https://vercel.com/docs/plans/hobby) before launch because provider limits can change.

## 1. Rotate exposed credentials

The repository previously contained credential-like defaults. Rotate any real database credentials and signing keys that were ever committed. The deployment must use newly generated secrets. Git history may still contain prior values, so rotation is necessary even after the current files are cleaned up.

Generate a JWT secret locally (do not commit it):

```bash
openssl rand -base64 48
```

## 2. Create the Neon database

1. Create a PostgreSQL project in Neon and keep its default database and role.
2. Copy the **pooled** connection details. Select SSL mode `require`.
3. Convert the host connection string to JDBC format for Render:

```text
jdbc:postgresql://<pooled-host>/<database>?sslmode=require
```

Set the database username and password separately in Render. The backend runs Flyway migrations at startup; do not create the application tables manually.

## 3. Deploy the backend to Render

Create a Web Service connected to this GitHub repository:

- Root Directory: `backend`
- Runtime: Docker
- Dockerfile: `Dockerfile`
- Health Check Path: `/actuator/health`
- Region: choose a region near the Neon database

Set these environment variables in Render:

| Variable | Value |
| --- | --- |
| `SPRING_PROFILES_ACTIVE` | `prod` |
| `DATABASE_URL` | Neon pooled JDBC URL from step 2 |
| `DATABASE_USERNAME` | Neon database role |
| `DATABASE_PASSWORD` | Neon role password |
| `JWT_SECRET` | Newly generated random secret |
| `CORS_ALLOWED_ORIGINS` | Exact Vercel production origin, for example `https://jobfit-resume.vercel.app` |
| `SESSION_COOKIE_SECURE` | `true` |
| `DB_POOL_MAX_SIZE` | `3` |
| `DB_POOL_MIN_IDLE` | `0` |

Let Render provide `PORT`; the Spring configuration uses it when `SERVER_PORT` is unset. Record the service URL. The Vercel rewrite is currently configured for `https://jobfit-resume-api-warcraft433.onrender.com`; if Render assigns a different service URL, update `frontend/vercel.json` before deploying the frontend.

Wait for the first deployment and confirm `https://<render-service>/actuator/health` returns a healthy response. Check Render logs for a successful Flyway migration and database connection.

## 4. Deploy the frontend to Vercel

Create a Vercel project from the same GitHub repository:

- Root Directory: `frontend`
- Framework: Vite
- Install Command: `npm ci`
- Build Command: `npm run build`
- Output Directory: `dist`
- Hobby plan: suitable only for personal/non-commercial portfolio use

The checked-in [vercel.json](../frontend/vercel.json) routes `/api/*` to the Render API and sends other paths to the React app. Confirm its API destination matches the Render service URL. Deploy once to obtain the production Vercel URL, then set Render's `CORS_ALLOWED_ORIGINS` to that exact `https://` origin and redeploy the backend.

The app uses `/api/v1` by default, so no API secret or backend URL is embedded in the frontend bundle. Never put database credentials or `JWT_SECRET` in a `VITE_*` variable.

## 5. Production smoke checks

Run these checks against the public URLs after both services are deployed:

1. Open the Vercel URL and refresh `/login`, `/dashboard`, and `/profile` directly; each should load the SPA.
2. Register a new account, reload the page, and confirm the session remains authenticated without a token in local storage.
3. Confirm browser developer tools show the `jobfit_token` cookie as `HttpOnly`, `Secure`, and `SameSite=Lax`; confirm the `XSRF-TOKEN` cookie is present and state-changing requests include `X-XSRF-TOKEN`.
4. Save and reload profile data; analyze a job; generate a resume; download PDF and DOCX; create and update an application.
5. Register a second account and confirm it cannot read the first account's jobs, profile, resumes, or applications.
6. Log out, reload a protected URL, and confirm the app returns to login.
7. Check Render logs for database errors and browser tools for failed `/api/*` requests, CORS errors, or mixed-content warnings.

Do not publish a deployment URL as verified until these checks pass. Render free services can have a cold start after idle time, and Neon can suspend database compute when monthly limits are reached. Check provider usage dashboards periodically; upgrade compute/database if this app needs reliable availability or durable production data.
