// Secure local smoke/journey check. Requires backend on :8080 and frontend on :3000.
// Uses generated, disposable synthetic accounts; never prints passwords or tokens.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { chromium, request } = require('../frontend/node_modules/playwright');

const API = process.env.E2E_API_URL || 'http://localhost:8080/api/v1/';
const WEB = process.env.E2E_WEB_URL || 'http://localhost:3000';
const nonce = crypto.randomBytes(8).toString('hex');
const password = `LocalJourney-${crypto.randomBytes(10).toString('hex')}!`;

async function account(email, name) {
  const client = await request.newContext({ baseURL: API });
  const csrfResponse = await client.get('auth/csrf');
  assert.equal(csrfResponse.status(), 200, 'CSRF token endpoint responds');
  const csrf = (await csrfResponse.json()).data;
  const register = await client.post('auth/register', {
    data: { fullName: name, email, password },
    headers: { 'X-XSRF-TOKEN': csrf },
  });
  assert.equal(register.status(), 200, 'registration succeeds');
  const cookies = await client.storageState();
  const csrfCookie = cookies.cookies.find(c => c.name === 'XSRF-TOKEN')?.value;
  if (csrfCookie !== csrf) console.error('CSRF cookie did not match response token after registration');
  assert.ok(cookies.cookies.some(c => c.name === 'jobfit_token' && c.httpOnly), 'JWT is stored in an HttpOnly cookie');
  const me = await client.get('auth/me');
  if (me.status() !== 200) console.error(`Cookie auth check after registration returned ${me.status()}`);
  return { client, csrf };
}

async function json(client, method, path, csrf, data) {
  if (['post', 'put', 'patch', 'delete'].includes(method)) {
    const tokenResponse = await client.get('auth/csrf');
    csrf = (await tokenResponse.json()).data;
  }
  const response = await client[method](path.replace(/^\/+/, ''), {
    ...(data === undefined ? {} : { data }),
    headers: ['post', 'put', 'patch', 'delete'].includes(method) ? { 'X-XSRF-TOKEN': csrf } : {},
  });
  return response;
}

