// Real HTTP integration suite. Run against an isolated test DB, not a production instance.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const enabled = process.env.RUN_LIVE_TESTS === '1';
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:4000';

function client() {
  const jar = new Map();
  return async (path, method = 'GET', body) => {
    const form = body instanceof FormData;
    const r = await fetch(base + '/api' + path, {
      method,
      headers: {
        ...(body && !form ? { 'content-type': 'application/json' } : {}),
        cookie: [...jar].map(([k, v]) => k + '=' + v).join('; '),
      },
      body: body ? (form ? body : JSON.stringify(body)) : undefined,
    });
    for (const c of r.headers.getSetCookie()) {
      const [pair] = c.split(';');
      const i = pair.indexOf('=');
      jar.set(pair.slice(0, i), pair.slice(i + 1));
    }
    const data = await r.json().catch(() => null);
    return { status: r.status, data, jar };
  };
}

function tinyPdf() {
  const stream =
    'BT /F1 12 Tf 72 720 Td (Database normalization reduces redundancy. First normal form requires atomic values. Second normal form eliminates partial dependencies.) Tj ET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((o, i) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const x = Buffer.byteLength(pdf);
  pdf += `xref\n0 6\n0000000000 65535 f \n${offsets
    .slice(1)
    .map((n) => String(n).padStart(10, '0') + ' 00000 n \n')
    .join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`;
  return new Blob([pdf], { type: 'application/pdf' });
}

