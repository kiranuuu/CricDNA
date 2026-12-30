// A deliberately illustrative 2D motion viewer. No inference, athlete likeness or real measurements.
(function(){
let animationId=0,active=null;
const joints=['head','neck','ls','rs','le','re','lw','rw','lh','rh','lk','rk','la','ra'];
const segments=[[0,1],[1,2],[1,3],[2,3],[2,4],[4,6],[3,5],[5,7],[2,8],[3,9],[8,9],[8,10],[10,12],[9,11],[11,13]];
// Head, neck, shoulders, elbows, wrists, hips, knees, ankles.
const base=[[50,15],[50,26],[42,29],[58,29],[38,42],[62,42],[40,55],[60,55],[45,55],[55,55],[43,72],[60,72],[40,91],[65,91]];
const poses={
 bowling:[
 [[45,15],[46,27],[38,30],[54,29],[34,42],[61,38],[38,51],[56,47],[44,55],[52,55],[41,73],[61,66],[32,91],[72,80]],
 [[46,14],[47,25],[40,29],[55,28],[34,39],[64,20],[39,48],[62,8],[43,54],[53,54],[34,71],[65,73],[25,91],[78,88]],
 [[51,15],[50,26],[43,30],[58,27],[37,42],[65,13],[40,50],[70,2],[45,54],[55,54],[30,72],[76,72],[21,92],[86,92]],
 [[59,23],[55,32],[46,34],[63,32],[38,45],[72,43],[38,57],[69,60],[48,56],[58,56],[42,72],[72,72],[35,91],[83,91]]
 ],
 batting:[
 [[50,16],[50,27],[42,31],[58,31],[40,46],[60,46],[48,53],[56,54],[44,56],[56,56],[37,74],[63,74],[28,91],[72,91]],
 [[48,16],[48,28],[39,32],[57,30],[34,45],[64,42],[45,48],[55,40],[45,57],[55,57],[39,74],[63,74],[32,91],[72,91]],
 [[49,19],[49,29],[39,34],[58,32],[35,45],[62,45],[51,52],[53,54],[44,57],[55,57],[34,73],[68,74],[22,91],[78,92]],
 [[58,15],[55,27],[46,31],[63,29],[40,39],[69,27],[56,26],[61,21],[47,55],[57,56],[35,71],[66,74],[23,92],[77,91]]
 ],
 fielding:[
 base,
 [[40,21],[43,31],[35,33],[51,32],[30,45],[56,43],[35,57],[52,54],[44,56],[53,55],[34,73],[67,70],[23,92],[77,88]],
 [[50,40],[50,48],[42,51],[58,51],[40,65],[60,65],[45,82],[55,82],[42,64],[58,64],[30,78],[70,78],[22,91],[78,91]],
 [[55,15],[55,26],[46,28],[63,28],[38,42],[72,20],[41,52],[78,12],[45,54],[56,55],[30,72],[68,72],[21,91],[80,91]]
 ],
 wicketkeeping:[
 [[50,28],[50,39],[40,42],[60,42],[35,56],[65,56],[43,65],[57,65],[43,61],[57,61],[27,77],[73,77],[25,91],[75,91]],
 [[42,28],[42,39],[33,42],[52,42],[27,55],[59,54],[36,65],[48,65],[36,61],[50,61],[22,78],[67,78],[20,91],[76,91]],
 [[42,29],[43,39],[33,42],[53,42],[31,49],[55,49],[40,54],[45,54],[36,61],[52,61],[19,76],[69,76],[18,91],[75,91]],
 [[50,20],[50,31],[41,35],[59,34],[37,47],[64,48],[45,55],[55,55],[44,56],[56,56],[35,73],[65,73],[29,91],[72,91]]
 ]
};
poses.allrounder=poses.batting;
function drawPose(canvas,role,phase,reference){
if(!canvas)return;let r=canvas.getBoundingClientRect(),w=r.width,h=r.height;if(w<1||h<1)return;
let d=window.devicePixelRatio||1;canvas.width=w*d;canvas.height=h*d;let ctx=canvas.getContext('2d');ctx.scale(d,d);
let color=reference?'#58d9cf':'#b8f75e',grid='#29453c';
ctx.strokeStyle=grid;ctx.lineWidth=1;for(let i=0;i<=10;i++){let y=h*i/10;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();let x=w*i/10;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();}
const ph=Math.max(0,Math.min(3,phase)),a=Math.floor(ph),b=Math.min(3,a+1),t=ph-a,ps=poses[role]||poses.bowling;
let scale=Math.min(w*.84,h*.82)/100,ox=(w-scale*100)/2,oy=h*.12;
let pts=ps[a].map((p,i)=>{let q=ps[b][i],x=p[0]+(q[0]-p[0])*t,y=p[1]+(q[1]-p[1])*t;if(reference){x=50+(x-50)*1.06+(i===7?3:0);y=y+(i===4?-3:0);}return [ox+x*scale,oy+y*scale]});
ctx.strokeStyle='#527b65';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(0,oy+92*scale);ctx.lineTo(w,oy+92*scale);ctx.stroke();
ctx.strokeStyle=color;ctx.lineWidth=4;ctx.lineCap='round';ctx.shadowBlur=12;ctx.shadowColor=color+'66';segments.forEach(([i,j])=>{ctx.beginPath();ctx.moveTo(...pts[i]);ctx.lineTo(...pts[j]);ctx.stroke()});ctx.shadowBlur=0;
pts.forEach((p,i)=>{ctx.fillStyle=i===0?'#142c29':color;ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.arc(p[0],p[1],i===0?Math.max(8,6.3*scale):3.2,0,Math.PI*2);ctx.fill();ctx.stroke()});
if(role==='batting'||role==='allrounder'){const p=pts[7],a1=ph>1.5?-1.2:1.15;ctx.strokeStyle='#d6ba7e';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(...p);ctx.lineTo(p[0]+Math.cos(a1)*35*scale,p[1]+Math.sin(a1)*35*scale);ctx.stroke()}
}
window.mountLab=(role,roleKey,reference)=>{
if(animationId)cancelAnimationFrame(animationId);
const old=document.querySelector('#motionLab');if(old)old.remove();
let parent=document.querySelector('#app'),section=document.createElement('section');section.id='motionLab';section.className='panel lab';section.innerHTML='<div class="lab-top"><div><h2>Motion comparison lab</h2><p class="muted">Interactive phase viewer · illustrative pose diagrams</p></div><span class="tag" id="labPhaseLabel"></span></div><div class="lab-viewport"><div class="lab-frame"><span class="lab-label">Sample athlete pose</span><canvas id="labA" aria-label="Sample technique pose diagram"></canvas></div><div class="lab-frame"><span class="lab-label" id="referenceLabel"></span><canvas id="labB" aria-label="Illustrative reference pose diagram"></canvas></div></div><div class="lab-controls"><button class="btn small secondary" id="labPlay">▶ Play</button><input id="labSlider" type="range" min="0" max="300" value="0" aria-label="Movement phase"><span id="labPct" class="muted">0%</span></div><div class="lab-phase-buttons" id="labPhases"></div><div class="lab-legend"><span><i class="a"></i>Example athlete landmarks</span><span><i class="b"></i>Illustrative reference landmarks</span><span>Not reconstructed from footage</span></div>';
parent.append(section);section.querySelector('#referenceLabel').textContent=reference+' · example';
const canvasA=section.querySelector('#labA'),canvasB=section.querySelector('#labB'),slider=section.querySelector('#labSlider'),phaseLabel=section.querySelector('#labPhaseLabel'),pct=section.querySelector('#labPct'),play=section.querySelector('#labPlay'),phaseButtons=section.querySelector('#labPhases');
role.phases.forEach((p,i)=>{let b=document.createElement('button');b.className='tab';b.textContent=p;b.addEventListener('click',()=>{stop();slider.value=i*100;draw()});phaseButtons.append(b)});
let running=false,last=0;
function draw(){if(!section.isConnected){stop();return;}let ph=Number(slider.value)/100;drawPose(canvasA,roleKey,ph,false);drawPose(canvasB,roleKey,ph,true);let step=Math.min(3,Math.round(ph));phaseLabel.textContent=role.phases[step];pct.textContent=Math.round(ph/3*100)+'%';[...phaseButtons.children].forEach((b,i)=>b.classList.toggle('active',step===i));}
function stop(){running=false;cancelAnimationFrame(animationId);play.textContent='▶ Play';last=0;}
function tick(ts){if(!running||!section.isConnected){stop();return;}if(!last)last=ts;let v=Number(slider.value)+(ts-last)*.053;last=ts;slider.value=v>=300?0:v;draw();animationId=requestAnimationFrame(tick);}
slider.addEventListener('input',()=>{stop();draw()});play.addEventListener('click',()=>{if(running){stop();return;}running=true;play.textContent='Ⅱ Pause';animationId=requestAnimationFrame(tick)});
if(active)window.removeEventListener('resize',active);active=draw;window.addEventListener('resize',draw);requestAnimationFrame(draw);
};
})();
