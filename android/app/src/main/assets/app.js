(() => {
  'use strict';

  const app = document.getElementById('app');
  const nativeApi = window.CyberWiseApi;
  const offlineNative = window.CyberWiseNative;
  const pending = new Map();
  let requestId = 0;
  let session = null;
  let pageVersion = 0;
  let offlineMode = false;
  let syncNotice = '';
  let bundledCourseContent;
  let bundledNewsCatalog;
  const quizMetadata = new Map();
  const quizQuestions = new Map();

  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
  const user = () => session?.user || null;
  const requestOnline = (method, path, payload) => new Promise((resolve, reject) => {
    if (!nativeApi) {
      reject(new Error('The bundled app bridge is unavailable. Please reinstall the app.'));
      return;
    }
    const id = ++requestId;
    const authenticationRequest = path === '/api/v1/auth/login' || path === '/api/v1/auth/register';
    const timeout = setTimeout(() => {
      if (!pending.has(id)) return;
      pending.delete(id);
      const error = new Error('The CyberWise server did not respond in time. Check your connection and try again.');
      error.networkError = true;
      reject(error);
    }, authenticationRequest ? 185000 : path === '/api/v1/quiz/speech' ? 215000 : 95000);
    pending.set(id, {
      resolve: (value) => { clearTimeout(timeout); resolve(value); },
      reject: (error) => { clearTimeout(timeout); reject(error); },
    });
    try {
      nativeApi.request(String(id), method, path, payload ? JSON.stringify(payload) : '');
    } catch (error) {
      pending.delete(id);
      clearTimeout(timeout);
      reject(error);
    }
  });

  const parseNativeResult = (value) => {
    const result = JSON.parse(value || '{}');
    if (result.error) throw new Error(result.error);
    return result;
  };
  const cachedResponse = (path) => {
    if (!offlineNative) return null;
    const cached = offlineNative.cached(path);
    if (!cached) return null;
    const result = JSON.parse(cached);
    if (result.error) throw new Error(result.error);
    const quizMatch = /^\/api\/v1\/quizzes\/(\d+)$/.exec(path);
    if (quizMatch && result.quiz && Array.isArray(result.questions)) {
      quizMetadata.set(quizMatch[1], result.quiz.course_level);
      quizQuestions.set(quizMatch[1], result.questions);
    }
    return result;
  };
  const courseContent = async () => {
    if (!bundledCourseContent) {
      const response = await fetch('/course-content.json');
      if (!response.ok) throw new Error('Bundled course content could not be loaded.');
      bundledCourseContent = await response.json();
    }
    return bundledCourseContent;
  };
  const guestNewsCatalog = async () => {
    if (!bundledNewsCatalog) {
      const response = await fetch('/news-briefings.json');
      if (!response.ok) throw new Error('Bundled cybercrime news could not be loaded.');
      const catalog = await response.json();
      if (!Array.isArray(catalog.items)) throw new Error('Bundled cybercrime news is invalid.');
      bundledNewsCatalog = {
        ...catalog,
        items: catalog.items.map((item, index) => ({ ...item, id: index + 1 })),
      };
    }
    return bundledNewsCatalog;
  };
  const localProgress = (content) => ({
    summary: {
      xp: 0, level: 1, levelXp: 0, nextLevelXp: content.xpPerLevel,
      rank: 'Digital Rookie', nextRank: 'Signal Scout', attempts: 0,
      correct: 0, questions: 0, average: 0, uniqueQuizzes: 0,
    },
    course: {
      completedLevels: [], unlockedLevel: 1, totalLevels: content.levels.length,
      passPercentage: content.passPercentage, xpPerLevel: content.xpPerLevel,
      xpPerCorrectAnswer: 10, xpPerProfileLevel: content.xpPerLevel,
    },
    recent: [],
    achievements: [],
  });
  const offlineRequest = async (method, path, payload) => {
    const [pathname, query] = path.split('?');
    if (method === 'GET') {
      if (session?.guest && (pathname === '/api/v1/news' || /^\/api\/v1\/news\/\d+$/.test(pathname))) {
        const catalog = await guestNewsCatalog();
        const articleMatch = /^\/api\/v1\/news\/(\d+)$/.exec(pathname);
        if (articleMatch) {
          const item = catalog.items.find((entry) => String(entry.id) === articleMatch[1]);
          if (!item) throw new Error('This article is not included in the offline news.');
          return { item };
        }
        const selected = new URLSearchParams(query || '');
        return selected.has('topic')
          ? { ...catalog, items: catalog.items.filter((item) => item.topic === selected.get('topic')) }
          : catalog;
      }
      const guestPrivatePaths = [
        '/api/v1/courses', '/api/v1/dashboard', '/api/v1/profile',
        '/api/v1/progress', '/api/v1/pvp',
      ];
      const cached = session?.guest && guestPrivatePaths.includes(pathname)
        ? null
        : cachedResponse(pathname);
      if (cached) {
        const selected = new URLSearchParams(query || '');
        if (pathname === '/api/v1/news' && selected.has('topic')) {
          return { ...cached, items: cached.items.filter((item) => item.topic === selected.get('topic')) };
        }
        if (pathname === '/api/v1/scams' && selected.has('category')) {
          return {
            ...cached,
            selected: selected.get('category'),
            items: cached.items.filter((item) => item.category === selected.get('category')),
          };
        }
        return cached;
      }
      const articleMatch = /^\/api\/v1\/(news|scams)\/(\d+)$/.exec(pathname);
      if (articleMatch) {
        const catalog = cachedResponse(`/api/v1/${articleMatch[1]}`);
        const item = catalog?.items?.find((entry) => String(entry.id) === articleMatch[2]);
        if (item) return { item };
        throw new Error('This article is not saved for offline reading yet.');
      }
      const content = await courseContent();
      const levels = content.levels.map((level) => ({
        id: level.courseLevel,
        title: level.title,
        description: level.description,
        course_level: level.courseLevel,
        question_count: level.questions.length,
        completed: false,
        unlocked: level.courseLevel === 1,
      }));
      if (pathname === '/api/v1/courses') {
        return {
          levels, practice: [], completedLevels: [], unlockedLevel: 1,
          totalLevels: content.levels.length,
          passPercentage: content.passPercentage, xpPerLevel: content.xpPerLevel,
        };
      }
      if (pathname === '/api/v1/dashboard') {
        return {
          user: { ...user(), avatar_image: '/avatar-12.png' },
          progress: { ...localProgress(content).summary, level: 1 },
          featuredQuiz: levels[0] || null,
          quizCount: levels.length,
          counts: { quizzes: levels.length },
        };
      }
      if (pathname === '/api/v1/progress') return localProgress(content);
      if (pathname === '/api/v1/profile') {
        const avatarNames = [
          ['pnp', 'PNP Police Officer', 8], ['bfp', 'BFP Firefighter', 6],
          ['bjmp', 'BJMP Jail Officer', 7], ['security', 'Security Guard', 2],
          ['nbi', 'NBI Investigator', 10], ['traffic', 'Traffic Enforcer', 4],
          ['coastguard', 'Coast Guard Officer', 9], ['tanod', 'Barangay Tanod', 3],
          ['detective', 'Detective', 11], ['cybercrime', 'Cybercrime Investigator', 12],
          ['responder', 'Emergency Responder', 5], ['civilian', 'Regular Civilian', 1],
        ];
        return {
          user: { ...user(), avatar_id: user().avatar_id || 'civilian' },
          avatars: avatarNames.map(([id, name, required_level], index) => ({
            id, name, required_level, unlocked: required_level === 1,
            image: `/avatar-${String(index + 1).padStart(2, '0')}.png`,
          })),
          level: 1,
        };
      }
      if (pathname === '/api/v1/pvp') {
        return {
          available: false, leaderboard: [], my_rank: null, my_wins: 0,
          quiz_count: levels.length,
          course_bank: {
            levels: content.levels.length,
            questions: content.levels.reduce((total, level) => total + level.questions.length, 0),
          },
          offline: true,
        };
      }
      if (pathname === '/api/v1/scams') return { items: [], categories: [], total: 0 };
      if (pathname === '/api/v1/news') {
        return { items: [], topics: [], news_feed: { updated_at: null, sources: [] }, offline_ready: true };
      }
      const quizMatch = /^\/api\/v1\/quizzes\/(\d+)$/.exec(pathname);
      if (quizMatch) {
        const courses = session?.guest
          ? {
            levels: content.levels.map((item) => ({
              id: item.courseLevel,
              course_level: item.courseLevel,
              unlocked: item.courseLevel === 1,
            })),
          }
          : cachedResponse('/api/v1/courses');
        const level = courses?.levels?.find((item) =>
          String(item.id) === quizMatch[1] || String(item.course_level) === quizMatch[1]);
        const bundledLevel = content.levels.find((item) =>
          item.courseLevel === (level?.course_level || Number(quizMatch[1])));
        if (!bundledLevel) throw new Error('This quiz is not included in the offline course.');
        if (level && !level.unlocked) throw new Error('Clear the previous level online before starting this quiz offline.');
        const quiz = {
          id: level?.id || bundledLevel.courseLevel,
          title: level?.title || bundledLevel.title,
          description: level?.description || bundledLevel.description,
          course_level: bundledLevel.courseLevel,
        };
        const useTagalog = user()?.language === 'tl';
        const questions = bundledLevel.questions.map((question, index) => ({
          id: index + 1,
          question_key: question.questionKey,
          question_version: question.questionVersion,
          question: useTagalog ? question.questionTl : question.question,
          choices: useTagalog ? question.choicesTl : question.choices,
        }));
        quizMetadata.set(String(quiz.id), quiz.course_level);
        quizQuestions.set(String(quiz.id), questions);
        return { quiz, passPercentage: content.passPercentage, questions };
      }
      if (pathname === '/api/v1/news/topics') return { topics: [] };
      if (query && (pathname === '/api/v1/news' || pathname === '/api/v1/scams')) {
        return pathname === '/api/v1/news'
          ? { items: [], topics: [], news_feed: { updated_at: null, sources: [] }, offline_ready: true }
          : { items: [], categories: [], total: 0 };
      }
      throw new Error('This page is not available offline yet.');
    }
    const submitMatch = /^\/api\/v1\/quizzes\/(\d+)\/submit$/.exec(pathname);
    if (method === 'POST' && submitMatch) {
      const id = submitMatch[1];
      const level = quizMetadata.get(id);
      const questions = quizQuestions.get(id);
      if (!level || !questions) throw new Error('Open the offline quiz again before submitting.');
      const answers = questions.map((question) => ({
        question_key: question.question_key,
        question_version: question.question_version,
        answer: payload?.answers?.[String(question.id)],
      }));
      if (answers.some((answer) => !['A', 'B', 'C', 'D'].includes(answer.answer))) {
        throw new Error('Answer every question before submitting.');
      }
      if (session?.guest) return { guest_completed: true, course_level: level };
      throw new Error('Quiz answers need an internet connection to be scored. Use guest mode to practice offline.');
    }
    throw new Error('This action requires an internet connection.');
  };
  const api = async (method, path, payload) => {
    if (session?.offline) {
      offlineMode = true;
      return offlineRequest(method, path, payload);
    }
    try {
      const response = await requestOnline(method, path, payload);
      const quizMatch = /^\/api\/v1\/quizzes\/(\d+)$/.exec(path);
      if (quizMatch && response.quiz && Array.isArray(response.questions)) {
        quizMetadata.set(quizMatch[1], response.quiz.course_level);
        quizQuestions.set(quizMatch[1], response.questions);
      }
      offlineMode = false;
      return response;
    } catch (error) {
      if (!error.networkError) throw error;
      offlineMode = true;
      syncNotice = 'Offline mode. Guest mode is available for practice without a connection.';
      if (method === 'GET' || (method === 'POST' && /\/quizzes\/\d+\/submit$/.test(path))) {
        return offlineRequest(method, path, payload);
      }
      throw error;
    }
  };
  window.__apiResponse = (id, status, body, networkError) => {
    const request = pending.get(Number(id));
    if (!request) return;
    pending.delete(Number(id));
    if (networkError) {
      const error = new Error(`Could not connect to CyberWise: ${networkError}`);
      error.networkError = true;
      request.reject(error);
      return;
    }
    let response;
    try {
      response = JSON.parse(body || '{}');
    } catch {
      request.reject(new Error('CyberWise returned an invalid response. Please try again.'));
      return;
    }
    if (status < 200 || status >= 300) {
      const error = new Error(response.error || 'The request could not be completed.');
      error.status = status;
      request.reject(error);
      return;
    }
    request.resolve(response);
  };

  window.CyberWiseApp = {
    request: api,
    onSyncResult: (value) => {
      try {
        const result = JSON.parse(value || '{}');
        syncNotice = result.error || (result.pending ? result.message : '');
        offlineMode = Boolean(session?.offline);
        const saved = JSON.parse(nativeApi?.getSession() || 'null');
        if (saved?.token && saved?.user) {
          session = saved;
          offlineMode = false;
        }
        if (session) {
          render();
        }
      } catch (error) {
        syncNotice = 'Account sync status could not be read.';
        console.error(error);
      }
    },
  };
  const scriptLoads = new Map();
  const loadScript = (source) => {
    if (scriptLoads.has(source)) return scriptLoads.get(source);
    const loading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = source;
      script.onload = resolve;
      script.onerror = () => reject(new Error(`Could not load bundled script: ${source}`));
      document.head.appendChild(script);
    });
    scriptLoads.set(source, loading);
    return loading;
  };
  const loadQuizCoach = async (version) => {
    await loadScript('/assets/rive.js');
    await loadScript(`/assets/quiz-coach.js?screen=${version}`);
  };

  const setNativeQuizOrientation = (active) => {
    try {
      window.CyberWiseNative?.setQuizOrientation(active);
    } catch (error) {
      console.warn('Could not set quiz orientation.', error);
    }
  };

  const setupGuestQuestionPager = () => {
    const form = document.querySelector('.quiz-form');
    if (!form || form.dataset.guestPagerReady) return;
    const fieldsets = [...form.querySelectorAll('fieldset')];
    const submit = form.querySelector('button[type="submit"],button:not([type])');
    if (!fieldsets.length || !submit) return;
    form.dataset.guestPagerReady = 'true';
    const header = document.createElement('div');
    header.className = 'quiz-header-actions';
    const exit = document.createElement('a');
    exit.className = 'quiz-exit-link';
    exit.href = '/quiz';
    exit.textContent = 'Exit quiz';
    exit.addEventListener('click', (event) => {
      if (form.querySelector('input[type="radio"]:checked')
        && !window.confirm('Exit this quiz? Your answers will be discarded.')) {
        event.preventDefault();
      }
    });
    form.closest('.quiz-screen')?.insertBefore(header, form);
    header.append(exit);
    const progress = document.createElement('p');
    progress.className = 'quiz-question-progress';
    progress.setAttribute('role', 'status');
    const navigation = document.createElement('div');
    navigation.className = 'quiz-question-nav';
    const previous = document.createElement('button');
    previous.type = 'button';
    previous.className = 'quiz-question-prev';
    previous.textContent = 'Previous';
    const next = document.createElement('button');
    next.type = 'button';
    next.className = 'button quiz-question-next';
    next.textContent = 'Next question';
    form.insertBefore(progress, fieldsets[0]);
    form.insertBefore(navigation, submit);
    navigation.append(previous, next, submit);
    let current = 0;
    const show = (index) => {
      current = index;
      fieldsets.forEach((item, itemIndex) => { item.hidden = itemIndex !== current; });
      progress.textContent = `Question ${current + 1} of ${fieldsets.length}`;
      previous.hidden = current === 0;
      next.hidden = current === fieldsets.length - 1;
      submit.hidden = current !== fieldsets.length - 1;
      fieldsets[current].querySelector('legend')?.focus({ preventScroll: true });
    };
    previous.addEventListener('click', () => show(current - 1));
    next.addEventListener('click', () => show(current + 1));
    form.addEventListener('submit', (event) => {
      const firstUnanswered = fieldsets.findIndex((fieldset) =>
        !fieldset.querySelector('input[type="radio"]:checked'));
      if (firstUnanswered < 0) return;
      event.preventDefault();
      show(firstUnanswered);
      progress.textContent = `Question ${firstUnanswered + 1} of ${fieldsets.length} needs an answer before submitting.`;
    });
    show(0);
  };

  const applyNativeGuestQuizMode = () => {
    if (!session?.guest) return;
    document.documentElement.classList.add('native-guest-quiz');
    document.documentElement.classList.add('quiz-mode-active');
    document.querySelector('.quiz-coach')?.remove();
    document.querySelector('.quiz-mode-gate')?.remove();
    setupGuestQuestionPager();
    setNativeQuizOrientation(true);
  };

  const icon = '<svg viewBox="0 0 48 56" aria-hidden="true"><path d="M24 3 43 10v16c0 12-8 20-19 27C13 46 5 38 5 26V10L24 3Z" fill="none" stroke="currentColor" stroke-width="3"/><rect x="16" y="23" width="16" height="14" rx="3" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M19 23v-5a5 5 0 0 1 10 0v5M24 29v3" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>';
  const bottomNav = (active) => `<nav class="dashboard-home-nav" aria-label="Dashboard navigation">
    ${[['pvp','challenge','Challenge'],['news','news','News'],['dashboard','home','Home'],['progress','progress','Progress'],['profile','profile','Profile']].map(([path,iconName,label]) => `<a href="/${path}" aria-label="${label}" class="${active === path ? 'is-active' : ''}" ${active === path ? 'aria-current="page"' : ''}><img src="/menu-icon-${iconName}.webp" alt="" width="44" height="44"></a>`).join('')}
  </nav>`;
  const publicNav = () => `<nav class="public-nav"><a class="brand" href="/"><span class="brand-mark">C</span><span>CyberWise</span></a><div class="navlinks"><a href="/scams">Scam guides</a><a href="/news">Cyber news</a></div><a class="button small" href="/login">Sign in</a></nav>`;
  const offlineNotice = () => {
    if (!offlineMode && !session?.offline && !syncNotice) return '';
    const guest = Boolean(session?.guest);
    const status = syncNotice || (guest
      ? 'Guest mode. Quiz scores and progress are not saved.'
      : 'Offline mode. Sign in and quiz scoring require an internet connection.');
    return `<aside class="offline-notice" role="status"><span><b>${guest ? 'Guest mode' : 'Offline mode'}</b> ${escapeHtml(status)}</span></aside>`;
  };
  const appFrame = (body, extra = '') => `${offlineNotice()}<div class="app-frame ${extra}"><main>${body}</main></div>`;
  const flash = (message) => `<p class="app-error" role="alert">${escapeHtml(message)}</p>`;
  const errorPage = (message) => appFrame(`<section class="section narrow"><p class="eyebrow">CYBERWISE</p><h1>We could not load this page.</h1>${flash(message)}<a class="button" href="/dashboard">Return home</a></section>`);
  const loginWelcome = () => `<div class="login-arrival" role="status" aria-live="polite"><div class="arrival-halo"></div><svg class="guardian-flight" viewBox="0 0 180 150" aria-hidden="true"><defs><linearGradient id="cape" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#43e4ff"/><stop offset="1" stop-color="#4168ff"/></linearGradient><linearGradient id="armor" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#a8d9ff"/></linearGradient></defs><path d="M71 82C44 92 30 115 8 119c18 8 42 6 60-4l18-16Z" fill="url(#cape)" stroke="#69e6ff" stroke-width="3"/><path d="M59 113 39 131l31-8 16-18M46 106 19 109l20-15" fill="none" stroke="#31d5ff" stroke-width="4" stroke-linecap="round"/><path d="M31 115 9 120m30-5-16 9" stroke="#7af3ff" stroke-width="3" stroke-linecap="round"/><path d="M68 88 53 74l10-19 16 18M113 84l19-12-4-19-19 18" fill="url(#armor)" stroke="#5cbfff" stroke-width="3" stroke-linejoin="round"/><path d="M76 87 68 112l17 13 22-6 11-28-14-13Z" fill="url(#armor)" stroke="#4dbdff" stroke-width="3"/><path d="m78 104 8 8 11-10" fill="none" stroke="#168aff" stroke-width="3" stroke-linecap="round"/><path d="m77 119-5 17 12-2 5-13m14-1 8 14 9-6-9-14" fill="url(#armor)" stroke="#55baff" stroke-width="3" stroke-linejoin="round"/><path d="M67 47c0-21 14-34 34-34s34 13 34 34v21c0 21-14 34-34 34S67 89 67 68Z" fill="url(#armor)" stroke="#57dfff" stroke-width="4"/><rect x="75" y="43" width="52" height="37" rx="15" fill="#091b49" stroke="#43bdff" stroke-width="3"/><circle cx="91" cy="59" r="4" fill="#33e5ff"/><circle cx="111" cy="59" r="4" fill="#33e5ff"/><path d="M94 69q7 7 14 0" fill="none" stroke="#43eaff" stroke-width="3" stroke-linecap="round"/><path d="M99 13V5m-6 3h12" stroke="#43eaff" stroke-width="3" stroke-linecap="round"/><circle cx="135" cy="82" r="3" fill="#a8f4ff"/><circle cx="60" cy="63" r="3" fill="#a8f4ff"/></svg><div class="arrival-message"><span class="arrival-kicker"><i></i> SECURE SESSION ACTIVE</span><b>Welcome to CyberWise</b><small>Getting your learning space ready…</small><div class="arrival-track"><i></i></div><button type="button" data-dismiss-arrival>Continue now</button></div></div>`;

  function authPage(mode, message = '') {
    const login = mode === 'login';
    const register = mode === 'register';
    const fields = login
      ? `<label class="auth-field"><span class="field-label">Email or username</span><span class="auth-control"><span class="field-icon" aria-hidden="true">✉</span><input name="identity" placeholder="Email or username" autocomplete="username" required></span></label>
         <label class="auth-field"><span class="field-label">Password</span><span class="auth-control"><span class="field-icon" aria-hidden="true">⌑</span><input name="password" type="password" placeholder="Password" autocomplete="current-password" required><button type="button" class="toggle-password" data-toggle-password aria-label="Show password"><span aria-hidden="true">◉</span></button></span></label>`
      : `<label class="auth-field"><span class="field-label">Full name</span><span class="auth-control"><span class="field-icon" aria-hidden="true">♙</span><input name="full_name" placeholder="Full name" autocomplete="name" required></span></label>
         <label class="auth-field"><span class="field-label">Email address</span><span class="auth-control"><span class="field-icon" aria-hidden="true">✉</span><input name="email" type="email" placeholder="Email address" autocomplete="email" required></span></label>
         <label class="auth-field"><span class="field-label">Username</span><span class="auth-control"><span class="field-icon" aria-hidden="true">＠</span><input name="username" placeholder="Username" autocomplete="username" pattern="[A-Za-z0-9_.-]{3,24}" required></span></label>
         <label class="auth-field"><span class="field-label">Create password</span><span class="auth-control"><span class="field-icon" aria-hidden="true">⌑</span><input name="password" type="password" placeholder="Create password" minlength="10" autocomplete="new-password" required><button type="button" class="toggle-password" data-toggle-password aria-label="Show password"><span aria-hidden="true">◉</span></button></span></label>
         <label class="auth-field"><span class="field-label">Confirm password</span><span class="auth-control"><span class="field-icon" aria-hidden="true">⌑</span><input name="confirm" type="password" placeholder="Confirm password" minlength="10" autocomplete="new-password" required><button type="button" class="toggle-password" data-toggle-password aria-label="Show password"><span aria-hidden="true">◉</span></button></span></label>`;
    const story = `<section class="auth-story"><div class="auth-story-brand">${icon}<span><b>Cyber<span>Wise</span></b><small>LEARN · STAY ALERT · STAY SAFE</small></span></div>
      <div class="auth-story-copy"><p class="eyebrow">CYBER SAFETY, BUILT FOR EVERY DAY</p><h1>Think before<br>you <em>click.</em></h1>
      <p>Build the confidence to spot suspicious messages, protect your accounts, and make safer choices online.</p>
      <div class="story-points"><span><i>01</i> Learn to spot common scams</span><span><i>02</i> Practice with quick challenges</span><span><i>03</i> Track your learning progress</span></div></div>
      <div class="auth-illustration" aria-hidden="true"><div class="neon-orbit orbit-a"></div><div class="neon-orbit orbit-b"></div><div class="cyber-tower tower-a"></div><div class="cyber-tower tower-b"></div><div class="cyber-tower tower-c"></div><div class="glow-shield">${icon}</div><span class="spark spark-a"></span><span class="spark spark-b"></span><span class="spark spark-c"></span><div class="illustration-caption">PAUSE · CHECK · PROTECT</div></div>
      <div class="auth-story-footer">CYBERWISE AWARENESS PLATFORM <span>●</span> BUILT FOR LEARNING</div></section>`;
    return `<div class="auth-shell">${story}<section class="auth-main">
      <div class="auth-mobile-brand">${icon}<b>Cyber<span>Wise</span></b></div><div class="auth-panel">
      <div class="auth-panel-brand">${icon}<div><b>Cyber<span>Wise</span></b><small>Cybersecurity awareness platform</small></div></div>
      <div class="auth-tabs"><a class="${login ? 'active' : ''}" href="/login">Sign in</a><a class="${register ? 'active' : ''}" href="/register">Create account</a></div>
      ${message ? `<div class="flash" role="alert">${escapeHtml(message)}</div>` : ''}<section class="auth"><p class="eyebrow">${login ? 'WELCOME BACK' : 'CREATE YOUR PROFILE'}</p><h1>${login ? 'Sign in' : 'Join CyberWise'}</h1><p>${login ? 'Continue learning at your own pace.' : 'Start building confident, safer online habits.'}</p>
      <form class="auth-form" action="/${mode}" data-form="${mode}">${fields}<button class="auth-submit" type="submit">${login ? 'Sign in to CyberWise' : 'Create my account'}</button></form>
      <div class="demo-login"><p><b>Just exploring?</b> Try CyberWise without creating an account.</p><button class="button" type="button" data-guest-login>Continue as guest</button><small>Your quiz scores and progress will not be saved.</small></div></section>
      <aside class="auth-tip"><span class="tip-lock">◈</span><p><b>Stay alert, stay in control.</b><br>Always verify links and protect your personal information.</p></aside>
      </div></section></div>`;
  }

  async function dashboardPage() {
    const data = await api('GET', '/api/v1/dashboard');
    const courses = await api('GET', '/api/v1/courses');
    const featured = courses.levels?.find((item) => item.unlocked) || courses.practice?.[0];
    return window.CyberWiseViews.dashboard({
      user: data.user,
      progress: data.progress,
      featuredQuiz: featured,
      quizCount: data.counts?.quizzes || 0,
    });
  }

  async function coursesPage() {
    let data = await api('GET', '/api/v1/courses');
    if (!Array.isArray(data?.levels)) {
      const content = await courseContent();
      data = {
        levels: content.levels.map((level) => ({
          id: level.courseLevel,
          course_level: level.courseLevel,
          title: level.title,
          description: level.description,
          question_count: level.questions.length,
          unlocked: level.courseLevel === 1,
          completed: false,
        })),
        practice: [], completedLevels: [], passPercentage: content.passPercentage,
        xpPerLevel: content.xpPerLevel,
      };
    }
    return window.CyberWiseViews.courseCatalog(data);
  }

  async function quizPage(id) {
    const data = await api('GET', `/api/v1/quizzes/${id}`);
    return window.CyberWiseViews.quizPage(data);
  }

  function resultPage(result) {
    return window.CyberWiseViews.quizResult(result);
  }
  const offlineQuizResult = (level) => `<section class="result"><p class="eyebrow">ANSWERS SAVED OFFLINE</p><div class="score-ring">…</div><h1>Quiz saved</h1><p>Level ${String(level).padStart(2, '0')}</p><section class="course-result-notice"><b>WAITING TO SYNC</b><p>Your answers are saved on this device. CyberWise will verify your score and update your account when you reconnect.</p></section><a class="button" href="/quiz">Continue learning</a></section>`;
  const guestQuizResult = () => `<section class="result"><p class="eyebrow">GUEST MODE</p><div class="score-ring">—</div><h1>Quiz complete</h1><section class="course-result-notice"><b>NOT SAVED</b><p>Guest quiz answers are not scored or saved. Sign in or create an account to track quiz results and progress.</p></section><a class="button" href="/quiz">Continue learning</a></section>`;

  async function scamsPage() {
    const selected = new URLSearchParams(location.search).get('category') || '';
    const data = await api('GET', `/api/v1/scams${selected ? `?category=${encodeURIComponent(selected)}` : ''}`);
    return window.CyberWiseViews.scamCatalog({ selected, categories: data.categories, total: data.total, items: data.items });
  }

  async function scamDetail(id) {
    const { item } = await api('GET', `/api/v1/scams/${id}`);
    return window.CyberWiseViews.scamArticle(item);
  }

  async function newsPage() {
    const query = new URLSearchParams(location.search);
    const topic = query.get('topic') || '';
    const data = await api('GET', `/api/v1/news${topic ? `?topic=${encodeURIComponent(topic)}` : ''}`);
    return window.CyberWiseViews.newsCatalog({
      selected: topic,
      topicCount: (data.topics || []).reduce((count, entry) => count + entry.count, 0),
      topics: data.topics || [],
      items: data.items || [],
    });
  }

  async function newsDetail(id) {
    const { item } = await api('GET', `/api/v1/news/${id}`);
    return window.CyberWiseViews.newsArticle(item);
  }

  async function progressPage() {
    const data = await api('GET', '/api/v1/progress');
    return window.CyberWiseViews.progressPage(data);
  }

  async function profilePage(message = '') {
    const data = await api('GET', '/api/v1/profile');
    return window.CyberWiseViews.profilePage({ ...data, message, readOnly: Boolean(session?.guest) });
  }

  async function pvpPage() {
    const data = await api('GET', '/api/v1/pvp');
    const content = await courseContent();
    const bank = data?.course_bank || data?.courseBank || {};
    const challenge = window.CyberWiseViews.challenge({
      quizCount: Number(data?.quiz_count) || content.levels.length,
      courseBank: {
        levels: Number(bank.levels) || content.levels.length,
        questions: Number(bank.questions) || content.levels.reduce((sum, level) => sum + level.questions.length, 0),
      },
      leaderboard: Array.isArray(data?.leaderboard) ? data.leaderboard : [],
      myRank: data?.my_rank ?? null,
      myWins: Number(data?.my_wins) || 0,
    });
    return offlineMode || data.offline
      ? `<p class="flash" role="status">PvP and the leaderboard require an internet connection.</p>${challenge}`
      : challenge;
  }

  async function render() {
    const thisPage = ++pageVersion;
    const language = user()?.language === 'tl' ? 'tl' : 'en';
    document.documentElement.lang = language === 'tl' ? 'tl-PH' : 'en';
    document.documentElement.dataset.language = language;
    const path = location.pathname.replace(/\/+$/, '') || '/';
    if (path === '/' && user()) {
      history.replaceState(null, '', '/dashboard');
      return render();
    }
    const isPublic = ['/', '/login', '/register', '/news', '/scams'].includes(path) || /^\/(news|scams)\/\d+$/.test(path);
    const active = path === '/dashboard' ? 'dashboard' : path === '/pvp' ? 'pvp'
      : path.startsWith('/news') ? 'news' : path === '/profile' ? 'profile'
        : path === '/progress' ? 'progress' : '';
    document.body.className = path === '/' ? 'start-learning-body'
      : path === '/login' || path === '/register' ? 'auth-body'
        : user() ? path === '/dashboard' ? 'member-body learner-body' : 'member-body' : '';
    if (!app.firstElementChild || app.querySelector('.app-loading')) {
      app.innerHTML = '<div class="app-loading">Loading CyberWise…</div>';
    }
    try {
      if (path === '/') {
        app.innerHTML = '<section class="start-learning-overlay"><p class="start-overlay-kicker">WELCOME TO CYBERWISE</p><h1>Learn about cybercrime</h1><p>Spot scams, understand online threats, and learn safer habits.</p><a href="/register">Start learning</a><a class="start-learning-account-login" href="/login">Already have an account? Log In</a></section>';
      } else if (path === '/login' || path === '/register') {
        app.innerHTML = authPage(path.slice(1));
        try {
          await loadScript(`/assets/auth.js?screen=${thisPage}`);
        } catch (error) {
          app.insertAdjacentHTML('afterbegin', flash(error.message));
        }
      } else {
        if (!user() && !isPublic) {
          history.replaceState(null, '', '/login');
          return render();
        }
        let body;
        if (path === '/dashboard') body = await dashboardPage();
        else if (path === '/quiz') body = await coursesPage();
        else if (/^\/quiz\/\d+$/.test(path)) body = await quizPage(path.split('/').pop());
        else if (path === '/scams') body = await scamsPage();
        else if (/^\/scams\/\d+$/.test(path)) body = await scamDetail(path.split('/').pop());
        else if (path === '/news') body = await newsPage();
        else if (/^\/news\/\d+$/.test(path)) body = await newsDetail(path.split('/').pop());
        else if (path === '/progress') body = await progressPage();
        else if (path === '/profile') body = await profilePage();
        else if (path === '/pvp') body = await pvpPage();
        else body = errorPage('That page is not available in the learner app.');
        if (path === '/dashboard' && new URLSearchParams(location.search).get('welcome') === '1') {
          body += loginWelcome();
        }
        if (thisPage !== pageVersion) return;
        if (offlineMode || session?.offline) {
          document.body.className = `${document.body.className} offline-mode`.trim();
        }
        app.innerHTML = `${user() ? bottomNav(active) : ''}${appFrame(body, user() && path === '/dashboard' ? 'learner-app' : '')}`;
        if (/^\/quiz\/\d+$/.test(path) && session?.guest) {
          applyNativeGuestQuizMode();
        } else if (/^\/quiz\/\d+$/.test(path)) {
          document.documentElement.classList.add('quiz-mode-active');
          setNativeQuizOrientation(true);
          try {
            await loadQuizCoach(thisPage);
          } catch (error) {
            app.insertAdjacentHTML('afterbegin', flash(error.message));
          }
        } else {
          setNativeQuizOrientation(false);
          document.documentElement.classList.remove('native-guest-quiz');
          document.documentElement.classList.remove('quiz-mode-active');
          if (/^\/news(?:\/\d+)?$/.test(path)) {
            try {
              await loadScript(`/assets/news.js?screen=${thisPage}`);
            } catch (error) {
              app.insertAdjacentHTML('afterbegin', flash(error.message));
            }
          }
        }
        if (path === '/profile') {
          try {
            await loadScript(`/assets/profile.js?screen=${thisPage}`);
          } catch (error) {
            app.insertAdjacentHTML('afterbegin', flash(error.message));
          }
        } else if (path === '/progress') {
          try {
            await loadScript(`/assets/achievements.js?screen=${thisPage}`);
          } catch (error) {
            app.insertAdjacentHTML('afterbegin', flash(error.message));
          }
        } else if (path === '/dashboard' && new URLSearchParams(location.search).get('welcome') === '1') {
          try {
            await loadScript(`/assets/welcome.js?screen=${thisPage}`);
          } catch (error) {
            app.insertAdjacentHTML('afterbegin', flash(error.message));
          }
        }
      }
      if (isPublic && path !== '/' && path !== '/login' && path !== '/register' && !user()) {
        app.insertAdjacentHTML('afterbegin', publicNav());
      }
    } catch (error) {
      if (thisPage !== pageVersion) return;
      if (/sign in to continue/i.test(error.message)) {
        nativeApi.clearSession();
        session = null;
        document.body.className = 'auth-body';
        history.replaceState(null, '', '/login');
        app.innerHTML = authPage('login', 'Your session expired. Please sign in again.');
        try {
          await loadScript(`/assets/auth.js?screen=${thisPage}`);
        } catch (scriptError) {
          app.insertAdjacentHTML('afterbegin', flash(scriptError.message));
        }
      } else {
        app.innerHTML = `${publicNav()}${errorPage(error.message)}`;
      }
    }
  }

  async function handleSubmit(form) {
    const values = Object.fromEntries(new FormData(form).entries());
    if (form.dataset.form === 'login' || form.dataset.form === 'register') {
      const isLogin = form.dataset.form === 'login';
      const path = isLogin ? '/api/v1/auth/login' : '/api/v1/auth/register';
      const payload = form.dataset.form === 'login'
        ? { identity: values.identity, password: values.password }
        : values;
      if (!isLogin && values.password !== values.confirm) {
        throw new Error('Your passwords do not match.');
      }
      const response = await requestOnline('POST', path, payload);
      if (!nativeApi.saveSession(response.token, JSON.stringify(response.user))) {
        throw new Error('You signed in, but this device could not securely save the session. Please try again.');
      }
      session = { ...response, offline: false };
      offlineMode = false;
      if (typeof nativeApi.openOnlineWebsite === 'function') {
        nativeApi.openOnlineWebsite(response.token);
        return;
      }
      history.pushState(null, '', '/dashboard');
      await render();
    } else if (form.dataset.form === 'quiz') {
      const answers = {};
      for (const [name, answer] of Object.entries(values)) {
        const match = /^q_(\d+)$/.exec(name);
        if (match) answers[match[1]] = answer;
      }
      const result = await api('POST', `/api/v1/quizzes/${form.dataset.quizId}/submit`, { answers });
      setNativeQuizOrientation(false);
      document.documentElement.classList.remove('native-guest-quiz');
      document.documentElement.classList.remove('quiz-mode-active');
      if (result.guest_completed) {
        app.innerHTML = `${bottomNav('quiz')}${appFrame(guestQuizResult(), 'learner-app')}`;
        return;
      }
      app.innerHTML = `${bottomNav('pvp')}${appFrame(resultPage(result), 'learner-app')}`;
      await loadQuizCoach(`result-${Date.now()}`);
    } else if (form.dataset.form === 'topic' || form.getAttribute('action') === '/news') {
      const topic = values.topic;
      history.pushState(null, '', `/news${topic ? `?topic=${encodeURIComponent(topic)}` : ''}`);
      await render();
    } else if (form.dataset.form === 'profile-name' || form.dataset.form === 'profile-username') {
      await api('PATCH', '/api/v1/profile', values);
      await render();
    } else if (form.dataset.form === 'avatar') {
      const avatar = values.avatar_id;
      if (!avatar) throw new Error('Choose an avatar first.');
      await api('POST', '/api/v1/profile/avatar', { avatar_id: avatar });
      await render();
    } else if (form.dataset.form === 'password') {
      await api('POST', '/api/v1/profile/password', values);
      nativeApi.clearSession();
      session = null;
      offlineMode = false;
      history.replaceState(null, '', '/login');
      app.innerHTML = authPage('login', 'Your password was changed. Sign in with your new password.');
    }
  }

  app.addEventListener('click', async (event) => {
    const logout = event.target.closest('[data-logout]');
    if (logout) {
      event.preventDefault();
      if (!window.confirm('Log out of CyberWise?')) return;
      const guest = Boolean(session?.guest);
      if (!guest) {
        try { await api('POST', '/api/v1/auth/logout', {}); } catch { /* Local sign-out must still complete. */ }
        nativeApi.clearSession();
      }
      session = null;
      offlineMode = false;
      syncNotice = '';
      history.pushState(null, '', '/');
      await render();
      return;
    }
    const guestLogin = event.target.closest('[data-guest-login]');
    if (guestLogin) {
      event.preventDefault();
      const id = 'guest-session';
      session = {
        token: '',
        offline: true,
        guest: true,
        user: { id, local_id: id, full_name: 'Guest Learner', email: '', username: 'guest' },
      };
      offlineMode = true;
      syncNotice = '';
      history.pushState(null, '', '/dashboard');
      await render();
      return;
    }
    const link = event.target.closest('a[href^="/"]');
    if (link && !event.ctrlKey && !event.metaKey && !event.shiftKey && !link.target && !link.hash) {
      event.preventDefault();
      history.pushState(null, '', link.href);
      await render();
    }
  });

  app.addEventListener('submit', async (event) => {
    const form = event.target.closest('form[data-form],form[action="/news"]');
    if (!form) return;
    event.preventDefault();
    const submit = form.querySelector('button[type="submit"],button:not([type])');
    if (submit) {
      submit.disabled = true;
      if (form.dataset.form === 'login' || form.dataset.form === 'register') {
        submit.dataset.originalLabel = submit.textContent.trim();
        submit.classList.add('is-loading');
        submit.setAttribute('aria-busy', 'true');
        const loadingLabel = form.dataset.form === 'login' ? 'Signing in…' : 'Creating account…';
        submit.innerHTML = `<span class="auth-submit-spinner" aria-hidden="true"></span><span class="auth-submit-label">${loadingLabel}</span>`;
      }
    }
    try {
      await handleSubmit(form);
    } catch (error) {
      app.insertAdjacentHTML('afterbegin', flash(error.message));
    } finally {
      if (submit?.isConnected) {
        submit.disabled = false;
        if (submit.classList.contains('is-loading')) {
          submit.classList.remove('is-loading');
          submit.removeAttribute('aria-busy');
          submit.textContent = submit.dataset.originalLabel || submit.textContent;
          delete submit.dataset.originalLabel;
        }
      }
    }
  });
  window.addEventListener('popstate', render);
  window.addEventListener('online', () => {
    if (session?.guest) return;
    syncNotice = 'Connection restored. You can sign in or continue learning.';
  });

  let sessionError = '';
  try {
    session = JSON.parse(nativeApi?.getSession() || 'null');
    sessionError = session?.error || '';
    if (!session?.token || !session?.user) session = null;
  } catch {
    session = null;
    sessionError = 'Saved sign-in could not be read.';
  }
  if (!session?.user) session = null;
  const initialPath = location.pathname === '/assets/' ? '/' : location.pathname + location.search;
  history.replaceState(null, '', session && initialPath === '/' ? '/dashboard' : initialPath);
  if (sessionError) app.innerHTML = errorPage(sessionError);
  else if (session?.token && typeof nativeApi?.openOnlineWebsite === 'function') {
    nativeApi.openOnlineWebsite(session.token);
  }
  else {
    render();
  }
})();
