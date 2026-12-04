import React,{useMemo,useState} from 'react';
import {Link} from 'react-router-dom';
import {Markdown,Btn} from './UiPrimitives.jsx';
import {conceptTree,layoutTree} from '../concept-layout.js';
export function ConceptMap({resource}){
 const tree=useMemo(()=>conceptTree(resource.items||[],resource.title),[resource]);
 const [closed,setClosed]=useState(new Set());const [active,setActive]=useState('root');const [zoom,setZoom]=useState(1);
 const layout=layoutTree(tree,closed);const item=layout.nodes.find(n=>n.id===active)?.item;
 const toggle=id=>setClosed(old=>{const next=new Set(old);next.has(id)?next.delete(id):next.add(id);return next});
 return <section><div className="row toolbar"><Btn onClick={()=>setZoom(z=>Math.max(.65,z-.15))}>− Zoom</Btn><Btn onClick={()=>setZoom(z=>Math.min(2,z+.15))}>＋ Zoom</Btn><Btn onClick={()=>{setZoom(1);setClosed(new Set());setActive('root')}}>Reset</Btn><small>Scroll to pan; select a concept or collapse a branch.</small></div>
 <div style={{overflow:'auto',maxHeight:520,border:'1px solid var(--line)',borderRadius:8}}><svg role="group" aria-label="Interactive concept map" width={layout.width*zoom} height={layout.height*zoom} viewBox={`0 0 ${layout.width} ${layout.height}`} style={{display:'block',minWidth:layout.width*zoom}}>
 {layout.edges.map(e=><path key={e.to.id} d={`M${e.from.x+220} ${e.from.y+28} C${e.from.x+260} ${e.from.y+28} ${e.to.x-40} ${e.to.y+28} ${e.to.x} ${e.to.y+28}`} stroke="var(--line)" strokeWidth="2" fill="none"/>)}
 {layout.nodes.map(n=><g key={n.id} role="button" tabIndex={0} aria-label={n.label} onClick={()=>{setActive(n.id);if(n.children.length)toggle(n.id)}} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setActive(n.id);if(n.children.length)toggle(n.id)}}} style={{cursor:'pointer'}}><rect x={n.x} y={n.y} width="220" height="56" rx="8" fill={n.id===active?'var(--hero)':'var(--paper)'} stroke={n.id===active?'var(--accent)':'var(--line)'} strokeWidth="2"/><title>{n.label}</title>{n.label.match(/.{1,29}(?:\s|$)|.{1,29}/g)?.slice(0,2).map((line,i)=><text key={i} x={n.x+12} y={n.y+21+i*18} fontSize="12" fill="var(--ink)">{line.trim()}</text>)}{n.children.length>0&&<text x={n.x+202} y={n.y+31} textAnchor="middle" fontSize="17" fill="var(--accent)">{closed.has(n.id)?'+':'−'}</text>}</g>)}
 </svg></div>{item&&<div className="panel" style={{marginTop:12}}><h3>{item.title}</h3>{item.supplementary&&<small>Supplementary academic knowledge</small>}<Markdown text={item.body}/><div className="row">{(item.citations||[]).map((c,i)=><Link className="tag" key={i} to={`/reader/${c.documentId}?page=${c.page}`}>PDF p. {c.page}</Link>)}<Link className="btn primary" to={`/tutor?doc=${resource.documentId}&topic=${encodeURIComponent(item.title)}`}>Ask AI about this concept</Link></div></div>}</section>
}
