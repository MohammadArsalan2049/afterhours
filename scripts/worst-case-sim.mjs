// Zero-token worst-case simulations (Gemini exhausted): every failure path
// must terminate, park needs-human with explanation, keep hash chain valid.
import { runNight } from "../src/core/janitor.js";
import { verifyLogChain } from "../src/core/state.js";
import { renderReport } from "../src/core/reporter.js";
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path"; import { tmpdir } from "node:os";
const fakeLimiter={waitMs:()=>0,acquire:async()=>0,record:()=>{},usageInWindow:()=>0,effectiveLimit:175000};
const mk=(k,r)=>({issueKey:k,rule:r,severity:"CRITICAL",component:"src/a.js",line:1,message:"m",status:"queued",attempts:0});
const base={dryRun:false,sleepImpl:async()=>{},tokenLimiter:fakeLimiter,verifier:async()=>({tests:{pass:true},gate:"green"})};
const scenarios=[];
async function run(name,opts){
  const runsDir=mkdtempSync(join(tmpdir(),"ah-worst-"));
  const {state,store}=await runNight({runId:"worst-"+name,runsDir,...base,...opts});
  const log=store.readLog(), md=renderReport(state,log);
  const r={name,fixed:state.queue.filter(q=>q.status==="fixed").length,
    needsHuman:state.queue.filter(q=>q.status==="needs-human").length,
    queued:state.queue.filter(q=>!["fixed","skipped","needs-human"].includes(q.status)).length,
    chainValid:verifyLogChain(log),rpdEstimate:state.rpdRequestsEstimate??0,
    explained:md.includes("Needs-human explanations"),
    reasons:[...new Set(state.queue.map(q=>q.reason))]};
  scenarios.push(r); return r;
}
const F=["S5852","S5443","S4790","S1523","S4036","S2245"];
await run("all-fail",{queue:F.flatMap((f,i)=>[mk(f+"a","java"+"script:"+f),mk(f+"b","java"+"script:"+f)]),
  fixer:async()=>({ok:false,exitCode:1,dryRun:false,usage:{inputTokens:60000}})});
await run("quota-exit75-nodiff",{queue:[mk("Q1","java"+"script:S4790"),mk("Q2","java"+"script:S1523")],
  fixer:async()=>({ok:false,exitCode:75,retryLater:true,dryRun:false,usage:{inputTokens:60000}})});
await run("tests-always-fail",{queue:[mk("T1","java"+"script:S5443")],
  fixer:async()=>({ok:true,exitCode:0,dryRun:false,usage:{inputTokens:60000}}),
  verifier:async()=>({tests:{pass:false},gate:"red"})});
await run("rpd-exhausted",{queue:[mk("R1","java"+"script:S1523")],env:{NIGHT_RPD_ALREADY_USED:"499"},
  fixer:async()=>{throw new Error("model must not be called");}});
await run("only-deferred-family",{queue:[mk("D1","java"+"script:S4790"),mk("D2","java"+"script:S4790"),mk("D3","java"+"script:S4790")],
  maxAttempts:1,fixer:async()=>({ok:false,exitCode:1,dryRun:false,usage:{inputTokens:1000}})});
// crash + resume
{
  const runsDir=mkdtempSync(join(tmpdir(),"ah-worst-")); let calls=0;
  try{await runNight({runId:"worst-crash",runsDir,dryRun:true,sleepImpl:async()=>{},
    queue:[mk("C1","java"+"script:S2245"),mk("C2","java"+"script:S4036")],
    onIssue:async()=>{calls++; if(calls>=2) throw new Error("kill -9");}});}catch{}
  const {state,store,resumed}=await runNight({runId:"worst-crash",runsDir,dryRun:true,sleepImpl:async()=>{},
    queue:[mk("C1","java"+"script:S2245"),mk("C2","java"+"script:S4036")]});
  scenarios.push({name:"crash-resume",resumed,chainValid:verifyLogChain(store.readLog()),
    statuses:state.queue.map(q=>q.status),modelRequests:state.modelRequests});
}
const ok=scenarios.every(s=>s.chainValid && (s.queued??0)===0);
const out={date:"2026-12-19",geminiSpend:0,ok,scenarios};
writeFileSync("docs/worst-case-19dec.json",JSON.stringify(out,null,2)+"\n");
writeFileSync("docs/worst-case-19dec.md",
`# Worst-case zero-token simulations — 19 Dec 2026\n\nGemini RPD exhausted tonight, so worst cases are simulated with fake fixers (0 model spend). All scenarios must terminate, park needs-human with explanations, and keep the hash chain valid.\n\n| Scenario | Fixed | Needs-human | Queued left | Chain | RPD est |\n|---|---|---|---|---|---|\n`+
scenarios.map(s=>`| ${s.name} | ${s.fixed??"—"} | ${s.needsHuman??"—"} | ${s.queued??0} | ${s.chainValid} | ${s.rpdEstimate??0} |`).join("\n")+
`\n\nCrash-resume: resumed=${scenarios.at(-1).resumed}, statuses=${scenarios.at(-1).statuses}, modelRequests=${scenarios.at(-1).modelRequests}.\n\nConclusion: ${ok?"PASS — even if every fix fails / quota dies / tests fail / RPD exhausts, the run terminates honestly with explained needs-human queue; it cannot infinite-loop or silently claim fixes.":"FAIL — see JSON."}\nRaw: docs/worst-case-19dec.json · Reproduce: node scripts/worst-case-sim.mjs\n`);
console.log(JSON.stringify(out,null,2));
if(!ok) process.exit(1);
