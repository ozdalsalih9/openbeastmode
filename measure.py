"""OBM aggregate calendar counters. No raw event stream or visitor IDs."""
import sqlite3, json, os, time, html
from datetime import datetime, timedelta, timezone
from collections import OrderedDict, deque
import hashlib, re, secrets
from http.server import HTTPServer, BaseHTTPRequestHandler
from pathlib import Path

TZ=timezone(timedelta(hours=3))
conn=sqlite3.connect(Path(os.environ['STATE_DIRECTORY'])/'counts.db')
conn.execute('CREATE TABLE IF NOT EXISTS stats(period TEXT,k TEXT,u INTEGER,n INTEGER,PRIMARY KEY(period,k))')
conn.execute('CREATE TABLE IF NOT EXISTS started(t TEXT)')
with conn:
    conn.execute("INSERT INTO started SELECT ? WHERE NOT EXISTS(SELECT 1 FROM started)",(datetime.now(TZ).strftime('%d.%m.%Y %H:%M'),))
def periods():
    d=datetime.now(TZ).date()
    return ['d'+str(d),'w'+str(d-timedelta(days=d.weekday())),'m'+str(d)[:7]]
labels=dict(view='Sayfa ziyareti',anyPlan='Program oluşturan',anyStart='Başlatan',anyFinish='Tamamlayan',
 plan='Kuvvet programı',start='Canlı başlangıç',finish='Canlı tamamlandı',manual='Elle tamamlandı',
 cardio='Kardiyo programı',cStart='Kardiyo başlangıcı',cFinish='Kardiyo tamamlandı',pdf='PDF indirme',custom='Özel program',hardcore='Hardcore',step0='1 · Kişisel bilgiler',step1='2 · Deneyim',step2='3 · Hedef',step3='4 · Hafta',step4='5 · Başlangıç')
labels.update(firstWork='İlk set veya çalışma aralığı',halfWork='Yarıya ulaştı',endWork='Sonuç ekranı',
 dropZero='Bıraktı · ilk setten önce',dropEarly='Bıraktı · yarıdan önce',dropLate='Bıraktı · yarıdan sonra',
 savedExit='Kaydedip çıktı',reopen='Kaldığı yerden açtı',pageAway='Antrenman sırasında sayfadan ayrıldı',
 qStart='Hızlı başlangıç',qFinish='Hızlı tamamlandı',bStart='Mücadele başlangıcı',bFinish='Mücadele tamamlandı',
 testOpen='Teste başladı',testDone='Sonuç aldı',testBuilder='Testten forma geçti',testPlan='Testten program oluşturdu',homeResume='Ana sayfadan devam etti')
labels['return']='Başka gün dönen'
groups={'track':'Ekipman','goal':'Hedef','level':'Deneyim','device':'Cihaz','lang':'Sayfa dili','country':'Saat dilimi ülkesi · tahmin','move':'Hareket rehberi · ilk 10'}
sources = {
    'Google':'Google', 'Bing':'Bing', 'Yandex':'Yandex', 'Yahoo':'Yahoo',
    'DuckDuckGo':'DuckDuckGo', 'Naver':'Naver', 'Baidu':'Baidu',
    'Instagram':'Instagram', 'Facebook':'Facebook', 'TikTok':'TikTok',
    'YouTube':'YouTube', 'X':'X / Twitter', 'Reddit':'Reddit', 'Pinterest':'Pinterest',
    'WhatsApp':'WhatsApp', 'Telegram':'Telegram', 'ChatGPT':'ChatGPT',
    'Copilot':'Copilot', 'Perplexity':'Perplexity', 'Email':'E-posta',
    'Direct':'Doğrudan / bilinmeyen', 'Other':'Diğer kaynaklar',
}
allowed=set(labels)
for prefix,choices in [('src',' '.join(sources)),('track','Gym Bodyweight Dumbbells'),('goal','strength muscle endurance'),('level','New Returning Regular Advanced'),('device','Mobile Desktop'),('lang','en tr de fr it es pt nl pl ru ar hi id vi zh ja ko fa uk th bn ur sv ro el he ms')]:
    allowed.update(prefix+'.'+x for x in choices.split())
allowed.update('move.'+f.name for f in Path('/srv/openbeastmode/exercises').iterdir() if f.is_dir())
allowed.update('move.'+f.name for f in Path('/srv/openbeastmode/cardio').iterdir() if f.is_dir())
zones={}
for line in Path('/usr/share/zoneinfo/zone.tab').read_text().splitlines():
    if line and not line.startswith('#'):
        a,_,z,*_=line.split();zones[z]=a
