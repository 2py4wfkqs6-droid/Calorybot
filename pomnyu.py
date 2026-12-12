import os,re,json,time,hmac,threading,urllib.request,hashlib
from datetime import datetime,timedelta,timezone
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from collections import defaultdict,deque

token=os.getenv('BOT_TOKEN','').strip()
secret=hashlib.sha256(('pomnyu:'+token).encode()).hexdigest()
def now(): return datetime.now(timezone(timedelta(hours=3)))
def api(method,**data):
    req=urllib.request.Request('https://api.telegram.org/bot'+token+'/'+method,json.dumps(data).encode(),{'Content-Type':'application/json'})
    with urllib.request.urlopen(req,timeout=8) as r:
        return json.load(r)['result']

folders=['📚 Учёба','🛍 Вишлист','🍿 Смотреть','🍓 Рецепты','💌 Заметки','⏰ Дела']
def parse(s,n):
    s=re.sub(r'(.)\1{2,}',r'\1',s.lower().replace('ё','е'))
    def find(p): return re.search(r'\b(?:'+p+r')\b',s)
    cat=next((i for i,p in enumerate([r'дз|дзы|домах\w*|домаш\w*|кр|контрош\w*|контрольн\w*|хим\w*|физик\w*|алгебр\w*|репу',r'хочу|купить|вишлист',r'глянуть|посмотр\w*|фильм\w*|сериал\w*',r'рецепт\w*|приготовить']) if find(p)),4)
    rel=find(r'через\s*(\d{1,3})?\s*(мин\w*|час\w*|ч|дн\w*|день|сутки)')
    if rel:
        a,b=rel.groups()
        return (0 if cat==0 else 5),n+timedelta(minutes=int(a or 1)*(1 if b.startswith('м') else 60 if b.startswith('ч') else 1440))
    day=2 if find('послезавтра') else 1 if find('зав|завтр[ао]?') else 0 if find('сег|сегодня') else None
    for i,p in enumerate(['пн|понедельник','вт|вторник','ср|сред[ау]','чт|четверг','пт|пятниц[ау]','сб|суббот[ау]','вс|воскресенье']):
        if find(p): day=(i-n.weekday())%7 or 7
    t=find(r'(\d{1,2})[:.](\d\d)') or find(r'(\d{1,2})\s*(утра|вечера|дня|ночи)') or find(r'(?:в|к)\s+(\d{1,2})')
    if day is None and not t and not find('напомни|забыть'): return cat,None
    cat=0 if cat==0 else 5
    h,m=(9,0) if not t else (int(t[1]),int(t[2]) if t.lastindex==2 and t[2].isdigit() else 0)
    if find('дня|вечера') and 1<=h<12: h+=12
    elif t and t.lastindex==1 and 1<=h<=7: h+=12
    if h>23 or m>59: return cat,None
    d=(n+timedelta(days=day or 0)).replace(hour=h,minute=m,second=0,microsecond=0)
    if d<=n: d=d+timedelta(days=1) if day is None else None
    return cat,d

users=defaultdict(dict)
aliases=defaultdict(dict)
editing={}
seen=deque(maxlen=2000)
lock=threading.Lock()
def buttons(pairs):
    a=[dict(text=k,callback_data=v) for k,v in pairs]
    return dict(inline_keyboard=[a[i:i+2] for i in range(0,len(a),2)])
def label(x):
    return folders[x['cat']]+(x['due'].strftime(' · %d.%m %H:%M мск') if x['due'] else ' · без напоминания')+'\n'+x['text'][:250]
