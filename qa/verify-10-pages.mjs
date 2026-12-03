import { chromium } from 'playwright-core';
import { mkdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { PDFDocument, StandardFonts } from 'pdf-lib';

const BASE_URL = process.env.QA_BASE_URL || 'http://127.0.0.1:4000';
const CHROME_PATH =
  process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SHOT_DIR = resolve('qa/screenshots');
mkdirSync(SHOT_DIR, { recursive: true });

function contrastAuditFn() {
  function parseColor(str) {
    if (!str) return [0, 0, 0, 0];
    const m = str.match(/[\d.]+/g);
    if (!m) return [0, 0, 0, 0];
    const nums = m.map(Number);
    return nums.length === 3 ? [nums[0], nums[1], nums[2], 1] : [nums[0], nums[1], nums[2], nums[3]];
  }
  function blend(fg, bg) {
    const a = fg[3];
    return [fg[0] * a + bg[0] * (1 - a), fg[1] * a + bg[1] * (1 - a), fg[2] * a + bg[2] * (1 - a), 1];
  }
  function getBg(el) {
    const layers = [];
    let cur = el;
    while (cur) {
      const c = parseColor(getComputedStyle(cur).backgroundColor);
      if (c[3] > 0) layers.push(c);
      if (c[3] >= 0.999) break;
      cur = cur.parentElement;
    }
    let acc = [255, 255, 255, 1];
    for (let i = layers.length - 1; i >= 0; i--) acc = blend(layers[i], acc);
    return acc;
  }
  function lum(rgb) {
    return rgb
      .slice(0, 3)
      .map((v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      })
      .reduce((s, x, i) => s + x * [0.2126, 0.7152, 0.0722][i], 0);
  }
  function ratio(fg, bg) {
    const l1 = lum(fg);
    const l2 = lum(bg);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }

  const els = [
    ...document.querySelectorAll(
      'h1, h2, h3, p, b, strong, label, button, a, th, td, .eyebrow, .small, .tag, .tile, input, select, textarea'
    ),
  ];
  const issues = [];
  let checked = 0;
  let minRatio = 99;
  for (const el of els) {
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) continue;
    const style = getComputedStyle(el);
    if (style.visibility === 'hidden' || style.display === 'none' || Number(style.opacity) === 0) continue;
    const text = (el.innerText || el.value || el.getAttribute('placeholder') || '').trim();
    if (!text) continue;
    const bg = getBg(el);
    const fgRaw = parseColor(style.color);
    const fg = fgRaw[3] < 1 ? blend(fgRaw, bg) : fgRaw;
    const r = ratio(fg, bg);
    const fs = parseFloat(style.fontSize);
    const fw = parseFloat(style.fontWeight) || 400;
    const threshold = fs >= 24 || (fs >= 18.66 && fw >= 700) ? 3.0 : 4.5;
    checked++;
    if (r < minRatio) minRatio = r;
    if (r < threshold) {
      issues.push({
        tag: el.tagName,
        text: text.slice(0, 50),
        ratio: Number(r.toFixed(2)),
        threshold,
        fg: style.color,
        bg: `rgb(${Math.round(bg[0])},${Math.round(bg[1])},${Math.round(bg[2])})`,
      });
    }
  }
  return { checked, minRatio: Number(minRatio.toFixed(2)), issues };
}

async function createAcademicPdf() {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const p1 = pdfDoc.addPage([612, 792]);
  [
    'DBMS Unit 1: Relational Database Normalization',
    'Database normalization is the process of structuring relational tables to reduce redundancy',
    'and eliminate insertion, deletion, and update anomalies.',
    'First Normal Form (1NF) requires every attribute column to contain atomic values.',
    'Second Normal Form (2NF) removes partial dependencies on a composite primary key.',
  ].forEach((line, idx) => p1.drawText(line, { x: 48, y: 730 - idx * 22, size: 11, font }));
  const filePath = resolve('qa/tmp-qa-study.pdf');
  writeFileSync(filePath, await pdfDoc.save());
  return filePath;
}

