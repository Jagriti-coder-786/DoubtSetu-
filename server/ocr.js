// Pure-JS PDF embedded image extraction + Tesseract.js OCR fallback for scanned PDFs.
import { OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';

function encodeBmp({ width, height, data, kind }) {
  const bpp = 3; // 24-bit BGR
  const rowBytes = Math.ceil((width * bpp) / 4) * 4;
  const pixelBytes = rowBytes * height;
  const fileSize = 54 + pixelBytes;
  const buf = Buffer.alloc(fileSize);

  // BITMAPFILEHEADER
  buf.write('BM', 0, 2, 'ascii');
  buf.writeUInt32LE(fileSize, 2);
  buf.writeUInt32LE(54, 10);

  // BITMAPINFOHEADER
  buf.writeUInt32LE(40, 14);
  buf.writeInt32LE(width, 18);
  buf.writeInt32LE(-height, 22); // top-down
  buf.writeUInt16LE(1, 26);
  buf.writeUInt16LE(24, 28);
  buf.writeUInt32LE(pixelBytes, 34);

  const channels = kind === 1 ? 1 : kind === 2 ? 3 : 4; // GRAYSCALE_1BPP=1, RGB_24BPP=2, RGBA_32BPP=3
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dst = 54 + y * rowBytes + x * 3;
      if (kind === 1) {
        const bitIdx = y * width + x;
        const byte = data[bitIdx >> 3] || 0;
        const val = (byte >> (7 - (bitIdx & 7))) & 1 ? 255 : 0;
        buf[dst] = val;
        buf[dst + 1] = val;
        buf[dst + 2] = val;
      } else {
        const src = (y * width + x) * channels;
        const r = data[src] ?? 255;
        const g = channels === 1 ? r : (data[src + 1] ?? 255);
        const b = channels === 1 ? r : (data[src + 2] ?? 255);
        buf[dst] = b;
        buf[dst + 1] = g;
        buf[dst + 2] = r;
      }
    }
  }
  return buf;
}

export async function ocrPdfPages(pdfDoc, scannedPageNums) {
  if (!scannedPageNums.length) return new Map();

  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng');
  const results = new Map();

  try {
    const capped = scannedPageNums.slice(0, 20);
    for (const pageNum of capped) {
      const page = await pdfDoc.getPage(pageNum);
      try {
        const opList = await page.getOperatorList();
        let pageText = '';
        for (let i = 0; i < opList.fnArray.length; i++) {
          const fn = opList.fnArray[i];
          let imgObj = null;
          if (fn === OPS.paintImageXObject) {
            const name = opList.argsArray[i][0];
            imgObj = await new Promise((resolve) => {
              if (page.objs.has(name)) return resolve(page.objs.get(name));
              page.objs.get(name, resolve);
            });
          } else if (fn === OPS.paintInlineImageXObject) {
            imgObj = opList.argsArray[i][0];
          }

          if (imgObj?.data && imgObj.width >= 40 && imgObj.height >= 40) {
            const bmp = encodeBmp({
              width: imgObj.width,
              height: imgObj.height,
              data: imgObj.data,
              kind: imgObj.kind || 2,
            });
            const { data } = await worker.recognize(bmp);
            if (data?.text?.trim()) {
              pageText += ' ' + data.text.trim();
            }
          }
        }
        if (pageText.trim()) {
          results.set(pageNum, pageText.trim());
        }
      } finally {
        page.cleanup();
      }
    }
  } finally {
    await worker.terminate();
  }

  return results;
}
