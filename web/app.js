import {surface} from './surface.js?v=5';
import {captions} from './labels.js?v=5';
import {Plate} from './plate.js?v=5';
const $=id=>document.getElementById(id);
const qa=(s,e=document)=>Array.from(e.querySelectorAll(s));
const icon=name=>'<svg aria-hidden="true"><use href="#i-'+name+'"/></svg>';
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
const j=async url=>{const r=await fetch(url);if(!r.ok)throw Error(url);return r.json()};
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const go=()=>!wide()&&$('toolbar').scrollIntoView({block:'start',behavior:reduced?'instant':'smooth'});
const typeName={muscle:'Мышца',tendon:'Сухожилие',ligament:'Связка',cartilage:'Хрящ',bone:'Кость',tooth:'Зуб'};
let reference={},ex,db,atlas,byBase={},byCell={},byId={},links={},entries=[],pl,ready=false,fallback=false;
let contextBones=false;
let map=false,layer='muscles',page='steps',selected=null,isolated=false,highlight='main',angle=-120;
let study=true,deep=false,labeled=true,section=null;
const studyAngle=()=>study?0:angle;
let t=1.8,speed=1,playing=false,last=0,raf=0,step=-1,aToken=0,turnRAF=0;
const dialog=$('dialog'),film=$('film'),tg=()=>window.Telegram?.WebApp;
function initTelegram(){
  try{const a=tg();if(!a)return;a.ready();a.expand();a.setHeaderColor?.('#ffffff');a.setBackgroundColor?.('#ffffff');
    if(a.isVersionAtLeast?.('7.7'))a.disableVerticalSwipes?.();
    a.BackButton?.onClick(back);backState()}catch{}
}
function backState(){const b=tg()?.BackButton;if(!b)return;try{if(dialog.open||map||wide()||selected||!study||section)b.show();else b.hide()}catch{}}
function back(){if(dialog.open)dialog.close();else if(wide())wideView(false);else if(selected||section)reset();else if(map)mode(false);else if(!study)changeView(true)}
const wide=()=>document.body.classList.contains('wide');
if(tg())initTelegram();else window.addEventListener('load',initTelegram,{once:true});
function wideView(on){
 document.body.classList.toggle('wide',on);$('expand').innerHTML=icon(on?'close':'max');
 $('expand').setAttribute('aria-label',on?'Свернуть':'На весь экран');backState();pl?.invalidate()
}
$('expand').onclick=()=>wideView(!wide());
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!dialog.open)back()});
function camera(yaw=map?0:studyAngle(),tilt=map||study?0:4,zoom=1){
 if(!pl)return;cancelAnimationFrame(turnRAF);Object.assign(pl,{yaw,tilt,zoom,x:0,y:0});pl.invalidate()
}
function rotate(a){
 if(!pl||!ready||fallback)return;cancelAnimationFrame(turnRAF);let d=(a-pl.yaw)%360;d=d>180?d-360:d< -180?d+360:d;
 const start=performance.now(),from=pl.yaw;
 const move=now=>{const p=reduced?1:clamp((now-start)/335,0,1);pl.yaw=from+d*p*p*(3-2*p);pl.invalidate();if(p<1)turnRAF=requestAnimationFrame(move)};
 turnRAF=requestAnimationFrame(move)
}
let opacity=0;
function cover(){
 const visible=!map&&!fallback&&ready&&!isolated;
 $('veil').hidden=!visible;
 const mix=visible?opacity:0;
 $('opacity').value=String(opacity);
 $('opacity').style.setProperty('--pct',opacity+'%');
 $('opacity').setAttribute('aria-valuetext',opacity+' %');
 $('coverToggle').textContent=opacity+' %';
 $('coverToggle').setAttribute('aria-label',opacity?'Убрать внешний слой':'Показать внешний слой полностью');
 $('caption').hidden=map||!study||fallback||!!selected||!!section||mix>70;
 if(!pl||!ready||fallback)return;
 pl.cover=mix/100;
 if(!map&&!selected){
   const note=section?.area==='Бёдра'&&section.depth?'Выделена промежуточная широкая мышца':section?.area==='Живот'?['Прямая и наружная косая мышцы','Внутренняя косая мышца','Поперечная мышца живота'][section.depth]:null;
   $('guide').lastElementChild.textContent=mix>70?'Коснись фигуры, чтобы открыть анатомию':note||(layer==='skeleton'?'Поверни модель или коснись кости':'Поверни модель или коснись мышцы');
 }
 pl.invalidate()
}
$('opacity').oninput=e=>{opacity=Number(e.target.value);cover()};
$('coverToggle').onclick=()=>{opacity=opacity?0:100;cover()};
function layers(){
 for(const b of qa('[data-layer]'))b.setAttribute('aria-pressed',String(b.dataset.layer===layer));
 $('detail').hidden=map||layer==='skeleton'||fallback;
 $('detail').setAttribute('aria-pressed',String(deep));
 $('detail').setAttribute('aria-label',deep?'Вернуть внешний контур':'Открыть мышцы лица, кистей и стоп');
 $('detail').querySelector('span').textContent=deep?'Контур':'Глубже';
 $('ultra').hidden=map||fallback||!ready;
 $('thigh').hidden=map||fallback||section?.area!=='Бёдра'||isolated||layer==='skeleton';
 for(const b of qa('[data-quad]'))b.setAttribute('aria-pressed',String(+b.dataset.quad===section?.depth));
 $('belly').hidden=map||fallback||section?.area!=='Живот'||isolated||layer==='skeleton';
 for(const b of qa('[data-depth]'))b.setAttribute('aria-pressed',String(+b.dataset.depth===section?.depth));
 cover();
 if(!pl||!ready||fallback)return;
 pl.study=study&&!map;
 const active=new Set(selected?.ids||[]), bone=layer==='skeleton';
 if(map){
   pl.show(bone?['atlas-skeleton']:['atlas-skeleton','atlas-muscles']);
   pl.style(id=>{const it=byId[id];if(!it)return;let muscle=it.type==='muscle';return [active.has(id)?255:muscle&&!selected?34:0,muscle?255:60,0]});
 }else{
   pl.show(['body']);
   const focusDepth=active.has(605)||active.has(606)?2:active.has(603)||active.has(604)?1:0;
   pl.style(surface(db,layer,selected,study,deep,highlight,ex,section?.area==='Живот'?section.depth:focusDepth,section?.area==='Бёдра'?section.depth:0));
 }
 let ids=selected?.ids;
 pl.isolated=isolated&&ids?.length?[...ids]:null;
 if(pl.isolated&&contextBones){
   const b=map?atlas.skeleton.filter(a=>a.type==='bone').map(a=>a.id):db.items.filter(a=>a.layer==='bones').flatMap(a=>a.cells.map(c=>c+1));
   pl.isolated.push(...b.filter(i=>!ids.includes(i)));
 }
 $('board').classList.toggle('feather',!!pl.isolated&&contextBones);
 pl.focus=isolated&&ids?.length?(map?{center:selected.center.slice(),extent:selected.extent}:{ids}):section?.focus||null;
 if(map||isolated)$('guide').lastElementChild.textContent=isolated?'Поверни деталь или измени масштаб':(layer==='skeleton'?'Поверни модель или коснись кости':'Поверни модель или коснись мышцы');
}
function deselect(){
 section=null;qa('[data-region]').forEach(b=>b.setAttribute('aria-pressed','false'));selected=null;contextBones=false;isolated=false;$('pick').hidden=true;$('guide').hidden=false;backState()
}
function reset(){
 opacity=0;deselect();camera();layers()
}
function chooseLayer(newLayer){
 layer=newLayer;deselect();camera(map||study?pl?.yaw:angle);layers()
}
qa('[data-layer]').forEach(b=>b.onclick=()=>chooseLayer(b.dataset.layer));
qa('[data-angle]').forEach(b=>b.onclick=()=>rotate(+b.dataset.angle));
$('reset').onclick=()=>reset();
function zoom(scale){if(!pl)return;let old=pl.zoom;pl.zoom=clamp(old*scale,.72,12);pl.x*=pl.zoom/old;pl.y*=pl.zoom/old;pl.invalidate()}
$('closer').onclick=()=>zoom(1.43);$('away').onclick=()=>zoom(1/1.43);
function pickup(){
 const target=selected;if(!target)return;
 $('guide').hidden=true;$('pick').hidden=false;
 $('pick').innerHTML='<div class="pick-head"><div><strong>'+esc(target.title)+'</strong><small>'+esc(target.subtitle)+'</small></div><button id="dismiss" class="round" aria-label="Снять выделение">'+icon('close')+'</button></div>'+
 (target.desc?'<p>'+esc(target.desc)+'</p>':'')+'<div class="buttons"><button id="isolate">'+icon(isolated?'left':'focus')+(isolated?'На модели':'Рассмотреть отдельно')+'</button>'+(isolated&&layer==='muscles'?'<button id="support">'+(contextBones?'Без костей':'С костями')+'</button>':'')+'<button id="choose">Выбрать другую</button></div>';
 if($('support'))$('support').onclick=()=>{contextBones=!contextBones;pickup();layers()};
 $('dismiss').onclick=reset;$('isolate').onclick=()=>{isolated=!isolated;camera(isolated?(map?pl.yaw:bestAngle(target.ids[0]-1)):undefined,isolated?3:undefined);pickup();layers()};$('choose').onclick=search;
 backState()
}
function bestAngle(raw){
 const back=[128,166,168,170,178,180,206,208,212,220,222,228,230,332,388,560,562,566];
 return (raw%2?-1:1)*(back.includes(raw-raw%2)?154:24)
}
function groupNote(group){
 const count=group.ids.filter(k=>!db.muscles[k]?.length).length;
 if(count)return ' Показаны доступные части группы. Глубокие мышцы этой группы описаны в справочнике.';
 if(group.ids.includes('trapezius_upper'))return ' Трапециевидная мышца показана целиком.';
 return ''
}
function selectBody(items,sideCell,focus=false,group=null){
 const it=items[0],name=it.ru;
 if(section&&focus)deselect();
 if(focus)opacity=0;
 if(fallback||!ready){
   if(!group)return articleSheet(it);
   $('results').innerHTML='<p>'+esc(group.description)+'</p>'+items.map(m=>
     '<h3>'+esc(m.ru)+'</h3><small>'+esc(m.la)+'</small><p>'+esc(m.text)+'</p>').join('');
   showDialog(group.title);return
 }
 const cells=sideCell!=null&&it.sides[0]?[sideCell]:group?[...new Set(group.ids.flatMap(k=>db.muscles[k]||[]))]:items.flatMap(q=>q.cells);
 const ids=cells.map(i=>i+1).filter(id=>pl.models.body.ranges[id]);
 if(!ids.length){
   $('results').innerHTML=(group?'<p>'+esc(group.description)+'</p>':'')+'<p class="note">На этой модели нет отдельной поверхности для выделения.</p>'+items.map(m=>'<h3>'+esc(m.ru)+'</h3><small>'+esc(m.la)+'</small><p>'+esc(m.text)+'</p>').join('');
   showDialog(group?.title||it.ru);return
 }
 if(cells.some(id=>db.hide.includes(id)||id===198||id===199))deep=true;
 pause();layer=it.layer==='bones'?'skeleton':'muscles';isolated=focus;contextBones=!!group;
 const side=it.sides[it.cells.indexOf(sideCell)];
 selected={ids,title:group?.title||name,subtitle:group?'Работа в приседании':[it.la,side==='left'?'слева':side==='right'?'справа':''].filter(Boolean).join(' · '),desc:group?group.description+groupNote(group):it.text};
 if(focus)camera(bestAngle(cells[0]),3);
 pickup();layers()
}
const sides={l:'слева',r:'справа'};
function chooseStatic(item,focus=false){
 if(!ready||fallback)return;
 const match=reference[links[item.id]]||byBase[links[item.id]];
 layer=item.id<=650?'skeleton':'muscles';isolated=focus;contextBones=false;
 selected={title:item.ru,subtitle:[item.en,sides[item.side]].filter(Boolean).join(' · '),ids:[item.id],
 desc:match?.text||(typeName[item.type]+' · '+(item.min[1]>1.44?'Голова и шея':item.max[1]<.93?'Нижняя часть тела':'Верхняя часть тела')),
 center:item.min.map((x,k)=>(item.max[k]+x)/2),extent:item.min.map((x,k)=>item.max[k]-x)};
 if(focus)camera(/glute|back|dorsi|posterior|scapula|sacrum|spinae|trapezius|occipital|soleus|gastrocnemius/i.test(item.en)?155:19,3);
 pickup();layers()
}
function pick(x,y){
 if(!ready||!pl)return;if(!map&&pl.cover>.7){opacity=0;cover();return}const id=pl.pick(x,y);if(!id){if(selected)reset();return}
 if(isolated)return;
 if(map){if(byId[id])chooseStatic(byId[id])}
 else if(id>=453&&id<=480||id>=501&&id<=508){deep=true;layers();$('guide').lastElementChild.textContent='Внешний слой снят. Коснись нужной структуры.'}
 else if(byCell[id-1])selectBody([byCell[id-1]],id-1)
}
const pts=new Map();let start=null,dist=0,moved=false,mid;
function pair(){const [a,b]=[...pts.values()];return [Math.hypot(a.x-b.x,a.y-b.y),(a.x+b.x)/2,(a.y+b.y)/2]}
const canvas=$('figure');
canvas.onpointerdown=e=>{
 if(!ready||fallback||pts.size>=2)return;cancelAnimationFrame(turnRAF);
 canvas.setPointerCapture(e.pointerId);const p={x:e.clientX,y:e.clientY};pts.set(e.pointerId,p);
 if(pts.size===1){start=p;moved=false}else{mid=pair();dist=mid[0];moved=true}
};
canvas.onpointermove=e=>{
 const p=pts.get(e.pointerId);if(!p||!pl)return;
 if(!moved&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<4)return;moved=true;pl.dragging=true;
 const dx=e.clientX-p.x,dy=e.clientY-p.y;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(pts.size===2){
  const pos=pair();zoom(pos[0]/Math.max(1,dist));pl.x=clamp(pl.x+(pos[1]-mid[1])/canvas.clientWidth,-pl.zoom,pl.zoom);pl.y=clamp(pl.y+(pos[2]-mid[2])/canvas.clientHeight,-pl.zoom,pl.zoom);mid=pos;dist=pos[0];
 }else if(e.shiftKey){pl.x+=dx/canvas.clientWidth;pl.y+=dy/canvas.clientHeight}
 else{pl.yaw-=dx*.58;pl.tilt=clamp(pl.tilt+dy*.43,-85,85)}
 pl.invalidate()
};
function releasePointer(e){
 if(!pts.delete(e.pointerId))return;
 if(!pts.size&&pl.dragging){pl.dragging=false;pl.invalidate()}
 if(e.type==='pointerup'&&!moved)pick(e.clientX,e.clientY)
}
canvas.onpointerup=canvas.onpointercancel=releasePointer;
canvas.onwheel=e=>{if(e.ctrlKey||e.metaKey||wide()){e.preventDefault();zoom(Math.exp(-e.deltaY*.002))}};
function phase(){
 const n=t<.30?0:t<1.8?1:t<2.1?2:t<3.3?3:4;
 $('line').value=Math.round(t*100);$('line').style.setProperty('--pct',(t/3.8)*100+'%');
 let time=t.toFixed(1).replace('.',',')+' / 3,8 с';if($('time').textContent!==time)$('time').textContent=time;
 if(step===n||!ex)return;step=n;
 $('phase').textContent=ex.phases[n].title;
 if($('cue'))$('cue').textContent=ex.phases[n].cue;
 qa('[data-step]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.step===n)));
}
function paint(){
 if(pl&&!fallback){pl.t=t;pl.invalidate()}
 phase()
}
function tick(now){
 if(!playing)return;
 if(!last)last=now;
 if(now-last>=1000/30-2){
   if(fallback)t=film.currentTime;else t=(t+Math.min(now-last,120)*speed/1000)%3.8;
   last=now;paint()
 }
 raf=requestAnimationFrame(tick)
}
function setPlaying(value){
 playing=value;if(pl&&pl.playing!==value){pl.playing=value;if(!fallback)pl.invalidate()}$('play').innerHTML=icon(value?'pause':'play');$('play').setAttribute('aria-label',value?'Пауза':'Воспроизвести');
 if(value){last=0;cancelAnimationFrame(raf);raf=requestAnimationFrame(tick)}
 else cancelAnimationFrame(raf)
}
function pause(){setPlaying(false);film.pause()}
function seek(s){pause();t=clamp(s,0,3.8);if(fallback)film.currentTime=Math.min(3.79,t);paint()}
$('play').onclick=async()=>{
 if(!ex||!ready)return;if(playing)return pause();
 if(fallback){try{film.playbackRate=speed;await film.play()}catch{film.controls=true;return}}
 setPlaying(true)
};
$('line').oninput=e=>seek(e.target.value/100);
$('speed').onclick=()=>{speed=speed===1?.5:speed===.5?.25:1;film.playbackRate=speed;$('speed').textContent=String(speed).replace('.',',')+'×'};
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
function busy(txt){
 if(txt)$('callouts').replaceChildren();$('progress').textContent=txt;$('progress').hidden=!txt;
 for(const id of ['exercise','still','switch','detail'])$(id).disabled=!ready; $('play').disabled=!ready;$('lookup').disabled=!ready;
}
async function mode(next){
 if(!db||!ex||!pl||fallback||!ready)return;
 pause();deselect();layers();wideView(false);const key=++aToken;
 if(next){
  ready=false;busy('Загружаем слои атласа…');
  try{
   const [index,relations,sk,mu]=await Promise.all([atlas||j('atlas.json'),j('links.json'),pl.load('atlas-skeleton'),pl.load('atlas-muscles')]);
   if(aToken!==key)return;
   atlas=index;links=relations.links;reference=relations.articles;entries=atlas.skeleton.concat(atlas.muscles);
   byId=Object.fromEntries(entries.map(i=>[i.id,i]));
   for(const [m,items] of [[sk,atlas.skeleton],[mu,atlas.muscles]])for(const it of items)m.ranges[it.id]=[it.start,it.count];
  }catch(e){console.warn(e);ready=true;busy('Атлас не загрузился. Повтори попытку.');return}
 }
 map=next;ready=true;busy('');layer='muscles';document.body.classList.toggle('map',map);
 configure();
 $('parts').textContent='Все структуры'+(entries.length?' · '+entries.length:'');
 camera();layers();backState();window.scrollTo(0,0)
}
const zones=[
 ['Голова',0,[0,1.538,-.003],.42],['Плечи',-18,[0,1.302,-.003],.556],['Спина',180,[0,1.201,-.033],.649],
 ['Руки',29,[.249,1.081,-.051],.667],['Таз',160,[0,.868,0],.48],['Бёдра',22,[0,.687,0],.636],
 ['Голени',162,[0,.294,-.067],.58],['Стопы',38,[0,.069,-.024],.36],
 ['Живот',22,[0,1.043,.03],.487],['Кисти',-18,[.31,.831,.018],.286]
];
$('regions').innerHTML=zones.map(([title],i)=>'<button data-region="'+i+'" aria-pressed="false">'+esc(title)+'</button>').join('');
for(const button of qa('[data-region]'))button.onclick=()=>{
 if(!ready||fallback||map||!study)return;
 if(button.getAttribute('aria-pressed')==='true'){reset();go();return}
 deselect();
 const [title,yaw,center,extent]=zones[+button.dataset.region];
 if(title==='Живот'||title==='Бёдра'){layer='muscles';opacity=0}
 section={area:title,depth:0,focus:{center,extent:[extent*.57,extent*.65,extent*.26]}};
 button.setAttribute('aria-pressed','true');camera(yaw,title==='Стопы'?18:0);layers();backState();go()
};
for(const b of qa('[data-depth],[data-quad]'))b.onclick=()=>{
 if(!section||section.area!==(b.hasAttribute('data-quad')?'Бёдра':'Живот'))return;
 selected=null;isolated=false;contextBones=false;opacity=0;
 $('pick').hidden=true;$('guide').hidden=false;
 section.depth=Number(b.dataset.depth??b.dataset.quad);layers();
};
function configure(){
 $('switch').innerHTML=map?icon('left')+'Назад':icon('book')+'Атлас';
 $('heading').hidden=!map&&!fallback;
 $('heading').innerHTML=map?'<h1>Подробный атлас</h1><p>Мужская модель · Z-Anatomy</p>':'<h1>Приседания</h1><p>С собственным весом</p>';
 $('view').hidden=map||fallback;
 $('still').setAttribute('aria-pressed',String(study));
 $('exercise').setAttribute('aria-pressed',String(!study));
 $('tour').hidden=!study||map||fallback;
 $('learn').hidden=$('player').hidden=map||study;
 $('bodytools').hidden=!map&&!study;
 $('explore').hidden=!map;
 document.body.classList.toggle('study',!map&&study);
}
function changeView(next){
 if(!ready||fallback||map)return;
 pause();deselect();study=next;layer='muscles';deep=false;highlight='main';
 configure();camera();layers();backState();window.scrollTo(0,0);
 if(!next){seek(1.86);renderPage('steps')}
}
$('still').onclick=()=>changeView(true);
$('exercise').onclick=()=>changeView(false);
$('detail').onclick=()=>{if(!ready||fallback)return;opacity=0;deep=!deep;if(selected)deselect();layers()};
$('caption').onclick=()=>{labeled=!labeled;$('caption').setAttribute('aria-pressed',String(labeled));pl?.invalidate()};
$('switch').onclick=()=>mode(!map);
function showDialog(title,showSearch=false){
 pause();$('sheetTitle').textContent=title;$('searchbar').hidden=!showSearch;$('results').scrollTop=0;
 if(!dialog.open)dialog.showModal();backState()
}
// Render the actual geometry in six overlapping tiles. Do not retain a
// full-size depth buffer, object ID buffer or multisampled target on phones.
let printURL=null,printJob=0;
function releasePrint(){
 ++printJob;
 if(printURL){URL.revokeObjectURL(printURL);printURL=null}
 if($('printBox')||$('printStatus'))$('results').replaceChildren()
}
$('ultra').onclick=async()=>{
 if(!pl||!ready||fallback||map||pl.exporting)return;
 cancelAnimationFrame(turnRAF);pause();
 const job=++printJob,results=$('results'),out=document.createElement('canvas');
 const alive=()=>dialog.open&&job===printJob&&!fallback;
 results.innerHTML='<div id="printStatus" role="status"><p>Готовим кадр 4K…</p><progress value="0" max="6"></progress></div>';
 showDialog('Кадр 4K');
 const progress=results.querySelector('progress');
 try{
  out.width=2160;out.height=3840;
  const ctx=out.getContext('2d',{alpha:false});
  if(!ctx)throw Error('Canvas');
  pl.exporting=true;
  const original=canvas.style.visibility;
  try{
   canvas.style.visibility='hidden';
   for(let y=0;y<3840;y+=1280)for(let x=0;x<2160;x+=1080){
    await new Promise(requestAnimationFrame);
    if(!alive())return;
    pl.draw({x,y});
    if(pl.g.isContextLost()||canvas.width!==1144)throw Error('WebGL');
    ctx.drawImage(canvas,32,32,1080,1280,x,y,1080,1280);
    progress.value++;
   }
  }finally{
   pl.exporting=false;canvas.style.visibility=original;pl.frameKey=null;
   if(!fallback)pl.invalidate()
  }
  ctx.fillStyle='#777170';ctx.font='20px sans-serif';ctx.textAlign='center';
  ctx.fillText('Атлас движений   ·   Female Anatomy © CheRa   /   Draw Practice Lab   ·   адаптация   ·   CC BY 4.0   ·   MakeHuman CC0',1080,3816);
  const blob=await new Promise(r=>out.toBlob(r,'image/png'));
  if(!alive())return;
  if(!blob)throw Error('Image encoding');
  printURL=URL.createObjectURL(blob);
  results.innerHTML='<div id="printBox"><img id="printImage" alt="Выбранный ракурс модели в 4K" width="2160" height="3840"></div>'+
    '<div class="printActions"><button class="link" id="printZoom">Увеличить</button><a id="savePrint" download="atlas-4k.png">Сохранить PNG</a></div>'+
    '<small>2 160 × 3 840 пикселей. Коснись участка для увеличения. На iPhone можно удержать картинку для сохранения.</small>';
  const box=$('printBox'),img=$('printImage'),button=$('printZoom');
  img.src=$('savePrint').href=printURL;
  const save=$('savePrint');
  if(typeof File==='function'&&navigator.share&&navigator.canShare){
   const data={files:[new File([blob],'atlas-4k.png',{type:'image/png'})]};
   if(navigator.canShare(data))save.onclick=async e=>{
    e.preventDefault();
    try{await navigator.share(data)}
    catch(err){if(err.name!=='AbortError'){save.onclick=null;save.textContent='Скачать PNG'}}
   }
  }
  let large=false;
  function scale(x=.5,y=.5){
   large=!large;img.classList.toggle('full',large);
   img.style.width=large?Math.max(2160/(devicePixelRatio||1),box.clientWidth*2)+'px':'';
   button.textContent=large?'Целиком':'Увеличить';button.setAttribute('aria-pressed',String(large));
   box.scrollLeft=img.clientWidth*x-box.clientWidth/2;box.scrollTop=img.clientHeight*y-box.clientHeight/2
  }
  button.onclick=()=>scale();
  img.onclick=e=>{const r=img.getBoundingClientRect();scale((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)}
 }catch(e){
  if(alive())results.innerHTML='<p id="printStatus">Не удалось собрать кадр 4K. Закрой окно и попробуй ещё раз.</p>';
 }finally{out.width=out.height=1}
};
dialog.onclose=()=>{releasePrint();backState()};
dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
$('close').onclick=()=>dialog.close();
function row(title,desc,key){
 return '<button class="row" '+key+'><span>'+esc(title)+'<small>'+esc(desc)+'</small></span>'+icon('right')+'</button>'
}
function articleSheet(it){
 $('results').innerHTML='<h3>'+esc(it.ru)+'</h3><small>'+esc(it.la)+'</small><p>'+esc(it.text)+'</p>'+
 (it.parent&&byBase[it.parent]&&!fallback?row('Показать область',byBase[it.parent].ru,'id="parent"'):'')+'<button class="link" id="again">К поиску</button>';
 showDialog('Справочник');$('again').onclick=search;
 if($('parent'))$('parent').onclick=()=>{dialog.close();selectBody([byBase[it.parent]],null,true);go()}
}
const norm=s=>String(s).toLowerCase().replaceAll('ё','е').replace(/[^a-zа-я0-9]+/g,' ').trim();
let filter='all';
function search(){
 $('q').value='';filter='all';$('types').innerHTML=[['all','Всё'],['muscles','Мышцы'],['bones','Кости'],['other','Другие']].map(([key,title])=>'<button data-type="'+key+'">'+title+'</button>').join('');
 qa('[data-type]').forEach(b=>b.onclick=()=>{filter=b.dataset.type;list()});list();showDialog(map?'Структуры атласа':'Найти в модели',true)
}
function list(){
 const q=norm($('q').value).split(' ');
 qa('[data-type]').forEach(b=>b.setAttribute('aria-pressed',String(filter===b.dataset.type)));
 let results=[];
 for(const a of (map?entries:db.items)){
   const cat=map?(a.type==='bone'?'bones':a.type==='muscle'?'muscles':'other'):a.layer;
   if(filter!=='all'&&filter!==(cat==='bones'||cat==='muscles'?cat:'other'))continue;
   if(!map&&(a.mode==='lite'||a.layer==='shell'))continue;
   const it=map?reference[links[a.id]]||byBase[links[a.id]]:a;
   const name=norm([a.ru,a.en,it?.la,...(it?.aliases||[]),map?sides[a.side]:''].join(' '));
   if(!q.every(w=>name.includes(w)))continue;
   let extra=!map&&(!a.cells.length||fallback);
   results.push({a,score:(extra?2:0)+(norm(a.ru).startsWith(q[0])?0:1),desc:map?[typeName[a.type],sides[a.side],a.en].filter(Boolean).join(' · '):[extra?'Справка':null,a.la].filter(Boolean).join(' · ')})
 }
 results.sort((a,b)=>a.score-b.score||a.a.ru.localeCompare(b.a.ru,'ru'));
 const box=$('results');box.innerHTML='';box.scrollTop=0;
 if(!results.length){box.innerHTML='<p>Совпадений нет. Введи часть названия или выбери «Всё».</p>';return}
 let start=0;
 function more(){
   const chunk=results.slice(start,start+50);
   box.insertAdjacentHTML('beforeend',chunk.map(({a,desc},i)=>row(a.ru,desc,'data-pos="'+(start+i)+'"')).join(''));start+=chunk.length;
   if(start<results.length)box.insertAdjacentHTML('beforeend','<button class="link" id="more">Показать ещё</button>');
 }
 more();box.onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.id==='more'){b.remove();more();return}if(!b.hasAttribute('data-pos'))return;
  const item=results[+b.dataset.pos].a;
  if(!map&&(!item.cells.length||fallback)){articleSheet(item);return}
  dialog.close();if(map)chooseStatic(item,true);else selectBody([item],null,true);go()
 }
}
$('q').oninput=list;$('lookup').onclick=search;$('parts').onclick=search;
const fold=(title,text)=>'<details><summary>'+esc(title)+'</summary><p>'+esc(text)+'</p></details>';
function renderPage(next){
 if(!ex)return;page=next;
 qa('[data-page]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.page===page)));
 const a=$('article');
 if(page==='steps'){
  a.innerHTML='<div id="frames">'+ex.phases.map((p,i)=>'<button data-step="'+i+'"><i style="background-position:'+i*25+'% center"></i>'+esc(p.title)+'</button>').join('')+'</div><p id="cue"></p><h2>Как приседать</h2><ol>'+ex.steps.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ol>'+fold('Как упростить',ex.easier)+fold('Как выбрать глубину',ex.tips[2])+'<p class="note">'+esc(ex.safety)+'</p>';
  qa('[data-step]').forEach(b=>b.onclick=()=>{seek(ex.phases[+b.dataset.step].time);if($('board').getBoundingClientRect().bottom<60)go()});step=-1;phase()
 }else if(page==='work'){
  a.innerHTML='<div class="pair"><button data-detail="1"><img src="detail1.webp?v=5" alt="">Большая ягодичная</button><button data-detail="0"><img src="detail2.webp?v=5" alt="">Квадрицепс</button></div><h2>Что работает</h2>'+
   (fallback?'':'<div class="seg" id="roles"><button data-color="main">Основные</button><button data-color="roles">Все роли</button><button data-color="all">Без цвета</button></div>')+
   '<p class="note" id="legend"></p>'+[['primary','Основная работа'],['secondary','Помощь движению'],['support','Стабилизация']].map(([key,label])=>'<h3>'+label+'</h3>'+ex.anatomy.map((group,i)=>group.role===key?row(group.title,group.description,'data-group="'+i+'"'):'').join('')).join('');
  const showLegend=()=>{qa('[data-color]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.color===highlight)));
   $('legend').textContent=highlight==='roles'?'Красный — основная работа, розовый — помощь, синий — стабилизация. Цвет показывает роль в движении.':highlight==='main'?'На модели выделены мышцы, которые помогают разогнуть бёдра и колени. Нажми на название, чтобы рассмотреть их отдельно.':'Подсветка выключена. Кнопка «Глубже» открывает мышцы лица, кисти и стопы.'};
  if(fallback)$('legend').textContent='Выбери название, чтобы прочитать о каждой мышце и её роли в приседании.';
  else showLegend();
  qa('[data-color]').forEach(b=>b.onclick=()=>{highlight=b.dataset.color;layer='muscles';reset();showLegend();go()});
  qa('[data-group],[data-detail]').forEach(b=>b.onclick=()=>{
    let group=ex.anatomy[+(b.dataset.group??b.dataset.detail)];
    if(b.dataset.detail==='0')group={...group,title:'Квадрицепс',ids:[...group.ids,'rectus_femoris'],description:'Четыре части мышцы вместе помогают выпрямить ногу в колене.'};
    selectBody(group.ids.map(id=>byBase[id]),null,true,group);if(!fallback)go()
  })
 }else{
   a.innerHTML='<h2>Частые ошибки</h2>'+ex.mistakes.map(m=>fold(m.wrong,m.fix)).join('')+'<h2>Проверь себя</h2>'+ex.checks.map((text,i)=>'<label><input type="checkbox" value="'+i+'">'+esc(text)+'</label>').join('')+'<p class="note">'+esc(ex.safety)+'</p>';
   qa('input[type=checkbox]',a).forEach(ch=>{ch.checked=checked.has(ch.value);ch.onchange=()=>ch.checked?checked.add(ch.value):checked.delete(ch.value)})
 }
}
const checked=new Set();
qa('[data-page]').forEach(b=>b.onclick=()=>renderPage(b.dataset.page));
$('posterView').onclick=()=>{
 $('results').innerHTML='<a href="views.webp?v=5" target="_blank" rel="noopener noreferrer"><img src="views.webp?v=5" alt="Мышцы спереди, сбоку и сзади" width="100%"></a><p class="note">Коснись иллюстрации для просмотра в полном разрешении.</p>';
 showDialog('Анатомическая стойка')
};
$('about').onclick=()=>{
 $('results').innerHTML='<h3>Женская модель</h3><p>Для обзора и приседаний используется одна модель CheRa. Ползунок «Внешний слой» показывает фигуру в спортивной форме поверх мышц или скелета. Кнопка «Глубже» открывает строение головы, кистей и стоп. В разделе «Живот» можно послойно рассмотреть брюшную стенку. Коснись названия или самой мышцы, чтобы открыть пояснение.</p><p>Штриховка и переходы цвета к сухожилиям условны. В движении меняются положение суставов и форма отдельных мышц. Глубокие слои живота реконструированы приближённо. Внешний контур и спортивная форма созданы по поверхности модели. Цвет в упражнении показывает роль мышц, без измерения их активности. Модель не проходила медицинскую экспертизу.</p>'+
 '<p>'+esc(db.meta.note)+'</p><p>'+esc(db.meta.attribution)+'</p><a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a><p>Адаптация для телефона, разметка, разделение частей, внешние детали, привязка к суставам, анимация, цвет, контуры, направленная штриховка и русские подписи.</p>'+
 '<p>Справочные сопоставления используют human-muscle-rig © 2026 Robin Neubauer, CC BY 4.0. В основе — BodyParts3D © The Database Center for Life Science, CC BY 4.0.</p><a href="https://github.com/robin38n/human-muscle-rig">human-muscle-rig</a><h3>Анатомия</h3><p>Подробная статическая модель основана на мужском скелете и мышцах Z-Anatomy. Часть мышц и костей представлена группами или фрагментами. Среди 1 163 элементов также есть сухожилия, связки, хрящи и зубы.</p><p>Gauthier Kervyn и Marcin Zielinski, Z-Anatomy. Модели упрощены ArianArsenal. В основе — BodyParts3D © The Database Center for Life Science. Выбраны слои, изменена упаковка, добавлены координаты штриховки и русские подписи. Адаптированные модели и каталог атласа — CC BY-SA 4.0.</p>'+
 '<a href="https://github.com/Z-Anatomy/Models-of-human-anatomy">Z-Anatomy</a><a href="https://github.com/ArianArsenal/anatomy-explorer/tree/8375d6ce7fec36e677c0eda66cae829ba55a4717/public/models">Anatomy Explorer</a><a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a><a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/">BodyParts3D</a><a href="https://creativecommons.org/licenses/by-sa/2.1/jp/">CC BY-SA 2.1 Japan</a><h3>Материалы</h3>'+
 [...ex.sources,...db.meta.sources].map(x=>'<a href="'+esc(x.url)+'">'+esc(x.title)+'</a>').join('');
 qa('a',$('results')).forEach(a=>{a.target='_blank';a.rel='noopener noreferrer'});
 showDialog('О моделях и источниках')
};
function useFilm(){
 pause();++aToken;fallback=true;$('ultra').hidden=$('thigh').hidden=true;if(pl?.exporting)dialog.close();$('veil').hidden=$('belly').hidden=true;ready=true;map=false;study=false;configure();$('detail').hidden=$('caption').hidden=true;$('callouts').replaceChildren();deselect();busy('');wideView(false);
 canvas.hidden=true;$('poster').hidden=true;film.hidden=false;film.loop=true;film.src='squat.mp4?v=5';
 film.onloadedmetadata=()=>{film.currentTime=t};
 film.onerror=()=>{film.hidden=true;$('poster').src='pose.webp?v=5';$('poster').hidden=false;busy('Видео не загрузилось. Проверь интернет.');$('play').disabled=true};
 for(const id of ['layers','zoom','reset','switch'])$(id).hidden=true;
 $('guide').innerHTML='Видеорежим · 3D недоступно';$('explore').hidden=$('bodytools').hidden=true;$('learn').hidden=$('player').hidden=false;
 $('heading').innerHTML='<h1>Приседания</h1><p>С собственным весом</p>';document.body.classList.remove('map');renderPage(page)
}
async function boot(){
 busy('Загружаем 3D…');
 try{
  [db,[ex]]=await Promise.all([j('movement.json?v=5'),j('exercises.json')]);
  for(const a of db.items){byBase[a.id]=a;for(const c of a.cells)byCell[c]=a}
  renderPage('steps');
 }catch(e){busy('Не удалось загрузить данные');$('article').innerHTML='<button class="link" id="retry">Повторить</button>';$('retry').onclick=()=>location.reload();return}
 try{
   pl=new Plate(canvas);await pl.load('body');ready=true;pl.t=t;
   const update=captions($('callouts'),pl,cell=>{if(byCell[cell])selectBody([byCell[cell]],cell)});
   pl.onDraw=()=>{
    update(ready&&!fallback&&study&&!map&&labeled&&!selected&&!section&&pl.cover<=.7,layer);
    for(const a of qa('[data-angle]'))a.setAttribute('aria-pressed',String(Math.abs(Math.cos((pl.yaw-Number(a.dataset.angle))*Math.PI/180)-1)<.01));
   };
   // A shared view can open the fully clothed figure at a specific angle.
   // Ordinary bot launches still start on the labelled muscle layer.
   const view=new URLSearchParams(location.search).get('view');
   const side=['front','side','back'].indexOf(view);
   const preview=side>=0&&study&&!map;
   if(preview) opacity=100;
   configure();camera(preview?[0,-90,180][side]:undefined);layers();pl.draw();$('poster').hidden=true;busy('');
   canvas.addEventListener('webglcontextlost',useFilm,{once:true});
 }catch(e){console.warn('3D',e);useFilm()}
}
boot()
