import React, { useEffect, useRef, useState } from 'react';
import { Link,useSearchParams } from 'react-router-dom';
import { FileText, Upload } from 'lucide-react';
import { api, del, patch, post } from '../api';
import {
  Btn,
  Empty,
  Feedback,
  Head,
  Load,
  Metrics,
  Modal,
  Orbit,
  useAction,
  useLoad,
} from '../components/UiPrimitives.jsx';
import { SavedResources, StudyTools } from '../components/AcademicTools.jsx';

export function LibraryPage() {
  const [params]=useSearchParams();
  const [libraryTab, setLibraryTab] = useState(params.get('resource')?'saved':'pdf');
  const [toolDoc, setToolDoc] = useState(null);
  const [saved, setSaved] = useState(null);
  const deepId=params.get('resource');
  const [deepError,setDeepError]=useState('');
  useEffect(()=>{if(!deepId)return;let active=true;setDeepError('');setLibraryTab('saved');api('/resources/'+encodeURIComponent(deepId)).then(r=>{if(active)setSaved(r)}).catch(e=>{if(active)setDeepError(e.message||'Could not open saved resource')});return()=>{active=false}},[deepId]);
  const r = useLoad('/documents');
  const a = useAction();
  const [search, setSearch] = useState('');
  const [subject, setSubject] = useState('');
  const [sort, setSort] = useState('new');
  const [list, setList] = useState(false);
  const [edit, setEdit] = useState(null);
  const [name, setName] = useState('');
  const [processing, setProcessing] = useState('');
  const file = useRef();

  const docs = r.data || [];

  async function process(id) {
    setProcessing(id);
    try {
      await post(`/documents/${id}/process`, {});
    } finally {
      setProcessing('');
      await r.refresh();
    }
  }

  async function upload(files) {
    await a.run(async () => {
      for (const f of files) {
        const fd = new FormData();
        fd.append('pdf', f);
        const d = await api('/documents', { method: 'POST', body: fd });
        await r.refresh();
        await process(d._id);
      }
    }, 'Document processing completed.');
  }

  useEffect(() => {
    if (!processing) return;
    const timer = setInterval(r.refresh, 3000);
    return () => clearInterval(timer);
  }, [processing]);

  const filtered = docs
    .filter(
      (d) =>
        (!subject || d.subject === subject) &&
        `${d.name} ${d.subject || ''} ${d.topics.map((t) => t.name).join(' ')}`
          .toLowerCase()
          .includes(search.toLowerCase())
    )
    .sort((x, y) =>
      sort === 'name'
        ? x.name.localeCompare(y.name)
        : sort === 'topics'
          ? y.topics.length - x.topics.length
          : 0
    );

  return (
    <>
      <Head
        eyebrow="Your knowledge base"
        title="Make knowledge yours."
        description="Everything you learn starts with your sources."
      />

      <div className="segments">
        <button className={libraryTab === 'pdf' ? 'selected' : ''} onClick={() => setLibraryTab('pdf')}>
          My PDFs
        </button>
        <button className={libraryTab === 'saved' ? 'selected' : ''} onClick={() => setLibraryTab('saved')}>
          Saved resources
        </button>
      </div>

      {deepError&&<p role="alert" className="message error">{deepError}</p>}
      {libraryTab === 'saved' ? (
        <SavedResources initial={saved} onClear={() => setSaved(null)} />
      ) : (
        <>

      <div
        className="hero drop"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (!a.busy) upload(e.dataTransfer.files);
        }}
      >
        <div>
          <div className="eyebrow accent">01 / Build your knowledge base</div>
          <h2>Bring your own material.</h2>
          <p>
            Upload syllabus, lecture notes or textbooks (PDF · 20 MB each). Supports text PDFs and
            automatic OCR for scanned pages.
          </p>
          <Btn primary disabled={a.busy} onClick={() => file.current.click()}>
            <Upload size={16} /> Upload PDFs
          </Btn>
          <input
            hidden
            ref={file}
            type="file"
            accept="application/pdf,.pdf"
            multiple
            onChange={(e) => {
              upload([...e.target.files]);
              e.target.value = '';
            }}
          />
        </div>
        <Orbit>
          <FileText size={37} />
        </Orbit>
      </div>

      <Feedback a={a} />

      <Metrics
        items={[
          ['Documents', docs.length, 'Total materials'],
          ['Indexed', docs.filter((d) => d.status === 'ready').length, 'Ready to study'],
          ['Topics', docs.reduce((s, d) => s + d.topics.length, 0), 'Identified concepts'],
        ]}
      />

      <Load r={r}>
        <div className="between sectionhead">
          <h2>My materials</h2>
          <span>{filtered.length} documents</span>
        </div>

        <div className="row toolbar">
          <input
            placeholder="Search documents…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select value={subject} onChange={(e) => setSubject(e.target.value)}>
            <option value="">All subjects</option>
            {[...new Set(docs.map((d) => d.subject).filter(Boolean))].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="new">Recent</option>
            <option value="name">Name A–Z</option>
            <option value="topics">Most topics</option>
          </select>
          <Btn onClick={() => setList(!list)}>{list ? 'Grid' : 'List'}</Btn>
        </div>

        {!filtered.length ? (
          <Empty
            title={docs.length ? 'No matching documents.' : 'Your library starts here.'}
            text="Upload a PDF or adjust your search."
          />
        ) : (
          <div className={list ? 'doclist' : 'grid2'}>
            {filtered.map((d) => (
              <article key={d._id} className="panel doccard">
                <div className="doccover">
                  <FileText size={40} />
                  <span>{d.subject || 'PDF'}</span>
                </div>
                <div className="docbody">
                  <h3>{d.name}</h3>
                  <p>
                    {d.pages || '—'} pages · {(d.size / 1048576).toFixed(2)} MB
                    {d.ocrApplied ? ' · OCR' : ''}
                  </p>
                  <div className="row tags">
                    <span className={`tag ${d.status === 'ready' ? 'strong' : ''}`}>{d.status}</span>
                    {d.materialKind === 'syllabus' && <span className="tag mid">Syllabus outline</span>}
                  </div>
                  {d.error && <p className="error">{d.error}</p>}
                  {d.analysisState==='pending'&&<p className="message">{d.analysisWarning||'PDF text indexed. Topic analysis pending.'}</p>}
                  <div className="row tags">
                    {d.topics.slice(0, 3).map((t) => (
                      <span className="tag" key={t._id}>
                        {t.name}
                      </span>
                    ))}
                  </div>
                  <div className="row">
                    <Link className="btn primary" to={`/reader/${d._id}`}>
                      Read PDF
                    </Link>
                    {d.status === 'ready' && (
                      <>
                        <Link className="btn red" to={`/tutor?doc=${d._id}`}>
                          Ask AI
                        </Link>
                        <Btn disabled={!d.topics.length} onClick={() => setToolDoc(d)}>Study tools</Btn>
                        {d.analysisState==='pending'&&<Btn disabled={a.busy} onClick={()=>a.run(async()=>{const updated=await post(`/documents/${d._id}/retry-analysis`,{});await r.refresh();if(updated.analysisState==='pending')throw Error(updated.analysisWarning||'Topic analysis still unavailable.');},'Topic analysis completed.')}>Retry topic analysis</Btn>}
                      </>
                    )}
                    {d.status !== 'ready' && (
                      <Btn
                        disabled={a.busy}
                        onClick={() => a.run(() => process(d._id), 'Processing complete.')}
                      >
                        Process / retry
                      </Btn>
                    )}
                    <Btn
                      onClick={() => {
                        setEdit(d);
                        setName(d.name);
                      }}
                    >
                      Manage
                    </Btn>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </Load>
        </>
      )}

      {toolDoc && (
        <Modal title="Study tools" onClose={() => setToolDoc(null)}>
          <StudyTools
            document={toolDoc}
            onClose={() => setToolDoc(null)}
            onSaved={(res) => {
              setSaved(res);
              setToolDoc(null);
              setLibraryTab('saved');
            }}
          />
        </Modal>
      )}

      {edit && (
        <Modal title="Manage material" onClose={() => setEdit(null)}>
          <label>
            Display name
            <input value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <Feedback a={a} />
          <div className="row">
            <Btn
              primary
              disabled={a.busy}
              onClick={() =>
                a.run(async () => {
                  await patch(`/documents/${edit._id}`, { name });
                  setEdit(null);
                  await r.refresh();
                })
              }
            >
              Save
            </Btn>
            <Btn
              red
              disabled={a.busy}
              onClick={() => {
                if (confirm('Delete this document and its associated learning records?')) {
                  a.run(async () => {
                    await del(`/documents/${edit._id}`);
                    setEdit(null);
                    await r.refresh();
                  });
                }
              }}
            >
              Delete
            </Btn>
          </div>
        </Modal>
      )}
    </>
  );
}
