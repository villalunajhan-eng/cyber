import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { MongoClient } from 'mongodb';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, before, after } from 'node:test';
import { COURSE_LEVELS, COURSE_LEVEL_XP } from '../course-content.js';
import { readTagalogVoiceoverClip, TAGALOG_CORRECT_VOICEOVERS } from '../tagalog-voiceovers.js';

let server;
let directory;
let baseUrl;
let serverOutput = '';
let testMongoUri;
let testMongoDatabase;

before(async () => {
  testMongoUri = process.env.MONGODB_URI;
  if (!testMongoUri) {
    try {
      const envFile = await readFile(new URL('../.env', import.meta.url), 'utf8');
      const setting = envFile.split(/\r?\n/).find(line => /^\s*MONGODB_URI\s*=/.test(line));
      if (setting) {
        testMongoUri = setting.slice(setting.indexOf('=') + 1).trim().replace(/^(['"])(.*)\1$/, '$2');
      }
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  testMongoDatabase = `cyberwise_test_${process.pid}_${Date.now()}`;
  directory = await mkdtemp(join(tmpdir(), 'cyberwise-api-'));
  const database = new DatabaseSync(join(directory, 'test.sqlite'));
  database.exec(`
    CREATE TABLE news(
      id INTEGER PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      content TEXT NOT NULL,
      source_name TEXT NOT NULL,
      source_url TEXT NOT NULL,
      image TEXT NOT NULL DEFAULT '',
      publication_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft',
      topic TEXT NOT NULL DEFAULT 'General',
      video_url TEXT NOT NULL DEFAULT '',
      slug TEXT
    );
    INSERT INTO news(title,description,content,source_name,source_url,image,publication_date,status,topic,video_url,slug)
    VALUES('What ransomware does to a device','Ransomware locks files.','Keep a separate backup.','CISA','https://www.cisa.gov/stopransomware','','2026-11-28','published','Ransomware','https://www.youtube.com/watch?v=x56I1ac2xuo','ransomware-lockouts');
    INSERT INTO news(title,description,content,source_name,source_url,image,publication_date,status,topic,video_url,slug)
    VALUES('A new software vulnerability is disclosed','A security flaw leaves systems exposed.','Install the vendor patch.','BleepingComputer','https://www.bleepingcomputer.com/news/security/test-vulnerability/','','2026-12-15','published','Vulnerabilities','','feed-test-vulnerability');
  `);
  database.close();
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
      ...(testMongoUri ? { MONGODB_URI: testMongoUri } : {}),
      PORT: String(port),
      CYBERWISE_DB: join(directory, 'test.sqlite'),
      CYBERWISE_MONGODB_DATABASE: testMongoDatabase,
      SESSION_SECRET: 'test-only-session-secret-for-cyberwise-api',
      CYBERWISE_ADMIN_EMAIL: '',
      CYBERWISE_ADMIN_PASSWORD: '',
      CYBERWISE_ADMIN_NAME: '',
      CYBERWISE_DISABLE_NEWS_REFRESH: '1'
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
      const response = await fetch(`${baseUrl}/healthz`, { signal: AbortSignal.timeout(1000) });
      if (response.status === 200) {
        return;
      }
      await new Promise(resolve => setTimeout(resolve, 250));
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
  if (testMongoUri) {
    const mongo = new MongoClient(testMongoUri, { serverSelectionTimeoutMS: 10000 });
    try {
      await mongo.connect();
      await mongo.db(testMongoDatabase).dropDatabase();
    } finally {
      await mongo.close();
    }
  }
});

test('native API shares learner data with the website and protects quiz answers', async () => {
  const guestCourses = await fetch(`${baseUrl}/api/v1/courses`);
  assert.equal(guestCourses.status, 401);

  const publicGuides = await fetch(`${baseUrl}/api/v1/scams`);
  assert.equal(publicGuides.status, 200);
  const scamData = await publicGuides.json();
  assert.ok(Array.isArray(scamData.items));
  assert.ok(Array.isArray(scamData.categories));
  assert.equal(scamData.total, scamData.categories.reduce((total, category) => total + category.count, 0));
  if (scamData.items.length) {
    assert.ok(scamData.items.every(item => typeof item.warning_signs === 'string'
      && typeof item.prevention_tips === 'string'));
  }
  if (scamData.categories.length) {
    const category = scamData.categories[0];
    const filteredGuides = await fetch(`${baseUrl}/api/v1/scams?category=${encodeURIComponent(category.category)}`);
    const filtered = await filteredGuides.json();
    assert.equal(filtered.selected, category.category);
    assert.ok(filtered.items.every(item => item.category === category.category));
  }

  const publicNews = await fetch(`${baseUrl}/api/v1/news`);
  assert.equal(publicNews.status, 200);
  const news = await publicNews.json();
  assert.ok(news.items.some(item => item.topic === 'Phishing' && item.video_url.startsWith('https://')));
  assert.ok(news.topics.some(topic => topic.topic === 'Ransomware' && topic.count >= 1));
  const ransomware = news.items.find(item => item.slug === 'ransomware-lockouts');
  assert.equal(ransomware.video_url, 'https://www.youtube.com/watch?v=ckQswR0wAYw');
  assert.equal(ransomware.related_video_url, ransomware.video_url);
  assert.equal(ransomware.related_video_source, ransomware.source_name);
  const ransomwarePage = await fetch(`${baseUrl}/news/${ransomware.id}`);
  const ransomwareHtml = await ransomwarePage.text();
  assert.match(ransomwareHtml, /class="news-video-preview" data-video-id="ckQswR0wAYw"/);
  assert.match(ransomwareHtml, /news\.js\?v=news-topic-results-scroll-v1/);
  assert.doesNotMatch(ransomwareHtml, /<iframe/);
  const businessEmail = news.items.find(item => item.slug === 'business-email-compromise');
  assert.equal(businessEmail.video_url, '');
  assert.equal(businessEmail.related_video_url, 'https://www.youtube.com/watch?v=JlQovysQBn0');
  const businessEmailPage = await fetch(`${baseUrl}/news/${businessEmail.id}`);
  const businessEmailHtml = await businessEmailPage.text();
  assert.match(businessEmailHtml, /RELATED VIDEO/);
  assert.match(businessEmailHtml, /class="news-video-preview" data-video-id="JlQovysQBn0"/);
  const businessEmailApi = await fetch(`${baseUrl}/api/v1/news/${businessEmail.id}`);
  assert.equal((await businessEmailApi.json()).item.related_video_url, businessEmail.related_video_url);
  const vulnerability = news.items.find(item => item.slug === 'feed-test-vulnerability');
  assert.equal(vulnerability.related_video_url, 'https://www.youtube.com/watch?v=zCcX6aSXcLI');
  const vulnerabilityPage = await fetch(`${baseUrl}/news/${vulnerability.id}`);
  const vulnerabilityHtml = await vulnerabilityPage.text();
  assert.match(vulnerabilityHtml, /RELATED VIDEO/);
  assert.match(vulnerabilityHtml, /class="news-video-preview" data-video-id="zCcX6aSXcLI"/);
  const phishing = news.items.find(item => item.slug === 'phishing-recognize-and-report');
  const phishingPage = await fetch(`${baseUrl}/news/${phishing.id}`);
  assert.equal(phishingPage.status, 200);
  const phishingHtml = await phishingPage.text();
  assert.match(phishingHtml, /class="news-video-preview" data-video-id="JlQovysQBn0"/);
  assert.doesNotMatch(phishingHtml, /Open video on YouTube/);
  assert.match(phishingHtml, /class="news-back button" href="\/news"><span aria-hidden="true">&#x2190;<\/span>Back to all news<\/a>/);
  const topicFilter = await fetch(`${baseUrl}/api/v1/news?topic=${encodeURIComponent('Romance scams')}`);
  const romance = await topicFilter.json();
  assert.ok(romance.items.every(item => item.topic === 'Romance scams'));
  assert.equal(romance.items[0].related_video_url, 'https://www.youtube.com/watch?v=lxReHY2SBrw');
  const newsPage = await fetch(`${baseUrl}/news`);
  assert.equal(newsPage.status, 200);
  const newsHtml = await newsPage.text();
  assert.match(newsHtml, /<form class="category-select" method="get" action="\/news">/);
  assert.match(newsHtml, /<select id="news-topic" name="topic" data-news-topic>/);
  assert.match(newsHtml, /<script src="\/news\.js\?v=news-topic-results-scroll-v1" defer><\/script>/);
  assert.doesNotMatch(newsHtml, />Apply<\/button>/);
  assert.match(newsHtml, /CYBERWISE THREAT BRIEFING/);
  assert.match(newsHtml, /Explore by topic/);
  assert.doesNotMatch(newsHtml, /class="category-chips"/);
  assert.doesNotMatch(newsHtml, /class="news-spotlight"/);
  assert.equal((newsHtml.match(/class="news-headline-card"/g) || []).length, news.items.length);
  assert.match(newsHtml, /Latest headlines/);
  assert.match(newsHtml, /class="news-related-videos"/);
  assert.match(newsHtml, /class="news-video-grid"/);
  assert.match(newsHtml, /class="news-video-preview"/);
  assert.match(newsHtml, /loading="lazy"/);
  assert.match(newsHtml, /Headlines and summaries are provided by their publishers/);
  const newsScript = await fetch(`${baseUrl}/news.js`);
  assert.equal(newsScript.status, 200);
  const newsScriptText = await newsScript.text();
  assert.match(newsScriptText, /youtube-nocookie\.com\/embed/);
  assert.match(newsScriptText, /autoplay=1/);
  assert.match(newsScriptText, /scrollIntoView/);
  const romanceNewsPage = await fetch(`${baseUrl}/news?topic=${encodeURIComponent('Romance scams')}`);
  const romanceNewsHtml = await romanceNewsPage.text();
  assert.match(romanceNewsHtml, /<option value="Romance scams" selected>Romance scams \(\d+\)<\/option>/);
  assert.match(romanceNewsHtml, /Stories in this topic/);
  assert.match(romanceNewsHtml, /1 story/);
  assert.match(romanceNewsHtml, /Romance scams start as a relationship/);
  assert.match(romanceNewsHtml, /class="news-headline-card"/);
  assert.doesNotMatch(romanceNewsHtml, /class="news-spotlight"/);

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
  assert.match(session.user.avatar_image, /^\/avatar-\d+\.png$/);
  const headers = {
    Authorization: `Bearer ${session.token}`,
    'Content-Type': 'application/json'
  };
  const websiteSession = await fetch(`${baseUrl}/api/v1/auth/web-session`, {
    headers: { Authorization: `Bearer ${session.token}` },
    redirect: 'manual'
  });
  assert.equal(websiteSession.status, 303);
  assert.equal(websiteSession.headers.get('location'), '/dashboard');
  const challengeWebsiteSession = await fetch(`${baseUrl}/api/v1/auth/web-session?return_to=%2Fpvp`, {
    headers: { Authorization: `Bearer ${session.token}` },
    redirect: 'manual'
  });
  assert.equal(challengeWebsiteSession.status, 303);
  assert.equal(challengeWebsiteSession.headers.get('location'), '/pvp');
  const rejectedWebsiteDestination = await fetch(`${baseUrl}/api/v1/auth/web-session?return_to=https%3A%2F%2Fexample.test`, {
    headers: { Authorization: `Bearer ${session.token}` },
    redirect: 'manual'
  });
  assert.equal(rejectedWebsiteDestination.headers.get('location'), '/dashboard');
  const websiteCookies = websiteSession.headers.getSetCookie();
  assert.equal(websiteCookies.length, 2);
  const websiteDashboard = await fetch(`${baseUrl}/dashboard`, {
    headers: { Cookie: websiteCookies.map(cookie => cookie.split(';', 1)[0]).join('; ') }
  });
  assert.equal(websiteDashboard.status, 200);
  const websiteDashboardHtml = await websiteDashboard.text();
  assert.match(websiteDashboardHtml, /data-language="en"/);
  assert.match(websiteDashboardHtml, /<script type="module" src="\/language\.js\?v=language-v2"><\/script>/);
  const browserLanguageScript = await fetch(`${baseUrl}/language.js`);
  assert.match(await browserLanguageScript.text(), /translateTagalogCopy/);
  const localTagalogCopy = await fetch(`${baseUrl}/tagalog-copy.js`);
  assert.equal(localTagalogCopy.status, 200);
  assert.match(await localTagalogCopy.text(), /export function translateTagalogCopy/);

  const expiredWebsiteSession = await fetch(`${baseUrl}/api/v1/auth/web-session`, {
    headers: { Authorization: 'Bearer invalid' },
    redirect: 'manual'
  });
  assert.equal(expiredWebsiteSession.status, 303);
  assert.equal(expiredWebsiteSession.headers.get('location'), '/login?app-auth=expired');

  const languageUpdate = await fetch(`${baseUrl}/api/v1/profile/language`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ language: 'tl' })
  });
  assert.equal(languageUpdate.status, 200);
  const tagalogDashboard = await fetch(`${baseUrl}/dashboard`, {
    headers: { Cookie: websiteCookies.map(cookie => cookie.split(';', 1)[0]).join('; ') }
  });
  assert.match(await tagalogDashboard.text(), /data-language="tl"/);

  const coursesResponse = await fetch(`${baseUrl}/api/v1/courses`, { headers });
  assert.equal(coursesResponse.status, 200);
  const courses = await coursesResponse.json();
  assert.equal(courses.levels.length, COURSE_LEVELS.length);
  assert.equal(courses.levels[0].unlocked, true);

  const quizResponse = await fetch(`${baseUrl}/api/v1/quizzes/${courses.levels[0].id}`, { headers });
  assert.equal(quizResponse.status, 200);
  const quiz = await quizResponse.json();
  assert.equal(quiz.passPercentage, courses.passPercentage);
  assert.equal(quiz.questions.length, COURSE_LEVELS[0].questions.length);
  assert.ok(quiz.questions.every(question => !Object.hasOwn(question, 'correct')
    && typeof question.question_key === 'string' && question.question_version === 1));

  const answerCheck = await fetch(`${baseUrl}/api/v1/quizzes/${courses.levels[0].id}/answer-check`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      question_id: quiz.questions[0].id,
      answer: COURSE_LEVELS[0].questions[0].correct
    })
  });
  assert.equal(answerCheck.status, 200);
  const answerFeedback = await answerCheck.json();
  assert.equal(answerFeedback.isCorrect, true);
  assert.equal(answerFeedback.explanation_tl, COURSE_LEVELS[0].questions[0].explanation_tl);
  assert.equal(answerFeedback.tagalog_voiceover_key, 'course-1-1');
  assert.deepEqual(answerFeedback.tagalog_correct_voiceovers, TAGALOG_CORRECT_VOICEOVERS);

  const correctVoiceoverResponse = await fetch(`${baseUrl}/api/v1/quiz/speech`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      text: TAGALOG_CORRECT_VOICEOVERS[0].text,
      voiceover_key: TAGALOG_CORRECT_VOICEOVERS[0].key
    })
  });
  assert.equal(correctVoiceoverResponse.status, 200);
  assert.deepEqual(await correctVoiceoverResponse.json(), readTagalogVoiceoverClip(TAGALOG_CORRECT_VOICEOVERS[0].key));

  const savedVoiceoverResponse = await fetch(`${baseUrl}/api/v1/quiz/speech`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      text: 'Hindi tama ang sagot.',
      voiceover_key: 'course-1-1-incorrect'
    })
  });
  assert.equal(savedVoiceoverResponse.status, 200);
  assert.deepEqual(await savedVoiceoverResponse.json(), readTagalogVoiceoverClip('course-1-1-incorrect'));

  const levelTwoVoiceoverResponse = await fetch(`${baseUrl}/api/v1/quiz/speech`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      text: 'Hindi tama ang sagot.',
      voiceover_key: 'course-2-1-incorrect'
    })
  });
  assert.equal(levelTwoVoiceoverResponse.status, 200);
  assert.deepEqual(await levelTwoVoiceoverResponse.json(), readTagalogVoiceoverClip('course-2-1-incorrect'));

  const levelTwoQuestionTwoVoiceoverResponse = await fetch(`${baseUrl}/api/v1/quiz/speech`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      text: 'Hindi tama ang sagot.',
      voiceover_key: 'course-2-2-incorrect'
    })
  });
  assert.equal(levelTwoQuestionTwoVoiceoverResponse.status, 200);
  assert.deepEqual(
    await levelTwoQuestionTwoVoiceoverResponse.json(),
    readTagalogVoiceoverClip('course-2-2-incorrect')
  );

  const levelTwoQuestionThreeVoiceoverResponse = await fetch(`${baseUrl}/api/v1/quiz/speech`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      text: 'Hindi tama ang sagot.',
      voiceover_key: 'course-2-3-incorrect'
    })
  });
  assert.equal(levelTwoQuestionThreeVoiceoverResponse.status, 200);
  assert.deepEqual(
    await levelTwoQuestionThreeVoiceoverResponse.json(),
    readTagalogVoiceoverClip('course-2-3-incorrect')
  );

  const levelTwoQuestionFourVoiceoverResponse = await fetch(`${baseUrl}/api/v1/quiz/speech`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      text: 'Hindi tama ang sagot.',
      voiceover_key: 'course-2-4-incorrect'
    })
  });
  assert.equal(levelTwoQuestionFourVoiceoverResponse.status, 200);
  assert.deepEqual(
    await levelTwoQuestionFourVoiceoverResponse.json(),
    readTagalogVoiceoverClip('course-2-4-incorrect')
  );

  const levelTwoQuestionFiveVoiceoverResponse = await fetch(`${baseUrl}/api/v1/quiz/speech`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      text: 'Hindi tama ang sagot.',
      voiceover_key: 'course-2-5-incorrect'
    })
  });
  assert.equal(levelTwoQuestionFiveVoiceoverResponse.status, 200);
  assert.deepEqual(
    await levelTwoQuestionFiveVoiceoverResponse.json(),
    readTagalogVoiceoverClip('course-2-5-incorrect')
  );

  const missingVoiceoverResponse = await fetch(`${baseUrl}/api/v1/quiz/speech`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      text: 'Hindi tama ang sagot.',
      voiceover_key: 'course-99-99-incorrect'
    })
  });
  assert.equal(missingVoiceoverResponse.status, 404);

  const answers = Object.fromEntries(quiz.questions.map((question, index) => [
    String(question.id),
    COURSE_LEVELS[0].questions[index].correct
  ]));
  const onlineAttempt = { answers, client_attempt_id: crypto.randomUUID() };
  const submission = await fetch(`${baseUrl}/api/v1/quizzes/${courses.levels[0].id}/submit`, {
    method: 'POST',
    headers,
    body: JSON.stringify(onlineAttempt)
  });
  assert.equal(submission.status, 200);
  const result = await submission.json();
  assert.equal(result.percentage, 100);
  assert.equal(result.xp_earned, COURSE_LEVEL_XP);
  assert.equal(result.unlocked_level, 2);
  assert.equal(result.pass_percentage, courses.passPercentage);
  assert.ok(Array.isArray(result.avatar_unlocks));
  assert.ok(result.review.every(answer => Object.hasOwn(answer, 'correct_answer')));
  assert.equal(result.review[0].question, COURSE_LEVELS[0].questions[0].question_tl);
  assert.equal(result.review[0].correct_text, COURSE_LEVELS[0].questions[0].choices_tl[COURSE_LEVELS[0].questions[0].correct]);
  const pvp = await fetch(`${baseUrl}/api/v1/pvp`, { headers });
  const standings = await pvp.json();
  assert.equal(standings.available, true);
  assert.equal(standings.questions_per_match, 5);
  assert.equal(standings.seconds_per_question, 15);
  assert.ok(standings.quiz_count > 0);
  assert.ok(standings.course_bank.levels > 0);
  const noMatchStanding = standings.leaderboard.find(player => player.username === session.user.username);
  assert.ok(noMatchStanding, 'registered learners without PvP matches should still appear in standings');
  assert.equal(noMatchStanding.xp, 0);
  assert.equal(noMatchStanding.wins, 0);
  assert.equal(noMatchStanding.avatar_image, session.user.avatar_image);
  const opponentRegistration = await fetch(`${baseUrl}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      full_name: 'PvP Test Opponent',
      email: `pvp-${suffix}@example.test`,
      username: `opponent_${suffix}`,
      password: 'TestPassphrase2026',
      confirm: 'TestPassphrase2026'
    })
  });
  assert.equal(opponentRegistration.status, 201);
  const opponentSession = await opponentRegistration.json();
  const opponentHeaders = {
    Authorization: `Bearer ${opponentSession.token}`,
    'Content-Type': 'application/json'
  };
  const waitingResponse = await fetch(`${baseUrl}/api/v1/pvp/queue`, {
    method: 'POST',
    headers,
    body: JSON.stringify({})
  });
  assert.equal(waitingResponse.status, 200);
  assert.equal((await waitingResponse.json()).state, 'waiting');
  const pairedResponse = await fetch(`${baseUrl}/api/v1/pvp/queue`, {
    method: 'POST',
    headers: opponentHeaders,
    body: JSON.stringify({})
  });
  assert.equal(pairedResponse.status, 200);
  const paired = await pairedResponse.json();
  assert.equal(paired.state, 'matched');
  const matchId = paired.match.match_id;
  assert.equal(paired.match.round, 1);
  assert.equal(paired.match.total_rounds, 5);
  assert.equal(Object.hasOwn(paired.match.question, 'correct_answer'), false);
  const expirePvpRound = () => {
    const database = new DatabaseSync(join(directory, 'test.sqlite'));
    database.prepare('UPDATE pvp_matches SET round_ends_at=? WHERE id=?').run(Date.now() - 1, matchId);
    database.close();
  };
  const invalidAnswer = await fetch(`${baseUrl}/api/v1/pvp/matches/${matchId}/answer`, {
    method: 'POST',
    headers: opponentHeaders,
    body: JSON.stringify({ question_number: 1, answer: 'Z' })
  });
  assert.equal(invalidAnswer.status, 400);
  for (let round = 1; round <= 5; round++) {
    const roundResponse = await fetch(`${baseUrl}/api/v1/pvp/matches/${matchId}`, { headers });
    const currentMatch = await roundResponse.json();
    assert.equal(currentMatch.round, round);
    const courseQuestion = COURSE_LEVELS.flatMap(level => level.questions)
      .find(question => question.question === currentMatch.question.text || question.question_tl === currentMatch.question.text);
    assert.ok(courseQuestion, `Expected a course question for round ${round}`);
    const firstAnswer = await fetch(`${baseUrl}/api/v1/pvp/matches/${matchId}/answer`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ question_number: round, answer: courseQuestion.correct })
    });
    assert.equal(firstAnswer.status, 200);
    const firstAnswerState = await firstAnswer.json();
    assert.equal(firstAnswerState.round, round);
    assert.equal(firstAnswerState.player.answered, true);
    assert.equal(firstAnswerState.player.answer, courseQuestion.correct);
    assert.equal(firstAnswerState.player.score, round - 1);
    assert.equal(firstAnswerState.player.xp_earned, (round - 1) * 10);
    if (round === 1) {
      const duplicateAnswer = await fetch(`${baseUrl}/api/v1/pvp/matches/${matchId}/answer`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ question_number: round, answer: courseQuestion.correct })
      });
      assert.equal(duplicateAnswer.status, 409);
    }
    const wrongChoice = ['A', 'B', 'C', 'D'].find(choice => choice !== courseQuestion.correct);
    const secondAnswer = await fetch(`${baseUrl}/api/v1/pvp/matches/${matchId}/answer`, {
      method: 'POST',
      headers: opponentHeaders,
      body: JSON.stringify({ question_number: round, answer: round === 2 ? courseQuestion.correct : wrongChoice })
    });
    assert.equal(secondAnswer.status, 200);
    const lockedRoundResponse = await fetch(`${baseUrl}/api/v1/pvp/matches/${matchId}`, { headers });
    const lockedRound = await lockedRoundResponse.json();
    assert.equal(lockedRound.round, round);
    assert.equal(lockedRound.player.score, round - 1);
    assert.equal(lockedRound.opponent.score, round > 2 ? 1 : 0);
    assert.equal(lockedRound.round_result?.number ?? null, round === 1 ? null : round - 1);
    expirePvpRound();
    const revealedResponse = await fetch(`${baseUrl}/api/v1/pvp/matches/${matchId}`, { headers });
    const revealed = await revealedResponse.json();
    assert.equal(revealed.round_result.number, round);
    assert.equal(revealed.round_result.correct_answer, courseQuestion.correct);
    assert.equal(revealed.round_result.player.correct, true);
    assert.equal(revealed.round_result.opponent.correct, round === 2);
    assert.equal(revealed.opponent.score, round >= 2 ? 1 : 0);
  }
  const finalMatchResponse = await fetch(`${baseUrl}/api/v1/pvp/matches/${matchId}`, { headers });
  const finalMatch = await finalMatchResponse.json();
  assert.equal(finalMatch.status, 'completed');
  assert.equal(finalMatch.won, true);
  assert.equal(finalMatch.player.score, 5);
  assert.equal(finalMatch.player.xp_earned, 70);
  const activeChallenge = await fetch(`${baseUrl}/pvp`, {
    headers: { Cookie: websiteCookies.map(cookie => cookie.split(';', 1)[0]).join('; ') }
  });
  const activeChallengeHtml = await activeChallenge.text();
  const challengeStandings = await (await fetch(`${baseUrl}/api/v1/pvp`, { headers })).json();
  assert.match(activeChallengeHtml, /data-pvp-match/);
  assert.match(activeChallengeHtml, /id="pvp-leaderboard"/);
  assert.match(activeChallengeHtml, /class="challenge-menu-heading"/);
  assert.match(activeChallengeHtml, /href="\/quiz"[^>]*>[\s\S]*?<strong>Quiz<\/strong>/);
  assert.match(activeChallengeHtml, /class="challenge-mode-card challenge-mode-pvp"/);
  assert.match(activeChallengeHtml, /src="\/quiz-challenge\.jpeg\?v=1"/);
  assert.match(activeChallengeHtml, /src="\/pvp-challenge\.jpeg\?v=1"/);
  assert.match(activeChallengeHtml, /data-pvp-join/);
  assert.match(activeChallengeHtml, /class="pvp-leaderboard-trophy" src="\/leaderboard-trophy\.jpeg/);
  assert.match(activeChallengeHtml, /data-pvp-standings/);
  assert.match(activeChallengeHtml, /class="pvp-rank-points"/);
  assert.ok(activeChallengeHtml.includes(`<img class="pvp-rank-avatar" src="${noMatchStanding.avatar_image}" alt="">`));
  assert.equal((activeChallengeHtml.match(/class="pvp-rank-row/g) || []).length, challengeStandings.leaderboard.length);
  const trophyImage = await fetch(`${baseUrl}/leaderboard-trophy.jpeg`);
  assert.equal(trophyImage.status, 200);
  assert.match(trophyImage.headers.get('content-type'), /image\/jpeg/);
  assert.ok((await trophyImage.arrayBuffer()).byteLength > 10000);
  for (const iconPath of ['/quiz-challenge.jpeg', '/pvp-challenge.jpeg']) {
    const icon = await fetch(`${baseUrl}${iconPath}`);
    assert.equal(icon.status, 200);
    assert.match(icon.headers.get('content-type'), /image\/jpeg/);
    assert.ok((await icon.arrayBuffer()).byteLength > 10000);
  }
  assert.match(activeChallengeHtml, /Choose your next challenge/);
  assert.doesNotMatch(activeChallengeHtml, /class="pvp-mode-section"/);
  assert.match(activeChallengeHtml, /data-pvp-search/);
  assert.match(activeChallengeHtml, /data-pvp-round-result/);
  assert.match(activeChallengeHtml, /Cancel search/);
  assert.match(activeChallengeHtml, /FIND MATCH/);
  assert.match(activeChallengeHtml, /\/pvp\.js\?v=challenge-menu-v3/);
  const dedicatedMatchPage = await fetch(`${baseUrl}/pvp/match/${matchId}`, {
    headers: { Cookie: websiteCookies.map(cookie => cookie.split(';', 1)[0]).join('; ') }
  });
  assert.equal(dedicatedMatchPage.status, 200);
  const dedicatedMatchHtml = await dedicatedMatchPage.text();
  assert.match(dedicatedMatchHtml, /class="member-body pvp-match-body"/);
  assert.match(dedicatedMatchHtml, /data-pvp-match-id="\d+"/);
  assert.match(dedicatedMatchHtml, /challenge-menu-v2/);
  assert.doesNotMatch(dedicatedMatchHtml, /class="dashboard-home-nav"/);
  const pvpScript = await fetch(`${baseUrl}/pvp.js`);
  assert.equal(pvpScript.status, 200);
  const pvpScriptText = await pvpScript.text();
  assert.match(pvpScriptText, /player\.avatar_image/);
  assert.match(pvpScriptText, /submitAnswer/);
  assert.match(pvpScriptText, /showMatchFound/);
  assert.match(pvpScriptText, /showRoundResult/);
  assert.match(pvpScriptText, /is-selected/);
  const pvpStyles = await fetch(`${baseUrl}/cyberwise.css`);
  assert.equal(pvpStyles.status, 200);
  const pvpStylesText = await pvpStyles.text();
  assert.match(pvpStylesText, /pvp-search-roll/);
  assert.match(pvpStylesText, /pvp-round-reveal/);
  assert.match(pvpStylesText, /pvp-answer-choice\.is-selected/);
  const secondQueue = await fetch(`${baseUrl}/api/v1/pvp/queue`, {
    method: 'POST',
    headers,
    body: JSON.stringify({})
  });
  assert.equal((await secondQueue.json()).state, 'waiting');
  const secondPair = await fetch(`${baseUrl}/api/v1/pvp/queue`, {
    method: 'POST',
    headers: opponentHeaders,
    body: JSON.stringify({})
  });
  const secondMatch = await secondPair.json();
  assert.equal(secondMatch.state, 'matched');
  const forfeitResponse = await fetch(`${baseUrl}/api/v1/pvp/matches/${secondMatch.match.match_id}/forfeit`, {
    method: 'POST',
    headers,
    body: JSON.stringify({})
  });
  const forfeitResult = await forfeitResponse.json();
  assert.equal(forfeitResponse.status, 200);
  assert.equal(forfeitResult.status, 'completed');
  assert.equal(forfeitResult.won, false);
  const opponentMatchResponse = await fetch(`${baseUrl}/api/v1/pvp/matches/${secondMatch.match.match_id}`, { headers: opponentHeaders });
  const opponentMatch = await opponentMatchResponse.json();
  assert.equal(opponentMatch.won, true);
  assert.equal(opponentMatch.player.xp_earned, 20);
  const leaderboardResponse = await fetch(`${baseUrl}/api/v1/pvp`, { headers });
  const updatedLeaderboard = await leaderboardResponse.json();
  const playerStanding = updatedLeaderboard.leaderboard.find(player => player.username === session.user.username);
  assert.ok(playerStanding);
  assert.equal(playerStanding.xp, 70);
  assert.equal(playerStanding.wins, 1);
  const opponentStanding = updatedLeaderboard.leaderboard.find(player => player.username === opponentSession.user.username);
  assert.ok(opponentStanding);
  assert.equal(opponentStanding.wins, 1);
  const opponentLeaderboardResponse = await fetch(`${baseUrl}/api/v1/pvp`, { headers: opponentHeaders });
  const opponentLeaderboard = await opponentLeaderboardResponse.json();
  assert.ok(opponentLeaderboard.leaderboard.some(player => player.username === opponentSession.user.username && player.is_you));
  const cancelQueue = await fetch(`${baseUrl}/api/v1/pvp/queue`, {
    method: 'POST',
    headers,
    body: JSON.stringify({})
  });
  assert.equal((await cancelQueue.json()).state, 'waiting');
  const cancelledQueue = await fetch(`${baseUrl}/api/v1/pvp/queue`, { method: 'DELETE', headers });
  assert.equal((await cancelledQueue.json()).state, 'idle');
  const duplicateSubmission = await fetch(`${baseUrl}/api/v1/quizzes/${courses.levels[0].id}/submit`, {
    method: 'POST',
    headers,
    body: JSON.stringify(onlineAttempt)
  });
  assert.equal(duplicateSubmission.status, 200);
  assert.equal((await duplicateSubmission.json()).percentage, 100);

  const progressResponse = await fetch(`${baseUrl}/api/v1/progress`, { headers });
  const progress = await progressResponse.json();
  assert.equal(progress.summary.level, 2);
  assert.equal(progress.summary.xp, COURSE_LEVEL_XP + 70);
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

test('offline attempts are validated, isolated, and idempotent', async () => {
  const suffix = Date.now();
  const register = async name => {
    const response = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        full_name: 'Offline Test Learner',
        email: `${name}-${suffix}@example.test`,
        username: `${name}_${suffix}`,
        password: 'TestPassphrase2026',
        confirm: 'TestPassphrase2026'
      })
    });
    assert.equal(response.status, 201);
    const body = await response.json();
    return { token: body.token, headers: { Authorization: `Bearer ${body.token}`, 'Content-Type': 'application/json' } };
  };
  const firstUser = await register('offline_a');
  const secondUser = await register('offline_b');
  const courses = await (await fetch(`${baseUrl}/api/v1/courses`, { headers: firstUser.headers })).json();
  const quizResponse = await fetch(`${baseUrl}/api/v1/quizzes/${courses.levels[0].id}`, { headers: firstUser.headers });
  const quiz = await quizResponse.json();
  const clientAttemptId = crypto.randomUUID();
  const answers = quiz.questions.map((question, index) => ({
    question_key: question.question_key,
    question_version: question.question_version,
    answer: COURSE_LEVELS[0].questions[index].correct
  }));
  const endpoint = `${baseUrl}/api/v1/sync/attempts`;
  const submit = (headers, attempt) => fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({ attempts: [attempt] })
  });
  const attempt = { client_attempt_id: clientAttemptId, course_level: 1, answers };

  const staleResponse = await submit(firstUser.headers, {
    ...attempt,
    answers: answers.map((answer, index) => index === 0
      ? { ...answer, question_version: answer.question_version + 1 }
      : answer)
  });
  assert.equal(staleResponse.status, 200);
  assert.equal((await staleResponse.json()).attempts[0].status, 'rejected');

  const syncResponse = await submit(firstUser.headers, attempt);
  assert.equal(syncResponse.status, 200);
  const sync = (await syncResponse.json()).attempts[0];
  assert.equal(sync.status, 'synced');
  assert.equal(sync.result.percentage, 100);
  assert.equal(sync.result.unlocked_level, 2);

  const retryResponse = await submit(firstUser.headers, attempt);
  const retry = (await retryResponse.json()).attempts[0];
  assert.equal(retry.status, 'synced');
  assert.equal(retry.already_synced, true);

  const otherAccountResponse = await submit(secondUser.headers, attempt);
  const otherAccount = (await otherAccountResponse.json()).attempts[0];
  assert.equal(otherAccount.status, 'rejected');

  const progress = await (await fetch(`${baseUrl}/api/v1/progress`, { headers: firstUser.headers })).json();
  assert.equal(progress.summary.attempts, 1);
  assert.deepEqual(progress.course.completedLevels, [1]);
});

test('website course submission scores all answers and marks a newly cleared level', async () => {
  const suffix = Date.now();
  const registration = await fetch(`${baseUrl}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      full_name: 'Website Quiz Learner',
      email: `website-quiz-${suffix}@example.test`,
      username: `webquiz_${suffix}`,
      password: 'TestPassphrase2026',
      confirm: 'TestPassphrase2026'
    })
  });
  assert.equal(registration.status, 201);
  const { token } = await registration.json();
  const webSession = await fetch(`${baseUrl}/api/v1/auth/web-session`, {
    headers: { Authorization: `Bearer ${token}` },
    redirect: 'manual'
  });
  assert.equal(webSession.status, 303);
  const cookies = webSession.headers.getSetCookie()
    .map(cookie => cookie.split(';', 1)[0])
    .join('; ');
  const quizPage = await fetch(`${baseUrl}/quiz/1`, { headers: { Cookie: cookies } });
  assert.equal(quizPage.status, 200);
  const quizHtml = await quizPage.text();
  const csrf = /name="csrf" value="([^"]+)"/.exec(quizHtml)?.[1];
  const questionIds = [...new Set([...quizHtml.matchAll(/name="q_(\d+)"/g)].map((match) => match[1]))];
  assert.ok(csrf);
  assert.equal(questionIds.length, COURSE_LEVELS[0].questions.length);
  const formData = new URLSearchParams([['csrf', csrf]]);
  questionIds.forEach((questionId, index) => {
    formData.set(`q_${questionId}`, COURSE_LEVELS[0].questions[index].correct);
  });

  const submission = await fetch(`${baseUrl}/quiz/1/submit`, {
    method: 'POST',
    headers: { Cookie: cookies, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: formData
  });
  assert.equal(submission.status, 200);
  const resultHtml = await submission.text();
  assert.match(resultHtml, /class="score-ring">100<small>%<\/small>/);
  assert.match(resultHtml, /class="course-result-notice is-cleared is-newly-completed"/);
});

test('bundled Android course content contains no answer keys', async () => {
  const assetUrl = new URL('../android/app/src/main/assets/course-content.json', import.meta.url);
  const course = JSON.parse(await readFile(assetUrl, 'utf8'));
  assert.equal(course.levels.length, COURSE_LEVELS.length);
  for (const level of course.levels) {
    for (const question of level.questions) {
      assert.equal(typeof question.questionKey, 'string');
      assert.equal(question.questionVersion, 1);
      assert.ok(question.questionTl);
      assert.deepEqual(Object.keys(question.choicesTl), ['A', 'B', 'C', 'D']);
      assert.equal(Object.hasOwn(question, 'correct'), false);
      assert.equal(Object.hasOwn(question, 'explanation'), false);
    }
  }
});
