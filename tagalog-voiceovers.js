import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const VOICEOVER_KEY_PATTERN = /^course-\d+-\d+-(?:correct|incorrect)$/;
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
  return courseLevels.flatMap(level => level.questions.flatMap((question, index) => {
    const explanation = question.explanation_tl?.trim();
    if (!explanation) throw new Error(`Tagalog explanation missing in course level ${level.level}.`);
    const answer = question.correct;
    return [
      {
        key: voiceoverKeyForQuestion(level.level, index + 1, 'correct'),
        text: `Tama! ${explanation}`,
      },
      {
        key: voiceoverKeyForQuestion(level.level, index + 1, 'incorrect'),
        text: `Hindi tama. Ang tamang sagot ay titik ${answer}. ${explanation}`,
      },
    ];
  }));
}

