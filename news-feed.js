import { createHash } from 'node:crypto';

export const CYBER_NEWS_FEEDS = [
  {
    name: 'BleepingComputer',
    url: 'https://www.bleepingcomputer.com/feed/',
    hosts: ['www.bleepingcomputer.com', 'bleepingcomputer.com']
  },
  {
    name: 'The Hacker News',
    url: 'https://feeds.feedburner.com/TheHackersNews',
    hosts: ['thehackernews.com', 'www.thehackernews.com']
  },
  {
    name: 'SecurityWeek',
    url: 'https://www.securityweek.com/feed/',
    hosts: ['www.securityweek.com', 'securityweek.com']
  }
];

function field(item, name) {
  const match = item.match(new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)<\\/${name}>`, 'i'));
  return match ? match[1] : '';
}

function plainText(value) {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, value) => String.fromCodePoint(Number(value)))
    .replace(/&#x([0-9a-f]+);/gi, (_, value) => String.fromCodePoint(parseInt(value, 16)))
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function topicFor(title, description) {
  const text = `${title} ${description}`.toLowerCase();
  if (/ransomware|ransom|extortion/.test(text)) return 'Ransomware';
  if (/phish|smish/.test(text)) return 'Phishing';
  if (/data breach|breach|leak(ed)? data/.test(text)) return 'Data breaches';
  if (/zero.day|vulnerabilit|security flaw|patch/.test(text)) return 'Vulnerabilities';
  return 'Cybercrime';
}

function isRelevantCyberStory(title, description) {
  const text = `${title} ${description}`;
  if (/\b(webinar|podcast|conference|fundrais(?:e|ing)|series [a-f]\b|earnings|hacker conversations|sponsored)\b/i.test(title)) {
    return false;
  }
  return /\b(cyber|ransomware|ransom|malware|phish|breach|hack(?:er|ers|ed|ing)?|vulnerabilit(?:y|ies)|exploit|zero.day|spyware|botnet|ddos|data theft|credential|scam|fraud|extortion|threat actor|cyberattack|attackers|data leak|leak(?:ed)? data|security flaw|compromise)\b/i.test(text);
}

export function parseCyberNewsFeed(xml, source, now = new Date()) {
  const nowTime = now instanceof Date ? now.getTime() : Number(now);
  const items = [];
  const entries = xml.match(/<item\b[^>]*>[\s\S]*?<\/item>/gi) || [];

  for (const entry of entries) {
    const title = plainText(field(entry, 'title')).slice(0, 240);
    const description = plainText(field(entry, 'description') || field(entry, 'content:encoded')).slice(0, 420);
    const link = plainText(field(entry, 'link'));
    const publishedAt = Date.parse(plainText(field(entry, 'pubDate') || field(entry, 'dc:date')));
    let url;
    try {
      url = new URL(link);
    } catch {
      continue;
    }

    if (!title || !description || !isRelevantCyberStory(title, description) || !Number.isFinite(publishedAt)
      || publishedAt < nowTime - 90 * 24 * 60 * 60 * 1000
      || publishedAt > nowTime + 24 * 60 * 60 * 1000
      || url.protocol !== 'https:' || !source.hosts.includes(url.hostname.toLowerCase())) {
      continue;
    }

    const slug = `feed-${createHash('sha256').update(url.href).digest('hex').slice(0, 24)}`;
    items.push({
      slug,
      title,
      description,
      content: description,
      topic: topicFor(title, description),
      source_name: source.name,
      source_url: url.href,
      image: '',
      video_url: '',
      publication_date: new Date(publishedAt).toISOString().slice(0, 10),
      published_at: new Date(publishedAt).toISOString()
    });
  }

  return items.slice(0, 12);
}

export async function fetchLatestCyberNews(now = new Date()) {
  const results = await Promise.allSettled(CYBER_NEWS_FEEDS.map(async source => {
    const response = await fetch(source.url, {
      headers: { Accept: 'application/rss+xml, application/xml, text/xml;q=0.9' },
      signal: AbortSignal.timeout(6000)
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const xml = await response.text();
    const items = parseCyberNewsFeed(xml, source, now);
    if (!items.length) {
      throw new Error('No recent feed entries were available');
    }
    return { source: source.name, items };
  }));
  const items = [];
  const sources = [];
  const errors = [];
  for (let index = 0; index < results.length; index++) {
    const result = results[index];
    if (result.status === 'fulfilled') {
      sources.push(result.value.source);
      items.push(...result.value.items);
    } else {
      errors.push({ source: CYBER_NEWS_FEEDS[index].name, error: result.reason });
    }
  }
  items.sort((first, second) => Date.parse(second.published_at) - Date.parse(first.published_at));
  return { items, sources, errors };
}
