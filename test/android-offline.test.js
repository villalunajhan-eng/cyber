import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import vm from 'node:vm';

const appScriptUrl = new URL('../android/app/src/main/assets/app.js', import.meta.url);
const courseContentUrl = new URL('../android/app/src/main/assets/course-content.json', import.meta.url);
const newsCatalogUrl = new URL('../android/app/src/main/assets/news-briefings.json', import.meta.url);

async function createAppHarness(initialUser = null, initialPath = '/', initialSession = null) {
  const script = await readFile(appScriptUrl, 'utf8');
  const courseContent = JSON.parse(await readFile(courseContentUrl, 'utf8'));
  const newsCatalog = JSON.parse(await readFile(newsCatalogUrl, 'utf8'));
  const handlers = new Map();
  const attempts = [];
  let localUser = initialUser;
  const location = { pathname: initialPath, search: '' };
  const setLocation = (value) => {
    const url = new URL(value, 'https://appassets.androidplatform.net/');
    location.pathname = url.pathname;
    location.search = url.search;
  };
  const app = {
    innerHTML: '',
    addEventListener: (name, handler) => handlers.set(name, handler),
    insertAdjacentHTML: (_position, value) => { app.innerHTML += value; },
  };
  const body = { className: '' };
  const documentElement = { lang: 'en', dataset: {} };
  const window = {
    addEventListener: (name, handler) => handlers.set(`window:${name}`, handler),
    CyberWiseViews: {
      landing: () => '<section>landing</section>',
      dashboard: () => '<section>dashboard</section>',
      courseCatalog: () => '<section>courses</section>',
      quizPage: () => '<form class="quiz-form"></form>',
    },
  };
  const offlineNative = {
    getActiveUser: () => JSON.stringify(localUser),
    registerLocal: (fullName, email, username) => {
      localUser = {
        id: 'local-account-1',
        local_id: 'local-account-1',
        full_name: fullName,
        email,
        username,
      };
      return JSON.stringify(localUser);
    },
    loginLocal: (identity, password) => {
      if (!localUser
          || ![localUser.email, localUser.username].some((value) => value.toLowerCase() === identity.toLowerCase())
          || password !== 'SafePassword2026') {
        return JSON.stringify({ error: 'No matching account and password are saved on this device.' });
      }
      return JSON.stringify(localUser);
    },
    saveRemoteAccount: () => JSON.stringify({ saved: true }),
    setToken: () => JSON.stringify({ saved: true }),
    cache: () => JSON.stringify({ saved: true }),
    cached: () => '',
    saveAttempt: (payload) => {
      attempts.push(JSON.parse(payload));
      return JSON.stringify({ saved: true });
    },
    pendingCount: () => String(attempts.length),
    rejectedCount: () => '0',
    syncAccount: () => {},
    clearActiveAccount: () => JSON.stringify({ cleared: true }),
    updateActivePassword: () => JSON.stringify({ saved: true }),
  };
  const nativeApi = {
    getSession: () => JSON.stringify(initialSession || { token: '', user: null }),
    request: (id) => window.__apiResponse(id, 0, '{}', 'offline'),
    saveSession: () => true,
    clearSession: () => {},
  };
  window.CyberWiseApi = nativeApi;
  window.CyberWiseNative = offlineNative;
  const context = {
    window,
    document: {
      body,
      documentElement,
      getElementById: () => app,
    },
    location,
    history: {
      pushState: (_state, _title, url) => setLocation(url),
      replaceState: (_state, _title, url) => setLocation(url),
    },
    navigator: { onLine: false },
    URLSearchParams,
    FormData: class {
      constructor(form) { this.form = form; }
      entries() { return Object.entries(this.form.values); }
    },
    crypto: { randomUUID },
    fetch: async (path) => ({
      ok: true,
      json: async () => path === '/news-briefings.json' ? newsCatalog : courseContent,
    }),
    console,
    setTimeout,
    clearTimeout,
  };
  vm.runInNewContext(script, context, { filename: 'android/app/src/main/assets/app.js' });
  await new Promise((resolve) => setImmediate(resolve));
  return { app, body, documentElement, handlers, location, nativeApi, window, attempts, get localUser() { return localUser; } };
}

