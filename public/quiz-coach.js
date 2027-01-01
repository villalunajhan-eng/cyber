(() => {
  const form = document.querySelector('.quiz-form');
  const result = document.querySelector('.result');
  if (!form && !result) return;
  if (document.querySelector('.quiz-coach')) return;

  const supported = typeof window.speechSynthesis !== 'undefined'
    && typeof window.SpeechSynthesisUtterance !== 'undefined';
  let voiceEnabled = true;
  let speechRun = 0;
  let currentMouth = 0;
  let fallbackTimer;
  let hasWordBoundary = false;
  let audioContext;
  let activeAudioSource;
  let audioSyncFrame;
  let speechRequestController;
  let activeNativeSpeechId = '';
  let nativeSpeechText = '';
  let nativeSpeechSequence = 0;
  let answerSpeechPending = false;
  let answerSpeechHasStarted = false;
  let answerSpeechGateChanged = () => {};
  const csrfToken = form?.querySelector('input[name="csrf"]')?.value
    || decodeURIComponent(document.cookie.match(/(?:^|;\s*)cw_csrf=([^;]+)/)?.[1] || '');

  const coach = document.createElement('aside');
  coach.className = 'quiz-coach';
  coach.setAttribute('aria-label', 'CyberWise quiz mascot');
  coach.innerHTML = `
    <div class="quiz-coach-visual" aria-hidden="true">
      <canvas class="quiz-coach-face" data-mascot-face width="240" height="240"></canvas>
      <div class="quiz-coach-sound-waves"><i></i><i></i><i></i></div>
    </div>
    <div class="quiz-coach-copy">
      <p class="quiz-coach-label">CYBERWISE MASCOT</p>
      <p class="quiz-coach-message" data-coach-message></p>
      <div class="quiz-coach-controls">
        <span class="quiz-coach-status" data-coach-status role="status" aria-live="polite"></span>
        <button class="quiz-voice-toggle" type="button" data-voice-toggle aria-pressed="true">Voice on</button>
      </div>
    </div>
  `;

  const face = coach.querySelector('[data-mascot-face]');
  const coachVisual = coach.querySelector('.quiz-coach-visual');
  const message = coach.querySelector('[data-coach-message]');
  const status = coach.querySelector('[data-coach-status]');
  const voiceToggle = coach.querySelector('[data-voice-toggle]');
  const listenButtons = [];
  const emotionNames = ['frustrated', 'cheering', 'sad', 'surprised', 'excited', 'confused'];
  const incorrectOpeners = [
    'Oof, that one was sneaky!',
    'Yikes, let us unpack this one.',
    'Whoops, here is the clue to remember.',
    'Oh, tricky one! Let us review it together.',
  ];
  const correctReactions = [
    'Well damn, look at you being competent for once.',
    'Okay, you got it right. Do not let it go to your head.',
    'Correct. The brain cell showed up today.',
    'Nice one, you menace. Guess the practice is working.',
    'Right answer. You can stop looking so surprised.',
    'Damn, you nailed it. Someone is learning.',
    'Look at that, a correct answer. Miracles do happen.',
    'Yep, you got it. Smug face earned, I guess.',
  ];
  const incorrectReactions = [
    'Nope, that was rough as hell. Read those clues next time.',
    'Wrong. That answer took a bold turn into nonsense.',
    'Not it, genius. The clue was right there.',
    'Well shit, that guess face-planted. Reset for the next one.',
    'Incorrect. Did your brain take a coffee break or what?',
    'Wrong call, champ. Shake it off and read the clues.',
    'That answer was cooked. Damn, recover on the next one.',
    'Big swing, wrong direction. You got the next one, probably.',
  ];
  let lastCorrectReaction = '';
  let lastCorrectVoiceoverKey = '';
  let lastIncorrectReaction = '';
  let riveInstance;
  let riveInputs = [];
  let riveAnimationName;

  function matchesRiveInput(input, patterns) {
    const name = input.name?.toLowerCase() || '';
    return patterns.some((pattern) => name.includes(pattern));
  }

  function setRiveInput(patterns, value) {
    riveInputs
      .filter((input) => matchesRiveInput(input, patterns))
      .forEach((input) => {
        if (typeof value === 'boolean' && typeof input.value === 'boolean') input.value = value;
        else if (typeof value === 'number' && typeof input.value === 'number') input.value = value;
        else if (typeof input.fire === 'function') input.fire();
      });
  }

  function initializeRive() {
    if (!window.rive || !(face instanceof HTMLCanvasElement)) return;
    try {
      window.rive.RuntimeLoader?.setWasmUrl('/rive.wasm');
      riveInstance = new window.rive.Rive({
        src: '/untitled.riv?v=quiz-mascot-lipsync-v3',
        canvas: face,
        artboard: 'Turtle Mascot',
        stateMachine: 'State Machine 1',
        autoplay: true,
        layout: new window.rive.Layout({
          fit: window.rive.Fit.Contain,
          alignment: window.rive.Alignment.Center,
        }),
        onLoad: () => {
          riveInstance.resizeDrawingSurfaceToCanvas();
          const machines = riveInstance.stateMachineNames || [];
          riveAnimationName = machines.find((name) => /talk/i.test(name))
            || machines[0]
            || (riveInstance.animationNames || []).find((name) => /talk/i.test(name))
            || (riveInstance.animationNames || [])[0];
          riveInputs = machines.flatMap((name) =>
            riveInstance.stateMachineInputs(name) || []
          );
          window.__cyberwiseRive = {
            artboards: riveInstance.contents?.artboards?.map((artboard) => artboard.name) || [],
            stateMachines: machines,
            inputs: riveInputs.map((input) => ({ name: input.name, type: input.constructor?.name || typeof input.value })),
            instance: riveInstance,
          };
          setRiveInput(['idle', 'breath', 'blink'], true);
          setMouth(currentMouth);
        },
        onLoadError: (error) => {
          console.error('Unable to load the CyberWise Rive mascot.', error);
          face.setAttribute('aria-label', 'CyberWise mascot');
        },
      });
    } catch (error) {
      console.error('Unable to initialize the CyberWise Rive mascot.', error);
    }
  }

  initializeRive();

  function setMouth(frame) {
    currentMouth = ((frame % 6) + 6) % 6;
    setRiveInput(['viseme', 'mouth'], currentMouth);
  }

  function mouthForRhubarbShape(shape) {
    return ({
      A: 5,
      B: 2,
      C: 2,
      D: 1,
      E: 3,
      F: 4,
      G: 2,
      H: 2,
      X: 0,
    })[shape] ?? 0;
  }

  let answerCaptionText = null;
  let answerFeedbackAudioStatus = null;
  let answerCaptionTimer;
  let answerCaptionSequence = 0;

  function typeAnswerCaption(text) {
    if (!answerCaptionText) return;
    const sequence = ++answerCaptionSequence;
    window.clearInterval(answerCaptionTimer);
    answerCaptionTimer = undefined;
    answerCaptionText.textContent = '';
    answerCaptionText.classList.remove('is-typing');
    const characters = Array.from(text);
    if (!characters.length) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      answerCaptionText.textContent = text;
      return;
    }
    answerCaptionText.classList.add('is-typing');
    let index = 0;
    answerCaptionTimer = window.setInterval(() => {
      if (sequence !== answerCaptionSequence) return;
      index += 1;
      answerCaptionText.textContent = characters.slice(0, index).join('');
      if (index >= characters.length) {
        window.clearInterval(answerCaptionTimer);
        answerCaptionTimer = undefined;
        answerCaptionText.classList.remove('is-typing');
      }
    }, 38);
  }

  function clearAnswerCaption() {
    answerCaptionSequence += 1;
    window.clearInterval(answerCaptionTimer);
    answerCaptionTimer = undefined;
    if (!answerCaptionText) return;
    answerCaptionText.textContent = '';
    answerCaptionText.classList.remove('is-typing');
  }

  let messageSequence = 0;
  function isTagalogLocale() {
    return window.CyberWiseI18n?.language === 'tl'
      || /^tl(?:-|$)/i.test(document.documentElement.lang)
      || document.documentElement.dataset.language === 'tl';
  }

  function setMessage(text, alreadyTranslated = false) {
    const sequence = ++messageSequence;
    if (!alreadyTranslated && isTagalogLocale() && window.CyberWiseI18n?.translate) {
      window.CyberWiseI18n.translate(text).then((translated) => {
        if (sequence === messageSequence) {
          message.textContent = translated;
          if (coach.classList.contains('is-answer-feedback')) typeAnswerCaption(translated);
        }
      }).catch(() => {
        if (sequence === messageSequence) {
          message.textContent = text;
          if (coach.classList.contains('is-answer-feedback')) typeAnswerCaption(text);
        }
      });
      return;
    }
    message.textContent = text;
    if (coach.classList.contains('is-answer-feedback')) typeAnswerCaption(text);
  }

  function setReaction(reaction) {
    emotionNames.forEach((emotion) => coach.classList.remove(`is-${emotion}`));
    if (emotionNames.includes(reaction)) {
      coach.classList.add('has-emotion', `is-${reaction}`);
      const emotionIndex = emotionNames.indexOf(reaction);
      setRiveInput(['emotion', 'mood'], emotionIndex);
      setRiveInput(['frustrat', 'angry', 'wrong', 'sad', 'cheer', 'happy', 'surpris', 'excited', 'confus'], reaction);
      return;
    }
    coach.classList.remove('has-emotion');
    setRiveInput(['emotion', 'mood'], 0);
    setMouth(currentMouth);
  }

  function randomReaction(lines, previous) {
    const choices = lines.filter((line) => line !== previous);
    return choices[Math.floor(Math.random() * choices.length)] || lines[0];
  }

  function setSpeaking(isSpeaking) {
    coach.classList.toggle('is-speaking', isSpeaking);
    if (isSpeaking) {
      answerSpeechHasStarted = true;
    } else if (answerSpeechPending && answerSpeechHasStarted) {
      answerSpeechPending = false;
      answerSpeechHasStarted = false;
      answerSpeechGateChanged();
    }
    if (riveInstance && riveAnimationName) {
      if (isSpeaking) riveInstance.play(riveAnimationName);
      else riveInstance.pause(riveAnimationName);
    }
    setRiveInput(['speaking', 'talking', 'voice'], isSpeaking);
    if (!isSpeaking) setRiveInput(['viseme', 'mouth'], 0);
    if (!isSpeaking) setMouth(0);
  }

  function cancelSpeech() {
    speechRun += 1;
    answerSpeechHasStarted = false;
    window.CyberWiseNative?.stopDeviceVoice?.();
    activeNativeSpeechId = '';
    window.clearInterval(fallbackTimer);
    fallbackTimer = undefined;
    speechRequestController?.abort();
    speechRequestController = undefined;
    if (audioSyncFrame) window.cancelAnimationFrame(audioSyncFrame);
    audioSyncFrame = undefined;
    if (activeAudioSource) {
      activeAudioSource.onended = null;
      activeAudioSource.stop();
      activeAudioSource = undefined;
    }
    if (supported) window.speechSynthesis.cancel();
    setSpeaking(false);
  }

  function setVoiceEnabled(enabled) {
    voiceEnabled = enabled;
    voiceToggle.setAttribute('aria-pressed', String(voiceEnabled));
    voiceToggle.disabled = false;
    voiceToggle.textContent = voiceEnabled ? 'Voice on' : 'Voice off';
    listenButtons.forEach((button) => {
      button.disabled = !voiceEnabled;
    });
    status.textContent = voiceEnabled
      ? 'Choose an answer or listen to a question.'
      : 'Mascot voice is off.';
    if (!voiceEnabled) cancelSpeech();
  }

  function mouthForWord(word) {
    const lower = word.toLowerCase();
    if (/^[mbp]/.test(lower)) return 5;
    if (/^(th|[fvldt])/.test(lower)) return 2;
    const vowel = lower.match(/ay|ai|aw|au|ow|ou|oi|oy|ee|ea|oo|[aeiou]/)?.[0];
    if (!vowel) return 0;
    if (['e', 'ee', 'ea', 'i', 'ay', 'ai', 'oi', 'oy'].includes(vowel)) return 2;
    if (['oo', 'u', 'ow', 'ou'].includes(vowel)) return 4;
    if (['o', 'aw', 'au'].includes(vowel)) return 3;
    if (vowel === 'a') return 1;
    return 0;
  }

  function animateWord(word) {
    const frames = [...word.toLowerCase().matchAll(/th|[a-z]/g)]
      .map(([sound]) => mouthForWord(sound))
      .filter((frame, index, all) => index === 0 || frame !== all[index - 1]);
    if (!frames.length) return;
    let frameIndex = 0;
    setMouth(frames[frameIndex++ % frames.length]);
    fallbackTimer = window.setInterval(() => {
      setMouth(frames[frameIndex++ % frames.length]);
    }, 110);
  }

  function speakWithDeviceVoice(text) {
    const bridge = window.CyberWiseNative;
    if (!bridge || typeof bridge.speakWithDeviceVoice !== 'function') return false;
    const utteranceId = `cyberwise-${Date.now()}-${++nativeSpeechSequence}`;
    nativeSpeechText = text;
    activeNativeSpeechId = utteranceId;
    if (!bridge.speakWithDeviceVoice(utteranceId, text)) {
      activeNativeSpeechId = '';
      return false;
    }
    setSpeaking(true);
    status.textContent = 'Using device voice with approximate lip sync.';
    let frame = 0;
    fallbackTimer = window.setInterval(() => {
      setMouth([0, 3, 1, 2, 4, 5][frame++ % 6]);
    }, 150);
    return true;
  }

  window.__cyberwiseNativeSpeech = (utteranceId, event, start) => {
    if (utteranceId !== activeNativeSpeechId) return;
    if (event === 'range') {
      window.clearInterval(fallbackTimer);
      const word = nativeSpeechText.slice(Math.max(0, Number(start) || 0)).match(/^\S+/)?.[0];
      if (word) animateWord(word);
      return;
    }
    if (event === 'done' || event === 'error') {
      window.clearInterval(fallbackTimer);
      fallbackTimer = undefined;
      activeNativeSpeechId = '';
      setSpeaking(false);
      status.textContent = event === 'done' ? 'Voice ready.' : 'Device voice could not finish speaking.';
    }
  };

  let browserFallbackNotice = '';

  function speakWithBrowser(text) {
    if (!supported || !voiceEnabled || !text) return;
    cancelSpeech();
    const run = speechRun;
    const utterance = new window.SpeechSynthesisUtterance(text);
    const isTagalog = isTagalogLocale();
    const voices = window.speechSynthesis.getVoices();
    const filipinoVoice = isTagalog
      ? voices.find((voice) => /^(fil|tl)(-|$)/i.test(voice.lang))
      : undefined;
    utterance.lang = isTagalog ? (filipinoVoice?.lang || 'en-US') : 'en-US';
    if (filipinoVoice) utterance.voice = filipinoVoice;
    else if (isTagalog) browserFallbackNotice = 'Filipino voice unavailable; using the device voice.';
    utterance.rate = 0.96;
    utterance.pitch = 1.05;
    hasWordBoundary = false;

    utterance.onstart = () => {
      if (run !== speechRun) return;
      setSpeaking(true);
      status.textContent = browserFallbackNotice || 'Mascot is speaking.';
      let fallbackFrame = 0;
      fallbackTimer = window.setInterval(() => {
        if (!hasWordBoundary) setMouth([0, 3, 1, 2, 4, 5][fallbackFrame++ % 6]);
      }, 150);
    };

    utterance.onboundary = (event) => {
      if (run !== speechRun || typeof event.charIndex !== 'number') return;
      // Browser speech APIs expose word boundaries, not exact phoneme timing.
      const word = text.slice(event.charIndex).match(/^\S+/)?.[0];
      if (!word) return;
      hasWordBoundary = true;
      window.clearInterval(fallbackTimer);
      animateWord(word);
    };

    utterance.onend = () => {
      if (run !== speechRun) return;
      window.clearInterval(fallbackTimer);
      fallbackTimer = undefined;
      setSpeaking(false);
      status.textContent = 'Voice ready.';
      browserFallbackNotice = '';
    };

    utterance.onerror = (event) => {
      if (run !== speechRun) return;
      window.clearInterval(fallbackTimer);
      fallbackTimer = undefined;
      setSpeaking(false);
      status.textContent = event.error === 'canceled' || event.error === 'interrupted'
        ? 'Voice ready.'
        : 'Could not play speech. Try again.';
      browserFallbackNotice = '';
    };

    window.speechSynthesis.speak(utterance);
  }

  function prepareAudioContext() {
    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextConstructor) return null;
    audioContext ||= new AudioContextConstructor();
    return audioContext;
  }

  async function requestVoiceClip(text, controller, voiceoverKey) {
    const payload = { text, ...(voiceoverKey ? { voiceover_key: voiceoverKey } : {}) };
    if (window.CyberWiseApp?.request) {
      return window.CyberWiseApp.request('POST', '/api/v1/quiz/speech', payload);
    }
    const response = await fetch('/quiz/speech', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ csrf: csrfToken, ...payload }),
      signal: controller.signal,
    });
    const clip = await response.json();
    if (!response.ok) throw new Error(clip.error || 'Speech could not be generated.');
    return clip;
  }

  async function playTimedClip(clip, run) {
    const context = prepareAudioContext();
    if (!context) throw new Error('Audio playback is not supported in this browser.');
    if (context.state === 'suspended') await context.resume();
    const binary = window.atob(clip.audio_base64);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    const buffer = await context.decodeAudioData(bytes.buffer);
    if (run !== speechRun) return;

    const mouthCues = clip.mouth_cues;
    const alignment = clip.alignment;
    if (!Array.isArray(mouthCues) && !alignment) {
      throw new Error('Speech response did not include lip-sync timing.');
    }
    const { characters, character_start_times_seconds: starts, character_end_times_seconds: ends } = alignment || {};
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    activeAudioSource = source;
    const startTime = context.currentTime + 0.03;
    let characterIndex = 0;
    setSpeaking(true);
    status.textContent = 'Mascot is speaking.';

    const animate = () => {
      if (run !== speechRun) return;
      const currentTime = context.currentTime - startTime;
      if (Array.isArray(mouthCues)) {
        while (characterIndex < mouthCues.length && currentTime >= mouthCues[characterIndex].end) characterIndex += 1;
        const cue = mouthCues[characterIndex];
        setMouth(cue && currentTime >= cue.start && currentTime < cue.end
          ? mouthForRhubarbShape(cue.value)
          : 0);
      } else {
        while (characterIndex < ends.length && currentTime >= ends[characterIndex]) characterIndex += 1;
        if (characterIndex < characters.length
          && currentTime >= starts[characterIndex]
          && currentTime < ends[characterIndex]) {
          setMouth(mouthForWord(characters[characterIndex]));
        } else {
          setMouth(0);
        }
      }
      if (currentTime < buffer.duration) audioSyncFrame = window.requestAnimationFrame(animate);
    };

    await new Promise((resolve) => {
      source.onended = () => {
        if (activeAudioSource === source) activeAudioSource = undefined;
        if (run === speechRun) {
          if (audioSyncFrame) window.cancelAnimationFrame(audioSyncFrame);
          audioSyncFrame = undefined;
          setSpeaking(false);
          status.textContent = 'Voice ready.';
        }
        resolve();
      };
      source.start(startTime);
      audioSyncFrame = window.requestAnimationFrame(animate);
    });
  }

  async function speak(text, alreadyTranslated = false, voiceoverKey = '') {
    if (!voiceEnabled || !text) return;
    cancelSpeech();
    const run = speechRun;
    let spokenText = text;
    if (isTagalogLocale() && !alreadyTranslated && !voiceoverKey && window.CyberWiseI18n?.translate) {
      try {
        spokenText = await window.CyberWiseI18n.translate(text);
        if (run !== speechRun) return;
        setMessage(spokenText, true);
        if (speakWithDeviceVoice(spokenText)) return;
      } catch (error) {
        spokenText = text;
        setMessage(text);
        status.textContent = 'The built-in Tagalog copy is unavailable; using the English dialogue.';
      }
      if (supported) {
        speakWithBrowser(spokenText);
        return;
      }
      status.textContent = 'Device speech is unavailable for this dialogue.';
      return;
    }
    const controller = new AbortController();
    speechRequestController = controller;
    const context = prepareAudioContext();
    if (context?.state === 'suspended') {
      context.resume().catch(() => {
        status.textContent = 'Allow audio playback in your browser to hear the mascot.';
      });
    }

    const sentences = spokenText.match(/[^.!?]+[.!?]*/g)?.map((chunk) => chunk.trim()).filter(Boolean) || [spokenText];
    const chunks = spokenText.length <= 3000 ? [spokenText] : sentences;
    const settle = (promise) => promise.then(
      (clip) => ({ clip }),
      (error) => ({ error }),
    );
    try {
      let pending = settle(requestVoiceClip(chunks[0], controller, chunks.length === 1 ? voiceoverKey : ''));
      for (let index = 0; index < chunks.length; index += 1) {
        const outcome = await pending;
        if (outcome.error) throw outcome.error;
        if (run !== speechRun) return;
        const next = index + 1 < chunks.length
          ? settle(requestVoiceClip(chunks[index + 1], controller, ''))
          : null;
        await playTimedClip(outcome.clip, run);
        pending = next;
      }
    } catch (error) {
      if (error.name === 'AbortError' || run !== speechRun) return;
      if (voiceoverKey) {
        const notice = 'Saved Tagalog voiceover unavailable. Check your connection and try again.';
        status.textContent = notice;
        if (answerFeedbackAudioStatus) {
          answerFeedbackAudioStatus.textContent = notice;
          answerFeedbackAudioStatus.hidden = false;
        }
        answerSpeechPending = false;
        answerSpeechHasStarted = false;
        answerSpeechGateChanged();
        return;
      }
      browserFallbackNotice = `Browser voice fallback: ${error.message}`;
      status.textContent = browserFallbackNotice;
      if (speakWithDeviceVoice(spokenText)) return;
      if (supported) speakWithBrowser(spokenText);
      else setMessage(browserFallbackNotice);
    } finally {
      if (speechRequestController === controller) speechRequestController = undefined;
    }
  }

  voiceToggle.addEventListener('click', () => {
    setVoiceEnabled(!voiceEnabled);
  });

  if (form) {
    const quizScreen = form.closest('.section');
    quizScreen?.classList.add('quiz-screen');

    function confirmQuizExit(event) {
      if (form.querySelector('input[type="radio"]:checked')
        && !window.confirm(window.CyberWiseI18n?.translateSync('Exit this quiz? Your answers will be discarded.')
          || 'Exit this quiz? Your answers will be discarded.')) {
        event.preventDefault();
        return;
      }
      cancelSpeech();
      clearAnswerCaption();
    }

    const quizActions = document.createElement('div');
    quizActions.className = 'quiz-header-actions';
    const exitLink = document.createElement('a');
    exitLink.className = 'quiz-exit-link';
    exitLink.href = '/quiz';
    exitLink.textContent = 'Exit quiz';
    exitLink.addEventListener('click', confirmQuizExit);
    quizActions.append(exitLink);
    coach.append(voiceToggle);
    quizScreen?.insertBefore(quizActions, form);

    if (!window.CyberWiseNative) {
      const gate = document.createElement('div');
      gate.className = 'quiz-mode-gate';
      gate.setAttribute('role', 'dialog');
      gate.setAttribute('aria-modal', 'true');
      gate.setAttribute('aria-labelledby', 'quiz-mode-title');
      gate.innerHTML = `
        <section class="quiz-mode-card">
          <p class="quiz-mode-kicker">QUIZ MODE</p>
          <h2 id="quiz-mode-title">Ready for your challenge?</h2>
          <p>Start in full screen and turn your device sideways. Your mascot will stay with you in the corner while you play.</p>
          <button class="quiz-mode-start" type="button" data-start-quiz-mode>Enter full-screen quiz</button>
          <a class="quiz-mode-cancel" href="/quiz">Cancel and return to courses</a>
          <p class="quiz-mode-status" data-quiz-mode-status role="status" aria-live="polite"></p>
        </section>
      `;
      document.body.append(gate);
      gate.querySelector('.quiz-mode-cancel').addEventListener('click', confirmQuizExit);

      const pageContent = [...document.body.children].filter((element) => element !== gate);
      const startQuizMode = gate.querySelector('[data-start-quiz-mode]');
      const modeStatus = gate.querySelector('[data-quiz-mode-status]');
      let wasQuizModeActive = false;

      function updateQuizMode() {
        const fullscreen = Boolean(document.fullscreenElement);
        const landscape = window.matchMedia('(orientation: landscape)').matches;
        const active = fullscreen && landscape;
        document.documentElement.classList.toggle('quiz-mode-active', active);
        gate.hidden = active;
        pageContent.forEach((element) => {
          element.inert = !active;
        });
        if (active && !wasQuizModeActive) {
          form.querySelector('.quiz-question-listen')?.focus({ preventScroll: true });
        } else if (!active && wasQuizModeActive) {
          startQuizMode.focus({ preventScroll: true });
        }
        wasQuizModeActive = active;
        startQuizMode.textContent = fullscreen ? 'Start in landscape' : 'Enter full-screen quiz';
        modeStatus.textContent = !fullscreen
          ? 'Full screen is required before you can answer.'
          : !landscape
            ? 'Full screen is on. Rotate your device to landscape to begin.'
            : '';
      }

      startQuizMode.addEventListener('click', async () => {
        try {
          if (!document.fullscreenElement) {
            if (!document.fullscreenEnabled || !document.documentElement.requestFullscreen) {
              modeStatus.textContent = 'This browser does not support full-screen quiz mode. Try a current desktop or mobile browser.';
              return;
            }
            await document.documentElement.requestFullscreen();
          }

          const orientation = window.screen?.orientation;
          if (orientation && typeof orientation.lock === 'function') {
            try {
              await orientation.lock('landscape');
            } catch {
              modeStatus.textContent = 'Rotate your device to landscape to continue.';
            }
          }
          updateQuizMode();
        } catch {
          modeStatus.textContent = 'Full screen was blocked. Allow it in your browser, then try again.';
        }
      });

      document.addEventListener('fullscreenchange', updateQuizMode);
      window.addEventListener('resize', updateQuizMode);
      window.screen?.orientation?.addEventListener?.('change', updateQuizMode);
      updateQuizMode();
      if (!document.fullscreenElement) startQuizMode.focus({ preventScroll: true });
    }

    setMessage('Hi! I can read each question aloud and cheer you on as you answer.');
    form.parentNode.insertBefore(coach, form);

    const answerFeedback = document.createElement('section');
    answerFeedback.className = 'quiz-answer-feedback';
    answerFeedback.setAttribute('aria-live', 'polite');
    answerFeedback.hidden = true;
    const answerFeedbackTitle = document.createElement('h2');
    answerFeedbackTitle.tabIndex = -1;
    const answerFeedbackLabel = document.createElement('p');
    answerFeedbackLabel.className = 'quiz-answer-feedback-label';
    const answerFeedbackCorrect = document.createElement('p');
    answerFeedbackCorrect.className = 'quiz-answer-feedback-correct';
    const answerFeedbackCorrectLetter = document.createElement('span');
    answerFeedbackCorrectLetter.className = 'quiz-answer-feedback-letter';
    const answerFeedbackCorrectText = document.createElement('span');
    answerFeedbackCorrectText.className = 'quiz-answer-feedback-correct-text';
    answerFeedbackCorrect.append(answerFeedbackCorrectLetter, answerFeedbackCorrectText);
    const answerFeedbackExplanation = document.createElement('p');
    answerFeedbackExplanation.className = 'quiz-answer-feedback-explanation';
    answerFeedbackAudioStatus = document.createElement('p');
    answerFeedbackAudioStatus.className = 'quiz-answer-feedback-audio-status';
    answerFeedbackAudioStatus.setAttribute('role', 'status');
    answerFeedbackAudioStatus.hidden = true;
    answerFeedback.append(answerFeedbackTitle, answerFeedbackLabel, answerFeedbackCorrect, answerFeedbackExplanation, answerFeedbackAudioStatus);
    coach.after(answerFeedback);
    const answerCaption = document.createElement('div');
    answerCaption.className = 'quiz-answer-caption';
    answerCaption.hidden = true;
    const answerCaptionLabel = document.createElement('span');
    answerCaptionLabel.className = 'quiz-answer-caption-label';
    answerCaptionLabel.textContent = 'MASCOT SAYS';
    answerCaptionText = document.createElement('p');
    answerCaptionText.className = 'quiz-answer-caption-text';
    answerCaptionText.setAttribute('aria-live', 'off');
    answerCaption.append(answerCaptionLabel, answerCaptionText);
    answerFeedback.after(answerCaption);
    let answerFeedbackSequence = 0;
    let mascotMoveAnimation;
    let wrongAnswerCueAnimation;
    let correctLetterAnimation;
    let flyingCorrectLetter;

    function clearCorrectLetterFlight() {
      correctLetterAnimation?.cancel();
      correctLetterAnimation = undefined;
      flyingCorrectLetter?.remove();
      flyingCorrectLetter = undefined;
      answerFeedbackCorrectLetter.classList.remove('is-in-flight');
    }

    function animateMascotFrom(startRect) {
      if (!startRect || !coachVisual) return;
      window.requestAnimationFrame(() => {
        const endRect = coachVisual.getBoundingClientRect();
        if (!endRect.width || !endRect.height
          || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
          || typeof coachVisual.animate !== 'function') return;
        const scaleX = startRect.width / endRect.width;
        const scaleY = startRect.height / endRect.height;
        mascotMoveAnimation = coachVisual.animate([
          {
            transform: `translate(${startRect.left - endRect.left}px, ${startRect.top - endRect.top}px) scale(${scaleX}, ${scaleY})`,
          },
          { transform: 'translate(0, 0) scale(1, 1)' },
        ], { duration: 540, easing: 'cubic-bezier(.2,.8,.2,1)' });
      });
    }

    async function animateWrongAnswerCue(choice) {
      if (!choice) return;
      let animation;
      try {
        if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
          || typeof choice.animate !== 'function') return;
        const background = window.getComputedStyle(choice).backgroundColor;
        animation = choice.animate([
          { transform: 'translateX(0)', backgroundColor: background },
          { transform: 'translateX(-5px)', backgroundColor: '#fff0ed' },
          { transform: 'translateX(5px)', backgroundColor: '#fff0ed' },
          { transform: 'translateX(-3px)', backgroundColor: '#fff0ed' },
          { transform: 'translateX(0)', backgroundColor: background },
        ], { duration: 340, easing: 'ease-in-out' });
        wrongAnswerCueAnimation = animation;
        await animation.finished;
      } catch (error) {
        if (error.name !== 'AbortError') console.error('Wrong-answer animation failed:', error);
      } finally {
        if (wrongAnswerCueAnimation === animation) wrongAnswerCueAnimation = undefined;
      }
    }

    function animateCorrectLetterFrom(startRect, sourceStyle, letter) {
      if (!startRect || !letter) return;
      window.requestAnimationFrame(() => {
        const endRect = answerFeedbackCorrectLetter.getBoundingClientRect();
        if (!endRect.width || !endRect.height
          || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
          || typeof answerFeedbackCorrectLetter.animate !== 'function') return;
        const flyer = document.createElement('span');
        flyer.className = 'quiz-answer-letter-flight';
        flyer.textContent = letter;
        flyer.style.left = `${startRect.left}px`;
        flyer.style.top = `${startRect.top}px`;
        flyer.style.width = `${startRect.width}px`;
        flyer.style.height = `${startRect.height}px`;
        flyer.style.color = sourceStyle?.color || '';
        flyer.style.fontFamily = sourceStyle?.fontFamily || '';
        flyer.style.fontSize = sourceStyle?.fontSize || '';
        flyer.style.fontWeight = sourceStyle?.fontWeight || '';
        flyer.style.lineHeight = sourceStyle?.lineHeight || '';
        if (sourceStyle) {
          flyer.style.backgroundColor = 'transparent';
          flyer.style.borderRadius = '0';
          flyer.style.boxShadow = 'none';
        }
        document.body.append(flyer);
        answerFeedbackCorrectLetter.classList.add('is-in-flight');
        const targetStyle = window.getComputedStyle(answerFeedbackCorrectLetter);
        const animation = flyer.animate([
          {
            left: `${startRect.left}px`,
            top: `${startRect.top}px`,
            width: `${startRect.width}px`,
            height: `${startRect.height}px`,
            fontSize: sourceStyle?.fontSize || targetStyle.fontSize,
            color: sourceStyle?.color || targetStyle.color,
            backgroundColor: 'transparent',
            borderRadius: '0',
            boxShadow: 'none',
          },
          {
            left: `${endRect.left}px`,
            top: `${endRect.top}px`,
            width: `${endRect.width}px`,
            height: `${endRect.height}px`,
            fontSize: targetStyle.fontSize,
            color: targetStyle.color,
            backgroundColor: targetStyle.backgroundColor,
            borderRadius: targetStyle.borderRadius,
            boxShadow: targetStyle.boxShadow,
          },
        ], { duration: 620, easing: 'cubic-bezier(.2,.8,.2,1)' });
        flyingCorrectLetter = flyer;
        correctLetterAnimation = animation;
        const finish = () => {
          flyer.remove();
          answerFeedbackCorrectLetter.classList.remove('is-in-flight');
          if (flyingCorrectLetter === flyer) flyingCorrectLetter = undefined;
          if (correctLetterAnimation === animation) correctLetterAnimation = undefined;
        };
        animation.onfinish = finish;
        animation.oncancel = finish;
      });
    }

    const fieldsets = [...form.querySelectorAll('fieldset')];
    const pendingChecks = new WeakMap();
    const completedAnswers = new WeakSet();
    let refreshQuestionControls = () => {};
    const answerCheckUrl = form.action.replace(/\/submit$/, '/answer-check');
    fieldsets.forEach((fieldset, index) => {
      const legend = fieldset.querySelector('legend');
      if (!legend) return;

      const answerSubmit = document.createElement('button');
      answerSubmit.className = 'button quiz-answer-submit';
      answerSubmit.type = 'button';
      answerSubmit.textContent = 'Submit answer';
      answerSubmit.addEventListener('click', () => {
        const selected = fieldset.querySelector('input[type="radio"]:checked');
        if (!selected) {
          setMessage('Pick an answer first, then submit it.');
          return;
        }
        checkAnswer(selected, answerSubmit);
      });
      fieldset.append(answerSubmit);

      const listen = document.createElement('button');
      listen.className = 'quiz-question-listen';
      listen.type = 'button';
      listen.textContent = 'Hear question';
      listen.setAttribute('aria-label', `Listen to question ${index + 1} and its choices`);
      listen.disabled = false;
      listen.addEventListener('click', () => {
        const prompt = legend.textContent.trim();
        const choices = [...fieldset.querySelectorAll('.choice')]
          .map((choice) => choice.textContent.trim())
          .join('. ');
        setMessage(`Reading question ${index + 1} and its choices.`);
        speak(`${prompt}. ${choices}`);
      });
      legend.after(listen);
      listenButtons.push(listen);
    });

    async function checkAnswer(input, answerSubmit) {
      const fieldset = input.closest('fieldset');
      if (!fieldset || completedAnswers.has(fieldset) || pendingChecks.has(fieldset)) return;
      pendingChecks.get(fieldset)?.controller.abort();
      cancelSpeech();
      const request = { controller: new AbortController(), answer: input.value };
      pendingChecks.set(fieldset, request);
      answerSubmit.disabled = true;
      fieldset.querySelectorAll('input[type="radio"]').forEach((choice) => { choice.disabled = true; });
      setReaction('');
      setMessage('Checking your answer.');
      try {
        let result;
        if (window.CyberWiseApp?.request) {
          const quizId = form.dataset.quizId || /\/quiz\/(\d+)\/submit$/.exec(form.action)?.[1];
          if (!quizId) throw new Error('Could not identify this quiz.');
          result = await window.CyberWiseApp.request('POST',
            `/api/v1/quizzes/${quizId}/answer-check`, {
              question_id: Number(input.name.slice(2)),
              answer: input.value,
            });
        } else {
          const response = await fetch(answerCheckUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
              csrf: csrfToken,
              question_id: input.name.slice(2),
              answer: input.value,
            }),
            signal: request.controller.signal,
          });
          result = await response.json();
          if (!response.ok) throw new Error(result.error || 'Could not check that answer.');
        }
        if (pendingChecks.get(fieldset) !== request
          || fieldset.querySelector('input[type="radio"]:checked')?.value !== request.answer) return;
        if (!result.isCorrect) {
          await animateWrongAnswerCue(input.closest('.choice'));
          if (pendingChecks.get(fieldset) !== request
            || fieldset.querySelector('input[type="radio"]:checked')?.value !== request.answer) return;
        }
        const reaction = result.isCorrect ? 'correct' : 'incorrect';
        const isTagalog = isTagalogLocale();
        const alreadyTranslated = isTagalog
          && typeof result.explanation_tl === 'string'
          && Boolean(result.explanation_tl.trim());
        const correctLetter = /^([A-D])\./.exec(result.correctAnswer || '')?.[1];
        const correctLetterSource = correctLetter
          ? fieldset.querySelector(`.choice input[value="${correctLetter}"]`)?.parentElement?.querySelector('b')
          : null;
        const correctLetterSourceRect = correctLetterSource?.getBoundingClientRect();
        const correctLetterSourceStyle = correctLetterSource ? window.getComputedStyle(correctLetterSource) : undefined;
        const correctChoice = correctLetter
          ? fieldset.querySelector(`.choice input[value="${correctLetter}"]`)?.parentElement?.textContent.trim() || result.correctAnswer
          : result.correctAnswer;
        if (!result.isCorrect && correctLetter) {
          fieldset.querySelector(`.choice input[value="${correctLetter}"]`)
            ?.closest('.choice')
            ?.classList.add('is-correct-answer');
        }
        const feedbackSequence = ++answerFeedbackSequence;
        answerFeedbackTitle.textContent = result.isCorrect
          ? (isTagalog ? 'Tama ang sagot!' : 'Answer explanation')
          : (isTagalog ? 'Suriin natin ang sagot' : "Let's review the answer");
        answerFeedbackLabel.textContent = isTagalog ? 'Tamang sagot' : 'Correct answer';
        answerCaptionLabel.textContent = isTagalog ? 'SINASABI NG MASCOT' : 'MASCOT SAYS';
        answerFeedbackCorrectLetter.textContent = correctLetter || '';
        answerFeedbackCorrectText.textContent = correctLetter
          ? correctChoice.replace(/^[A-D]\.\s*/, '')
          : correctChoice;
        const explanation = alreadyTranslated ? result.explanation_tl : result.explanation || '';
        answerFeedbackExplanation.textContent = explanation;
        if (isTagalog && !alreadyTranslated && explanation && window.CyberWiseI18n?.translate) {
          window.CyberWiseI18n.translate(explanation).then((translated) => {
            if (feedbackSequence === answerFeedbackSequence) answerFeedbackExplanation.textContent = translated;
          }).catch((error) => {
            if (feedbackSequence === answerFeedbackSequence) {
              console.error('Answer explanation translation failed:', error);
            }
          });
        }
        answerFeedback.hidden = false;
        answerFeedbackAudioStatus.hidden = true;
        answerFeedbackAudioStatus.textContent = '';
        answerCaption.hidden = false;
        clearCorrectLetterFlight();
        mascotMoveAnimation?.cancel();
        const mascotStart = coachVisual?.getBoundingClientRect();
        quizScreen?.classList.add('is-answer-feedback');
        coach.classList.add('is-answer-feedback');
        animateMascotFrom(mascotStart);
        animateCorrectLetterFrom(correctLetterSourceRect, correctLetterSourceStyle, correctLetter);
        answerFeedbackTitle.focus({ preventScroll: true });
        const correctVoiceovers = isTagalog && result.isCorrect
          && /^course-\d+-\d+$/.test(result.tagalog_voiceover_key || '')
          && Array.isArray(result.tagalog_correct_voiceovers)
          ? result.tagalog_correct_voiceovers
          : [];
        const availableCorrectVoiceovers = correctVoiceovers.filter(item => item.key !== lastCorrectVoiceoverKey);
        const selectedCorrectVoiceover = correctVoiceovers.length
          ? (availableCorrectVoiceovers.length ? availableCorrectVoiceovers : correctVoiceovers)[
              Math.floor(Math.random() * (availableCorrectVoiceovers.length || correctVoiceovers.length))
            ]
          : null;
        if (selectedCorrectVoiceover) lastCorrectVoiceoverKey = selectedCorrectVoiceover.key;
        const responseText = alreadyTranslated
          ? result.isCorrect
            ? selectedCorrectVoiceover?.text || `Tama! ${result.explanation_tl}`
            : `GAGO! Ang confident mo pa, mali naman! Ang tamang sagot ay titik B. Maaaring gamitin ang computer sa karaniwang krimen; ang mga detalye ang tutukoy kung anong krimen ito.`
          : result.isCorrect
            ? selectedCorrectVoiceover?.text || `${lastCorrectReaction = randomReaction(correctReactions, lastCorrectReaction)} ${result.explanation}`
            : `${lastIncorrectReaction = randomReaction(incorrectReactions, lastIncorrectReaction)} The correct answer is ${result.correctAnswer}. ${result.explanation}`;
        const feedbackText = isTagalog && !result.isCorrect
          ? {
              'course-1-2': 'Pinagpalit mo pa! Hindi porket pareho silang cyber, pareho na rin ang ibig sabihin! Ang tamang sagot ay titik C. Cyber-dependent na krimen ang tumatarget sa system o data; cyber-enabled naman ang gumagamit ng teknolohiya sa tradisyonal na krimen.',
              'course-1-3': 'Ay wow, may sariling definition ka? Ikaw na gumawa ng batas? Ang tamang sagot ay titik A. Ang instrumento ang gamit sa paggawa ng krimen; ang target naman ang pinatutungkulan nito.',
              'course-1-4': 'Putek, ebidensiya na nga ang pinag-uusapan, parang tsismis lang ang tingin mo! Ang tamang sagot ay titik B. Maaaring ebidensiyang digital ang mensahe at log kung may kaugnayan, legal na nakuha, at napatunayan.',
              'course-1-5': 'Wow, akala mo dahil fake profile, wala nang makakakilala? Galing naman ng detective natin! Ang tamang sagot ay titik C. Maaaring magtago ng pagkakakilanlan ang pekeng profile, pero makatutulong ang ibang rekord.',
              'course-2-1': 'Gago! Text message na nga ang clue. Hindi mo pa nahuli? Nagbabasa ka ba o nag-scroll lang? Ang tamang sagot ay titik B. Ang smishing ay phishing sa text. Nililinlang ng phishing ang tao para magbahagi ng impormasyon o kumilos nang hindi ligtas.',
              'course-2-2': 'Virus at worm, pinagpalit mo? Ano yan? Magpinsan kaya, pareho lang? Ang tamang sagot ay titik B. Kumakabit ang virus sa file. Kumakalat ang worm sa mga system nang walang host file.',
              'course-2-3': 'Putek! Parang malware na rin ang takbo ng pag-iisip mo! Ang tamang sagot ay titik A. Nagpapanggap na lehitimong software ang Trojan. Lihim namang sumusubaybay o nangongolekta ng datos ang spyware.',
              'course-2-4': 'Shit! Mas mabilis pa yata mag-isip ang calculator kaysa sa’yo! Ang tamang sagot ay titik B. Hindi garantiya ng pagbawi ang pagbabayad sa ransomware. Panatilihin ang ebidensiya at sundin ang ligtas na plano.',
              'course-2-5': 'Gago! Pati scammer, mapapailing sa sagot mo! Ang tamang sagot ay titik C. Suriin ang delivery alert sa official na app o site. Huwag ibigay ang OTP.',
            }[result.tagalog_voiceover_key] || responseText
          : responseText;
        fieldset.querySelectorAll('input[type="radio"]').forEach((choice) => {
          choice.disabled = choice !== input;
        });
        answerSubmit.hidden = true;
        setReaction(result.isCorrect ? 'cheering' : 'frustrated');
        completedAnswers.add(fieldset);
        refreshQuestionControls();
        const feedbackIsTranslated = alreadyTranslated || Boolean(selectedCorrectVoiceover);
        setMessage(feedbackText, feedbackIsTranslated);
        const voiceoverKey = selectedCorrectVoiceover?.key
          || (isTagalog && /^course-\d+-\d+$/.test(result.tagalog_voiceover_key || '')
            ? `${result.tagalog_voiceover_key}-${result.isCorrect ? 'correct' : 'incorrect'}`
            : '');
        answerSpeechPending = voiceEnabled;
        answerSpeechHasStarted = false;
        refreshQuestionControls();
        void speak(feedbackText, feedbackIsTranslated, voiceoverKey)
          .catch((error) => console.error('Mascot speech failed:', error));
      } catch (error) {
        if (error.name === 'AbortError' || pendingChecks.get(fieldset) !== request) return;
        answerSubmit.disabled = false;
        fieldset.querySelectorAll('input[type="radio"]').forEach((choice) => { choice.disabled = false; });
        setMessage('I could not check that answer. Try submitting again.');
        setReaction('confused');
        void speak('I could not check that answer. Try submitting again.')
          .catch((speechError) => console.error('Mascot speech failed:', speechError));
      } finally {
        if (pendingChecks.get(fieldset) === request) {
          pendingChecks.delete(fieldset);
          refreshQuestionControls();
        }
      }
    }

    const submitButton = form.querySelector('button[type="submit"], button:not([type])');
    if (fieldsets.length && submitButton) {
      const progress = document.createElement('p');
      progress.className = 'quiz-question-progress';
      progress.setAttribute('role', 'status');
      progress.setAttribute('aria-live', 'polite');

      const navigation = document.createElement('div');
      navigation.className = 'quiz-question-nav';
      const previousButton = document.createElement('button');
      previousButton.className = 'quiz-question-prev';
      previousButton.type = 'button';
      previousButton.textContent = 'Previous';
      const nextButton = document.createElement('button');
      nextButton.className = 'button quiz-question-next';
      nextButton.type = 'button';
      nextButton.textContent = 'Next question';

      form.insertBefore(progress, fieldsets[0]);
      form.insertBefore(navigation, submitButton);
      navigation.append(previousButton, nextButton, submitButton);

      let currentQuestion = 0;
      answerSpeechGateChanged = () => refreshQuestionControls();
      refreshQuestionControls = () => {
        const active = fieldsets[currentQuestion];
        const canAdvance = currentQuestion < fieldsets.length - 1
          && completedAnswers.has(active)
          && !answerSpeechPending
          && !pendingChecks.has(active);
        nextButton.hidden = !canAdvance;
        nextButton.disabled = !canAdvance;
        submitButton.disabled = fieldsets.some((fieldset) => !completedAnswers.has(fieldset));
      };
      function showQuestion(index, moveFocus) {
        const activeFieldset = fieldsets[currentQuestion];
        const pendingRequest = pendingChecks.get(activeFieldset);
        if (pendingRequest) {
          pendingChecks.delete(activeFieldset);
          pendingRequest.controller.abort();
          activeFieldset.querySelectorAll('input[type="radio"]').forEach((choice) => { choice.disabled = false; });
          activeFieldset.querySelector('button.quiz-answer-submit')?.removeAttribute('disabled');
        }
        wrongAnswerCueAnimation?.cancel();
        wrongAnswerCueAnimation = undefined;
        currentQuestion = index;
        answerSpeechPending = false;
        answerSpeechHasStarted = false;
        answerFeedbackSequence += 1;
        clearCorrectLetterFlight();
        mascotMoveAnimation?.cancel();
        const mascotStart = quizScreen?.classList.contains('is-answer-feedback')
          ? coachVisual?.getBoundingClientRect()
          : undefined;
        quizScreen?.classList.remove('is-answer-feedback');
        coach.classList.remove('is-answer-feedback');
        answerFeedback.hidden = true;
        answerCaption.hidden = true;
        clearAnswerCaption();
        animateMascotFrom(mascotStart);
        setReaction('');
        fieldsets.forEach((fieldset, fieldsetIndex) => {
          fieldset.hidden = fieldsetIndex !== currentQuestion;
          fieldset.querySelector('legend')?.setAttribute('tabindex', '-1');
        });
        progress.textContent = `Question ${currentQuestion + 1} of ${fieldsets.length}`;
        previousButton.hidden = currentQuestion === 0;
        nextButton.hidden = currentQuestion === fieldsets.length - 1;
        submitButton.hidden = currentQuestion !== fieldsets.length - 1;
        refreshQuestionControls();
        if (moveFocus) fieldsets[currentQuestion].querySelector('legend')?.focus({ preventScroll: true });
      }

      previousButton.addEventListener('click', () => {
        showQuestion(currentQuestion - 1, true);
      });
      nextButton.addEventListener('click', () => showQuestion(currentQuestion + 1, true));
      showQuestion(0, false);
    }

    form.addEventListener('submit', (event) => {
      const pending = fieldsets.some((fieldset) => pendingChecks.has(fieldset));
      if (pending) {
        event.preventDefault();
        setMessage('Wait for your answer feedback before submitting.');
        return;
      }
      const firstUnanswered = fieldsets.findIndex((fieldset) => !completedAnswers.has(fieldset));
      if (firstUnanswered >= 0) {
        event.preventDefault();
        showQuestion(firstUnanswered, true);
        setMessage(`Submit your answer for question ${firstUnanswered + 1} before finishing the quiz.`);
      }
    });

    form.addEventListener('change', (event) => {
      if (!(event.target instanceof HTMLInputElement) || event.target.type !== 'radio') return;
      if (voiceEnabled) {
        const context = prepareAudioContext();
        if (context?.state === 'suspended') {
          context.resume().catch(() => {
            status.textContent = 'Allow audio playback in your browser to hear the mascot.';
          });
        }
      }
    });
  }

  if (result) {
    const completionNotice = result.querySelector('.course-result-notice');
    const completionText = completionNotice?.querySelector('p')?.textContent.trim() || '';
    const newlyCleared = completionNotice?.classList.contains('is-newly-completed')
      || completionNotice?.classList.contains('is-cleared')
        && (completionText.startsWith('Level cleared!') || completionText.startsWith('Nakumpleto ang antas!'));
    if (newlyCleared && !window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
      const burst = document.createElement('div');
      const colors = ['#45d8b1', '#c9f27a', '#f5a47c', '#63b9ff', '#fff1a8'];
      burst.className = 'level-confetti-burst';
      burst.setAttribute('aria-hidden', 'true');
      for (let index = 0; index < 64; index++) {
        const piece = document.createElement('i');
        const angle = Math.random() * Math.PI * 2;
        const distance = 90 + Math.random() * 260;
        piece.style.setProperty('--burst-x', `${Math.round(Math.cos(angle) * distance)}px`);
        piece.style.setProperty('--burst-y', `${Math.round(Math.sin(angle) * distance)}px`);
        piece.style.setProperty('--burst-rotate', `${Math.round(Math.random() * 720 - 360)}deg`);
        piece.style.setProperty('--burst-delay', `${Math.round(Math.random() * 160)}ms`);
        piece.style.backgroundColor = colors[index % colors.length];
        burst.append(piece);
      }
      document.body.append(burst);
      window.setTimeout(() => burst.remove(), 2200);
    }
    setMessage('Nice work finishing the quiz. Want to hear how you did?');
    const resultHeading = result.querySelector('h1')?.textContent.trim() || '';
    const resultScore = result.querySelector('.score-ring')?.textContent.replace(/\s+/g, '').trim();
    const needsRetry = result.querySelector('.course-result-notice.needs-retry')
      || resultHeading === 'Keep learning!'
      || resultHeading === 'Magpatuloy sa pag-aaral!';
    setReaction(needsRetry
      ? 'sad'
      : resultScore === '100%'
        ? 'surprised'
        : result.querySelector('.course-result-notice.is-cleared')
          ? 'excited'
          : 'cheering');
    result.after(coach);

    const resultButton = document.createElement('button');
    resultButton.className = 'quiz-result-listen';
    resultButton.type = 'button';
    resultButton.textContent = 'Hear my results';
    resultButton.disabled = false;
    resultButton.addEventListener('click', () => {
      const heading = result.querySelector('h1')?.textContent.trim() || 'Quiz complete.';
      const score = result.querySelector('.score-ring')?.textContent.replace(/\s+/g, ' ').trim() || '';
      const stats = [...result.querySelectorAll('.result-grid > div')];
      const correct = stats.find((item) => ['Correct', 'Tama'].includes(item.querySelector('span')?.textContent.trim()))?.querySelector('b')?.textContent.trim();
      const total = stats.find((item) => ['Total questions', 'Kabuuang tanong'].includes(item.querySelector('span')?.textContent.trim()))?.querySelector('b')?.textContent.trim();
      const courseFeedback = result.querySelector('.course-result-notice p')?.textContent.trim();
      const avatarFeedback = result.querySelector('.avatar-unlock-message')?.textContent.trim();
      const summary = [
        `${heading} You scored ${score}.`,
        correct && total ? `You got ${correct} out of ${total} questions correct.` : '',
        courseFeedback,
        avatarFeedback,
      ].filter(Boolean).join(' ');
      setMessage('Here is your quiz feedback.');
      speak(summary);
    });
    coach.querySelector('.quiz-coach-controls').append(resultButton);

    const missedReviews = [...document.querySelectorAll('.answer-review.is-incorrect')];
    if (missedReviews.length) {
      const missedFeedback = missedReviews.map((review) => {
        const number = review.querySelector('.review-label span')?.textContent.match(/\d+/)?.[0] || '';
        const bestAnswer = [...review.querySelectorAll(':scope > p')][1]?.querySelector('b')?.textContent.trim() || '';
        const explanation = review.querySelector('.why-box p')?.textContent.trim() || '';
        const prefix = incorrectOpeners[Math.floor(Math.random() * incorrectOpeners.length)];
        return `Question ${number}. ${prefix} The best answer is ${bestAnswer}. ${explanation}`;
      }).join(' ');
      const missedAnswersButton = document.createElement('button');
      missedAnswersButton.className = 'quiz-result-listen';
      missedAnswersButton.type = 'button';
      missedAnswersButton.textContent = `Hear ${missedReviews.length} missed answer${missedReviews.length === 1 ? '' : 's'}`;
      missedAnswersButton.setAttribute('aria-label', 'Hear explanations for incorrect answers in question order');
      missedAnswersButton.addEventListener('click', () => {
        setReaction('frustrated');
        setMessage('Reviewing your missed answers in question order.');
        speak(missedFeedback);
      });
      coach.querySelector('.quiz-coach-controls').append(missedAnswersButton);
    }
  }

  setVoiceEnabled(true);

  window.addEventListener('pagehide', () => {
    cancelSpeech();
    clearAnswerCaption();
    window.screen?.orientation?.unlock?.();
  }, { once: true });
})();
