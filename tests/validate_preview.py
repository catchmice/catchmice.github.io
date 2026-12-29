from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit,unquote
from collections import Counter
import json,re,subprocess,tempfile,xml.etree.ElementTree as ET
ROOT=Path(__file__).resolve().parents[1]
class Doc(HTMLParser):
 def __init__(self):super().__init__();self.ids=[];self.links=[];self.in_script=False;self.script=None;self.scripts=[];self.canonical=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if "id" in a:self.ids.append(a["id"])
  for attr in ("href","src"):
   if attr in a:self.links.append((tag,attr,a[attr]))
  if tag=="link" and a.get("rel")=="canonical":self.canonical.append(a.get("href"))
  if tag=="script" and not a.get("src") and a.get("type")!="application/ld+json":self.in_script=True;self.script=[]
 def handle_data(self,data):
  if self.in_script:self.script.append(data)
 def handle_endtag(self,tag):
  if tag=="script" and self.in_script:self.scripts.append("".join(self.script));self.in_script=False
def check(f):
 p=Doc();p.feed(f.read_text(encoding="utf-8"));assert not [id for id,n in Counter(p.ids).items() if n>1],f"duplicate IDs: {f}"
 for tag,attr,v in p.links:
  if not v or v.startswith(("#","mailto:","tel:","javascript:","data:")):continue
  u=urlsplit(v)
  if u.netloc or u.scheme:continue
  if not u.path:continue
  path=(ROOT/unquote(u.path.lstrip("/"))) if u.path.startswith("/") else (f.parent/unquote(u.path))
  if path.is_dir():path=path/"index.html"
  assert path.exists(),f"Missing local link {f.relative_to(ROOT)} -> {v}"
 for js in p.scripts:
  with tempfile.NamedTemporaryFile(suffix=".js",mode="w",encoding="utf8") as temp:
   temp.write(js);temp.flush();subprocess.run(["node","--check",temp.name],check=True,stdout=subprocess.DEVNULL)
 return p
paths=[ROOT/"index.html",ROOT/"data-lab.html",*list((ROOT/"events").glob("*/index.html")),*[ROOT/k/"index.html" for k in ["jobs","news","calendar","bids","staff","papers","guide","walk","crew","ai"]]]
for f in paths:check(f)
root=ET.parse(ROOT/"sitemap.xml").getroot()
for n in root:
 loc=n[0].text;path=ROOT/urlsplit(loc).path.lstrip("/")
 if path.is_dir():path=path/"index.html"
 p=check(path)
 assert loc in p.canonical, f"Canonical mismatch {loc}"
for f in [*list((ROOT/"assets/js").glob("*.js")),ROOT/"i18n.js",ROOT/"i18n-data.js",ROOT/"sw.js"]:
 subprocess.run(["node","--check",str(f)],check=True)
d=json.loads((ROOT/"events.json").read_text());assert all(r["start"]<=r["end"] for r in d["items"]);assert sum(r["start"].startswith("2027") for r in d["items"])>=22
assert all((ROOT/k).exists() for k in ["img/hero.jpg","img/micy.jpg","jobs.json","bids.json","staff.json","news.json","papers.json"])
print(f"PASS: {len(paths)} HTML pages, {len(root)} sitemap URLs, JS syntax, data integrity.")