limits=OrderedDict()
def record(rows):
    if type(rows)!=list or not 1<=len(rows)<=9:raise ValueError()
    spans=periods()
    seen=set()
    with conn:
        for row in rows:
            if type(row)!=list or len(row)!=4 or type(row[0])!=str or not all(type(b)==int and b in (0,1) for b in row[1:]):raise ValueError()
            key=row[0]
            if key.startswith('zone.'):key='country.'+zones.get(key[5:],'?')
            elif key not in allowed:continue
            if key in seen:raise ValueError()
            seen.add(key)
            for span,b in zip(spans,row[1:]):
                conn.execute('INSERT INTO stats VALUES(?,?,?,1) ON CONFLICT(period,k) DO UPDATE SET u=u+excluded.u,n=n+1',(span,key,b))

def page(i):
    p=periods()[i]
    stats={k:(u,n) for k,u,n in conn.execute('SELECT k,u,n FROM stats WHERE period=?',(p,))}
    def val(k):return stats.get(k,(0,0))[0]
    def panel(title,keys):
        mx=max([val(k) for k in keys]+[1])
        rows=''
        for k in keys:
            label=html.escape(labels.get(k,k.split('.')[-1].replace('-',' ')))
            rows+=f'<div class="row"><span>{label}</span><b>{val(k)}</b><small>{stats.get(k,(0,0))[1]}</small><progress value="{val(k)}" max="{mx}"></progress></div>'
        return f'<section><h2>{title}</h2><div class="row head">Kategori<b>Tekil</b><small>Olay</small></div>'+(rows or '<p>Henüz veri yok.</p>')+'</section>'
    def source_panel():
        rows, empty = [], []
        ordered = sorted(sources, key=lambda name: stats.get('src.'+name,(0,0)), reverse=True)
        maximum = max(1, val('src.'+ordered[0]))
        for name in ordered:
            unique, views = stats.get('src.'+name, (0,0))
            title = html.escape(sources[name])
            row = (f'<div class="channel"><span>{title}</span>'
                   f'<progress aria-label="{title}" value="{unique}" max="{maximum}"></progress>'
                   f'<b>{format(unique,",").replace(",",".")}</b><span>{format(views,",").replace(",",".")}</span></div>')
            (rows if views else empty).append(row)
        more = (f'<details><summary>Henüz trafik gelmeyen kaynaklar ({len(empty)})</summary>'
                + ''.join(empty) + '</details>') if empty else ''
        return (f'<section class="sources"><h2>Trafik kaynakları</h2>'
                f'<div class="channel head"><span>Kaynak</span><b>Tekil</b><span>Görüntüleme</span></div>'
                + (''.join(rows) or '<p>Bu dönemde henüz ziyaret kaydedilmedi.</p>') + more +
                '<p>Her tarayıcı dönem içinde kaynak başına bir kez sayılır. Farklı kaynaklardan dönenler birden fazla satırda yer alabilir. Görüntülemeler tekrarları içerir.</p>'
                '<p>Kaynak, bağlantı etiketi veya yönlendiren siteyle belirlenir. Bilgi gelmezse son 30 dakikadaki kaynak korunur. 28 Aralık 2026 öncesinde yalnız Google ve Instagram ayrı ölçüldü.</p></section>')
    def guard_panel():
        items=[('agent','Otomasyon işareti olan görüntülemeler'),('burst','Olağandışı istek serileri'),
               ('held','Doğrulama bekleyen görüntüleme istekleri'),('issued','Verilen sorular'),
               ('passed','Başarılı yanıtlar'),('wrong','Hatalı veya süresi dolan yanıtlar')]
        items=''.join(f'<div><dt>{label}</dt><dd>{stats.get("guard."+key,(0,0))[1]}</dd></div>'
                      for key,label in items)
        return ('<section class="guardStats"><h2>Trafik kontrolü</h2><dl>'+items+
                '</dl><p>28 Aralık 2026 akşamından itibaren istekleri sayar. Aynı tarayıcı birden çok istek gönderebilir. '
                'Arama motorları da otomasyon olarak görünebilir. Bu sayılar kesin bot sayısı değildir.</p></section>')
    tabs=''.join(f'<a class="a{int(j==i)}" href="/admin?period={j}">{x}</a>' for j,x in enumerate(['Bugün','Bu hafta','Bu ay']))
    stamp=conn.execute('select t from started').fetchone()[0]
    result=f"""<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>OBM · Ölçüm</title><link rel="stylesheet" href="/admin/style.css">
    <main><strong>/// OPEN BEAST MODE</strong><h1>Site performansı</h1><nav>{tabs}</nav><p>{p[1:]} itibarıyla · İstanbul saati · İlk ölçüm {stamp}</p><div class="cards">"""
    for k in ['view','anyPlan','anyStart','anyFinish']:
        result+=f'<article>{labels[k]}<b>{val(k)}</b></article>'
    ratio=round(100*val('anyPlan')/val('view'),1) if val('view') else '—'
    result+=f"""</div><p>Program oluşturan / ziyaret eden tarayıcı oranı <strong>%{ratio}</strong></p>
    {source_panel()}{guard_panel()}<p>Tekil sütunu seçilen takvim döneminde aynı tarayıcıyı kategori başına bir kez sayar. Olay sütunu tekrarları içerir. Kayıtlı programlar farklı günlerde açılabilir. Adımlar aynı kişilerin sıralı yolculuğunu göstermez.</p><div class="grid">"""
    result+=panel('Genel',['view','return','anyPlan','anyStart','anyFinish','pdf'])
    result+=panel('Antrenman akışı',['anyStart','firstWork','halfWork','endWork','anyFinish'])
    result+=panel('Ayrılma ve geri dönüş',['dropZero','dropEarly','dropLate','savedExit','reopen','pageAway'])
    result+='<p>Bırakma, açıkça iptal edilen veya tüm çalışma aralıkları atlanan seansları gösterir. Sayfadan ayrılan kişi geri dönebilir. Elle tamamlama ara adımları atlar. Bunlar toplu sayılardır. Hızlı antrenman, mücadele ve aşama ölçümü 29 Aralık 2026’da başladı.</p>'
    result+=panel('Hareketten programa',['testOpen','testDone','testBuilder','testPlan','homeResume'])
    result+=panel('Hızlı antrenman ve mücadele',['qStart','qFinish','bStart','bFinish'])
    result+=panel('Kuvvet formuna ulaşanlar',['step'+str(x) for x in range(5)]+['plan'])
    result+=panel('Kuvvet',['plan','custom','hardcore','start','finish','manual'])
    result+=panel('Kardiyo',['cardio','cStart','cFinish'])
    for prefix,title in groups.items():
        keys=sorted((k for k in stats if k.startswith(prefix+'.')),key=lambda k:-val(k))
        result+=panel(title,keys[:10] if prefix=='move' else keys)
    return result+"""</div><p>Engellenen ölçümler, silinen tarayıcı verileri, farklı cihazlar ve otomatik trafik sayıları etkiler. Bilgi paylaşılmayan ziyaretler doğrudan girişlerde görünebilir. Saat dilimi konum kanıtı değildir. Kardiyo son ekranına atlayarak da ulaşılabilir. Elle tamamlananlar genel toplama dahildir.</p></main></html>"""

