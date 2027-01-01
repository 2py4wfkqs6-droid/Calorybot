// Pick a point actually visible on each structure. Skip occluded labels.
const front=[
 [0,.151,'Дельтовидная',[136,564]], [1,.135,'Большая\nгрудная',[196]],
 [0,.32,'Бицепс',[126]], [1,.355,'Прямая мышца\nживота',[600]],
 [0,.665,'Прямая мышца\nбедра',[202]], [1,.635,'Портняжная',[204]],
 [1,.794,'Икроножная',[166,560]], [0,.765,'Передняя\nбольшеберцовая',[226]]
];
const rear=[
 [0,.153,'Трапециевидная',[228]], [1,.146,'Дельтовидная',[566,564]],
 [0,.324,'Трицепс',[230]],[1,.34,'Широчайшая\nмышца спины',[180]],
 [0,.625,'Большая\nягодичная',[168]], [1,.658,'Двуглавая\nмышца бедра',[128]],
 [1,.79,'Икроножная',[560,166]], [0,.761,'Пяточное\nсухожилие',[562]]
];
const side=[
 [0,.142,'Дельтовидная',[564,136,566]],[1,.155,'Трапециевидная',[228]],
 [0,.324,'Бицепс',[126]],[1,.335,'Трицепс',[230]],
 [0,.646,'Прямая мышца\nбедра',[202]],[1,.594,'Большая\nягодичная',[168]],
 [0,.762,'Передняя\nбольшеберцовая',[226]],[1,.768,'Икроножная',[560,166]]
];
const bones=[
 [0,.15,'Череп',[442]],[1,.122,'Ключица',[306]],
 [0,.305,'Плечевая\nкость',[372]],[1,.344,'Рёбра',[114,116,118,112,110,108]],
 [0,.628,'Тазовая\nкость',[404]],[1,.62,'Бедренная\nкость',[238]],
 [1,.783,'Малоберцовая\nкость',[338]],[0,.76,'Большеберцовая\nкость',[248]]
];
export function captions(root,pl,select){
 let timer;
 return (enabled,layer)=>{
   clearTimeout(timer);
   root.replaceChildren();
   if(!enabled||pl.zoom>1.16||Math.abs(pl.tilt)>12||Math.abs(pl.x)+Math.abs(pl.y)>.03)return;
   timer=setTimeout(()=>{
     if(pl.exporting)return;
     const {g,w,h}=pl, W=pl.canvas.clientWidth,H=pl.canvas.clientHeight;
     if(!w||!h||W<280||H<330||W/H<.565)return;
     const a=((pl.yaw%360)+360)%360, angle=Math.min(a,360-a);
     const profile=angle>56&&angle<124;
     let list=layer==='skeleton'?bones:profile?side:angle>90?rear:front;
     const pixels=new Uint8Array(w*h*4);
     g.bindFramebuffer(g.FRAMEBUFFER,pl.fb);g.readBuffer(g.COLOR_ATTACHMENT1);
     g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,pixels);
     g.readBuffer(g.COLOR_ATTACHMENT0);g.bindFramebuffer(g.FRAMEBUFFER,null);
     const points=new Map(),edges=new Int32Array(2*h);edges.fill(w);
     const step=Math.max(1,Math.floor(w/570));
     for(let j=0;j<h;j+=step){
       for(let i=0;i<w;i+=step){
         const q=4*((h-1-j)*w+i),id=pixels[q]+256*pixels[q+1]-1;
         if(id<0)continue;
         edges[j*2]=Math.min(edges[j*2],i);edges[j*2+1]=Math.min(edges[j*2+1],w-i);
         let r=points.get(id);
         if(!r){r=[];points.set(id,r)}
         r.push(i,j)
       }
     }
     let paths='';
     const group=document.createDocumentFragment();
     for(const [column,y0,txt,ids] of list){
       const right=profile&&layer!=='skeleton'&&a>180?!column:!!column;
       let key,best=Infinity,anchor;
       for(const k of ids)for(const id of [k,k+1]){
         let pts=points.get(id);if(!pts||pts.length<26)continue;
         let x=0,y=0;
         for(let j=0;j<pts.length;j+=2){x+=pts[j];y+=pts[j+1]}
         x/=pts.length/2;y/=pts.length/2;
         const cost=(right?w-x:x)/w+Math.abs(y/h-y0)*.25-pts.length/(w*h)*.9;
         if(cost>=best)continue;
         let near=Infinity;
         for(let j=0;j<pts.length;j+=2){
            const d=(pts[j]-x)**2+(pts[j+1]-y)**2;
            if(d<near){anchor=[pts[j]*W/w,pts[j+1]*H/h];near=d}
         }
         key=id;best=cost
       }
       if(!anchor||!profile&&((anchor[0]<W*.395&&right)||(anchor[0]>W*.605&&!right)))continue;
       const [x,y]=anchor;
       // Leave room for the full-screen and 4K controls above the first right label.
       let py=y0>.72&&!right?Math.min(y0*H,H-108):y0*H;
       if(right&&y0<.19){
         py=Math.max(py,113);
         if(py+35>H*.324)continue
       }
       if(!right&&y0>.72&&py-H*.65<39)continue;
       if(H<430&&y0<.19)continue;
       if(H<410&&y0>.72)continue;
       const b=document.createElement('button');b.textContent=txt;b.className='legend-mark';b.setAttribute('aria-label',txt.replace('\n',' '));
       b.style.cssText=(right?'right':'left')+':6px;top:'+py+'px;text-align:'+(right?'right':'left');
       b.onclick=()=>select(key);group.append(b);
       const lineX=right?W-21:21,elbow=right?Math.max(x+8,W*.805):Math.min(x-8,W*.195);
       const ly=py+(txt.includes('\n')?17:11);
       paths+='<path d="M'+lineX+' '+ly+'H'+elbow+'L'+x+' '+y+'"/><circle cx="'+x+'" cy="'+y+'" r="2.25"/>';
     }
     root.innerHTML='<svg aria-hidden="true" viewBox="0 0 '+W+' '+H+'">'+paths+'</svg>';
     root.append(group);
     for(const el of root.querySelectorAll('button')){
       const box=el.getBoundingClientRect();
       const row=parseFloat(el.style.top)*h/H,slot=el.style.right?1:0;
       let edge=w;
       for(let j=Math.max(0,Math.floor(row-14*h/H));j<Math.min(h,row+14*h/H);j++)edge=Math.min(edge,edges[j*2+slot]);
       if(box.width+6>edge*W/w)el.style.fontSize=Math.max(10,Math.min(12,(edge*W/w-6)/box.width*12))+'px'
     }
   },110);
 }
}
