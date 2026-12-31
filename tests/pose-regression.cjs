// Invariance checks on synthetic pose geometry, not real athlete performance validation.
const fs=require('node:fs');const path=require('node:path');const vm=require('node:vm');const window={};const ctx=vm.createContext({window});for(const name of ['pose-engine.js','bowling-lab.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..','CricDNA-main','dist',name),'utf8'),ctx,{filename:name});
function fixture(){
 const pts=Array.from({length:33},()=>({x:0,y:0,visibility:0,presence:0}));
 const config={0:[.5,.15],11:[.43,.28],12:[.57,.3],13:[.38,.42],14:[.64,.22],15:[.37,.55],16:[.69,.08],23:[.46,.52],24:[.56,.53],25:[.42,.69],26:[.62,.7],27:[.44,.85],28:[.59,.89]};
 for(const [i,[x,y]] of Object.entries(config))pts[i]={x,y,visibility:1,presence:1};return pts;
}
function invariantChecks(pose,bowling){
 const results=[];const assert=(b,m)=>{if(!b)throw Error(m);};const near=(a,b)=>assert(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<1e-7,a+' != '+b);const test=(name,fn)=>{fn();results.push(name)};
 const keys=['lean','lElbow','rElbow','lKnee','rKnee','stance','hands','lHigh','rHigh'];
 test('normalized geometry is translation-invariant for 20 seeded shifts',()=>{const pts=fixture(),base=pose.frameMetrics(pts,1,0);for(let i=0;i<20;i++){const shift=pts.map(p=>({...p,x:p.x+.01*i,y:p.y-.008*i}));const f=pose.frameMetrics(shift,1,0);for(const k of keys)near(f[k],base[k]);}});
 test('normalized geometry is scale-invariant for 15 uniform scales',()=>{const pts=fixture(),base=pose.frameMetrics(pts,1,0);for(let i=0;i<15;i++){const s=.55+i*.06,f=pose.frameMetrics(pts.map(p=>({...p,x:.4+(p.x-.4)*s,y:.4+(p.y-.4)*s})),1,0);for(const k of keys)near(f[k],base[k]);}});
 test('left-right mirrored landmarks swap the joint angles and wrist metrics',()=>{const pts=fixture(),base=pose.frameMetrics(pts,1,0),p=pts.map(z=>({...z,x:1-z.x}));for(const [l,r] of [[11,12],[13,14],[15,16],[23,24],[25,26],[27,28]])[p[l],p[r]]=[p[r],p[l]];const f=pose.frameMetrics(p,1,0);near(f.lElbow,base.rElbow);near(f.rElbow,base.lElbow);near(f.lKnee,base.rKnee);near(f.rKnee,base.lKnee);near(f.lHigh,base.rHigh);near(f.rHigh,base.lHigh);near(f.lean,base.lean);});
 test('phase candidates respect pre/post release windows',()=>{const frames=[.6,.51,.31,.08,.45,.62].map((y,i)=>{const p=fixture();p[16].y=y;return pose.frameMetrics(p,1,i*.2);});const phases=bowling.makePhases(frames,'right'),r=phases.find(x=>x.id==='release');assert(r.index===3,'Expected peak wrist sample');for(const p of phases){if(p.index===null||p.id==='release')continue;assert(p.id==='follow'?p.index>r.index:p.index<r.index,'Invalid phase timing '+p.id);}});
 test('invalid phase override preserves existing choices',()=>{const f=pose.frameMetrics(fixture(),1,0),phases=bowling.makePhases([f],'right');assert(bowling.replacePhase(phases,'not-a-phase',[f],0,'right')===phases,'Unexpected mutation');assert(bowling.replacePhase(phases,'release',[f],99,'right')===phases,'Unexpected mutation');});
 test('normalization remains consistent across aspect-corrected projections',()=>{const p=fixture(),f=pose.frameMetrics(p,1,0),q=p.map(x=>({...x,x:x.x/1.6})),g=pose.frameMetrics(q,1.6,0);for(const k of keys)near(g[k],f[k]);});
 return results;
}
for(const name of invariantChecks(window.CricPose,window.CricBowling))console.log('pass - '+name);
