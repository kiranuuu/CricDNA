/* Bowling delivery phase review. Estimates are derived from image-plane pose landmarks,
   not a trained phase classifier or ball tracking model. */
(function(){
'use strict';
const $=s=>document.querySelector(s);
const ok=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&(p.visibility??1)>=.52&&(p.presence??1)>=.35;
const fmt=v=>Number.isFinite(v)?Math.round(v)+'°':'—';
const n=v=>Number.isFinite(v)?Number(v.toFixed(2)):null;
const ids={left:{s:11,e:13,w:15,h:23,k:25,a:27},right:{s:12,e:14,w:16,h:24,k:26,a:28}};
const other=s=>s==='left'?'right':'left';
const definitions=[
 {id:'jump',title:'Jump / gather',hint:'Airborne or gather candidate',focus:'knees',review:'Review the gather and whether your body is balanced before the delivery stride.',drill:'Practise controlled, low-intensity gather steps into a balanced landing. Do not force extra jump height.'},
 {id:'load',title:'Bowling-arm load',hint:'Pre-release arm loading candidate',focus:'arms',review:'Review the bowling elbow, shoulder-to-wrist position and torso before the arm rotates forward.',drill:'Use slow shadow deliveries to rehearse your normal arm-loading motion with a consistent rhythm.'},
 {id:'lead',title:'Non-bowling arm',hint:'Lead-arm lift candidate',focus:'arms',review:'Review how your opposite arm reaches, then moves down as the bowling arm comes through.',drill:'Rehearse the lead-arm movement slowly and check control on video; do not force a fixed arm angle.'},
 {id:'landing',title:'Front-foot landing',hint:'Possible front-foot contact',focus:'knees',review:'Review the opposite-side knee and landing alignment. Foot contact is not automatically verified.',drill:'Use a comfortable delivery-stride drill, with a stable landing and natural follow-through.'},
 {id:'release',title:'Ball release',hint:'Bowling-wrist release candidate',focus:'arms',review:'Review the arm angle and wrist location near release. The actual ball release must be confirmed visually.',drill:'Use controlled target deliveries and repeat the same camera view to compare your hand position.'},
 {id:'follow',title:'Follow-through',hint:'Post-release recovery candidate',focus:'all',review:'Review the bowling-side arm descent, both knees and torso as momentum continues after release.',drill:'Bowl at a comfortable intensity and let your movement finish naturally; avoid abruptly stopping your body.'}
];
function point(f,i){let p=f?.landmarks?.[i];return ok(p)?{x:p.x*f.aspect,y:p.y}:null;}
function angle(a,b,c){
 if(!a||!b||!c)return null;
 const ux=a.x-b.x,uy=a.y-b.y,vx=c.x-b.x,vy=c.y-b.y;
 const d=Math.hypot(ux,uy)*Math.hypot(vx,vy);
 return d>.000001?Math.acos(Math.max(-1,Math.min(1,(ux*vx+uy*vy)/d)))*180/Math.PI:null;
}
function armInclination(f,side,part='arm'){
 const i=ids[side],a=point(f,part==='forearm'?i.e:i.s),b=point(f,i.w);
 if(!a||!b)return null;
 const length=Math.hypot(a.x-b.x,a.y-b.y);
 return length>.000001?Math.acos(Math.max(-1,Math.min(1,(a.y-b.y)/length)))*180/Math.PI:null;
}
function metrics(f,arm){
 const a=ids[arm],b=ids[other(arm)],w=f?.landmarks?.[a.w],head=f?.landmarks?.[0];
 return {bowlingElbow:angle(point(f,a.s),point(f,a.e),point(f,a.w)),leadElbow:angle(point(f,b.s),point(f,b.e),point(f,b.w)),
  bowlingArm:armInclination(f,arm),leadArm:armInclination(f,other(arm)),forearm:armInclination(f,arm,'forearm'),
  leftKnee:angle(point(f,23),point(f,25),point(f,27)),rightKnee:angle(point(f,24),point(f,26),point(f,28)),
  trunk:f.lean,frontKnee:arm==='right'?angle(point(f,23),point(f,25),point(f,27)):angle(point(f,24),point(f,26),point(f,28)),
  wristX:ok(w)?n(w.x*100):null,wristY:ok(w)?n(w.y*100):null,
  wristHeight:ok(w)&&ok(head)&&Number.isFinite(f.scale)&&f.scale>.000001?n((head.y-w.y)/f.scale):null,stance:Number.isFinite(f.stance)?n(f.stance):null};
}
function best(frames,lo,hi,score){
 let result=null,b=-Infinity;
 for(let i=0;i<frames.length;i++){
  const f=frames[i];if(f.t<lo||f.t>hi)continue;
  const v=score(f,i);if(Number.isFinite(v)&&v>b){b=v;result=i}
 }
 return result;
}
const high=(f,side)=>f[side==='left'?'lHigh':'rHigh'];
const elbow=(f,side)=>f[side==='left'?'lElbow':'rElbow'];
function releaseCandidate(frames,arm){
 return best(frames,-Infinity,Infinity,f=>{
  const h=high(f,arm);if(!Number.isFinite(h))return -Infinity;
  const e=elbow(f,arm);return h+.15*(Number.isFinite(e)?e/180:0);
 });
}
function makePhases(frames,arm){
 if(!frames?.length)return [];
 const ri=releaseCandidate(frames,arm);
 if(ri===null)return definitions.map(d=>({...d,index:null,t:null,metrics:null,status:'Unavailable',reason:'Bowling wrist was not reliably visible.'}));
 const r=frames[ri],start=frames[0].t,end=frames.at(-1).t,front=ids[other(arm)],lead=other(arm);
 const windowStart=Math.max(start,r.t-2.5),minGap=.025;
 const jump=best(frames,windowStart,r.t-.18,f=>{
  const hip=f.hip?.y;const la=point(f,27),ra=point(f,28);
  if(!Number.isFinite(hip)||!la||!ra)return -Infinity;
  // Higher hips and feet in a fixed camera view provide a review candidate, not flight detection.
  return -(hip+.4*Math.max(la.y,ra.y));
 });
 const j=jump===null?windowStart:frames[jump].t;
 const load=best(frames,Math.min(j,r.t-.1),r.t-minGap,f=>{
  const e=elbow(f,arm),h=high(f,arm);if(!Number.isFinite(e)||!Number.isFinite(h))return -Infinity;
  return (180-e)/90-.22*h;
 });
 const leadIndex=best(frames,windowStart,r.t-minGap,f=>{
  const h=high(f,lead);return Number.isFinite(h)?h:-Infinity;
 });
 const landing=best(frames,Math.max(j,r.t-.60),r.t-minGap,(f,i)=>{
  const a=point(f,front.a);if(!a)return -Infinity;
  const prev=i?point(frames[i-1],front.a):null;
  const speed=prev?Math.hypot(a.x-prev.x,a.y-prev.y)/Math.max(.025,f.t-frames[i-1].t):.2;
  return a.y-.025*speed;
 });
 const follow=best(frames,r.t+minGap,Math.min(end,r.t+1.6),f=>{
  const h=high(f,arm);if(!Number.isFinite(h))return -Infinity;return -h+.002*(f.lean||0);
 });
 const candidates=[jump,load,leadIndex,landing,ri,follow];
 return definitions.map((d,i)=>{
  const index=candidates[i],f=index===null?null:frames[index],m=f?metrics(f,arm):null;
  return {...d,index,t:f?n(f.t):null,metrics:m,status:f?'Pose-estimated':'Unavailable',
   reason:!f?'No usable landmark frame in the expected phase window.':d.id==='release'?'Highest observed bowling-wrist position; not a detected ball release.':
    d.id==='jump'?'Higher projected hips and ankles before the release candidate; airborne contact is not verified.':
    d.id==='landing'?'Low, relatively stable opposite-side ankle before the release candidate; foot contact is not verified.':
    d.id==='load'?'Bowling-arm elbow flexion and wrist position before the release candidate.':
    d.id==='lead'?'Highest visible opposite-side wrist before the release candidate.':
    'Bowling wrist descends after the release candidate.'};
 });
}
function replacePhase(phases,id,frames,index,arm){
 const d=definitions.find(x=>x.id===id),f=frames[index];if(!d||!f)return phases;
 return phases.map(p=>p.id===id?{...d,index,t:n(f.t),metrics:metrics(f,arm),status:'Manually selected',reason:'You selected this sampled video frame for the phase. Inspect the footage for actual timing.'}:p);
}
function phaseHTML(report,active,frameIndex,layer){
 const phases=report.summary.bowlingPhases||[];
 if(!phases.length)return '<section class="panel section"><h2>Bowling phase review</h2><p class="muted">Run a new video analysis to generate phase measurements.</p></section>';
 const phase=phases.find(x=>x.id===active)||phases[0], frames=report.frames||[];
 const idx=Number.isInteger(frameIndex)&&frames[frameIndex]?frameIndex:(phase.index??(frames.length?0:null)),frame=frames[idx],m=frame?metrics(frame,report.summary.bowlingArmSide):phase.metrics;
 const esc=x=>String(x??'').replace(/[&<>"']/g,z=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[z]));
 const lab=(label,val)=>'<div class="bl-measure"><span>'+label+'</span><b>'+fmt(val)+'</b></div>';
 let releaseBlock=phase.id==='release'&&m?'<div class="bl-release"><h3>Release position (image plane)</h3><div class="bl-angles"><div class="bl-measure"><span>Bowling wrist in frame</span><b>'+(Number.isFinite(m.wristX)?m.wristX+'%, '+m.wristY+'%':'Not visible')+'</b><small>Position from left, top</small></div><div class="bl-measure"><span>Forearm from upward vertical</span><b>'+fmt(m.forearm)+'</b></div></div><p class="muted">The wrist position is a release proxy. This model does not see the ball. A visible ball release can be marked manually below.</p>'+
 (frame?'<button class="btn secondary small" id="markBallStart">Mark visible ball position</button> <button class="btn secondary small" id="clearBallMark">Clear marks</button><div id="ballMarkStatus" class="muted"></div>':'')+
 (report.summary.ballMark?'<p><b>Manual ball mark:</b> '+report.summary.ballMark.x.toFixed(1)+'% from left, '+report.summary.ballMark.y.toFixed(1)+'% from top at '+report.summary.ballMark.t.toFixed(2)+'s.</p>':'')+
 (report.summary.ballDirection?'<p><b>Manual projected ball direction:</b> '+Math.abs(report.summary.ballDirection.angle).toFixed(1)+'° '+(report.summary.ballDirection.angle>=0?'above':'below')+' horizontal, '+report.summary.ballDirection.direction+'. From two manually marked positions; not calibrated speed or 3D launch angle.</p>':'')+'</div>':'';
 return '<section class="panel bowling-lab" id="bowlingLab"><div class="section-head"><div><h2>Bowling biomechanics lab</h2><p class="muted">Six delivery phases · '+esc(report.summary.bowlingArmSide)+'-arm · adjustable estimates</p></div><span class="tag">Video landmarks</span></div><div class="field bowling-arm-select"><label for="bowlingSide">Bowling arm (confirm)</label><select id="bowlingSide"><option value="right" '+(report.summary.bowlingArmSide==='right'?'selected':'')+'>Right arm</option><option value="left" '+(report.summary.bowlingArmSide==='left'?'selected':'')+'>Left arm</option></select></div>'+
 '<div class="notice">The phases are pose-based candidates, not verified ball or foot-contact events. Review and correct them. Angles are projected in 2D; there is no universal perfect angle.</div>'+
 '<div class="bl-timeline">'+phases.map(p=>'<button class="bl-phase '+(p.id===phase.id?'active':'')+'" data-bphase="'+p.id+'"><b>'+esc(p.title)+'</b><span>'+(p.t===null?'Not found':p.t.toFixed(2)+'s')+'</span><small>'+esc(p.status)+'</small></button>').join('')+'</div>'+
 '<div class="bl-layout"><div class="bl-view"><div class="section-head"><h3>'+esc(phase.title)+'</h3><span class="tag">'+(frame?frame.t.toFixed(2)+'s':phase.t===null?'No frame':phase.t.toFixed(2)+'s')+'</span></div>'+
 (frame?'<div class="bl-canvas-wrap"><canvas id="bowlingCanvas" role="img" aria-label="Actual video frame with measured joint angle overlays"></canvas></div><div class="bl-legend"><span><i class="bow"></i> B · bowling elbow</span><span><i class="lead"></i> NB · non-bowling elbow</span><span><i class="knee"></i> L/R · knees</span></div><div class="bl-layer"><button class="tab '+(layer==='all'?'active':'')+'" data-blayer="all">All landmarks</button><button class="tab '+(layer==='arms'?'active':'')+'" data-blayer="arms">Arms</button><button class="tab '+(layer==='knees'?'active':'')+'" data-blayer="knees">Knees</button></div><div class="bl-scrub"><button class="btn secondary small" id="phasePrev" aria-label="Previous measured frame">‹</button><input id="phaseScrub" aria-label="Measured video frame" type="range" min="0" max="'+(frames.length-1)+'" step="1" value="'+idx+'"><button class="btn secondary small" id="phaseNext" aria-label="Next measured frame">›</button></div><div class="bl-frame-meta"><span>Frame '+(idx+1)+' / '+frames.length+'</span><span>'+frame.t.toFixed(2)+'s</span></div><button class="btn small" id="setPhaseFrame">Use this frame for '+esc(phase.title)+'</button><div class="bl-exact"><div class="field"><label for="exactFrameTime">Review a specific timestamp (seconds)</label><input type="number" id="exactFrameTime" min="0" max="'+report.summary.duration+'" step="0.001" value="'+frame.t.toFixed(3)+'"></div><button class="btn secondary small" id="analyzeExactFrame">Measure frame</button></div><p class="muted">Enter a time from the original video to inspect a finer frame, then assign it to this phase.</p>':'<div class="empty">This phase has no reliable frame. Choose another phase or analyze a clearer clip.</div>')+
 '<p class="muted">'+esc(phase.reason)+'</p></div><div class="bl-details"><h3>Joint angles at this frame</h3>'+
 (m?'<div class="bl-angles">'+lab('Bowling elbow',m.bowlingElbow)+lab('Non-bowling elbow',m.leadElbow)+lab('Bowling arm from vertical',m.bowlingArm)+lab('Non-bowling arm from vertical',m.leadArm)+lab('Left knee',m.leftKnee)+lab('Right knee',m.rightKnee)+lab('Torso lean',m.trunk)+lab('Opposite-side knee',m.frontKnee)+'</div>':'<p class="muted">Landmarks not visible.</p>')+
 '<p class="muted">Elbow: shoulder–elbow–wrist. Knee: hip–knee–ankle. Arm angle: shoulder-to-wrist from upward vertical.</p><div class="coach-tip"><h3>What to review</h3><p>'+esc(phase.review)+'</p></div>'+releaseBlock+'</div></div>'+
 '<div class="bl-summary"><h3>Phase measurements at a glance</h3><div class="table-wrap"><table><thead><tr><th>Phase</th><th>Time</th><th>Bowling elbow</th><th>Lead elbow</th><th>Left knee</th><th>Right knee</th><th>Arm angle</th></tr></thead><tbody>'+phases.map(p=>'<tr><td>'+esc(p.title)+'</td><td>'+(p.t===null?'—':p.t.toFixed(2)+'s')+'</td><td>'+fmt(p.metrics?.bowlingElbow)+'</td><td>'+fmt(p.metrics?.leadElbow)+'</td><td>'+fmt(p.metrics?.leftKnee)+'</td><td>'+fmt(p.metrics?.rightKnee)+'</td><td>'+fmt(p.metrics?.bowlingArm)+'</td></tr>').join('')+'</tbody></table></div></div><div class="spacer"></div><button class="btn" data-page="coach">Ask coach about your bowling phases</button></section>';
}
let drawNonce=0;
function drawFrame(report,index,layer){
 const canvas=$('#bowlingCanvas'),f=report.frames?.[index];if(!canvas||!f?.src)return;const nonce=++drawNonce;
 const image=new Image();image.onload=()=>{
  if(nonce!==drawNonce||!canvas.isConnected)return;
  canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
  const c=canvas.getContext('2d');c.drawImage(image,0,0);const w=canvas.width,h=canvas.height,arm=report.summary.bowlingArmSide,lead=other(arm);
  const xy=i=>{const p=f.landmarks[i];return ok(p)?[p.x*w,p.y*h]:null};
  const palette={bow:'#c1fc69',lead:'#55e2e0',knee:'#ffc879'};
  const stroke=(a,b,color)=>{let p=xy(a),q=xy(b);if(!p||!q)return;c.beginPath();c.strokeStyle=color;c.lineWidth=Math.max(2,w/250);c.moveTo(...p);c.lineTo(...q);c.stroke();[p,q].forEach(v=>{c.beginPath();c.fillStyle=color;c.arc(v[0],v[1],Math.max(3,w/175),0,Math.PI*2);c.fill()});};
  const label=(a,b,d,color,name)=>{
   const u=xy(a),v=xy(b),z=xy(d);if(!u||!v||!z)return;
   const ang=angle({x:u[0],y:u[1]},{x:v[0],y:v[1]},{x:z[0],y:z[1]});
   if(ang===null)return;
   const r=Math.max(14,w/42),p=Math.atan2(u[1]-v[1],u[0]-v[0]),q=Math.atan2(z[1]-v[1],z[0]-v[0]);let delta=(q-p+Math.PI*3)%(Math.PI*2)-Math.PI;
   c.beginPath();c.strokeStyle=color;c.lineWidth=Math.max(2,w/300);c.arc(v[0],v[1],r,p,p+delta,delta<0);c.stroke();
   const fs=Math.max(11,Math.round(Math.min(w,h)/24));c.font='bold '+fs+'px system-ui';const str=name+' '+Math.round(ang)+'°',tw=c.measureText(str).width+12;
   const x=Math.max(3,Math.min(w-tw-3,v[0]+(v[0]<w/2?12:-tw-12))),y=Math.max(fs+6,Math.min(h-8,v[1]-8));
   c.fillStyle='#0b1419e8';c.fillRect(x,y-fs-5,tw,fs+10);c.fillStyle=color;c.fillText(str,x+6,y);
  };
  const a=ids[arm],b=ids[lead];if(layer==='all'||layer==='arms'){
   stroke(a.s,a.e,palette.bow);stroke(a.e,a.w,palette.bow);stroke(b.s,b.e,palette.lead);stroke(b.e,b.w,palette.lead);
   label(a.s,a.e,a.w,palette.bow,'B');label(b.s,b.e,b.w,palette.lead,'NB');
  }
  if(layer==='all'||layer==='knees'){
   stroke(23,25,palette.knee);stroke(25,27,palette.knee);stroke(24,26,palette.knee);stroke(26,28,palette.knee);
   label(23,25,27,palette.knee,'L');label(24,26,28,palette.knee,'R');
  }
  if(layer==='all'){stroke(11,12,'#dce8e2');stroke(11,23,'#dce8e2');stroke(12,24,'#dce8e2');stroke(23,24,'#dce8e2')}
  const mark=[report.summary.ballMark,report.summary.ballSecondMark].find(m=>m&&Math.abs(m.t-f.t)<.008);if(mark){c.strokeStyle='#ffd073';c.lineWidth=3;c.beginPath();c.arc(mark.x/100*w,mark.y/100*h,10,0,Math.PI*2);c.stroke();c.fillStyle='#ffd073';c.fillText('Ball (manual)',Math.min(w-120,mark.x/100*w+12),Math.max(20,mark.y/100*h-10))}
 };
 image.src=f.src;
}
function ballMark(summary,frame,x,y){
 const mark={x:n(x),y:n(y),t:n(frame.t),aspect:frame.aspect};
 if(!summary.ballMark){summary.ballMark=mark;summary.ballSecondMark=null;summary.ballDirection=null;return 'Ball position marked. Move to a later frame where the ball is visible and mark it again to estimate projected flight direction.';}
 if(frame.t<=summary.ballMark.t+.008)return 'Select a later sampled frame before marking the second ball position.';
 const a=summary.ballMark,dx=(mark.x-a.x)*frame.aspect,dy=a.y-mark.y;
 if(Math.hypot(dx,dy)<.15)return 'The two marks are too close. Use a later frame with a visibly displaced ball.';
 summary.ballSecondMark=mark;summary.ballDirection={angle:Math.atan2(dy,Math.abs(dx))*180/Math.PI,direction:dx>=0?'rightward':'leftward'};
 return 'Second ball point marked. Projected image-plane direction calculated.';
}
function coachingAnswer(question,ctx){
 const s=ctx.summary,p=s.bowlingPhases||[],q=question.toLowerCase(),file=ctx.fileName||'this video';
 if(!p.length)return 'This saved report does not contain phase measurements. Re-analyze the bowling clip to obtain the six delivery phases.';
 const get=id=>p.find(x=>x.id===id);
 const phaseIds=[];
 if(/jump|gather|airborne|take.off/.test(q))phaseIds.push('jump');
 if(/load|cock|backlift/.test(q))phaseIds.push('load');
 if(/non[ -]?bowling|lead arm|front arm|opposite arm|left arm/.test(q))phaseIds.push('lead');
 if(/land|front.foot|brace|plant|stride/.test(q))phaseIds.push('landing');
 if(/releas|wrist|ball point/.test(q))phaseIds.push('release');
 if(/follow.through|finish|recovery|deceler/.test(q))phaseIds.push('follow');
 const advice=/improv|correct|drill|practice|train|fix|better|work on|recommend/.test(q);
 const describe=x=>{
  if(!x?.metrics)return (x?.title||'Phase')+': no reliable frame. Select a visible frame in the lab.';
  const m=x.metrics,head=x.title+' at '+x.t.toFixed(2)+'s ('+x.status+'). ';
  let evidence;
  if(/knee|leg/.test(q))evidence='Left knee '+fmt(m.leftKnee)+', right knee '+fmt(m.rightKnee)+', opposite-side knee '+fmt(m.frontKnee)+'.';
  else if(/non[ -]?bowling|lead arm|front arm|opposite arm/.test(q)||x.id==='lead')evidence='Non-bowling elbow '+fmt(m.leadElbow)+', lead arm '+fmt(m.leadArm)+' from upward vertical; bowling elbow '+fmt(m.bowlingElbow)+'.';
  else if(x.id==='release')evidence='Bowling elbow '+fmt(m.bowlingElbow)+', shoulder-to-wrist arm '+fmt(m.bowlingArm)+' from upward vertical, forearm '+fmt(m.forearm)+', wrist at '+(m.wristX===null?'not visible':m.wristX+'% from left / '+m.wristY+'% from top')+'. '+(s.ballMark?'You marked the visible ball at '+s.ballMark.x+'%, '+s.ballMark.y+'% at '+s.ballMark.t+'s.':'No actual ball point detected; the wrist is only a proxy.')+(s.ballDirection?' Manually marked image-plane flight direction: '+Math.abs(s.ballDirection.angle).toFixed(1)+'° '+(s.ballDirection.angle>=0?'above':'below')+' horizontal, '+s.ballDirection.direction+'.':'');
  else if(x.id==='jump'||x.id==='landing')evidence='Left knee '+fmt(m.leftKnee)+', right knee '+fmt(m.rightKnee)+', torso lean '+fmt(m.trunk)+', bowling elbow '+fmt(m.bowlingElbow)+'.';
  else if(/elbow|arm/.test(q)||x.id==='load')evidence='Bowling elbow '+fmt(m.bowlingElbow)+', non-bowling elbow '+fmt(m.leadElbow)+', bowling arm angle '+fmt(m.bowlingArm)+', lead arm angle '+fmt(m.leadArm)+'.';
  else evidence='Bowling elbow '+fmt(m.bowlingElbow)+', left/right knee '+fmt(m.leftKnee)+' / '+fmt(m.rightKnee)+', torso lean '+fmt(m.trunk)+'.';
  return head+evidence+(advice?'\nPractice: '+x.drill:'\nReview: '+x.review);
 };
 if(/speed|km\/?h|kph|pace|velocity/.test(q)&&!/run.up|phase/.test(q)&&!phaseIds.length)return 'I cannot measure your ball speed from pose landmarks. For '+file+', review '+describe(get('release'))+'\n'+describe(get('follow'))+'\nFor measured pace we need calibrated ball tracking or a radar reading.';
 if(/accuracy|line and length|line|length|target|swing|seam|spin rate|rpm|rotation/.test(q)&&!phaseIds.length)return 'The current video model tracks your body, not the ball trajectory, pitch location, seam or spin. I cannot judge '+(/accuracy|line|length|target/.test(q)?'line and length':'ball movement')+' directly. '+describe(get('release'))+'\nRecord a fixed target and compare successful deliveries alongside these pose measurements.';
 if(/illegal|legality|legal|chuck|throwing/.test(q))return 'I cannot determine bowling legality from these projected pose angles. '+describe(get('release'))+'\nA validated assessment requires accurate release timing, calibrated motion and a qualified assessment; this is only a video-review estimate.';
 if(phaseIds.length)return 'From '+file+':\n\n'+[...new Set(phaseIds)].map(id=>describe(get(id))).join('\n\n')+'\n\nThese are sampled 2D angles, not a validated ideal-angle prescription.';
 if(/knee|leg/.test(q))return 'Knee-angle sequence from '+file+':\n'+p.map(x=>x.title+' '+(x.t===null?'—':x.t.toFixed(2)+'s')+': L '+fmt(x.metrics?.leftKnee)+' / R '+fmt(x.metrics?.rightKnee)).join('\n')+'\nReview the jump, possible landing and follow-through frames. '+(advice?get('landing').drill:'Foot impact and true 3D knee motion are not measured.');
 if(/elbow|arm angle|arm position/.test(q))return 'Arm-angle sequence from '+file+':\n'+p.map(x=>x.title+': bowling elbow '+fmt(x.metrics?.bowlingElbow)+', lead elbow '+fmt(x.metrics?.leadElbow)+', bowling arm '+fmt(x.metrics?.bowlingArm)).join('\n')+'\nThe arm angle is relative to upward vertical, not the ball-flight angle.';
 if(/balance|torso|trunk|lean|posture/.test(q))return 'Projected torso lean from '+file+':\n'+p.map(x=>x.title+': '+fmt(x.metrics?.trunk)).join('\n')+'\n'+describe(get('landing'))+'\n'+describe(get('follow'));
 if(/practice|routine|plan|train/.test(q))return 'Phase-oriented practice for your clip:\n'+['jump','load','lead','landing','release','follow'].map(id=>{const x=get(id);return '• '+x.title+(x.t===null?'': ' ('+x.t.toFixed(2)+'s)')+': '+x.drill}).join('\n')+'\nKeep intensity comfortable and review footage.';
 if(/compare|professional|\bpro\b|match|bumrah|malinga/.test(q))return 'I can compare your own six phase measurements across clips. I cannot yet give a real professional similarity score without labeled reference footage. Start with your load, release and follow-through timings.';
 if(/what does|report|summar|review|improv|wrong|issue|weak|mistake|rate|score|feedback|overall|analysis/.test(q))return 'Your clip has '+s.usable+' usable pose samples. Phase review:\n\n'+['jump','load','lead','landing','release','follow'].map(id=>describe(get(id))).join('\n\n')+'\nI cannot assign a validated skill score or claim a biomechanical defect from one 2D video.';
 return 'I can answer specific questions about the detected bowling phases in '+file+'. Ask me about jump height cues, load-up, non-bowling arm, front-foot landing, either knee angle, estimated ball release position, or follow-through. For ball speed, swing or legality I can explain what is not measurable.';
}
window.CricBowling={definitions,metrics,releaseCandidate,makePhases,replacePhase,phaseHTML,drawFrame,ballMark,coachingAnswer,fmt};
})();
