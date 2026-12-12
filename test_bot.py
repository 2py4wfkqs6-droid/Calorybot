import pomnyu as p
n=p.now().replace(hour=12,minute=0,second=0,microsecond=0)
p.now=lambda:n
for s,c,d,h in [('завтра дз химия 8 утра',0,1,8),('зав дз химоза 8 утра',0,1,8),('через часик маме позвонить',5,0,13),('завтра к 3 на ногти',5,1,15),('вб забрать послезавтра',5,2,9),('через 1 минуту чай',5,0,12)]:
    a,b=p.parse(s,n)
    assert a==c and b.hour==h and (b.date()-n.date()).days==d,(s,a,b)
calls=[]
p.api=lambda op,**kw:calls.append((op,kw))
def send(s,c=1):
    m=dict(chat=dict(id=c,type='private'),message_id=11,text=s)
    p.handle({'callback_query':{'message':m,'from':{'id':c},'data':s,'id':'1'}} if ':' in s else {'message':m})
send('/start')
send('/learn хмз = химия')
send('завтра хмз 8 утра')
send('ok:11')
assert p.users[1]['11']['cat']==0
send('show:11',2)
assert 'удалена' in calls[-1][1]['text']
send('time:11')
send('через 1 минуту')
p.now=lambda:n+p.timedelta(minutes=1)
p.tick()
assert 'Напоминаю' in calls[-1][1]['text']
i=len(calls)
p.tick()
assert len(calls)==i
send('del:11')
assert not p.users[1]
print('OK')
