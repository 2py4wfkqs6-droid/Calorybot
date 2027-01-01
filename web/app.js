import {Plate} from './plate.js';
const $=id=>document.getElementById(id);
const qa=(s,e=document)=>Array.from(e.querySelectorAll(s));
const icon=name=>'<svg aria-hidden="true"><use href="#i-'+name+'"/></svg>';
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
const j=async url=>{const r=await fetch(url);if(!r.ok)throw Error(url);return r.json()};
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const go=()=>!wide()&&$('toolbar').scrollIntoView({block:'start',behavior:reduced?'instant':'smooth'});
const typeName={muscle:'Мышца',tendon:'Сухожилие',ligament:'Связка',cartilage:'Хрящ',bone:'Кость',tooth:'Зуб'};
let ex,db,atlas,byBase={},byCell={},byId={},links={},entries=[],pl,ready=false,fallback=false;
let contextBones=false;
let map=false,layer='muscles',page='steps',selected=null,isolated=false,highlight='main',angle=-126;
let t=1.8,speed=1,playing=false,last=0,raf=0,step=-1,aToken=0,turnRAF=0;
const dialog=$('dialog'),film=$('film'),tg=()=>window.Telegram?.WebApp;
function initTelegram(){
  try{const a=tg();if(!a)return;a.ready();a.expand();a.setHeaderColor?.('#ffffff');a.setBackgroundColor?.('#ffffff');
    if(a.isVersionAtLeast?.('7.7'))a.disableVerticalSwipes?.();
    a.BackButton?.onClick(back);backState()}catch{}
}
function backState(){const b=tg()?.BackButton;if(!b)return;try{if(dialog.open||map||wide()||selected)b.show();else b.hide()}catch{}}
function back(){if(dialog.open)dialog.close();else if(wide())wideView(false);else if(selected)reset();else if(map)mode(false)}
const wide=()=>document.body.classList.contains('wide');
if(tg())initTelegram();else window.addEventListener('load',initTelegram,{once:true});
function wideView(on){
 document.body.classList.toggle('wide',on);$('expand').innerHTML=icon(on?'close':'max');
 $('expand').setAttribute('aria-label',on?'Свернуть':'На весь экран');backState();pl?.invalidate()
}
$('expand').onclick=()=>wideView(!wide());
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!dialog.open)back()});
function camera(yaw=map?8:angle,tilt=map?0:5,zoom=1){
 if(!pl)return;cancelAnimationFrame(turnRAF);Object.assign(pl,{yaw,tilt,zoom,x:0,y:0});pl.invalidate()
}
function rotate(a){
 if(!pl)return;cancelAnimationFrame(turnRAF);let d=(a-pl.yaw)%360;d=d>180?d-360:d< -180?d+360:d;
 const start=performance.now(),from=pl.yaw;
 const move=now=>{const p=reduced?1:clamp((now-start)/335,0,1);pl.yaw=from+d*p*p*(3-2*p);pl.invalidate();if(p<1)turnRAF=requestAnimationFrame(move)};
 turnRAF=requestAnimationFrame(move)
}
function layers(){
 for(const b of qa('[data-layer]'))b.setAttribute('aria-pressed',String(b.dataset.layer===layer));
 if(!pl||!ready||fallback)return;
 const active=new Set(selected?.ids||[]), bone=layer==='skeleton';
 if(map){
   pl.show(bone?['atlas-skeleton']:['atlas-skeleton','atlas-muscles']);
   pl.style(id=>{const it=byId[id];if(!it)return;let muscle=it.type==='muscle';return [active.has(id)?255:muscle&&!selected?34:0,muscle?255:60,0]});
 }else{
   pl.show(['body']);
   const extra=selected&&[...active].some(id=>id-1>=404&&id-1<470||id-1>=489||[17,18,36,37,38].includes(id-1));
   const primary=new Set(ex.primary),secondary=new Set(ex.secondary),hold=new Set(ex.support);
   pl.style(i=>{
    const id=i-1,it=byCell[id];if(!it)return;
    const muscle=it.layer==='muscles',isBone=it.layer==='bones';
    if(bone&&!isBone&&!['costal_cartilage','intervertebral_discs'].includes(it.id))return;
    if(!bone&&!active.has(i)){
     if((id===387||id===388)&&highlight!=='all')return;
     if(id===480&&(extra||highlight==='all'))return;
     if(!(extra||highlight==='all')&&(id>=420&&id<=469||id>=489||id>=404&&id<410))return;
    }
    let value=0,blue=0;
    if(selected)value=active.has(i)?255:0;
    else if(highlight!=='all'&&!bone){
      if(primary.has(it.id))value=255;
      else if(secondary.has(it.id))value=highlight==='roles'?148:(it.id==='rectus_femoris'?212:0);
      else if(hold.has(it.id)&&highlight==='roles'){blue=255;value=168}
    }
    return [value,muscle?255:id===492?0:60,blue]
   });
 }
 let ids=selected?.ids;
 pl.isolated=isolated&&ids?.length?[...ids]:null;
 if(pl.isolated&&contextBones){
   const b=map?atlas.skeleton.filter(a=>a.type==='bone').map(a=>a.id):db.items.filter(a=>a.layer==='bones').flatMap(a=>a.cells.map(c=>c+1));
   pl.isolated.push(...b.filter(i=>!ids.includes(i)));
 }
 $('board').classList.toggle('feather',!!pl.isolated&&contextBones);
 pl.focus=isolated&&ids?.length?(map?{center:selected.center.slice(),extent:selected.extent}:{ids}):null;
 $('guide').lastElementChild.textContent=isolated?'Поверни деталь или измени масштаб':(layer==='skeleton'?'Поверни модель или коснись кости':'Поверни модель или коснись мышцы');
}
function deselect(){
 selected=null;contextBones=false;isolated=false;$('pick').hidden=true;$('guide').hidden=false;backState()
}
function reset(){
 deselect();camera();layers()
}
function chooseLayer(newLayer){
 layer=newLayer;deselect();camera(map?pl.yaw:angle);layers()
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
 return (raw>=240&&raw<246||raw>=276&&raw<296||raw===385||raw===386)?(raw%2===0?-149:149):raw%2===0?-26:26
}
function selectBody(items,sideCell,focus=false,group=null){
 const it=items[0],name=it.ru;
 if(fallback||!ready){
   if(!group)return articleSheet(it);
   $('results').innerHTML='<p>'+esc(group.description)+'</p>'+items.map(m=>
     '<h3>'+esc(m.ru)+'</h3><small>'+esc(m.la)+'</small><p>'+esc(m.text)+'</p>').join('');
   showDialog(group.title);return
 }
 const cells=sideCell!=null?[sideCell]:items.flatMap(q=>q.cells);
 const ids=cells.map(i=>i+1).filter(id=>pl.models.body.ranges[id]);
 if(!ids.length)return articleSheet(it);
 pause();layer=it.layer==='bones'?'skeleton':'muscles';isolated=focus;contextBones=!!group;
 const side=it.sides[it.cells.indexOf(sideCell)];
 selected={ids,title:group?.title||name,subtitle:group?'Работа в приседании':[it.la,side==='left'?'слева':side==='right'?'справа':''].filter(Boolean).join(' · '),desc:group?.description||it.text};
 if(focus)camera(bestAngle(cells[0]),3);
 pickup();layers()
}
const sides={l:'слева',r:'справа'};
function chooseStatic(item,focus=false){
 if(!ready||fallback)return;
 const match=byBase[links[item.id]];
 layer=item.id<=650?'skeleton':'muscles';isolated=focus;contextBones=false;
 selected={title:item.ru,subtitle:[item.en,sides[item.side]].filter(Boolean).join(' · '),ids:[item.id],
 desc:match?.text||(typeName[item.type]+' · '+(item.min[1]>1.44?'Голова и шея':item.max[1]<.93?'Нижняя часть тела':'Верхняя часть тела')),
 center:item.min.map((x,k)=>(item.max[k]+x)/2),extent:item.min.map((x,k)=>item.max[k]-x)};
 if(focus)camera(/glute|back|dorsi|posterior|scapula|sacrum|spinae|trapezius|occipital|soleus|gastrocnemius/i.test(item.en)?155:19,3);
 pickup();layers()
}
function pick(x,y){
 if(!ready||!pl)return;const id=pl.pick(x,y);if(!id){if(selected)reset();return}
 if(isolated)return;
 if(map){if(byId[id])chooseStatic(byId[id])}
 else if(id===481){highlight='all';layers();$('guide').lastElementChild.textContent='Мышцы лица открыты. Коснись нужной области.'}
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
 if(!moved&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<4)return;moved=true;
 const dx=e.clientX-p.x,dy=e.clientY-p.y;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(pts.size===2){
  const pos=pair();zoom(pos[0]/Math.max(1,dist));pl.x=clamp(pl.x+(pos[1]-mid[1])/canvas.clientWidth,-pl.zoom,pl.zoom);pl.y=clamp(pl.y+(pos[2]-mid[2])/canvas.clientHeight,-pl.zoom,pl.zoom);mid=pos;dist=pos[0];
 }else if(e.shiftKey){pl.x+=dx/canvas.clientWidth;pl.y+=dy/canvas.clientHeight}
 else{pl.yaw-=dx*.58;pl.tilt=clamp(pl.tilt+dy*.43,-85,85)}
 pl.invalidate()
};
canvas.onpointerup=e=>{if(pts.delete(e.pointerId)&&!moved)pick(e.clientX,e.clientY)};
canvas.onpointercancel=e=>pts.delete(e.pointerId);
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
 playing=value;$('play').innerHTML=icon(value?'pause':'play');$('play').setAttribute('aria-label',value?'Пауза':'Воспроизвести');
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
 $('progress').textContent=txt;$('progress').hidden=!txt;
 $('play').disabled=!ready;$('lookup').disabled=!ready;
}
async function mode(next){
 if(!db||!ex||!pl||fallback||!ready)return;
 pause();deselect();wideView(false);const key=++aToken;
 if(next){
  ready=false;busy('Загружаем слои атласа…');
  try{
   const [index,relations,sk,mu]=await Promise.all([atlas||j('atlas.json'),j('links.json'),pl.load('atlas-skeleton'),pl.load('atlas-muscles')]);
   if(aToken!==key)return;
   atlas=index;links=relations;entries=atlas.skeleton.concat(atlas.muscles);
   byId=Object.fromEntries(entries.map(i=>[i.id,i]));
   for(const [m,items] of [[sk,atlas.skeleton],[mu,atlas.muscles]])for(const it of items)m.ranges[it.id]=[it.start,it.count];
  }catch(e){console.warn(e);ready=true;busy('Атлас не загрузился. Повтори попытку.');return}
 }
 map=next;ready=true;busy('');layer='muscles';document.body.classList.toggle('map',map);
 $('heading').innerHTML=map?'<h1>Анатомия</h1><p>Мышцы и скелет</p>':'<h1>Приседания</h1><p>С собственным весом</p>';
 $('switch').innerHTML=map?icon('left')+'К приседаниям':icon('book')+'Анатомия';
 $('learn').hidden=$('player').hidden=map;$('explore').hidden=$('bodytools').hidden=!map;
 $('parts').textContent='Все структуры'+(entries.length?' · '+entries.length:'');
 camera();layers();backState();window.scrollTo(0,0)
}
$('switch').onclick=()=>mode(!map);
function showDialog(title,showSearch=false){
 pause();$('sheetTitle').textContent=title;$('searchbar').hidden=!showSearch;$('results').scrollTop=0;
 if(!dialog.open)dialog.showModal();backState()
}
dialog.onclose=backState;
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
   if(!map&&(a.mode==='lite'||a.layer==='shell'&&a.id==='head'))continue;
   const it=map?byBase[links[a.id]]:a;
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
  a.innerHTML='<div class="pair"><button data-detail="1"><img src="detail1.webp" alt="">Большая ягодичная</button><button data-detail="0"><img src="detail2.webp" alt="">Квадрицепс</button></div><h2>Что работает</h2>'+
   (fallback?'':'<div class="seg" id="roles"><button data-color="main">Основные</button><button data-color="roles">Все роли</button><button data-color="all">Без цвета</button></div>')+
   '<p class="note" id="legend"></p>'+[['primary','Основная работа'],['secondary','Помощь движению'],['support','Стабилизация']].map(([key,label])=>'<h3>'+label+'</h3>'+ex.anatomy.map((group,i)=>group.role===key?row(group.title,group.description,'data-group="'+i+'"'):'').join('')).join('');
  const showLegend=()=>{qa('[data-color]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.color===highlight)));
   $('legend').textContent=highlight==='roles'?'Красный — основная работа, розовый — помощь, синий — стабилизация. Цвет показывает роль в движении.':highlight==='main'?'На модели выделены мышцы, которые помогают разогнуть бёдра и колени. Нажми на название, чтобы рассмотреть их отдельно.':'Все ткани видны без подсветки, включая мышцы лица и подвздошно-большеберцовый тракт.'};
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
$('about').onclick=()=>{
 $('results').innerHTML='<h3>Приседания</h3><p>Женская модель получена изменением пропорций мужской основы. Для наглядности часть тканей скрыта. В разделе «Мышцы» выбери «Без цвета», чтобы показать все слои, включая мышцы лица.</p><p>Штриховка условно показывает направление волокон. Подсветка иллюстрирует участие мышц в движении. Она не измеряет нагрузку или активность мышц конкретного человека.</p>'+
 '<p>'+esc(db.meta.note)+'</p><p>'+esc(db.meta.attribution)+'</p><a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a><p>Адаптация для телефона, цвет, контуры, направленная штриховка и русские подписи.</p>'+
 '<h3>Анатомия</h3><p>Подробная статическая модель основана на мужском скелете и мышцах Z-Anatomy. Часть мышц и костей представлена группами или фрагментами. Среди 1 163 элементов также есть сухожилия, связки, хрящи и зубы.</p><p>Gauthier Kervyn и Marcin Zielinski, Z-Anatomy. Модели упрощены ArianArsenal. В основе — BodyParts3D © The Database Center for Life Science. Выбраны слои, изменена упаковка, добавлены координаты штриховки и русские подписи. Адаптированные модели и каталог атласа — CC BY-SA 4.0.</p>'+
 '<a href="https://github.com/Z-Anatomy/Models-of-human-anatomy">Z-Anatomy</a><a href="https://github.com/ArianArsenal/anatomy-explorer/tree/8375d6ce7fec36e677c0eda66cae829ba55a4717/public/models">Anatomy Explorer</a><a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a><a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/">BodyParts3D</a><a href="https://creativecommons.org/licenses/by-sa/2.1/jp/">CC BY-SA 2.1 Japan</a><h3>Материалы</h3>'+
 [...ex.sources,...db.meta.sources].map(x=>'<a href="'+esc(x.url)+'">'+esc(x.title)+'</a>').join('');
 qa('a',$('results')).forEach(a=>{a.target='_blank';a.rel='noopener noreferrer'});
 showDialog('О моделях и источниках')
};
function useFilm(){
 pause();++aToken;fallback=true;ready=true;map=false;deselect();busy('');wideView(false);
 canvas.hidden=true;$('poster').hidden=true;film.hidden=false;film.loop=true;film.src='squat.mp4';
 film.onloadedmetadata=()=>{film.currentTime=t};
 film.onerror=()=>{film.hidden=true;$('poster').hidden=false;busy('Видео не загрузилось. Проверь интернет.');$('play').disabled=true};
 for(const id of ['layers','zoom','reset','switch'])$(id).hidden=true;
 $('guide').innerHTML='Видеорежим · 3D недоступно';$('explore').hidden=$('bodytools').hidden=true;$('learn').hidden=$('player').hidden=false;
 $('heading').innerHTML='<h1>Приседания</h1><p>С собственным весом</p>';document.body.classList.remove('map');renderPage(page)
}
async function boot(){
 busy('Загружаем 3D…');
 try{
  [db,[ex]]=await Promise.all([j('movement.json'),j('exercises.json')]);
  for(const a of db.items){byBase[a.id]=a;for(const c of a.cells)byCell[c]=a}
  renderPage('steps');
 }catch(e){busy('Не удалось загрузить данные');$('article').innerHTML='<button class="link" id="retry">Повторить</button>';$('retry').onclick=()=>location.reload();return}
 try{
   pl=new Plate(canvas);await pl.load('body');ready=true;pl.t=t;layers();pl.draw();$('poster').hidden=true;busy('');
   canvas.addEventListener('webglcontextlost',useFilm,{once:true});
 }catch(e){console.warn('3D',e);useFilm()}
}
boot()
