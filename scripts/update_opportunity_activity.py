"""Maintain first-observed daily opportunity counts using the repository snapshots only."""
from pathlib import Path
import datetime as dt
import hashlib
import json
import re
from collections import Counter

ROOT=Path(__file__).resolve().parents[1]
def key(kind,row):
    if kind=="bids" and row.get("no"):
        return "bid:"+re.sub(r"-\d{3}$","",str(row["no"]).strip())
    if row.get("url"):
        return "url:"+str(row["url"]).strip().split("#")[0]
    return "fallback:"+str(row.get("company") or row.get("org") or "").strip()+"|"+str(row.get("title") or "").strip()
def digest(kind,row):
    return hashlib.sha256(key(kind,row).encode()).hexdigest()
def write(path, obj):
    temp=path.with_suffix(".tmp")
    temp.write_text(json.dumps(obj,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    temp.replace(path)
def update(root=ROOT, today=None):
    today=today or dt.datetime.now(dt.timezone(dt.timedelta(hours=9))).date().isoformat()
    base=root/"data/history"; activity=base/"opportunity-activity.json"; keys=base/"opportunity-keys.json"
    if not activity.is_file() or not keys.is_file():
        print("Opportunity baseline missing; skipped.");return False
    hist=json.loads(activity.read_text());seen=json.loads(keys.read_text())
    if not hist.get("days") or hist["days"][-1]["date"]>today:
        print("Opportunity snapshot date invalid; skipped.");return False
    # Read both inputs before any output changes.
    datasets={k:json.loads((root/(k+".json")).read_text()) for k in ("jobs","bids")}
    for k,d in datasets.items():
        if not isinstance(d.get("items"),list) or not all(isinstance(x,dict) and x.get("title") for x in d["items"]):
            raise ValueError(f"Invalid {k} snapshot")
    day=hist["days"][-1] if hist["days"][-1]["date"]==today else {"date":today}
    for k,d in datasets.items():
        known=set(seen[k]);fresh=[]
        for r in d["items"]:
            h=digest(k,r)
            if h not in known:fresh.append(r);known.add(h)
        prev=day.get(k,{})
        c=Counter(prev.get("distribution",{}))
        field="region" if k=="jobs" else "type"
        c.update(str(r.get(field) or "미분류") for r in fresh)
        day[k]={"registered":len(d["items"]),"first_seen":(prev.get("first_seen") or 0)+len(fresh),"updated":d.get("updated"),"distribution":dict(c)}
        seen[k]=sorted(known)
    if hist["days"][-1]["date"]!=today:hist["days"].append(day)
    hist["asof"]=today
    write(activity,hist);write(keys,seen)
    print("Opportunity observation updated",today,day["jobs"]["first_seen"],day["bids"]["first_seen"])
    return True
if __name__=="__main__":update()
