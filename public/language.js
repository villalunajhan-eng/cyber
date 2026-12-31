import { translateTagalogCopy } from './tagalog-copy.js';

(() => {
  const cookieLanguage = document.cookie.match(/(?:^|;\s*)cw_language=(en|tl)(?:;|$)/)?.[1];
  const language = document.documentElement.dataset.language || cookieLanguage || 'en';
  document.documentElement.lang = language === 'tl' ? 'tl-PH' : 'en';

  const translate = (value) => language === 'tl' ? translateTagalogCopy(value) : String(value ?? '');
  window.CyberWiseI18n = {
    language,
    translate: async (value) => translate(value),
    translateSync: translate,
  };
  if (language !== 'tl') return;

  const protectedContent = '[data-no-translate], script, style, textarea, .navuser, .sidebar-user, .activity-feed, table tbody, .reading h1, .reading .lead, .reading .preserve, .news-headline-card h3, .news-headline-card > p, .news-video-card-copy h3, .quiz-form legend, .quiz-form .choice span, .answer-review h3, .answer-review p b, .why-box p, [data-pvp-question], [data-pvp-choices]';

  function translateTree(root = document.body) {
    if (!root) return;
    const treeRoot = root instanceof Element ? root : root.parentElement;
    if (!treeRoot) return;
    const walker = document.createTreeWalker(treeRoot, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const value = node.nodeValue?.trim();
        if (!value || node.parentElement?.closest(protectedContent)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const value = node.nodeValue.trim();
      const localized = translate(value);
      if (localized !== value) node.nodeValue = node.nodeValue.replace(value, localized);
    }

    for (const element of [treeRoot, ...treeRoot.querySelectorAll('*')]) {
      if (element.closest(protectedContent)) continue;
      for (const attribute of ['placeholder', 'title', 'aria-label', 'alt']) {
        const value = element.getAttribute(attribute)?.trim();
        if (!value) continue;
        const localized = translate(value);
        if (localized !== value) element.setAttribute(attribute, localized);
      }
      if (element instanceof HTMLInputElement && ['button', 'submit', 'reset'].includes(element.type)) {
        const localized = translate(element.value.trim());
        if (localized !== element.value.trim()) element.value = localized;
      }
    }
    if (root === document.body) document.title = translate(document.title);
  }

  translateTree();
  const observer = new MutationObserver((records) => {
    const roots = new Set();
    const changedNodes = records.flatMap((record) => record.type === 'attributes'
      ? [record.target]
      : [...record.addedNodes]);
    for (const node of changedNodes) {
      if (node.nodeType === Node.ELEMENT_NODE) roots.add(node);
      else if (node.nodeType === Node.TEXT_NODE && node.parentElement) roots.add(node.parentElement);
    }
    roots.forEach(translateTree);
  });
  observer.observe(document.body, {
    attributes: true,
    attributeFilter: ['placeholder', 'title', 'aria-label', 'alt'],
    childList: true,
    subtree: true,
  });
})();
