import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseCyberNewsFeed } from '../news-feed.js';

test('cyber news RSS parsing normalizes trusted, recent stories for the app', () => {
  const now = new Date('2026-12-16T00:00:00Z');
  const xml = `<?xml version="1.0"?>
    <rss><channel>
      <item>
        <title><![CDATA[Major ransomware attack hits city services]]></title>
        <link>https://www.bleepingcomputer.com/news/security/city-ransomware/</link>
        <description><![CDATA[<p>Attackers encrypted <b>city files</b> and disrupted service.</p>]]></description>
        <pubDate>Tue, 15 Dec 2026 10:00:00 +0000</pubDate>
      </item>
      <item>
        <title>Untrusted redirect</title>
        <link>https://example.com/story</link>
        <description>Must not be included.</description>
        <pubDate>Tue, 15 Dec 2026 10:00:00 +0000</pubDate>
      </item>
      <item>
        <title>Old story</title>
        <link>https://www.bleepingcomputer.com/news/security/old/</link>
        <description>Outside the recency window.</description>
        <pubDate>Tue, 01 Jan 2024 10:00:00 +0000</pubDate>
      </item>
    </channel></rss>`;
  const stories = parseCyberNewsFeed(xml, {
    name: 'BleepingComputer',
    hosts: ['www.bleepingcomputer.com']
  }, now);

  assert.equal(stories.length, 1);
  assert.equal(stories[0].title, 'Major ransomware attack hits city services');
  assert.equal(stories[0].description, 'Attackers encrypted city files and disrupted service.');
  assert.equal(stories[0].topic, 'Ransomware');
  assert.equal(stories[0].source_name, 'BleepingComputer');
  assert.equal(stories[0].publication_date, '2026-12-15');
  assert.match(stories[0].slug, /^feed-[a-f0-9]{24}$/);
});
