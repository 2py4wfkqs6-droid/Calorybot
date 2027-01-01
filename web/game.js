'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const ball = $('ball'), top = $('top'), bottom = $('bottom'), hero = $('hero'), side=$('side');
  const bg = $('background'), backdrop = bg.getContext('2d',{willReadFrequently:true});
  const tg = window.Telegram?.WebApp;
  const connected = !!(tg?.initData && tg?.Serverless?.call);
  const endings = {dance:'Первый танец',encore:'На бис',commission:'Чернила королевы'};
  const names = {dress:['Сапфир','Гранат','Изумруд'],hair:['Тёмные волны','Жемчужные локоны','Медный венок']};
  const base = {node:null,dress:0,hair:0,endings:[],owned:[],prices:{},sales:false};
  const memoryKey = 'afterBall.1.' + (tg?.initDataUnsafe?.user?.id || 'guest');
  let story, user = {...base}, page, lastPanel, pick, tab, returnTo, timer, isOnline = false;
  let queue = Promise.resolve(), savedCount = 0, pendingPurchase = false;
  let log=[], lastActor='', lastLook='';
  const delay = ms => new Promise(resolve => setTimeout(resolve,ms));
  const icon = name => '<svg class="'+name+'" aria-hidden="true"><use href="#'+name+'"/></svg>';
  const ornament=icon('crest');
  const corners=icon('edge').repeat(4);
  const banner = html=>icon('banner')+'<span>'+html+'</span>';
  const deck = {};
  const textures = ['mira','pearl','copper'];
  function loadArt(name) {
    const img=deck[name]=new Image();
    img.src=name+'.webp' + (name==='mira'?'?v=2':'');
    return img.decode();
  }
  function note(text) {
    clearTimeout(timer);
    $('toast').textContent = text;
    timer = setTimeout(()=>{$('toast').textContent = ''},3200);
  }
  function rpc(input) {
    return new Promise((resolve,reject) => {
      const t = setTimeout(()=>reject(new Error('Нет ответа от Telegram.')),6500);
      tg.Serverless.call('game',input,(err,profile)=>{
        clearTimeout(t);
        if(err) reject(err);
        else resolve(profile);
      });
    });
  }
  function offlineProfile() {
    try {
      const p = JSON.parse(localStorage.getItem(memoryKey));
      if (p && (p.node === null || Object.hasOwn(story,p.node)) &&
          [p.hair,p.dress].every(n=>[0,1,2].includes(n)) && Array.isArray(p.endings))
        return {...base,node:p.node,dress:p.dress,hair:p.hair,endings:p.endings.filter(n=>Object.hasOwn(endings,n))};
    } catch {}
    return {...base};
  }
  function save() {
    const {node,hair,dress} = user;
    if (endings[node] && !user.endings.includes(node)) user.endings.push(node);
    try { localStorage.setItem(memoryKey,JSON.stringify({node,hair,dress,endings:user.endings})); } catch {}
    if (!isOnline) return;
    const seq = ++savedCount;
    queue = queue.then(async ()=>{
      if (seq!==savedCount && !endings[node]) return;
      const result = await rpc({action:'save',node,hair,dress});
      user.endings = [...new Set([...user.endings,...result.endings])];
    }).catch(()=>note('Прогресс сохранён только на этом устройстве.'));
  }

  // Only the blue embroidery ground changes. Each pose has a complete,
  // uncut face, neck and silhouette. Keep gold, hair and skin untouched.
  function silk(ctx,dress,cover=false) {
    if(!dress) return;
    const w=ctx.canvas.width, y=cover?430:365;
    const pixels=ctx.getImageData(0,y,w,1024-y), p=pixels.data;
    const ruby=dress===1;
    for(let i=0;i<p.length;i+=4) {
      if(!p[i+3])continue;
      const r=p[i],g=p[i+1],b=p[i+2];
      if(b<=r+2 || b<=g+2)continue;
      if(cover){
        const x=i/4%w, row=y+Math.floor(i/4/w);
        if(x>325 || (row<755 && x<76)) continue;
      }
      const amount = Math.min(1,(b-r-2)/18,(b-g-2)/14);
      const n=.26*r+.56*g+.18*b, c=(b-(r+g)*.5)*.88;
      p[i]   += amount*((ruby?n+1.18*c:n-.52*c)-r);
      p[i+1] += amount*((ruby?n-.40*c:n+.39*c)-g);
      p[i+2] += amount*((ruby?n+.04*c:n+.15*c)-b);
    }
    ctx.putImageData(pixels,0,y);
  }
  const wardrobe = new Map();
  function look({dress,hair},expression) {
    const key=[dress,hair,expression].join('.');
    if(!wardrobe.has(key)) {
      const c=document.createElement('canvas');
      c.width=512;c.height=1024;
      const ctx=c.getContext('2d',{willReadFrequently:true});
      ctx.drawImage(deck[textures[hair]],512*expression,0,512,1024,0,0,512,1024);
      silk(ctx,dress);
      if(wardrobe.size>=7)wardrobe.delete(wardrobe.keys().next().value);
      wardrobe.set(key,c);
    }
    return wardrobe.get(key);
  }
  const scenes={terrace:['palace',0],hall:['palace',2],prince:['palace',1],score:['details',0],piano:['details',1],crown:['details',2]};
  const animate=(el,cls)=>{el.classList.remove(cls);void el.offsetWidth;el.classList.add(cls)};
  function setScene(place,closer=false){
    const couple=place==='dance';
    const [image,n]=couple?['waltz',user.hair]:scenes[place];
    const key=couple?place+n+user.dress:place;
    ball.dataset.set=place;
    bg.classList.toggle('closer',closer);
    if(lastPanel===key)return;
    const prev=$('previous');
    if(lastPanel)prev.getContext('2d').drawImage(bg,0,0);
    backdrop.drawImage(deck[image],512*n+6,0,500,1024,0,0,500,1024);
    if(couple)silk(backdrop,user.dress,true);
    if(lastPanel)animate(prev,'dissolve');
    lastPanel=key;
  }
  function cast(actor='',expression=0,outfit=user) {
    const mira=actor==='mira';
    const key=[actor,expression,outfit.hair,outfit.dress].join(':');
    ball.dataset.actor=actor||'none';
    hero.hidden=!actor;
    if(actor && key!==lastLook) {
      const g=hero.getContext('2d');
      g.clearRect(0,0,512,1024);
      if(mira) {
        g.drawImage(look(outfit,expression),0,0);
        hero.setAttribute('aria-label','Мира. '+names.dress[outfit.dress]+', '+names.hair[outfit.hair]);
      } else {
        const [start,w]=actor==='host'?[1014,522]:expression===1?[0,504]:[504,508];
        g.drawImage(deck.court,start,0,w,1024,0,0,512,1024);
        hero.setAttribute('aria-label',actor==='host'?'Распорядитель':'Адриан');
      }
      hero.classList.remove('enter','react');
      if(actor!==lastActor)animate(hero,'enter');
      else if(page==='scene')animate(hero,'react');
    }
    lastActor=actor;lastLook=key;
  }
  function layout(name,html='') {
    page=ball.dataset.page=name;
    delete ball.dataset.mode;
    delete ball.dataset.beat;
    delete ball.dataset.bare;
    top.replaceChildren();side.replaceChildren();$('ribbon').replaceChildren();
    bottom.innerHTML=html;bottom.scrollTop=0;ball.onclick=null;
    animate(bottom,'appear');
  }
  function button(parent,cls,html,fn,label) {
    const b=document.createElement('button');
    b.className=cls;b.innerHTML=html;
    if(label)b.setAttribute('aria-label',label);
    b.onclick=ev=>{ev.stopPropagation();fn()};
    parent.append(b);
    return b;
  }
  function action(parent,label,fn,kind='cta') {
    return button(parent,kind,banner(label),fn);
  }
  function back(fn=home) {button(top,'round',icon('back'),fn,'Назад')}
  function hanger() {button(top,'round',icon('hanger'),()=>closet(page),'Гардероб')}
  function title(text){const t=document.createElement('h2');t.textContent=text;top.append(t)}
  function showArt(){
    ball.dataset.bare='yes';
    const next=ball.onclick;
    ball.onclick=()=>{delete ball.dataset.bare;ball.onclick=next};
  }
  function eye(){button(top,'round',icon('eye'),showArt,'Скрыть текст до касания')}
  function home() {
    layout('home',ornament+'<h1>После бала</h1><p class="subtitle">Весь зал рукоплещет принцу.<br>Но вальс написала ты.</p>');
    setScene('dance');cast();
    button(top,'seal',icon('book')+'<small>Финалы</small>',collection);
    button(top,'seal',icon('hanger')+'<small>Гардероб</small>',()=>closet('home'));
    const canContinue=user.node&&!endings[user.node];
    action(bottom,canContinue?'Продолжить':user.node?'Сыграть снова':'Начать историю',()=>{
      if(canContinue)scene(user.node,false);
      else begin();
    });
    if(canContinue)button(bottom,'subtle','Начать заново',restart);
  }
  function begin() {log=[];scene('start')}
  function restart(){
    layout('restart','<div class="paper">'+corners+'<h2>Начать заново?</h2><p>Образы и открытые финалы останутся. Текущий выбор сбросится.</p></div>');
    setScene('terrace');cast();
    action(bottom,'Начать заново',begin);
    button(bottom,'subtle','Вернуться',home);
    back();
  }
  function collection(){
    layout('book',ornament+'<h2>Мои финалы</h2><p>Открыто '+user.endings.length+' из 3</p>');
    setScene('hall');cast();back();
    const hints={dance:'Дай ему шанс',encore:'Пусть услышат тебя',commission:'Загляни в ноты'};
    for(const [id,name] of Object.entries(endings)){
      const seen=user.endings.includes(id);
      const b=button(bottom,'medal'+(seen?'':' locked'),'<canvas width="114" height="114"></canvas><span>'+(seen?name:hints[id])+'</span>'+icon(seen?'spark':'lock'),()=>scene(id,false,true));
      b.disabled=!seen;
      const [art,x,y]=id==='dance'?['waltz',user.hair*512+49,50]:id==='encore'?['details',560,210]:['details',1092,300];
      b.firstChild.getContext('2d').drawImage(deck[art],x,y,396,396,0,0,114,114);
    }
    button(bottom,'subtle','На обложку',home);
  }
  const cutaways={balcony:'prince',pact:'mira',again:'mira',choice:'mira',silence:'adrian',hand:'adrian',wait:'prince',approach:'mira',announce:'host',sleeve:'adrian',encore:'mira',flute:'mira',shoes:'mira'};
  const clip=$('bows'),film=$('film'),actions=$('filmActions');
  let stopFilm=null,loadingFilm=false;
  function prepareFilm(){
    if(loadingFilm || (clip.src && !clip.error))return;
    loadingFilm=true;
    // Load once even on WebViews that defer video preloading or require range requests.
    fetch('bows.mp4').then(async response=>{
      if(!response.ok)throw Error('Film unavailable');
      const bytes=await response.arrayBuffer();
      if(stopFilm)return;
      clip.preload='auto';
      clip.src=URL.createObjectURL(new Blob([bytes],{type:'video/mp4'}));
    }).catch(()=>{}).finally(()=>{loadingFilm=false});
  }
  function playBows(repeat=false){
    if(stopFilm)return;
    if(!clip.src || clip.error)clip.src='bows.mp4';
    layout('film');
    film.hidden=false;
    let watchdog;
    function finish(){
      if(stopFilm!==finish)return;
      stopFilm=null;
      clearTimeout(watchdog);
      document.removeEventListener('visibilitychange',visibility);
      window.removeEventListener('pagehide',finish);
      clip.onended=clip.onerror=clip.onplaying=clip.ontimeupdate=null;
      clip.pause();
      film.hidden=true;
      film.classList.remove('playing');
      actions.replaceChildren();
      scene('balcony',!repeat);
    }
    function watch(){
      clearTimeout(watchdog);
      if(!document.hidden)watchdog=setTimeout(finish,5500);
    }
    function visibility(){
      if(document.hidden){clearTimeout(watchdog);clip.pause()}
      else play();
    }
    function syncSound(){
      toggle.innerHTML=icon(clip.muted?'mute':'sound');
      toggle.setAttribute('aria-label',clip.muted?'Включить звук':'Выключить звук');
    }
    function play(){
      watch();
      clip.play().catch(err=>{
        if(stopFilm!==finish||document.hidden||err.name==='AbortError')return;
        if(err.name==='NotAllowedError'&&!clip.muted){clip.muted=true;syncSound();play()}
        else finish();
      });
    }
    stopFilm=finish;
    const toggle=button(actions,'round','',()=>{clip.muted=!clip.muted;syncSound();if(clip.paused)play()});
    syncSound();
    button(actions,'skip','Пропустить'+icon('back'),finish);
    document.addEventListener('visibilitychange',visibility);
    window.addEventListener('pagehide',finish);
    clip.onended=clip.onerror=finish;
    clip.onplaying=()=>film.classList.add('playing');
    clip.ontimeupdate=watch;
    if(clip.currentTime)clip.currentTime=0;
    play();
  }
  const effects={start:'I  ·  Два поклона',call:'II  ·  Чужое имя',score:'II  ·  Чужое имя',wait:'III  ·  Его слово',piano:'III  ·  На бис',announce:'III  ·  Чернила',ink:'Ты нашла след чужой правки',pulse:'Адриан доверился тебе',excuse:'Теперь ты знаешь его секрет'};
  function scene(id,store=true,replay=false){
    const [who,line,e,next,place]=story[id];
    if(id==='start'||id==='applause'||id==='bow')prepareFilm();
    if(!replay) {
      user.node=id;
      if(store)save();
      if(log.at(-1)!==id){
        log.push(id);
        try{localStorage.setItem(logKey,JSON.stringify(log))}catch{}
      }
    }
    const thought=who==='Мысли Миры';
    const choices=Array.isArray(next),final=next===null;
    const actor=thought||who==='Мира'?'mira':who==='Адриан'?'adrian':who?'host':cutaways[id]||'';
    const label=final?endings[id]:thought?'Мысли Миры':who;
    const badge=label?'<div class="name">'+banner(label)+'</div>':'<div class="flourish">'+ornament+'</div>';
    const card='<div class="paper '+(final?'final':thought?'thought':who?'speech':'narration')+'">'+corners+badge+
      '<p class="line">'+line+'</p></div>';
    layout('scene',card);
    ball.dataset.beat=id;
    ball.dataset.mode=final?'final':choices?'choices':who?'speech':'narration';
    const full=actor==='prince';
    setScene(full?'prince':place,['shoe','dance','ink','signal'].includes(id));
    cast(full?'':actor,id==='hand'?1:id==='shoes'?2:e);
    back(replay?collection:home);
    if(!replay)button(top,'round',icon('book'),history,'Перечитать диалоги');
    eye();
    if(!replay)hanger();
    if(effects[id]){
      $('ribbon').innerHTML=icon('spark')+effects[id]+icon('spark');
      animate($('ribbon'),'mark');
    }
    if(id==='shoes')button(side,'shortcut',icon('hanger')+'Поправить наряд',()=>closet('scene'));
    if(id==='balcony')button(side,'shortcut',icon('repeat')+'Посмотреть снова',()=>playBows(true));
    if(final) {
      action(bottom,replay?'К финалам':'Сыграть снова',replay?collection:begin);
      button(bottom,'subtle',replay?'На обложку':'Мои финалы · '+user.endings.length+' из 3',replay?home:collection);
    } else if(choices) {
      next.forEach(([label,target])=>action(bottom,label,()=>scene(target),'choice'));
    } else {
      const advance=()=>id==='bow'?playBows():scene(next);
      button(bottom.firstChild,'hint',icon('advance'),advance,'Дальше');
      ball.onclick=advance;
    }
  }
  function history() {
    layout('history','<div class="transcript"></div>');
    cast();setScene('terrace');
    back(()=>scene(user.node,false));title('Ход истории');
    const paper=bottom.firstChild;
    for(const id of log){
      const [who,line]=story[id];
      paper.insertAdjacentHTML('beforeend','<section>'+(who?'<b>'+who+'</b>':'')+'<p>'+line+'</p></section>');
    }
    paper.scrollTop=paper.scrollHeight;
    action(bottom,'Вернуться',()=>scene(user.node,false));
  }
  function exitCloset(){if(returnTo==='scene')scene(user.node,false);else home()}
  function locked(kind,i){return user.sales && i>0 && !user.owned.includes(kind+i)}
  function closet(from) {
    returnTo=from;
    pick={hair:user.hair,dress:user.dress};tab='dress';
    layout('closet','<div class="tabs"></div><div class="lookname"></div>');
    back(exitCloset);title('Гардероб');eye();
    setScene('terrace');
    for(const kind of ['dress','hair']) {
      button(bottom.querySelector('.tabs'),'',kind==='dress'?'Цвет платья':'Причёска',()=>{tab=kind;updateCloset()});
    }
    action(bottom,'Надеть',equip);
    updateCloset();
  }
  function wanted() {
    const kind = [tab,tab==='hair'?'dress':'hair'].find(k=>locked(k,pick[k]));
    return kind&&(kind+pick[kind]);
  }
  function updateCloset() {
    side.replaceChildren();
    bottom.querySelectorAll('.tabs button').forEach((b,i)=>b.setAttribute('aria-pressed',String((tab==='hair')===!!i)));
    names[tab].forEach((name,i)=>{
      const extra=locked(tab,i)?'<small>'+user.prices[tab+i]+' ⭐</small>':'';
      const b=button(side,'item','<canvas width="170" height="170"></canvas>'+extra,()=>{
        pick[tab]=i;updateCloset();
      },name);
      b.setAttribute('aria-pressed',String(pick[tab]===i));
      const image=look({...pick,[tab]:i},0);
      const box=tab==='dress'?[132,526,193,193]:[65,0,350,350];
      b.firstChild.getContext('2d').drawImage(image,...box,0,0,170,170);
    });
    cast('mira',0,pick);
    bottom.querySelector('.lookname').innerHTML=icon('spark')+names[tab][pick[tab]]+icon('spark');
    const sku=wanted();
    bottom.querySelector('.cta span').textContent=sku?'Купить за '+user.prices[sku]+' ⭐':'Надеть';
  }
  function equip() {
    const sku = wanted();
    if(!sku) {
      Object.assign(user,pick); save(); exitCloset(); return;
    }
    if (pendingPurchase) return;
    if (!isOnline || !tg?.openInvoice) return note('Открой игру в Telegram для покупки.');
    const kind = sku.slice(0,-1);
    const title = names[kind][pick[kind]];
    const price = user.prices[sku];
    tg.showConfirm('Купить «'+title+'» за '+price+' ⭐ для этого аккаунта? Разовая покупка. При возврате доступ закроется. Условия и помощь в боте — /terms и /paysupport.',async ok=>{
      if(!ok || pendingPurchase) return;
      pendingPurchase=true;
      try {
        await queue;
        const {invoice} = await rpc({action:'buy',sku,consent:true});
        tg.openInvoice(invoice,async status=>{
          try {
            if(status!=='paid' && status!=='pending') return;
            for(const wait of [0,800,1700,3200]) {
              await delay(wait);
              const profile = await rpc({action:'load'});
              user.owned=profile.owned;
              if(user.owned.includes(sku)){
                if(page==='closet') updateCloset();
                note('«'+title+'» в гардеробе.');
                return;
              }
            }
            note('Ждём подтверждения. Открой игру позже.');
          } catch {note('Проверь гардероб при следующем входе.')}
          finally {pendingPurchase=false}
        });
      } catch {
        pendingPurchase=false;
        note('Счёт недоступен. Проверь гардероб при следующем входе.');
      }
    });
  }
  const logKey=memoryKey+'.route';
  function restoreLog(){
    try{
      const data=JSON.parse(localStorage.getItem(logKey));
      if(Array.isArray(data)&&data.length<=Object.keys(story).length&&data.at(-1)===user.node&&data.every(id=>Object.hasOwn(story,id)))log=data;
    }catch{}
  }
  function goBack() {
    if(stopFilm)stopFilm();
    else if(ball.dataset.bare)ball.onclick();
    else if(page==='closet')exitCloset();
    else if(page==='history')scene(user.node,false);
    else if(page!=='home')home();
  }
  async function boot(){
    try{tg?.ready();tg?.expand();tg?.setHeaderColor('#161022');tg?.setBackgroundColor('#161022')}catch{}
    const profile=connected?rpc({action:'load'}).catch(()=>null):null;
    const script=fetch('pilot.json?v=3').then(r=>r.json());
    const allArt=Promise.all(['waltz','palace',...textures,'court','details'].map(loadArt));
    [story]=await Promise.all([script,allArt]);
    const cloud=await profile;isOnline=!!cloud;
    user=cloud||offlineProfile();
    restoreLog();
    for(let i=0;i<14;i++){
      const dot=document.createElement('i');
      dot.style.cssText='left:'+(i*29%101)+'%;top:'+(i*37%100)+'%;animation-delay:-'+i*1.41+'s;animation-duration:'+(5+i%6)+'s';
      $('air').append(dot);
    }
    home();
    if(!isOnline)note(tg?.initData?'Играем с локальным сохранением.':'Гостевой режим · прогресс на этом устройстве');
    document.addEventListener('keydown',ev=>{
      if(ev.key==='Escape')goBack();
      if(ev.key==='ArrowRight'&&page==='scene'&&ball.onclick)ball.onclick();
    });
  }
  boot().catch(()=>{
    layout('error','<h2>Не удалось открыть зал</h2><p>Проверь подключение к интернету.</p>');
    button(bottom,'cta',banner('Попробовать снова'),()=>location.reload());
  });
})();
