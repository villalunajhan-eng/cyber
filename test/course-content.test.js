import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COURSE_LEVELS } from '../course-content.js';

test('every built-in course question has English and Tagalog question, choice, and feedback text', () => {
  const questions = COURSE_LEVELS.flatMap(level => level.questions);
  assert.equal(questions.length, 55);
  for (const question of questions) {
    assert.ok(question.explanation.trim());
    assert.ok(question.explanation_tl.trim());
    assert.notEqual(question.explanation, question.explanation_tl);
    assert.ok(question.question_tl.trim());
    assert.notEqual(question.question, question.question_tl);
    assert.deepEqual(Object.keys(question.choices_tl), ['A', 'B', 'C', 'D']);
    for (const key of ['A', 'B', 'C', 'D']) {
      assert.ok(question.choices_tl[key].trim());
    }
  }
});