async function run() {
  const emailA = `synthetic-a-${nonce}@example.test`;
  const emailB = `synthetic-b-${nonce}@example.test`;
  const a = await account(emailA, 'Synthetic Candidate A');
  try {
    const duplicate = await json(a.client, 'post', '/auth/register', a.csrf,
      { fullName: 'Duplicate', email: emailA, password });
    assert.notEqual(duplicate.status(), 200, 'duplicate registration is rejected');

    const skill = await json(a.client, 'post', '/profile/skills', a.csrf,
      { skillName: 'Java', category: 'BACKEND', proficiency: 'INTERMEDIATE', yearsExperience: 1, notes: 'Built a coursework REST API' });
    assert.equal(skill.status(), 200, 'candidate skill is saved');
    const profile = await json(a.client, 'put', '/profile', a.csrf, {
      professionalHeadline: 'Early-career Java developer', contactEmail: emailA, city: 'Pune', country: 'India',
      professionalSummary: 'Computer science graduate building Java applications.',
    });
    assert.equal(profile.status(), 200, 'profile is saved');
    const experience = await json(a.client, 'post', '/experience', a.csrf, {
      employer: 'Synthetic Internship Studio', jobTitle: 'Java Intern', startDate: '2025-01', endDate: '2025-06',
      description: 'Built Java and SQL features with a small team.', technologies: 'Java, SQL',
    });
    assert.equal(experience.status(), 200, 'internship experience is saved');
    const education = await json(a.client, 'post', '/education', a.csrf, {
      institution: 'Synthetic University', degree: 'Bachelor of Technology', fieldOfStudy: 'Computer Science',
      coursework: 'Data Structures, Database Systems', startDate: '2022', endDate: '2026',
    });
    assert.equal(education.status(), 200, 'education and coursework are saved');
    const project = await json(a.client, 'post', '/projects', a.csrf, {
      name: 'Synthetic Java API', description: 'A Java REST API for coursework.', technicalStack: 'Java, Spring Boot',
      responsibilities: 'Designed endpoints and validation', outcomes: 'Documented API behavior', category: 'ACADEMIC',
    });
    assert.equal(project.status(), 200, 'coursework project is saved');
    const certification = await json(a.client, 'post', '/certifications', a.csrf,
      { name: 'Synthetic SQL Fundamentals', issuer: 'Synthetic Learning', description: 'SQL query practice' });
    assert.equal(certification.status(), 200, 'certification is saved');
    const achievement = await json(a.client, 'post', '/achievements', a.csrf,
      { title: 'Synthetic Coding Challenge Finalist', issuer: 'Synthetic Challenge', description: 'Java problem solving' });
    assert.equal(achievement.status(), 200, 'achievement is saved');

    const jobResponse = await json(a.client, 'post', '/jobs', a.csrf, {
      company: 'Synthetic Demo Ltd', jobTitle: 'Java Developer', location: 'India',
      jobDescription: 'Requirements:\n- Java and Spring Boot skills are required.\n- Ability to explain complex processes to customers.\nPreferred:\n- Clear stakeholder communication.',
    });
    assert.equal(jobResponse.status(), 200, 'target role is saved');
    const job = (await jobResponse.json()).data;
    const analyzed = await json(a.client, 'post', `/jobs/${job.id}/analyze`, a.csrf);
    assert.equal(analyzed.status(), 200, 'analysis completes');
    const analysis = (await analyzed.json()).data;
    assert.ok(analysis.coverage && Number.isInteger(analysis.coverage.recognizedRequirements));
    assert.ok(analysis.requirements.some(r => r.matchStatus === 'MATCHED' && r.evidenceSources?.some(s => s.recordType === 'SKILL')),
      'matched skill cites its profile record');
    assert.ok(analysis.requirements.some(r => r.matchStatus === 'NOT_EVALUATED'), 'unsupported bullet requirement is surfaced');
    assert.ok(analysis.scoreDisclaimer.includes('not an ATS score'));
    const savedAnalysisResponse = await a.client.get(`jobs/${job.id}/analysis`);
    assert.equal(savedAnalysisResponse.status(), 200, 'saved analysis can be reopened');
    const savedAnalysis = (await savedAnalysisResponse.json()).data;
    assert.ok(savedAnalysis.requirements.some(r => r.evidenceSources?.some(s => s.recordType === 'SKILL')),
      'saved analysis preserves its evidence snapshot');

    const generated = await json(a.client, 'post', `/jobs/${job.id}/generate-resume`, a.csrf, { templateKey: 'classic' });
    assert.equal(generated.status(), 200, 'resume version is generated');
    const version = (await generated.json()).data;
    assert.equal(version.content.professionalSummary, 'Computer science graduate building Java applications.', 'resume uses the saved profile summary');
    const pdf = await a.client.get(`resume-versions/${version.id}/export/pdf`);
    const docx = await a.client.get(`resume-versions/${version.id}/export/docx`);
    const pdfBytes = await pdf.body();
    assert.equal(pdf.status(), 200, `PDF export responds successfully (${pdf.status()})`);
    assert.ok(pdfBytes.subarray(0, 4).toString().startsWith('%PDF'), `PDF export is readable (${pdf.headers()['content-type']})`);
    assert.equal((await docx.body()).subarray(0, 2).toString(), 'PK', 'DOCX export is a valid OOXML archive');

    const application = await json(a.client, 'post', '/applications', a.csrf,
      { jobId: job.id, status: 'SAVED', notes: 'Synthetic E2E record' });
    assert.equal(application.status(), 200, 'application is tracked');
    const applications = await a.client.get('applications');
    assert.ok((await applications.json()).data.some(item => item.jobId === job.id));

    const b = await account(emailB, 'Synthetic Candidate B');
    try {
      assert.equal((await b.client.get('profile')).status(), 200);
      assert.equal((await (await b.client.get('profile')).json()).data.professionalHeadline, null, 'profile is isolated');
      for (const resource of ['profile/skills', 'experience', 'education', 'projects', 'certifications', 'achievements', 'jobs', 'resumes', 'applications']) {
        assert.deepEqual((await (await b.client.get(resource)).json()).data, [], `${resource} is isolated to its owner`);
      }
      assert.equal((await b.client.get('jobs')).status(), 200);
      assert.equal((await b.client.get(`jobs/${job.id}`)).status(), 404, 'second account cannot read first account job');
      assert.equal((await b.client.get(`jobs/${job.id}/analysis`)).status(), 404, 'second account cannot read first account analysis');
      assert.equal((await b.client.get(`resumes/${version.resumeId}`)).status(), 404, 'second account cannot read first account resume');
      assert.equal((await b.client.get(`applications/${(await application.json()).data.id}`)).status(), 404, 'second account cannot read first account application');
    } finally { await b.client.dispose(); }

    const logout = await json(a.client, 'post', '/auth/logout', a.csrf);
    assert.equal(logout.status(), 200, 'logout succeeds');
    assert.notEqual((await a.client.get('auth/me')).status(), 200, 'logout ends authenticated access');
  } finally { await a.client.dispose(); }

  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const browserEmail = `browser-${nonce}@example.test`;
    const browserPassword = `BrowserUpdated-${nonce}!`;
    await page.goto(`${WEB}/register`);
    await page.getByPlaceholder('Jane Doe').fill('Browser Synthetic Candidate');
    await page.getByPlaceholder('you@example.com').fill(browserEmail);
    await page.locator('input[type="password"]').nth(0).fill(password);
    await page.locator('input[type="password"]').nth(1).fill(password);
    await page.getByRole('button', { name: 'Create Account' }).click();
    await page.waitForURL('**/dashboard', { timeout: 10000 }).catch(async () => {
      throw new Error(`Browser registration did not reach the dashboard: ${(await page.locator('body').innerText()).slice(0, 500)}`);
    });
    assert.ok(await page.getByRole('heading').first().isVisible(), 'dashboard renders at mobile width');
    assert.equal(await page.evaluate(() => localStorage.getItem('jobfit_token')), null, 'JWT is absent from local storage');
    const browserApi = page.context().request;
    const browserCsrfResponse = await browserApi.get(`${WEB}/api/v1/auth/csrf`);
    const browserCsrf = (await browserCsrfResponse.json()).data;
    const addedSkill = await browserApi.post(`${WEB}/api/v1/profile/skills`, {
      data: { skillName: 'React', category: 'FRONTEND', proficiency: 'INTERMEDIATE', yearsExperience: 1, notes: 'Built course and portfolio interfaces' },
      headers: { 'X-XSRF-TOKEN': browserCsrf },
    });
    assert.equal(addedSkill.status(), 200, 'browser account skill is saved');
    await page.goto(`${WEB}/jobs`);
    await page.getByRole('heading', { name: 'Job description analyzer' }).waitFor();
    await page.getByRole('button', { name: /Analyze requirements/ }).click();
    await page.getByText(/Heuristic fit|No comparable score yet/).waitFor({ timeout: 15000 }).catch(async () => {
      throw new Error(`Analysis did not render: ${(await page.locator('body').innerText()).slice(-700)}`);
    });
    await page.getByText('Requirement evidence').waitFor();
    await page.getByText('React', { exact: true }).first().waitFor();
    await page.setViewportSize({ width: 1440, height: 1000 });
    const screenshots = path.join(__dirname, '..', 'docs', 'screenshots');
    fs.mkdirSync(screenshots, { recursive: true });
    await page.screenshot({ path: path.join(screenshots, 'job-analysis.png'), fullPage: true });
    await page.getByRole('button', { name: /Generate tailored resume/ }).click();
    await page.getByRole('heading', { name: 'Resume workspace' }).waitFor();
    await page.getByRole('button', { name: 'Save resume' }).click();
    await page.getByRole('button', { name: 'A4 PDF Export' }).waitFor();
    const pdfDownload = page.waitForEvent('download');
    await page.getByRole('button', { name: 'A4 PDF Export' }).click();
    assert.ok((await pdfDownload).suggestedFilename().endsWith('.pdf'));
    const docxDownload = page.waitForEvent('download');
    await page.getByRole('button', { name: 'DOCX Export' }).click();
    assert.ok((await docxDownload).suggestedFilename().endsWith('.docx'));
    await page.getByRole('link', { name: 'Job Tracker' }).click();
    await page.getByRole('button', { name: /Track New Application/ }).click();
    await page.locator('select').first().selectOption({ index: 1 });
    await page.getByRole('button', { name: 'Save Application' }).click();
    await page.getByText('Total Tracked').waitFor();
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`${WEB}/settings`);
    await page.locator('#current-password').fill(password);
    await page.locator('#new-password').fill(browserPassword);
    await page.locator('#confirm-password').fill(browserPassword);
    await page.getByRole('button', { name: 'Change password' }).click();
    await page.getByRole('status').getByText('Password changed successfully.').waitFor();
    await page.locator('button[title="Log out"]').click();
    await page.waitForURL('**/login');
    await page.getByPlaceholder('you@example.com').fill(browserEmail);
    await page.locator('input[type="password"]').fill(browserPassword);
    await page.getByRole('button', { name: 'Sign In' }).click();
    await page.waitForURL('**/dashboard');
    await page.goto(`${WEB}/settings`);
    page.on('response', async res => { if (res.url().includes('/auth/account')) console.log(`Account deletion API response: ${res.status()} ${JSON.stringify((await res.json().catch(() => ({}))).message || '')}`); });
    await page.getByRole('button', { name: 'Delete my account' }).click();
    await page.locator('#delete-password').fill(browserPassword);
    await page.getByRole('button', { name: 'Permanently delete account' }).click();
    await page.waitForURL('**/', { timeout: 10000 }).catch(async () => {
      throw new Error(`Account deletion did not finish: ${(await page.locator('body').innerText()).slice(-400)}`);
    });
    console.log('Secure synthetic API journey and responsive browser smoke checks passed.');
  } finally { await browser.close(); }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
