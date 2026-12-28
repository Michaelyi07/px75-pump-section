'use strict';
// World coordinates are millimetres. Each vertex stores xyz, normal, rgb, part and section flag.
function pump(canvas,model){
 const gl=canvas.getContext('webgl',{alpha:true,antialias:true,preserveDrawingBuffer:true});
 if(!gl)throw Error('WebGL unavailable');
 const program=gl.createProgram();
 function shader(type,src){
  const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
  gl.attachShader(program,s);
 }
 shader(gl.VERTEX_SHADER,`
 attribute vec3 position,normal,base;
 attribute float part,cap;
 uniform mat3 camera;
 uniform vec2 scale;
 uniform float shift;
 uniform float mask[9];
 varying vec3 N,P,C;
 varying float id,section;
 void main(){
  vec3 a=camera*position;
  gl_Position=vec4(a.xy*scale-vec2(0.,shift),-a.z/500.,1.);
  if(mask[int(part)]<0.5)gl_Position=vec4(2.,2.,2.,1.);
  P=position; N=camera*normal; C=base; id=part;section=cap;
 }`);
 shader(gl.FRAGMENT_SHADER,`
 precision highp float;
 varying vec3 N,P,C;
 varying float id,section;
 uniform float limit,selected,picking,dpr;
 void main(){
  if(P.z>limit+0.001)discard;
  if(picking>0.5){gl_FragColor=vec4(id/255.,0.,0.,1.);return;}
  vec3 n=normalize(N);
  float activePart=1.-step(.1,abs(selected-id));
  vec3 c=mix(C,vec3(.99,.425,.093),activePart);
  vec3 L=normalize(vec3(-.36,.76,.61));
  float f=pow(1.-abs(n.z),3.);
  float light=.55+.56*max(0.,dot(n,L))+.17*max(0.,dot(n,vec3(.4,-.75,.2)));
  float gleam=pow(max(0.,dot(n,normalize(L+vec3(0.,0.,1.)))),28.);
  float band=pow(max(0.,1.-abs(n.y-.38)),16.)*.15+pow(max(0.,1.-abs(n.y+.72)),22.)*.12;
  vec3 rgb=c*light+vec3(.88,.95,1.)*(.32*gleam+band+.08*f);
  rgb*=.83+.17*smoothstep(-87.,-2.,P.z);
  if(section>.5){
   float hatch=abs(fract((gl_FragCoord.x-gl_FragCoord.y*mix(.72,-.72,mod(floor(id+.5),2.)))/(8.*dpr))-.5);
   rgb=c*.97+.04+vec3(.31)*(1.-smoothstep(.025,.115,hatch));
  }
  gl_FragColor=vec4(rgb,1.);
 }`);
 gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.DITHER);
 const U=n=>gl.getUniformLocation(program,n);
 const fields=['position','normal','base','part','cap'].map(n=>gl.getAttribLocation(program,n));
 function mesh(){
  let raw=[],size=0,buffer=gl.createBuffer();
  function face(q,a,b,c,d,normal,cut=0){
   const rgb=[1,3,5].map(i=>parseInt(q.color.slice(i,i+2),16)/255);
   for(let v of [a,b,c,a,c,d])raw.push(...v,...normal,...rgb,q.part,cut);
  }
  function upload(){
   size=raw.length/11;gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(raw),gl.STATIC_DRAW);raw=[];
  }
  function draw(){
   gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
   fields.forEach((f,i)=>{gl.enableVertexAttribArray(f);gl.vertexAttribPointer(f,i<3?3:1,gl.FLOAT,false,44,[0,12,24,36,40][i]);});
   gl.drawArrays(gl.TRIANGLES,0,size);
  }
  return {face,upload,draw};
 }
 const shell=mesh(),slice=mesh();
 const point=(q,x,y,z)=>q.axis==='X'?[x,y+q.offset,z]:[y+q.offset,x,z];
 const edges=q=>q.profile.map((p,i)=>[p,q.profile[(i+1)%q.profile.length]]);
 for(const q of model.solids){
  if(q.box){
   for(let i=0;i<3;i++)for(let side=0;side<2;side++){
    let v=(a,b)=>[0,1,2].map(k=>q.box[k*2+(i===k?side:(i+1)%3===k?a:b)]);
    shell.face(q,v(0,0),v(1,0),v(1,1),v(0,1),[0,1,2].map(k=>k===i?side*2-1:0));
   }
   continue;
  }
  const area=edges(q).reduce((s,[[x,r],[y,h]])=>s+x*h-r*y,0);
  for(const [[x,r],[y,h]] of edges(q)){
   if(Math.max(h,r)<1e-8||(x===y&&r===h))continue;
   for(let k=0;k<q.steps;k++){
    let angle=2*Math.PI/q.steps,t=k*angle,u=t+angle,m=t+angle/2;
    let v=(x,r,t)=>point(q,x,r*Math.cos(t),q.z+r*Math.sin(t));
    let a=(h-r)*Math.sign(area),b=(x-y)*Math.sign(area),c=b*Math.cos(m);
    shell.face(q,v(x,r,t),v(y,h,t),v(y,h,u),v(x,r,u),q.axis==='X'?[a,c,b*Math.sin(m)]:[c,a,b*Math.sin(m)]);
   }
  }
 }
 shell.upload();
 // Slice at all changes of axial slope. Even/odd radial intervals preserve bores.
 function section(z){
  for(const q of model.solids){
   let cap=(...v)=>slice.face(q,...v,[0,0,1],1);
   if(q.box){
    let [a,b,c,d,e,f]=q.box;
    if(e<z&&z<f)cap([a,c,z],[b,c,z],[b,d,z],[a,d,z]);continue;
   }
   let dz=z-q.z,dist=Math.abs(dz);
   if(dist>=Math.max(...q.profile.map(p=>p[1])))continue;
   let E=edges(q),xs=q.profile.map(p=>p[0]);
   for(let [[x,r],[y,h]] of E)if((r-dist)*(h-dist)<0)xs.push(x+(y-x)*(dist-r)/(h-r));
   xs=[...new Set(xs)].sort((a,b)=>a-b);
   for(let i=1;i<xs.length;i++){
    let a=xs[i-1],b=xs[i],m=(a+b)/2;
    let spans=E.filter(([[x],[y]])=>(x-m)*(y-m)<0).map(([[x,r],[y,h]])=>t=>r+(h-r)*(t-x)/(y-x)).sort((f,g)=>f(m)-g(m));
    for(let n=0;n+1<spans.length;n+=2){
     let lo=spans[n],hi=spans[n+1];if(hi(m)<=dist)continue;
     let steps=dist>0?Math.max(1,Math.ceil((b-a)/2)):1;
     for(let k=0;k<steps;k++)for(let sign of [1,-1]){
      let v=(k,f)=>{let x=a+(b-a)*k/steps,r=f(x);
       return point(q,x,sign*Math.sqrt(Math.max(0,r*r-dz*dz)),z)};
      cap(v(k,lo),v(k,hi),v(k+1,hi),v(k+1,lo));
     }
    }
   }
  }
  slice.upload();
 }
 // A single-sample target prevents adjacent subpixel IDs from being averaged.
 // Translate the full viewport so the requested pixel lands at the FBO origin.
 const target=gl.createFramebuffer(),tex=gl.createTexture(),depthBuffer=gl.createRenderbuffer();
 gl.bindFramebuffer(gl.FRAMEBUFFER,target);
 gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
 gl.bindRenderbuffer(gl.RENDERBUFFER,depthBuffer);
 gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,1,1);
 gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depthBuffer);
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Selection target unavailable');
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 let last=null;
 function render(state,pick=false,px=0,py=0){
  const {W,H,s,rot,depth,selected,visible}=state;
  gl.viewport(-px,-py,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.uniformMatrix3fv(U('camera'),false,rot[0].slice(0,3).flatMap((_,i)=>rot.slice(0,3).map(r=>r[i])));
  gl.uniform2f(U('scale'),2*s/W,2*s/H);gl.uniform1f(U('shift'),28/H);
  gl.uniform1fv(U('mask[0]'),visible);gl.uniform1f(U('limit'),depth);
  gl.uniform1f(U('dpr'),canvas.width/W);gl.uniform1f(U('selected'),selected);
  gl.uniform1f(U('picking'),pick?1:0);
  shell.draw();
  if(depth<200){if(last!==depth){section(depth);last=depth}slice.draw()}
 }
 function hit(state,x,y){
  if(x<0||y<0||x>=state.W||y>=state.H)return 0;
  const pixel=new Uint8Array(4);
  gl.bindFramebuffer(gl.FRAMEBUFFER,target);
  try{
   render(state,true,Math.floor(x*canvas.width/state.W),canvas.height-1-Math.floor(y*canvas.height/state.H));
   gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
  }finally{
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);
   gl.viewport(0,0,canvas.width,canvas.height);
  }
  return pixel[3]===255&&state.visible[pixel[0]]?pixel[0]:0;
 }
 return {render,hit};
}
