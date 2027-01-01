'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const ball = $('ball'), top = $('top'), bottom = $('bottom'), hero = $('hero'), bg = $('background');
  const g = hero.getContext('2d'), backdrop = bg.getContext('2d');
  const sprite = new Image(), scenery = new Image();
  sprite.src = 'mira.webp';
  scenery.src = 'palace.webp';
  const tg = window.Telegram?.WebApp;
  const connected = !!(tg?.initData && tg?.Serverless?.call);
  const endings = { dance:'Первый танец', encore:'На бис', commission:'Чернила королевы' };
  const names = {dress:['Бархат','Жемчуг','Звёзды'], hair:['Коса','Каре','Пучок']};
  const base = {node:null,dress:0,hair:0,endings:[],owned:[],prices:{},sales:false};
  const memoryKey = 'afterBall.1.' + (tg?.initDataUnsafe?.user?.id || 'guest');
  let story, user = {...base}, page, lastPanel = -1, pick, tab, returnTo, timer, isOnline = false;
  let queue = Promise.resolve(), savedCount = 0, pendingPurchase = false;
  const delay = ms => new Promise(resolve => setTimeout(resolve,ms));
  const icon = name => '<svg aria-hidden="true"><use href="#'+name+'"/></svg>';
  const ornament = '<div class="ornament">'+icon('crown')+'</div>';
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

  // Register each head to the same eye line and centre of the neck.
  // Composite one continuous face, never individual eyes or mouth cutouts.
  const neck = [267,774,1284], eyesX = [265,769,1282], eyesY = [241,230,245];
  const bodyPath = [
    'M0 368H521V570L525 673 508 713 528 815 511 907 520 1024H0Z',
    'M521 368H1024V1024H520L511 907 528 815 508 713 525 673 521 570Z',
    'M1024 368H1536V1024H1024Z'
  ].map(p=>new Path2D(p));
  const mask = document.createElement('canvas');
  mask.width=204; mask.height=244;
  const face = mask.getContext('2d');
  const gradient = face.createRadialGradient(0,0,0,0,0,1);
  gradient.addColorStop(0,'black'); gradient.addColorStop(.79,'black'); gradient.addColorStop(1,'transparent');
  function draw({dress:d,hair:h},e=0) {
    g.clearRect(0,0,580,1024);
    g.save();
    g.translate(290-neck[d],0);
    g.clip(bodyPath[d]);
    g.drawImage(sprite,0,0);
    g.restore();
    g.save();
    g.beginPath();
    g.rect(89,0,402,369);
    g.rect(234,367,112,17);
    g.clip();
    g.translate(288-eyesX[h],241-eyesY[h]);
    g.drawImage(sprite,0,0);
    g.restore();
    if (h!==e) {
      face.clearRect(0,0,204,244);
      const ratio = [1,.953,1.03][e];
      face.drawImage(sprite,eyesX[e]-102,eyesY[e]-98*ratio,204,244*ratio,0,0,204,244);
      face.save();
      face.globalCompositeOperation='destination-in';
      face.translate(102,122);
      face.scale(85,110);
      face.fillStyle=gradient;
      face.fillRect(-2,-2,4,4);
      face.restore();
      g.drawImage(mask,186,143);
    }
    hero.setAttribute('aria-label','Мира. '+names.dress[d]+', '+names.hair[h]);
  }
  function animate(el,cls) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }
  function panel(n,showHero,emotion=0) {
    if(lastPanel!==n) {
      backdrop.drawImage(scenery,512*n+6,0,500,1024,0,0,500,1024);
      lastPanel=n;
      animate(bg,'change');
    }
    if (showHero) {
      if(hero.hidden) animate(hero,'change');
      draw(user,emotion);
    }
    hero.hidden=!showHero;
  }
  function layout(name,html) {
    page = ball.dataset.page = name;
    top.replaceChildren();
    bottom.innerHTML=html;
    bottom.scrollTop=0;
    ball.onclick=null;
    animate(bottom,'appear');
  }
  function button(parent,cls,html,fn,label) {
    const b = document.createElement('button');
    b.className=cls; b.innerHTML=html;
    if(label) b.setAttribute('aria-label',label);
    b.onclick=ev=>{ev.stopPropagation();fn()};
    parent.append(b);
    return b;
  }
  function back(fn) {
    button(top,'round',icon('back'),fn,'Назад');
  }
  function hanger() {
    button(top,'pill',icon('hanger')+'Гардероб',()=>closet(page));
  }
  function home() {
    layout('home',ornament+'<h1>После бала</h1><p class="subtitle">Весь зал рукоплещет принцу.<br>Но вальс написала ты.</p>');
    panel(0,true);
    button(top,'pill',icon('book')+'Финалы '+user.endings.length+'/3',collection);
    hanger();
    const ended = !!endings[user.node];
    const canContinue = user.node && !ended;
    button(bottom,'cta',icon('spark')+(canContinue?'Продолжить':ended?'Сыграть снова':'Начать историю')+icon('spark'),()=>{
      if(canContinue) scene(user.node,false);
      else scene('start');
    });
    if(canContinue) button(bottom,'subtle','Начать заново',restart);
    if(ended) button(bottom,'subtle','Мои финалы · '+user.endings.length+' из 3',collection);
  }
  function restart() {
    layout('restart','<div class="card"><h2>Начать заново?</h2><p class="small">Текущий выбор сбросится. Образы и открытые финалы останутся.</p></div>');
    button(bottom,'choice','Начать заново',()=>scene('start'));
    button(bottom,'secondary','Вернуться',home);
    back(home);
  }
  function collection() {
    let list='';
    for(const [id,title] of Object.entries(endings)){
      const seen = user.endings.includes(id);
      list+='<div class="medal '+(seen?'':'locked')+'">'+icon(seen?'spark':'book')+(seen?title:'Ещё не открыт')+'</div>';
    }
    layout('book','<div class="card collection">'+ornament+'<h2>Мои финалы</h2>'+list+'</div>');
    panel(2,false);
    button(bottom.firstChild,'cta','На обложку',home);
    back(home);
  }
  function scene(id,store=true) {
    const [speaker,line,emotion,next] = story[id];
    user.node=id;
    if(store) save();
    const final = next===null, choices = Array.isArray(next);
    const adrian = speaker==='Адриан' || id==='balcony';
    const hall = ['bow','score','ink','sign','piano','solo','encore','announce','invitation','commission'].includes(id);
    const visible = speaker==='Мира'||['start','choice','dance','encore','commission'].includes(id);
    const label = final ? '<div class="eyebrow">Финал · '+user.endings.length+' из 3</div><h2 class="end">'+endings[id]+'</h2>' :
      speaker ? '<div class="speaker">'+speaker+'</div>' : '';
    layout('scene','<div class="card '+(final?'final':'')+'">'+label+'<p class="line '+(speaker?'':'narration')+'">'+line+'</p></div>');
    panel(adrian?1:hall?2:0,visible,emotion);
    back(home);
    hanger();
    if(final) {
      button(bottom.firstChild,'cta','Сыграть снова',()=>scene('start'));
      button(bottom.firstChild,'subtle','Мои финалы',collection);
    } else if(choices) {
      for (const [label,target] of next) button(bottom,'choice',label,()=>scene(target));
    } else {
      const advance=()=>scene(next);
      button(bottom.firstChild,'hint','Дальше'+icon('back'),advance);
      ball.onclick=advance;
    }
  }

  function exitCloset() { if (returnTo==='scene') scene(user.node,false); else home() }
  function locked(kind,i) { return user.sales && i>0 && !user.owned.includes(kind+i) }
  function closet(from) {
    returnTo=from;
    pick={hair:user.hair,dress:user.dress};
    tab='dress';
    layout('closet','<div class="card closet"><h2>Гардероб Миры</h2><div class="tabs"></div><div class="items"></div></div>');
    back(exitCloset);
    panel(0,true);
    for(const kind of ['dress','hair']) {
      button(bottom.querySelector('.tabs'),'',kind==='dress'?'Наряды':'Причёски',()=>{tab=kind;updateCloset()});
    }
    button(bottom.firstChild,'cta','',equip);
    updateCloset();
  }
  function wanted() {
    const kind = [tab,tab==='hair'?'dress':'hair'].find(k=>locked(k,pick[k]));
    return kind && (kind+pick[kind]);
  }
  function updateCloset() {
    const items = bottom.querySelector('.items');
    items.replaceChildren();
    bottom.querySelectorAll('.tabs button').forEach((b,i)=>b.setAttribute('aria-pressed',String((tab==='hair')===!!i)));
    names[tab].forEach((name,i)=>{
      const extra = locked(tab,i)?'<small>'+user.prices[tab+i]+' ⭐</small>':'';
      const b = button(items,'item','<canvas width="288" height="236"></canvas><span>'+name+'</span>'+extra,()=>{
        pick[tab]=i;updateCloset();
      });
      b.setAttribute('aria-pressed',String(pick[tab]===i));
      draw({...pick,[tab]:i});
      const box = tab==='dress'?[90,415,400,328]:[88,0,404,331];
      b.firstChild.getContext('2d').drawImage(hero,...box,0,0,288,236);
    });
    draw(pick);
    const sku = wanted();
    bottom.querySelector('.cta').textContent = sku?'Купить за '+user.prices[sku]+' ⭐':'Надеть';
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
  async function boot(){
    try {tg?.ready();tg?.expand();tg?.setHeaderColor('#180e20');tg?.setBackgroundColor('#180e20')} catch {}
    const profile = connected ? rpc({action:'load'}).catch(()=>null) : null;
    [story] = await Promise.all([fetch('pilot.json').then(r=>r.json()),sprite.decode(),scenery.decode()]);
    const cloud = await profile;
    isOnline = !!cloud;
    user = cloud || offlineProfile();
    home();
    if(!isOnline) note(tg?.initData?'Играем с локальным сохранением.':'Гостевой режим · прогресс на этом устройстве');
    document.addEventListener('keydown',ev=>{
      if (ev.key==='Escape' && page!=='home') (page==='closet'?exitCloset:home)();
      if (ev.key==='ArrowRight' && page==='scene' && ball.onclick) ball.onclick();
    });
  }
  boot().catch(()=>{
    layout('error','<h2>Не удалось открыть зал</h2><p class="small">Проверь подключение к интернету.</p>');
    button(bottom,'cta','Попробовать снова',()=>location.reload());
  });
})();
