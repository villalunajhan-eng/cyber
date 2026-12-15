document.querySelectorAll('[data-toggle-password]').forEach((button) => {
  button.addEventListener('click', () => {
    const input = button.closest('.auth-control')?.querySelector('input');
    if (!input) return;
    const showing = input.type === 'password';
    input.type = showing ? 'text' : 'password';
    button.setAttribute('aria-label', showing ? 'Hide password' : 'Show password');
    button.setAttribute('aria-pressed', String(showing));
    button.querySelector('span').textContent = showing ? '◉' : '◎';
  });
});

if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const glyphs = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789#$%&*+=';
  const prepareText = (root, className = 'decrypt-text') => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        return node.nodeValue.trim() && !node.parentElement.closest('[aria-hidden="true"], .decrypt-sr-only, .decrypt-text')
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_REJECT;
      },
    });
    const textNodes = [];
    const runs = [];

    while (walker.nextNode()) textNodes.push(walker.currentNode);

    textNodes.forEach((textNode) => {
      const original = textNode.nodeValue;
      const accessibleText = document.createElement('span');
      const visualText = document.createElement('span');
      const letters = [];

      accessibleText.className = 'decrypt-sr-only';
      accessibleText.textContent = original;
      visualText.className = className;
      visualText.setAttribute('aria-hidden', 'true');

      for (const character of original) {
        if (/\s/.test(character)) {
          visualText.append(character);
        } else {
          const letter = document.createElement('span');
          visualText.append(letter);
          letters.push({ element: letter, value: character });
        }
      }

      textNode.replaceWith(accessibleText, visualText);
      runs.push({ visualText, letters });
    });

    return runs;
  };
  const prepareStoryWords = (root) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        return node.nodeValue.trim() && !node.parentElement.closest('[aria-hidden="true"], .decrypt-sr-only, .decrypt-text')
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_REJECT;
      },
    });
    const textNodes = [];
    const words = [];

    while (walker.nextNode()) textNodes.push(walker.currentNode);

    textNodes.forEach((textNode) => {
      const original = textNode.nodeValue;
      const accessibleText = document.createElement('span');
      const visualText = document.createElement('span');

      accessibleText.className = 'decrypt-sr-only';
      accessibleText.textContent = original;
      visualText.className = 'decrypt-text decrypt-story';
      visualText.setAttribute('aria-hidden', 'true');

      for (const token of original.match(/\s+|\S+/g) || []) {
        if (/^\s+$/.test(token)) {
          visualText.append(token);
          continue;
        }

        const word = document.createElement('span');
        const letters = [];
        word.className = 'decrypt-story-word';

        for (const character of token) {
          const letter = document.createElement('span');
          letter.textContent = character;
          word.append(letter);
          letters.push({ element: letter, value: character });
        }

        visualText.append(word);
        words.push({ word, letters });
      }

      textNode.replaceWith(accessibleText, visualText);
    });

    return words;
  };
  const decrypt = (runs) => {
    runs.forEach(({ visualText, letters }, runIndex) => {
      visualText.classList.add('is-decoding');
      letters.forEach(({ element }) => {
        element.textContent = glyphs[Math.floor(Math.random() * glyphs.length)];
      });

      const start = performance.now() + runIndex * 8;
      const resolve = (now) => {
        const progress = Math.max(0, Math.min(1, (now - start) / 420));
        const resolvedCount = Math.floor(progress * letters.length);

        letters.forEach((letter, index) => {
          letter.element.textContent = index < resolvedCount
            ? letter.value
            : glyphs[Math.floor(Math.random() * glyphs.length)];
        });

        if (progress < 1) {
          requestAnimationFrame(resolve);
        } else {
          visualText.classList.remove('is-decoding');
        }
      };

      requestAnimationFrame(resolve);
    });
  };
  const panelTargets = [
    document.querySelector('.auth-panel-brand'),
    document.querySelector('.auth-tabs'),
    document.querySelector('.auth-panel > .auth'),
    document.querySelector('.auth-tip'),
    document.querySelector('.auth-legal'),
  ].filter(Boolean);
  const panelRuns = panelTargets.flatMap(target => prepareText(target));
  decrypt(panelRuns);

  const storyTargets = [
    document.querySelector('.auth-story-copy'),
    document.querySelector('.story-points'),
  ].filter(Boolean);
  const storyWords = storyTargets.flatMap(target => prepareStoryWords(target))
    .filter(({ word }) => word.getClientRects().length > 0);
  const decryptStoryWord = ({ word, letters }) => {
    word.classList.add('is-decoding');
    letters.forEach(({ element }) => {
      element.textContent = glyphs[Math.floor(Math.random() * glyphs.length)];
    });

    const start = performance.now();
    const resolveWord = (now) => {
      const progress = Math.max(0, Math.min(1, (now - start) / 1600));
      const resolvedCount = Math.floor(progress * letters.length);

      letters.forEach((letter, index) => {
        letter.element.textContent = index < resolvedCount
          ? letter.value
          : glyphs[Math.floor(Math.random() * glyphs.length)];
      });

      if (progress < 1) {
        requestAnimationFrame(resolveWord);
      } else {
        word.classList.remove('is-decoding');
      }
    };

    requestAnimationFrame(resolveWord);
  };
  let previousWordIndices = new Set();

  window.setInterval(() => {
    const wordCount = Math.min(3, storyWords.length);
    if (!wordCount) return;

    let candidates = storyWords.map((_, index) => index)
      .filter(index => !previousWordIndices.has(index));
    if (candidates.length < wordCount) candidates = storyWords.map((_, index) => index);

    const selected = [];
    while (selected.length < wordCount) {
      const position = Math.floor(Math.random() * candidates.length);
      selected.push(candidates.splice(position, 1)[0]);
    }

    previousWordIndices = new Set(selected);
    selected.forEach(index => decryptStoryWord(storyWords[index]));
  }, 3000);
}
