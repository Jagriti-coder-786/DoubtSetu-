import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../lib/api.js';
import { useApp } from '../context/AppContext.jsx';
import { WorkspaceShell } from '../components/WorkspaceShell.jsx';

const COVER_PALETTE = [
  { bg: '#202020', fg: '#f7f6f2' },
  { bg: '#ff825e', fg: '#202020' },
  { bg: '#dce5ed', fg: '#202020' },
  { bg: '#f5c58d', fg: '#202020' },
];

export function LibraryPage() {
  const {
    demoMode,
    docs,
    subject,
    setSubject,
    setTopic,
    setActiveSession,
    subjectsList,
    availableTopics,
    refreshWorkspace,
    runAction,
    showNotice,
    busy,
  } = useApp();
  const navigate = useNavigate();

  const [uploadSubject, setUploadSubject] = useState(subject || 'DBMS');
  const [kind, setKind] = useState('syllabus');
  const [file, setFile] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) {
      showNotice('Select a PDF document first.', 'error');
      return;
    }
    if (demoMode) {
      showNotice(
        `Selected "${file.name}" locally. Sign in to process real PDFs and extract syllabi.`
      );
      return;
    }

    const fd = new FormData();
    fd.append('subject', uploadSubject.trim());
    fd.append('kind', kind);
    fd.append('pdf', file);

    await runAction(async () => {
      await apiFetch('/documents', { method: 'POST', body: fd });
      setSubject(uploadSubject.trim());
      setFile(null);
      e.target.reset();
      await refreshWorkspace();
      showNotice('PDF queued — extracting pages, embeddings and syllabus structure.');
    });
  };

  const handleDelete = async (docId) => {
    await runAction(async () => {
      await apiFetch(`/documents/${docId}`, { method: 'DELETE' });
      setConfirmDeleteId(null);
      await refreshWorkspace();
      showNotice('Document removed from your library.');
    });
  };

  const subjectSyllabi = docs.filter(
    (d) => d.subject === subject && d.kind === 'syllabus' && d.status === 'ready'
  );
  const subjectTopics = availableTopics.filter((t) => t.subject === subject);

  return (
    <WorkspaceShell title="Study Library">
      <div className="head">
        <div className="mono accent">Your collection</div>
        <h2>The library.</h2>
        <p>
          Upload a syllabus PDF to map units and topics, then pair study notes or textbooks under
          the same subject name.
        </p>
      </div>

      <form onSubmit={handleUpload} className="frame">
        <div className="two">
          <div>
            <label htmlFor="lib-subject">Subject</label>
            <input
              id="lib-subject"
              name="subject"
              required
              maxLength={120}
              value={uploadSubject}
              onChange={(e) => setUploadSubject(e.target.value)}
              placeholder="e.g. DBMS"
            />
          </div>
          <div>
            <label htmlFor="lib-kind">Document type</label>
            <select
              id="lib-kind"
              name="kind"
              value={kind}
              onChange={(e) => setKind(e.target.value)}
            >
              <option value="syllabus">Syllabus</option>
              <option value="notes">Study notes / textbook</option>
            </select>
          </div>
        </div>

        <label htmlFor="lib-pdf">PDF document (up to 8 MB, 80 pages)</label>
        <input
          id="lib-pdf"
          name="pdf"
          type="file"
          accept="application/pdf,.pdf"
          required
          onChange={(e) => setFile(e.target.files?.[0] || null)}
        />

        <div style={{ marginTop: 14 }} className="row">
          <button className="btn solid" type="submit" disabled={busy}>
            {demoMode ? 'Preview selected file' : 'Upload & Process PDF'}
          </button>
          <span className="small">
            PDF text is extracted page-by-page with automatic embedding caching.
          </span>
        </div>
      </form>

      {subjectsList.length > 0 && (
        <div className="shelf" role="list" aria-label="Subjects bookshelf">
          {subjectsList.map((sub, i) => {
            const palette = COVER_PALETTE[i % COVER_PALETTE.length];
            const active = sub === subject;
            return (
              <button
                key={sub}
                type="button"
                role="listitem"
                className={`cover ${active ? 'active' : ''}`}
                style={{ background: palette.bg, color: palette.fg }}
                onClick={() => {
                  setSubject(sub);
                  setUploadSubject(sub);
                }}
              >
                <span className="small" style={{ color: 'inherit' }}>
                  VOL. {String(i + 1).padStart(2, '0')}
                </span>
                <svg viewBox="0 0 100 45" width="100%" aria-hidden="true">
                  <path
                    d="M10 35L50 7L90 35M50 7V38M10 35H90"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  />
                </svg>
                <h3>{sub}</h3>
              </button>
            );
          })}
        </div>
      )}

      <h3>Syllabus index · {subject}</h3>

      {!demoMode && subjectSyllabi.some((d) => d.syllabusTree?.length > 0) ? (
        <div style={{ marginTop: 14 }}>
          {subjectSyllabi.flatMap((d) => d.syllabusTree || []).map((unit, uIdx) => (
            <div key={`${unit.title}-${uIdx}`} className="frame" style={{ marginBottom: 14 }}>
              <div className="mono accent">
                Unit {unit.unitNumber || String(uIdx + 1).padStart(2, '0')}
              </div>
              <h3 style={{ marginTop: 6, fontSize: 22 }}>{unit.title}</h3>

              {(unit.chapters || []).map((ch, cIdx) => (
                <div key={`${ch.title}-${cIdx}`} style={{ marginTop: 14 }}>
                  <b className="small" style={{ color: 'var(--ink)' }}>
                    {ch.title}
                  </b>
                  {(ch.topics || []).map((t, tIdx) => (
                    <div key={`${t.name}-${tIdx}`} className="rowline">
                      <span className="index">{tIdx + 1}</span>
                      <div>
                        <b>{t.name}</b>
                        {t.summary && <div className="small">{t.summary}</div>}
                        {t.evidence?.[0]?.page && (
                          <div className="small">Syllabus page {t.evidence[0].page}</div>
                        )}
                      </div>
                      <div className="row" style={{ gap: 6 }}>
                        <button
                          type="button"
                          className="btn ghost"
                          onClick={() => {
                            setSubject(subject);
                            setTopic(t.name);
                            navigate('/recall');
                          }}
                        >
                          Recall
                        </button>
                        <button
                          type="button"
                          className="btn solid"
                          onClick={() => {
                            setSubject(subject);
                            setTopic(t.name);
                            setActiveSession(null);
                            navigate('/study');
                          }}
                        >
                          Study ↗
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          ))}
        </div>
      ) : subjectTopics.length > 0 ? (
        subjectTopics.map((item, idx) => (
          <div key={`${item.subject}-${item.topic}`} className="rowline">
            <span className="index">{idx + 1}</span>
            <b>{item.topic}</b>
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                setSubject(item.subject);
                setTopic(item.topic);
                setActiveSession(null);
                navigate('/study');
              }}
            >
              Study ↗
            </button>
          </div>
        ))
      ) : (
        <p>Upload a syllabus PDF for {subject} to extract its structured units and topics.</p>
      )}

      <div className="line" />

      <h3>Source documents</h3>
      {demoMode ? (
        <p>Sample collection: Semester_Syllabus.pdf · DBMS_Notes.pdf · DSA_Handbook.pdf</p>
      ) : docs.length ? (
        docs.map((d) => {
          const pct = d.progress?.percent ?? (d.status === 'ready' ? 100 : 10);
          return (
            <div key={d._id} className="frame" style={{ marginTop: 12 }}>
              <div className="between" style={{ flexWrap: 'wrap' }}>
                <div>
                  <div className="mono accent">
                    {d.subject} · {d.kind}
                  </div>
                  <b>{d.name}</b>
                  <div className="small">
                    Status: <strong>{d.status}</strong>
                    {d.pageCount ? ` · ${d.pageCount} pages` : ''}
                    {d.progress?.message ? ` · ${d.progress.message}` : ''}
                  </div>
                  {d.error && (
                    <div className="small" style={{ color: 'var(--action)', fontWeight: 700 }}>
                      {d.error}
                    </div>
                  )}
                </div>

                <div className="row">
                  {confirmDeleteId === d._id ? (
                    <>
                      <button
                        type="button"
                        className="btn action"
                        onClick={() => handleDelete(d._id)}
                        disabled={busy}
                      >
                        Confirm delete
                      </button>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="btn ghost"
                      onClick={() => setConfirmDeleteId(d._id)}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>

              {(d.status === 'queued' || d.status === 'processing') && (
                <div
                  className="meter"
                  role="progressbar"
                  aria-valuenow={pct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <i style={{ width: `${pct}%` }} />
                </div>
              )}
            </div>
          );
        })
      ) : (
        <p>No PDFs uploaded yet. Start by uploading a syllabus PDF above.</p>
      )}
    </WorkspaceShell>
  );
}
