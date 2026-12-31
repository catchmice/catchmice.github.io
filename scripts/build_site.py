"""Generate crawlable category pages, event details, sitemap, RSS and daily inventory snapshots.
Run after data updates; source JSON is not modified.
"""
import datetime as dt, hashlib, html, json, pathlib, re, urllib.parse, xml.etree.ElementTree as ET
ROOT=pathlib.Path(__file__).resolve().parents[1]
BASE="https://catchmice.github.io"
today=dt.datetime.now(dt.timezone(dt.timedelta(hours=9))).date().isoformat()
E=lambda x:html.escape(str(x or ""),quote=True)
def url(x):return x if isinstance(x,str) and urllib.parse.urlsplit(x).scheme in ("https","http") and urllib.parse.urlsplit(x).netloc else "#"
def dated(x):return isinstance(x,str) and bool(re.fullmatch(r"\d{4}-\d{2}-\d{2}",x))
def active(kind,r):
    d=(r.get("end") or r.get("start")) if kind=="events" else r.get("deadline")
    if not dated(d):d=r.get("active_until")
    return not dated(d) or d>=today
def read(n):return json.loads((ROOT/(n+".json")).read_text())
def save(path,text):
    p=ROOT/path;p.parent.mkdir(parents=True,exist_ok=True);p.write_text(text,encoding="utf-8")
def event_id(r):return hashlib.sha256((r["title"]+"|"+r["start"]+"|"+r.get("region","")).encode()).hexdigest()[:14]
names={"calendar":"전시·컨벤션 행사 일정","jobs":"MICE 채용공고","bids":"MICE 입찰 레이더","staff":"행사 스태프·서포터즈","news":"MICE 산업 뉴스","papers":"MICE 연구·논문","guide":"MICE 취업 가이드","walk":"전시장 주변 정보","crew":"CatchMICE 기자단","ai":"AI 스터디"}
nav='<header class="sitebar"><div class="sitebar-inner"><a class="brand" href="/">Catch<span>MICE</span></a><nav aria-label="메뉴">'+''.join(f'<a href="/{p}/">{t}</a>' for p,t in [('news','뉴스'),('jobs','채용'),('calendar','행사'),('seminars','세미나'),('bids','입찰'),('staff','스태프')])+'<a href="/data-lab.html">데이터랩</a><a href="/biz/">비즈니스</a></nav></div></header>'
def page(path,title,desc,body,extra=""):
    canonical=BASE+path
    return f'''<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{E(title)} | CatchMICE</title><meta name="description" content="{E(desc)}"><link rel="canonical" href="{E(canonical)}"><meta property="og:type" content="website"><meta property="og:title" content="{E(title)}"><meta property="og:description" content="{E(desc)}"><meta property="og:url" content="{E(canonical)}"><meta property="og:image" content="{BASE}/img/hero.jpg"><link rel="icon" href="/icons/icon-192.png"><link rel="stylesheet" href="/assets/css/intelligence.css"><script src="/assets/js/analytics.js"></script>{extra}</head><body>{nav}<main>{body}<footer class="foot">CatchMICE · 원문 확인을 권장합니다. <a href="/">홈으로</a> · <a href="/data-lab.html">데이터랩</a></footer></main><script src="/assets/js/directory.js"></script></body></html>'''
datasets={k:read(k) for k in ["events","jobs","bids","staff","news","papers"]}
urls={"/":max(d["updated"] for d in datasets.values()),"/data-lab.html":max(d["updated"] for d in datasets.values())}
def intro(key,desc,updated):
    return f'<section class="page-intro"><h1>{E(names[key])}</h1><p>{E(desc)}</p><p class="status">데이터 갱신 {E(updated)} · 등록 자료 기준</p><div class="page-tools"><input type="search" class="control" id="directorySearch" placeholder="제목, 업체, 지역 검색" aria-label="목록 검색"><label><input type="checkbox" id="showEnded"> 종료·마감 포함</label><a class="action primary" href="/#{key}">필터·저장 기능 열기</a></div><p id="directoryCount" class="status" role="status"></p></section>'
