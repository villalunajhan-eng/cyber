import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COURSE_LEVELS } from '../course-content.js';
import {
  buildTagalogVoiceoverEntries,
  isValidTagalogVoiceoverKey,
  readTagalogVoiceoverClip,
  voiceoverKeyForQuestion,
} from '../tagalog-voiceovers.js';

test('each course question produces correct and incorrect Tagalog voiceover scripts', () => {
  const entries = buildTagalogVoiceoverEntries(COURSE_LEVELS);
  assert.equal(entries.length, 110);
  assert.equal(entries[0].key, 'course-1-1-correct');
  assert.match(entries[0].text, /^Tama! /);
  assert.equal(entries[1].key, 'course-1-1-incorrect');
  assert.match(entries[1].text, /^Hindi tama\. Ang tamang sagot ay titik [A-D]\. /);
  assert.equal(entries.at(-1).key, 'course-11-5-incorrect');
});

test('voiceover keys are constrained to course question result variants', () => {
  assert.equal(voiceoverKeyForQuestion(2, 3, 'correct'), 'course-2-3-correct');
  assert.equal(isValidTagalogVoiceoverKey('course-2-3-incorrect'), true);
  assert.equal(isValidTagalogVoiceoverKey('../app'), false);
  assert.equal(readTagalogVoiceoverClip('../app'), null);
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

test('level 1 questions 3 through 5 incorrect feedback use the supplied MP3 clips', () => {
  for (const questionNumber of [3, 4, 5]) {
    const clip = readTagalogVoiceoverClip(`course-1-${questionNumber}-incorrect`);
    assert.equal(clip.audio_mime_type, 'audio/mpeg');
    assert.ok(Buffer.from(clip.audio_base64, 'base64').length > 0);
    assert.ok(clip.mouth_cues.length > 0);
    assert.ok(clip.mouth_cues.every(cue => Number.isFinite(cue.start) && cue.end > cue.start));
  }
});
