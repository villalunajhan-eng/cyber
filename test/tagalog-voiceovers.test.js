import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { COURSE_LEVELS } from '../course-content.js';
import {
  buildTagalogVoiceoverEntries,
  isValidTagalogVoiceoverKey,
  readTagalogVoiceoverClip,
  TAGALOG_CORRECT_VOICEOVERS,
  voiceoverKeyForQuestion,
} from '../tagalog-voiceovers.js';

test('each course question has an incorrect script and correct answers share three voiceover scripts', () => {
  const entries = buildTagalogVoiceoverEntries(COURSE_LEVELS);
  assert.equal(entries.length, 58);
  assert.deepEqual(entries.slice(0, 3), TAGALOG_CORRECT_VOICEOVERS);
  assert.equal(entries[3].key, 'course-1-1-incorrect');
  assert.match(entries[3].text, /^Hindi tama\. Ang tamang sagot ay titik [A-D]\. /);
  assert.equal(entries.at(-1).key, 'course-11-5-incorrect');
});

test('voiceover keys are constrained to course question result variants', () => {
  assert.equal(voiceoverKeyForQuestion(2, 3, 'correct'), 'course-2-3-correct');
  assert.equal(isValidTagalogVoiceoverKey('course-2-3-incorrect'), true);
  assert.ok(TAGALOG_CORRECT_VOICEOVERS.every(({ key }) => isValidTagalogVoiceoverKey(key)));
  assert.equal(isValidTagalogVoiceoverKey('../app'), false);
  assert.equal(readTagalogVoiceoverClip('../app'), null);
});

test('shared Tagalog correct-answer voiceovers load as timed MP3 clips', () => {
  for (const { key } of TAGALOG_CORRECT_VOICEOVERS) {
    const clip = readTagalogVoiceoverClip(key);
    assert.equal(clip.audio_mime_type, 'audio/mpeg');
    assert.ok(Buffer.from(clip.audio_base64, 'base64').length > 0);
    assert.ok(clip.mouth_cues.length > 0);
    assert.ok(clip.mouth_cues.every(cue => Number.isFinite(cue.start) && cue.end > cue.start));
  }
});

test('level 1 question 1 incorrect feedback uses the provided MP3 with lip-sync cues', () => {
  const clip = readTagalogVoiceoverClip('course-1-1-incorrect');
  assert.equal(clip.audio_mime_type, 'audio/mpeg');
  assert.ok(Buffer.from(clip.audio_base64, 'base64').length > 0);
  assert.ok(clip.mouth_cues.length > 0);
});

test('level 1 question 2 incorrect feedback uses the provided MP3 with lip-sync cues', () => {
  const clip = readTagalogVoiceoverClip('course-1-2-incorrect');
  assert.equal(clip.audio_mime_type, 'audio/mpeg');
  assert.ok(Buffer.from(clip.audio_base64, 'base64').length > 0);
  assert.ok(clip.mouth_cues.length > 0);
  assert.ok(clip.mouth_cues.every(cue => Number.isFinite(cue.start) && cue.end > cue.start));
});

test('level 2 question 1 incorrect feedback uses the supplied MP3 with lip-sync cues', () => {
  const clip = readTagalogVoiceoverClip('course-2-1-incorrect');
  assert.equal(clip.audio_mime_type, 'audio/mpeg');
  assert.ok(Buffer.from(clip.audio_base64, 'base64').length > 200_000);
  assert.ok(clip.mouth_cues.length > 0);
  assert.ok(clip.mouth_cues.every(cue => Number.isFinite(cue.start)
    && Number.isFinite(cue.end) && cue.start >= 0 && cue.end > cue.start));
  assert.ok(clip.mouth_cues.at(-1).end > 17);
});

test('level 2 question 1 incorrect subtitle matches its Tagalog voiceover', async () => {
  const coachScript = await readFile(new URL('../public/quiz-coach.js', import.meta.url), 'utf8');
  assert.ok(coachScript.includes(
    "'course-2-1': 'Gago! Text message na nga ang clue. Hindi mo pa nahuli? Nagbabasa ka ba o nag-scroll lang? Ang tamang sagot ay titik B. Ang smishing ay phishing sa text. Nililinlang ng phishing ang tao para magbahagi ng impormasyon o kumilos nang hindi ligtas.'",
  ));
});