def entry(r,k):
    expiry=(r.get("end") or r.get("start")) if k=="events" else r.get("deadline")
    if not dated(expiry):expiry=r.get("active_until")
    expiry=expiry if dated(expiry) else ""
    meta={"events":[r.get("type"),r.get("start"),r.get("end"),r.get("venue")],"jobs":[r.get("company"),r.get("place"),r.get("career"),r.get("deadline")],"bids":[r.get("org"),r.get("region"),r.get("budget"),r.get("deadline")],"staff":[r.get("org"),r.get("kind"),r.get("region"),r.get("deadline")],"news":[r.get("cat"),r.get("date"),r.get("source")],"papers":[r.get("topic"),r.get("journal"),r.get("date")]}[k]
    target="/events/"+event_id(r)+"/" if k=="events" else url(r.get("url"))
    track={"events":"event_click","jobs":"job_click","bids":"bid_click","staff":"staff_click","news":"news_click","papers":"paper_click"}[k]
    extra=r.get("sum") if k in ("news","papers") else r.get("desc") if k=="events" else None
    return f'<article class="entry card" data-expiry="{E(expiry)}"><p class="meta">{E(" · ".join(str(v) for v in meta if v))}</p><h2>{E(r["title"])}</h2>{f"<p>{E(extra)}</p>" if extra else ""}<a class="source" data-track="{track}" href="{E(target)}"'+('>' if k=="events" else ' target="_blank" rel="noopener noreferrer">')+('행사 상세 보기' if k=="events" else '공식·출처 원문 보기 ↗')+'</a></article>'
for key,k,desc in [("calendar","events","전국 전시장과 주최사의 전시·컨벤션 일정입니다. 공식 발표를 확인하고 일정을 선택하세요."),("jobs","jobs","MICE, 전시, 국제회의, 행사 기획 및 운영 관련 채용공고 모음."),("bids","bids","전시·행사대행·컨벤션 용역과 관련된 공공 입찰 정보를 확인하세요."),("staff","staff","행사 운영요원, 기자단, 서포터즈, 자원봉사 모집 정보."),("news","news","MICE 산업, 전시·컨벤션과 국제회의 관련 뉴스 모음."),("papers","papers","MICE 연구 주제와 논문, 학술자료 모음.")]:
    d=datasets[k];rows=d["items"]
    if k in ("events","jobs","bids","staff"):rows=sorted(rows,key=lambda r:(not active(k,r),r.get("start") or r.get("deadline") or "9999"))
    body=intro(key,desc,d["updated"])+'<section class="directory" id="directory">'+''.join(entry(r,k) for r in rows)+'</section>'
    save(pathlib.Path(key)/"index.html",page("/"+key+"/",names[key],desc,body))
    urls["/"+key+"/"]=d["updated"]
for r in datasets["events"]["items"]:
    path="/events/"+event_id(r)+"/";title=r["title"];desc=f'{title} · {r["start"]}~{r["end"]} · {r["venue"]}. 공식 일정 확인.'
    body=f'<section class="page-intro"><a href="/calendar/">← 행사 목록</a><h1>{E(title)}</h1><p>{E(r["start"])} ~ {E(r["end"])} · {E(r["venue"])}</p></section><article class="entry card"><p>{E(r.get("desc"))}</p><p>출처: {E(r.get("src"))} · 최종 확인 {E(r.get("last_checked") or datasets["events"]["updated"])}</p><p>개최일과 장소는 주최 측 사정으로 변동될 수 있습니다.</p><a class="source" data-track="event_source_click" href="{E(url(r.get("url")))}" target="_blank" rel="noopener noreferrer">공식 일정 확인 ↗</a><a class="action" href="/#calendar">캘린더·저장 기능 열기</a></article>'
    ld={"@context":"https://schema.org","@type":"Event","name":title,"startDate":r["start"],"endDate":r["end"],"location":{"@type":"Place","name":r["venue"],"address":{"@type":"PostalAddress","addressRegion":r["region"],"addressCountry":"KR"}},"url":BASE+path}
    extra='<script type="application/ld+json">'+json.dumps(ld,ensure_ascii=False).replace("<","\\u003c")+'</script>'
    save(pathlib.Path(path.strip("/"))/"index.html",page(path,title,desc,body,extra))
    if active("events",r):urls[path]=r.get("last_checked") or datasets["events"]["updated"]
