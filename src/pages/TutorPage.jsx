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
  const [mode, setMode] = useState('direct');
  const [pending,setPending]=useState('');
  const [attaching,setAttaching]=useState(false);
  const [attachmentError,setAttachmentError]=useState('');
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
        setSources(c.activeSources ?? c.sources ?? []);
        setResourceIds(c.resourceIds||[]);setPolicy(c.sourcePolicy==='general'?'auto':c.sourcePolicy||'auto');setTopicId("");
      });
    }
  }, [params.get('chat')]);

  async function attachPdf(event){
    const file=event.target.files?.[0];event.target.value='';
    if(!file||attaching||a.busy)return;
    if(sources.length>=8){setAttachmentError('Choose at most eight PDFs.');return;}
    setAttaching(true);setAttachmentError('');
    try{const fd=new FormData();fd.append('pdf',file);
      const uploaded=await api('/documents',{method:'POST',body:fd});
      const indexed=await api(`/documents/${uploaded._id}/process`,{method:'POST',body:{}});
      if(indexed.status!=='ready')throw Error('PDF is not indexed yet. Open My Materials to retry processing.');
      await docs.refresh();setSources(old=>[...new Set([...old,uploaded._id])]);setTopicId('');
    }catch(e){setAttachmentError(e.message||'Could not prepare PDF. Open My Materials to retry.');await docs.refresh().catch(()=>{});}
    finally{setAttaching(false);}
  }
  const ask = (qText) => {
    const text = (qText ?? question).trim();
    if (!text || a.busy || attaching || abortRef.current) return;
    if(policy==='strict'&&!sources.length)return;
    setLastQuestion(text);setPending(text);
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    a.run(async () => {
      setDraft('');
      try {
        const r = await streamTutor(
          { question: text, sources, mode, ...(sources.length===1&&!resourceIds.length&&(ready.find(d=>d._id===sources[0])?.topics||[]).some(t=>t._id===topicId)?{topicId}:{}), resourceIds:resourceIds.filter(id=>(resources.data||[]).some(r=>r._id===id)), ...(policy==='auto'?{}:{sourcePolicy:policy}), ...(chatId ? { chatId } : {}) },
          (p) => {
            a.setProgress(
              p.phase==='retrying' ? 'AI service busy · retrying…' : p.phase==='retrieving' ? 'Preparing context…' : p.phase==='retrieved' ? (p.chunks ? `${p.chunks} source chunks retrieved…` : 'Starting conversation…') : 'Receiving AI response…'
            );
            if(typeof p.preview==='string')setDraft(p.preview); else if(p.phase==='retrying')setDraft('');
          },
          ctrl.signal
        );
        setChatId(r.chatId);
        setMessages((m) => [...m, { role: 'user', text }, { role: 'assistant', response: r.response, mode }]);
        if (!qText) setQuestion('');
        await history.refresh();
      } finally {
        setDraft('');
        abortRef.current=null;setPending('');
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
          primary disabled={a.busy||attaching}
          onClick={() => {
            setChatId('');
            setMessages([]);
            setParams({});
            abortRef.current?.abort();
            setResourceIds([]);setSources([]);setTopicId('');setPolicy('auto');setMode('direct');setLastQuestion('');setPending('');setAttachmentError('');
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

      <>
            <div className="chat">
              {!messages.length && (
                <div className="empty">
                  <Orbit />
                  <h2>What are we learning today?</h2>
                  <p>Ask anything you want to learn. Study materials are optional.</p>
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

            {a.busy&&pending&&<div className="bubble">{pending}</div>}
            {a.busy && draft && (
              <div className="panel" role="status">
                <small>Live draft · not yet validated</small>
                <Markdown text={draft} />
              </div>
            )}

            <div className="panel composer">
              <details className="tutor-attachments">
                <summary>＋ Study materials {sources.length+resourceIds.length>0?`(${sources.length+resourceIds.length} selected)`:'(optional)'}</summary>
                <label>Attach a PDF<input aria-label="Attach PDF" type="file" accept="application/pdf,.pdf" disabled={attaching||a.busy} onChange={attachPdf}/></label>
                {attaching&&<p role="status">Uploading and indexing PDF…</p>}{attachmentError&&<p role="alert">{attachmentError}</p>}
                <div className="row"><a href="/library">Manage PDFs</a><span className="tag">{policy==='strict'?'Strict PDF':sources.length||resourceIds.length?'Academic context':'General chat'}</span></div>
                {docs.error&&<small role="alert">Could not load PDFs. General chat is still available.</small>}
                {ready.length===0&&<p>No indexed PDFs yet. You can still ask general questions.</p>}
                {ready.map(d=><label className="checklabel" key={d._id}><input type="checkbox" disabled={a.busy||attaching||(!sources.includes(d._id)&&sources.length>=8)} checked={sources.includes(d._id)} onChange={e=>{setTopicId('');setSources(old=>e.target.checked?[...old,d._id]:old.filter(x=>x!==d._id));if(!e.target.checked&&sources.length===1&&policy==='strict')setPolicy('auto');}}/>{d.name}</label>)}
                {sources.length===1&&!resourceIds.length&&<label>Topic (optional)<select disabled={a.busy} value={topicId} onChange={e=>setTopicId(e.target.value)}><option value="">Entire PDF</option>{(ready.find(d=>d._id===sources[0])?.topics||[]).map(t=><option key={t._id} value={t._id}>{t.name}</option>)}</select></label>}
                <label>Evidence policy<select value={policy} disabled={a.busy} onChange={e=>{setPolicy(e.target.value);if(e.target.value==='strict')setResourceIds([]);}}><option value="auto">Automatic</option><option value="academic">Academic learning · supplementary</option><option value="strict" disabled={!sources.length}>Strict PDF only</option></select></label>
                <details><summary>Saved study resources</summary>{(resources.data||[]).map(r=><label key={r._id} className="checklabel"><input type="checkbox" disabled={a.busy||(!resourceIds.includes(r._id)&&resourceIds.length>=8)} checked={resourceIds.includes(r._id)} onChange={e=>{setPolicy('academic');setTopicId('');setResourceIds(ids=>e.target.checked?[...ids,r._id]:ids.filter(id=>id!==r._id))}}/>{r.title}</label>)}</details>
              </details>
              <small>{sources.length||resourceIds.length?`${sources.length+resourceIds.length} learning source(s) selected`:'General chat · no PDF required'}</small>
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
                    (policy!=='strict'||sources.length>0) &&
                    !attaching && !a.busy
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
                      disabled={attaching || !question.trim() || (policy==='strict'&&!sources.length)}
                      onClick={() => ask()}
                    >
                      Ask <Send size={16} />
                    </Btn>
                  )}
                </div>
              </div>
            </div>
      </>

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