test('level 2 question 2 incorrect feedback uses the supplied MP3 and matching subtitle', async () => {
  const clip = readTagalogVoiceoverClip('course-2-2-incorrect');
  assert.equal(clip.audio_mime_type, 'audio/mpeg');
  assert.ok(Buffer.from(clip.audio_base64, 'base64').length > 200_000);
  assert.ok(clip.mouth_cues.length > 0);
  assert.ok(clip.mouth_cues.every(cue => Number.isFinite(cue.start)
    && Number.isFinite(cue.end) && cue.start >= 0 && cue.end > cue.start));
  assert.ok(clip.mouth_cues.at(-1).end > 13);

  const coachScript = await readFile(new URL('../public/quiz-coach.js', import.meta.url), 'utf8');
  assert.ok(coachScript.includes(
    "'course-2-2': 'Virus at worm, pinagpalit mo? Ano yan? Magpinsan kaya, pareho lang? Ang tamang sagot ay titik B. Kumakabit ang virus sa file. Kumakalat ang worm sa mga system nang walang host file.'",
  ));
});

test('level 2 question 3 incorrect feedback uses the supplied MP3 and matching subtitle', async () => {
  const clip = readTagalogVoiceoverClip('course-2-3-incorrect');
  assert.equal(clip.audio_mime_type, 'audio/mpeg');
  assert.ok(Buffer.from(clip.audio_base64, 'base64').length > 200_000);
  assert.ok(clip.mouth_cues.length > 0);
  assert.ok(clip.mouth_cues.every(cue => Number.isFinite(cue.start)
    && Number.isFinite(cue.end) && cue.start >= 0 && cue.end > cue.start));
  assert.ok(clip.mouth_cues.at(-1).end > 13);

  const coachScript = await readFile(new URL('../public/quiz-coach.js', import.meta.url), 'utf8');
  assert.ok(coachScript.includes(
    "'course-2-3': 'Putek! Parang malware na rin ang takbo ng pag-iisip mo! Ang tamang sagot ay titik A. Nagpapanggap na lehitimong software ang Trojan. Lihim namang sumusubaybay o nangongolekta ng datos ang spyware.'",
  ));
});

test('level 2 question 4 incorrect feedback uses the supplied MP3 and matching subtitle', async () => {
  const clip = readTagalogVoiceoverClip('course-2-4-incorrect');
  assert.equal(clip.audio_mime_type, 'audio/mpeg');
  assert.ok(Buffer.from(clip.audio_base64, 'base64').length > 200_000);
  assert.ok(clip.mouth_cues.length > 0);
  assert.ok(clip.mouth_cues.every(cue => Number.isFinite(cue.start)
    && Number.isFinite(cue.end) && cue.start >= 0 && cue.end > cue.start));
  assert.ok(clip.mouth_cues.at(-1).end > 14);

  const coachScript = await readFile(new URL('../public/quiz-coach.js', import.meta.url), 'utf8');
  assert.ok(coachScript.includes(
    "'course-2-4': 'Shit! Mas mabilis pa yata mag-isip ang calculator kaysa sa’yo! Ang tamang sagot ay titik B. Hindi garantiya ng pagbawi ang pagbabayad sa ransomware. Panatilihin ang ebidensiya at sundin ang ligtas na plano.'",
  ));
});

test('level 2 question 5 incorrect feedback uses the supplied MP3 and matching subtitle', async () => {
  const clip = readTagalogVoiceoverClip('course-2-5-incorrect');
  assert.equal(clip.audio_mime_type, 'audio/mpeg');
  assert.ok(Buffer.from(clip.audio_base64, 'base64').length > 200_000);
  assert.ok(clip.mouth_cues.length > 0);
  assert.ok(clip.mouth_cues.every(cue => Number.isFinite(cue.start)
    && Number.isFinite(cue.end) && cue.start >= 0 && cue.end > cue.start));
  assert.ok(clip.mouth_cues.at(-1).end > 11);

  const coachScript = await readFile(new URL('../public/quiz-coach.js', import.meta.url), 'utf8');
  assert.ok(coachScript.includes(
    "'course-2-5': 'Gago! Pati scammer, mapapailing sa sagot mo! Ang tamang sagot ay titik C. Suriin ang delivery alert sa official na app o site. Huwag ibigay ang OTP.'",
  ));
});

test('level 1 questions 3 through 5 incorrect feedback use the supplied MP3 clips', () => {
  for (const questionNumber of [3, 4, 5]) {
    const clip = readTagalogVoiceoverClip(`course-1-${questionNumber}-incorrect`);
    assert.equal(clip.audio_mime_type, 'audio/mpeg');
    assert.ok(Buffer.from(clip.audio_base64, 'base64').length > 0);
    assert.ok(clip.mouth_cues.length > 0);
    assert.ok(clip.mouth_cues.every(cue => Number.isFinite(cue.start) && cue.end > cue.start));
  }
});
