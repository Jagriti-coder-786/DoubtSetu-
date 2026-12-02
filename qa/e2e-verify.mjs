import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const BASE_URL = process.env.QA_BASE_URL || 'http://127.0.0.1:4000';
const CHROME_PATH =
  process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT_DIR = resolve('qa/screenshots');
mkdirSync(OUT_DIR, { recursive: true });

function runContrastAudit() {
  function parseColor(str) {
    if (!str) return [0, 0, 0, 0];
    const m = str.match(/[\d.]+/g);
    if (!m) return [0, 0, 0, 0];
    const nums = m.map(Number);
    if (nums.length === 3) return [nums[0], nums[1], nums[2], 1];
    return [nums[0], nums[1], nums[2], nums[3]];
  }
  function blend(fg, bg) {
    const a = fg[3];
    return [
      fg[0] * a + bg[0] * (1 - a),
      fg[1] * a + bg[1] * (1 - a),
      fg[2] * a + bg[2] * (1 - a),
      1,
    ];
  }
  function getEffectiveBg(el) {
    const layers = [];
    let cur = el;
    while (cur) {
      const c = parseColor(getComputedStyle(cur).backgroundColor);
      if (c[3] > 0) layers.push(c);
      if (c[3] >= 0.999) break;
      cur = cur.parentElement;
    }
    let acc = [255, 255, 255, 1];
    for (let i = layers.length - 1; i >= 0; i--) {
      acc = blend(layers[i], acc);
    }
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

  const sel =
    '#ds h1, #ds h2, #ds h3, #ds p, #ds b, #ds strong, #ds label, #ds button, #ds a, #ds th, #ds td, #ds .mono, #ds .small, #ds .note, #ds .step, #ds .cell, #ds input, #ds select, #ds textarea';
  const els = [...document.querySelectorAll(sel)];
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

    const bg = getEffectiveBg(el);
    const fgRaw = parseColor(style.color);
    const fg = fgRaw[3] < 1 ? blend(fgRaw, bg) : fgRaw;
    const r = ratio(fg, bg);
    const fontSize = parseFloat(style.fontSize);
    const weight = parseFloat(style.fontWeight) || 400;
    const isLarge = fontSize >= 24 || (fontSize >= 18.66 && weight >= 700);
    const threshold = isLarge ? 3.0 : 4.5;

    checked++;
    if (r < minRatio) minRatio = r;
    if (r < threshold) {
      issues.push({
        tag: el.tagName,
        text: text.slice(0, 60),
        ratio: Number(r.toFixed(2)),
        threshold,
        fg: style.color,
        bg: `rgb(${Math.round(bg[0])},${Math.round(bg[1])},${Math.round(bg[2])})`,
      });
    }
  }
  return { checked, minRatio: Number(minRatio.toFixed(2)), issues };
}

