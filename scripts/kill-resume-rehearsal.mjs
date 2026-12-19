// Zero-token kill/resume rehearsal on the frozen code path (dry-run fixer).
import { runNight } from "../src/core/janitor.js";
import { verifyLogChain } from "../src/core/state.js";
const runId = "killresume-prefreeze-19dec"; // fixed: no CLI arg into paths (S8707); rename log after for frozen-tag run
const mk=(k,r)=>({issueKey:k,rule:r,severity:"MAJOR",component:"src/a.js",line:1,message:"m",status:"queued",attempts:0});
const queue=[mk("KR1","javascript:S2245"),mk("KR2","javascript:S4036"),mk("KR3","javascript:S5852")];
let calls=0;
try { await runNight({runId,dryRun:true,queue,sleepImpl:async()=>{},onIssue:async()=>{calls++; if(calls>=2) throw new Error("simulated kill -9");}}); } catch(e){ console.log("killed:",e.message); }
const {state,store,resumed}=await runNight({runId,dryRun:true,queue,sleepImpl:async()=>{}});
const log=store.readLog();
console.log(JSON.stringify({runId,resumed,chainValid:verifyLogChain(log),statuses:state.queue.map(q=>[q.issueKey,q.status,q.attempts]),modelRequests:state.modelRequests,rpdEstimate:state.rpdRequestsEstimate??0},null,2));
if(!resumed||!verifyLogChain(log)) process.exit(1);
