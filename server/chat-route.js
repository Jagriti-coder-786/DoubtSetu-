// Shared tutor HTTP route. Dependencies are injected so real route behavior can be regression-tested.
import { randomBytes } from 'node:crypto';
import { converse, resolveChatPolicy } from './conversation.js';
import { ServiceError } from './gemini-transport.js';

export function installChatRoute(api, deps) {
  const { aiLimit, parse, z, oid, str } = deps;
  const requestSchema = z.object({
    question: str(4000),
    sources: z.array(oid).max(8).optional().default([]),
    resourceIds: z.array(oid).max(8).optional().default([]),
    sourcePolicy: z.enum(['strict','academic']).optional(),
    chatId: oid.optional(),
    page: z.number().int().positive().optional(),
    selection: str(1200).optional(),
    topicId: oid.optional(),
    mode: z.enum(['guided','direct']).optional(),
  });
  api.post('/tutor', aiLimit, (req,res) => handleChat(req,res,parse(requestSchema,req.body),deps));
}

export async function handleChat(req,res,b,deps) {
  const { Document, Resource, Chat, owner, owned, context, tutor, contextualQuery, partialField, publicTutorResponse } = deps;
  const converseImpl = deps.converseImpl || converse;
  const controller = new AbortController();
  const stream = String(req.get('accept') || '').toLowerCase().includes('text/event-stream');
  const onClose = () => { if(!res.writableEnded)controller.abort(); };
  res.once('close',onClose);
  let heartbeat,headersStarted=false;
  const checkCancelled = () => { if(controller.signal.aborted || res.destroyed)throw new ServiceError(499,'Generation stopped.','CANCELLED'); };
  const emit = (type,data) => {
    if(stream && headersStarted && !res.writableEnded && !res.destroyed)
      res.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`);
  };
  const fail = (status,message,code='REQUEST') => { throw new ServiceError(status,message,code); };
  try {
    checkCancelled();
    let chat=b.chatId?await owned(Chat,req,b.chatId):null;
    if(chat&&chat.messages.length>=80)fail(400,'Start a new session to continue.');
    const requested=[...new Set(b.sources||[])];
    const resourceIds=[...new Set(b.resourceIds||[])];
    // Only owned, ready documents and owned resources may be supplied to Gemini.
    const selected=requested.length?await Document.find({_id:{$in:requested},user:owner(req),status:'ready'}):[];
    if(selected.length!==requested.length)fail(400,'Select indexed documents you own','INVALID_SOURCE');
    const resources=resourceIds.length?await Resource.find({_id:{$in:resourceIds},user:owner(req)}).lean():[];
    if(resources.length!==resourceIds.length)fail(400,'Select saved resources you own','INVALID_SOURCE');
    if(b.sourcePolicy==='strict'&&resources.length)fail(400,'Saved generated resources require Academic learning mode','INVALID_SOURCE');
    const linkedIds=[...new Set(resources.map(r=>r.documentId&&String(r.documentId)).filter(Boolean))].filter(id=>!requested.includes(id));
    const linked=linkedIds.length?await Document.find({_id:{$in:linkedIds},user:owner(req),status:'ready'}):[];
    const selectedDocs=[...selected,...linked];
    const effectiveSources=selectedDocs.map(d=>String(d._id));
    if(effectiveSources.length>8)fail(400,'Choose at most eight source PDFs');
    if(!effectiveSources.length&&(b.page||b.selection||b.topicId))fail(400,'Attach a PDF for page or topic scope','SOURCE_REQUIRED');
    if(effectiveSources.length!==1&&(b.page||b.selection||b.topicId))fail(400,'Choose one PDF for page or topic scope','INVALID_SCOPE');
    const policy=resolveChatPolicy(b.sourcePolicy,selectedDocs,resources.length>0);
    const resourceContext=policy==='academic'?resources.map(r=>({title:r.title,items:(r.items||[]).slice(0,8).map(i=>({title:i.title,body:String(i.body||'').slice(0,1200)}))})):[];
    const query=contextualQuery(b.question,chat?.messages||[]);
    const teachingMode=b.mode||'direct';
    const natural=teachingMode==='direct'||policy==='general'||!effectiveSources.length;
    checkCancelled();
    if(stream){
      res.set({'Content-Type':'text/event-stream','Cache-Control':'no-cache, no-transform','X-Accel-Buffering':'no'});
      res.flushHeaders();headersStarted=true;
      emit('progress',{phase:'retrieving',chunks:0});
      heartbeat=setInterval(()=>{if(!res.destroyed&&!res.writableEnded)res.write(': keepalive\n\n');},10000);
      heartbeat.unref?.();
    }
    // General chat must not call the retrieval pipeline or require citations.
    const ctx=effectiveSources.length?await context(req,effectiveSources,query,b.page,b.selection,b.topicId):[];
    checkCancelled();emit('progress',{phase:'retrieved',chunks:ctx.length});
    const options={question:b.question,context:ctx,policy,resourceContext,
      history:(chat?.messages||[]).slice(-8).map(m=>({role:m.role,text:m.text})),mode:teachingMode,
      language:req.user.preferences.language,
      onChunk:stream?(length,raw)=>emit('progress',{phase:'generating',characters:length,preview:natural?raw:partialField(raw,'hint')}):undefined,
      onRetry:stream?data=>emit('progress',{phase:'retrying',...data}):undefined,
      signal:controller.signal};
    // Direct and general chat stream ordinary Markdown. Existing guided PDF learning is preserved.
    const response=natural?await converseImpl(options):await tutor(options);
    checkCancelled();
    if(!chat)chat=new Chat({user:owner(req),title:b.question.slice(0,100),sources:effectiveSources});
    if(response.practiceQuestion){
      const doc=selectedDocs.length===1?selectedDocs[0]:null;
      const topic=doc&&(b.topicId?doc.topics.id(b.topicId):doc.topics.length===1?doc.topics[0]:null);
      response.practiceQuestion={...response.practiceQuestion,id:randomBytes(16).toString('hex'),documentId:doc?.id||null,topicId:topic?.id||null};
    }
    chat.sources=[...new Set([...chat.sources.map(String),...effectiveSources])];
    chat.activeSources=requested;chat.resourceIds=resourceIds;chat.sourcePolicy=policy;
    const turn=[{role:'user',text:b.question,at:new Date()},{role:'assistant',text:[response.explanation,response.answer].filter(Boolean).join('\n\n'),response,mode:teachingMode,at:new Date()}];
    if(chat.isNew){chat.messages.push(...turn);await chat.save();}
    else{
      const updated=await Chat.findOneAndUpdate({_id:chat.id,user:owner(req),__v:chat.__v},{$push:{messages:{$each:turn}},$addToSet:{sources:{$each:effectiveSources}},$set:{activeSources:requested,resourceIds,sourcePolicy:policy},$inc:{__v:1}},{new:true});
      if(!updated)fail(409,'Conversation changed during generation. Reopen and retry.','CHAT_CONFLICT');
      chat=updated;
    }
    const result={chatId:chat.id,response:publicTutorResponse(response)};
    if(stream){emit('result',result);if(!res.destroyed&&!res.writableEnded)res.end();}
    else if(!res.destroyed&&!res.writableEnded)res.json(result);
  }catch(e){
    if(!headersStarted)throw e;
    if(!res.destroyed&&!res.writableEnded){
      emit('error',{error:controller.signal.aborted?'Generation stopped.':e instanceof ServiceError?e.message:'Could not complete the AI request.',code:controller.signal.aborted?'CANCELLED':e.code||'AI_ERROR'});
      res.end();
    }
  }finally{if(heartbeat)clearInterval(heartbeat);res.off('close',onClose);}
}
