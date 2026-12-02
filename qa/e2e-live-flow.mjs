import { chromium } from 'playwright-core';
import { writeFileSync, unlinkSync } from 'node:fs';
import { resolve } from 'node:path';
import { PDFDocument, StandardFonts } from 'pdf-lib';

const BASE_URL = process.env.QA_BASE_URL || 'http://127.0.0.1:4000';
const CHROME_PATH =
  process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function createTempPdf(filename, lines) {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const page = pdfDoc.addPage([612, 792]);
  let y = 740;
  for (const line of lines) {
    page.drawText(line, { x: 45, y, size: 11, font });
    y -= 20;
  }
  const fullPath = resolve('qa', filename);
  writeFileSync(fullPath, await pdfDoc.save());
  return fullPath;
}

async function main() {
  const sylPath = await createTempPdf('tmp-syllabus.pdf', [
    'Computer Science DBMS Syllabus',
    'Unit 01: Relational Database Design',
    'Chapter 1: Normalization',
    'Topics covered: Database Normalization, First Normal Form, Update Anomalies.',
  ]);
  const notesPath = await createTempPdf('tmp-notes.pdf', [
    'DBMS Lecture Notes - Database Normalization',
    'Database normalization organizes relational tables to reduce redundancy and prevent update anomalies.',
    'When a department phone number is repeated across student rows, updating only one row creates conflicting numbers.',
    'First Normal Form (1NF) requires atomic values in every cell with no repeating groups.',
  ]);

  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu'],
  });

  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();

  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e)));

  const email = `browser_e2e_${Date.now()}@doubtsetu.test`;

  try {
    // 1. Register via UI
    await page.goto(`${BASE_URL}/auth`, { waitUntil: 'networkidle' });
    await page.getByRole('tab', { name: 'Register' }).click();
    await page.locator('#auth-name').fill('Browser E2E Student');
    await page.locator('#auth-email').fill(email);
    await page.locator('#auth-password').fill('SecurePass123!');
    await page.locator('form button[type="submit"]').click();
    await page.waitForURL('**/dashboard', { timeout: 15000 });

    // 2. Navigate to Study Library & Upload Syllabus PDF + Notes PDF
    await page.getByRole('link', { name: 'Study Library' }).click();
    await page.waitForURL('**/library');

    await page.locator('#lib-subject').fill('DBMS');
    await page.locator('#lib-kind').selectOption('syllabus');
    await page.locator('#lib-pdf').setInputFiles(sylPath);
    await page.getByRole('button', { name: 'Upload & Process PDF' }).click();

    await page.waitForFunction(
      () => document.body.innerText.includes('Status: ready'),
      null,
      { timeout: 60000 }
    );

    await page.locator('#lib-subject').fill('DBMS');
    await page.locator('#lib-kind').selectOption('notes');
    await page.locator('#lib-pdf').setInputFiles(notesPath);
    await page.getByRole('button', { name: 'Upload & Process PDF' }).click();

    await page.waitForFunction(
      () => (document.body.innerText.match(/Status: ready/g) || []).length >= 2,
      null,
      { timeout: 60000 }
    );

    // Verify syllabus topics rendered on library page
    const libText = await page.locator('body').innerText();
    if (!/Normalization|First Normal Form/i.test(libText)) {
      throw new Error('Extracted syllabus topics not displayed in Library');
    }

    // 3. Open Study Room from Library topic
    await page.getByRole('button', { name: 'Study ↗' }).first().click();
    await page.waitForURL('**/study');

    // Ask grounded question
    await page
      .locator('#study-question')
      .fill('Why does repeating a department phone number cause update anomalies?');
    await page.getByRole('button', { name: 'Start guided session' }).click();

    await page.waitForSelector('#study-attempt', { timeout: 30000 });

    // Click citation -> verify PdfSourceViewer opens & renders PDF canvas!
    await page.getByRole('button', { name: /Read source · Page/ }).first().click();
    await page.waitForSelector('canvas', { timeout: 15000 });

    // Advance Stage 0 -> 1 -> 2
    await page
      .locator('#study-attempt')
      .fill('Updating only one row leaves older phone numbers in the remaining rows.');
    await page.getByRole('button', { name: /Continue to explanation/ }).click();
    await page.waitForFunction(
      () => document.body.textContent.includes('Step 2 · Explanation'),
      null,
      { timeout: 45000 }
    );

    await page
      .locator('#study-attempt')
      .fill('Separating department into its own table with a foreign key prevents duplication.');
    await page.getByRole('button', { name: /Reveal final answer/ }).click();
    try {
      await page.waitForFunction(
        () => document.body.innerText.includes('Guided reasoning complete'),
        null,
        { timeout: 45000 }
      );
    } catch (err) {
      const statusTxt = await page.locator('.status').allInnerTexts().catch(() => []);
      console.error('STAGE2_DEBUG_STATUS:', statusTxt);
      console.error('STAGE2_DEBUG_BODY:', (await page.locator('main').innerText()).slice(0, 600));
      throw err;
    }

    // 4. Active Recall flow
    await page.getByRole('link', { name: /Start active recall/ }).click();
    await page.waitForURL('**/recall');
    await page.getByRole('button', { name: 'Generate recall questions' }).click();
    await page.waitForSelector('input[name="q0"]', { timeout: 30000 });

    const qCount = await page.locator('section.frame').count();
    for (let i = 0; i < qCount; i++) {
      await page.locator(`input[name="q${i}"][value="0"]`).check();
    }
    await page.getByRole('button', { name: 'Submit assessment' }).click();
    await page.waitForFunction(
      () => document.body.textContent.includes('Assessment complete'),
      null,
      { timeout: 25000 }
    );

    // 5. Memory Heatmap & Personalized Planner
    await page.getByRole('link', { name: /View memory map/ }).click();
    await page.waitForURL('**/memory');
    await page.waitForSelector('.matrix .cell', { timeout: 15000 });

    // 6. Settings persistence + sign out
    await page.getByRole('link', { name: 'Profile & Settings' }).click();
    await page.waitForURL('**/settings');
    await page.locator('#pref-name').fill('Browser E2E Updated');
    await page.getByRole('button', { name: 'Save preferences' }).click();
    await page.waitForFunction(
      () => document.body.innerText.includes('Preferences saved'),
      null,
      { timeout: 10000 }
    );

    // Delete uploaded documents so Atlas stays clean before signing out
    await page.getByRole('link', { name: 'Study Library' }).click();
    await page.waitForURL('**/library');
    while ((await page.getByRole('button', { name: 'Delete' }).count()) > 0) {
      await page.getByRole('button', { name: 'Delete' }).first().click();
      await page.getByRole('button', { name: 'Confirm delete' }).click();
      await page.waitForTimeout(400);
    }

    if (pageErrors.length) {
      throw new Error('Browser page errors: ' + pageErrors.join('; '));
    }
    console.log(JSON.stringify({ live_browser_e2e: 'passed', email }, null, 2));
  } finally {
    try { unlinkSync(sylPath); } catch {}
    try { unlinkSync(notesPath); } catch {}
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
