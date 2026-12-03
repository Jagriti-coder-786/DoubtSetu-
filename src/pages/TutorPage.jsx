import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RefreshCw, Send, Square } from 'lucide-react';
import { api, del, patch, streamTutor } from '../api';
import { useApp } from '../context/AppContext.jsx';
import {
  Btn,
  Empty,
  Feedback,
  Head,
  Load,
  Markdown,
  Modal,
  Orbit,
  RichResponse,
  useAction,
  useLoad,
} from '../components/UiPrimitives.jsx';

export function TutorPage() {
  const { user } = useApp();
  const docs = useLoad('/documents');
  const resources = useLoad('/resources');
  const [resourceIds,setResourceIds]=useState([]);
  const [policy,setPolicy]=useState('auto');
  const [topicId,setTopicId]=useState('');
  const history = useLoad('/chats');
  const saved = useLoad('/saved-explanations');
  const [params, setParams] = useSearchParams();

  const [chatId, setChatId] = useState(params.get('chat') || '');
  const [messages, setMessages] = useState([]);
  const [sources, setSources] = useState(params.get('doc') ? [params.get('doc')] : []);
  const [question, setQuestion] = useState(
    params.get('topic') ? `Help me understand ${params.get('topic')}.` : ''
  );
  const [lastQuestion, setLastQuestion] = useState('');
  const [mode, setMode] = useState(user.preferences.mode);
  const [showHistory, setShowHistory] = useState(false);
  const [showSaved, setShowSaved] = useState(false);
  const [renameId, setRenameId] = useState('');
  const [renameTitle, setRenameTitle] = useState('');
  const [draft, setDraft] = useState('');

  const abortRef = useRef(null);
  const a = useAction();

  const ready = (docs.data || []).filter((d) => d.status === 'ready');

  useEffect(() => {
    const id = params.get('chat');
    if (id) {
      a.run(async () => {
        const c = await api(`/chats/${id}`);
        setChatId(id);
        setMessages(c.messages);
        setSources(c.sources);
        setResourceIds(c.resourceIds||[]);setPolicy(c.sourcePolicy||"auto");setTopicId("");
      });
    }
  }, [params.get('chat')]);

  const ask = (qText) => {
    const text = (qText ?? question).trim();
    if (!text || !sources.length) return;
    setLastQuestion(text);
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    a.run(async () => {
      setDraft('');
      try {
        const r = await streamTutor(
          { question: text, sources, mode, ...(sources.length===1&&(ready.find(d=>d._id===sources[0])?.topics||[]).some(t=>t._id===topicId)?{topicId}:{}), resourceIds:resourceIds.filter(id=>(resources.data||[]).some(r=>r._id===id&&sources.includes(String(r.documentId)))), ...(policy==='auto'?{}:{sourcePolicy:policy}), ...(chatId ? { chatId } : {}) },
          (p) => {
            a.setProgress(
              p.phase === 'retrieved'
                ? `${p.chunks} source chunks retrieved…`
                : `Receiving AI response · ${p.characters} characters`
            );
            if (p.preview) setDraft(p.preview);
          },
          ctrl.signal
        );
        setChatId(r.chatId);
        setMessages((m) => [...m, { role: 'user', text }, { role: 'assistant', response: r.response, mode }]);
        if (!qText) setQuestion('');
        await history.refresh();
      } finally {
        setDraft('');
      }
    });
  };

  return (
    <>
      <Head
        eyebrow="Your personal study companion"
        title="Curiosity starts here."
        description="Understand the concept. Don't just memorize the answer."
      />

      <div className="row">
        <Btn
          primary
          onClick={() => {
            setChatId('');
            setMessages([]);
            setParams({});
            setResourceIds([]);
            setQuestion('');
          }}
        >
          ＋ New session
        </Btn>
        <Btn onClick={() => setShowHistory(true)}>History &amp; sources</Btn>
        <Btn onClick={() => { saved.refresh(); setShowSaved(true); }}>
          Saved explanations ({saved.data?.length || 0})
        </Btn>
      </div>

      <Feedback a={a} />
      {a.error && lastQuestion && !a.busy && (
        <div className="row" style={{ marginBottom: 10 }}>
          <Btn onClick={() => ask(lastQuestion)}>
            <RefreshCw size={15} /> Retry last question
          </Btn>
        </div>
      )}

      <Load r={docs}>
        {!ready.length ? (
          <Empty
            title="Choose your learning sources."
            text="Upload and index a PDF to start source-grounded tutoring."
            link="/library"
            label="Open Study Library"
          />
        ) : (
          <>
            <section className="panel">
              <h3>Study sources</h3>
              {sources.length===1 && <label>Topic (optional)<select value={topicId} onChange={e=>setTopicId(e.target.value)}><option value="">Entire PDF</option>{(ready.find(d=>d._id===sources[0])?.topics||[]).map(t=><option key={t._id} value={t._id}>{t.name}</option>)}</select></label>}
              <label>Evidence policy<select value={policy} onChange={e=>setPolicy(e.target.value)}><option value="auto">Automatic (teach syllabus topics)</option><option value="academic">Academic learning · supplementary</option><option value="strict">Strict PDF only</option></select></label>
              <details><summary>Saved study resources (academic mode)</summary>{(resources.data||[]).filter(r=>sources.includes(String(r.documentId))).map(r=><label className="checklabel" key={r._id}><input type="checkbox" checked={resourceIds.includes(r._id)} onChange={e=>{setPolicy('academic');setResourceIds(ids=>e.target.checked?[...ids,r._id]:ids.filter(id=>id!==r._id))}}/>{r.title}</label>)}</details>
              <div className="row">
                {ready.map((d) => (
                  <label className="checklabel" key={d._id}>
                    <input
                      type="checkbox"
                      checked={sources.includes(d._id)}
                      onChange={(e) =>
                        setSources((s) =>
                          e.target.checked ? [...s, d._id] : s.filter((x) => x !== d._id)
                        )
                      }
                    />
                    {d.name}
                  </label>
                ))}
              </div>
            </section>

            <div className="chat">
              {!messages.length && (
                <div className="empty">
                  <Orbit />
                  <h2>What are we learning today?</h2>
                  <p>Select your sources, then ask a question ({user.preferences.language}).</p>
                </div>
              )}

              {messages.map((m, i) =>
                m.role === 'user' ? (
                  <div className="bubble" key={i}>
                    {m.text}
                  </div>
                ) : (
                  <RichResponse
                    key={i}
                    response={m.response}
                    mode={m.mode || mode}
                    question={messages[i - 1]?.text || ''}
                    chatId={chatId}
                    sources={sources}
                  />
                )
              )}
            </div>

            {a.busy && draft && (
              <div className="panel" role="status">
                <small>Live draft · not yet validated</small>
                <Markdown text={draft} />
              </div>
            )}

            <div className="panel composer">
              <textarea
                aria-label="Question"
                placeholder="What would you like to understand?"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (
                    e.key === 'Enter' &&
                    !e.shiftKey &&
                    !e.nativeEvent.isComposing &&
                    question.trim() &&
                    sources.length &&
                    !a.busy
                  ) {
                    e.preventDefault();
                    ask();
                  }
                }}
              />
              <div className="between">
                <select value={mode} onChange={(e) => setMode(e.target.value)}>
                  <option value="guided">Socratic learning</option>
                  <option value="direct">Direct explanation</option>
                </select>
                <div className="row">
                  {a.busy ? (
                    <Btn onClick={() => abortRef.current?.abort()}>
                      <Square size={14} /> Stop generation
                    </Btn>
                  ) : (
                    <Btn
                      red
                      disabled={!question.trim() || !sources.length}
                      onClick={() => ask()}
                    >
                      Ask <Send size={16} />
                    </Btn>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </Load>

      {showHistory && (
        <Modal title="Learning history" onClose={() => setShowHistory(false)}>
          <Load r={history}>
            {(history.data || []).map((c) => (
              <div className="listrow" key={c._id}>
                {renameId === c._id ? (
                  <div className="row grow">
                    <input
                      value={renameTitle}
                      onChange={(e) => setRenameTitle(e.target.value)}
                      aria-label="Conversation title"
                    />
                    <Btn
                      primary
                      onClick={() =>
                        a.run(async () => {
                          await patch(`/chats/${c._id}`, { title: renameTitle });
                          setRenameId('');
                          await history.refresh();
                        })
                      }
                    >
                      Save
                    </Btn>
                  </div>
                ) : (
                  <button
                    className="textbtn grow"
                    onClick={() => {
                      setParams({ chat: c._id });
                      setShowHistory(false);
                    }}
                  >
                    {c.title}
                  </button>
                )}

                <div className="row">
                  <Btn
                    onClick={() => {
                      setRenameId(c._id);
                      setRenameTitle(c.title);
                    }}
                  >
                    Rename
                  </Btn>
                  <Btn
                    onClick={() =>
                      a.run(async () => {
                        await del(`/chats/${c._id}`);
                        if (chatId === c._id) {
                          setMessages([]);
                          setChatId('');
                          setParams({});
                        }
                        await history.refresh();
                      })
                    }
                  >
                    Delete
                  </Btn>
                </div>
              </div>
            ))}
            {!history.data?.length && <p>No conversations yet.</p>}
          </Load>
        </Modal>
      )}

      {showSaved && (
        <Modal title="Saved explanations" onClose={() => setShowSaved(false)}>
          <Load r={saved}>
            {(saved.data || []).map((item) => (
              <div className="panel" key={item._id}>
                <div className="between">
                  <b>{item.title}</b>
                  <Btn
                    onClick={() =>
                      a.run(async () => {
                        await del(`/saved-explanations/${item._id}`);
                        await saved.refresh();
                      })
                    }
                  >
                    Remove
                  </Btn>
                </div>
                <p>{item.response?.answer || item.response?.explanation}</p>
              </div>
            ))}
            {!saved.data?.length && <p>No saved explanations yet.</p>}
          </Load>
        </Modal>
      )}
    </>
  );
}
