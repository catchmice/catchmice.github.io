(function(){
'use strict';
const C=window.CMData,$=id=>document.getElementById(id);if(!C||!$('decisionOutput'))return;
const now=C.today(),N=C.fmt;let data={},persona='career',activity=null;
const prefs={career:{region:'',criteria:'entry'},sales:{region:'',type:'',horizon:'ready'},event:{region:'',keyword:'',horizon:'90'}};
function el(t,txt,cls){const a=document.createElement(t);if(txt!==undefined)a.textContent=txt;if(cls)a.className=cls;return a}
function add(p,t,txt,cls){const a=el(t,txt,cls);p.append(a);return a}
function dayOffset(d,offset){if(!C.validDate(d))return '';return new Date(Date.parse(d)+offset*86400000).toISOString().slice(0,10)}
function weekCompare(input){
 const byDate=new Map((input?.days||[]).filter(x=>C.validDate(x.date)).map(x=>[x.date,x])),end=input?.asof;
 if(!C.validDate(end)||end>now)return null;
 const dates=Array.from({length:14},(_,i)=>dayOffset(end,i-13)),rows=dates.map(d=>byDate.get(d));
 if(rows.some(x=>!x||['jobs','bids'].some(k=>!Number.isInteger(x[k]?.first_seen)||x[k].first_seen<0)))return null;
 const agg=(rs,k)=>({total:rs.reduce((n,r)=>n+r[k].first_seen,0),dist:rs.reduce((p,r)=>{for(const [n,v] of Object.entries(r[k].distribution||{}))p[n]=(p[n]||0)+v;return p},{})});
 const result={older:dates[0]+' ~ '+dates[6],recent:dates[7]+' ~ '+dates[13],end,comparison:{}};
 for(const k of ['jobs','bids'])result.comparison[k]={older:agg(rows.slice(0,7),k),recent:agg(rows.slice(7),k)};
 return result;
}
function mover(a,b){return [...new Set([...Object.keys(a),...Object.keys(b)])].map(k=>[k,a[k]||0,b[k]||0]).sort((x,y)=>(y[2]-y[1])-(x[2]-x[1])||y[2]-x[2])[0]||null}
function bar(parent,label,count,max,current){const row=add(parent,'div',undefined,'brief-bar-row');add(row,'span',label);const tr=add(row,'div',undefined,'brief-track'),f=add(tr,'div',undefined,'brief-fill'+(current?' current':''));f.style.width=(100*count/max)+'%';add(row,'strong',N(count))}
function renderWeek(){
 const target=$('weeklyBrief');target.replaceChildren();const comp=weekCompare(activity);
 if(!comp){add(target,'p','연속 14일의 비교 가능한 관측 기록이 쌓이면 7일 단위로 변화를 제공합니다. 아래 메뉴에서 현재 기회를 탐색할 수 있습니다.','decision-empty');$('decisionPeriod').textContent='비교 기록 부족';return}
 $('decisionPeriod').textContent=comp.recent+' (최근 7일)';
 for(const k of ['jobs','bids']){
  const {older,recent}=comp.comparison[k],diff=recent.total-older.total,delta=diff===0?'변화 없음':(diff>0?'+':'−')+N(Math.abs(diff))+'건';
  const card=add(target,'article',undefined,'brief-card');add(card,'span',k==='jobs'?'채용 공고 · 첫 관측':'입찰공고 · 첫 관측','signal-label');add(card,'h3',k==='jobs'?(diff<0?'최근 포착 채용 감소':diff>0?'최근 포착 채용 증가':'채용 포착 건수 유지'):(diff>0?'최근 포착 입찰 증가':diff<0?'최근 포착 입찰 감소':'입찰 포착 건수 유지'));
  const n=add(card,'div',undefined,'brief-numbers');add(n,'strong',N(recent.total)+'건');add(n,'span','직전 7일 '+N(older.total)+'건');add(n,'span',delta,'signal-tag');
  const bars=add(card,'div',undefined,'brief-bars'),mx=Math.max(1,older.total,recent.total);bar(bars,'직전 7일',older.total,mx,false);bar(bars,'최근 7일',recent.total,mx,true);
  const top=Object.entries(recent.dist).filter(x=>x[0]!=='미분류').sort((a,b)=>b[1]-a[1])[0],m=mover(older.dist,recent.dist);
  if(k==='jobs'){
   add(card,'p',top?'최근 처음 확인된 채용 중 '+top[0]+' '+N(top[1])+'건('+C.pct(top[1],recent.total)+'%)이 가장 많았습니다.':'최근 구분 가능한 지역 자료가 없습니다.');
   add(card,'p',diff<0?'수집된 새 공고가 줄어든 만큼 기존 마감 임박 공고도 함께 확인하고, 다른 채용 원문을 병행해 보세요.':'등록 흐름을 참고하되, 실제 지원할 수 있는 공고는 현재 목록에서 확인하세요.','brief-action');
  }else{
   add(card,'p',m&&m[2]>m[1]?m[0]+' 용역이 '+N(m[1])+'건 → '+N(m[2])+'건으로 가장 크게 늘었습니다.':top?'최근 가장 많이 포착된 분야는 '+top[0]+'입니다.':'최근 분야 정보가 부족합니다.');
   add(card,'p','증가한 분야를 담당하는 기업이라면 현재 마감일과 자격 조건을 확인해 제안 준비 일정을 잡아 보세요.','brief-action');
  }
 }
 $('activityMethod').textContent='직전 '+comp.older+' / 최근 '+comp.recent+' · '+activity.baseline+'을 기준으로 각 일별 스냅샷에 처음 나타난 원문 URL(입찰은 공고번호 우선)을 중복 제거했습니다. 새로 게시된 전체 공고가 아니며, 수집량·수집범위와 당일 갱신 시점의 영향을 받습니다. 기록은 '+comp.end+' 기준입니다.';
}
function options(rows,key,all){return [[ '',all],...C.count(rows,key).filter(x=>x[0]!=='미분류').map(x=>[x[0],x[0]])]}
function select(p,label,id,opts,value){const lab=add(p,'label',label),x=add(lab,'select');x.id='decision-'+id;for(const [v,t] of opts)x.add(new Option(t,v));x.value=value;if(!Array.from(x.options).some(o=>o.value===value))x.value='';x.onchange=()=>{prefs[persona][id]=x.value;renderDecision()};return x}
function input(p,label,id,value){const l=add(p,'label',label),x=add(l,'input');x.type='search';x.maxLength=100;x.placeholder='예: 의료, AI, 건설';x.value=value;x.oninput=()=>{prefs[persona][id]=x.value;renderOutput()};return x}
function renderDecision(){
 const ctrl=$('decisionControls');ctrl.replaceChildren();document.querySelectorAll('#decisionPersonas button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.persona===persona)));
 if(persona==='career'){
  const rows=data.jobs?.items||[];select(ctrl,'지원 형태','criteria',[['entry','신입 가능 · 정규직 포함'],['regular','정규직 포함'],['all','모든 공고']],prefs.career.criteria);select(ctrl,'지역','region',options(rows,'region','전국(모든 지역)'),prefs.career.region);
 }else if(persona==='sales'){
  const rows=data.bids?.items||[];select(ctrl,'용역 분야','type',options(rows,'type','전체 분야'),prefs.sales.type);select(ctrl,'지역','region',options(rows,'region','전체 지역'),prefs.sales.region);select(ctrl,'준비 가능 기간','horizon',[['ready','8일 이상 남음'],['urgent','7일 이내 마감'],['all','마감 미경과 전체']],prefs.sales.horizon);
 }else{
  const rows=data.events?.items||[];select(ctrl,'개최 지역','region',options(rows,'region','전체 지역'),prefs.event.region);select(ctrl,'기간','horizon',[['30','30일 이내'],['90','90일 이내'],['365','1년 이내']],prefs.event.horizon);input(ctrl,'관심 산업','keyword',prefs.event.keyword);
 }
 renderOutput();
}
function keyDate(k,r){return k==='events'?r.start:C.due(k,r)}
function daysLeft(k,r){return C.days(keyDate(k,r),now)}
function upcoming(k,rows){return rows.filter(r=>C.status(k,r,now)==='open')}
function dueSort(k,rows){return [...rows].sort((a,b)=>(keyDate(k,a)||'9999').localeCompare(keyDate(k,b)||'9999'))}
function answer(p,label,value,message,action){const x=add(p,'div',undefined,'decision-answer'),m=add(x,'div',undefined,'decision-main-metric');add(m,'span',label);add(m,'strong',value);add(m,'p',message);const a=add(x,'div',undefined,'decision-next');add(a,'h3','다음 행동');add(a,'p',action);}
function list(p,k,rows,title){
 const list=add(p,'div',undefined,'decision-list'),head=add(list,'div',undefined,'decision-list-title');add(head,'h3',title);add(head,'small',rows.length?'최대 5건 · 일정순':'0건');
 if(!rows.length){add(list,'p','조건에 맞는 기회가 없습니다. 지역, 분야 또는 기간 범위를 넓혀 보세요.','decision-empty');return}
 for(const r of dueSort(k,rows).slice(0,5)){const item=add(list,'article',undefined,'decision-row'),left=add(item,'div');const d=daysLeft(k,r),label=d===null?'날짜 미확인':d===0?(k==='events'?'오늘 시작':'오늘 마감'):d<0?'진행 중':'D-'+d;add(left,'span',label+' · '+(keyDate(k,r)||'원문 확인'),'deadline');add(left,'h4',r.title);
  const meta=k==='jobs'?[r.company,r.region,r.career,r.pay]:k==='bids'?[r.org,r.region,r.type,r.budget]:[r.venue,r.region,r.type];add(left,'p',meta.filter(Boolean).join(' · '));
  const u=C.safeUrl(r.url);if(u){const a=add(item,'a','원문 ↗');a.href=u;a.target='_blank';a.rel='noopener noreferrer'}
 }
}
function renderOutput(){
 const p=$('decisionOutput');p.replaceChildren();
 if(persona==='career'){
  if(!data.jobs){add(p,'p','채용 자료를 불러오지 못했습니다.','decision-empty');return}
  const f=prefs.career,all=data.jobs.items,match=all.filter(r=>(!f.region||r.region===f.region)&&(f.criteria==='all'||(/정규직/.test(r.career||'')&&(f.criteria==='regular'||r.newbie===true)))).filter(r=>C.status('jobs',r,now)!=='closed'),known=upcoming('jobs',match),unknown=match.length-known.length,soon=known.filter(r=>daysLeft('jobs',r)<=7),later=known.length-soon.length;
  const top=C.count(match,'region').find(x=>x[0]!=='미분류');const strength=top&&!f.region?' 가장 많이 등록된 지역은 '+top[0]+' '+N(top[1])+'건입니다.':'';
  answer(p,'조건에 맞는 마감일 확인 채용',N(known.length)+'건',N(match.length)+'건이 검색 조건에 맞고 종료되지 않았거나 마감일이 미확인입니다. 그중 '+N(unknown)+'건은 마감일 미확인입니다.'+strength,soon.length?'7일 이내 마감 '+N(soon.length)+'건을 먼저 검토하고, 그 이후 '+N(later)+'건은 상대적으로 여유 있는 일정으로 나눠 준비하세요. 표시된 고용 형태와 신입 지원 자격은 원문에서 재확인하세요.':'마감 임박 공고가 없습니다. 지역을 넓히거나 마감일 미확인 공고의 현재 상태를 원문에서 확인해 보세요.');
  list(p,'jobs',soon.length?soon:known,soon.length?'이번 주 먼저 확인할 공고':'마감일이 확인된 공고');if(unknown)add(p,'p','마감일 미확인 '+N(unknown)+'건은 현재 지원 가능 여부를 확인할 수 없어 위 우선순위에서 제외했어요.','decision-caution');
 }else if(persona==='sales'){
  if(!data.bids){add(p,'p','입찰 자료를 불러오지 못했습니다.','decision-empty');return}
  const f=prefs.sales,all=upcoming('bids',data.bids.items).filter(r=>(!f.type||r.type===f.type)&&(!f.region||r.region===f.region||r.region==='전국')),soon=all.filter(r=>daysLeft('bids',r)<=7),ready=all.filter(r=>daysLeft('bids',r)>=8),chosen=f.horizon==='ready'?ready:f.horizon==='urgent'?soon:all,unknown=data.bids.items.filter(r=>C.status('bids',r,now)==='unknown').length;
  const top=C.count(all,'type')[0];
  answer(p,'선택 조건의 '+(f.horizon==='ready'?'8일 이상 남은':f.horizon==='urgent'?'7일 이내 마감':'마감 미경과')+' 입찰',N(chosen.length)+'건','선택 분야·지역의 마감일 미경과 공고 '+N(all.length)+'건 중 7일 내 '+N(soon.length)+'건, 8일 이상 '+N(ready.length)+'건입니다.'+(top?' 가장 많은 분야는 '+top[0]+' '+N(top[1])+'건입니다.':''),f.horizon==='ready'?'제안서 검토에 상대적으로 시간이 남은 공고부터 자격, 예산 기준, 현장설명과 제출 기한을 확인하세요. 7일 내 마감도 여력이 있다면 따로 검토할 수 있습니다.':'마감이 빠른 공고부터 자격과 제출 서류를 확인하세요. 남은 기간이 짧으면 준비 범위를 조정하고 8일 이상 공고와 비교하세요.');
  list(p,'bids',chosen,'현재 확인할 입찰');add(p,'p','지역 선택 시 해당 지역과 ‘전국’ 표기 공고를 함께 보여줍니다. 금액은 원문 표기이며 낙찰 가능성을 예측하지 않습니다. 마감일 미확인 전체 '+N(unknown)+'건은 제외합니다.','decision-caution');
 }else{
  if(!data.events){add(p,'p','행사 자료를 불러오지 못했습니다.','decision-empty');return}
  const f=prefs.event,q=C.keywords(f.keyword),all=data.events.items.filter(r=>{const d=C.days(r.start,now);return d!==null&&d>=0&&d<=Number(f.horizon)}),rows=all.filter(r=>(!f.region||r.region===f.region)&&(!q.length||q.some(x=>[r.title,r.type,r.desc,r.venue].join(' ').toLowerCase().includes(x))));
  const top=C.count(rows,'region')[0],coex=all.filter(r=>String(r.venue||'').includes('코엑스')).length;
  answer(p,'선택 조건의 '+f.horizon+'일 내 시작 행사',N(rows.length)+'건','등록된 '+f.horizon+'일 내 시작 행사 '+N(all.length)+'건 중 검색 조건과 일치합니다.'+(top?' 해당 목록에서 '+top[0]+' '+N(top[1])+'건으로 가장 많습니다.':''),'관심 행사 일정을 확인하고 주최사 홈페이지에서 참가 모집 여부, 출품 조건, 규모와 비용을 비교하세요. 실제 참가가 필요한 경우 일정만으로 판단하지 마세요.');
  list(p,'events',rows,'참가 검토할 행사');add(p,'p','수집 범위에 주의: 해당 기간 전체 등록 일정 '+N(all.length)+'건 중 코엑스 표기 행사는 '+N(coex)+'건입니다. 타 전시장과 지역의 실제 일정이 빠져 있을 수 있으므로 이 수치를 전국 개최시장 비중으로 해석하면 안 됩니다.','decision-caution');
 }
}
function init(){if(!window.CatchMICE_LAB_DATA)return;data=window.CatchMICE_LAB_DATA.data||{};renderDecision()}
document.querySelectorAll('#decisionPersonas button').forEach(b=>b.onclick=()=>{persona=b.dataset.persona;renderDecision()});
window.addEventListener('cm:lab-data',init);init();
(async()=>{try{activity=window.CatchMICE_SNAPSHOT?.activity;if(!activity){const r=await fetch('data/history/opportunity-activity.json',{cache:'no-store'});if(r.ok)activity=await r.json()}}catch{}renderWeek()})();
})();