test('start page uses the website splash without rendering the old landing hero', async () => {
  const harness = await createAppHarness();
  assert.equal(harness.body.className, 'start-learning-body');
  assert.match(harness.app.innerHTML, /class="start-learning-overlay"/);
  assert.doesNotMatch(harness.app.innerHTML, /class="app-frame start-learning-page"|<section>landing<\/section>/);
});

test('offline registration creates a local account and saves answer-key-free quiz attempts', async () => {
  const harness = await createAppHarness();
  const form = {
    dataset: { form: 'register' },
    values: {
      full_name: 'Offline Learner',
      email: 'offline@example.test',
      username: 'offline_learner',
      password: 'SafePassword2026',
      confirm: 'SafePassword2026',
    },
    getAttribute: () => null,
    querySelector: () => ({ disabled: false, isConnected: true }),
  };
  await harness.handlers.get('submit')({
    target: { closest: () => form },
    preventDefault() {},
  });
  assert.equal(harness.localUser.email, 'offline@example.test');
  assert.match(harness.app.innerHTML, /Offline mode/);
  assert.match(harness.app.innerHTML, /dashboard/);

  const courses = await harness.window.CyberWiseApp.request('GET', '/api/v1/courses');
  assert.equal(courses.levels.length, 11);
  const quiz = await harness.window.CyberWiseApp.request('GET', '/api/v1/quizzes/1');
  assert.equal(quiz.questions.length, 5);
  assert.ok(quiz.questions.every((question) => !Object.hasOwn(question, 'correct')));

  const answers = Object.fromEntries(quiz.questions.map((question) => [question.id, 'A']));
  const saved = await harness.window.CyberWiseApp.request(
    'POST',
    '/api/v1/quizzes/1/submit',
    { answers },
  );
  assert.equal(saved.offline_saved, true);
  assert.equal(harness.attempts.length, 1);
  assert.equal(harness.attempts[0].course_level, 1);
  assert.equal(harness.attempts[0].answers.length, quiz.questions.length);
  assert.ok(harness.attempts[0].answers.every((answer) =>
    answer.question_key && !Object.hasOwn(answer, 'correct')));
});

test('a saved offline account can sign in without a connection', async () => {
  const savedUser = {
    id: 'local-account-1',
    local_id: 'local-account-1',
    full_name: 'Offline Learner',
    email: 'offline@example.test',
    username: 'offline_learner',
  };
  const harness = await createAppHarness(savedUser);
  harness.location.pathname = '/login';
  const form = {
    dataset: { form: 'login' },
    values: { identity: 'offline_learner', password: 'SafePassword2026' },
    getAttribute: () => null,
    querySelector: () => ({ disabled: false, isConnected: true }),
  };
  await harness.handlers.get('submit')({
    target: { closest: () => form },
    preventDefault() {},
  });
  assert.equal(harness.location.pathname, '/dashboard');
  assert.match(harness.app.innerHTML, /Offline mode/);
});

test('Android sign-in shows an explicit spinner while the request is pending', async () => {
  const harness = await createAppHarness(null, '/login');
  let requestId;
  harness.nativeApi.request = (id) => { requestId = id; };
  const classes = new Set();
  const button = {
    disabled: false,
    isConnected: true,
    dataset: {},
    innerHTML: '',
    textContent: 'Sign in to CyberWise',
    classList: {
      add: (name) => classes.add(name),
      contains: (name) => classes.has(name),
      remove: (name) => classes.delete(name),
    },
    setAttribute() {},
    removeAttribute() {},
  };
  const form = {
    dataset: { form: 'login' },
    values: { identity: 'learner', password: 'SafePassword2026' },
    getAttribute: () => null,
    querySelector: () => button,
  };
  const submission = harness.handlers.get('submit')({
    target: { closest: () => form },
    preventDefault() {},
  });

  assert.ok(requestId);
  assert.equal(button.disabled, true);
  assert.ok(classes.has('is-loading'));
  assert.match(button.innerHTML, /class="auth-submit-spinner"/);
  assert.match(button.innerHTML, /Signing in…/);

  harness.window.__apiResponse(requestId, 401, JSON.stringify({ error: 'Invalid account.' }), '');
  await submission;
  assert.equal(button.disabled, false);
  assert.equal(button.textContent, 'Sign in to CyberWise');
  assert.equal(classes.has('is-loading'), false);
});

