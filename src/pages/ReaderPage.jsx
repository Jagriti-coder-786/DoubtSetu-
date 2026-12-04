import React, { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Bookmark, ChevronLeft, ChevronRight, Maximize, Moon, Search } from 'lucide-react';
import * as pdfjs from 'pdfjs-dist';
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { patch, streamTutor } from '../api';
import { useApp } from '../context/AppContext.jsx';
import {
  Btn,
  Feedback,
  Head,
  Load,
  RichResponse,
  Markdown,
  useAction,
  useLoad,
} from '../components/UiPrimitives.jsx';

pdfjs.GlobalWorkerOptions.workerSrc = worker;

export function ReaderPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const r = useLoad(`/documents/${id}`);
  const a = useAction();
  const { user, setUser } = useApp();

  const [pdf, setPdf] = useState(null);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [text, setText] = useState('');
  const [selection, setSelection] = useState('');
  const [scope, setScope] = useState('document');
  const [tab, setTab] = useState('ai');
  const [question, setQuestion] = useState('');
  const [mode, setMode] = useState('direct');
  const [policy,setPolicy]=useState('auto');
  const [draft,setDraft]=useState('');
  const readerChat=useRef(null);
  const [darkRead, setDarkRead] = useState(Boolean(user.preferences.darkReader));
  const [responses, setResponses] = useState([]);
  const [note, setNote] = useState('');
  const [focus, setFocus] = useState(false);
  const [search, setSearch] = useState('');
  const [pdfError, setPdfError] = useState('');
  const canvas = useRef();
  const abortRef = useRef(null);

  const d = r.data;

  useEffect(() => {
    let active = true;
    setPdf(null);
    setPdfError('');
    setResponses([]);readerChat.current=null;setDraft('');setQuestion('');
    const task = pdfjs.getDocument({
      url: `/api/documents/${id}/pdf`,
      withCredentials: true,
      isEvalSupported: false,
    });
    task.promise
      .then((p) => {
        if (active) setPdf(p);
        else p.destroy();
      })
      .catch((e) => active && setPdfError(e.message));
    return () => {
      active = false;abortRef.current?.abort();
      task.destroy().catch(() => {});
    };
  }, [id]);

  useEffect(() => {
    if (d) {
      setPage(
        Math.max(
          1,
          Math.min(d.pages || pdf?.numPages || 1, Number(params.get('page')) || d.position || 1)
        )
      );
    }
  }, [d?._id, pdf, params.get('page')]);

  useEffect(() => {
    if (!pdf || !canvas.current) return;
    let canceled = false;
    let render;
    pdf
      .getPage(page)
      .then(async (p) => {
        if (canceled) return;
        const v = p.getViewport({ scale: zoom * 1.25 });
        const el = canvas.current;
        if (!el) return;
        el.width = v.width;
        el.height = v.height;
        render = p.render({ canvasContext: el.getContext('2d'), viewport: v });
        const content = await p.getTextContent();
        if (!canceled) {
          setText(content.items.map((x) => x.str || '').join(' '));
          setSelection('');
        }
        await render.promise;
      })
      .catch((e) => {
        if (!canceled && e.name !== 'RenderingCancelledException') setPdfError(e.message);
      });
    return () => {
      canceled = true;
      render?.cancel();
    };
  }, [pdf, page, zoom]);

  const go = (n) => {
    const v = Math.max(1, Math.min(pdf?.numPages || d?.pages || 1, n));
    setPage(v);
    if (d?.pages) patch(`/documents/${id}`, { position: v }).catch((e) => a.setError(e.message));
  };

  async function find() {
    if (!pdf || !search.trim()) return;
    for (let i = 0; i < pdf.numPages; i++) {
      const n = ((page + i) % pdf.numPages) + 1;
      const p = await pdf.getPage(n);
      const c = await p.getTextContent();
      if (c.items.map((x) => x.str || '').join(' ').toLowerCase().includes(search.toLowerCase())) {
        go(n);
        return;
      }
    }
    a.setNotice('No matching text found.');
  }

  const toggleDarkReader = async () => {
    const next = !darkRead;
    setDarkRead(next);
    try {
      setUser(await patch('/preferences', { darkReader: next }));
    } catch {
      // keep local state
    }
  };

  const send = () => {
    if(!question.trim()||a.busy||abortRef.current)return;
    const ctrl=new AbortController();abortRef.current=ctrl;
    a.run(async()=>{
      setDraft('');
      try{
        const payload={question,sources:[id],mode,...(policy==='auto'?{}:{sourcePolicy:policy}),...(readerChat.current?{chatId:readerChat.current}:{}),...(scope==='document'?{}:{page}),...(scope==='selection'?{selection}:{})};
        const out=await streamTutor(payload,p=>{
          a.setProgress(p.phase==='retrying'?'AI service busy · retrying…':p.phase==='retrieving'?'Preparing context…':p.phase==='retrieved'?`${p.chunks} source chunks retrieved…`:'Receiving AI response…');
          if(typeof p.preview==='string')setDraft(p.preview);else if(p.phase==='retrying')setDraft('');
        },ctrl.signal);
        if(ctrl.signal.aborted)return;
        readerChat.current=out.chatId;
        setResponses(x=>[...x,{question,response:out.response,mode,chatId:out.chatId}]);setQuestion('');
      }finally{if(abortRef.current===ctrl){abortRef.current=null;setDraft('');}}
    });
  };

  return (
    <Load r={r}>
      {d && (
        <>
          <Head
            eyebrow={`Study notes / ${d.subject || 'Document'}`}
            title={d.name}
            description={`${d.status} · ${pdf?.numPages || d.pages || '—'} pages${d.ocrApplied ? ' · OCR indexed' : ''}`}
          >
            <Btn
              red
              onClick={() => {
                setFocus(false);
                setTab('ai');
                setScope('document');
              }}
            >
              ✳ Ask a custom question ↗
            </Btn>
          </Head>

          <Feedback a={a} />
          {pdfError && <div className="message error">PDF rendering: {pdfError}</div>}

          <div className="row toolbar">
            <Btn onClick={() => go(page - 1)} disabled={page === 1} aria-label="Previous page">
              <ChevronLeft size={16} />
            </Btn>
            <span>
              {page} / {pdf?.numPages || d.pages || '—'}
            </span>
            <Btn
              onClick={() => go(page + 1)}
              disabled={page >= (pdf?.numPages || d.pages || 1)}
              aria-label="Next page"
            >
              <ChevronRight size={16} />
            </Btn>
            <Btn onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))} aria-label="Zoom out">
              −
            </Btn>
            <span>{Math.round(zoom * 100)}%</span>
            <Btn onClick={() => setZoom((z) => Math.min(2, z + 0.25))} aria-label="Zoom in">
              ＋
            </Btn>
            <Btn onClick={() => setFocus(!focus)} aria-label="Toggle focus mode">
              <Maximize size={16} />
            </Btn>
            <Btn
              className={`btn ${darkRead ? 'primary' : ''}`}
              onClick={toggleDarkReader}
              aria-label="Toggle dark reading appearance"
              title="Dark reading mode"
            >
              <Moon size={16} />
            </Btn>
            <Btn
              disabled={!d.pages}
              aria-label="Bookmark page"
              onClick={() =>
                a.run(async () =>
                  r.set(
                    await patch(`/documents/${id}`, {
                      bookmarks: d.bookmarks.includes(page)
                        ? d.bookmarks.filter((p) => p !== page)
                        : [...d.bookmarks, page],
                    })
                  )
                )
              }
            >
              <Bookmark fill={d.bookmarks.includes(page) ? 'currentColor' : 'none'} size={16} />
            </Btn>
            <input
              placeholder="Find in PDF"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Btn onClick={() => a.run(find)} aria-label="Find text">
              <Search size={16} />
            </Btn>
          </div>

          <div className={`readergrid ${focus ? 'focus' : ''}`}>
            <section className="panel readerpanel">
              <div className={`pdfview ${darkRead ? 'dark-read' : ''}`}>
                <canvas ref={canvas} />
                {!pdf && !pdfError && <p>Loading PDF…</p>}
              </div>

              <div className="row">
                <Btn
                  primary
                  onClick={() => {
                    setFocus(false);
                    setScope('page');
                    setTab('ai');
                  }}
                >
                  Ask about this page
                </Btn>
                <Btn
                  onClick={() => {
                    setFocus(false);
                    setTab('notes');
                  }}
                >
                  ＋ Note
                </Btn>
              </div>

              <details>
                <summary>Selectable page text</summary>
                <p
                  className="selectable"
                  onMouseUp={() =>
                    setSelection(window.getSelection()?.toString().trim().slice(0, 1200) || '')
                  }
                  onTouchEnd={() =>
                    setTimeout(
                      () =>
                        setSelection(window.getSelection()?.toString().trim().slice(0, 1200) || ''),
                      150
                    )
                  }
                >
                  {text}
                </p>
                <Btn
                  disabled={!selection}
                  onClick={() => {
                    setFocus(false);
                    setScope('selection');
                    setTab('ai');
                  }}
                >
                  Ask selected text
                </Btn>
              </details>
            </section>

            {!focus && (
              <section className="panel companion">
                <div className="eyebrow accent">Learning companion</div>
                <h2>Your document. Your doubts.</h2>
                <div className="segments">
                  {['ai', 'topics', 'notes', 'saved'].map((t) => (
                    <button key={t} className={tab === t ? 'selected' : ''} onClick={() => setTab(t)}>
                      {t}
                    </button>
                  ))}
                </div>

                {tab === 'ai' && (
                  <>
                    <label>
                      Search within
                      <select value={scope} onChange={(e) => setScope(e.target.value)}>
                        <option value="document">Entire document</option>
                        <option value="page">Current page</option>
                        <option value="selection" disabled={!selection}>
                          Selected passage
                        </option>
                      </select>
                    </label>
                    {scope === 'selection' && <p>{selection}</p>}
                    <label>
                      What do you want to understand?
                      <textarea
                        value={question}
                        onChange={(e) => setQuestion(e.target.value)}
                        placeholder="Ask any question about this document…"
                      />
                    </label>
                    <label>
                      Learning style
                      <select value={mode} onChange={(e) => setMode(e.target.value)}>
                        <option value="guided">Socratic</option>
                        <option value="direct">Direct</option>
                      </select>
                    </label>
                    <div className="row">
                      <Btn
                        red
                        disabled={
                          !question.trim() ||
                          d.status !== 'ready' ||
                          a.busy ||
                          (scope === 'selection' && !selection)
                        }
                        onClick={send}
                      >
                        Ask DoubtSetu ↑
                      </Btn>
                      {a.busy && (
                        <Btn onClick={() => abortRef.current?.abort()}>Stop</Btn>
                      )}
                    </div>
                    <label>Evidence policy<select value={policy} disabled={a.busy} onChange={e=>setPolicy(e.target.value)}><option value="auto">Academic learning</option><option value="strict">Strict PDF only</option></select></label>
                    {d.status !== 'ready' && <p>Index the document in the Study Library first.</p>}
                    {a.busy&&draft&&<div className="panel" role="status"><small>Live draft · not yet validated</small><Markdown text={draft}/></div>}
                    {responses.map((x, i) => (
                      <React.Fragment key={i}>
                        <p className="bubble">{x.question}</p>
                        <RichResponse
                          response={x.response}
                          mode={x.mode}
                          question={x.question}
                          chatId={x.chatId}
                          sources={[id]}
                        />
                      </React.Fragment>
                    ))}
                  </>
                )}

                {tab === 'topics' &&
                  d.topics.map((t) => (
                    <button className="topicrow" key={t._id} onClick={() => go(t.page)}>
                      {t.chapter ? `${t.chapter} · ` : ''}
                      {t.name}
                      <small>
                        Page {t.page}
                        {t.subtopics?.length ? ` · ${t.subtopics.slice(0, 3).join(', ')}` : ''}
                      </small>
                    </button>
                  ))}

                {tab === 'notes' && (
                  <>
                    <textarea
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Write your understanding…"
                    />
                    <Btn
                      primary
                      disabled={!note.trim() || a.busy || !d.pages}
                      onClick={() =>
                        a.run(async () => {
                          r.set(
                            await patch(`/documents/${id}`, {
                              notes: [
                                ...d.notes.map(({ page: p, text: tx, at }) => ({
                                  page: p,
                                  text: tx,
                                  at,
                                })),
                                { page, text: note, at: new Date().toISOString() },
                              ],
                            })
                          );
                          setNote('');
                        })
                      }
                    >
                      Save note
                    </Btn>
                    {d.notes.map((n, i) => (
                      <div className="listrow" key={i}>
                        <div className="grow">
                          <button className="textbtn" onClick={() => go(n.page)}>
                            Page {n.page}
                          </button>
                          <p>{n.text}</p>
                        </div>
                        <Btn
                          onClick={() =>
                            a.run(async () =>
                              r.set(
                                await patch(`/documents/${id}`, {
                                  notes: d.notes
                                    .filter((_, j) => j !== i)
                                    .map(({ page: p, text: tx, at }) => ({
                                      page: p,
                                      text: tx,
                                      at,
                                    })),
                                })
                              )
                            )
                          }
                        >
                          Remove
                        </Btn>
                      </div>
                    ))}
                  </>
                )}

                {tab === 'saved' &&
                  d.bookmarks.map((p) => (
                    <button className="topicrow" key={p} onClick={() => go(p)}>
                      ★ Page {p}
                    </button>
                  ))}

                <div style={{ marginTop: 14 }}>
                  <Link className="btn" to={`/assessments?doc=${id}`}>
                    Practice this material ↗
                  </Link>
                </div>
              </section>
            )}
          </div>
        </>
      )}
    </Load>
  );
}
