import vm from 'node:vm';

const BLOCKED_PATTERNS = [
  /\bprocess\b/i,
  /\brequire\b/i,
  /\bimport\b/i,
  /\beval\b/i,
  /\bFunction\b/,
  /\bchild_process\b/i,
  /\bglobalThis\b/i,
  /\bfetch\b/i,
];

export function evaluateCodeSubmission(userCode, entryFunction, testCases = []) {
  if (typeof userCode !== 'string' || !userCode.trim()) {
    return { executed: false, score: 0, passed: 0, total: testCases.length, feedback: 'Empty code submission.' };
  }
  if (!entryFunction || !/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(entryFunction) || !Array.isArray(testCases) || !testCases.length) {
    return { executed: false, score: null, passed: 0, total: 0, feedback: '' };
  }
  if (BLOCKED_PATTERNS.some((re) => re.test(userCode))) {
    return {
      executed: true,
      score: 0,
      passed: 0,
      total: testCases.length,
      feedback: 'Disallowed runtime identifier detected in submission.',
    };
  }

  const results = [];
  for (const tc of testCases.slice(0, 8)) {
    const context = vm.createContext(Object.create(null), {
      codeGeneration: { strings: false, wasm: false },
    });
    try {
      const argsJson = JSON.stringify(tc.args ?? []);
      const script = new vm.Script(`
        "use strict";
        ${userCode}
        if (typeof ${entryFunction} !== "function") {
          throw new Error("Expected function ${entryFunction} to be defined.");
        }
        JSON.stringify(${entryFunction}(...(${argsJson})));
      `);
      const actualRaw = script.runInContext(context, { timeout: 800 });
      const actual = actualRaw === undefined ? undefined : JSON.parse(actualRaw);
      const expected = tc.expected;
      const ok = JSON.stringify(actual) === JSON.stringify(expected);
      results.push({ ok, input: tc.args, expected, actual });
    } catch (err) {
      results.push({ ok: false, input: tc.args, expected: tc.expected, error: err.message });
    }
  }

  const passed = results.filter((r) => r.ok).length;
  const total = results.length;
  const score = total ? Number((passed / total).toFixed(2)) : 0;
  const summary = results
    .map((r, i) =>
      r.ok
        ? `Case ${i + 1}: Passed`
        : `Case ${i + 1}: Failed (${r.error ? r.error : `expected ${JSON.stringify(r.expected)}, got ${JSON.stringify(r.actual)}`})`
    )
    .join(' | ');

  return {
    executed: true,
    score,
    passed,
    total,
    results,
    feedback: `${passed}/${total} test cases passed. ${summary}`,
  };
}
