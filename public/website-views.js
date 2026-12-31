(() => {
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);

  const landing = () => `<section class="start-learning-hero"><div class="start-learning-mascot"><div class="start-learning-halo"></div><div class="dash-guardian"><img class="start-learning-mascot-image" src="/cyberwise-mascot.png" alt="CyberWise robot mascot beside a glowing safety shield"></div><span class="mascot-spark spark-left">✦</span><span class="mascot-spark spark-right">✧</span></div><p class="eyebrow">CYBERWISE · DIGITAL SAFETY, MADE PRACTICAL</p><h1>Learn to spot risks.<br><em>Stay safe online.</em></h1><p class="start-learning-copy">Build confidence with friendly, bite-sized lessons on scams, cybercrime news, and safer online choices.</p><a class="start-learning-button" href="/register">Start learning </a><a class="start-learning-login" href="/login">Already have an account? Log In</a></section>`;

  const dashboard = ({ user, progress, featuredQuiz, quizCount }) => {
    const first = esc(user.full_name.split(/\s+/)[0]);
    return `<div class="game-home">
  <header class="game-player-header"><img class="game-player-avatar" src="${esc(user.avatar_image)}" alt=""><div><strong>${first}</strong><small>Student</small></div><span class="game-player-points"><i aria-hidden="true">✦</i>${progress.xp} XP</span></header>
  <a class="game-champion-card" href="/pvp" aria-label="Explore the quiz challenge">
   <span class="game-champion-copy"><small>CYBERWISE CHALLENGE</small><strong>Rise Up Quiz<br>Champion</strong><span>Climb ranks, sharpen your instincts, and become a champion.</span></span>
   <span class="game-champion-trophy" aria-hidden="true">🏆</span>
  </a>
  <a class="game-level-strip" href="/progress" aria-label="View your learning progress">
   <span class="game-level-icon" aria-hidden="true">🏅</span>
   <span class="game-level-copy"><strong>Level ${progress.level} · ${esc(progress.rank)}</strong><small>${progress.levelXp} / 100 XP · ${progress.nextLevelXp} XP to Level ${progress.level + 1}</small></span>
   <span class="game-level-action" aria-hidden="true">✦</span>
  </a>
  <section class="game-popular" aria-labelledby="game-popular-title">
   <header class="game-popular-heading"><h2 id="game-popular-title">Popular Game</h2><a href="/quiz">See all</a></header>
   <article class="game-feature-card">
    <div class="game-feature-copy"><span class="game-feature-tag">CYBER SAFETY</span><h3>${featuredQuiz ? esc(featuredQuiz.title) : 'Quick Quiz'}</h3><p>${featuredQuiz ? esc(featuredQuiz.description) : 'Practice spotting scams and make safer choices with a quick cyber-safety quiz.'}</p><small>${quizCount ? `${quizCount} ${quizCount === 1 ? 'quiz' : 'quizzes'} available` : 'Quizzes coming soon'}</small><a class="game-feature-link" href="/quiz" aria-label="Browse quizzes">GO</a></div>
    <span class="game-feature-badge" aria-hidden="true">✦</span>
    <div class="game-feature-art" aria-hidden="true"><img src="/cyberwise-turtle.png?v=20261231" alt=""></div>
   </article>
  </section>
 </div>`;
  };

  const courseCatalog = ({ levels = [], practice = [], completedLevels = [], passPercentage = 80, xpPerLevel = 100 } = {}) => {
    const cards = levels.map((quiz) => {
      const level = quiz.course_level;
      return `<article class="course-level-card ${quiz.completed ? 'is-complete' : quiz.unlocked ? 'is-current' : 'is-locked'}"><div class="course-level-top"><span>LEVEL ${String(level).padStart(2, '0')}</span><span>${quiz.completed ? 'CLEARED' : quiz.unlocked ? 'READY' : 'LOCKED'}</span></div><h2>${esc(quiz.title.replace(/^Level \d+:\s*/, ''))}</h2><p>${esc(quiz.description)}</p><div class="course-level-meta"><span>${quiz.question_count} questions</span><span>${xpPerLevel} XP for first pass</span></div>${quiz.unlocked ? `<a class="course-level-button" href="/quiz/${quiz.id}">${quiz.completed ? 'Replay level' : 'Start level'}</a>` : `<span class="course-level-button is-disabled">Clear Level ${level - 1} first</span>`}</article>`;
    }).join('');
    const otherQuizzes = practice.length ? `<section class="section other-quizzes"><div class="section-head"><div><p class="eyebrow">EXTRA PRACTICE</p><h2>Practice quizzes</h2></div></div><div class="cards">${practice.map((quiz) => `<a class="card" href="/quiz/${quiz.id}"><span class="badge published">${quiz.question_count} questions</span><h3>${esc(quiz.title)}</h3><p>${esc(quiz.description)}</p><span class="arrow">Start quiz </span></a>`).join('')}</div></section>` : '';
    return `<section class="course-page"><header class="course-page-heading"><p class="eyebrow">CYBERCRIME LEARNING PATH</p><h1>Level up your knowledge.</h1><p>Work through textbook-based challenges that grow from core concepts to applied case analysis. Score at least ${passPercentage}% to clear a level and earn ${xpPerLevel} XP.</p><div class="course-path-summary"><strong>${completedLevels.length} / ${levels.length}</strong><span>levels cleared</span><span>·</span><span>100 XP advances one profile level</span></div></header><section class="course-level-grid" aria-label="Course levels">${cards}</section></section>${otherQuizzes}`;
  };
  const quizPage = ({ quiz, questions, passPercentage, csrf = '' }) => {
    const eyebrow = quiz.course_level
      ? `COURSE LEVEL ${String(quiz.course_level).padStart(2, '0')} · PASS ${passPercentage}% · ${questions.length} QUESTIONS`
      : `KNOWLEDGE CHECK · ${questions.length} QUESTIONS`;
    const csrfInput = csrf ? `<input type="hidden" name="csrf" value="${esc(csrf)}">` : '';
    return `<section class="section narrow"><p class="eyebrow">${eyebrow}</p><h1>${esc(quiz.title)}</h1><p>${esc(quiz.description || '')}</p><form method="post" action="/quiz/${quiz.id}/submit" class="quiz-form" data-form="quiz" data-quiz-id="${quiz.id}">${csrfInput}${questions.map((question, index) => `<fieldset><legend${question.isTagalog ? ' data-no-translate' : ''}>${index + 1}. ${esc(question.question)}</legend>${Object.entries(question.choices).map(([key, choice]) => `<label class="choice"><input type="radio" name="q_${question.id}" value="${key}" required><span${question.isTagalog ? ' data-no-translate' : ''}><b>${key}.</b> ${esc(choice)}</span></label>`).join('')}</fieldset>`).join('')}<button class="button" type="submit">Submit answers</button></form></section>`;
  };
  const quizResult = (result) => {
    const passPercentage = result.pass_percentage;
    const newlyCleared = Boolean(result.quiz.course_level && result.newly_completed && result.percentage >= passPercentage);
    const heading = result.percentage >= 80 ? 'Excellent work!' : result.percentage >= 50 ? 'Good progress!' : 'Keep learning!';
    let noticeText;
    if (!result.quiz.course_level) {
      noticeText = `You earned ${result.xp_earned} XP for correct answers.`;
    } else if (result.percentage < passPercentage) {
      noticeText = `You need at least ${passPercentage}% to clear this level and unlock the next one.`;
    } else if (result.newly_completed) {
      noticeText = `Level cleared! You earned ${result.xp_earned} XP.${result.unlocked_level <= result.total_levels ? ` Level ${result.unlocked_level} is now open.` : ' You cleared the full course.'}`;
    } else {
      noticeText = 'You cleared this level earlier, so no extra level XP was awarded.';
    }
    const avatarMessage = (result.avatar_unlocks || []).length
      ? `<p class="avatar-unlock-message">Avatar unlocked: ${result.avatar_unlocks.map(esc).join(', ')}.</p>` : '';
    const reviews = (result.review || []).map((item, index) => `<article class="answer-review ${item.is_correct ? 'is-correct' : 'is-incorrect'}"><div class="review-label">${item.is_correct ? '✓ Correct answer' : '! Review this one'} <span>QUESTION ${String(index + 1).padStart(2, '0')}</span></div><h3>${esc(item.question)}</h3><p>Your answer: <b>${esc(item.selected_text || 'No answer selected')}</b></p>${item.is_correct ? '' : `<p>Best answer: <b>${esc(item.correct_text)}</b></p>`}<div class="why-box"><b>Why it matters</b><p>${esc(item.explanation)}</p></div></article>`).join('');
    return `<section class="result"><p class="eyebrow">QUIZ COMPLETE</p><div class="score-ring">${result.percentage}<small>%</small></div><h1>${heading}</h1><p>${esc(result.quiz.title)}</p><section class="course-result-notice ${result.quiz.course_level && result.percentage < passPercentage ? 'needs-retry' : 'is-cleared'}${newlyCleared ? ' is-newly-completed' : ''}"><b>${result.quiz.course_level ? result.percentage >= passPercentage ? 'LEVEL CLEARED' : 'LEVEL NOT CLEARED' : `+${result.xp_earned} XP`}</b><p>${esc(noticeText)}</p>${avatarMessage}</section><div class="result-grid"><div><b>${result.total}</b><span>Total questions</span></div><div><b>${result.correct}</b><span>Correct</span></div><div><b>${result.total - result.correct}</b><span>Incorrect</span></div><div><b>${result.correct}/${result.total}</b><span>Final score</span></div></div><a class="button" href="/quiz">Continue learning</a></section><section class="review-section"><div class="panel-heading"><div><p class="eyebrow">LEARN FROM EACH ROUND</p><h2>Answer review</h2></div><span class="path-meta">${result.total} questions</span></div>${reviews}</section>`;
  };

  const pvpMatchPanel = (hidden = false) => `<section class="pvp-match-panel pvp-match-panel-full" data-pvp-panel${hidden ? ' hidden' : ''} aria-live="polite">
   <div class="pvp-match-heading"><div><span data-pvp-round>ROUND 1 OF 5</span><strong data-pvp-timer>15s</strong></div><div class="pvp-match-scores"><span data-pvp-player-score>You 0</span><b>VS</b><span data-pvp-opponent-score>Opponent 0</span></div></div>
   <p class="pvp-match-opponent" data-pvp-opponent>Opponent</p>
   <h3 data-pvp-question>Loading match…</h3>
   <div class="pvp-match-choices" data-pvp-choices></div>
   <div class="pvp-round-result" data-pvp-round-result hidden aria-live="polite">
    <span data-pvp-round-result-number></span>
    <strong data-pvp-round-result-outcome></strong>
    <p data-pvp-round-result-correct></p>
    <small data-pvp-round-result-details></small>
   </div>
   <p class="pvp-match-feedback" data-pvp-feedback role="status"></p>
   <button class="pvp-match-forfeit" type="button" data-pvp-forfeit>Forfeit match</button>
   <div class="pvp-match-result" data-pvp-result hidden></div>
   <a class="pvp-match-return" data-pvp-return href="/pvp" hidden>Return to arena</a>
  </section>`;

  const pvpMatch = ({ apiToken = '', matchId } = {}) => `<section class="pvp-match-page" data-pvp-match data-api-token="${esc(apiToken)}" data-pvp-match-id="${Number(matchId)}">
   <header class="pvp-match-page-header"><a href="/pvp" aria-label="Return to arena">‹</a><span>CYBERWISE ARENA</span><b>LIVE DUEL</b></header>
   <div class="pvp-match-page-intro"><p class="pvp-search-kicker">HEAD-TO-HEAD CHALLENGE</p><h1>Match in progress</h1><p>Answer before the timer runs out. Correct answers earn PvP XP.</p></div>
   ${pvpMatchPanel()}
  </section>`;

  const challenge = ({ quizCount = 0, courseBank = {}, available = false, apiToken = '', leaderboard = [], myRank, myXp = 0, myWins = 0 } = {}) => {
    courseBank = { levels: 0, questions: 0, ...courseBank };
    const rows = leaderboard.map((player) => `<li class="pvp-rank-row ${player.is_you ? 'is-you' : ''}"><span class="pvp-rank-position">${String(player.rank).padStart(2, '0')}</span><div class="pvp-rank-identity"><strong>${esc(player.username)}</strong>${player.is_you ? '<small>YOU</small>' : ''}</div><strong class="pvp-rank-wins">${player.xp} XP<small>${player.wins} ${player.wins === 1 ? 'WIN' : 'WINS'}</small></strong></li>`).join('');
    const ownRank = myRank > 10 ? `<p class="pvp-rank-self">Your current place: <b>#${myRank}</b> · ${myXp} XP · ${myWins} wins</p>` : '';
    const standings = rows ? `<ol class="pvp-rank-list" aria-label="Top PvP players">${rows}</ol>${ownRank}` : '<div class="pvp-leaderboard-empty" role="status"><span class="pvp-leaderboard-icon" aria-hidden="true">&#x2694;</span><div><b>The arena standings start with the first match</b><p>Earn PvP XP by answering correctly and winning matches.</p></div></div>';
    return `<section class="pvp-page">
  <header class="pvp-hero" id="pvp-hero">
   <div class="pvp-hero-copy">
    <span class="pvp-mark" aria-hidden="true">&#x2694;</span>
    <p class="learner-kicker">CYBERWISE · MISSION CONTROL</p>
    <h1>Choose your next challenge</h1>
    <p>Sharpen your instincts solo, or get ready to face another learner in the arena.</p>
    <div class="pvp-hero-actions"><a class="pvp-primary" href="#challenge-modes">Choose a mode</a><a class="pvp-secondary" href="#pvp-leaderboard">View standings</a></div>
    <div class="pvp-hero-status"><span aria-hidden="true"></span>${quizCount ? 'Solo quest available' : 'Quizzes coming soon'} <i aria-hidden="true">·</i> ${available ? 'PvP arena open' : 'PvP needs five course questions'}</div>
   </div>
   <div class="pvp-hero-art" aria-hidden="true"><div class="pvp-arena-orbit"></div><span class="pvp-arena-player">⚔</span><b>VS</b><span class="pvp-arena-player">🛡</span></div>
  </header>
  <section class="pvp-mode-section" id="challenge-modes" aria-labelledby="pvp-mode-title">
   <header class="pvp-mode-heading"><div><p class="learner-kicker">SELECT YOUR MODE</p><h2 id="pvp-mode-title">Pick a mission</h2></div><span>One arena. Two ways to play.</span></header>
   <div class="pvp-options">
    <article class="pvp-mode-card pvp-mode-solo">
     <div class="pvp-mode-top"><span class="pvp-mode-icon" aria-hidden="true">&#x1F9E0;</span><span class="pvp-mode-label">SOLO QUEST</span></div>
     <p class="pvp-mode-index">MISSION 01</p><h2>Quick Quiz</h2>
     <p class="pvp-mode-description">Take on a cyber-safety quiz, test your instincts, and review every answer.</p>
     <div class="pvp-mode-details"><span>${quizCount ? 'READY TO PLAY' : 'NO QUIZZES YET'}</span><strong>${quizCount} ${quizCount === 1 ? 'quiz' : 'quizzes'}</strong></div>
     <a class="pvp-mode-button" href="/quiz">Browse quizzes</a>
    </article>
    <article class="pvp-mode-card pvp-mode-duel">
     <div class="pvp-mode-top"><span class="pvp-mode-icon" aria-hidden="true">&#x1F91D;</span><span class="pvp-mode-label">DUEL ARENA</span></div>
     <p class="pvp-mode-index">MISSION 02</p><h2>PvP Match</h2>
     <p class="pvp-mode-description">Find a learner for a shared five-question cyber-safety duel. Each round is timed, and correct answers earn XP.</p>
     <div class="pvp-mode-details"><span>5 ROUNDS · 15 SECONDS EACH</span><strong>${courseBank.questions} course questions</strong></div>
     <div class="pvp-game" data-pvp-match data-api-token="${esc(apiToken)}">
      <button class="pvp-mode-button ${available ? '' : 'is-locked'}" type="button" data-pvp-join ${available ? '' : 'disabled'}>${available ? 'Find a match' : 'Questions unavailable'}</button>
      <p class="pvp-game-status" data-pvp-status role="status" aria-live="polite">${available ? 'Match with another learner to start.' : 'The course question bank needs at least five questions.'}</p>
      <section class="pvp-matchmaking" data-pvp-search hidden role="status" aria-live="polite" aria-label="PvP matchmaking">
       <div class="pvp-search-card">
        <span class="pvp-search-kicker">CYBERWISE ARENA</span>
        <h2 data-pvp-search-title>Looking for an opponent</h2>
        <p data-pvp-search-message>Connecting you with another learner…</p>
        <div class="pvp-search-stage" aria-hidden="true">
         <div class="pvp-search-orbit"></div>
         <div class="pvp-search-player pvp-search-you"><span>YOU</span></div>
         <div class="pvp-search-ball"><span>8</span></div>
         <div class="pvp-search-player pvp-search-opponent"><span>?</span></div>
        </div>
        <div class="pvp-search-dots" aria-hidden="true"><i></i><i></i><i></i></div>
        <button class="pvp-search-cancel" type="button" data-pvp-cancel>Cancel search</button>
       </div>
      </section>
      ${pvpMatchPanel(true)}
     </div>
    </article>
   </div>
  </section>
  <section class="pvp-leaderboard" id="pvp-leaderboard" aria-labelledby="pvp-leaderboard-title"><header class="pvp-leaderboard-heading"><div><p class="learner-kicker">ARENA STANDINGS</p><h2 id="pvp-leaderboard-title">PvP leaderboard</h2></div><span class="pvp-leaderboard-badge">RANKED BY XP · WINS</span></header>${standings}</section>
 </section>`;
  };

  const scamCatalog = ({ selected, categories, total, items }) => {
    const chips = [`<a class="category-chip ${selected ? '' : 'active'}" href="/scams">All guides <span>${total}</span></a>`,
      ...categories.map(({ category, count }) => `<a class="category-chip ${selected === category ? 'active' : ''}" href="/scams?category=${encodeURIComponent(category)}">${esc(category)} <span>${count}</span></a>`)].join('');
    return `<section class="content-heading"><div><p class="eyebrow">SCAM AWARENESS</p><h1>Recognize the pattern.</h1><p>Explore common scam tactics, learn what to look for, and find a safer next step.</p></div><div class="heading-note"><b>${items.length}</b><span>guide${items.length === 1 ? '' : 's'} in this view</span></div></section><section class="category-section"><div class="category-heading"><div><p class="eyebrow">BROWSE BY TOPIC</p><h2>Scam categories</h2></div></div><div class="category-chips">${chips || '<span class="category-chip active">All guides</span>'}</div></section><section class="section content-grid-section"><div class="section-head"><div><p class="eyebrow">PRACTICAL GUIDES</p><h2>${selected ? esc(selected) : 'Build your scam-spotting skills'}</h2></div><span class="path-meta">${items.length} available</span></div><div class="cards guide-grid">${items.map((item, index) => `<a class="guide-card" href="/scams/${item.id}"><div class="guide-card-top"><span class="topic-icon">${['◇', '◎', '◉', '◈'][index % 4]}</span><span class="badge published">${esc(item.category)}</span></div><h3>${esc(item.title)}</h3><p>${esc(item.description.slice(0, 165))}${item.description.length > 165 ? '…' : ''}</p><div class="guide-card-foot"><span>Warning signs · Prevention tips</span><b>Read guide </b></div></a>`).join('') || '<p class="empty">Guides for this topic are coming soon.</p>'}</div></section>`;
  };
  const scamArticle = (item) => `<article class="reading"><a href="/scams"> All guides</a><p class="eyebrow">${esc(item.category)}</p><h1>${esc(item.title)}</h1><p class="lead">${esc(item.description)}</p><h2>Warning signs</h2><p class="preserve">${esc(item.warning_signs)}</p><h2>How to protect yourself</h2><p class="preserve">${esc(item.prevention_tips)}</p></article>`;

  const newsDate = (value) => {
    const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00Z`) : new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  };
  const youtubeId = (value) => {
    try {
      const url = new URL(value);
      const host = url.hostname.replace(/^www\./, '');
      const id = host === 'youtu.be' ? url.pathname.split('/').filter(Boolean)[0]
        : host === 'youtube.com' || host === 'youtube-nocookie.com'
          ? url.pathname === '/watch' ? url.searchParams.get('v') : /^\/embed\/([\w-]{11})/.exec(url.pathname)?.[1]
          : '';
      return /^[\w-]{11}$/.test(id || '') ? id : '';
    } catch {
      return '';
    }
  };
  const newsVideoPreview = (id, title) => `<div class="news-video-preview" data-video-id="${id}" data-video-title="${esc(title)}"><img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="" loading="lazy"><button type="button" aria-label="Play video: ${esc(title)}"><span aria-hidden="true">▶</span></button></div>`;
  const newsCatalog = ({ selected, topicCount, topics, items }) => {
    const liveItems = items.filter((item) => item.slug?.startsWith('feed-'));
    const liveStories = liveItems.length;
    const topicOptions = [`<option value="" ${selected ? '' : 'selected'}>All topics (${topicCount})</option>`, ...topics.map((topic) => `<option value="${esc(topic.topic)}" ${selected === topic.topic ? 'selected' : ''}>${esc(topic.topic)} (${topic.count})</option>`)].join('');
    const emptyState = items.length ? '' : `<section class="empty-state"><span class="topic-icon">◷</span><h2>${selected ? 'No stories in this topic yet' : 'No stories available yet'}</h2><p>Try another topic or check back soon for fresh cybersecurity headlines.</p></section>`;
    const topicResultHeading = selected ? `<div class="news-topic-result"><div><p class="eyebrow">YOUR SELECTED SIGNAL</p><h2>Stories in this topic</h2></div><span>${items.length} ${items.length === 1 ? 'story' : 'stories'}</span></div>` : '';
    const stories = items.length ? `<section class="news-headlines"><div class="news-section-heading"><div><p class="eyebrow">FRESH FROM THE FEED</p><h2>${selected ? 'More stories in this topic' : 'Latest headlines'}</h2></div><span>${liveStories ? `${liveStories} live stories` : `${items.length} stories`}</span></div><div class="news-headline-grid">${items.map((item) => `<article class="news-headline-card"><div class="news-card-top"><span class="news-topic-tag">${esc(item.topic || 'Cybercrime')}</span><time datetime="${esc(item.published_at || item.publication_date)}">${esc(newsDate(item.published_at || item.publication_date))}</time></div><h3><a href="/news/${item.id}">${esc(item.title)}</a></h3><p>${esc(item.description)}</p><div class="news-card-bottom"><span>${esc(item.source_name)}</span><a href="/news/${item.id}" aria-label="Read ${esc(item.title)}">Read <span aria-hidden="true">↗</span></a></div></article>`).join('')}</div></section>` : '';
    const videoItems = [];
    const videoIds = new Set();
    for (const item of items) {
      const id = youtubeId(item.related_video_url);
      if (!id || videoIds.has(id)) continue;
      videoIds.add(id);
      videoItems.push({ ...item, videoId: id });
      if (videoItems.length === 6) break;
    }
    const videoSection = videoItems.length ? `<section class="news-related-videos"><div class="news-section-heading"><div><p class="eyebrow">WATCH & LEARN</p><h2>Videos related to the news</h2></div><span>${videoItems.length} videos</span></div><div class="news-video-grid">${videoItems.map((item) => `<article class="news-video-card">${newsVideoPreview(item.videoId, item.related_video_title)}<div class="news-video-card-copy"><span class="news-topic-tag">${esc(item.topic || 'Cybercrime')}</span><h3>${esc(item.related_video_title)}</h3><span>${esc(item.related_video_source || item.source_name)}</span></div></article>`).join('')}</div></section>` : '';
    const feedNote = liveStories ? `Updated automatically from ${esc([...new Set(liveItems.map((item) => item.source_name))].join(', '))}.` : 'Latest feed headlines load when the news service refreshes.';
    return `<section class="news-page"><header class="news-masthead"><div class="news-masthead-copy"><p class="news-live-label"><span></span>CYBERWISE THREAT BRIEFING</p><h1>Know what’s happening.<br><em>Stay one step ahead.</em></h1><p class="news-masthead-intro">The cybercrime stories worth your attention, gathered from trusted security newsrooms and ready to explore.</p><div class="news-source-line"><span>FOLLOW THE SIGNAL</span><b>BleepingComputer</b><i></i><b>The Hacker News</b><i></i><b>SecurityWeek</b></div></div><div class="news-masthead-art" aria-hidden="true"><div class="news-radar"><span></span><i></i><b></b></div><div class="news-radar-caption">THREAT<br>RADAR <span>● LIVE</span></div><div class="news-masthead-stat"><b>${liveStories || items.length}</b><span>${liveStories ? 'fresh headlines' : 'news stories'}</span></div></div></header><div class="news-feed-status"><span class="news-status-pulse"></span><span>${feedNote}</span><b>${items.length} STORIES</b></div><section class="news-topic-section"><div class="news-section-heading"><div><p class="eyebrow">PICK YOUR SIGNAL</p><h2>Explore by topic</h2></div><form class="category-select" method="get" action="/news"><label for="news-topic">Filter topics</label><select id="news-topic" name="topic" data-news-topic>${topicOptions}</select></form></div></section>${topicResultHeading}${emptyState}${stories}${videoSection}<p class="news-source-note">Headlines and summaries are provided by their publishers. Open a story to read the original coverage.</p></section><script src="/news.js?v=news-topic-results-scroll-v1" defer></script>`;
  };
  const newsArticle = (item) => {
    const id = youtubeId(item.related_video_url);
    const articleVideo = id ? newsVideoPreview(id, item.related_video_title)
      : /^https:\/\/.+\.(mp4|webm)(?:\?.*)?$/i.test(String(item.related_video_url || ''))
        ? `<video class="news-video-file" controls playsinline preload="metadata" src="${esc(item.related_video_url)}"></video>`
        : item.related_video_url ? `<p><a class="button small" href="${esc(item.related_video_url)}" target="_blank" rel="noopener noreferrer">Watch briefing video</a></p>` : '';
    const articleVideoMarkup = item.related_video_url ? `<section class="news-article-video"><p class="eyebrow">RELATED VIDEO</p><h2>${esc(item.related_video_title)}</h2>${articleVideo}</section>` : '';
    return `<article class="reading"><a class="news-back button" href="/news"><span aria-hidden="true">&#x2190;</span>Back to all news</a><p class="eyebrow">${esc(item.topic || 'General')} · ${esc(item.source_name)} · ${esc(item.publication_date)}</p><h1>${esc(item.title)}</h1><p class="lead">${esc(item.description)}</p>${item.image ? `<img class="feature-img" src="${esc(item.image)}" alt="">` : ''}<p class="preserve">${esc(item.content)}</p>${articleVideoMarkup}<p>Original source: <a href="${esc(item.source_url)}" target="_blank" rel="noopener noreferrer">${esc(item.source_name)} </a></p></article>${id ? '<script src="/news.js?v=news-topic-results-scroll-v1" defer></script>' : ''}`;
  };

  const progressPage = ({ summary, course, recent, achievements }) => {
    const recentItems = (recent || []).slice(0, 6).map((item) => `<article class="progress-result"><div><b>${esc(item.title)}</b><small>${esc(item.completed_at)}</small></div><span>${item.correct}/${item.total} correct</span><strong>${Math.round(item.percentage)}%</strong></article>`).join('');
    const achievementItems = achievements || [];
    const achievementCards = achievementItems.map((item) => `<article class="achievement-card ${item.earned ? 'is-earned' : 'is-locked'}"><img class="achievement-icon" src="${esc(item.icon)}" alt="" loading="lazy"><div><h3>${esc(item.title)}</h3><p>${esc(item.description)}</p></div><span class="achievement-state">${item.earned ? 'Earned' : 'Locked'}</span></article>`).join('');
    const earned = achievementItems.filter((item) => item.earned).length;
    return `<section class="progress-hero"><div><p class="eyebrow">YOUR LEARNING JOURNEY</p><h1>Level up your cyber smarts.</h1><p>Complete each course level to earn XP, increase your profile level, and unlock new avatars.</p></div><div class="level-emblem"><span>LEVEL</span><b>${summary.level}</b><small>${esc(summary.rank)}</small></div></section>
      <section class="level-card"><div class="level-card-top"><div><p class="eyebrow">CURRENT RANK</p><h2>${esc(summary.rank)}</h2></div><strong>${summary.xp} XP</strong></div><div class="xp-track" role="progressbar" aria-label="Progress to next level" aria-valuemin="0" aria-valuemax="${course.xpPerProfileLevel}" aria-valuenow="${summary.levelXp}"><span style="width:${summary.levelXp}%"></span></div><div class="xp-caption"><span>${summary.levelXp} / ${course.xpPerProfileLevel} XP to next level</span><span>Next: ${esc(summary.nextRank)}</span></div><p class="xp-hint">Pass a course level with at least ${course.passPercentage}% to earn ${course.xpPerLevel} XP once. Practice quizzes award ${course.xpPerCorrectAnswer} XP per correct answer.</p></section>
      <section class="progress-stats"><article><span>✦</span><b>${summary.xp}</b><small>Total XP</small></article><article><span>◉</span><b>${summary.attempts}</b><small>Quizzes completed</small></article><article><span>✓</span><b>${summary.average || 0}%</b><small>Average score</small></article><article><span>◆</span><b>${summary.uniqueQuizzes}</b><small>Different quizzes tried</small></article></section>
      <section class="course-progress-panel"><div><p class="eyebrow">COURSE PATH</p><h2>${course.completedLevels.length} / ${course.totalLevels} levels cleared</h2><p>Score at least ${course.passPercentage}% to unlock the next level. You can replay cleared levels for practice.</p></div><a class="button" href="/quiz">${course.unlockedLevel <= course.totalLevels ? 'Continue course' : 'Review course'}</a></section>
      <section class="progress-section achievement-overview"><div class="progress-section-heading"><div><p class="eyebrow">REWARDS</p><h2>Achievements</h2><p>Collect badges as you build your cyber safety skills.</p></div><div class="achievement-tools"><div class="achievement-peek">${achievementItems.slice(0, 5).map((item) => `<img class="achievement-peek-badge ${item.earned ? '' : 'is-locked'}" src="${esc(item.icon)}" alt="${esc(item.title)}" title="${esc(item.title)}" loading="lazy">`).join('')}<span>+${Math.max(0, achievementItems.length - 5)}</span></div><button type="button" class="achievement-open" data-open-achievements aria-haspopup="dialog" aria-controls="achievement-dialog">View all <span>${earned} / ${achievementItems.length}</span></button></div></div></section><dialog class="achievement-dialog" id="achievement-dialog" aria-labelledby="achievement-dialog-title"><div class="achievement-dialog-panel"><header><div><p class="eyebrow">YOUR COLLECTION</p><h2 id="achievement-dialog-title">Achievement badges</h2><p>${earned} of ${achievementItems.length} badges earned</p></div><button type="button" class="achievement-close" data-close-achievements aria-label="Close badges">×</button></header><div class="achievement-grid">${achievementCards}</div></div></dialog>
      <section class="progress-section"><div class="progress-section-heading"><div><p class="eyebrow">RECENT ACTIVITY</p><h2>Your quiz history</h2></div><a href="/quiz">Browse quizzes</a></div><div class="progress-results">${recentItems || '<div class="progress-empty"><span>✧</span><h3>Your first level is waiting</h3><p>Complete a quiz to earn XP, build your progress, and start unlocking achievements.</p><a class="button" href="/quiz">Explore quizzes</a></div>'}</div></section><script src="/achievements.js?v=dialog-v1" defer></script>`;
  };
  const profilePage = ({ user, avatars, level, csrf = '', message = '', readOnly = false }) => {
    const selected = user.avatar_id || 'civilian';
    const selectedIndex = Math.max(0, avatars.findIndex((avatar) => avatar.id === selected));
    const selectedAvatar = avatars[selectedIndex];
    const hiddenCsrf = csrf ? `<input type="hidden" name="csrf" value="${esc(csrf)}">` : '';
    const locked = readOnly ? ' disabled' : '';
    const avatarCards = avatars.map((avatar, index) => `<label class="profile-avatar-option ${avatar.unlocked ? '' : 'is-locked'}"><input type="radio" name="avatar_id" value="${esc(avatar.id)}" data-label="${esc(avatar.name)}" ${avatar.unlocked && !readOnly ? '' : 'disabled'} ${avatar.id === selected ? 'checked' : ''}><span class="profile-avatar-art avatar-${index + 1}" role="img" aria-label="${esc(avatar.name)}"></span><span class="profile-avatar-name">${esc(avatar.name)}</span>${avatar.unlocked ? '' : `<span class="profile-avatar-lock">Unlock at Level ${avatar.required_level}</span>`}<span class="profile-avatar-check" aria-hidden="true">✓</span></label>`).join('');
    return `<section class="profile-page">${message ? `<p class="app-error" role="alert">${esc(message)}</p>` : ''}
      <section class="profile-card ${readOnly ? 'guest-profile-readonly' : ''}" id="profile-avatars">${readOnly ? '<p class="profile-label">GUEST PROFILE · VIEW ONLY</p>' : ''}<div class="profile-card-heading"><div><p class="profile-label">MAKE IT YOURS</p><h2>Choose your avatar</h2><p>Start as Regular Civilian. Reach new profile levels to unlock more characters.</p><small class="avatar-unlock-progress">Level ${level} · ${avatars.filter((avatar) => avatar.unlocked).length} of ${avatars.length} avatars unlocked</small></div><div class="profile-current-row"><span class="profile-current-avatar avatar-${selectedIndex + 1}" role="img" aria-label="${esc(selectedAvatar.name)}"></span><div><b id="avatar-preview-label">${esc(selectedAvatar.name)}</b><button type="button" class="profile-secondary" id="change-avatar-toggle" aria-expanded="false"${locked}>Change avatar</button></div></div></div><form method="post" action="/profile/avatar" data-form="avatar">${hiddenCsrf}<dialog class="avatar-dialog" id="avatar-dialog"><div class="avatar-dialog-heading"><div><p class="profile-label">MAKE IT YOURS</p><h3>Choose your avatar</h3></div><button type="button" class="avatar-dialog-close" id="avatar-dialog-close" aria-label="Close avatar selection"${locked}>×</button></div><div class="profile-avatar-grid">${avatarCards}</div><div class="avatar-dialog-actions"><button type="button" class="profile-secondary" id="avatar-dialog-cancel"${locked}>Cancel</button><button class="profile-primary"${locked}>Save avatar</button></div></dialog></form></section>
      <section class="profile-card" id="language-settings"><div class="profile-card-heading"><div><p class="profile-label">PREFERENCES</p><h2>App language</h2><p>Choose English or Tagalog for your CyberWise experience.</p></div></div><form class="profile-setting" method="post" action="/profile/language" data-form="language">${hiddenCsrf}<label>Language<select name="language"${locked}><option value="en" ${user.language==='tl'?'':'selected'}>English</option><option value="tl" ${user.language==='tl'?'selected':''}>Tagalog</option></select></label><button class="profile-secondary"${locked}>Save language</button></form></section>
      <section class="profile-card" id="profile-details"><div class="profile-card-heading"><div><p class="profile-label">ACCOUNT SETTINGS</p><h2>Your information</h2><p>Update the details connected to your learning account.</p></div></div><div class="profile-settings-grid">
      <form class="profile-setting" method="post" action="/profile/name" data-form="profile-name">${hiddenCsrf}<h3>Display name</h3><p>Shown across your learning space.</p><label>Full name<input name="full_name" value="${esc(user.full_name)}" minlength="2" maxlength="80" required autocomplete="name"${readOnly ? ' readonly' : ''}></label><button class="profile-secondary"${locked}>Save name</button></form>
      <form class="profile-setting" method="post" action="/profile/username" data-form="profile-username">${hiddenCsrf}<h3>Username</h3><p>Used to identify your account.</p><label>Username<input name="username" value="${esc(user.username)}" minlength="3" maxlength="24" pattern="[A-Za-z0-9_.-]{3,24}" required autocomplete="username"${readOnly ? ' readonly' : ''}></label><small>3–24 letters, numbers, dots, dashes, or underscores.</small><button class="profile-secondary"${locked}>Save username</button></form>
      <div class="profile-setting"><h3>Email address</h3><p>Your registered account email.</p><label>Email<input value="${esc(user.email)}" readonly aria-readonly="true"></label><small>Email changes are managed by account support.</small></div>
      <form class="profile-setting profile-password" method="post" action="/profile/password" data-form="password">${hiddenCsrf}<h3>Change password</h3><p>Use at least 10 characters.</p>${[['current_password', 'Current password', 'current-password'], ['new_password', 'New password', 'new-password'], ['confirm_password', 'Confirm new password', 'new-password']].map(([name, label, autocomplete]) => `<label>${label}<span class="profile-password-wrap"><input name="${name}" type="password" required autocomplete="${autocomplete}" ${name === 'current_password' ? '' : 'minlength="10"'}${readOnly ? ' readonly' : ''}><button type="button" data-profile-toggle${locked}>Show</button></span></label>`).join('')}<button class="profile-secondary"${locked}>Update password</button></form></div></section>
      <section class="profile-logout"><div><h2>Ready to go?</h2><p>Your account stays saved for next time.</p></div><form method="post" action="/logout" data-logout-confirm><input type="hidden" name="csrf" value="${esc(csrf)}"><button class="profile-logout-button" data-logout><span aria-hidden="true">↪</span> Log out</button></form></section></section><script src="/profile.js?v=avatars-v5" defer></script>`;
  };

  globalThis.CyberWiseViews = { landing, dashboard, courseCatalog, quizPage, quizResult, challenge, pvpMatch, scamCatalog, scamArticle, newsCatalog, newsArticle, progressPage, profilePage };
})();
