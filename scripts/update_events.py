"""Read public COEX schedule links. Preserve prior rows on empty/failed runs.
No private API or restricted access. Run only where source terms permit.
"""
from __future__ import annotations
import argparse, datetime as dt, json, pathlib, re, sys, time, urllib.request, urllib.parse, urllib.robotparser
from html.parser import HTMLParser
ROOT=pathlib.Path(__file__).resolve().parents[1]
COEX="https://www.coex.co.kr/event/full-schedules/"
UA="CatchMICECalendar/1.0 (public schedule metadata; contact: catchmice.github.io)"
KST=dt.timezone(dt.timedelta(hours=9))
DATE=r"20\d\d[.\-/]\d{2}[.\-/]\d{2}"
PAT=re.compile(r"(Exhibition|Convention)\s+(.+?)\s*("+DATE+r")\s*[-–~]\s*("+DATE+r")\s*(.*?)(?=\s+(?:Exhibition|Convention)\s|$)",re.I)
class Anchors(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True);self.anchors=[];self.current=None
    def handle_starttag(self,tag,attrs):
        if tag=="a":self.current=[dict(attrs).get("href",""),[]]
    def handle_data(self,data):
        if self.current:self.current[1].append(data)
    def handle_endtag(self,tag):
        if tag=="a" and self.current:self.anchors.append((self.current[0]," ".join(" ".join(self.current[1]).split())));self.current=None
def iso(value):
    return dt.date.fromisoformat(value.replace(".","-").replace("/","-")).isoformat()
def parse_coex(html, checked):
    p=Anchors();p.feed(html);rows=[]
    for href,text in p.anchors:
        url=urllib.parse.urljoin(COEX,href)
        u=urllib.parse.urlsplit(url)
        if u.hostname not in {"www.coex.co.kr","coex.co.kr"} or not u.path.startswith(("/exhibitions/","/conventions/")):continue
        m=PAT.search(text)
        if not m:continue
        typ,title,start,end,hall=m.groups()
        try:start,end=iso(start),iso(end)
        except ValueError:continue
        if end<start or not title.strip():continue
        canonical=urllib.parse.urlunsplit((u.scheme,u.netloc,u.path,"",""))
        title=title.strip()
        rows.append(dict(title=title,type="전시회" if typ.lower()=="exhibition" else "컨벤션",region="서울",
                         venue="코엑스"+(" "+hall.strip() if hall.strip() else ""),start=start,end=end,deadline=None,
                         desc="공식 행사 일정입니다. 참가 및 관람 안내는 원문을 확인하세요.",url=canonical,src="코엑스",last_checked=checked))
    return list({(r["title"],r["start"]):r for r in rows}.values())
def fetch(url):
    request=urllib.request.Request(url,headers={"User-Agent":UA,"Accept":"text/html"})
    with urllib.request.urlopen(request,timeout=25) as response:
        if response.status!=200:raise RuntimeError(f"HTTP {response.status}")
        return response.read(5_000_000).decode(response.headers.get_content_charset() or "utf-8",errors="replace")
def collector(checked):
    rp=urllib.robotparser.RobotFileParser("https://www.coex.co.kr/robots.txt");rp.parse(fetch(rp.url).splitlines())
    if not rp.can_fetch(UA,COEX):raise RuntimeError("Source robots.txt does not permit public schedule fetch")
    rows=[]; seen=set()
    end=dt.date.fromisoformat(checked)+dt.timedelta(days=366)
    for page in range(1,21):
        query=urllib.parse.urlencode(dict(list_type="LIST",search_start_date=checked.replace("-","."),search_end_date=end.isoformat().replace("-","."),var_page=page))
        parsed=parse_coex(fetch(COEX+"?"+query),checked)
        keys={(r["title"],r["start"]) for r in parsed}
        if not parsed:
            if page==1:raise RuntimeError("No events parsed; source markup may have changed")
            break
        if keys<=seen:break
        seen.update(keys);rows.extend(parsed);time.sleep(1.2)
    if not rows:raise RuntimeError("No events parsed")
    return rows
def merge(previous, incoming):
    # Match normalized title+date. A missing record is not proof of cancellation.
    def key(row):return (re.sub(r"\W+","",row["title"]).lower(),row["start"],row["region"])
    out={key(r):r for r in previous}
    for row in incoming:
        k=key(row)
        if k in out: row={**out[k],**row}
        out[k]=row
    return sorted(out.values(),key=lambda r:(r["start"],r["title"]))
def atomic_json(path,data):
    tmp=path.with_suffix(path.suffix+".tmp");tmp.write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n",encoding="utf-8");tmp.replace(path)
def main():
    parser=argparse.ArgumentParser();parser.add_argument("--dry-run",action="store_true");parser.add_argument("--fixture",type=pathlib.Path);args=parser.parse_args()
    stamp=dt.datetime.now(KST).date().isoformat()
    try:
        rows=parse_coex(args.fixture.read_text(),stamp) if args.fixture else collector(stamp)
        if not rows:raise RuntimeError("No validated rows; data preserved")
        # Fixture is never permitted to change the production file.
        print(f"Validated {len(rows)} schedule entries")
        if args.dry_run or args.fixture:return
        f=ROOT/"events.json";d=json.loads(f.read_text())
        merged=merge(d["items"],rows)
        atomic_json(f,{**d,"updated":stamp,"items":merged})
    except Exception as e:
        print(f"Event collection failed; existing data preserved: {e}",file=sys.stderr);sys.exit(1)
if __name__=="__main__":main()
