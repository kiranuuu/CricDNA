/* CricDNA: actual on-device pose estimation. This is a pose model plus transparent heuristics,
   not a trained cricket action classifier or a validated biomechanical assessment. */
(function(){
'use strict';
const V=0.52, ROOT='/vendor/mediapipe/';
let modelPromise;
const delay=()=>new Promise(r=>setTimeout(r,0));
const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&(p.visibility??1)>=V&&(p.presence??1)>=.35;
const midpoint=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function angle(a,b,c){
 let x=a.x-b.x,y=a.y-b.y,u=c.x-b.x,v=c.y-b.y,den=Math.hypot(x,y)*Math.hypot(u,v);
 return den>.00001?Math.acos(Math.max(-1,Math.min(1,(x*u+y*v)/den)))*180/Math.PI:null;
}
const median=a=>{let q=a.filter(Number.isFinite).sort((a,b)=>a-b);return q.length?(q[Math.floor((q.length-1)/2)]+q[Math.ceil((q.length-1)/2)])/2:null;};
const round=(x,n=1)=>Number.isFinite(x)?Number(x.toFixed(n)):null;
const range=a=>{let x=a.filter(Number.isFinite);return x.length?{min:round(Math.min(...x),0),max:round(Math.max(...x),0)}:null};
const connections=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[27,31],[28,32]];
function frameMetrics(landmarks,aspect,t) {
 const p=landmarks.map(x=>({...x,x:x.x*aspect}));
 const get=(...ids)=>ids.every(i=>valid(p[i]))?ids.map(i=>p[i]):null;
 const torso=get(11,12,23,24);
 if(!torso)return null;
 const sh=midpoint(p[11],p[12]), hip=midpoint(p[23],p[24]), scale=dist(sh,hip);
 if(scale<.025)return null;
 const wristL=get(15),wristR=get(16),nose=get(0);
 const kneeL=get(23,25,27),kneeR=get(24,26,28);
 const elbowL=get(11,13,15),elbowR=get(12,14,16);
 const ankle=get(27,28);
 const wristPair=get(15,16);
 const headY=nose?p[0].y:sh.y-.3*scale;
 const lHigh=wristL?(headY-p[15].y)/scale:null,rHigh=wristR?(headY-p[16].y)/scale:null;
 const rel=(i)=>valid(p[i])?{x:(p[i].x-hip.x)/scale,y:(p[i].y-hip.y)/scale}:null;
 return {t,landmarks,aspect,scale,hip,sh,hipNorm:hip.x/scale,lean:Math.atan2(Math.abs(sh.x-hip.x),Math.abs(sh.y-hip.y))*180/Math.PI,
  lElbow:elbowL?angle(...elbowL):null,rElbow:elbowR?angle(...elbowR):null,
  lKnee:kneeL?angle(...kneeL):null,rKnee:kneeR?angle(...kneeR):null,
  stance:ankle?dist(...ankle)/scale:null, hands:wristPair?dist(...wristPair)/scale:null,
  lHigh,rHigh,lWrist:rel(15),rWrist:rel(16),hipX:hip.x,hipY:hip.y,
  full:!!(wristPair&&kneeL&&kneeR&&nose)};
}
function classify(frames) {
 const usable=frames.filter(f=>f.lHigh!==null&&f.rHigh!==null&&f.hands!==null);
 if(usable.length<5)return {role:null,label:'Uncertain movement',reason:'Too few clear frames show both hands.'};
 const overhead=usable.filter(f=>Math.max(f.lHigh,f.rHigh)>.12&&Math.min(f.lHigh,f.rHigh)<-.22&&f.hands>0.9);
 const close=usable.filter(f=>f.hands<.5);
 const coord=(f,k)=>f[k];
 const excursion=key=>{const pts=usable.map(f=>coord(f,key)).filter(Boolean); if(pts.length<4)return 0; return Math.hypot(Math.max(...pts.map(p=>p.x))-Math.min(...pts.map(p=>p.x)),Math.max(...pts.map(p=>p.y))-Math.min(...pts.map(p=>p.y)));};
 const left=excursion('lWrist'),right=excursion('rWrist');
 const travel=Math.max(left,right);
 if(travel<.45)return {role:null,label:'No clear dynamic action',reason:'The visible wrist movement is small in these sampled frames. Trim the clip around a single full action.'};
 if(overhead.length>=2&&overhead.length/usable.length>=.06&&travel>1.1&&close.length/usable.length<.65){
  const arm=overhead.reduce((s,f)=>s+(f.rHigh>f.lHigh?1:-1),0)>=0?'right':'left';
  return {role:'bowling',label:'Overarm / bowling-like motion',reason:overhead.length+' sampled frames show one wrist above the head while the hands are separated. This may also be an overarm throw.',arm};
 }
 if(close.length>=4&&close.length/usable.length>=.42&&left>.7&&right>.7&&overhead.length<=1){
  return {role:'batting',label:'Two-handed swing / batting-like motion',reason:close.length+' sampled frames show hands moving close together, consistent with a two-handed swing. A bat or ball has not been identified.'};
 }
 return {role:null,label:'Action type uncertain',reason:'Pose alone does not reliably distinguish this movement as batting, bowling, fielding or wicketkeeping. Confirm the actual drill.'};
}
function summarize(frames,sampled,duration,multiple){
 if(frames.length<Math.max(5,Math.ceil(sampled*.3)))throw Error('Not enough usable body landmarks. Record one athlete, full body visible, with better lighting and less camera motion.');
 if(multiple>=Math.max(2,Math.ceil(sampled*.12)))throw Error('Multiple people were detected in several frames. Crop or re-record with only the athlete you want to analyze.');
 const full=frames.filter(f=>f.full).length;
 if(full<Math.max(3,Math.ceil(frames.length*.22)))throw Error('Hands, head or legs are missing in too many frames. Record the full body and keep the camera steady.');
 const guess=classify(frames);
 const extrema=(k,m='max')=>frames.filter(f=>Number.isFinite(f[k])).reduce((a,b)=>!a||(m==='max'?b[k]>a[k]:b[k]<a[k])?b:a,null);
 let arm=guess.arm;
 if(!arm){
  const mxL=extrema('lHigh'),mxR=extrema('rHigh');
  arm=mxL&&mxR?(mxR.rHigh>=mxL.lHigh?'right':'left'):'right';
 }
 const prefix=arm==='right'?'r':'l',elbow=range(frames.map(f=>f[prefix+'Elbow'])),knee=range(frames.flatMap(f=>[f.lKnee,f.rKnee])),stance=median(frames.map(f=>f.stance)),lean=range(frames.map(f=>f.lean)),peak=extrema(prefix+'High'),leanPeak=extrema('lean'),close=extrema('hands','min');
 const metrics=[
  {name:arm[0].toUpperCase()+arm.slice(1)+' elbow angle',value:elbow?elbow.min+'–'+elbow.max+'°':'Not visible',detail:'Image-plane angle across visible frames; not elbow extension at ball release.'},
  {name:'Knee angle range',value:knee?knee.min+'–'+knee.max+'°':'Not visible',detail:'Combined visible knee angles, not a measure of joint health.'},
  {name:'Trunk lean from vertical',value:lean?lean.min+'–'+lean.max+'°':'Not visible',detail:'Projected torso inclination; camera angle affects this.'},
  {name:'Median foot separation',value:stance===null?'Not visible':round(stance,2)+'× torso',detail:'Projected ankle separation, normalized by torso length.'},
  {name:'Closest hand separation',value:close?round(close.hands,2)+'× torso':'Not visible',detail:'Minimum visible wrist-to-wrist distance, normalized by torso length.'},
  {name:'Peak wrist height',value:peak?round(peak[prefix+'High'],2)+'× torso':'Not visible',detail:'Positive values mean above estimated head height; negative below.'}
 ];
 return {guess,arm,metrics,coverage:Math.round(frames.length/sampled*100),sampled,usable:frames.length,full, duration:round(duration,2),multiple,
  peak:peak?{t:peak.t,elbow:peak[prefix+'Elbow'],height:peak[prefix+'High']}:null,
  leanPeak:leanPeak?{t:leanPeak.t,value:leanPeak.lean}:null,
  closest:close?{t:close.t,dist:close.hands}:null,elbow,knee,stance,lean,
  reviewTimes:[...new Set([frames[0].t,peak?.t,close?.t,frames.at(-1).t].filter(Number.isFinite))].sort((a,b)=>a-b)};
}
function coaching(report,role) {
 const s=report.summary||report;
 const p=s.peak, l=s.leanPeak, c=s.closest;
 let items=[];
 if(role==='bowling'){
  if(p)items.push({title:'Review your overhead movement',text:'At '+p.t.toFixed(2)+' s your '+s.arm+' wrist is highest relative to the head'+(Number.isFinite(p.elbow)?', with an estimated elbow angle of '+Math.round(p.elbow)+'°':'')+'. Review this frame and the neighboring frames with a coach. The release moment and bowling legality cannot be determined from this estimate.'});
  if(l)items.push({title:'Check delivery stride and balance',text:'Your largest estimated torso lean was '+Math.round(l.value)+'° at '+l.t.toFixed(2)+' s. Compare how your body moves into and out of that frame. Try slow, controlled run-ups with a comfortable finish.'});
 }else if(role==='batting'){
  if(c)items.push({title:'Review the two-handed movement',text:'Your wrists were closest at '+c.t.toFixed(2)+' s ('+round(c.dist,2)+' torso lengths apart). Review your hand position and bat path at that moment. Ball contact and shot selection require visible bat/ball evidence.'});
  if(l)items.push({title:'Check your stance and recovery',text:'Your largest projected torso lean was '+Math.round(l.value)+'° at '+l.t.toFixed(2)+' s. Review balance through the shot and reset. Try controlled shadow drives.'});
 }else if(role==='fielding'){
  if(l)items.push({title:'Review gather and throwing posture',text:'At '+l.t.toFixed(2)+' s your projected torso lean reached '+Math.round(l.value)+'°. Review footwork, gather and recovery around that frame; use slow ground-ball practice.'});
 }else if(role==='wicketkeeping'){
  if(s.knee)items.push({title:'Review crouch and recovery',text:'Visible knee angles ranged '+s.knee.min+'–'+s.knee.max+'°. Review stance and movement between the sampled frames. Try soft-hand collection and reset drills at a comfortable pace.'});
 }
 if(!items.length)items.push({title:'Review your movement',text:'Use the visible landmark measurements to identify frames for an in-person coaching review. Record a single skill to get more targeted guidance.'});
 items.push({title:'Improve the next recording',text:s.coverage<70?'Landmarks were tracked in '+s.coverage+'% of samples. Keep your whole body in frame and reduce background movement.':'Landmarks were tracked in '+s.coverage+'% of samples. Record another clip from the same camera position to compare the same measurements.'});
 return items;
}
async function getModel(){
 if(!modelPromise)modelPromise=(async()=>{
  const {FilesetResolver,PoseLandmarker}=await import(ROOT+'vision_bundle.mjs');
  const fs=await FilesetResolver.forVisionTasks(ROOT+'wasm');
  return PoseLandmarker.createFromOptions(fs,{baseOptions:{modelAssetPath:ROOT+'pose_landmarker_lite.task',delegate:'CPU'},runningMode:'IMAGE',numPoses:2,minPoseDetectionConfidence:.5,minPosePresenceConfidence:.5,minTrackingConfidence:.5,outputSegmentationMasks:false});
 })().catch(e=>{modelPromise=null;throw e});
 return modelPromise;
}
function eventOnce(el,event,timeout=14000){
 return new Promise((resolve,reject)=>{
  let timer;const clear=()=>{clearTimeout(timer);el.removeEventListener(event,ok);el.removeEventListener('error',bad)};
  const ok=()=>{clear();resolve()};const bad=()=>{clear();reject(Error('The video could not be decoded. Try MP4 with H.264 video.'))};
  el.addEventListener(event,ok,{once:true});el.addEventListener('error',bad,{once:true});
  timer=setTimeout(()=>{clear();reject(Error('Video decoding timed out. Try a shorter MP4 clip.'))},timeout);
 });
}
async function seek(video,time){
 if(Math.abs(video.currentTime-time)<.007&&video.readyState>=2)return;
 const wait=eventOnce(video,'seeked');video.currentTime=time;await wait;
}
function overlay(canvas,landmarks){
 const ctx=canvas.getContext('2d');ctx.lineWidth=Math.max(2,canvas.width/230);ctx.strokeStyle='#b8f75e';
 connections.forEach(([a,b])=>{if(valid(landmarks[a])&&valid(landmarks[b])){ctx.beginPath();ctx.moveTo(landmarks[a].x*canvas.width,landmarks[a].y*canvas.height);ctx.lineTo(landmarks[b].x*canvas.width,landmarks[b].y*canvas.height);ctx.stroke()}});
 landmarks.forEach((p,i)=>{if(i>=11&&valid(p)){ctx.beginPath();ctx.fillStyle='#e4ffb9';ctx.arc(p.x*canvas.width,p.y*canvas.height,Math.max(2,canvas.width/160),0,2*Math.PI);ctx.fill()}});
}
async function analyze(file,{onProgress=()=>{},isCancelled=()=>false,requestedRole="",style=""}={}){
 if(!file)throw Error('Choose a video first.');
 let video=document.createElement('video'),url=URL.createObjectURL(file);
 video.muted=true;video.playsInline=true;video.preload='auto';video.src=url;
 try{
  onProgress('Reading video…',2);
  if(video.readyState<1)await eventOnce(video,'loadedmetadata');
  const duration=video.duration;
  if(!Number.isFinite(duration)||duration<.7)throw Error('Record at least one second of action.');
  if(duration>90)throw Error('Trim the clip to 90 seconds or less, ideally one complete action.');
  if(!video.videoWidth||!video.videoHeight)throw Error('No visible video track found.');
  if(isCancelled())throw Error('Analysis cancelled');
  onProgress('Loading pose AI on your device…',6);
  let model;try{model=await getModel()}catch(e){console.error(e);throw Error('Could not start the local pose model. Check your connection and try again in Chrome. No report was generated.')}
  const canvas=document.createElement('canvas'),scale=Math.min(1,720/Math.max(video.videoWidth,video.videoHeight));
  canvas.width=Math.round(video.videoWidth*scale);canvas.height=Math.round(video.videoHeight*scale);
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const count=Math.min(48,Math.max(18,Math.ceil(duration*9))),frames=[];let multiple=0;
  let sampled=0;
  async function analyzeAt(t){
   if(isCancelled())throw Error('Analysis cancelled');
   await seek(video,t);ctx.drawImage(video,0,0,canvas.width,canvas.height);
   const res=model.detect(canvas);sampled++;
   if(res.landmarks?.length>1){multiple++;return;}
   if(res.landmarks?.length===1){
    const f=frameMetrics(res.landmarks[0],canvas.width/canvas.height,t);
    if(f){f.src=canvas.toDataURL('image/jpeg',.70);frames.push(f)}
   }
  }
  for(let i=0;i<count;i++){
   const t=Math.max(.015,Math.min(duration-.025,(i+.35)*duration/count));
   await analyzeAt(t);
   onProgress('Scanning action… '+(i+1)+'/'+count,10+Math.round((i+1)/count*50));
   await delay();
  }
  let pre=summarize(frames,sampled,duration,multiple);
  let side=requestedRole==='bowling'&&/^left/i.test(style)?'left':requestedRole==='bowling'&&/^right/i.test(style)?'right':pre.guess.arm||pre.arm||'right';
  // Second pass: refine the delivery window rather than returning only sparse preview frames.
  if(window.CricBowling&&(requestedRole==='bowling'||pre.guess.role==='bowling')){
   const ri=window.CricBowling.releaseCandidate(frames,side);
   if(ri!==null){
    const pivot=frames[ri].t,lo=Math.max(.015,pivot-2.05),hi=Math.min(duration-.025,pivot+1.05);
    const fineCount=Math.min(55,Math.max(12,Math.ceil((hi-lo)*24)));
    for(let i=0;i<fineCount;i++){
     const t=lo+(hi-lo)*i/Math.max(1,fineCount-1);
     if(!frames.some(f=>Math.abs(f.t-t)<.014))await analyzeAt(t);
     onProgress('Refining delivery phases… '+(i+1)+'/'+fineCount,60+Math.round((i+1)/fineCount*33));
     await delay();
    }
   }
  }
  frames.sort((a,b)=>a.t-b.t);
  const summary=summarize(frames,sampled,duration,multiple),images=[];
  if(window.CricBowling){summary.bowlingArmSide=side;summary.bowlingPhases=window.CricBowling.makePhases(frames,side);}
  for(const t of summary.reviewTimes){
   if(isCancelled())throw Error('Analysis cancelled');
   const f=frames.find(f=>f.t===t);if(!f)continue;
   await seek(video,t);ctx.drawImage(video,0,0,canvas.width,canvas.height);overlay(canvas,f.landmarks);
   images.push({t:round(t,2),src:canvas.toDataURL('image/jpeg',.79)});
  }
  onProgress('Report ready',100);return {summary,images,frames};
 }finally{video.removeAttribute('src');video.load();URL.revokeObjectURL(url);}
}
async function analyzeFrame(file,t){
 if(!file||!Number.isFinite(t))throw Error('Choose a valid video timestamp.');
 const video=document.createElement('video'),url=URL.createObjectURL(file);
 video.muted=true;video.playsInline=true;video.preload='auto';video.src=url;
 try{
  if(video.readyState<1)await eventOnce(video,'loadedmetadata');
  if(!Number.isFinite(video.duration)||t<0||t>video.duration)throw Error('Timestamp is outside the video.');
  const target=Math.max(.015,Math.min(video.duration-.025,t));
  await seek(video,target);
  const model=await getModel(),c=document.createElement('canvas'),scale=Math.min(1,960/Math.max(video.videoWidth,video.videoHeight));
  c.width=Math.round(video.videoWidth*scale);c.height=Math.round(video.videoHeight*scale);
  c.getContext('2d',{willReadFrequently:true}).drawImage(video,0,0,c.width,c.height);
  const res=model.detect(c);if(res.landmarks?.length!==1)throw Error('Exactly one clear athlete is needed at this timestamp.');
  const f=frameMetrics(res.landmarks[0],c.width/c.height,target);
  if(!f)throw Error('Torso landmarks are not clear at this timestamp.');
  f.src=c.toDataURL('image/jpeg',.83);return f;
 }finally{video.removeAttribute('src');video.load();URL.revokeObjectURL(url);}
}
window.CricPose={analyze,analyzeFrame,frameMetrics,summarize,classify,coaching,round};
})();
