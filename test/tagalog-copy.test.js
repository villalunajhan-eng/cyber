import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { translateTagalogCopy } from '../public/tagalog-copy.js';

test('dashboard and menu copy uses built-in Tagalog translations', () => {
  assert.equal(translateTagalogCopy('Student'), 'Mag-aaral');
  assert.equal(translateTagalogCopy('Choose your next challenge'), 'Piliin ang susunod mong hamon');
  assert.equal(translateTagalogCopy('Your quiz history'), 'Kasaysayan ng mga pagsusulit mo');
  assert.equal(translateTagalogCopy('App language'), 'Wika ng app');
});

test('dynamic interface labels are translated without changing authored content', () => {
  assert.equal(translateTagalogCopy('Level 3 · Scam Spotter'), 'Antas 3 · Tagatukoy ng Scam');
  assert.equal(translateTagalogCopy('Level 1: Cybercrime Foundations'), 'Antas 1: Mga Batayan ng Cybercrime');
  assert.equal(translateTagalogCopy('3 quizzes available'), '3 mga pagsusulit ang available');
  assert.equal(translateTagalogCopy('3 guides in this view'), '3 gabay sa pahinang ito');
  assert.equal(translateTagalogCopy('ROUND 2 OF 5'), 'ROUND 2 SA 5');
  assert.equal(translateTagalogCopy('Learning dashboard · CyberWise'), 'Dashboard sa Pag-aaral · CyberWise');
  assert.equal(translateTagalogCopy('Level cleared! You earned 100 XP. Level 2 is now open.'), 'Nakumpleto ang antas! Nakakuha ka ng 100 XP. Antas 2 ay bukas na.');
  assert.equal(translateTagalogCopy('A published news headline stays as written'), 'A published news headline stays as written');
});

test('browser localization does not request the translation endpoint', async () => {
  const languageScript = await readFile(new URL('../public/language.js', import.meta.url), 'utf8');
  assert.doesNotMatch(languageScript, /fetch\s*\(|\/translate/);
});
