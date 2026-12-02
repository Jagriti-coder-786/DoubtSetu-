import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function HighlightedPageText({ text, quote }) {
  if (!quote || quote.length < 8) {
    return <p style={{ whiteSpace: 'pre-wrap' }}>{text}</p>;
  }
  const idx = text.toLowerCase().indexOf(quote.toLowerCase());
  if (idx === -1) {
    // Try matching first 5 words
    const prefix = quote.split(/\s+/).slice(0, 5).join(' ');
    const regex = prefix.length >= 6 ? new RegExp(`(${escapeRegExp(prefix)})`, 'i') : null;
    if (!regex || !regex.test(text)) {
      return <p style={{ whiteSpace: 'pre-wrap' }}>{text}</p>;
    }
    const parts = text.split(regex);
    return (
      <p style={{ whiteSpace: 'pre-wrap' }}>
        {parts.map((part, i) =>
          i % 2 === 1 ? <mark key={i}>{part}</mark> : <React.Fragment key={i}>{part}</React.Fragment>
        )}
      </p>
    );
  }
  return (
    <p style={{ whiteSpace: 'pre-wrap' }}>
      {text.slice(0, idx)}
      <mark>{text.slice(idx, idx + quote.length)}</mark>
      {text.slice(idx + quote.length)}
    </p>
  );
}

export function PdfSourceViewer({ sourcePage, activeQuote, onClose }) {
  const canvasRef = useRef(null);
  const [viewMode, setViewMode] = useState('pdf'); // 'pdf' | 'text'
  const [renderError, setRenderError] = useState('');
  const [rendering, setRendering] = useState(false);

  useEffect(() => {
    if (!sourcePage || viewMode !== 'pdf' || !sourcePage.documentId || sourcePage.documentId === 'demo') {
      return;
    }

    let cancelled = false;
    let task = null;

    async function renderPdfPage() {
      setRendering(true);
      setRenderError('');
      try {
        const res = await fetch(`/api/documents/${sourcePage.documentId}/file`, {
          credentials: 'same-origin',
        });
        if (!res.ok) throw new Error('Original PDF preview unavailable');
        const buffer = await res.arrayBuffer();
        if (cancelled) return;

        task = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
        const pdfDoc = await task.promise;
        const page = await pdfDoc.getPage(sourcePage.page);
        if (cancelled) return;

        const canvas = canvasRef.current;
        if (!canvas) return;
        const viewport = page.getViewport({ scale: 1.25 });
        const ctx = canvas.getContext('2d');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await page.render({ canvasContext: ctx, viewport }).promise;
        page.cleanup();
      } catch (err) {
        if (!cancelled) {
          setRenderError(err.message || 'Could not render PDF canvas');
        }
      } finally {
        if (!cancelled) setRendering(false);
      }
    }

    renderPdfPage();

    return () => {
      cancelled = true;
      if (task) task.destroy().catch(() => {});
    };
  }, [sourcePage, viewMode]);

  if (!sourcePage) return null;

  return (
    <div className="frame" style={{ marginTop: 14 }}>
      <div className="between" style={{ marginBottom: 10 }}>
        <div>
          <div className="mono accent">Source page {sourcePage.page}</div>
          <b>{sourcePage.name}</b>
        </div>
        <div className="row" style={{ gap: 6 }}>
          {sourcePage.documentId !== 'demo' && (
            <>
              <button
                type="button"
                className={`btn ${viewMode === 'pdf' ? 'solid' : ''}`}
                style={{ minHeight: 34, padding: '4px 10px', fontSize: 12 }}
                onClick={() => setViewMode('pdf')}
              >
                PDF Page
              </button>
              <button
                type="button"
                className={`btn ${viewMode === 'text' ? 'solid' : ''}`}
                style={{ minHeight: 34, padding: '4px 10px', fontSize: 12 }}
                onClick={() => setViewMode('text')}
              >
                Highlighted Text
              </button>
            </>
          )}
          <button
            type="button"
            className="btn ghost"
            style={{ minHeight: 34, padding: '4px 10px', fontSize: 12 }}
            onClick={onClose}
          >
            Close
          </button>
        </div>
      </div>

      {viewMode === 'pdf' && sourcePage.documentId !== 'demo' && !renderError ? (
        <div
          style={{
            border: '1px solid var(--edge)',
            background: '#ffffff',
            overflow: 'auto',
            maxHeight: 420,
            padding: 8,
          }}
        >
          {rendering && <p className="small">Rendering PDF page {sourcePage.page}…</p>}
          <canvas
            ref={canvasRef}
            style={{ width: '100%', height: 'auto', display: rendering ? 'none' : 'block' }}
          />
        </div>
      ) : (
        <div
          style={{
            border: '1px solid var(--line)',
            background: 'var(--soft)',
            padding: 12,
            maxHeight: 360,
            overflowY: 'auto',
          }}
        >
          <HighlightedPageText text={sourcePage.text} quote={activeQuote} />
        </div>
      )}
    </div>
  );
}
