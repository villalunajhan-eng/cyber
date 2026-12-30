import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const TAGALOG_CORRECT_VOICEOVERS = [
  {
    key: 'correct-reaction-1',
    text: 'Nice! Correct answer! Hindi puro hula ang galawan mo ngayon na!',
  },
  {
    key: 'correct-reaction-2',
    text: 'Uy, tama! Aba, maibubuga ka rin pala, galingan mo pa!',
  },
  {
    key: 'correct-reaction-3',
    text: 'Ayos! Tama ang sagot mo. May utak ka rin pala. Keep it up!',
  },
];

const VOICEOVER_KEY_PATTERN = /^(?:course-\d+-\d+-(?:correct|incorrect)|correct-reaction-[1-3])$/;
const voiceoverDirectory = join(process.cwd(), 'public', 'audio', 'tagalog');

export function voiceoverKeyForQuestion(level, index, outcome) {
  if (!Number.isSafeInteger(level) || level < 1
    || !Number.isSafeInteger(index) || index < 1
    || !['correct', 'incorrect'].includes(outcome)) {
    throw new Error('Invalid Tagalog voiceover coordinates.');
  }
  return `course-${level}-${index}-${outcome}`;
}

export function isValidTagalogVoiceoverKey(key) {
  return typeof key === 'string' && VOICEOVER_KEY_PATTERN.test(key);
}

export function readTagalogVoiceoverClip(key) {
  if (!isValidTagalogVoiceoverKey(key)) return null;
  const path = join(voiceoverDirectory, `${key}.json`);
  if (!existsSync(path)) return null;
  const clip = JSON.parse(readFileSync(path, 'utf8'));
  if (typeof clip.audio_base64 !== 'string' || !Array.isArray(clip.mouth_cues)) {
    throw new Error(`Tagalog voiceover ${key} is incomplete.`);
  }
  return clip;
}

export function buildTagalogVoiceoverEntries(courseLevels) {
  const incorrectEntries = courseLevels.flatMap(level => level.questions.map((question, index) => {
    const explanation = question.explanation_tl?.trim();
    if (!explanation) throw new Error(`Tagalog explanation missing in course level ${level.level}.`);
    const answer = question.correct;
    return {
      key: voiceoverKeyForQuestion(level.level, index + 1, 'incorrect'),
      text: `Hindi tama. Ang tamang sagot ay titik ${answer}. ${explanation}`,
    };
  }));
  return [...TAGALOG_CORRECT_VOICEOVERS, ...incorrectEntries];
}

