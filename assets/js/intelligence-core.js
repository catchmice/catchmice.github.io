/* CatchMICE: shared, dependency-free data utilities; no personal data is uploaded. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;else root.CMData=api;
})(typeof window==='object'?window:globalThis,function(){
  'use strict';
  const day=86400000;
  const labels={all:'전체',events:'행사',jobs:'채용',bids:'입찰',staff:'스태프',news:'뉴스',papers:'연구'};
  const statusNames={open:'예정·마감 미경과',closed:'종료·마감 경과',unknown:'마감일 미확인'};
  function today(){const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));return [p.year,p.month,p.day].join('-')}
  function validDate(s){return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s}
  function days(s,base=today()){return validDate(s)&&validDate(base)?Math.round((Date.parse(s)-Date.parse(base))/day):null}
  function due(k,r){const s=k==='events'?(r.end||r.start):r.deadline;return validDate(s)?s:validDate(r.active_until)?r.active_until:null}
  function status(k,r,base=today()){const d=days(due(k,r),base);return d===null?'unknown':d>=0?'open':'closed'}
  function count(rows,fn){const m=new Map();for(const r of rows){const key=String((typeof fn==='function'?fn(r):r[fn])||'미분류');m.set(key,(m.get(key)||0)+1)}return [...m].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'ko'))}
  const fmt=n=>Number.isFinite(n)?n.toLocaleString('ko-KR'):'—';
  const pct=(n,d)=>d?Math.round(100*n/d):0;
  function budget(s){const raw=String(s||'').replace(/\(.*\)$/,'').trim().replace(/,/g,'').replace(/\s/g,'');if(/USD|EUR|달러|유로/i.test(raw))return null;const clear=raw.replace(/^(?:배정예산|추정가격|추정|기초금액|사업예산|예산)/,'');const m=clear.match(/^(?:(\d+(?:\.\d+)?)억)?(?:(\d+(?:\.\d+)?)만)?(?:(\d+))?원$/);if(!m||!m.slice(1).some(Boolean))return null;const n=Number(m[1]||0)*1e8+Number(m[2]||0)*1e4+Number(m[3]||0);return Number.isFinite(n)?Math.round(n):null}
  function budgetBand(r){const n=budget(r.budget);return n===null?'금액 미확인':n<5e7?'5천만원 미만':n<1e8?'5천만~1억원 미만':n<3e8?'1억~3억원 미만':n<1e9?'3억~10억원 미만':'10억원 이상'}
  function salaryBand(r){const m=String(r.pay||'').replace(/[,\s]/g,'').match(/^(?:연봉|연)(\d+)만원$/);if(!m)return '고정 연봉 미확인';const n=Number(m[1]);return n<3000?'3천만원 미만':n<4000?'3천만~4천만원 미만':'4천만원 이상'}
  function deadlineBand(k,r,base=today()){const d=days(due(k,r),base);return d===null?'마감일 미확인':d<0?'마감 경과':d===0?'오늘 마감':d<=7?'1~7일':d<=14?'8~14일':d<=30?'15~30일':'31일 이상'}
  function safeUrl(raw){try{const u=new URL(String(raw));return ['https:','http:'].includes(u.protocol)?u.href:null}catch{return null}}
  function csvCell(x){return '"'+String(x??'').replace(/^[=+\-@\t\r]/,"'$&").replaceAll('"','""')+'"'}
  function csv(rows){return '\ufeff'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n')}
  function key(k,r){return k==='bids'?'b:'+String(r.no||r.url||r.title+'|'+r.deadline):'e:'+String(r.title)+'|'+String(r.start)+'|'+String(r.region)}
  function keywords(s){return String(s||'').toLowerCase().split(/[,;\s]+/).filter(Boolean).slice(0,12)}
  function matchBid(r,f,base=today()){
    const d=days(due('bids',r),base);
    if(d===null&&!f.includeUnknown)return null;if(d!==null&&d<0&&!f.includeClosed)return null;
    if(f.horizon&&d!==null&&d>Number(f.horizon))return null;
    if(f.type&&r.type!==f.type)return null;
    if(f.region&&r.region!==f.region&&r.region!=='전국')return null;
    const n=budget(r.budget);
    if(f.minBudget&&(!Number.isFinite(n)||n<Number(f.minBudget)))return null;
    if(f.maxBudget&&(!Number.isFinite(n)||n>Number(f.maxBudget)))return null;
    const q=keywords(f.keyword), hay=[r.title,r.org,r.type,r.region,r.method].join(' ').toLowerCase(), hits=q.filter(t=>hay.includes(t));
    if(q.length&&!hits.length)return null;
    const reasons=[];let score=0;
    if(f.type&&r.type===f.type){reasons.push('용역 분야 일치');score+=3}
    if(f.region){reasons.push(r.region===f.region?'선택 지역 일치':'전국 공고');score+=r.region===f.region?2:1}
    if(hits.length){reasons.push('검색어 '+hits.length+'개 일치');score+=hits.length*3}
    if(f.minBudget||f.maxBudget){reasons.push('표기 금액 범위 일치');score+=1}
    return {row:r,score,reasons,d};
  }
  function load(k,path){const snap=typeof window==='object'&&window.CatchMICE_SNAPSHOT;if(snap&&snap[k])return Promise.resolve(snap[k]);
    return(async()=>{let local=null;const get=async(url)=>{const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),6000);try{const r=await fetch(url,{cache:'no-store',signal:ctl.signal});if(!r.ok)throw Error('HTTP '+r.status);const d=await r.json();if(!Array.isArray(d.items)||!d.items.every(x=>x&&typeof x.title==='string'))throw Error('invalid data');return d}finally{clearTimeout(timer)}};try{local=await get(path)}catch{}
      if(typeof location==='object'&&location.hostname==='catchmice.github.io'){try{const live=await get('https://raw.githubusercontent.com/catchmice/catchmice.github.io/main/'+k+'.json');if(!local||String(live.updated)>=String(local.updated))local=live}catch{}}
      if(!local)throw Error(k+' 불러오기 실패');return local;})();
  }
  return {labels,statusNames,today,validDate,days,due,status,count,fmt,pct,budget,budgetBand,salaryBand,deadlineBand,safeUrl,csv,key,keywords,matchBid,load};
});
