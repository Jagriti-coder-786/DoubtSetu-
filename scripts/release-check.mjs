// Run only on a local isolated test deployment, never production user data.
import {spawnSync} from 'node:child_process';import {writeFileSync} from 'node:fs';
const npm=process.platform==='win32'?'npm.cmd':'npm';
const checks=[['Static checks',['run','check']],['Unit tests',['test']],['Production build',['run','build']],['Gemini diagnostic',['run','ai:diagnose']],['Live chat',['run','test:chat-live']],['Live integration',['run','test:integration']],['Live study tools',['run','test:study-live']]];
const live=process.env.DS3_ISOLATED_TEST_DB==='1'&&process.env.RUN_CHAT_LIVE==='1'&&process.env.RUN_LIVE_TESTS==='1'&&process.env.RUN_LIVE_AI==='1'&&process.env.RUN_STUDY_LIVE==='1';
const results=[];
for(const [name,args] of checks){if(name.startsWith('Live')&&!live){results.push({name,status:'BLOCKED',reason:'Start isolated test backend and set required live test flags.'});continue;}
 const r=spawnSync(npm,args,{stdio:'inherit',env:process.env,shell:process.platform==='win32'});results.push({name,status:r.status===0?'PASS':'FAIL',exitCode:r.status});}
results.push({name:'Browser and academic quality review',status:'BLOCKED',reason:'Requires manual/automated browser and verified reference-answer evaluation; never inferred from compilation.'});
writeFileSync('RELEASE-CHECK-3.0.json',JSON.stringify({at:new Date().toISOString(),results},null,2));console.log(results);process.exitCode=results.every(x=>x.status==='PASS')?0:1;
