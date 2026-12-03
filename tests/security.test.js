import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateCodeSubmission } from '../server/sandbox.js';

test('programming sandbox runs valid deterministic test cases safely', () => {
  const res = evaluateCodeSubmission(
    'function add(a, b) { return a + b; }',
    'add',
    [
      { args: [2, 3], expected: 5 },
      { args: [-1, 4], expected: 3 },
    ]
  );
  assert.equal(res.executed, true);
  assert.equal(res.score, 1);
  assert.equal(res.passed, 2);
});

test('programming sandbox handles failing tests and blocks dangerous identifiers', () => {
  const failRes = evaluateCodeSubmission(
    'function add(a, b) { return a * b; }',
    'add',
    [{ args: [2, 3], expected: 5 }]
  );
  assert.equal(failRes.score, 0);

  const blocked = evaluateCodeSubmission(
    'function add() { return process.env; }',
    'add',
    [{ args: [], expected: 1 }]
  );
  assert.equal(blocked.score, 0);
  assert.match(blocked.feedback, /Disallowed/);
});

test('programming sandbox terminates infinite loops via VM timeout', () => {
  const res = evaluateCodeSubmission(
    'function loop(x) { while(true) {} return x; }',
    'loop',
    [{ args: [1], expected: 1 }]
  );
  assert.equal(res.executed, true);
  assert.equal(res.score, 0);
});
