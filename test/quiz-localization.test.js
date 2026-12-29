import assert from 'node:assert/strict';
import { test } from 'node:test';
import { localizeQuizQuestions } from '../quiz-localization.js';

const question = {
  id: 12,
  question: 'Which description is correct?',
  a: 'The first choice.',
  b: 'The second choice.',
  c: 'The third choice.',
  d: 'The fourth choice.',
  correct: 'B',
};

test('English quiz questions are returned without translation', async () => {
  const questions = [question];
  const result = await localizeQuizQuestions(questions, 'en');
  assert.equal(result, questions);
});

test('Tagalog quiz questions and choices use the selected language', async () => {
  const result = await localizeQuizQuestions([question], 'tl', async texts =>
    texts.map(text => `TL: ${text}`));

  assert.deepEqual(result[0], {
    ...question,
    question: 'TL: Which description is correct?',
    a: 'TL: The first choice.',
    b: 'TL: The second choice.',
    c: 'TL: The third choice.',
    d: 'TL: The fourth choice.',
  });
  assert.equal(result[0].correct, 'B');
});

test('incomplete Tagalog translations fail instead of returning English questions', async () => {
  await assert.rejects(
    localizeQuizQuestions([question], 'tl', async () => ['Tanong']),
    /incomplete question text/,
  );
});