async function main() {
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu'],
  });

  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();

  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });

  const names = ['landing', 'auth', 'dashboard', 'library', 'study', 'recall', 'memory', 'settings'];
  const auditResults = [];
  const overflowResults = [];

  // 1. Test Landing interactive elements
  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  const h1Count = await page.locator('#ds h1').count();
  if (h1Count === 0) {
    console.error('PAGE_ERRORS:', pageErrors);
    console.error('CONSOLE_ERRORS:', consoleErrors);
    console.error('BODY_HTML:', (await page.content()).slice(0, 1000));
    throw new Error('Landing #ds h1 not rendered');
  }
  await page.waitForSelector('#ds h1', { timeout: 5000 });
  await page.getByRole('button', { name: 'Change phone number' }).click();
  const tableText = await page.locator('table').innerText();
  if (!tableText.includes('8842')) throw new Error('Landing table toggle failed');
  await page.getByRole('button', { name: '03. Active Recall' }).click();

  // Enter sample mode
  await page.getByRole('button', { name: 'Try demo ↗' }).click();
  await page.waitForSelector('#page-selector');

  // 2. Audit all 8 pages in Light and Dark themes + capture screenshots
  for (const theme of ['light', 'dark']) {
    for (let idx = 0; idx < 8; idx++) {
      if (idx === 0) {
        await page.goto(BASE_URL, { waitUntil: 'networkidle' });
      } else if (idx === 1) {
        await page.goto(`${BASE_URL}/auth`, { waitUntil: 'networkidle' });
      } else {
        if ((await page.locator('#page-selector').count()) === 0) {
          await page.goto(BASE_URL, { waitUntil: 'networkidle' });
          await page.getByRole('button', { name: 'Try demo ↗' }).click();
          await page.waitForSelector('#page-selector');
        }
        await page.selectOption('#page-selector', String(idx));
      }

      await page.waitForTimeout(160);
      const tBtn = page.getByRole('button', { name: 'Toggle color theme' });
      const curLabel = await tBtn.innerText();
      if (theme === 'dark' && curLabel.includes('Dark')) {
        await tBtn.click();
        await page.waitForTimeout(260);
      } else if (theme === 'light' && curLabel.includes('Light')) {
        await tBtn.click();
        await page.waitForTimeout(260);
      }

      const finding = await page.evaluate(runContrastAudit);
      auditResults.push({ theme, page: idx + 1, name: names[idx], ...finding });
      await page.screenshot({
        path: resolve(OUT_DIR, `${idx + 1}-${names[idx]}-${theme}.png`),
        fullPage: true,
      });
    }
  }

  // Ensure back to light theme for sample interactive flow
  const resetBtn = page.getByRole('button', { name: 'Toggle color theme' });
  if ((await resetBtn.innerText()).includes('Light')) {
    await resetBtn.click();
  }

  // 3. Test Sample Interactive Flow: Socratic Study -> Active Recall -> Memory Atlas
  await page.selectOption('#page-selector', '4');
  await page.locator('#study-attempt').fill('Repeated department records cause conflicting updates.');
  await page.getByRole('button', { name: /Continue to explanation/ }).click();
  await page.locator('#study-attempt').fill('Store department once and link it by foreign key.');
  await page.getByRole('button', { name: /Reveal final answer/ }).click();
  await page.getByRole('link', { name: /Start active recall/ }).click();

  for (let i = 0; i < 3; i++) {
    await page.locator(`input[name="q${i}"][value="${i}"]`).check();
  }
  await page.getByRole('button', { name: 'Submit assessment' }).click();
  const scoreTxt = await page.locator('.number').innerText();
  if (!scoreTxt.includes('100%')) throw new Error(`Expected 100%, got ${scoreTxt}`);
  await page.getByRole('link', { name: /View memory map/ }).click();
  await page.waitForSelector('.matrix');

  // 4. Responsive overflow checks (Mobile 390x844, Tablet 768x1024, Desktop 1280x900)
  for (const [vpName, vp] of [
    ['mobile', { width: 390, height: 844 }],
    ['tablet', { width: 768, height: 1024 }],
    ['desktop', { width: 1280, height: 900 }],
  ]) {
    await page.setViewportSize(vp);
    for (let idx = 0; idx < 8; idx++) {
      if (idx === 0) await page.goto(BASE_URL, { waitUntil: 'networkidle' });
      else if (idx === 1) await page.goto(`${BASE_URL}/auth`, { waitUntil: 'networkidle' });
      else {
        if ((await page.locator('#page-selector').count()) === 0) {
          await page.goto(BASE_URL, { waitUntil: 'networkidle' });
          await page.getByRole('button', { name: 'Try demo ↗' }).click();
          await page.waitForSelector('#page-selector');
        }
        await page.selectOption('#page-selector', String(idx));
      }
      await page.waitForTimeout(100);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      overflowResults.push({ viewport: vpName, page: idx + 1, name: names[idx], overflow });
    }
  }

  const report = {
    contrast_audit: auditResults,
    overflow_checks: overflowResults,
    page_errors: pageErrors,
    console_errors: consoleErrors,
    sample_flow: 'passed',
  };

  writeFileSync(resolve('qa/browser-results.json'), JSON.stringify(report, null, 2));
  console.log(
    JSON.stringify(
      {
        min_contrast_seen: Math.min(...auditResults.map((r) => r.minRatio)),
        contrast_issues_count: auditResults.reduce((s, r) => s + r.issues.length, 0),
        contrast_issues: auditResults.filter((r) => r.issues.length > 0),
        overflow_issues: overflowResults.filter((r) => r.overflow),
        page_errors: pageErrors,
        console_errors: consoleErrors,
      },
      null,
      2
    )
  );

  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
