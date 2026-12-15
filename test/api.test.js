import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, before, after } from 'node:test';
import { COURSE_LEVELS, COURSE_LEVEL_XP } from '../course-content.js';

let server;
let directory;
let baseUrl;
let serverOutput = '';

before(async () => {
  directory = await mkdtemp(join(tmpdir(), 'cyberwise-api-'));
  const portProbe = createServer();
  const port = await new Promise((resolve, reject) => {
    portProbe.once('error', reject);
    portProbe.listen(0, '127.0.0.1', () => {
      const { port: selectedPort } = portProbe.address();
      portProbe.close(error => error ? reject(error) : resolve(selectedPort));
    });
  });
  baseUrl = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ['app.js'], {
    cwd: new URL('..', import.meta.url),
    env: {
      ...process.env,
      PORT: String(port),
      CYBERWISE_DB: join(directory, 'test.sqlite'),
      SESSION_SECRET: 'test-only-session-secret-for-cyberwise-api',
      CYBERWISE_ADMIN_EMAIL: '',
      CYBERWISE_ADMIN_PASSWORD: '',
      CYBERWISE_ADMIN_NAME: ''
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  server.stdout.setEncoding('utf8');
  server.stderr.setEncoding('utf8');
  server.stdout.on('data', chunk => { serverOutput += chunk; });
  server.stderr.on('data', chunk => { serverOutput += chunk; });

  for (let attempt = 0; attempt < 60; attempt++) {
    if (server.exitCode !== null) {
      throw new Error(`Test server exited during startup:\n${serverOutput}`);
    }
    try {
      const response = await fetch(`${baseUrl}/api/v1/courses`, { signal: AbortSignal.timeout(1000) });
      if (response.status === 401) {
        return;
      }
    } catch {
      await new Promise(resolve => setTimeout(resolve, 250));
    }
  }
  throw new Error(`Test server did not start:\n${serverOutput}`);
});

after(async () => {
  if (server && server.exitCode === null) {
    const exited = once(server, 'exit');
    server.kill();
    await exited;
  }
  if (directory) {
    await rm(directory, { recursive: true, force: true });
  }
});

test('native API shares learner data with the website and protects quiz answers', async () => {
  const guestCourses = await fetch(`${baseUrl}/api/v1/courses`);
  assert.equal(guestCourses.status, 401);

  const publicGuides = await fetch(`${baseUrl}/api/v1/scams`);
  assert.equal(publicGuides.status, 200);
  assert.ok(Array.isArray((await publicGuides.json()).items));

  const website = await fetch(`${baseUrl}/`);
  assert.equal(website.status, 200);
  assert.match(website.headers.get('content-type'), /text\/html/);

  const suffix = Date.now();
  const registration = await fetch(`${baseUrl}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      full_name: 'API Test Learner',
      email: `api-${suffix}@example.test`,
      username: `learner_${suffix}`,
      password: 'TestPassphrase2026',
      confirm: 'TestPassphrase2026'
    })
  });
  assert.equal(registration.status, 201);
  const session = await registration.json();
  assert.ok(session.token);
  assert.equal(session.user.role, undefined);
  const headers = {
    Authorization: `Bearer ${session.token}`,
    'Content-Type': 'application/json'
  };

  const coursesResponse = await fetch(`${baseUrl}/api/v1/courses`, { headers });
  assert.equal(coursesResponse.status, 200);
  const courses = await coursesResponse.json();
  assert.equal(courses.levels.length, COURSE_LEVELS.length);
  assert.equal(courses.levels[0].unlocked, true);

  const quizResponse = await fetch(`${baseUrl}/api/v1/quizzes/${courses.levels[0].id}`, { headers });
  assert.equal(quizResponse.status, 200);
  const quiz = await quizResponse.json();
  assert.equal(quiz.questions.length, COURSE_LEVELS[0].questions.length);
  assert.ok(quiz.questions.every(question => !Object.hasOwn(question, 'correct')));

  const answers = Object.fromEntries(quiz.questions.map((question, index) => [
    String(question.id),
    COURSE_LEVELS[0].questions[index].correct
  ]));
  const submission = await fetch(`${baseUrl}/api/v1/quizzes/${courses.levels[0].id}/submit`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ answers })
  });
  assert.equal(submission.status, 200);
  const result = await submission.json();
  assert.equal(result.percentage, 100);
  assert.equal(result.xp_earned, COURSE_LEVEL_XP);
  assert.equal(result.unlocked_level, 2);
  assert.ok(result.review.every(answer => Object.hasOwn(answer, 'correct_answer')));

  const progressResponse = await fetch(`${baseUrl}/api/v1/progress`, { headers });
  const progress = await progressResponse.json();
  assert.equal(progress.summary.level, 2);
  assert.equal(progress.summary.attempts, 1);
  assert.deepEqual(progress.course.completedLevels, [1]);

  const profileResponse = await fetch(`${baseUrl}/api/v1/profile`, { headers });
  const profile = await profileResponse.json();
  assert.equal(profile.user.username, `learner_${suffix}`);
  assert.equal(profile.avatars.find(avatar => avatar.id === 'civilian').unlocked, true);
  assert.equal(profile.avatars.find(avatar => avatar.id === 'pnp').unlocked, false);
  const lockedAvatar = await fetch(`${baseUrl}/api/v1/profile/avatar`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ avatar_id: 'pnp' })
  });
  assert.equal(lockedAvatar.status, 403);

  const nextPassword = 'NewTestPassphrase2026';
  const passwordChange = await fetch(`${baseUrl}/api/v1/profile/password`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      current_password: 'TestPassphrase2026',
      new_password: nextPassword,
      confirm_password: nextPassword
    })
  });
  assert.equal(passwordChange.status, 200);
  assert.equal((await passwordChange.json()).signed_out, true);
  const oldSession = await fetch(`${baseUrl}/api/v1/courses`, { headers });
  assert.equal(oldSession.status, 401);

  const login = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identity: `learner_${suffix}`, password: nextPassword })
  });
  assert.equal(login.status, 200);
  const renewedSession = await login.json();
  const renewedHeaders = { Authorization: `Bearer ${renewedSession.token}`, 'Content-Type': 'application/json' };
  const logout = await fetch(`${baseUrl}/api/v1/auth/logout`, {
    method: 'POST',
    headers: renewedHeaders,
    body: '{}'
  });
  assert.equal(logout.status, 200);
  const revoked = await fetch(`${baseUrl}/api/v1/courses`, { headers: renewedHeaders });
  assert.equal(revoked.status, 401);
});
