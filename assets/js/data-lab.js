(() => {
  const $=id=>document.getElementById(id), cfg={
    events:{label:"행사",date:"start",status:true,groups:[["region","지역별 행사"],["type","행사 유형"],["venue","등록 행사장"]]},
    jobs:{label:"채용",date:null,status:true,groups:[["region","지역별 채용"],["career","경력·고용 형태"],["company","등록 채용 기업"]]},
    bids:{label:"입찰",date:"posted",status:true,groups:[["region","공고 지역"],["type","용역 유형"],["org","발주기관"]]},
    staff:{label:"스태프",date:null,status:true,groups:[["region","지역별 모집"],["kind","모집 유형"],["org","모집 기관"]]},
    news:{label:"뉴스",date:"date",groups:[["cat","뉴스 주제"],["source","보도 출처"]]},
    papers:{label:"연구",date:"date",groups:[["topic","연구 주제"],["journal","게재 학술지"]]}
  };
  const a=window.CatchMICEAnalytics;a?.page("/data-lab.html","CatchMICE · 데이터랩");a?.event("datalab_view");
  const now=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date()).reduce((m,x)=>(m[x.type]=x.value,m),{});
  const today=[now.year,now.month,now.day].join("-");
  const data={},elts={};let active="all",history=[],exportRows=[];
  const el=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e};
  const validDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||"")&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
  const status=(k,r)=>{const d=k==="events"?r.end||r.start:r.deadline;const deadline=validDate(d)?d:validDate(r.active_until)?r.active_until:null;return deadline?(deadline>=today?"open":"closed"):"unknown"};
  const statusName={open:"예정·마감 미경과",closed:"종료·마감 경과",unknown:"마감일 미확인"};
  const count=(rows,fn)=>{const m=new Map();for(const r of rows){const k=String((typeof fn==="function"?fn(r):r[fn])||"미분류");m.set(k,(m.get(k)||0)+1)}return [...m].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],"ko"))};
  const download=(blob,name)=>{const u=URL.createObjectURL(blob),link=el("a");link.href=u;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(u),2000)};
  const csvCell=v=>'"'+String(v??"").replace(/^[=+\-@]/,"'$&").replaceAll('"','""')+'"';
  // Numeric bands only; no currency conversion, no cross-basis budget totals.
  function krwBudget(value){
    const text=String(value||"").replaceAll(",","").replace(/\s+/g,"").split("(")[0];
    if(!text||/EUR|USD|달러|유로/i.test(text))return null;
    const clean=text.replace(/^(배정예산|추정|추정가격)/,"");
    const m=clean.match(/^(?:(\d+(?:\.\d+)?)억)?(?:(\d+(?:\.\d+)?)만)?(?:(\d+))?원$/);
    if(!m||!m.slice(1).some(Boolean))return null;
    return Number(m[1]||0)*1e8+Number(m[2]||0)*1e4+Number(m[3]||0);
  }
  const budgetBand=r=>{const n=krwBudget(r.budget);return n===null?"기준·통화 미확인":n<5e7?"5천만원 미만":n<1e8?"5천만~1억원 미만":n<3e8?"1억~3억원 미만":n<1e9?"3억~10억원 미만":"10억원 이상"};
  function salaryBand(r){
    const m=String(r.pay||"").replaceAll(",","").replace(/\s/g,"").match(/^(?:연봉|연)(\d+)만원$/);
    if(!m)return "고정 연봉 미확인";
    const n=Number(m[1]);return n<3000?"3천만원 미만":n<4000?"3천만~4천만원 미만":"4천만원 이상";
  }
  function orgGroup(r){
    const n=String(r.company||"");if(/협회|재단|진흥원|공단|공사|연구원/.test(n))return "협회·재단·공공기관 등(명칭)";
    if(/컨벤션센터|전시장|코엑스|킨텍스|벡스코|엑스코/.test(n))return "전시장·센터 등(명칭)";
    return "기타·미분류";
  }
  function chart(title,groups,total,note="",unit="건"){
    const card=el("article",undefined,"card chart-card"),head=el("div",undefined,"chart-head");head.append(el("h3",title));
    const save=el("button","PNG 저장","action");head.append(save);card.append(head);
    const selected=groups.slice(0,10),max=Math.max(1,...selected.map(g=>g[1])),bars=el("div",undefined,"bars");
    for(const [label,n] of selected){const row=el("div",undefined,"bar-row"),track=el("div",undefined,"bar-track"),fill=el("div",undefined,"bar-fill");fill.style.width=(n/max*100)+"%";track.append(fill);row.append(el("span",label,"bar-label"),track,el("span",n.toLocaleString()+"","bar-val"));row.setAttribute("aria-label",label+" "+n+unit);bars.append(row)}
    if(!selected.length)bars.append(el("p","집계할 자료가 없습니다.","empty"));
    card.append(bars,el("p",note||"상위 10개 표시 · 분모 "+total.toLocaleString()+"건","chart-note"));$("charts").append(card);
    for(const [label,n] of groups)exportRows.push([title,label,n,total]);
    save.disabled=!selected.length;save.onclick=()=>{
      const canvas=document.createElement("canvas");canvas.width=1200;canvas.height=185+selected.length*66;const c=canvas.getContext("2d");c.fillStyle="#fff";c.fillRect(0,0,canvas.width,canvas.height);c.fillStyle="#14243d";c.font="bold 34px sans-serif";c.fillText(title,42,64);c.font="20px sans-serif";c.fillStyle="#596b82";c.fillText("CatchMICE DATA LAB · 등록 자료 집계",42,100);
      selected.forEach(([label,n],i)=>{const y=152+i*66;c.fillStyle="#14243d";c.font="22px sans-serif";const l=label.length>24?label.slice(0,24)+"…":label;c.fillText(l,42,y+23);c.fillStyle="#edf0f6";c.fillRect(390,y,660,35);c.fillStyle="#235bd6";c.fillRect(390,y,660*n/max,35);c.fillStyle="#14243d";c.fillText(String(n),1080,y+23)});
      canvas.toBlob(blob=>{if(blob)download(blob,"CatchMICE-"+title.replaceAll("/","-")+".png")});a?.event("chart_download",{section:active,format:"png"});
    }
  }
  const monthKey=(k,r)=>cfg[k]?.date?String(r[cfg[k].date]||"").slice(0,7):"";
  function rowsFor(k){let r=data[k]?.items||[];return r.filter(x=> (!$("region").value||x.region===$("region").value)&&(!$("month").value||monthKey(k,x)===$("month").value)&&($("rowStatus").value==="all"||status(k,x)===$("rowStatus").value))}
  function choose(k){active=k;const conf=cfg[k];$("region").replaceChildren(new Option("전체",""));$("month").replaceChildren(new Option("전체",""));$("rowStatus").value="all";
    const r=data[k]?.items||[];
    for(const v of [...new Set(r.map(x=>x.region).filter(Boolean))].sort())$("region").add(new Option(v,v));
    for(const v of [...new Set(r.map(x=>monthKey(k,x)).filter(v=>/^\d{4}-\d{2}$/.test(v)))].sort())$("month").add(new Option(v,v));
    $("region").disabled=!r.some(x=>x.region);$("month").disabled=!conf?.date;$("rowStatus").disabled=!conf?.status;
    document.querySelectorAll("#tabs button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.key===k))); render();
  }
  function render(){
    $("charts").replaceChildren();exportRows=[];$("heading").textContent=active==="all"?"산업 종합":cfg[active].label+" 분석";
    if(active==="all"){
      const valid=Object.keys(cfg).filter(k=>data[k]);$("status").textContent=Object.keys(cfg).map(k=>cfg[k].label+" "+(data[k]?.updated||"조회 실패")).join(" · ");
      $("insight").textContent=valid.length+"개 분야의 현재 등록 자료입니다. 종료·마감 여부는 분야별 탭에서 구분할 수 있습니다.";
      chart("분야별 등록 자료",valid.map(k=>[cfg[k].label,data[k].items.length]),valid.reduce((s,k)=>s+data[k].items.length,0));
      for(const k of ["events","jobs","bids","staff"])if(data[k])chart(cfg[k].label+" 현재 상태",count(data[k].items,r=>statusName[status(k,r)]),data[k].items.length);
      const h=history.map(x=>[x.date,x.counts?.events??0]);if(h.length>=2)chart("행사 등록 건수 스냅샷",h,0,"날짜별 누적 등록 건수 · 신규 행사 수나 성장률 아님");
      else chart("등록 자료 기록",[],0,"스냅샷이 2일 이상 쌓이면 일자별 비교를 표시합니다.");
      return;
    }
    const conf=cfg[active],d=data[active],rows=rowsFor(active);if(!d){$("status").textContent="조회 실패";$("insight").textContent="자료를 불러오지 못했습니다.";return}
    $("status").textContent="갱신 "+(d.updated||"미상")+" · 선택 "+rows.length+" / "+d.items.length+"건";
    if(conf.status){const groups=count(rows,r=>statusName[status(active,r)]);$("insight").textContent=groups.map(([x,n])=>x+" "+n+"건").join(" · ")||"선택 범위 자료가 없습니다.";chart("현재 상태",groups,rows.length)}
    else{$("insight").textContent="선택 범위 "+rows.length+"건 · 등록 자료의 분포이며 전국 통계가 아닙니다."}
    for(const [key,title] of conf.groups)chart(title,count(rows,key),rows.length);
    if(active==="jobs"){
      chart("신입 지원 표시",count(rows,r=>r.newbie===true?"신입 가능":r.newbie===false?"신입 표시 없음":"미분류"),rows.length);
      chart("정규직 표기",count(rows,r=>!r.career?"미분류":/정규직/.test(r.career)?"정규직 포함":"정규직 표시 없음"),rows.length,"공고 텍스트에 정규직이 포함된 건수이며 전용 정규직 공고 비중은 아닙니다.");
      chart("급여 공개 방식",count(rows,r=>!r.pay?"미분류":/\d/.test(r.pay)?"수치 명시":/협의|면접|회사내규/.test(r.pay)?"협의·미확정":"기타 표기"),rows.length,"수치 명시 여부만 집계, 월급과 연봉을 혼합하지 않음.");
      chart("고정 연봉 구간",count(rows,salaryBand),rows.length,"연봉·연 표기와 단일 금액만 집계. 범위·월급·협의 및 단위 불명은 미확인.");
      chart("기관 명칭별 분류",count(rows,orgGroup),rows.length,"기관명 키워드 기반 참고 분류이며 공식 기관 유형을 뜻하지 않습니다.");
    }
    if(active==="bids"){chart("입찰 금액 표기 구간",count(rows,budgetBand),rows.length,"원화로 명확히 파싱 가능한 첫 표기 금액의 분포입니다. 배정예산·추정가격 등 기준이 달라 총액은 산정하지 않습니다.");chart("입찰 금액 기준",count(rows,r=>/배정예산/.test(r.budget||"")?"배정예산":/^추정/.test(r.budget||"")?"추정가격":r.budget?"기준 별도 미표기":"미분류"),rows.length);}
    if(conf.date){const g=count(rows.filter(r=>/^\d{4}-\d{2}$/.test(monthKey(active,r))),r=>monthKey(active,r)).sort((a,b)=>a[0].localeCompare(b[0]));chart("월별 날짜 분포",g,rows.length,"날짜 필드 기준이며 수집 시계열·성장률 아님.");}
  }
  for(const k of ["all",...Object.keys(cfg)]){const b=el("button",k==="all"?"산업 종합":cfg[k].label);b.dataset.key=k;b.onclick=()=>{choose(k);a?.event("datalab_tab_click",{section:k})};$("tabs").append(b)}
  for(const id of ["rowStatus","region","month"])$(id).addEventListener("change",()=>{render();a?.event("datalab_filter",{section:active,filter:id})});
  $("export").onclick=()=>{const text=[["분석","분류","건수","분모"],...exportRows].map(r=>r.map(csvCell).join(",")).join("\r\n");download(new Blob(["\ufeff"+text],{type:"text/csv;charset=utf-8"}),"CatchMICE-"+active+"-집계.csv");a?.event("chart_download",{section:active,format:"csv"})};
  const venues=[["코엑스",37.512,127.059],["킨텍스",37.668,126.745],["벡스코",35.169,129.136],["엑스코",35.907,128.612],["대전컨벤션센터",36.375,127.392],["송도컨벤시아",37.389,126.645],["김대중컨벤션센터",35.147,126.84],["제주국제컨벤션센터",33.241,126.425]];
  for(const [name,lat,lon] of venues){const link=el("a",name+" · 지도 보기");link.href="https://map.naver.com/p/search/"+encodeURIComponent(name);link.target="_blank";link.rel="noopener noreferrer";$("venues").append(link)}
  if(window.L){const map=L.map("map",{scrollWheelZoom:false}).setView([36,127.7],7);L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{attribution:"© OpenStreetMap contributors",maxZoom:19}).addTo(map);for(const [n,lat,lon] of venues)L.marker([lat,lon]).addTo(map).bindPopup(n)}else {$("map").textContent="지도 라이브러리를 불러오지 못했습니다. 오른쪽 시설 링크를 이용하세요.";$("map").style.padding="18px"}
  Promise.all([...Object.keys(cfg).map(async k=>{try{const r=await fetch(k+".json",{cache:"no-store"});if(!r.ok)throw Error();const d=await r.json();if(!Array.isArray(d.items))throw Error();data[k]=d;if(location.hostname==="catchmice.github.io"){try{const f=await fetch("https://raw.githubusercontent.com/catchmice/catchmice.github.io/main/"+k+".json",{cache:"no-store",signal:AbortSignal.timeout(5000)});if(f.ok){const live=await f.json();if(Array.isArray(live.items)&&live.updated>=d.updated&&live.items.every(x=>x&&typeof x.title==="string"))data[k]=live}}catch{}}}catch{}}), (async()=>{try{const r=await fetch("data/history/index.json");if(r.ok)history=await r.json()}catch{}})()]).then(()=>{
    $("asof").textContent="조회 기준 "+today+" · 각 분야 갱신일 별도 표시";
    for(const k of Object.keys(cfg)){const d=data[k],box=el("div",undefined,"card kpi");box.append(el("small",cfg[k].label+" 등록"),el("strong",d?d.items.length.toLocaleString():"—"),el("span",d?d.updated||"갱신 미상":"조회 실패","kpi-note"));$("kpis").append(box)}
    choose("all");
  });
})();
