// Synthetic fixtures: algorithm regressions, not sports validation.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const window = {};
const context = vm.createContext({window});
for (const name of ['pose-engine.js','bowling-lab.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'CricDNA-main', 'dist', name), 'utf8'), context, {filename:name});
}
function fixture(t,wristY=.55,visibility=1){
  const landmarks=Array.from({length:33},()=>({x:.5,y:.5,visibility:1,presence:1}));
  const points={0:[.5,.18],11:[.44,.3],12:[.56,.3],13:[.42,.42],14:[.56,.42],15:[.42,.54],16:[.60,wristY],23:[.46,.52],24:[.54,.52],25:[.46,.70],26:[.54,.70],27:[.46,.88],28:[.54,.88]};
  for(const [i,[x,y]] of Object.entries(points)) landmarks[i]={x,y,visibility:1,presence:1};
  landmarks[16].visibility=visibility;
  return landmarks;
}
function runChecks(pose,bowling){
  const tests=[]; const check=(name,fn)=>{try{fn();tests.push([name,"pass"])}catch(e){tests.push([name,"FAIL: "+e.message])}};const assert=(truth,message)=>{if(!truth)throw Error(message);};
  check("upright geometrical fixture is measured consistently",()=>{
    const f=pose.frameMetrics(fixture(0),1,0);assert(f,"Expected frame");assert(Math.abs(f.lean)<1e-6,"Torso lean should be 0");assert(Math.abs(f.lKnee-180)<1e-6,"Straight left knee should be 180 degrees");assert(f.full,"All required joints are visible");
  });
  check("missing torso landmarks are rejected",()=>{const p=fixture(0);p[11].visibility=0;assert(pose.frameMetrics(p,1,0)===null,"Expected null");});
  check("unreliable wrists are not turned into angles",()=>{const f=pose.frameMetrics(fixture(0,.55,.1),1,0);assert(f.rElbow===null&&f.rHigh===null,"Expected unavailable measurements");});
  check("sparse sample coverage is rejected",()=>{const f=pose.frameMetrics(fixture(0),1,0);let rejected=false;try{pose.summarize([f],20,1,0)}catch(e){rejected=/Not enough usable/.test(e.message)}assert(rejected,"Expected quality gate");});
  check("multiple athletes are rejected",()=>{const fs=Array.from({length:8},(_,i)=>pose.frameMetrics(fixture(i/10),1,i/10));let rejected=false;try{pose.summarize(fs,8,1,3)}catch(e){rejected=/Multiple people/.test(e.message)}assert(rejected,"Expected multiple-person rejection");});
  check("release candidates are based on visible wrist height, not ball inference",()=>{const fs=[.55,.45,.08,.52,.65].map((y,i)=>pose.frameMetrics(fixture(i*.25,y),1,i*.25));assert(bowling.releaseCandidate(fs,"right")===2,"Expected highest right wrist sample");const p=bowling.makePhases(fs,"right");assert(p.length===6,"Expected six candidate phases");assert(p.find(x=>x.id==="release").index===2,"Expected release candidate");assert(/not a detected ball release/.test(p.find(x=>x.id==="release").reason),"Expected explanatory limitation");});
  check("manual phase override records manual provenance",()=>{const fs=[.55,.45,.08,.52,.65].map((y,i)=>pose.frameMetrics(fixture(i*.25,y),1,i*.25));const p=bowling.makePhases(fs,"right");const changed=bowling.replacePhase(p,"release",fs,3,"right");const release=changed.find(x=>x.id==="release");assert(release.index===3&&release.status==="Manually selected","Expected manual selection");assert(p.find(x=>x.id==="release").index===2,"Original phases must remain unchanged");});
  check("missing bowling wrist yields unavailable phase estimates",()=>{const fs=[.55,.45,.08].map((y,i)=>pose.frameMetrics(fixture(i*.25,y,.1),1,i*.25));const p=bowling.makePhases(fs,"right");assert(p.length===6&&p.every(x=>x.status==="Unavailable"&&x.index===null),"Expected unavailable phases");});
  return tests;
}
const results=runChecks(window.CricPose,window.CricBowling);
for (const [name,result] of results) console.log(result + ' - ' + name);
if (results.some(([,result])=>result!=='pass')) process.exitCode=1;