info={
 "guide":("MICE 취업 준비의 출발점","전시기획·국제회의·컨벤션·행사운영의 주요 직무를 살펴보고, 업계 용어와 자격 및 면접 준비 자료를 확인하세요.",[("직무 탐색","전시기획, 국제회의 기획, 컨벤션센터 운영, 행사 홍보 및 정부사업 운영"),("지원 준비","지원서, 직무 역량, 면접과 공고 체크리스트"),("채용공고","현재 채용 목록과 연계됩니다.")]),
 "walk":("행사장 주변 탐방","코엑스, 킨텍스, 벡스코 등 주요 행사장을 방문할 때 주변 정보를 찾아보세요.",[("수도권","코엑스·킨텍스·송도컨벤시아"),("지역","벡스코·엑스코·대전컨벤션센터"),("현장 정보","공식 행사 캘린더와 지도 링크로 일정과 장소를 확인하세요.")]),
 "crew":("CatchMICE 기자단","MICE 현장과 산업 뉴스를 알기 쉽게 소개합니다.",[("Micy","MICE 종합과 커리어"),("Veny","베뉴와 지역 행사"),("Exy","전시·비즈니스"),("Aily","AI와 MICE 기술")]),
 "ai":("MICE 실무자를 위한 AI 스터디","행사 기획, 홍보, 결과보고서 작성에 활용할 수 있는 AI 용어와 실무 프롬프트·퀴즈를 살펴보세요.",[("AI 기초","생성형 AI, 프롬프트, 환각 확인"),("실무 적용","행사 기획안, 홍보 문안, 설문 분석"),("학습","AI 관련 논문·용어·퀴즈")])
}
for k,(title,desc,items) in info.items():
    body=f'<section class="page-intro"><h1>{E(title)}</h1><p>{E(desc)}</p><a class="action primary" href="/#{k}">전체 기능 열기</a></section><section class="directory">'+''.join(f'<article class="entry card"><h2>{E(t)}</h2><p>{E(x)}</p></article>' for t,x in items)+'</section>'
    if k=="crew":body+='<img class="feature-img" src="/img/crew-lineup.jpg" alt="CatchMICE 기자단 소개">'
    save(pathlib.Path(k)/"index.html",page("/"+k+"/",title,desc,body));urls["/"+k+"/"]="2026-12-29"
if (ROOT/"biz/index.html").exists():urls["/biz/"]="2026-12-30"
if (ROOT/"seminars/index.html").exists() and (ROOT/"seminars/data.json").exists():
    try: urls["/seminars/"]=json.loads((ROOT/"seminars/data.json").read_text())["updated"]
    except (ValueError, KeyError, OSError): urls["/seminars/"]=today
root=ET.Element("urlset",xmlns="http://www.sitemaps.org/schemas/sitemap/0.9")
for path,stamp in sorted(urls.items()):
    item=ET.SubElement(root,"url");ET.SubElement(item,"loc").text=BASE+path;ET.SubElement(item,"lastmod").text=stamp
save("sitemap.xml",ET.tostring(root,encoding="unicode",xml_declaration=True))
rss=ET.Element("rss",version="2.0");ch=ET.SubElement(rss,"channel")
for k,v in [("title","CatchMICE MICE 산업 뉴스"),("link",BASE+"/news/"),("description","전시·컨벤션 산업 뉴스 큐레이션")]:ET.SubElement(ch,k).text=v
for r in datasets["news"]["items"][:30]:
    item=ET.SubElement(ch,"item")
    for k,v in [("title",r["title"]),("link",url(r["url"])),("description",r.get("sum","")),("guid",url(r["url"]))]:ET.SubElement(item,k).text=v
save("rss.xml",ET.tostring(rss,encoding="unicode",xml_declaration=True))
# Daily registered-record counts, not market growth. Same-day reruns replace same date.
file=ROOT/"data/history/index.json";history=json.loads(file.read_text()) if file.exists() else []
snapshot={"date":today,"counts":{k:len(d["items"]) for k,d in datasets.items()},"updates":{k:d["updated"] for k,d in datasets.items()}}
history=sorted([r for r in history if r["date"]!=today]+[snapshot],key=lambda r:r["date"])[-730:]
save("data/history/index.json",json.dumps(history,ensure_ascii=False,indent=2)+"\n")
save(f"data/history/{today}.json",json.dumps(snapshot,ensure_ascii=False,indent=2)+"\n")
print(f"Generated {len(urls)} sitemap URLs; {len(datasets['events']['items'])} event pages; {len(history)} history snapshots")

# Persist first-observed public opportunity signals separately from total counts.
from update_opportunity_activity import update as update_opportunity_activity
update_opportunity_activity(ROOT, today)
