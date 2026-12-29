import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { COURSE_LEVELS, COURSE_PASS_PERCENTAGE, COURSE_LEVEL_XP } from '../course-content.js';

const output = join(dirname(fileURLToPath(import.meta.url)), '..', 'android', 'app', 'src', 'main', 'assets', 'course-content.json');
const mobileContent = {
  passPercentage: COURSE_PASS_PERCENTAGE,
  xpPerLevel: COURSE_LEVEL_XP,
  levels: COURSE_LEVELS.map(level => ({
    courseLevel: level.level,
    title: `Level ${level.level}: ${level.title}`,
    description: level.description,
    questions: level.questions.map((question, index) => ({
      questionKey: `course-${level.level}-${index + 1}`,
      questionVersion: 1,
      question: question.question,
      questionTl: question.question_tl,
      choices: {
        A: question.a,
        B: question.b,
        C: question.c,
        D: question.d
      },
      choicesTl: question.choices_tl
    }))
  }))
};

mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, `${JSON.stringify(mobileContent)}\n`, 'utf8');
console.log(`Wrote ${mobileContent.levels.length} offline course levels to ${output}`);