# Only minute-scale request buckets, outstanding questions and short passes live
# in memory. No IP addresses, browser identifiers or answers go into SQLite.
AUTOMATION = re.compile(
    r'googlebot|googleother|google-inspectiontool|adsbot-google|bingbot|bingpreview|'
    r'yandex(?:bot|images|mobilebot|renderresources|video|accessibilitybot)|'
    r'applebot|duckduckbot|baiduspider|petalbot|yeti/|facebookexternalhit|'
    r'twitterbot|telegrambot|slackbot|discordbot|linkedinbot|bytespider|'
    r'gptbot|oai-searchbot|chatgpt-user|claudebot|perplexitybot|ahrefsbot|'
    r'semrushbot|headlesschrome|phantomjs|chrome-lighthouse|pagespeed insights|'
    r'python-requests/|python-urllib/|^curl/|^wget/', re.I)
def guard_count(name):
    with conn:
        for span in periods():
            conn.execute('INSERT INTO stats VALUES(?,?,0,1) ON CONFLICT(period,k) DO UPDATE SET n=n+1',
                         (span, 'guard.' + name))


class VisitGuard:
    def __init__(self):
        self.buckets = OrderedDict()
        self.questions = OrderedDict()
        self.passes = OrderedDict()
        self.salt = secrets.token_bytes(16)

    def identity(self, headers):
        # Bind a pass to a network address and user agent without persisting either.
        ip = headers.get('X-Real-IP', '')
        agent = headers.get('User-Agent', '')[:640]
        def tag(value):
            return hashlib.blake2s(value.encode('utf-8'), key=self.salt, digest_size=16).digest()
        return tag(ip), tag(ip + '\0' + agent)

    def current(self, headers):
        now = time.monotonic()
        for cache in (self.questions, self.passes):
            while cache and (len(cache)>4096 or next(iter(cache.values()))[0]<=now):
                cache.popitem(last=False)
        while self.buckets and (len(self.buckets)>=4096 or next(iter(self.buckets.values()))['at']<=now-300):
            self.buckets.popitem(last=False)
        net, client = self.identity(headers)
        b = self.buckets.setdefault(net, {'until':0, 'new':deque(maxlen=12), 'view':deque(maxlen=60),
                                         'tries':deque(maxlen=12)})
        self.buckets.move_to_end(net)
        b['at'] = now
        for key in ('new','view','tries'):
            while b[key] and b[key][0]<=now-60:
                b[key].popleft()
        return b, client, now

    def inspect(self, headers, kind):
        if AUTOMATION.search(headers.get('User-Agent','')[:640]):
            if kind=='view':
                guard_count('agent')
            return 'ignore'
        b, client, now = self.current(headers)
        grant = self.passes.get(headers.get('X-OBM-Pass',''))
        if grant and grant[0]>now and grant[1]==client:
            return 'allow'
        if kind in ('new','view'):
            b[kind].append(now)
        if len(b['new'])>=10 or len(b['view'])>=50 or (len(b['view'])>=18 and b['view'][-18]>now-15):
            if b['until']<=now:
                guard_count('burst')
            b['until'] = now+120
        if b['until']>now:
            if kind=='view':
                guard_count('held')
            return 'check'
        return 'allow'

    def verify(self, headers, body):
        b, client, now = self.current(headers)
        if b['until']<=now:
            return 204, {}, None
        if len(b['tries'])>=10:
            return 429, {}, None
        b['tries'].append(now)
        if body=={'op':'question'}:
            a, c = 3+secrets.randbelow(13), 2+secrets.randbelow(8)
            token = secrets.token_urlsafe(24)
            self.questions[token] = (now+120,client,a+c)
            guard_count('issued')
            return 200, {'id':token,'a':a,'b':c}, None
        if (set(body)!={'op','id','answer'} or body['op']!='answer'
            or type(body['id'])!=str or type(body['answer'])!=int):
            return 400, {}, None
        question = self.questions.pop(body['id'],None)
        if not question or question[0]<=now or question[1:]!=(client,body['answer']):
            guard_count('wrong')
            return 403, {}, None
        token = secrets.token_urlsafe(32)
        self.passes[token] = (now+1800, client)
        guard_count('passed')
        return 200, {'ok':True}, token


