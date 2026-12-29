const QUESTION_TEXT_FIELDS = ['question', 'a', 'b', 'c', 'd'];

export async function localizeQuizQuestions(questions, language, translate) {
  if (language !== 'tl') return questions;
  if (typeof translate !== 'function') throw new Error('Tagalog quiz translation is unavailable.');

  const sourceTexts = questions.flatMap(question => QUESTION_TEXT_FIELDS.map(field => question[field]));
  const translatedTexts = await translate(sourceTexts);
  if (!Array.isArray(translatedTexts) || translatedTexts.length !== sourceTexts.length
    || translatedTexts.some(text => typeof text !== 'string' || !text.trim())) {
    throw new Error('Tagalog quiz translation returned incomplete question text.');
  }

  return questions.map((question, questionIndex) => ({
    ...question,
    question: translatedTexts[questionIndex * QUESTION_TEXT_FIELDS.length],
    a: translatedTexts[questionIndex * QUESTION_TEXT_FIELDS.length + 1],
    b: translatedTexts[questionIndex * QUESTION_TEXT_FIELDS.length + 2],
    c: translatedTexts[questionIndex * QUESTION_TEXT_FIELDS.length + 3],
    d: translatedTexts[questionIndex * QUESTION_TEXT_FIELDS.length + 4],
  }));
}