def handle(u):
    q=u.get('callback_query',{})
    msg=q.get('message') or u.get('message',{})
    if msg.get('chat',{}).get('type')!='private': return
    c=msg['chat']['id']
    items=users[c]
    def say(s,b=None):
        api('sendMessage',chat_id=c,text=s,reply_markup=buttons(b) if b else {'keyboard':[['🌷 Мой день','📚 Учёба'],['🧸 Папки','⏰ Напоминания']],'resize_keyboard':True})
    def card(k):
        x=items[k]
        say(('Сохранено ♡' if x['ok'] else 'Так записать?')+'\n\n'+label(x),[(a,b+':'+k) for a,b in ([('✅ Готово','del')] if x['ok'] else [('♡ Сохранить','ok')])+[('⏰ Время','time'),('📂 Папка','folder'),('Оригинал','copy'),('Удалить','del')]])
    def listing(f):
        rows=[(k,x) for k,x in items.items() if x['ok'] and f(x)]
        rows.sort(key=lambda r:r[1]['due'].timestamp() if r[1]['due'] else -int(r[0])+1e12)
        say('Выбери запись ♡' if rows else 'Здесь пока пусто ♡',[(label(x).replace('\n',' · ')[:58],'show:'+k) for k,x in rows])
    if q:
        if q['from']['id']!=c:return
        api('answerCallbackQuery',callback_query_id=q['id'])
        op,k=q['data'].split(':')
        editing.pop(c,None)
        if op=='list':return listing(lambda x:x['cat']==int(k))
        if k not in items:return say('Запись уже удалена или тестовый сервер перезапустился.')
        x=items[k]
        if op=='del':
            del items[k]
            return say('Убрала из списка ♡')
        if op=='copy':return api('copyMessage',chat_id=c,from_chat_id=c,message_id=int(k))
        if op=='folder':return say('Куда положить?',[(f,'f'+str(i)+':'+k) for i,f in enumerate(folders)])
        if op.startswith('f'):x['cat']=int(op[1:])
        if op=='time':
            editing[c]=k
            return say('Когда напомнить? Напиши «завтра в 16:30», «через час» или «без времени».')
        if op=='ok':
            if x['due'] and x['due']<=now():return say('Время уже прошло. Выбери другое.',[('Изменить','time:'+k)])
            x['ok']=True
        return card(k)
    s=(msg.get('text') or msg.get('caption') or '').strip()
    if s.startswith('/') or s in ['🌷 Мой день','📚 Учёба','🧸 Папки','⏰ Напоминания']:editing.pop(c,None)
    if s in ['/start','/help','/cancel']:
        return say('привет, я помню ♡\n\nпришли «завтра дз химия 8 утра» или перешли фото. проверь карточку и нажми «Сохранить».\n\n/find слово — поиск\n/learn хмз = химия — своё сокращение\n/cancel — выйти из правки\n\nТест • Москва. До 60 карточек. При перезапуске данные пропадут, во сне сервера напоминания могут не прийти.')
    if s.startswith('/learn '):
        a,sep,b=s[7:].lower().partition('=')
        if not sep or not re.fullmatch(r'\w{1,25}',a.strip()) or not 0<len(b.strip())<=50 or len(aliases[c])>=100:return say('/learn хмз = химия')
        aliases[c][a.strip()]=b.strip()
        return say('Запомнила до перезапуска ♡')
    if s.startswith('/find '):return listing(lambda x:s[6:].lower() in x['text'].lower())
    if s=='📚 Учёба':return listing(lambda x:x['cat']==0)
    if s=='🌷 Мой день':return listing(lambda x:x['due'] and x['due'].date()==now().date())
    if s=='⏰ Напоминания':return listing(lambda x:x['due'])
    if s=='🧸 Папки':return say('Мои папки',[(f,'list:'+str(i)) for i,f in enumerate(folders)])
    cat,d=parse(re.sub(r'\w+',lambda m:aliases[c].get(m[0],m[0]),s.lower()),now())
    if c in editing:
        if not d and s!='без времени':return say('Уточни время, например «завтра в 08:15».')
        k=editing.pop(c)
        items[k]['due']=d
        return card(k)
    if len(items)>=60:
        draft=next((key for key,v in items.items() if not v['ok']),None)
        if draft:del items[draft]
    if len(items)>=60:return say('Лимит теста — 60 карточек. Удали старую запись.')
    k=str(msg['message_id'])
    items[k]=dict(cat=cat,due=d,text=s or 'Вложение №'+k,ok=False)
    card(k)

def tick():
    for c,items in list(users.items()):
        for x in list(items.values()):
            if x['ok'] and x['due'] and x['due']<=now():
                try:api('sendMessage',chat_id=c,text='Напоминаю ♡\n'+label(x))
                except Exception:continue
                x['due']=None
def worker():
    if not token:return
    while True:
        try:
            api('setWebhook',url=os.environ['RENDER_EXTERNAL_URL'].rstrip('/')+'/tg',secret_token=secret,allowed_updates=['message','callback_query'],max_connections=1)
            print('Webhook ready',flush=True)
            break
        except Exception:time.sleep(30)
    while True:
        with lock:tick()
        time.sleep(3)
class Handler(BaseHTTPRequestHandler):
    def log_message(self,*a):pass
    def do_GET(self):
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b'Pomnyu test')
    def do_POST(self):
        if self.path!='/tg' or not token or not hmac.compare_digest(self.headers.get('X-Telegram-Bot-Api-Secret-Token',''),secret):return self.send_error(403)
        try:
            size=int(self.headers['Content-Length'])
            if not 0<size<=1000000:return self.send_error(400)
            u=json.loads(self.rfile.read(size))
            with lock:
                if u['update_id'] not in seen:
                    seen.append(u['update_id'])
                    handle(u)
        except Exception:print('Update failed',flush=True)
        self.send_response(200)
        self.end_headers()
if __name__=='__main__':
    threading.Thread(target=worker,daemon=True).start()
    ThreadingHTTPServer(('0.0.0.0',int(os.getenv('PORT','10000'))),Handler).serve_forever()