guard = VisitGuard()


class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def reply(self,status,data='',mime='text/plain',grant=None,check=False):
        body=data.encode()
        self.send_response(status)
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Type',mime+'; charset=utf-8')
        self.send_header('Content-Length',str(len(body)))
        if check:self.send_header('X-OBM-Check','1')
        if grant:
            self.send_header('Set-Cookie','__Host-obmcheck='+grant+'; Path=/; Max-Age=1800; Secure; HttpOnly; SameSite=Strict')
        self.end_headers()
        self.wfile.write(body)
    def do_GET(self):
        if self.path=='/internal/visitor':
            if self.headers.get('Origin')!='https://openbeastmode.com':return self.reply(403)
            result=guard.inspect(self.headers,'new')
            if result=='check':return self.reply(429,check=True)
            return self.reply(403 if result=='ignore' else 204)
        if self.path=='/admin/style.css':return self.reply(200,Path(__file__).with_name('measure.css').read_text(),'text/css')
        if self.path in ['/admin','/admin/']:return self.reply(200,page(0),'text/html')
        for i in range(3):
            if self.path=='/admin?period='+str(i):return self.reply(200,page(i),'text/html')
        self.reply(404)
    def do_POST(self):
        if self.path!='/api/measure' or self.headers.get('Origin')!='https://openbeastmode.com':return self.reply(403)
        now=int(time.time())//60
        ip=self.headers.get('X-Real-IP')
        while limits and (len(limits)>4096 or next(iter(limits))[0]!=now):limits.popitem(last=False)
        key=(now,ip)
        limits[key]=limits.get(key,0)+1
        if limits[key]>180:return self.reply(429)
        try:
            n=int(self.headers.get('Content-Length','0'))
            if not 0<n<=1024:raise ValueError()
            body=json.loads(self.rfile.read(n))
            if type(body)==dict:
                status,data,grant=guard.verify(self.headers,body)
                return self.reply(status,json.dumps(data) if data else '', 'application/json',grant)
            if type(body)!=list or not 1<=len(body)<=9:raise ValueError()
            view=any(type(row)==list and row and row[0]=='view' for row in body)
            result=guard.inspect(self.headers,'view' if view else 'event')
            if result=='ignore':return self.reply(403)
            if result=='check':return self.reply(429,check=True)
            record(body)
        except (ValueError,RecursionError):return self.reply(400)
        self.reply(204)
if __name__=='__main__':HTTPServer(('127.0.0.1',9192),Handler).serve_forever()
