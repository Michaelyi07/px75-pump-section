'use strict';
const $=s=>document.querySelector(s);
const paths={
 box:'M12 2 22 7.5V17L12 22 2 17V7.5Z M2 7.5 12 13 22 7.5 M12 13V22',
 front:'M3 4H21V20H3Z M6 8H18V16H6Z',
 end:'M4 3H20V21H4Z M8 12a4 4 0 1 1 8 0 4 4 0 1 1-8 0',
 reset:'M3 4v6h6 M3 10a9 9 0 1 1 1.5 8',
 download:'M12 3V16 M7 11l5 5 5-5 M4 16v5h16v-5',
 tree:'M3 3h6v5H3z M6 8v11h7 M6 12h7 M13 9h8v5h-8z M13 17h8v5h-8z',
 slice:'M2 14 12 8 22 14 12 20Z M2 9l10-6 10 6 M12 3v17',
 eye:'M1 12Q12-3 23 12Q12 27 1 12Z M9 12a3 3 0 1 1 6 0 3 3 0 1 1-6 0',
 off:'M3 3l18 18 M4 8l-3 4q6 8 13 7 M8 6q8-3 15 6l-3 4'
};
const icon=k=>'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
document.querySelectorAll('[data-icon]').forEach(b=>b.innerHTML=icon(b.dataset.icon));
const canvas=$('#model'),notes=$('#notes'),range=$('#range'),field=$('#depth');
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const initial=()=>({view:0,yaw:0,pitch:0,zoom:100,z:0,cut:true,id:3,visible:Array(9).fill(1)});
let state=initial(),gpu,frame,drag,queued;
const rows=assembly.parts.map((part,k)=>{
 let id=k+1,row=document.createElement('div');
 row.className='row';
 row.innerHTML='<button class="pick"><span class="swatch"></span><code>'+part.id+'</code>'+part.name+'</button><button class="eye"></button>';
 $('#parts').append(row);
 row.firstChild.onclick=()=>{state.id=id;state.visible[id]=1;update()};
 row.lastChild.onclick=()=>{state.visible[id]^=1;update()};
 return row;
});
function extent(id){
 const ends=assembly.solids.filter(q=>q.part===id).flatMap(q=>{
  if(q.box)return q.box.slice(0,2);
  if(q.axis==='X')return q.profile.map(p=>p[0]);
  const r=Math.max(...q.profile.map(p=>p[1]));
  return [q.offset-r,q.offset+r];
 });
 return [Math.min(...ends),Math.max(...ends)].map(n=>+n.toFixed(1)).join(' 至 ')+' mm';
}
function update(){
 const {id,z,visible,cut,zoom,view}=state;
 rows.forEach((r,k)=>{
  const p=assembly.parts[k],on=!!visible[k+1],current=k+1===id;
  r.className='row'+(current?' current':'')+(on?'':' off');
  r.firstChild.setAttribute('aria-pressed',current);
  r.querySelector('.swatch').style.background=current?'#f5752b':p.color;
  const eye=r.lastChild;eye.innerHTML=icon(on?'eye':'off');
  eye.title=(on?'隐藏':'显示')+p.name;eye.setAttribute('aria-label',eye.title);
 });
 const p=assembly.parts[id-1];
 $('#detail').innerHTML='<strong><code>'+p.id+'</code>'+p.name+(visible[id]?'':'<small>已隐藏</small>')+'</strong><p>材质<span>'+p.material+'</span></p><p>轴向范围<span>'+extent(id)+'</span></p>';
 $('#toggle').setAttribute('aria-checked',cut);
 for(const el of [range,field,$('#dec'),$('#inc')])el.disabled=!cut;
 range.value=field.value=z;
 range.style.background='linear-gradient(90deg,#097d80 '+(z+95)/1.9+'%,#d9e4eb 0)';
 $('#sectionTag').textContent=cut?'A—A  /  Z = '+z+' mm':'完整装配';
 $('#ratio').textContent=zoom+'%';
 $('#less').disabled=zoom<=60;$('#more').disabled=zoom>=160;
 document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.view===view));
 schedule();
}
function rotate(yaw,pitch){
 const a=yaw*Math.PI/180,b=pitch*Math.PI/180,c=Math.cos(a),s=Math.sin(a),d=Math.cos(b),t=Math.sin(b);
 return [[c,0,s],[s*t,d,-c*t],[-s*d,t,c*d]];
}
function schedule(){if(!queued)queued=requestAnimationFrame(draw)}
function draw(){
 if(queued)cancelAnimationFrame(queued);queued=0;
 if(!gpu)return;
 const W=canvas.clientWidth,H=canvas.clientHeight,r=Math.min(devicePixelRatio,2);
 if(canvas.width!==Math.round(W*r)||canvas.height!==Math.round(H*r)){
  canvas.width=Math.round(W*r);canvas.height=Math.round(H*r);
 }
 // At 1000 CSS px, the calibration must survive a change in window height.
 const s=Math.min(W/cameras.widthMM,Math.max(2,(H-170)/268))*state.zoom/100;
 const rot=state.view<0?rotate(state.yaw,state.pitch):cameras.views[state.view].matrix;
 frame={W,H,s,rot,depth:state.cut?state.z:250,selected:state.id,visible:state.visible};
 gpu.render(frame);
 annotate(frame);
}
function annotate({W,H,s,rot}){
 const x=W/2,y=H/2+14;
 let html='';
 function path(d,color='#638092',dash=''){
  html+='<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="1.25" stroke-dasharray="'+dash+'"/>';
 }
 function label(x,y,value,size=12,color='#385367',weight=500){
  html+='<text x="'+x+'" y="'+y+'" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-weight="'+weight+'" font-size="'+size+'" fill="'+color+'">'+value+'</text>';
 }
 function chip(a,b,width,v){
  html+='<rect x="'+(a-width/2)+'" y="'+(b-13)+'" width="'+width+'" height="26" rx="6" fill="#fff" stroke="#d1dfe6"/>';
  label(a,b+4,v,12,'#16394d',600);
 }
 if(state.view===0){
  const a=x+cameras.A[0]*s,b=x+cameras.B[0]*s,h=y+130*s;
  if(h<H-29){
   path('M'+a+' '+(y+58*s)+'V'+(h+6)+' M'+b+' '+(y+121*s)+'V'+(h+6),'#658796','4 3');
   path('M'+a+' '+h+'H'+b);
   for(const [id,u,off] of [['A',a,-14],['B',b,14]]){
    html+='<circle id="point'+id+'" cx="'+u+'" cy="'+h+'" r="3.4" fill="#145568"/>';
    label(u+off,h+4,id);
   }
   if(b-a>80)chip((a+b)/2,h,68,'75 mm');else label((a+b)/2,h+18,'75 mm',11);
  }
  if(state.cut&&state.z===0&&state.id===3&&state.visible[3]&&s>1.25&&y-116*s>68){
   let a=x-81*s,b=y-61*s,u=x-45*s,v=y-110*s;
   path('M'+a+' '+b+'L'+u+' '+v+'h12','#d26321');
   html+='<circle cx="'+a+'" cy="'+b+'" r="4" fill="#fa7626" stroke="white"/>';
   chip(u+64,v,104,'P03  闭式叶轮');
  }
 }
 // Orientation triad follows the same camera basis as the geometry.
 for(let i of [2,1,0]){
  let dx=rot[0][i],dy=-rot[1][i],u=43,v=H-36,color=['#c85f42','#0b877f','#467fa5'][i];
  if(Math.hypot(dx,dy)<.18)continue;
  path('M'+u+' '+v+'l'+dx*23+' '+dy*23,color);
  label(u+dx*32,v+dy*32+4,'XYZ'[i],11,color,600);
 }
 let length=50*s,u=W-20-length,v=H-23;
 path('M'+u+' '+(v-6)+'v6h'+length+'v-6 M'+(u+length/2)+' '+v+'v-4','#395365');
 label(u+length/2,v-11,'50 mm',11);
 notes.innerHTML=html;
}
function depth(value){state.z=value===''?state.z:clamp(Math.round(+value),-95,95);update()}
range.oninput=()=>depth(range.value);
field.onchange=field.onblur=()=>depth(field.value);
field.onkeydown=e=>{if(e.key==='Enter')field.blur()};
$('#inc').onclick=()=>depth(state.z+1);$('#dec').onclick=()=>depth(state.z-1);
$('#toggle').onclick=()=>{state.cut=!state.cut;update()};
$('#show').onclick=()=>{state.visible.fill(1);update()};
$('#reset').onclick=()=>{drag=null;state=initial();update()};
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{
 state.view=+b.dataset.view;state.zoom=100;
 const {yaw,pitch}=cameras.views[state.view];Object.assign(state,{yaw,pitch});update();
});
function zoom(delta){state.zoom=clamp(state.zoom+delta,60,160);update()}
$('#less').onclick=()=>zoom(-10);$('#more').onclick=()=>zoom(10);
$('#ratio').onclick=()=>zoom(100-state.zoom);
canvas.onwheel=e=>{e.preventDefault();zoom(-10*Math.sign(e.deltaY))};
canvas.onpointerdown=e=>{
 if(!gpu||!e.isPrimary||e.button!==0)return;
 drag={x:e.clientX,y:e.clientY,yaw:state.yaw,pitch:state.pitch,moved:false};
 canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove=e=>{
 if(!drag||!e.isPrimary)return;
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
 if(!drag.moved&&Math.hypot(dx,dy)<4)return;
 if(!drag.moved){state.view=-1;update()}
 drag.moved=true;state.yaw=drag.yaw+dx*.38;state.pitch=clamp(drag.pitch-dy*.38,-88,88);
 schedule();
};
canvas.onpointercancel=()=>drag=null;
canvas.onpointerup=e=>{
 if(!drag||!e.isPrimary)return;
 if(!drag.moved&&gpu){
  draw();
  let r=canvas.getBoundingClientRect(),id=gpu.hit(frame,e.clientX-r.left,e.clientY-r.top);
  if(id>0&&id<=8&&state.visible[id]){state.id=id;update()}
 }
 drag=null;
};
$('#save').onclick=()=>{
 draw();const out=document.createElement('canvas');
 out.width=canvas.width;out.height=canvas.height;
 const ctx=out.getContext('2d');ctx.fillStyle='#eef3f5';ctx.fillRect(0,0,out.width,out.height);ctx.drawImage(canvas,0,0);
 let a=document.createElement('a');a.href=out.toDataURL();a.download='PX75-'+(state.cut?'Z'+state.z:'full')+'-P0'+state.id+'.png';a.click();
};
function unavailable(){
 gpu=null;$('#error').hidden=false;$('#save').disabled=true;
 $('footer strong').textContent='WebGL 不可用';
}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();unavailable()});
canvas.addEventListener('webglcontextrestored',()=>location.reload());
try{gpu=pump(canvas,assembly)}catch(e){unavailable()}
new ResizeObserver(schedule).observe(canvas);
update();
