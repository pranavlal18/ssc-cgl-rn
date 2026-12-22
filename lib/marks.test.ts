import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RRB_WRONG_MARK, computeExamScore, formatMarkValue } from './marks.ts';

function q(answer: 0 | 1 | 2 | 3) {
  return {
    q: 'Question',
    options: ['A', 'B', 'C', 'D'] as [string, string, string, string],
    answer,
    explain: '',
  };
}

test('RRB scoring uses the exact -1/3 penalty while displaying -0.33', () => {
  assert.equal(RRB_WRONG_MARK, -1 / 3);
  assert.equal(formatMarkValue(RRB_WRONG_MARK), '-0.33');
  assert.equal(formatMarkValue(-0.5), '-0.5');
  assert.equal(formatMarkValue(1), '1');

  const questions = [q(0), q(0), q(0), q(0)];
  const twoWrong = computeExamScore(questions, [0, 1, 1, null], 1, RRB_WRONG_MARK);
  assert.equal(twoWrong.correct, 1);
  assert.equal(twoWrong.wrong, 2);
  assert.equal(twoWrong.unattempted, 1);
  // 1 - 2/3 = 0.333... -> 0.33 (the old -0.33 literal gave 0.34).
  assert.equal(twoWrong.score, 0.33);

  const threeWrong = computeExamScore(questions, [1, 1, 1, null], 1, RRB_WRONG_MARK);
  assert.equal(threeWrong.score, -1);
});
