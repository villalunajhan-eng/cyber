import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COURSE_LEVELS } from '../course-content.js';

test('every built-in course question has English and Tagalog feedback text', () => {
  const questions = COURSE_LEVELS.flatMap(level => level.questions);
  assert.equal(questions.length, 55);
  for (const question of questions) {
    assert.ok(question.explanation.trim());
    assert.ok(question.explanation_tl.trim());
    assert.notEqual(question.explanation, question.explanation_tl);
  }
});