test('guest access uses offline content without saving accounts, quiz attempts, or progress', async () => {
  const harness = await createAppHarness(null, '/login');
  assert.match(harness.app.innerHTML, /data-guest-login/);
  await harness.handlers.get('click')({
    target: { closest: (selector) => selector === '[data-guest-login]' ? {} : null },
    preventDefault() {},
  });

  assert.equal(harness.location.pathname, '/dashboard');
  assert.match(harness.app.innerHTML, /Guest mode/);
  assert.doesNotMatch(harness.app.innerHTML, /data-sync-now/);
  assert.equal(harness.localUser, null);

  const news = await harness.window.CyberWiseApp.request('GET', '/api/v1/news');
  assert.ok(news.items.length > 0);
  assert.ok(news.items.every((item) => item.id > 0));
  const topicNews = await harness.window.CyberWiseApp.request(
    'GET',
    `/api/v1/news?topic=${encodeURIComponent(news.items[0].topic)}`,
  );
  assert.ok(topicNews.items.length > 0);
  assert.ok(topicNews.items.every((item) => item.topic === news.items[0].topic));
  const article = await harness.window.CyberWiseApp.request(
    'GET',
    `/api/v1/news/${news.items[0].id}`,
  );
  assert.equal(article.item.slug, news.items[0].slug);
  assert.ok(article.item.content.length > 0);

  const courses = await harness.window.CyberWiseApp.request('GET', '/api/v1/courses');
  assert.deepEqual(courses.levels.filter((level) => level.unlocked).map((level) => level.course_level), [1]);
  await assert.rejects(
    harness.window.CyberWiseApp.request('GET', '/api/v1/quizzes/2'),
    /Clear the previous level online/,
  );
  const quiz = await harness.window.CyberWiseApp.request('GET', '/api/v1/quizzes/1');
  const answers = Object.fromEntries(quiz.questions.map((question) => [question.id, 'A']));
  const result = await harness.window.CyberWiseApp.request(
    'POST',
    '/api/v1/quizzes/1/submit',
    { answers },
  );
  assert.equal(result.guest_completed, true);
  assert.equal(harness.attempts.length, 0);

  const progress = await harness.window.CyberWiseApp.request('GET', '/api/v1/progress');
  assert.equal(progress.summary.xp, 0);
  assert.equal(progress.summary.attempts, 0);
});

test('offline quiz pages are marked so the mascot can be hidden', async () => {
  const savedUser = {
    id: 'local-account-1',
    local_id: 'local-account-1',
    full_name: 'Offline Learner',
    email: 'offline@example.test',
    username: 'offline_learner',
  };
  const harness = await createAppHarness(savedUser, '/quiz/1');
  assert.match(harness.body.className, /\boffline-mode\b/);
});

test('offline Android quizzes use bundled Tagalog question and choice text when selected', async () => {
  const savedUser = {
    id: 'local-account-1',
    local_id: 'local-account-1',
    full_name: 'Offline Learner',
    email: 'offline@example.test',
    username: 'offline_learner',
    language: 'tl',
  };
  const harness = await createAppHarness(savedUser, '/quiz/1', {
    token: 'offline-token',
    user: savedUser,
    offline: true,
  });
  const quiz = await harness.window.CyberWiseApp.request('GET', '/api/v1/quizzes/1');
  const bundledQuestion = JSON.parse(await readFile(courseContentUrl, 'utf8')).levels[0].questions[0];
  assert.equal(harness.documentElement.lang, 'tl-PH');
  assert.equal(harness.documentElement.dataset.language, 'tl');
  assert.equal(quiz.questions[0].question, bundledQuestion.questionTl);
  assert.deepEqual(quiz.questions[0].choices, bundledQuestion.choicesTl);
});
