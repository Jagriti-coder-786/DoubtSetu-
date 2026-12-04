// Persist only validated batches. This module has no database or AI dependencies.
import { createHash, randomUUID } from 'node:crypto';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
export const fingerprint=(config,sections,language)=>hash([config,language,sections.map(s=>[s.id,s.name,s.context.map(c=>[c.id,c.page,hash(c.text)])])]);
export function batchKey(section,index){return `${section}:${index}`;}
export function readCheckpoint(job,key){return job?.batches?.[key]??null;}
export function configKey(config){const {jobId,...rest}=config;return hash(rest);}
export async function acquireStudyJob(Model,{user,documentId,jobId,config,now=Date.now()}){
 const token=randomUUID();const filter={user,requestId:jobId};const key=configKey(config);
 try{await Model.updateOne(filter,{$setOnInsert:{user,documentId,requestId:jobId,configHash:key,batches:{},expiresAt:new Date(now+7*86400000)}},{upsert:true});}catch(e){if(e.code!==11000)throw e;}
 const job=await Model.findOne(filter).lean();
 if(!job||job.configHash!==key||String(job.documentId)!==String(documentId))throw Object.assign(Error('Generation settings changed. Start a new generation.'),{status:409});
 const acquired=await Model.findOneAndUpdate({...filter,configHash:key,$or:[{leaseUntil:{$lte:new Date(now)}},{leaseUntil:{$exists:false}}]},{$set:{leaseToken:token,leaseUntil:new Date(now+16*60000),expiresAt:new Date(now+7*86400000)}},{new:true}).lean();
 if(!acquired)throw Object.assign(Error('This generation is already running. Stop the other request or retry after its lease expires.'),{status:409});
 const owned={_id:acquired._id,user,leaseToken:token};
 async function update(set){const r=await Model.updateOne(owned,{$set:set});if(!r.matchedCount)throw Object.assign(Error('Generation checkpoint expired or was deleted.'),{status:409});}
 return {id:acquired._id,job:acquired,async bindSource(value){if(acquired.sourceHash&&acquired.sourceHash!==value)throw Object.assign(Error('The PDF index changed. Start a new generation.'),{status:409});await update({sourceHash:value});},async checkpoint(key,items){if(!/^[a-f0-9]{24}:\d+$/i.test(key))throw Error('Invalid batch key');await update({['batches.'+key]:items});},async completed(){await update({complete:true,batches:{}});},async release(){await Model.updateOne(owned,{$unset:{leaseToken:1,leaseUntil:1}});}};
}
