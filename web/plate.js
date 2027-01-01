/* Atlas • anatomical illustration renderer. All lengths are in metres.
   Mesh attribution and adaptation information in the application's credits panel. */
const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in float cavity;
layout(location=3) in vec2 st;
layout(location=4) in float id;
layout(location=5) in vec4 joints;
layout(location=6) in vec4 weights;
uniform highp sampler2D bones;
uniform highp sampler2D table;
uniform bool animated;
uniform mat3 basis;
uniform vec3 center;
uniform vec2 scale;
flat out float part;
flat out vec4 paint;
out vec3 N;
out vec4 tex;
mat3x4 joint(int i){
  return mat3x4(texelFetch(bones,ivec2(0,i),0),texelFetch(bones,ivec2(1,i),0),texelFetch(bones,ivec2(2,i),0));
}
void main() {
  part=animated?mod(id,1024.):id; paint=texelFetch(table,ivec2(int(part),0),0);
  if(animated && paint.a>.3 && paint.a<.75)part=part-mod(part-1.,2.);
  if(paint.a<.2){gl_Position=vec4(3.,3.,3.,1.);return;}
  vec3 p=point*2.; vec3 n=normal;
  if(animated){
    mat3x4 m=joint(int(joints.x))*weights.x;
    if(weights.y>0.)m+=joint(int(joints.y))*weights.y;
    if(weights.z>0.)m+=joint(int(joints.z))*weights.z;
    if(weights.w>0.)m+=joint(int(joints.w))*weights.w;
    p=vec4(p,1.)*m;n=vec4(n,0.)*m;
  }
  vec3 r=basis*(p-center);
  gl_Position=vec4(r.xy*scale,-r.z*.42,1.);
  N=basis*normalize(n);
  tex=vec4(st*(animated?.0000625:.0001),animated?cavity:.68,animated?floor(id/1024.)/63.:0.);
}`;
const fragment=`#version 300 es
precision highp float;
in vec3 N;
in vec4 tex;
flat in vec4 paint;
flat in float part;
layout(location=0) out vec4 col;
layout(location=1) out vec4 pick;
uniform highp sampler2D paper;
uniform bool animated;
void main(){
  vec3 n=normalize(N);
  if(!gl_FrontFacing)n=-n;
  float nz=abs(n.z);
  float l=clamp(.51+.49*dot(n,normalize(vec3(-.44,.68,.59))),0.,1.);
  float shade=l*.67+tex.z*.33;
  float edge=1.-smoothstep(.0,.32,nz);
  bool flesh=paint.g>.42;
  float intensity=paint.r;
  float tone=min(.99,1.-(1.-l)*.34-.175*(1.-tex.z));
  vec3 grey=vec3(tone+.003,tone-.002,tone-.005);
  vec2 uv=tex.xy;
  float warp=sin(uv.y*26.+uv.x*33.)*.00054+sin(uv.y*69.+uv.x*17.)*.00018;
  vec2 paperUV=vec2(uv.x+warp,uv.y)*vec2(1.83,.265);
  vec3 pen=texture(paper,paperUV).rgb-.5;
  float lines=pen.r*.32+pen.g*.18+pen.b*.15;
  float small=texture(paper,paperUV*vec2(2.4,1.9)).r-.5;
  float stipple=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))-.5;
  float tend=smoothstep(.19,.89,tex.w+(pen.g+.12)*.71+(pen.r+.12)*.32+small*.21);
  vec3 carmine=mix(vec3(.335,.089,.074),vec3(.855,.473,.431),pow(shade,1.46));
  carmine+=vec3(.052,.026,.008)*smoothstep(.9,1.,l);
  if(paint.b>.45) carmine=mix(vec3(.165,.291,.43),vec3(.52,.69,.78),shade);
  vec3 silk=vec3(tone,tone*.94,tone*.865);
  vec3 color=mix(grey,mix(carmine,silk,tend),intensity);
  float hatch=(lines+small*.32)*(.29+intensity*.89+.23*(1.-shade))*(flesh?1.:.28);
  color+=vec3(hatch+stipple*.02);
  color=mix(color,vec3(.16,.095,.073),edge*.32);
  if(!flesh)color=mix(color,silk,.37);
  if(animated){
    int i=int(part)-1;
    if(i==452 || (i>=500&&i<=503))color=vec3(tone,tone*.983,tone*.967)-edge*.11;
    if(i==453)color=vec3(tone);
    if(i==454||i==455||i==460)color=vec3(.08,.059,.054)+shade*.16;
    if(i==456)color=vec3(1.);
    if(i==457||i==458||i==459)color=mix(vec3(.131,.102,.107),vec3(.433,.373,.350),l*l)+hatch*.25;
    if(i==459)color*=.62;
  }
  col=vec4(color,1.);
  pick=vec4(mod(part,256.)/255.,floor(part/256.)/255.,nz,1.);
}`;
const screen=`#version 300 es
out vec2 uv;
void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0.,1.);}`;
const ink=`#version 300 es
precision highp float;
uniform highp sampler2D colour, identity, depth;
uniform float width,unit;
in vec2 uv;
out vec4 outColor;
void main(){
  vec2 px=1./vec2(textureSize(colour,0));
  vec3 c=texture(colour,uv).rgb;
  vec4 a=texture(identity,uv);
  vec2 rad=px*width;
  vec2 d[4]=vec2[](vec2(rad.x,0.),vec2(-rad.x,0.),vec2(0.,rad.y),vec2(0.,-rad.y));
  float z=texture(depth,uv).r;
  float borders=0.,fold=0.,occl=0.;
  vec3 aa=c*4.;
  for(int k=0;k<4;k++){
    vec2 p=uv+d[k];
    vec4 nb=texture(identity,p);float dz=texture(depth,p).r-z;
    float change=step(.001,max(abs(a.r-nb.r),abs(a.g-nb.g)));
    borders+=change;
    fold+=smoothstep(.004+unit,.014+unit,abs(dz));
    occl+=smoothstep(.0007,.008,-dz);
    aa+=texture(colour,uv+d[k]*.56).rgb;
  }
  float alpha=max(smoothstep(0.,2.8,borders)*.82, smoothstep(0.,3.4,fold)*.81);
  float edge=clamp(max(alpha,step(.5,borders)*.44),0.,1.);
  c=mix(c,aa*.125,.85);
  c=mix(c,vec3(.142,.092,.081),edge*(a.a>.5?.925:.44));
  if(a.a>.1)c-=occl*.011;
  outColor=vec4(c,1.);
}`;
// Contrast directed resolve. Only filter silhouettes and visible strokes.
const resolve=`#version 300 es
precision highp float;
uniform highp sampler2D source;
in vec2 uv;
out vec4 outColor;
float y(vec3 c){return dot(c,vec3(.299,.587,.114));}
void main(){
 vec2 d=1./vec2(textureSize(source,0));
 vec3 base=texture(source,uv).rgb;
 float l=y(base);
 float a=y(texture(source,uv-d).rgb),b=y(texture(source,uv+vec2(d.x,-d.y)).rgb);
 float c=y(texture(source,uv+vec2(-d.x,d.y)).rgb),e=y(texture(source,uv+d).rgb);
 float lo=min(l,min(min(a,b),min(c,e))),hi=max(l,max(max(a,b),max(c,e)));
 if(hi-lo<.074){outColor=vec4(base,1.);return;}
 vec2 dir=vec2(-a-b+c+e,a-b+c-e);
 float scale=1./(min(abs(dir.x),abs(dir.y))+.023*(a+b+c+e)+.006);
 dir=clamp(dir*scale,vec2(-5.),vec2(5.))*d;
 vec3 one=.5*(texture(source,uv-dir*.16667).rgb+texture(source,uv+dir*.16667).rgb);
 vec3 two=.5*one+.25*(texture(source,uv-dir*.5).rgb+texture(source,uv+dir*.5).rgb);
 vec3 filtered=(y(two)<lo||y(two)>hi)?one:two;
 outColor=vec4(mix(base,filtered,.82),1.);
}`;
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
function brush(){
 const size=512,a=new Uint8Array(size*size*4);
 let seed=54733;
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 for(let ch=0;ch<3;ch++){
  const rings=ch===0?241:ch===1?116:342;
  const phases=Array.from({length:6},()=>rand()*6.28);
  const stripes=Float32Array.from({length:rings},()=>rand());
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    let u=x/size,v=y/size;
    let q=rings*u+.46*Math.sin((u*5+v*3)*6.283+phases[0])+.21*Math.sin((u*37-v*4)*6.283+phases[1])+.11*Math.cos((u*77+v*10)*6.283+phases[2]);
    let j=(Math.floor(q)+rings)%rings, line=.5+.5*Math.cos(q*2*Math.PI);
    let shading=.50+.5*Math.sin(6.283*(j*.287+v*6)+phases[3]);
    a[(y*size+x)*4+ch]=Math.round(255*clamp(.56+(stripes[j]-.5)*.49+(shading-.5)*.15-line*line*(.44*stripes[j]+.13)+rand()*.077,0,1));
  }
 }
 return a;
}
// The two anatomical halves share geometry. Expand only once before uploading to the GPU.
function expandFigure(bin){
 const [pairs,pairedIndices,extra,extraIndices]=new Uint32Array(bin,0,4);
 const nv=pairs*2+extra,ni=pairedIndices*2+extraIndices,offset=16+nv*24;
 if(bin.byteLength!==16+(pairs+extra)*24+(pairedIndices+extraIndices)*2+115*118*48)throw Error('Incomplete anatomy file');
 const dst=new ArrayBuffer(offset+ni*4+115*118*48);
 new Uint32Array(dst,0,4).set([nv,ni,115,118]);
 const v=new Uint8Array(dst,16,nv*24),g=new Int16Array(dst,16,nv*12);
 v.set(new Uint8Array(bin,16,pairs*24));
 v.copyWithin(pairs*24,0,pairs*24);
 for(let i=pairs;i<2*pairs;i++){
   g[i*12]=-g[i*12];v[i*24+6]=-v[i*24+6];g[i*12+7]++;
   for(let j=16;j<20;j++)v[i*24+j]+=59;
 }
 const ts=new Uint32Array(dst,offset,ni);
 let pos=16+pairs*24,k=0;
 const left=new Int16Array(bin,pos,pairedIndices);pos+=2*pairedIndices;
 for(let i=0;i<pairedIndices;i++){k+=left[i];ts[i]=k;ts[pairedIndices+i+((i%3)==1?1:(i%3)==2?-1:0)]=k+pairs}
 v.set(new Uint8Array(bin,pos,extra*24),pairs*48);pos+=24*extra;
 const detail=new Int16Array(bin,pos,extraIndices);k=pairs*2;
 for(let i=0;i<extraIndices;i++){k+=detail[i];ts[pairedIndices*2+i]=k}
 new Uint8Array(dst,offset+ni*4).set(new Uint8Array(bin,pos+2*extraIndices));
 return dst
}
async function unpack(name){
 const r=await fetch(name);
 if(!r.ok)throw Error('Модель не загружена ('+r.status+')');
 const bytes=await r.arrayBuffer();
 if(new Uint8Array(bytes)[0]!==31)return bytes;
 const ds=new DecompressionStream('gzip');
 return new Response(new Blob([bytes]).stream().pipeThrough(ds)).arrayBuffer();
}
export class Plate{
 constructor(canvas){
  this.canvas=canvas; this.models={};this.x=0;this.y=0;this.zoom=1;this.yaw=-126;this.tilt=5;this.t=1.79;
  this.onDraw=()=>{};
  this.study=true;this.rest=new Float32Array(118*12);
  for(let i=0;i<118;i++)this.rest[i*12]=this.rest[i*12+5]=this.rest[i*12+10]=1;
  const gl=this.g=canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:false,powerPreference:'low-power'});
  if(!gl)throw Error('WebGL 2');
  const program=(v,f)=>{
    let p=gl.createProgram();
    for(let [type,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
     let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
     if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
     gl.attachShader(p,s);gl.deleteShader(s)
    }
    gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
    gl.useProgram(p);
    let u={};for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const n=gl.getActiveUniform(p,i).name;u[n]=gl.getUniformLocation(p,n)}
    return {p,u}
  };
  this.base=program(vertex,fragment);this.lines=program(screen,ink);this.aa=program(screen,resolve);this.after=gl.createFramebuffer();
  this.palette=this.tex(gl.RGBA8,2048,1,gl.RGBA,gl.UNSIGNED_BYTE);
  this.bones=this.tex(gl.RGBA32F,3,118,gl.RGBA,gl.FLOAT);
  this.brush=this.tex(gl.RGBA8,512,512,gl.RGBA,gl.UNSIGNED_BYTE,brush(),true);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
  gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  const ext=gl.getExtension('EXT_texture_filter_anisotropic');
  if(ext)gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  this.fb=gl.createFramebuffer();this.m=new Float32Array(118*12);this.colors=new Uint8Array(8192);
  this.watch=new ResizeObserver(()=>this.invalidate());this.watch.observe(canvas);
 }
 tex(format,w,h,raw,type,data=null,linear=false){
   let g=this.g,t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);
   for(let a of [g.TEXTURE_MAG_FILTER,g.TEXTURE_MIN_FILTER])g.texParameteri(g.TEXTURE_2D,a,linear?g.LINEAR:g.NEAREST);
   for(let a of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,a,g.CLAMP_TO_EDGE);
   g.texImage2D(g.TEXTURE_2D,0,format,w,h,0,raw,type,data);return t
 }
 async load(name){
  if(this.models[name])return this.models[name];
  const live=name==='body',bin=live?expandFigure(await unpack('figure.bin')):await unpack(name+'.bin');
  const [nv,ni]=new Uint32Array(bin,0,2),stride=live?24:16,skip=live?16:8;
  const idx=skip+nv*stride;
  if(!nv||!ni||bin.byteLength!==idx+ni*4+(live?115*118*48:0))throw Error('Не удалось прочитать модель');
  let g=this.g,vao=g.createVertexArray();g.bindVertexArray(vao);
  const buf=(target,data)=>{const b=g.createBuffer();g.bindBuffer(target,b);g.bufferData(target,data,g.STATIC_DRAW);return b};
  const v=buf(g.ARRAY_BUFFER,new Uint8Array(bin,skip,nv*stride)),idxs=new Uint32Array(bin,idx,ni),ib=buf(g.ELEMENT_ARRAY_BUFFER,idxs);
  const attr=(i,n,type,norm,offset)=>{g.vertexAttribPointer(i,n,type,norm,stride,offset);g.enableVertexAttribArray(i)};
  attr(0,3,g.SHORT,true,0);attr(1,3,g.BYTE,true,6);attr(2,1,g.UNSIGNED_BYTE,true,9);attr(3,2,g.SHORT,false,10);attr(4,1,g.UNSIGNED_SHORT,false,14);
  if(live){attr(5,4,g.UNSIGNED_BYTE,false,16);attr(6,4,g.UNSIGNED_BYTE,true,20)}
  const data=new Uint8Array(bin,skip),points=new Int16Array(bin,skip);
  const sample=[], mask=new Uint8Array(2048), ranges={};
  if(live)for(let k=0;k<ni;k+=3){
    const i=idxs[k],id=points[i*12+7]&1023;
    if(!ranges[id])ranges[id]=[k,0,i];
    ranges[id][1]+=3;
    if(!mask[id]||k%231===0){sample.push(i);mask[id]=1}
  }
  const model={vao,v,ib,ni,nv,name,live,ranges};
  if(live)Object.assign(model,{data,points,idxs,sample,anim:new Float32Array(bin,idx+ni*4)});
  g.bindVertexArray(null);this.models[name]=model;return model
 }
 show(names){this.shown=names.map(n=>this.models[n]).filter(Boolean);this.invalidate()}
 style(fn){
  this.colors.fill(0);
  for(let id=1;id<2048;id++){const p=fn(id);if(p)this.colors.set([p[0],p[1],p[2]||0,p[3]||255],id*4)}
  const g=this.g,body=this.models.body;
  if(this.shown[0]===body){
    // Avoid skinning and rasterizing the entire skeleton and face behind the exterior.
    let key='';
    for(const id of Object.keys(body.ranges))if(this.colors[4*id+3])key+=id+',';
    if(key!==body.key){
       body.key=key;
       body.active=body.active||g.createBuffer();
       const visible=new Uint32Array(body.ni);
       let count=0;
       for(const [id,[offset,n]] of Object.entries(body.ranges)){
         if(!this.colors[4*id+3])continue;
         visible.set(body.idxs.subarray(offset,offset+n),count);count+=n
       }
       body.count=count;g.bindVertexArray(body.vao);g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,body.active);
       g.bufferData(g.ELEMENT_ARRAY_BUFFER,visible.subarray(0,count),g.DYNAMIC_DRAW);
       g.bindVertexArray(null)
    }
  }
  g.bindTexture(g.TEXTURE_2D,this.palette);g.texSubImage2D(g.TEXTURE_2D,0,0,0,2048,1,g.RGBA,g.UNSIGNED_BYTE,this.colors);this.invalidate()
 }
 resize(){
  let g=this.g,c=this.canvas,box=c.getBoundingClientRect();if(!box.width||!box.height)return false;
  let d=Math.min(devicePixelRatio||1.5,3,Math.sqrt(1760000/(box.width*box.height)));d=Math.max(.65,d);
  if(devicePixelRatio<=1.2)d=Math.min(2,Math.sqrt(1760000/(box.width*box.height)));
  let w=Math.max(2,Math.round(box.width*d)),h=Math.max(2,Math.round(box.height*d));this.dpr=d;
  if(this.w===w&&this.h===h)return true;
  this.w=c.width=w;this.h=c.height=h;
  if(this.targets){ for(let t of this.targets)g.deleteTexture(t);g.deleteTexture(this.strokes) }
  this.targets=[this.tex(g.RGBA8,w,h,g.RGBA,g.UNSIGNED_BYTE,null,true),this.tex(g.RGBA8,w,h,g.RGBA,g.UNSIGNED_BYTE),this.tex(g.DEPTH_COMPONENT24,w,h,g.DEPTH_COMPONENT,g.UNSIGNED_INT)];
  g.bindFramebuffer(g.FRAMEBUFFER,this.fb);
  this.targets.forEach((tex,i)=>g.framebufferTexture2D(g.FRAMEBUFFER,i===2?g.DEPTH_ATTACHMENT:g.COLOR_ATTACHMENT0+i,g.TEXTURE_2D,tex,0));
  g.drawBuffers([g.COLOR_ATTACHMENT0,g.COLOR_ATTACHMENT1]);
  if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('Framebuffer');
  this.strokes=this.tex(g.RGBA8,w,h,g.RGBA,g.UNSIGNED_BYTE,null,true);
  g.bindFramebuffer(g.FRAMEBUFFER,this.after);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,this.strokes,0);
  g.bindFramebuffer(g.FRAMEBUFFER,null);return true
 }
 skinned(i){
  const {points:p,data:d}=this.models.body,a=i*12,j=i*24,b=this.m,x=p[a]/16383.5,y=p[a+1]/16383.5,z=p[a+2]/16383.5;let u=0,v=0,w=0;
  for(let k=0;k<4;k++){const s=d[j+20+k]/255;if(!s)continue;const n=d[j+16+k]*12;
   u+=s*(b[n]*x+b[n+1]*y+b[n+2]*z+b[n+3]);v+=s*(b[n+4]*x+b[n+5]*y+b[n+6]*z+b[n+7]);w+=s*(b[n+8]*x+b[n+9]*y+b[n+10]*z+b[n+11])}
  return [u,v,w]
 }
 bounds(ids){
   let low=[10,10,10],high=[-10,-10,-10],m=this.models.body;
   for(const id of ids){const range=m.ranges[id];if(!range)continue;
     const [a,n]=range;for(let i=a;i<a+n;i+=2){const p=this.skinned(m.idxs[i]);for(let k=0;k<3;k++){low[k]=Math.min(low[k],p[k]);high[k]=Math.max(high[k],p[k])}}
   }
   return {center:low.map((x,k)=>(x+high[k])/2),extent:high.map((x,k)=>x-low[k])}
 }
 invalidate(){if(!this.raf)this.raf=requestAnimationFrame(()=>{this.raf=0;this.draw()})}
 draw(){
  if(!this.shown?.length||!this.resize())return;
  const g=this.g,{w,h}=this,live=this.shown[0].live;
  const a=this.yaw*Math.PI/180,b=this.tilt*Math.PI/180,c=Math.cos(a),s=Math.sin(a),d=Math.cos(b),l=Math.sin(b);
  const basis=[c,-s*l,s*d,0,d,l,-s,-c*l,c*d];
  let ctr=[0,.85,0],height=1.84;
  if(live){
    let f=clamp(this.t*30,0,114),first=Math.min(113,Math.floor(f)),mix=f-first;
    const ar=this.models.body.anim,m=this.m,st=first*m.length;
    for(let i=0;i<m.length;i++)m[i]=ar[st+i]*(1-mix)+ar[st+m.length+i]*mix;
    if(this.study)m.set(this.rest);
    g.bindTexture(g.TEXTURE_2D,this.bones);g.texSubImage2D(g.TEXTURE_2D,0,0,0,3,118,g.RGBA,g.FLOAT,m);
    
    let mnx=9,mxx=-9,mny=9,mxy=-9;
    for(let i of this.models.body.sample){
      let [x,y,z]=this.skinned(i),xp=c*x-s*z,yp=d*y-l*(s*x+c*z);
      mnx=Math.min(mnx,xp);mxx=Math.max(mxx,xp);mny=Math.min(mny,yp);mxy=Math.max(mxy,yp)
    }
    const midX=(mnx+mxx)/2,midY=(mny+mxy)/2;
    ctr=[midX*c-midY*s*l,midY*d,-midX*s-midY*c*l];
    height=Math.max((mxy-mny)*1.066,(mxx-mnx)*h/w*1.14,1.16)
  }
  if(this.focus){
    const obj=this.focus.ids?this.bounds(this.focus.ids):this.focus;
    const [ex,ey,ez]=obj.extent;
    ctr=obj.center.slice();
    height=Math.max(.024,ey*1.48,Math.hypot(ex,ez)*h/w*1.35,Math.hypot(ex,ez)*.92);
  }
  height/=this.zoom;
  const ox=this.x*height*w/h,oy=this.y*height;
  ctr[0]+=-ox*c-oy*s*l;ctr[1]+=oy*d;ctr[2]+=ox*s-oy*c*l;
  this.view={basis,ctr,height};
  let {p,u}=this.base;
  g.bindFramebuffer(g.FRAMEBUFFER,this.fb);g.viewport(0,0,w,h);
  g.clearBufferfv(g.COLOR,0,[1,1,1,1]);g.clearBufferfv(g.COLOR,1,[0,0,0,0]);g.clear(g.DEPTH_BUFFER_BIT);
  g.enable(g.DEPTH_TEST);g.disable(g.CULL_FACE);g.useProgram(p);
  const tex=(name,i,x)=>{g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,x);g.uniform1i(u[name],i)};
  tex('bones',0,this.bones);tex('table',1,this.palette);tex('paper',2,this.brush);
  g.uniformMatrix3fv(u.basis,false,basis);g.uniform3fv(u.center,ctr);g.uniform2f(u.scale,2*h/w/height,2/height);
  for(const m of this.shown){
    g.bindVertexArray(m.vao);g.uniform1i(u.animated,m.live?1:0);
    if(m.live)g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,this.isolated?.length?m.ib:m.active);
    if(this.isolated?.length)for(const id of this.isolated){
      let range=m.live?m.ranges[id]:m.ranges?.[id];
      if(range)g.drawElements(g.TRIANGLES,range[1],g.UNSIGNED_INT,4*range[0])
    }else g.drawElements(g.TRIANGLES,m.live?m.count:m.ni,g.UNSIGNED_INT,0)
  }
  g.bindVertexArray(null);g.disable(g.DEPTH_TEST);g.bindFramebuffer(g.FRAMEBUFFER,this.after);({p,u}=this.lines);g.useProgram(p);
  ['colour','identity','depth'].forEach((n,i)=>tex(n,i,this.targets[i]));
  g.uniform1f(u.width,Math.max(1,this.dpr*.55));g.uniform1f(u.unit,height/h);
  g.drawArrays(g.TRIANGLES,0,3);
  g.bindFramebuffer(g.FRAMEBUFFER,null);({p,u}=this.aa);g.useProgram(p);tex('source',0,this.strokes);g.drawArrays(g.TRIANGLES,0,3);this.onDraw(this)
 }
 pick(x,y){
  const g=this.g,rect=this.canvas.getBoundingClientRect(),data=new Uint8Array(4);
  g.bindFramebuffer(g.FRAMEBUFFER,this.fb);g.readBuffer(g.COLOR_ATTACHMENT1);
  g.readPixels(clamp(Math.floor((x-rect.left)*this.dpr),0,this.w-1),clamp(Math.floor((rect.bottom-y)*this.dpr),0,this.h-1),1,1,g.RGBA,g.UNSIGNED_BYTE,data);
  g.readBuffer(g.COLOR_ATTACHMENT0);g.bindFramebuffer(g.FRAMEBUFFER,null);
  return data[0]+256*data[1]
 }
}