async function main() {
  const pdfPath = await createAcademicPdf();
  const pngPath = resolve('qa/tmp-avatar.png');
  writeFileSync(
    pngPath,
    Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64'
    )
  );

  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu'],
  });

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();

  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });

  const email = `qa_${randomUUID().slice(0, 8)}@example.invalid`;
  const password = 'QaStrongPass123!';
  const contrastAudit = [];
  const overflowChecks = [];

  async function toggleAndWaitTheme(targetTheme) {
    await page.getByRole('button', { name: 'Switch theme' }).click();
    await page.waitForFunction(
      (t) => document.documentElement.dataset.theme === t,
      targetTheme,
      { timeout: 10000 }
    );
  }

  async function auditPage(name, theme = 'light', saveDesktopShot = true) {
    await page.waitForTimeout(220);
    const finding = await page.evaluate(contrastAuditFn);
    contrastAudit.push({ name, theme, ...finding });
    if (saveDesktopShot) {
      await page.screenshot({ path: resolve(SHOT_DIR, `${name}-${theme}-desktop.png`), fullPage: true });
    }
  }

  try {
    // 1. Landing Page (Light & Dark)
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.waitForSelector('h1');
    await auditPage('01-landing', 'light');
    await toggleAndWaitTheme('dark');
    await auditPage('01-landing', 'dark');
    await toggleAndWaitTheme('light');

    // 2. Authentication Page + Register real account
    await page.goto(`${BASE_URL}/auth`, { waitUntil: 'networkidle' });
    await auditPage('02-auth', 'light');
    await page.getByRole('button', { name: 'Create account' }).click();
    await page.locator('input[autocomplete="name"]').fill('QA Student');
    await page.locator('input[type="email"]').fill(email);
    await page.locator('input[type="password"]').fill(password);
    await page.locator('form button[type="submit"]').click();
    await page.waitForURL('**/dashboard', { timeout: 15000 });

    // 3. Dashboard (empty state first, then revisit after activity)
    await page.waitForSelector('h1');

    // 4. Library: upload PDF & wait for ready
    await page.getByRole('link', { name: 'My materials' }).click();
    await page.waitForURL('**/library');
    await page.locator('input[type="file"]').setInputFiles(pdfPath);
    await page.waitForFunction(
      () => document.body.textContent.includes('ready'),
      null,
      { timeout: 60000 }
    );
    await auditPage('04-library', 'light');

    // Extract document ID from Open link
    const readerHref = await page.getByRole('link', { name: /Read PDF|Open ↗/ }).first().getAttribute('href');
    const docId = readerHref.split('/reader/')[1];

    // 5. Intelligent Document Reader
    await page.goto(`${BASE_URL}/reader/${docId}`, { waitUntil: 'networkidle' });
    await page.waitForSelector('canvas');
    await page.waitForTimeout(400);
    await auditPage('05-reader', 'light');
    await page.getByRole('button', { name: 'Toggle dark reading appearance' }).click();
    await toggleAndWaitTheme('dark');
    await auditPage('05-reader', 'dark');
    await toggleAndWaitTheme('light');

    // 6. AI Tutor (Ask grounded question + save explanation)
    await page.goto(`${BASE_URL}/tutor?doc=${docId}`, { waitUntil: 'networkidle' });
    await page.locator('textarea[aria-label="Question"]').fill('Why is database normalization needed?');
    await page.getByRole('button', { name: /Ask/ }).click();
    await page.waitForSelector('.airesponse', { timeout: 45000 });
    await page.getByRole('button', { name: 'Save explanation' }).click();
    await auditPage('06-tutor', 'light');

    // 7. Adaptive Assessments
    await page.goto(`${BASE_URL}/assessments?doc=${docId}`, { waitUntil: 'networkidle' });
    await page.locator('select').nth(1).selectOption({ index: 1 }); // select first extracted topic
    await page.locator('input[type="number"]').fill('1');
    await page.getByRole('button', { name: /Generate assessment/ }).click();
    await page.waitForSelector('.choice', { timeout: 45000 });
    await page.getByRole('button', { name: /Show hint/ }).click();
    await page.waitForFunction(() => document.body.textContent.includes('Source hint:'), null, { timeout: 10000 });
    await page.locator('.choice').first().click();
    await auditPage('07-assessments', 'light');
    await page.getByRole('button', { name: /Check my answer/ }).click();
    await page.waitForFunction(() => document.body.textContent.includes('Evaluated answer'), null, { timeout: 30000 });

    // 8. Memory Heatmap
    await page.goto(`${BASE_URL}/memory`, { waitUntil: 'networkidle' });
    await page.waitForSelector('.tile');
    await auditPage('08-memory', 'light');

    // 9. Study Planner
    await page.goto(`${BASE_URL}/planner`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /Generate personalized plan|Customize plan/ }).first().click();
    await page.getByRole('button', { name: /Apply & rebuild plan/ }).click();
    await page.waitForSelector('.task', { timeout: 15000 });
    await auditPage('09-planner', 'light');

    // 3b. Revisit populated Dashboard in Light & Dark
    await page.goto(`${BASE_URL}/dashboard`, { waitUntil: 'networkidle' });
    await page.waitForSelector('.metric');
    await auditPage('03-dashboard', 'light');
    await toggleAndWaitTheme('dark');
    await auditPage('03-dashboard', 'dark');
    await toggleAndWaitTheme('light');

    // 10. Settings (Avatar upload, weekly report preview, dark mode screenshot, mobile checks)
    await page.goto(`${BASE_URL}/settings`, { waitUntil: 'networkidle' });
    await page.locator('input[type="file"]').setInputFiles(pngPath);
    await page.waitForFunction(() => document.body.textContent.includes('Profile picture updated'), null, { timeout: 10000 });
    await auditPage('10-settings', 'light');
    await toggleAndWaitTheme('dark');
    await auditPage('10-settings', 'dark');
    await toggleAndWaitTheme('light');

    // Mobile 390px overflow + screenshots across all 10 routes
    await page.setViewportSize({ width: 390, height: 844 });
    const routeChecks = [
      ['01-landing', '/'],
      ['03-dashboard', '/dashboard'],
      ['04-library', '/library'],
      ['05-reader', `/reader/${docId}`],
      ['06-tutor', '/tutor'],
      ['07-assessments', '/assessments'],
      ['08-memory', '/memory'],
      ['09-planner', '/planner'],
      ['10-settings', '/settings'],
    ];
    for (const [name, route] of routeChecks) {
      await page.goto(`${BASE_URL}${route}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(220);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      overflowChecks.push({ viewport: 'mobile-390', name, overflow });
      await page.screenshot({ path: resolve(SHOT_DIR, `${name}-mobile.png`), fullPage: true });
    }

    // Delete QA test account cleanly from Settings -> Privacy & data
    await page.goto(`${BASE_URL}/settings`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Privacy & data' }).click();
    await page.getByRole('button', { name: 'Delete my account' }).click();
    await page.locator('input[autocomplete="current-password"]').fill(password);
    await page.locator('.modal input:not([type="password"])').fill('DELETE');
    await page.getByRole('button', { name: 'Confirm' }).click();
    await page.waitForURL('**/auth', { timeout: 15000 });

    // Mobile screenshot of Auth page after deletion
    await page.waitForTimeout(200);
    const authOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    overflowChecks.push({ viewport: 'mobile-390', name: '02-auth', overflow: authOverflow });
    await page.screenshot({ path: resolve(SHOT_DIR, '02-auth-mobile.png'), fullPage: true });

    const summary = {
      contrastPagesAudited: contrastAudit.length,
      minContrastRatio: Math.min(...contrastAudit.map((x) => x.minRatio)),
      contrastIssues: contrastAudit.filter((x) => x.issues.length > 0),
      overflowIssues: overflowChecks.filter((x) => x.overflow),
      pageErrors,
      consoleErrors,
      live10PageFlow: 'passed',
    };
    writeFileSync(resolve('qa/browser-results.json'), JSON.stringify({ summary, contrastAudit, overflowChecks }, null, 2));
    console.log(JSON.stringify(summary, null, 2));
  } finally {
    try { unlinkSync(pdfPath); } catch {}
    try { unlinkSync(pngPath); } catch {}
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