test(
  'live auth, refresh reuse detection, isolation, PDF, AI, adaptive assessment, plan, reports & deletion',
  { skip: !enabled, timeout: 360000 },
  async () => {
    const a = client();
    const b = client();
    const anon = client();
    const pass = 'TestOnly!' + randomUUID().slice(0, 10);
    const email = () => `test-${randomUUID()}@example.invalid`;
    let accountA = false;
    let accountB = false;

    try {
      assert.equal((await anon('/dashboard')).status, 401);
      assert.equal((await anon('/auth/session')).data.authenticated, false);

      const e1 = email();
      const e2 = email();
      assert.equal(
        (await a('/auth/register', 'POST', { name: 'Integration account A', email: e1, password: pass }))
          .status,
        201
      );
      accountA = true;

      assert.equal(
        (await b('/auth/register', 'POST', { name: 'Integration account B', email: e2, password: pass }))
          .status,
        201
      );
      accountB = true;

      assert.equal((await a('/auth/me')).data.email, e1);
      assert.equal((await a('/dashboard')).data.docs.length, 0);

      // Refresh rotation + reuse detection
      const oldRefresh = a.jar?.get('ds_refresh');
      assert.equal((await a('/auth/refresh', 'POST')).status, 200);

      // Verify reuse detection revokes session when an old token is replayed
      const replayClient = client();
      const loginRes = await replayClient('/auth/login', 'POST', { email: e1, password: pass });
      assert.equal(loginRes.status, 200);
      const staleToken = loginRes.jar.get('ds_refresh');
      assert.equal((await replayClient('/auth/refresh', 'POST')).status, 200); // rotates token
      replayClient.jar?.set('ds_refresh', staleToken); // inject stale rotated token
      // Direct fetch with stale token
      const reuseRes = await fetch(base + '/api/auth/refresh', {
        method: 'POST',
        headers: { cookie: `ds_refresh=${staleToken}` },
      });
      assert.equal(reuseRes.status, 401);

      assert.equal((await anon('/auth/login', 'POST', { email: e1, password: 'incorrect' })).status, 401);

      // Avatar upload test (1x1 PNG)
      const pngBytes = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
        'base64'
      );
      const avForm = new FormData();
      avForm.append('avatar', new Blob([pngBytes], { type: 'image/png' }), 'avatar.png');
      const avRes = await a('/profile/avatar', 'POST', avForm);
      assert.equal(avRes.status, 200);
      assert.equal(avRes.data.hasAvatar, true);

      // PDF upload & cross-user isolation
      const form = new FormData();
      form.append('pdf', tinyPdf(), 'integration.pdf');
      const upload = await a('/documents', 'POST', form);
      assert.equal(upload.status, 201, JSON.stringify(upload.data));
      const id = upload.data._id;

      // Duplicate detection
      const dupForm = new FormData();
      dupForm.append('pdf', tinyPdf(), 'integration-dup.pdf');
      assert.equal((await a('/documents', 'POST', dupForm)).status, 409);

      assert.equal((await b('/documents/' + id)).status, 404);
      assert.equal((await b('/documents/' + id + '/process', 'POST', {})).status, 404);
      assert.equal((await b('/documents')).data.length, 0);
      assert.equal((await a('/documents')).data.length, 1);

      assert.equal(
        (await a('/preferences', 'PATCH', { theme: 'dark', minutes: 30, darkReader: true })).data
          .preferences.minutes,
        30
      );

      if (process.env.RUN_LIVE_AI === '1') {
        const d = await a('/documents/' + id + '/process', 'POST', {});
        assert.equal(d.status, 200, JSON.stringify(d.data));
        assert.equal(d.data.status, 'ready');
        assert.ok(d.data.topics.length);

        const t = await a('/tutor', 'POST', {
          sources: [id],
          question: 'What is the purpose of normalization?',
          mode: 'guided',
        });
        assert.equal(t.status, 200, JSON.stringify(t.data));
        assert.ok(t.data.response.citations.length);
        assert.ok(t.data.response.citations.every((c) => c.documentId === id && c.page === 1));

        // Rename chat + save explanation
        assert.equal((await a('/chats/' + t.data.chatId, 'PATCH', { title: 'DBMS Norm Chat' })).status, 200);
        const saved = await a('/saved-explanations', 'POST', {
          title: 'Normalization Purpose',
          question: 'What is the purpose of normalization?',
          response: t.data.response,
          chatId: t.data.chatId,
          documentId: id,
        });
        assert.equal(saved.status, 201);

        // Adaptive assessment + hint tracking + grading
        const q = await a('/quizzes', 'POST', {
          documentId: id,
          topicId: d.data.topics[0]._id,
          count: 1,
          level: 2,
          adaptive: true,
          format: 'mcq',
        });
        assert.equal(q.status, 201, JSON.stringify(q.data));
        assert.ok(!('answer' in q.data.question));
        assert.equal((await a('/quizzes/' + q.data.id + '/hint', 'POST', {})).status, 200);

        const answer = await a('/quizzes/' + q.data.id + '/answer', 'POST', {
          answer: q.data.question.options[0],
          index: 0,
        });
        assert.equal(answer.status, 200, JSON.stringify(answer.data));
        assert.equal(answer.data.status, 'complete');
        assert.equal(
          (await a('/quizzes/' + q.data.id + '/answer', 'POST', { answer: q.data.question.options[0], index: 0 }))
            .status,
          409
        );

        const m = await a('/mastery');
        assert.equal(m.data.topics.find((tp) => tp.id === d.data.topics[0]._id).count, 1);

        const p = await a('/plan', 'POST', { minutes: 30, goal: 'balanced', days: 7 });
        assert.equal(p.status, 200, JSON.stringify(p.data));
        assert.ok(p.data.tasks.length);
        assert.equal(
          (await a('/plan/tasks/' + p.data.tasks[0]._id, 'PATCH', { done: true })).status,
          200
        );

        const weekly = await a('/reports/weekly');
        assert.equal(weekly.status, 200);
        assert.ok(weekly.data.attemptsCount >= 1);
      }

      assert.equal((await a('/documents/' + id, 'DELETE')).status, 200);
      assert.equal((await a('/documents')).data.length, 0);
      assert.equal((await a('/export')).status, 200);
      assert.equal((await a('/account', 'DELETE', { password: pass, confirm: 'DELETE' })).status, 200);
      accountA = false;
      assert.equal((await a('/dashboard')).status, 401);
    } finally {
      if (accountA) await a('/account', 'DELETE', { password: pass, confirm: 'DELETE' });
      if (accountB) await b('/account', 'DELETE', { password: pass, confirm: 'DELETE' });
    }
  }
);
