import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { getEnv } from '../src/config/env.js';
import { Document } from '../src/models/Document.js';
import { DocumentFile } from '../src/models/DocumentFile.js';
import { Mastery } from '../src/models/Mastery.js';
import { PlannerTask } from '../src/models/PlannerTask.js';
import { Recall } from '../src/models/Recall.js';
import { Session } from '../src/models/Session.js';
import { Token } from '../src/models/Token.js';
import { User } from '../src/models/User.js';

async function buildSamplePdf(linesPerPage) {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  for (const lines of linesPerPage) {
    const page = pdfDoc.addPage([612, 792]);
    let y = 740;
    for (const line of lines) {
      page.drawText(line, { x: 45, y, size: 11, font });
      y -= 20;
    }
  }
  return Buffer.from(await pdfDoc.save());
}

function cookieHeader(res) {
  const raw = res.headers.getSetCookie?.() || [];
  return raw.map((c) => c.split(';')[0]).join('; ');
}

test('Full DoubtSetu E2E API integration with real MongoDB Atlas, PDFs & Gemini 3.1 Flash Lite', async (t) => {
  const env = getEnv();
  if (!env.geminiApiKey || !env.mongodbUri.startsWith('mongodb')) {
    t.skip('Requires configured MONGODB_URI and GEMINI_API_KEY');
    return;
  }

  await connectDB(env.mongodbUri);
  const app = createApp();
  const server = app.listen(0);
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}/api`;

  const testEmail1 = `e2e_${Date.now()}@doubtsetu.test`;
  const testEmail2 = `e2e_other_${Date.now()}@doubtsetu.test`;
  let user1Id = null;
  let user2Id = null;

  try {
    // 1. Health check
    const healthRes = await fetch(`${base}/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.ok, true);
    assert.equal(health.db, true);

    // 2. Unauthorized check
    const unauthRes = await fetch(`${base}/documents`);
    assert.equal(unauthRes.status, 401);

    // 3. Register User 1 & User 2
    const reg1 = await fetch(`${base}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Integration Tester', email: testEmail1, password: 'Password123!' }),
    });
    assert.equal(reg1.status, 201);
    const cookie1 = cookieHeader(reg1);
    assert.ok(cookie1.includes('ds_session='));
    const u1 = await reg1.json();
    user1Id = u1.id;

    const reg2 = await fetch(`${base}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Other User', email: testEmail2, password: 'Password123!' }),
    });
    assert.equal(reg2.status, 201);
    const cookie2 = cookieHeader(reg2);
    const u2 = await reg2.json();
    user2Id = u2.id;

    // 4. Upload real Syllabus PDF
    const syllabusPdf = await buildSamplePdf([
      [
        'Database Management Systems Syllabus',
        'Unit 01: Relational Design',
        'Chapter 1: Functional Dependencies and Normal Forms',
        'Topics covered: Database Normalization, First Normal Form, Second Normal Form, Indexing.',
      ],
    ]);

    const fdSyllabus = new FormData();
    fdSyllabus.append('subject', 'DBMS');
    fdSyllabus.append('kind', 'syllabus');
    fdSyllabus.append('pdf', new Blob([syllabusPdf], { type: 'application/pdf' }), 'DBMS_Syllabus.pdf');

    const upSylRes = await fetch(`${base}/documents`, {
      method: 'POST',
      headers: { Cookie: cookie1 },
      body: fdSyllabus,
    });
    assert.equal(upSylRes.status, 202);
    const upSyl = await upSylRes.json();
    const sylId = upSyl.id || upSyl._id;

    // Poll syllabus status until ready
    let sylStatus;
    for (let i = 0; i < 60; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      const stRes = await fetch(`${base}/documents/${sylId}/status`, { headers: { Cookie: cookie1 } });
      assert.equal(stRes.status, 200);
      sylStatus = await stRes.json();
      if (sylStatus.status === 'ready' || sylStatus.status === 'failed') break;
    }
    assert.equal(sylStatus.status, 'ready', `Syllabus failed (${sylStatus.progress?.stage}): ${sylStatus.error || sylStatus.progress?.message}`);
    assert.ok(sylStatus.topics.length >= 1, 'Expected extracted syllabus topics');

    const chosenTopic =
      sylStatus.topics.find((x) => /normal/i.test(x.name))?.name || sylStatus.topics[0].name;

    // 5. Upload real Study Notes PDF
    const notesPdf = await buildSamplePdf([
      [
        'DBMS Lecture Notes - Relational Normalization',
        'Database normalization is the systematic process of structuring relational tables to reduce data redundancy and prevent insertion, deletion, and update anomalies.',
        'When a department phone number is duplicated across multiple student rows, changing only one row causes an update anomaly and leaves conflicting values.',
      ],
      [
        'Normal Forms Summary',
        'First Normal Form (1NF) requires every column to contain atomic, indivisible values without repeating groups.',
        'Second Normal Form (2NF) removes partial dependencies on a composite primary key by separating attributes into dedicated tables linked by foreign keys.',
      ],
    ]);

    const fdNotes = new FormData();
    fdNotes.append('subject', 'DBMS');
    fdNotes.append('kind', 'notes');
    fdNotes.append('pdf', new Blob([notesPdf], { type: 'application/pdf' }), 'DBMS_Notes.pdf');

    const upNotesRes = await fetch(`${base}/documents`, {
      method: 'POST',
      headers: { Cookie: cookie1 },
      body: fdNotes,
    });
    assert.equal(upNotesRes.status, 202);
    const upNotes = await upNotesRes.json();
    const notesId = upNotes.id || upNotes._id;

    let notesStatus;
    for (let i = 0; i < 60; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      const stRes = await fetch(`${base}/documents/${notesId}/status`, { headers: { Cookie: cookie1 } });
      notesStatus = await stRes.json();
      if (notesStatus.status === 'ready' || notesStatus.status === 'failed') break;
    }
    assert.equal(notesStatus.status, 'ready', `Notes failed (${notesStatus.progress?.stage}): ${notesStatus.error || notesStatus.progress?.message}`);
    assert.equal(notesStatus.pageCount, 2);

    // Verify user isolation: User 2 cannot access User 1's document page or file
    const isoRes = await fetch(`${base}/documents/${notesId}/pages/1`, {
      headers: { Cookie: cookie2 },
    });
    assert.equal(isoRes.status, 404);

    // Verify User 1 can fetch original PDF file stream and page text
    const fileRes = await fetch(`${base}/documents/${notesId}/file`, { headers: { Cookie: cookie1 } });
    assert.equal(fileRes.status, 200);
    assert.equal(fileRes.headers.get('content-type'), 'application/pdf');

    // 6. Out-of-syllabus question rejection
    const outRes = await fetch(`${base}/study`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie1 },
      body: JSON.stringify({
        subject: 'DBMS',
        topic: chosenTopic,
        question: 'Explain Hawking radiation evaporation in black holes.',
      }),
    });
    assert.equal(outRes.status, 422);

    // 7. Source-grounded Socratic Doubt (Stage 0 -> 1 -> 2)
    const studyRes = await fetch(`${base}/study`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie1 },
      body: JSON.stringify({
        subject: 'DBMS',
        topic: chosenTopic,
        question: 'Why does duplicating a department phone number across student rows cause problems?',
      }),
    });
    assert.equal(studyRes.status, 201);
    const session0 = await studyRes.json();
    assert.equal(session0.stage, 0);
    assert.ok(session0.entries[0].citations.length >= 1);

    // Verify cited page endpoint works
    const cite = session0.entries[0].citations[0];
    const pageRes = await fetch(`${base}/documents/${cite.documentId}/pages/${cite.page}`, {
      headers: { Cookie: cookie1 },
    });
    assert.equal(pageRes.status, 200);

    // Short attempt rejected
    const badAdv = await fetch(`${base}/study/${session0._id}/advance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie1 },
      body: JSON.stringify({ attempt: 'abc' }),
    });
    assert.equal(badAdv.status, 400);

    // Valid Stage 0 -> 1
    const adv1Res = await fetch(`${base}/study/${session0._id}/advance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie1 },
      body: JSON.stringify({
        attempt: 'If only one student row is updated, the remaining rows keep the old phone number and conflict.',
      }),
    });
    assert.equal(adv1Res.status, 200);
    const session1 = await adv1Res.json();
    assert.equal(session1.stage, 1);
    assert.ok(session1.entries[1].attemptFeedback.length > 0);

    // Valid Stage 1 -> 2
    const adv2Res = await fetch(`${base}/study/${session0._id}/advance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie1 },
      body: JSON.stringify({
        attempt: 'Storing department details once and linking with a foreign key prevents update anomalies.',
      }),
    });
    assert.equal(adv2Res.status, 200);
    const session2 = await adv2Res.json();
    assert.equal(session2.stage, 2);

    // 8. Active Recall generation + submission + idempotency + mastery update
    const recallRes = await fetch(`${base}/recall`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie1 },
      body: JSON.stringify({ subject: 'DBMS', topic: chosenTopic, sessionId: session0._id }),
    });
    assert.equal(recallRes.status, 201);
    const recallData = await recallRes.json();
    assert.ok(recallData.questions.length >= 3);
    assert.equal(recallData.questions[0].correct, undefined); // Must not leak answer before submit

    const answers = recallData.questions.map(() => 0);
    const subRes = await fetch(`${base}/recall/${recallData.id}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie1 },
      body: JSON.stringify({ answers }),
    });
    assert.equal(subRes.status, 200);
    const subData = await subRes.json();
    assert.ok(Number.isFinite(subData.accuracy));
    assert.ok(Number.isFinite(subData.mastery.score));

    // Duplicate submit returns cached idempotent result
    const dupRes = await fetch(`${base}/recall/${recallData.id}/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie1 },
      body: JSON.stringify({ answers }),
    });
    assert.equal(dupRes.status, 200);
    const dupData = await dupRes.json();
    assert.equal(dupData.accuracy, subData.accuracy);

    // 9. Mastery & Planner endpoints
    const masteryRes = await fetch(`${base}/mastery`, { headers: { Cookie: cookie1 } });
    assert.equal(masteryRes.status, 200);
    const masteryRows = await masteryRes.json();
    assert.equal(masteryRows.length, 1);

    const plannerRes = await fetch(`${base}/planner`, { headers: { Cookie: cookie1 } });
    assert.equal(plannerRes.status, 200);
    const planner = await plannerRes.json();
    assert.ok(planner.analytics.sessionsCount >= 1);

    // 10. Logout & revocation
    const logoutRes = await fetch(`${base}/auth/logout`, {
      method: 'POST',
      headers: { Cookie: cookie1 },
    });
    assert.equal(logoutRes.status, 200);

    const afterLogout = await fetch(`${base}/auth/me`, { headers: { Cookie: cookie1 } });
    assert.equal(afterLogout.status, 401);
  } finally {
    // Clean up test records in Atlas
    const ids = [user1Id, user2Id].filter(Boolean);
    if (ids.length) {
      await Promise.all([
        Document.deleteMany({ owner: { $in: ids } }),
        DocumentFile.deleteMany({ owner: { $in: ids } }),
        Session.deleteMany({ owner: { $in: ids } }),
        Recall.deleteMany({ owner: { $in: ids } }),
        Mastery.deleteMany({ owner: { $in: ids } }),
        PlannerTask.deleteMany({ owner: { $in: ids } }),
        Token.deleteMany({ owner: { $in: ids } }),
        User.deleteMany({ _id: { $in: ids } }),
      ]);
    }
    server.close();
    await disconnectDB();
  }
});
