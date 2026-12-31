(() => {
  const root = document.querySelector('[data-pvp-match]');
  if (!root) return;

  const token = root.dataset.apiToken;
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
  let matchId = null;
  let pollHandle = null;
  let tickHandle = null;
  let requestingAnswer = false;
  let timerEndsAt = 0;
  let matchRevealPending = false;
  document.body.append(searchScreen);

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
      searchScreen.hidden = false;
      searchScreen.classList.remove('is-found');
      joinButton.hidden = true;
      cancelButton.hidden = false;
      cancelButton.disabled = false;
      status.textContent = 'Searching for another learner… Keep this page open.';
      pollHandle = setTimeout(refreshQueue, 1600);
    } else if (state === 'idle') {
      matchId = null;
      panel.hidden = true;
      searchScreen.hidden = true;
      searchScreen.classList.remove('is-found');
      joinButton.hidden = false;
      cancelButton.hidden = true;
      cancelButton.disabled = false;
      status.textContent = 'Match with another learner to start.';
    }
  }

  function showSearching() {
    searchScreen.hidden = false;
    searchScreen.classList.remove('is-found');
    searchTitle.textContent = 'Looking for an opponent';
    searchMessage.textContent = 'Connecting you with another learner…';
    cancelButton.hidden = false;
    cancelButton.disabled = true;
  }

  async function showMatchFound(match) {
    if (matchRevealPending) return;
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
    searchScreen.hidden = true;
    renderMatch(match);
    if (match.status === 'pending') scheduleMatchPoll();
    matchRevealPending = false;
  }

  function renderMatch(match) {
    matchId = match.match_id;
    searchScreen.hidden = true;
    joinButton.hidden = true;
    cancelButton.hidden = true;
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
      status.textContent = 'Match complete.';
      joinButton.hidden = false;
      joinButton.textContent = 'Find another match';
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
      button.className = 'pvp-answer-choice';
      button.disabled = match.player.answered;
      button.textContent = `${letter}. ${text}`;
      button.addEventListener('click', () => submitAnswer(match.question.number, letter));
      choices.append(button);
    }
    feedback.textContent = match.player.answered
      ? match.opponent.answered ? 'Both answers are in. Moving to the next round…' : 'Answer locked in. Waiting for your opponent…'
      : 'Choose your answer before the timer ends.';
    updateTimer(match.round_ends_at);
    if (!tickHandle) tickHandle = setInterval(() => updateTimer(), 200);
    status.textContent = 'Match in progress.';
  }

  function updateTimer(endsAt) {
    timerEndsAt = endsAt || timerEndsAt;
    if (!timerEndsAt) return;
    timerLabel.textContent = `${Math.max(0, Math.ceil((timerEndsAt - Date.now()) / 1000))}s`;
  }

  async function refreshLeaderboard() {
    const leaderboard = document.querySelector('#pvp-leaderboard');
    if (!leaderboard) return;
    const data = await request('/api/v1/pvp');
    const list = document.createElement('ol');
    list.className = 'pvp-rank-list';
    list.setAttribute('aria-label', 'Top PvP players');
    for (const player of data.leaderboard) {
      const row = document.createElement('li');
      row.className = `pvp-rank-row${player.is_you ? ' is-you' : ''}`;
      const position = document.createElement('span');
      position.className = 'pvp-rank-position';
      position.textContent = String(player.rank).padStart(2, '0');
      const identity = document.createElement('div');
      identity.className = 'pvp-rank-identity';
      const name = document.createElement('strong');
      name.textContent = player.username;
      identity.append(name);
      if (player.is_you) {
        const you = document.createElement('small');
        you.textContent = 'YOU';
        identity.append(you);
      }
      const stats = document.createElement('strong');
      stats.className = 'pvp-rank-wins';
      stats.append(`${player.xp} XP`);
      const wins = document.createElement('small');
      wins.textContent = `${player.wins} ${player.wins === 1 ? 'WIN' : 'WINS'}`;
      stats.append(wins);
      row.append(position, identity, stats);
      list.append(row);
    }
    const existingList = leaderboard.querySelector('.pvp-rank-list');
    const emptyState = leaderboard.querySelector('.pvp-leaderboard-empty');
    if (existingList) existingList.replaceWith(list);
    else if (emptyState) emptyState.replaceWith(list);
    else leaderboard.append(list);
    const selfRank = leaderboard.querySelector('.pvp-rank-self');
    if (selfRank) selfRank.remove();
    if (data.my_rank > 10) {
      const own = document.createElement('p');
      own.className = 'pvp-rank-self';
      own.textContent = `Your current place: #${data.my_rank} · ${data.my_xp} XP · ${data.my_wins} wins`;
      list.after(own);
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
      searchMessage.textContent = `Still searching. ${error.message}`;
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
        renderMatch(match);
        if (match.status === 'pending') scheduleMatchPoll();
      } catch (error) {
        feedback.textContent = error.message;
        scheduleMatchPoll();
      }
    }, 1200);
  }

  async function submitAnswer(questionNumber, answer) {
    if (requestingAnswer || !matchId) return;
    requestingAnswer = true;
    for (const choice of choices.querySelectorAll('button')) choice.disabled = true;
    try {
      const match = await request(`/api/v1/pvp/matches/${matchId}/answer`, {
        method: 'POST',
        body: JSON.stringify({ question_number: questionNumber, answer })
      });
      renderMatch(match);
      if (match.status === 'pending') scheduleMatchPoll();
    } catch (error) {
      feedback.textContent = error.message;
      scheduleMatchPoll();
    } finally {
      requestingAnswer = false;
    }
  }

  joinButton.addEventListener('click', async () => {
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
      searchMessage.textContent = error.message;
      cancelButton.disabled = false;
      pollHandle = setTimeout(refreshQueue, 3000);
    } finally {
      joinButton.disabled = false;
    }
  });

  cancelButton.addEventListener('click', async () => {
    stopPolling();
    try {
      const state = await request('/api/v1/pvp/queue', { method: 'DELETE' });
      setQueueState(state.state);
    } catch (error) {
      status.textContent = error.message;
      refreshQueue();
    }
  });

  forfeitButton.addEventListener('click', async () => {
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

  refreshQueue();
})();
