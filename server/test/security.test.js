import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { signJwt, verifyJwt } from '../src/middleware/auth.js';
import { extractPDF } from '../src/services/pdf.js';

test('JWT signing rejects tampering and expired tokens', () => {
  const secret = 'test_secret_at_least_32_characters_long';
  const token = signJwt({ sub: 'user123', jti: 'abc' }, secret, 600);
  const decoded = verifyJwt(token, secret);
  assert.equal(decoded.sub, 'user123');

  const tampered = token.slice(0, -4) + 'XXXX';
  assert.equal(verifyJwt(tampered, secret), null);
  assert.equal(verifyJwt(token, 'wrong_secret'), null);

  const expired = signJwt({ sub: 'user123' }, secret, -10);
  assert.equal(verifyJwt(expired, secret), null);
});

test('extractPDF rejects non-PDF payloads and extracts multi-page PDF text accurately', async () => {
  await assert.rejects(() => extractPDF(Buffer.from('not a pdf file')), /valid PDF/i);

  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const p1 = pdfDoc.addPage();
  p1.drawText('Page One: Database Normalization eliminates redundant attributes and update anomalies.', {
    x: 40,
    y: 700,
    size: 12,
    font,
  });

  const p2 = pdfDoc.addPage();
  p2.drawText('Page Two: Boyce-Codd Normal Form requires every determinant to be a candidate key.', {
    x: 40,
    y: 700,
    size: 12,
    font,
  });

  const bytes = Buffer.from(await pdfDoc.save());
  const extracted = await extractPDF(bytes);

  assert.equal(extracted.pageCount, 2);
  assert.match(extracted.pages[0].text, /Database Normalization/);
  assert.match(extracted.pages[1].text, /Boyce-Codd Normal Form/);
});
