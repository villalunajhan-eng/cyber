(() => {
  const cookieLanguage = document.cookie.match(/(?:^|;\s*)cw_language=(en|tl)(?:;|$)/)?.[1];
  const language = document.documentElement.dataset.language || cookieLanguage || 'en';
  document.documentElement.lang = language === 'tl' ? 'tl-PH' : 'en';
  if (language !== 'tl') return;

  const csrf = document.querySelector('input[name="csrf"]')?.value
    || decodeURIComponent(document.cookie.match(/(?:^|;\s*)cw_csrf=([^;]+)/)?.[1] || '');
  const pending = new Set();
  const translated = new Set();
  let stopped = false;

  async function translateBatch(values) {
    if (!values.length || stopped) return [];
    const response = await fetch('/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ csrf, texts: JSON.stringify(values) }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Translation unavailable.');
    return result.translations || values;
  }

  async function translateTree(root = document.body) {
    if (stopped || !root) return;
    const protectedContent = '[data-no-translate], .navuser, .sidebar-user, .game-player-header, .welcome-panel h1, .activity-feed, table tbody, .pvp-rank-identity';
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const value = node.nodeValue?.trim();
        if (!value || node.parentElement?.closest(`script,style,textarea,${protectedContent}`)) return NodeFilter.FILTER_REJECT;
        if (translated.has(node)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    const entries = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      entries.push({ value: node.nodeValue.trim(), apply: (value) => { node.nodeValue = node.nodeValue.replace(node.nodeValue.trim(), value); } });
      translated.add(node);
    }
    const elements = root instanceof Element ? [root, ...root.querySelectorAll('*')] : [...document.querySelectorAll('*')];
    for (const element of elements) {
      for (const attribute of ['placeholder', 'title', 'aria-label', 'alt']) {
        const value = element.getAttribute(attribute)?.trim();
        if (value && !element.closest(`script,style,${protectedContent}`)) entries.push({ value, apply: (next) => element.setAttribute(attribute, next) });
      }
      if (element instanceof HTMLInputElement && ['button', 'submit', 'reset'].includes(element.type) && element.value.trim()) {
        entries.push({ value: element.value.trim(), apply: (next) => { element.value = next; } });
      }
    }
    if (root === document.body && document.title.trim()) entries.push({ value: document.title.trim(), apply: (value) => { document.title = value; } });
    for (let offset = 0; offset < entries.length; offset += 40) {
      const group = entries.slice(offset, offset + 40);
      const values = group.map((entry) => entry.value);
      try {
        const results = await translateBatch(values);
        group.forEach((entry, index) => { if (results[index]) entry.apply(results[index]); });
      } catch (error) {
        stopped = true;
        const notice = document.createElement('p');
        notice.className = 'flash';
        notice.setAttribute('role', 'status');
        notice.textContent = 'Hindi available ang salin sa ngayon. Pakisubukan ulit pag na-update na ang server.';
        document.querySelector('main')?.prepend(notice);
        console.warn('CyberWise Tagalog translation failed:', error.message);
        return;
      }
    }
  }

  function observe() {
    const observer = new MutationObserver((records) => {
      const additions = records.flatMap((record) => [...record.addedNodes])
        .filter((node) => node.nodeType === Node.ELEMENT_NODE);
      additions.forEach((element) => {
        if (!pending.has(element)) {
          pending.add(element);
          translateTree(element).finally(() => pending.delete(element));
        }
      });
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  translateTree().then(observe);
  window.CyberWiseI18n = {
    language,
    async translate(text) {
      const [value] = await translateBatch([String(text || '')]);
      return value || text;
    },
  };
})();
