import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const viewsScript = await readFile(new URL('../public/website-views.js', import.meta.url), 'utf8');
const viewContext = vm.createContext({});
vm.runInContext(viewsScript, viewContext, { filename: 'public/website-views.js' });

const result = (overrides = {}) => ({
  quiz: { id: 1, title: 'Course level 1', course_level: 1 },
  total: 5,
  correct: 5,
  percentage: 100,
  pass_percentage: 80,
  newly_completed: true,
  xp_earned: 100,
  unlocked_level: 2,
  total_levels: 11,
  ...overrides,
});

test('confetti marker is limited to a newly cleared course level', () => {
  const render = viewContext.CyberWiseViews.quizResult;
  assert.match(render(result()), /course-result-notice is-cleared is-newly-completed/);
  assert.doesNotMatch(render(result({ newly_completed: false })), /is-newly-completed/);
  assert.doesNotMatch(render(result({
    quiz: { id: 2, title: 'Practice', course_level: null },
    newly_completed: true,
  })), /is-newly-completed/);
  assert.doesNotMatch(render(result({ percentage: 60 })), /is-newly-completed/);
});
