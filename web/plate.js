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
layout(location=7) in vec3 adjust;
layout(location=8) in vec3 bend;
uniform float flex;
uniform bool exterior;
out vec3 rest;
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
  if(exterior)paint=vec4(0.,0.,0.,1.);
  if(animated && paint.a>.3 && paint.a<.75)part=part-mod(part-1.,2.);
  if(paint.a<.2){gl_Position=vec4(3.,3.,3.,1.);return;}
  vec3 p=point*2.; vec3 n=normal;
  rest=p/.33-vec3(0.,2.518,0.);
  if(animated&&flex>0.){p+=adjust*(.0297*flex);n+=bend*(1.5*flex);}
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
in vec3 N, rest;
in vec4 tex;
flat in vec4 paint;
flat in float part;
layout(location=0) out vec4 col;
layout(location=1) out vec4 pick;
uniform highp sampler2D paper;
uniform vec2 pixelOrigin;
uniform bool animated, exterior;
float inkline(float d,float w){float f=max(fwidth(d)*.62,.0004);return 1.-smoothstep(w-f,w+f,abs(d));}
float smoothMax(float a,float b,float w){
 float q=max(0.,w-abs(a-b));
 return max(a,b)+q*q*(.25/w);
}
vec3 kit(vec3 neutral,float l,float ao,float edge,float noise){
 float x=abs(rest.x),y=rest.y,z=rest.z;
 float arm=tex.w;
 // Soft key, a faint fabric sheen and contact along the lower binding.
 float face=abs(normalize(N).z);
 float lit=clamp(.69*l+.31*ao-.084*(1.-face),0.,1.);
 float sheen=.058*pow(max(0.,dot(normalize(N),normalize(vec3(-.31,.45,.84)))),12.)
             +.020*pow(1.-face,3.);
 vec3 wine=mix(vec3(.216,.071,.104),vec3(.692,.309,.32),lit);
 vec3 slate=mix(vec3(.094,.082,.107),vec3(.375,.329,.367),lit);
 float back=1.-smoothstep(-.28,.02,z);
 
 float knit=sin(850.*(y+.037*x))*sin(923.*(x+.16*z))*max(0.,1.-fwidth(y+x)*100.);
 float top=y-(.854+.036*x);
 float collar=y-mix(1.355+4.90*x*x,1.455+5.33*x*x,back);
 // Rounded armhole and binding over the rib cage, in the unposed frame.
 float axis=z+.151;
 float shoulder=x-(mix(.344,.326,back)+.056*smoothstep(.06,.42,abs(axis)));
 float opening=y-(1.113+3.05*axis*axis);
 float hole=smoothMax(-smoothMax(-shoulder,-opening,.128),arm-.59,.037);
 float neck=smoothMax(collar,hole,.026);
 float t=min(top,-neck);
 float waist=.476+.069*x+.028*back-y;
 float leg=min(waist,y+2.125+.054*z);
 float aa=max(.0007,fwidth(t));
 float at=smoothstep(-aa,aa,t);
 float bl=smoothstep(-max(fwidth(leg)*.6,.001),max(fwidth(leg)*.6,.001),leg)*(1.-smoothstep(.40,.54,arm));
 vec3 trim=vec3(.96,.76,.686)*(.67+.33*lit);
 wine*=.83+.17*smoothstep(.062,.075,top);
 wine+=.068*inkline(t-.018,.004)+.041*inkline(top-.073,.0038);
 wine-=.051*inkline(hole+.029,.0024)*smoothstep(1.17,1.36,y);
 wine=mix(wine,trim,.72*inkline(top-.038,.004));
 // Side seam follows the thigh, knee and calf even during flexion.
 float panel=z+.095+.065*smoothstep(.48,1.,-y)+.125*smoothstep(.94,1.56,-y)
               +.075*smoothstep(-.29,.29,y)-.071*smoothstep(.19,.5,y);
 float seam=smoothstep(.152,.299+.126*smoothstep(-.88,-.36,y),x)*smoothstep(.123,.153,waist);
 slate+=(.014-.028*smoothstep(-.022,.025,panel))*seam;
 slate-=.043*(seam*inkline(panel+.022,.0031)+inkline(waist-.131,.0034));
 slate+=.037*inkline(waist-.117,.0031);
 slate=mix(slate,wine,.53*seam*inkline(panel,.0074));
 slate=mix(slate,trim,.59*inkline(leg-.025,.003));
 float hemShade=(1.-smoothstep(.0,.043,abs(top)))*(1.-arm);
 neutral*=1.-.060*hemShade-.022*(1.-smoothstep(.0,.019,abs(waist)))*(1.-arm);
 vec3 c=mix(mix(neutral,wine,at),slate,bl);
 c+=vec3(1.,.92,.887)*sheen*(at+.76*bl);
 c-=vec3(.027,.018,.024)*(1.-face)*(at+bl);

 c+=vec3(.013*noise+.022*knit)*(at+bl);
 return c-vec3(.072*edge);
}
void main(){
  vec3 n=normalize(N);
  if(!gl_FrontFacing)n=-n;
  float nz=abs(n.z);
  float l=clamp(.51+.49*dot(n,normalize(vec3(-.44,.68,.59))),0.,1.);
  float shade=l*.67+tex.z*.33;
  float edge=1.-smoothstep(.0,.29,nz);
  bool flesh=paint.g>.42;
  float intensity=paint.r;
  int i=int(part)-1;
  int base=i-i%2;
  float tone=min(.99,1.-(1.-l)*.35-.19*(1.-tex.z));
  vec3 grey=vec3(tone+.003,tone-.002,tone-.005);
  vec2 uv=tex.xy;
  float freq=1.;
  if(animated){
    if(base==168||base==180||base==196||base==232)freq=.85;
    else if(base==600||base==188||base==144||base==226)freq=1.16;
    else if(base==126||base==130||base==214)freq=1.08;
  }
  float warp=sin(uv.y*26.+uv.x*33.)*.00025+sin(uv.y*67.+uv.x*17.)*.00014;
  vec2 coords=vec2(uv.x+warp,uv.y);
  vec3 pen=texture(paper,coords*vec2(1.79*freq,.56)).rgb-.5;
  vec3 fine=texture(paper,coords*vec2(3.43*freq,.89)+.237).rgb-.5;
  float small=fine.r;
  float grain=texture(paper,coords.yx*vec2(.115,.88)).a-.5;
  float stipple=fract(52.982*fract(dot(floor(gl_FragCoord.xy+pixelOrigin),vec2(.06711056,.00583715))))-.5;
  float tend=smoothstep(.11,.88,tex.w+pen.g*.58+pen.r*.34+small*.22+grain*.19);
  vec3 carmine=mix(vec3(.292,.064,.057),vec3(.895,.496,.446),pow(shade,1.42));
  carmine+=vec3(.057,.041,.021)*smoothstep(.925,1.,l);
  carmine+=vec3(.043,.027,.02)*(grain+.38*sin(uv.y*75.+uv.x*49.));
  if(paint.b>.45)carmine=mix(vec3(.165,.291,.43),vec3(.52,.69,.78),shade);
  vec3 silk=vec3(tone,tone*.942,tone*.886);
  vec3 color=mix(grey,mix(carmine,silk,tend),intensity);
  // Keep the coarse bundles visible in overview and resolve parallel
  // filaments via anisotropic mip sampling as the camera moves closer.
  float broad=pen.g*.17+pen.b*.107, micro=pen.r*.308+small*.198+fine.g*.077;
  float ridge=clamp(.24+micro*4.+.55*broad,0.,1.);
  float glint=pow(max(0.,dot(n,normalize(vec3(-.29,.43,.85)))),12.);
  if(flesh)color+=intensity*glint*ridge*mix(vec3(.092,.066,.056),vec3(.11,.104,.09),tend);
  float hatch=(broad+micro)*(.34+intensity*.89+.21*(1.-shade))*(flesh?1.:.28);
  color+=vec3(hatch+stipple*.014);
  color=mix(color,vec3(.15,.077,.066),edge*.32);
  if(!flesh)color=mix(color,silk,.37);
  if(animated){
    vec3 neutral=mix(vec3(.437,.324,.30),vec3(1.,.957,.91),pow(shade,1.01));
    if(i==452 || (i>=500&&i<=503))color=neutral-edge*(exterior?.072:.14);
    if(i>=504&&i<=507)color=neutral*vec3(1.,.909,.899)+.034;
    if(i==453)color=vec3(tone);
    if(i==454||i==462)color=vec3(.118,.181,.196)+shade*.177;
    if(i==455||i==461||i==464)color=vec3(.048,.045,.059)+shade*.051;
    if(i==456)color=vec3(1.);
    if(i==463)color=neutral*vec3(.933,.728,.708);
    if(i==465||i==466)color=neutral*vec3(.85,.742,.725);
    if(i==457||i==458||i==459||i>=468&&i<=470){
      float shine=pow(max(0.,dot(n,normalize(vec3(-.35,.47,.81)))),9.);
      color=mix(vec3(.092,.073,.079),vec3(.414,.337,.314),shade*shade);
      color+=vec3(.94,.83,.76)*(.08*pen.r+.054*small+.032*pen.g+shine*(.066+.062*pen.b));
      if(i==459||i==469)color*=.7;
      if(i==468)color*=1.14;
    }
    if(i==460||i==467)color=vec3(.202,.156,.143)+shade*.105;
    if(i==700||i==701)color=kit(neutral,l,tex.z,edge,stipple);
    if(exterior)color=mix(color,vec3(.195,.143,.121),edge*.32);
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
  // Soft contact shadow, comparing opposite taps to cancel planar slopes.
  float soft=0.;
  if(a.a>.1){
   float pxRadius=clamp(.0037/unit,2.3,12.);
   for(int k=0;k<4;k++){
    vec2 off=(d[k]+.41*d[(k+2)%4])*pxRadius;
    vec2 dz=z-vec2(texture(depth,uv+off).r,texture(depth,uv-off).r);
    dz=clamp(dz,vec2(-.006),vec2(.014));
    soft+=smoothstep(.00041,.0068,dz.x+dz.y);
   }
  }
  float alpha=max(smoothstep(0.,2.8,borders)*.73, smoothstep(0.,3.4,fold)*.70);
  float edge=clamp(max(alpha,step(.5,borders)*.351),0.,1.);
  c=mix(c,aa*.125,.85);
  c=mix(c,vec3(.142,.092,.081),edge*(a.a>.5?.925:.44));
  if(a.a>.1)c-=occl*.011+soft*.014;
  outColor=vec4(c,1.);
}`;
// Contrast directed resolve. Only filter silhouettes and visible strokes.
const resolve=`#version 300 es
precision highp float;
uniform highp sampler2D source, outerView;
uniform float blendSkin;
vec3 pixel(vec2 p){
 vec3 target=texture(source,p).rgb;
 if(blendSkin==0.)return target;
 vec4 garment=texture(outerView,p);
 vec3 skin=mix(vec3(1.),garment.rgb,garment.a);
 return mix(target,skin,blendSkin);
}
in vec2 uv;
out vec4 outColor;
float y(vec3 c){return dot(c,vec3(.299,.587,.114));}
void main(){
 vec2 d=1./vec2(textureSize(source,0));
 vec3 base=pixel(uv);
 float l=y(base);
 float a=y(pixel(uv-d)),b=y(pixel(uv+vec2(d.x,-d.y)));
 float c=y(pixel(uv+vec2(-d.x,d.y))),e=y(pixel(uv+d));
 float lo=min(l,min(min(a,b),min(c,e))),hi=max(l,max(max(a,b),max(c,e)));
 if(hi-lo<.074){outColor=vec4(base,1.);return;}
 vec2 dir=vec2(-a-b+c+e,a-b+c-e);
 float scale=1./(min(abs(dir.x),abs(dir.y))+.023*(a+b+c+e)+.006);
 dir=clamp(dir*scale,vec2(-5.),vec2(5.))*d;
 vec3 one=.5*(pixel(uv-dir*.16667)+pixel(uv+dir*.16667));
 vec3 two=.5*one+.25*(pixel(uv-dir*.5)+pixel(uv+dir*.5));
 vec3 filtered=(y(two)<lo||y(two)>hi)?one:two;
 outColor=vec4(mix(base,filtered,.82),1.);
}`;
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
function brush(){
 const size=1024,rowsY=512,a=new Uint8Array(size*rowsY*4);
 let seed=54733;
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 for(let ch=0;ch<4;ch++){
  const rings=[174,74,37,8][ch];
  const stripes=Array.from({length:rings},()=>[rand(),rand(),rand(),rand(),rand()]);
  const rows=[7,4,3,6][ch];
  for(let y=0;y<rowsY;y++)for(let x=0;x<size;x++){
    let u=x/size,v=y/rowsY;
    const q=rings*u+.169*Math.sin((u*4+v*2)*6.283)+.11*Math.sin((u*13-v*4)*6.283);
    const j=Math.floor(q), t=q-j;
    const [r,b,k,h,f]=stripes[(j+rings)%rings],z=v*rows+k;
    const wave=Math.sin((v*2+b)*6.283);
    const life=.5+.5*Math.cos((z+.14*wave)*6.283);
    const width=.038+.138*f+.085*life;
    const d=(t-.5-.084*wave-.075*Math.sin((z+h)*6.283))/width;
    const dark=Math.exp(-d*d)*(.12+.37*life)*(.4+.85*r);
    const light=Math.exp(-(d-1.6)*(d-1.6))*(.08+.105*h)*(.36+.64*life);
    let tone=.534+light-dark+(r-.5)*.24*life+(b-.5)*.096+.039*(rand()-.5);
    if(ch===3)tone=.50+.12*Math.sin(6.283*(u*5+v*3))+.097*Math.sin(6.283*(u*2-v*7))+.088*Math.cos(6.283*(u*13-v*9));
    a[(y*size+x)*4+ch]=Math.round(255*clamp(tone,0,1))
  }
 }
 return a;
}
// The two anatomical halves share geometry. Expand only once before uploading to the GPU.
function expandFigure(bin){
 const [pairs,pairedIndices,extra,extraIndices]=new Uint32Array(bin,0,4);
 const nudge=pairs*6,nv=pairs*2+extra,ni=pairedIndices*2+extraIndices,offset=16+nv*24;
 if(bin.byteLength!==16+(pairs+extra)*24+(pairedIndices+extraIndices)*2+nudge+115*118*48)throw Error('Incomplete anatomy file');
 const dst=new ArrayBuffer(offset+ni*4+115*118*48+nv*6);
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
 const poseSize=115*118*48;
 new Uint8Array(dst,offset+ni*4,poseSize).set(new Uint8Array(bin,pos+2*extraIndices,poseSize));
 const corrections=new Int8Array(dst,offset+ni*4+poseSize,nv*6);
 corrections.set(new Int8Array(bin,bin.byteLength-nudge));
 corrections.copyWithin(nudge,0,nudge);
 for(let i=nudge;i<2*nudge;i+=3)corrections[i]=-corrections[i];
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
async function figure(){
 const [first,second]=await Promise.all(['figure.bin?v=5','detail.bin?v=5'].map(unpack));
 const all=new Uint8Array(first.byteLength+second.byteLength);
 all.set(new Uint8Array(first));all.set(new Uint8Array(second),first.byteLength);
 return expandFigure(all.buffer)
}
// Neutral anatomical pose. Each row represents rotation and offset in the
// sagittal plane, in metres. Rows 21-23 carry the patellar mechanism.
function standingPose(){
 const rows=[
  [0.999478769,-0.032282981,0.009989531,-0.057555842],
  [0.999666055,-0.025841422,0.009727781,-0.051919165],
  [0.999811826,-0.019398789,0.009502361,-0.046280917],
  [0.999916076,-0.012955351,0.009313280,-0.040641334],
  [0.999978801,-0.006511375,0.009160545,-0.035000649],
  [0.999999998,-0.000067128,0.009044164,-0.029359098],
  [0.999979666,0.006377121,0.008964140,-0.023716913],
  [0.999917806,0.012821106,0.008920478,-0.018074330],
  [0.999814421,0.019264558,0.008913179,-0.012431583],
  [0.999669515,0.025707210,0.008942244,-0.006788906],
  [0.999483094,0.032148795,0.009007670,-0.001146533],
  [0.999255165,0.038589044,0.009109456,0.004495301],
  [0.998985739,0.045027691,0.009247598,0.010136362],
  [0.998674826,0.051464468,0.009422089,0.015776415],
  [0.998674826,0.051464468,0.009422089,0.015776415],
  [0.998855354,0.047832851,0.008298799,0.013553807],
  [0.999022676,0.044200603,0.007181866,0.011330209],
  [0.999176789,0.040567770,0.006071292,0.009105643],
  [0.999317692,0.036934400,0.004967081,0.006880134],
  [0.999445383,0.033300542,0.003869237,0.004653704],
  [0.999559860,0.029666244,0.002777763,0.002426376],
  [0.999450216,-0.033155178,0.001202697,-0.024136095],
  [0.999203127,0.039913801,0.002811603,0.010105450],
  [0.999559860,0.029666244,0.002459270,0.004938685],
  [0.999559860,0.029666244,0.002777763,0.002426376],
  [0.999559860,0.029666244,0.002777763,0.002426376],
  [0.999718303,0.023734249,0.002216471,0.001947711],
  [0.999841542,0.017801418,0.001658028,0.001465724],
  [0.999929573,0.011867960,0.001102456,0.000980432],
  [0.999982393,0.005934085,0.000549774,0.000491852],
  [1.000000000,0.000000000,0.000000000,0.000000000],
  [0.999478769,-0.032282981,0.009989531,-0.057555842],
  [0.999643482,-0.026700364,0.010000178,-0.052439464],
  [0.999777013,-0.021116914,0.010054882,-0.047323268],
  [0.999879359,-0.015532806,0.010153640,-0.042207500],
  [0.999950515,-0.009948213,0.010296450,-0.037092407],
  [0.999990481,-0.004363309,0.010483308,-0.031978235],
  [0.999478769,-0.032282981,0.009989531,-0.057555842],
  [0.999709193,-0.024114939,0.010219908,-0.046788621],
  [0.999872866,-0.015945287,0.010538259,-0.036023642],
  [0.999969778,-0.007774570,0.010944562,-0.025261623],
  [0.999999921,0.000396666,0.011438790,-0.014503284],
  [0.999963295,0.008567875,0.012020910,-0.003749342],
  [0.999859901,0.016738512,0.012690884,0.006999484],
  [0.999689747,0.024908032,0.013448667,0.017742477],
  [0.999452843,0.033075889,0.014294208,0.028478919],
  [0.999149206,0.041241537,0.015227450,0.039208094],
  [0.998778855,0.049404431,0.016248332,0.049929284],
  [0.998341817,0.057564027,0.017356784,0.060641775],
  [0.998341817,0.057564027,0.017356784,0.060641775],
  [0.999765819,0.021640393,0.011774367,0.021953841],
  [0.999897589,-0.014311211,0.007586236,-0.016909755],
  [0.998736957,-0.050244318,0.004797803,-0.055898782],
  [0.996285421,-0.086112483,0.003412674,-0.094962845],
  [0.992546152,-0.121869343,0.003432637,-0.134051452],
  [0.992546152,-0.121869343,0.003432637,-0.134051452],
  [0.982720647,-0.185094923,0.010533939,-0.189509840],
  [0.968871869,-0.247562721,0.021167364,-0.244400563],
  [0.951056516,-0.309016994,0.035289379,-0.298498899],
 ];
 const pose=new Float32Array(118*12);
 rows.forEach(([c,b,ty,tz],j)=>{
   const mat=[1,0,0,0,0,c,b,ty,0,-b,c,tz];
   pose.set(mat,12*j);pose.set(mat,12*(j+59))
 });
 return pose
}

export class Plate{
 constructor(canvas){
  this.canvas=canvas; this.models={};this.x=0;this.y=0;this.zoom=1;this.yaw=-126;this.tilt=5;this.t=1.79;
  this.onDraw=()=>{};this.styleVersion=0;
  this.cover=0;this.study=true;this.rest=standingPose();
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
  this.brush=this.tex(gl.RGBA8,1024,512,gl.RGBA,gl.UNSIGNED_BYTE,brush(),true);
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
  const live=name==='body',bin=live?await figure():await unpack(name+'.bin');
  const [nv,ni]=new Uint32Array(bin,0,2),stride=live?24:16,skip=live?16:8;
  const idx=skip+nv*stride;
  if(!nv||!ni||bin.byteLength!==idx+ni*4+(live?115*118*48+nv*6:0))throw Error('Не удалось прочитать модель');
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
  if(live){
    const shift=idx+ni*4+115*118*48;
    const corrections=new Int8Array(bin,shift,nv*6);
    model.corrective=buf(g.ARRAY_BUFFER,corrections);
    for(let i=7;i<=8;i++){g.vertexAttribPointer(i,3,g.BYTE,true,6,(i-7)*3);g.enableVertexAttribArray(i)}
    const outside=Object.entries(ranges).filter(([id])=>(id>=453&&id<=480)||(id>=501&&id<=508)||id==701||id==702);
    const kit=new Uint32Array(outside.reduce((n,[id,r])=>n+r[1],0));
    let offset=0;
    for(const [id,[first,count]] of outside){kit.set(idxs.subarray(first,first+count),offset);offset+=count}
    const shell=buf(g.ELEMENT_ARRAY_BUFFER,kit);
    Object.assign(model,{data,points,idxs,sample,anim:new Float32Array(bin,idx+ni*4,115*118*12),corrections,shell,kitCount:kit.length});
  }
  g.bindVertexArray(null);this.models[name]=model;return model
 }
 show(names){this.shown=names.map(n=>this.models[n]).filter(Boolean);this.invalidate()}
 style(fn){
  this.styleVersion++;this.colors.fill(0);
  for(let id=1;id<2048;id++){const p=fn(id);if(p)this.colors.set([p[0],p[1],p[2]||0,p[3]||255],id*4)}
  const g=this.g,body=this.models.body;
  if(this.shown[0]===body){
    // Avoid skinning and rasterizing the entire skeleton and face behind the exterior.
    let key='';
    for(const id of Object.keys(body.ranges))if(this.colors[4*id+3])key+=id+',';
    if(key!==body.key){
       body.key=key;
       body.active=body.active||g.createBuffer();
       const total=Object.entries(body.ranges).reduce((sum,[id,r])=>sum+(this.colors[4*id+3]?r[1]:0),0);
       const visible=new Uint32Array(total);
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
 resize(tile){
  let g=this.g,c=this.canvas,box=c.getBoundingClientRect();if(!box.width||!box.height)return false;
  const moving=this.playing||this.dragging;
  const budget=moving?1550000:2850000;
  let d=Math.min((devicePixelRatio||1.5)*(moving?1:1.16),moving?2.7:3.5,Math.sqrt(budget/(box.width*box.height)));d=Math.max(.65,d);
  if(devicePixelRatio<=1.2)d=Math.min(2,Math.sqrt(budget/(box.width*box.height)));
  let w=Math.max(2,Math.round(box.width*d)),h=Math.max(2,Math.round(box.height*d));this.dpr=d;
  if(tile){w=1144;h=1344;this.dpr=3.5}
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
  const {points:p,data:d,corrections:r}=this.models.body,a=i*12,j=i*24,b=this.m,k0=i*6,scale=this.flex*.0297/127;
  const x=p[a]/16383.5+r[k0]*scale,y=p[a+1]/16383.5+r[k0+1]*scale,z=p[a+2]/16383.5+r[k0+2]*scale;let u=0,v=0,w=0;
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
 draw(tile=null){
  if(this.exporting&&!tile)return;
  if(!this.shown?.length||this.shown[0].live&&!this.shown[0].active||!this.resize(tile))return;
  const g=this.g,{w,h}=this,live=this.shown[0].live;
  const a=this.yaw*Math.PI/180,b=this.tilt*Math.PI/180,c=Math.cos(a),s=Math.sin(a),d=Math.cos(b),l=Math.sin(b);
  const basis=[c,-s*l,s*d,0,d,l,-s,-c*l,c*d];
  const aspect=tile?3840/2160:h/w;
  let ctr=[0,.85,0],height=1.84;
  if(live){
    let f=clamp(this.t*30,0,114),first=Math.min(113,Math.floor(f)),mix=f-first;
    const ar=this.models.body.anim,m=this.m,st=first*m.length;
    for(let i=0;i<m.length;i++)m[i]=ar[st+i]*(1-mix)+ar[st+m.length+i]*mix;
    if(this.study)m.set(this.rest);
    const ramp=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
    this.flex=this.study?0:ramp((this.t-.18)/1.62)*ramp((3.57-this.t)/1.48);
    g.bindTexture(g.TEXTURE_2D,this.bones);g.texSubImage2D(g.TEXTURE_2D,0,0,0,3,118,g.RGBA,g.FLOAT,m);
    
    let mnx=9,mxx=-9,mny=9,mxy=-9;
    for(let i of this.models.body.sample){
      let [x,y,z]=this.skinned(i),xp=c*x-s*z,yp=d*y-l*(s*x+c*z);
      mnx=Math.min(mnx,xp);mxx=Math.max(mxx,xp);mny=Math.min(mny,yp);mxy=Math.max(mxy,yp)
    }
    const midX=(mnx+mxx)/2,midY=(mny+mxy)/2;
    ctr=[midX*c-midY*s*l,midY*d,-midX*s-midY*c*l];
    height=Math.max((mxy-mny)*1.066,(mxx-mnx)*aspect*1.14,1.16)
  }
  if(this.focus){
    const obj=this.focus.ids?this.bounds(this.focus.ids):this.focus;
    const [ex,ey,ez]=obj.extent;
    ctr=obj.center.slice();
    height=Math.max(.024,ey*1.48,Math.hypot(ex,ez)*aspect*1.35,Math.hypot(ex,ez)*.92);
  }
  height/=this.zoom;
  // Off-axis orthographic frusta. Each tile has 32 px of overlap for
  // the depth, ambient occlusion, ink and antialiasing passes.
  const ox=this.x*height/aspect-(tile?(tile.x+540-1080)*height/3840:0);
  const oy=this.y*height+(tile?(1920-tile.y-640)*height/3840:0);
  if(tile)height*=h/3840;
  ctr[0]+=-ox*c-oy*s*l;ctr[1]+=oy*d;ctr[2]+=ox*s-oy*c*l;
  this.view={basis,ctr,height};
  const blend=live&&!this.isolated?.length?this.cover:0;
  // While the opacity slider moves, only the compositing pass needs to run again.
  const key=[w,h,live,this.styleVersion,this.study,this.t,this.yaw,this.tilt,...ctr,height].join('|');
  let {p,u}=this.base;
  const refresh=key!==this.frameKey;
  g.bindFramebuffer(g.FRAMEBUFFER,this.fb);g.viewport(0,0,w,h);

  g.enable(g.DEPTH_TEST);g.disable(g.CULL_FACE);g.useProgram(p);
  const tex=(name,i,x)=>{g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,x);g.uniform1i(u[name],i)};
  tex('bones',0,this.bones);tex('table',1,this.palette);tex('paper',2,this.brush);
  g.uniform2f(u.pixelOrigin,tile?tile.x-32:0,tile?3840-tile.y-1280-32:0);
  g.uniform1f(u.flex,live?this.flex:0);g.uniform1i(u.exterior,0);
  g.uniformMatrix3fv(u.basis,false,basis);g.uniform3fv(u.center,ctr);g.uniform2f(u.scale,2*h/w/height,2/height);
  if(refresh){this.frameKey=key;this.renderedInside=false;this.renderedOutside=false}
  if(blend<1&&!this.renderedInside){
  this.renderedInside=true;this.renderedOutside=false;
  g.clearBufferfv(g.COLOR,0,[1,1,1,1]);g.clearBufferfv(g.COLOR,1,[0,0,0,0]);g.clear(g.DEPTH_BUFFER_BIT);
  for(const m of this.shown){
    g.bindVertexArray(m.vao);g.uniform1i(u.animated,m.live?1:0);
    if(m.live&&!m.active)continue;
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
  }
  // A second independent depth pass keeps silhouettes intact and preserves anatomical picking.
  if(blend>0&&!this.renderedOutside){
    this.renderedOutside=true;
    const m=this.models.body;
    g.bindFramebuffer(g.FRAMEBUFFER,this.fb);g.drawBuffers([g.COLOR_ATTACHMENT0,g.NONE]);
    g.clearBufferfv(g.COLOR,0,[1,1,1,0]);g.clear(g.DEPTH_BUFFER_BIT);
    ({p,u}=this.base);g.useProgram(p);g.enable(g.DEPTH_TEST);
    tex('bones',0,this.bones);tex('table',1,this.palette);tex('paper',2,this.brush);
    g.uniform1i(u.animated,1);g.uniform1i(u.exterior,1);
    g.bindVertexArray(m.vao);g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,m.shell);
    g.drawElements(g.TRIANGLES,m.kitCount,g.UNSIGNED_INT,0);
    g.bindVertexArray(null);g.disable(g.DEPTH_TEST);
    g.drawBuffers([g.COLOR_ATTACHMENT0,g.COLOR_ATTACHMENT1]);
  }
  g.disable(g.DEPTH_TEST);g.bindFramebuffer(g.FRAMEBUFFER,null);({p,u}=this.aa);g.useProgram(p);
  tex('source',0,this.strokes);tex('outerView',1,this.targets[0]);g.uniform1f(u.blendSkin,blend);
  g.drawArrays(g.TRIANGLES,0,3);if(!tile)this.onDraw(this)
 }
 pick(x,y){
  const g=this.g,rect=this.canvas.getBoundingClientRect(),data=new Uint8Array(4);
  g.bindFramebuffer(g.FRAMEBUFFER,this.fb);g.readBuffer(g.COLOR_ATTACHMENT1);
  g.readPixels(clamp(Math.floor((x-rect.left)*this.dpr),0,this.w-1),clamp(Math.floor((rect.bottom-y)*this.dpr),0,this.h-1),1,1,g.RGBA,g.UNSIGNED_BYTE,data);
  g.readBuffer(g.COLOR_ATTACHMENT0);g.bindFramebuffer(g.FRAMEBUFFER,null);
  return data[0]+256*data[1]
 }
}
