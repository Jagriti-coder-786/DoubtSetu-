// Run from repository root. Never print API keys, raw provider error bodies, or student data.
import 'dotenv/config';
import { requestGemini, modelsFor } from '../server/gemini-transport.js';
const env=process.env;
const body={contents:[{role:'user',parts:[{text:'Respond with exactly the word OK.'}]}],generationConfig:{maxOutputTokens:128,temperature:0}};
if(!env.GEMINI_API_KEY){console.error('GEMINI_API_KEY is not configured. Use the same environment as the backend.');process.exit(1)}
const models=modelsFor(env);let passed=0;
for(const model of models){
  try{
    const text=await requestGemini({body,env:{...env,GEMINI_MODEL:model,GEMINI_FALLBACK_MODELS:'',GEMINI_MAX_ATTEMPTS:'2',GEMINI_REQUEST_BUDGET_MS:'45000'},log:e=>console.warn(e)});
    if(!/^OK[.!]?$/i.test(text.trim()))throw Error('Generation returned an unexpected diagnostic response');
    console.log(`${model}: generation succeeded`);passed++;
  }catch(e){console.error(`${model}: ${e.code||'ERROR'} — ${e.message}`)}
}
console.log(`${passed}/${models.length} configured models generated a response.`);process.exitCode=passed?0:1;
