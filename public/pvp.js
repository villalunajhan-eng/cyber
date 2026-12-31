(() => {
  const root = document.querySelector('[data-pvp-match]');
  if (!root) return;

  const token = root.dataset.apiToken;
  const initialMatchId = Number(root.dataset.pvpMatchId);
  const joinButton = root.querySelector('[data-pvp-join]');
  const cancelButton = root.querySelector('[data-pvp-cancel]');
  const status = root.querySelector('[data-pvp-status]');
  const searchScreen = root.querySelector('[data-pvp-search]');
  const searchTitle = root.querySelector('[data-pvp-search-title]');
  const searchMessage = root.querySelector('[data-pvp-search-message]');
  const panel = root.querySelector('[data-pvp-panel]');
  const roundLabel = root.querySelector('[data-pvp-round]');
  const timerLabel = root.querySelector('[data-pvp-timer]');
  const playerScore = root.querySelector('[data-pvp-player-score]');
  const opponentScore = root.querySelector('[data-pvp-opponent-score]');
  const opponentLabel = root.querySelector('[data-pvp-opponent]');
  const questionLabel = root.querySelector('[data-pvp-question]');
  const choices = root.querySelector('[data-pvp-choices]');
  const feedback = root.querySelector('[data-pvp-feedback]');
  const forfeitButton = root.querySelector('[data-pvp-forfeit]');
  const result = root.querySelector('[data-pvp-result]');
  const roundResultPanel = root.querySelector('[data-pvp-round-result]');
  const roundResultNumber = root.querySelector('[data-pvp-round-result-number]');
  const roundResultOutcome = root.querySelector('[data-pvp-round-result-outcome]');
  const roundResultCorrect = root.querySelector('[data-pvp-round-result-correct]');
  const roundResultDetails = root.querySelector('[data-pvp-round-result-details]');
  const returnLink = root.querySelector('[data-pvp-return]');
  let matchId = null;
  let pollHandle = null;
  let tickHandle = null;
  let requestingAnswer = false;
  let timerEndsAt = 0;
  let matchRevealPending = false;
  let lastShownRoundResult = 0;
  let showingRoundResult = false;
  if (searchScreen) document.body.append(searchScreen);

  async function request(path, options = {}) {
    const response = await fetch(path, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers
      }
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || 'The arena request failed.');
    return payload;
  }

  function stopPolling() {
    if (pollHandle) clearTimeout(pollHandle);
    if (tickHandle) clearInterval(tickHandle);
    pollHandle = null;
    tickHandle = null;
  }

  function setQueueState(state) {
    if (state === 'waiting') {
      matchId = null;
      panel.hidden = true;
      if (searchScreen) {
        searchScreen.hidden = false;
        searchScreen.classList.remove('is-found');
      }
      joinButton.hidden = true;
      cancelButton.hidden = false;
      cancelButton.disabled = false;
      status.textContent = 'Searching for another learner… Keep this page open.';
      pollHandle = setTimeout(refreshQueue, 1600);
    } else if (state === 'idle') {
      matchId = null;
      panel.hidden = true;
      if (searchScreen) {
        searchScreen.hidden = true;
        searchScreen.classList.remove('is-found');
      }
      joinButton.hidden = false;
      cancelButton.hidden = true;
      cancelButton.disabled = false;
      status.textContent = 'Match with another learner to start.';
    }
  }

  function showSearching() {
    if (!searchScreen) return;
    searchScreen.hidden = false;
    searchScreen.classList.remove('is-found');
    searchTitle.textContent = 'Looking for an opponent';
    searchMessage.textContent = 'Connecting you with another learner…';
    cancelButton.hidden = false;
    cancelButton.disabled = true;
  }

  async function showMatchFound(match) {
    if (matchRevealPending) return;
    if (!searchScreen) {
      const showingResult = renderMatch(match);
      if (match.status === 'pending' && !showingResult) scheduleMatchPoll();
      return;
    }
    matchRevealPending = true;
    stopPolling();
    searchScreen.hidden = false;
    searchScreen.classList.add('is-found');
    searchTitle.textContent = 'Opponent found!';
    searchMessage.textContent = `Get ready to play ${match.opponent.username}.`;
    cancelButton.hidden = true;
    await new Promise(resolve => setTimeout(resolve, 750));
    if (!root.isConnected) {
      matchRevealPending = false;
      return;
    }
    window.location.assign(`/pvp/match/${match.match_id}`);
  }

  function renderMatch(match) {
    if (showingRoundResult) return true;
    if (match.round_result && match.round_result.number > lastShownRoundResult) {
      lastShownRoundResult = match.round_result.number;
      showRoundResult(match);
      return true;
    }
    renderMatchState(match);
    return false;
  }

  function renderMatchState(match) {
    matchId = match.match_id;
    if (searchScreen) searchScreen.hidden = true;
    if (joinButton) joinButton.hidden = true;
    if (cancelButton) cancelButton.hidden = true;
    if (roundResultPanel) roundResultPanel.hidden = true;
    panel.hidden = false;
    roundLabel.textContent = `ROUND ${Math.min(match.round, match.total_rounds)} OF ${match.total_rounds}`;
    playerScore.textContent = `You ${match.player.score}`;
    opponentScore.textContent = `${match.opponent.username} ${match.opponent.score}`;
    opponentLabel.textContent = `Playing against ${match.opponent.username}`;

    if (match.status !== 'pending') {
      stopPolling();
      choices.replaceChildren();
      questionLabel.textContent = 'Match complete';
      timerLabel.textContent = 'DONE';
      forfeitButton.hidden = true;
      result.hidden = false;
      const outcome = match.status === 'draw'
        ? 'It’s a draw.'
        : match.won
          ? 'You won the match!'
          : 'Your opponent won this match.';
      result.textContent = `${outcome} You earned ${match.player.xp_earned} XP.`;
      if (status) status.textContent = 'Match complete.';
      if (joinButton) {
        joinButton.hidden = false;
        joinButton.textContent = 'Find another match';
      }
      if (returnLink) returnLink.hidden = false;
      refreshLeaderboard().catch(error => {
        status.textContent = `Match complete. ${error.message}`;
      });
      return;
    }

    result.hidden = true;
    forfeitButton.hidden = false;
    questionLabel.textContent = match.question?.text || 'Loading the next question…';
    choices.replaceChildren();
    for (const [letter, text] of Object.entries(match.question?.choices || {})) {
      const button = document.createElement('button');
      button.type = 'button';
      const selected = match.player.answer === letter;
      button.className = `pvp-answer-choice${selected ? ' is-selected' : ''}`;
      button.dataset.answer = letter;
      button.setAttribute('aria-pressed', String(selected));
      button.disabled = match.player.answered;
      button.textContent = `${letter}. ${text}`;
      button.addEventListener('click', () => submitAnswer(match.question.number, letter));
      choices.append(button);
    }
    feedback.textContent = match.player.answered
      ? match.opponent.answered ? 'Both answers are locked. The timer will reveal the result…' : 'Answer locked in. Waiting for the round to end…'
      : 'Choose your answer before the timer ends.';
    updateTimer(match.round_ends_at);
    if (!tickHandle) tickHandle = setInterval(() => updateTimer(), 200);
    if (status) status.textContent = 'Match in progress.';
  }

  function showRoundResult(match) {
    const round = match.round_result;
    stopPolling();
    showingRoundResult = true;
    matchId = match.match_id;
    panel.hidden = false;
    result.hidden = true;
    forfeitButton.hidden = true;
    roundLabel.textContent = `ROUND ${round.number} COMPLETE`;
    timerLabel.textContent = 'REVEAL';
    playerScore.textContent = `You ${match.player.score}`;
    opponentScore.textContent = `${match.opponent.username} ${match.opponent.score}`;
    questionLabel.textContent = round.question;
    choices.replaceChildren();
    for (const [letter, text] of Object.entries(round.choices)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `pvp-answer-choice${letter === round.correct_answer ? ' is-correct' : ''}${letter === round.player.answer ? ' is-selected' : ''}`;
      button.disabled = true;
      button.textContent = `${letter}. ${text}`;
      choices.append(button);
    }

    roundResultNumber.textContent = `ROUND ${round.number}`;
    roundResultOutcome.textContent = round.player.correct && round.opponent.correct
      ? 'Both players scored a point!'
      : round.player.correct
        ? 'You scored a point!'
        : round.opponent.correct
          ? `${match.opponent.username} scored a point!`
          : 'No points this round.';
    roundResultCorrect.textContent = `Correct answer: ${round.correct_answer}. ${round.correct_text}`;
    const playerAnswer = round.player.answer
      ? `You: ${round.player.answer}${round.player.correct ? ' (correct)' : ' (incorrect)'}`
      : 'You: no answer';
    const opponentAnswer = round.opponent.answer
      ? `${match.opponent.username}: ${round.opponent.answer}${round.opponent.correct ? ' (correct)' : ' (incorrect)'}`
      : `${match.opponent.username}: no answer`;
    roundResultDetails.textContent = `${playerAnswer} · ${opponentAnswer}`;
    roundResultPanel.hidden = false;
    feedback.textContent = 'Next round starting…';

    setTimeout(() => {
      showingRoundResult = false;
      roundResultPanel.hidden = true;
      renderMatchState(match);
      if (match.status === 'pending') scheduleMatchPoll();
    }, 2400);
  }

  function updateTimer(endsAt) {
    timerEndsAt = endsAt || timerEndsAt;
    if (!timerEndsAt) return;
    const seconds = Math.max(0, Math.ceil((timerEndsAt - Date.now()) / 1000));
    timerLabel.textContent = seconds ? `${seconds}s` : 'REVEALING';
    if (!seconds) feedback.textContent = 'Time is up. Revealing the answer…';
  }

  async function refreshLeaderboard() {
    const standings = document.querySelector('[data-pvp-standings]');
    if (!standings) return;
    const data = await request('/api/v1/pvp');
    const topPlayers = data.leaderboard.slice(0, 8);
    const self = data.leaderboard.find(player => player.is_you);
    const list = document.createElement('ol');
    list.className = 'pvp-rank-list';
    list.setAttribute('aria-label', 'Top PvP leaderboard players');
    const makeRow = (player, current = false) => {
      const row = document.createElement('li');
      row.className = `pvp-rank-row${player.rank <= 3 ? ` rank-${player.rank}` : ''}${player.is_you ? ' is-you' : ''}${current ? ' pvp-rank-current' : ''}`;
      const position = document.createElement('span');
      position.className = 'pvp-rank-position';
      position.textContent = player.rank > 999 ? '1K+' : String(player.rank).padStart(2, '0');
      const avatar = document.createElement('span');
      avatar.className = 'pvp-rank-avatar';
      avatar.setAttribute('aria-hidden', 'true');
      avatar.textContent = String(player.username || '?').trim().slice(0, 1).toUpperCase();
      const identity = document.createElement('span');
      identity.className = 'pvp-rank-identity';
      const name = document.createElement('strong');
      name.textContent = player.username;
      identity.append(name);
      const record = document.createElement('small');
      record.textContent = player.is_you ? 'YOUR RANK' : `${player.wins} ${player.wins === 1 ? 'WIN' : 'WINS'}`;
      identity.append(record);
      const stats = document.createElement('strong');
      stats.className = 'pvp-rank-points';
      const star = document.createElement('span');
      star.setAttribute('aria-hidden', 'true');
      star.textContent = '✦';
      stats.append(star, document.createTextNode(Number(player.xp || 0).toLocaleString()));
      const unit = document.createElement('small');
      unit.textContent = 'XP';
      stats.append(unit);
      row.append(position, avatar, identity, stats);
      return row;
    };
    for (const player of topPlayers) list.append(makeRow(player));
    standings.replaceChildren();
    if (!topPlayers.length) {
      const empty = document.createElement('div');
      empty.className = 'pvp-leaderboard-empty';
      empty.setAttribute('role', 'status');
      empty.innerHTML = '<span class="pvp-leaderboard-icon" aria-hidden="true">⚔</span><div><b>The leaderboard starts with the first match</b><p>Earn PvP XP by answering correctly and winning matches.</p></div>';
      standings.append(empty);
      return;
    }
    standings.append(list);
    if (self && self.rank > topPlayers.length) {
      const label = document.createElement('div');
      label.className = 'pvp-rank-current-label';
      label.textContent = 'YOUR POSITION';
      const current = document.createElement('ol');
      current.className = 'pvp-rank-list pvp-rank-list-current';
      current.setAttribute('aria-label', 'Your PvP leaderboard position');
      current.append(makeRow(self, true));
      standings.append(label, current);
    }
  }

  async function refreshQueue() {
    try {
      const state = await request('/api/v1/pvp/queue');
      if (state.state === 'matched') {
        await showMatchFound(state.match);
      } else {
        setQueueState(state.state);
      }
    } catch (error) {
      status.textContent = error.message;
      if (searchMessage) searchMessage.textContent = `Still searching. ${error.message}`;
      cancelButton.disabled = false;
      pollHandle = setTimeout(refreshQueue, 3000);
    }
  }

  function scheduleMatchPoll() {
    if (pollHandle) clearTimeout(pollHandle);
    pollHandle = setTimeout(async () => {
      if (!matchId) return;
      try {
        const match = await request(`/api/v1/pvp/matches/${matchId}`);
        const showingResult = renderMatch(match);
        if (match.status === 'pending' && !showingResult) scheduleMatchPoll();
      } catch (error) {
        feedback.textContent = error.message;
        scheduleMatchPoll();
      }
    }, 1200);
  }

  async function submitAnswer(questionNumber, answer) {
    if (requestingAnswer || !matchId) return;
    requestingAnswer = true;
    for (const choice of choices.querySelectorAll('button')) {
      choice.disabled = true;
      const selected = choice.dataset.answer === answer;
      choice.classList.toggle('is-selected', selected);
      choice.setAttribute('aria-pressed', String(selected));
    }
    feedback.textContent = 'Answer locked in. Waiting for the round to end…';
    try {
      const match = await request(`/api/v1/pvp/matches/${matchId}/answer`, {
        method: 'POST',
        body: JSON.stringify({ question_number: questionNumber, answer })
      });
      const showingResult = renderMatch(match);
      if (match.status === 'pending' && !showingResult) scheduleMatchPoll();
    } catch (error) {
      feedback.textContent = error.message;
      scheduleMatchPoll();
    } finally {
      requestingAnswer = false;
    }
  }

  joinButton?.addEventListener('click', async () => {
    joinButton.disabled = true;
    status.textContent = 'Joining the matchmaking queue…';
    showSearching();
    try {
      const state = await request('/api/v1/pvp/queue', {
        method: 'POST',
        body: JSON.stringify({})
      });
      if (state.state === 'matched') {
        await showMatchFound(state.match);
      } else {
        setQueueState(state.state);
      }
    } catch (error) {
      status.textContent = error.message;
      if (searchMessage) searchMessage.textContent = error.message;
      cancelButton.disabled = false;
      pollHandle = setTimeout(refreshQueue, 3000);
    } finally {
      joinButton.disabled = false;
    }
  });

  cancelButton?.addEventListener('click', async () => {
    stopPolling();
    try {
      const state = await request('/api/v1/pvp/queue', { method: 'DELETE' });
      setQueueState(state.state);
    } catch (error) {
      status.textContent = error.message;
      refreshQueue();
    }
  });

  forfeitButton?.addEventListener('click', async () => {
    if (!matchId || !window.confirm('Forfeit this match? Your opponent will be awarded the win.')) return;
    forfeitButton.disabled = true;
    try {
      renderMatch(await request(`/api/v1/pvp/matches/${matchId}/forfeit`, {
        method: 'POST',
        body: JSON.stringify({})
      }));
    } catch (error) {
      feedback.textContent = error.message;
    } finally {
      forfeitButton.disabled = false;
    }
  });

  if (Number.isSafeInteger(initialMatchId) && initialMatchId > 0) {
    matchId = initialMatchId;
    document.documentElement.classList.add('pvp-match-active');
    request(`/api/v1/pvp/matches/${initialMatchId}`)
      .then(match => {
        const showingResult = renderMatch(match);
        if (match.status === 'pending' && !showingResult) scheduleMatchPoll();
      })
      .catch(error => {
        feedback.textContent = error.message;
        if (returnLink) returnLink.hidden = false;
      });
  } else {
    refreshQueue();
  }
})();
