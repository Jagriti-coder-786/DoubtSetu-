// Shared Gemini transport: injectable I/O, bounded retries, no credentials in logs.
import { setTimeout as sleepTimer } from 'node:timers/promises';
export class ServiceError extends Error {
  constructor(status,message,code='AI_ERROR',retryable=false,retryAfter=0){super(message);this.status=status;this.code=code;this.retryable=retryable;this.retryAfter=retryAfter;}
}
const bounded=(v,f,min,max)=>Number.isFinite(Number(v))&&Number(v)>=min&&Number(v)<=max?Math.floor(Number(v)):f;
export function modelsFor(env=process.env){
  const primary=(env.GEMINI_MODEL||'gemini-3.1-flash-lite').trim().replace(/^models\//,'');
  if(!/^[\w.-]+$/.test(primary))throw new ServiceError(500,'Invalid Gemini model configuration.','MODEL_CONFIG');
  return [...new Set([primary,...String(env.GEMINI_FALLBACK_MODELS||'').split(',').map(s=>s.trim().replace(/^models\//,'')).filter(s=>/^[\w.-]+$/.test(s))])].slice(0,4);
}
// Optional same-class fallback discovery. A catalog match is only a candidate,
// not proof of generation access. Never select higher-cost Pro/Flash models automatically.
export function compatibleLiteModels(catalog,excluded=[]){
  const blocked=new Set(excluded);const matches=[];
  for(const m of Array.isArray(catalog)?catalog:[]){
    const name=String(m?.name||'').replace(/^models\//,'');
    if(!/^gemini-\d+(?:\.\d+)?-flash-lite(?:-\d{3})?$/.test(name)||blocked.has(name)||!Array.isArray(m.supportedGenerationMethods)||!m.supportedGenerationMethods.includes('generateContent'))continue;
    const version=Number(name.match(/^gemini-([\d.]+)-/)[1]);
    matches.push({name,version});blocked.add(name);
  }
  return matches.sort((a,b)=>b.version-a.version||a.name.localeCompare(b.name)).map(m=>m.name).slice(0,3);
}
export async function discoverLiteModels({env,fetchImpl=fetch,signal,exclude=[],budget=5000}){
  if(signal?.aborted)throw cancelled();
  const timeout=AbortSignal.timeout(Math.max(1,Math.min(5000,budget)));const combined=signal?AbortSignal.any([signal,timeout]):timeout;
  const all=[];let token='';
  try{
    for(let i=0;i<2;i++){
      const params=new URLSearchParams({pageSize:'100'});if(token)params.set('pageToken',token);
      const res=await fetchImpl('https://generativelanguage.googleapis.com/v1beta/models?'+params,{method:'GET',headers:{'x-goog-api-key':env.GEMINI_API_KEY},signal:combined});
      if(!res.ok){await res.body?.cancel().catch(()=>{});return [];}
      const data=await res.json();if(Array.isArray(data.models))all.push(...data.models);
      token=typeof data.nextPageToken==='string'?data.nextPageToken:'';if(!token)break;
    }
    return compatibleLiteModels(all,exclude);
  }catch(e){if(signal?.aborted)throw cancelled();return [];}
}
const cancelled=()=>new ServiceError(499,'Generation stopped.','CANCELLED');
function httpError(status,retryAfter){
  if(status===401||status===403)return new ServiceError(503,'Gemini credentials or API permissions need attention.','AUTH');
  if(status===404)return new ServiceError(503,'Configured Gemini model is unavailable.','MODEL_NOT_FOUND');
  if(status===429)return new ServiceError(429,'Gemini rate limit or quota reached. Try again later.','RATE_LIMIT',true,retryAfter);
  if(status===408||status>=500)return new ServiceError(503,'Gemini is temporarily unavailable. Try again shortly.','UPSTREAM_UNAVAILABLE',true,retryAfter);
  return new ServiceError(502,`Gemini rejected the request (HTTP ${status}). Check server configuration.`,'UPSTREAM_REQUEST');
}
function retryAfterMs(value){if(!value)return 0;const n=Number(value);return Math.max(0,Number.isFinite(n)?n*1000:Date.parse(value)-Date.now()||0);}
function inspect(data){
  if(data?.error)throw httpError(Number(data.error.code)||502,0);
  if(data?.promptFeedback?.blockReason)throw new ServiceError(422,'The AI provider could not process this request. Try rephrasing it.','BLOCKED');
  const c=data?.candidates?.[0];
  return {text:(c?.content?.parts||[]).filter(p=>!p.thought).map(p=>typeof p.text==='string'?p.text:'').join(''),finish:c?.finishReason};
}
function assertFinish(reason,output,structured){
  if(reason==='MAX_TOKENS')throw new ServiceError(502,'AI output exceeded its length limit. Ask for a smaller section.','TRUNCATED');
  if(reason&&reason!=='STOP')throw new ServiceError(422,'AI response did not finish normally. Try rephrasing.','INCOMPLETE');
  if(!output.trim())throw new ServiceError(502,'Gemini returned no answer. Please retry.','EMPTY',true);
  // Missing STOP is not a completed SSE response; handled by the stream reader.
}
export async function readGeminiSSE(body,onText,{structured=false,signal}={}){
  if(!body)throw new ServiceError(502,'AI stream unavailable.','STREAM',true);
  const reader=body.getReader();const decoder=new TextDecoder();let buf='',output='',finish;
  const consume=event=>{
    const raw=event.split(/\r?\n/).filter(l=>l.startsWith('data:')).map(l=>l.slice(5).trimStart()).join('\n');
    if(!raw||raw==='[DONE]')return;
    let data;try{data=JSON.parse(raw)}catch{throw new ServiceError(502,'Invalid AI stream event.','STREAM',true);}
    const {text,finish:reason}=inspect(data);if(reason)finish=reason;
    if(text){output+=text;onText?.(output);}
  };
  try{
    while(true){if(signal?.aborted)throw cancelled();const {done,value}=await reader.read();if(done)break;buf+=decoder.decode(value,{stream:true});const frames=buf.split(/\r?\n\r?\n/);buf=frames.pop();for(const frame of frames)consume(frame);}
    buf+=decoder.decode();if(buf.trim())consume(buf);
    if(!finish)throw new ServiceError(502,'AI stream ended before completion. Please retry.','STREAM',true);
    assertFinish(finish,output,structured);return output;
  }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
}
export async function requestGemini({body,stream=false,structured=false,signal,onText,onRetry,parse=x=>x,env=process.env,fetchImpl=fetch,sleep=(ms,sig)=>sleepTimer(ms,undefined,{signal:sig}),random=Math.random,log=()=>{}}){
  const key=env.GEMINI_API_KEY;if(!key)throw new ServiceError(503,'Gemini API key is not configured on the server.','AUTH');
  const models=modelsFor(env);const maxAttempts=bounded(env.GEMINI_MAX_ATTEMPTS,4,1,8);const budget=bounded(env.GEMINI_REQUEST_BUDGET_MS,115000,1000,240000);const perAttempt=bounded(env[stream?'GEMINI_STREAM_TIMEOUT_MS':'GEMINI_TIMEOUT_MS'],stream?55000:45000,1000,180000);
  const end=Date.now()+budget;let modelIndex=0,last,attempt=0,discoveryAttempted=false;
  const autoLite=env.GEMINI_AUTO_FALLBACK==='1'&&/flash-lite(?:-\d{3})?$/.test(models[0]);
  async function discoverIfNeeded(){
    if(!autoLite||discoveryAttempted||attempt>=maxAttempts||end-Date.now()<1000)return;
    discoveryAttempted=true;const candidates=await discoverLiteModels({env,fetchImpl,signal,exclude:models,budget:end-Date.now()});
    models.push(...candidates.slice(0,Math.max(0,4-models.length)));
  }
  while(attempt<maxAttempts&&Date.now()<end&&modelIndex<models.length){
    if(signal?.aborted)throw cancelled();const model=models[modelIndex];attempt++;
    const time=AbortSignal.timeout(Math.max(1,Math.min(perAttempt,end-Date.now())));const combined=signal?AbortSignal.any([signal,time]):time;
    let visible=false;
    try{
      const res=await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${model}:${stream?'streamGenerateContent?alt=sse':'generateContent'}`,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify(body),signal:combined});
      if(!res.ok){const err=httpError(res.status,retryAfterMs(res.headers.get('retry-after')));await res.body?.cancel().catch(()=>{});throw err;}
      let text;
      if(stream)text=await readGeminiSSE(res.body,s=>{if(onText){visible=true;onText(s);}},{structured,signal:combined});
      else{const data=inspect(await res.json());text=data.text;assertFinish(data.finish,text,structured);}
      try{return parse(text);}catch(e){if(e instanceof ServiceError)throw e;throw new ServiceError(502,'Gemini returned invalid structured output.','SCHEMA',true);}
    }catch(e){
      if(signal?.aborted)throw cancelled();
      last=time.aborted?new ServiceError(504,'Gemini response timed out. Try a smaller request.','TIMEOUT',true):e instanceof ServiceError?e:new ServiceError(502,'Gemini connection interrupted.','NETWORK',true);
      log({model,attempt,code:last.code,status:last.status});
      // Once text has been displayed, never append an incompatible fallback response.
      // A structured caller can reset its unverified preview; natural chat asks user to retry.
      if(visible&&!structured)throw last;
      if(last.code==='MODEL_NOT_FOUND'){
        if(modelIndex+1>=models.length)await discoverIfNeeded();
        modelIndex++;if(modelIndex>=models.length)throw last;
      }else if(!last.retryable)throw last;
      else if(attempt%2===0){
        if(modelIndex+1>=models.length&&last.code==='UPSTREAM_UNAVAILABLE')await discoverIfNeeded();
        if(modelIndex+1<models.length)modelIndex++;
      }
      if(attempt>=maxAttempts)break;
      const delay=Math.max(last.retryAfter||0,Math.min(8000,500*2**(attempt-1))*(0.75+0.5*random()));
      if(Date.now()+delay>=end)break;
      if(visible)onText?.('');onRetry?.({attempt,code:last.code,delay:Math.ceil(delay)});
      try{await sleep(delay,signal);}catch(e){if(signal?.aborted)throw cancelled();throw e;}
    }
  }
  throw last||new ServiceError(504,'AI request exceeded its time budget.','TIMEOUT');
}
