const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const window={};
for(const file of ['pose-engine.js','bowling-lab.js']){
 const source=fs.readFileSync(path.join(__dirname,'..','CricDNA-main','dist',file),'utf8');
 vm.runInNewContext(source,{window},{filename:file});
}
const pose=window.CricPose,bowling=window.CricBowling;
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-6,`Expected ${expected}, received ${actual}`);
const landmarks=()=> {
 const p=Array.from({length:33},()=>({x:0,y:0,visibility:0,presence:0}));
 const coords={0:[.5,.1],11:[.4,.25],12:[.6,.25],13:[.4,.4],14:[.6,.18],15:[.4,.55],16:[.6,.05],23:[.43,.55],24:[.57,.55],25:[.43,.72],26:[.57,.72],27:[.43,.9],28:[.57,.9]};
 for(const [i,[x,y]] of Object.entries(coords)) p[i]={x,y,visibility:1,presence:1};
 return p;
};
const frame=(t,x=.6,y=.05)=>{const p=landmarks();p[16]={...p[16],x,y};return pose.frameMetrics(p,1,t)};
test('straight leg and upright torso geometry',()=>{
 const f=frame(0);near(f.lKnee,180);near(f.rKnee,180);near(f.lean,0);
 near(f.rElbow,180);
});
test('projection corrects for aspect ratio',()=>{
 const p=landmarks();p[14]={x:.8,y:.25,visibility:1,presence:1};p[16]={x:.8,y:.05,visibility:1,presence:1};
 near(pose.frameMetrics(p,16/9,0).rElbow,90);
});
test('low-confidence torso is rejected',()=>{const p=landmarks();p[11].visibility=.1;assert.equal(pose.frameMetrics(p,1,0),null)});
test('occluded wrist does not produce an elbow measurement',()=>{const p=landmarks();p[16].visibility=.1;const f=pose.frameMetrics(p,1,0);assert.equal(f.rElbow,null);assert.equal(bowling.metrics(f,'right').bowlingArm,null)});
test('coincident shoulder and wrist have no meaningful inclination',()=>{const p=landmarks();p[16]={...p[12]};const f=pose.frameMetrics(p,1,0);assert.equal(bowling.metrics(f,'right').bowlingArm,null)});
test('invalid normalization scale suppresses wrist height',()=>{const f=frame(0);f.scale=0;assert.equal(bowling.metrics(f,'right').wristHeight,null)});
test('release candidate selects highest wrist, not a ball observation',()=>{const frames=[frame(0,.6,.5),frame(.5,.6,.03),frame(1,.6,.6)];assert.equal(bowling.releaseCandidate(frames,'right'),1);const r=bowling.makePhases(frames,'right').find(p=>p.id==='release');assert.equal(r.index,1);assert.ok(r.reason.includes('not a detected ball release'))});
test('missing wrist yields unavailable phase candidates',()=>{const f=frame(0);f.rHigh=null;const phases=bowling.makePhases([f],'right');assert.equal(phases.length,6);assert.ok(phases.every(p=>p.status==='Unavailable'&&p.metrics===null))});
test('manual phase selection keeps other phase candidates',()=>{const frames=[frame(0,.6,.5),frame(.5),frame(1,.6,.5)];const phases=bowling.makePhases(frames,'right');const revised=bowling.replacePhase(phases,'release',frames,2,'right');assert.equal(revised.find(p=>p.id==='release').status,'Manually selected');assert.equal(revised.find(p=>p.id==='release').t,1);assert.equal(revised[0],phases[0])});
test('insufficient observations are rejected',()=>assert.throws(()=>pose.summarize([frame(0)],10,1,0),/Not enough usable/));
test('multiple detected athletes are rejected',()=>assert.throws(()=>pose.summarize(Array.from({length:8},(_,i)=>frame(i/10)),10,1,3),/Multiple people/));
test('a static movement is not presented as a bowling action',()=>{const result=pose.classify(Array.from({length:8},(_,i)=>frame(i/10)));assert.equal(result.role,null);assert.ok(result.label.includes('No clear'))});
test('summary reports measured sample coverage',()=>{const s=pose.summarize(Array.from({length:8},(_,i)=>frame(i/10)),10,1,0);assert.equal(s.coverage,80);assert.equal(s.usable,8);assert.equal(s.metrics.length,6)});
test('manual ball marks require forward time and displacement',()=>{const summary={};bowling.ballMark(summary,frame(0),20,55);assert.ok(bowling.ballMark(summary,frame(0),30,40).includes('later'));assert.ok(bowling.ballMark(summary,frame(.5),20,55).includes('too close'));bowling.ballMark(summary,frame(.5),40,35);near(summary.ballDirection.angle,45);assert.equal(summary.ballDirection.direction,'rightward')});
