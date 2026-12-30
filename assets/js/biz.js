(function(){
'use strict';
const C=window.CMData,$=id=>document.getElementById(id),A=window.CatchMICEAnalytics,now=C.today();
const F=['type','region','keyword','minBudget','maxBudget','horizon','includeUnknown'];
const defaults={type:'',region:'',keyword:'',minBudget:'',maxBudget:'',horizon:'',includeUnknown:false};
let filter={...defaults},view='bids',data={},fail=new Set(),visibleRows=[],limit=12;
const PROFILE='cm-biz-profile-v1',SAVED='cm-biz-saved-v1';
function read(k,fallback){try{const x=JSON.parse(localStorage.getItem(k));return x??fallback}catch{return fallback}}
function write(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}}
const rawSaved=read(SAVED,[]),saved=new Map((Array.isArray(rawSaved)?rawSaved:[]).filter(r=>r&&typeof r.id==='string'&&r.row&&(r.kind==='bids'||r.kind==='events')).map(r=>[r.id,r]));
function node(tag,txt,cls){const el=document.createElement(tag);if(txt!==undefined)el.textContent=txt;if(cls)el.className=cls;return el}
function add(parent,tag,text,cls){const x=node(tag,text,cls);parent.append(x);return x}
function selectOptions(el,values){const current=el.value;for(const v of [...new Set(values.filter(Boolean))].sort((a,b)=>String(a).localeCompare(b,'ko')))el.append(new Option(v,v));if([...el.options].some(o=>o.value===current))el.value=current}
function setForm(f){for(const id of F){if(id==='includeUnknown')$(id).checked=!!f[id];else $(id).value=[...($(id).options||[])].length&&!Array.from($(id).options).some(x=>x.value===String(f[id]||''))?'':String(f[id]||'')}}
function getForm(){return Object.fromEntries(F.map(id=>[id,id==='includeUnknown'?$(id).checked:$(id).value.trim()]))}
function applyForm(){const f=getForm();if(f.minBudget&&f.maxBudget&&Number(f.minBudget)>Number(f.maxBudget)){$('filterMsg').textContent='최소 금액이 최대 금액보다 클 수 없습니다.';return false}filter=f;limit=12;return true}
function filteredBids(){return (data.bids?.items||[]).map(r=>C.matchBid(r,filter,now)).filter(Boolean).map(x=>({...x,kind:'bids'}))}
function upcoming(){return (data.events?.items||[]).filter(r=>C.status('events',r,now)==='open')}
function filteredEvents(){const q=C.keywords($('eventQuery').value),region=$('eventRegion').value;return upcoming().filter(r=>{const h=[r.title,r.type,r.venue,r.region,r.desc].join(' ').toLowerCase();return (!region||r.region===region)&&(!q.length||q.some(x=>h.includes(x)))}).map(r=>({kind:'events',row:r,d:C.days(r.start,now),score:0,reasons:[]}))}
function deadline(x){return x.kind==='events'?x.row.start:C.due(x.kind,x.row)}
function sorted(rows){const by=$('sort').value;return [...rows].sort((a,b)=>{
  const dateAsc=(String(deadline(a)||'9999').localeCompare(String(deadline(b)||'9999')));
  if(by==='budget')return (C.budget(b.row.budget)??-1)-(C.budget(a.row.budget)??-1)||dateAsc;
  if(by==='recent')return String(b.row.posted||b.row.start||'').localeCompare(String(a.row.posted||a.row.start||''))||dateAsc;
  if(by==='due'||view!=='bids')return dateAsc;
  return b.score-a.score||dateAsc;
})}
function statusLabel(x){const d=x.kind==='events'?C.days(x.row.start,now):C.days(C.due(x.kind,x.row),now);const s=C.status(x.kind,x.row,now);
 if(s==='closed')return '종료·마감';if(s==='unknown')return '마감일 미확인';if(x.kind==='events'&&d<0)return '진행 중';if(d===0)return x.kind==='events'?'오늘 시작':'오늘 마감';return d===null?'일정 미확인':'D-'+d}
function metric(p,label,value){const d=add(p,'div');add(d,'span',label);add(d,'strong',value||'미확인')}
function card(x){const r=x.row,el=node('article',undefined,'op-card'),top=add(el,'div',undefined,'op-top'),tags=add(top,'div',undefined,'op-tags');
 add(tags,'span',r.type||(x.kind==='events'?'행사':'입찰'),'op-pill');add(tags,'span',r.region||'지역 미확인','op-pill dim');
 const s=C.status(x.kind,r,now),d=deadline(x),left=C.days(d,now);add(tags,'span',statusLabel(x),'op-pill '+(s==='closed'?'closed':left!==null&&left>=0&&left<=7?'urgent':'dim'));
 const id=C.key(x.kind,r),book=add(top,'button',saved.has(id)?'★':'☆','bookmark');book.type='button';book.setAttribute('aria-pressed',String(saved.has(id)));book.setAttribute('aria-label',(saved.has(id)?'관심 목록에서 제거: ':'관심 목록에 추가: ')+r.title);book.onclick=()=>{if(saved.has(id))saved.delete(id);else saved.set(id,{id,kind:x.kind,row:r});write(SAVED,[...saved.values()]);render();};
 add(el,'h3',r.title,'op-title');add(el,'p',x.kind==='bids'?(r.org||'공고 기관 미확인'):(r.venue||'장소 미확인'),'op-org');
 const m=add(el,'div',undefined,'op-meta');if(x.kind==='bids'){metric(m,'표기 금액',r.budget);metric(m,'마감일',r.deadline||r.active_until)}else{metric(m,'개최 일정',[r.start,r.end].filter(Boolean).join(' ~ '));metric(m,'출처',r.src)}
 const bottom=add(el,'div',undefined,'op-bottom');if(x.reasons?.length)add(bottom,'span',x.reasons.join(' · '),'op-reason');else add(bottom,'span',x.kind==='bids'?(r.method||'공고 원문 확인'):'참가·관람 조건은 주최사 확인','op-source');
 const url=C.safeUrl(r.url);if(url){const link=add(bottom,'a','원문 보기 ↗','op-link');link.href=url;link.target='_blank';link.rel='noopener noreferrer';link.onclick=()=>A?.event('biz_source_click',{section:x.kind})}
 return el;
}
function savedRows(){return [...saved.values()].map(x=>{const live=(data[x.kind]?.items||[]).find(r=>C.key(x.kind,r)===x.id);return {kind:x.kind,row:live||x.row,score:0,reasons:live?[]:['저장 당시 자료 · 최신 원문 확인']}})}
function render(){
 const bids=filteredBids(),events=filteredEvents();$('tabBids').textContent=fail.has('bids')?'—':C.fmt(bids.length);$('tabEvents').textContent=fail.has('events')?'—':C.fmt(events.length);$('tabSaved').textContent=C.fmt(saved.size);
 document.querySelectorAll('.biz-tabs button').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.view===view)));
 $('eventFilters').hidden=view!=='events';$('profileForm').querySelectorAll('input,select,button').forEach(el=>el.disabled=view!=='bids');$('reset').disabled=view!=='bids';
 $('sort').querySelector('option[value="budget"]').disabled=view!=='bids';$('sort').querySelector('option[value="recent"]').disabled=view!=='bids';$('sort').querySelector('option[value="match"]').disabled=view!=='bids';
 if(view!=='bids'&&$('sort').value!=='due')$('sort').value='due';
 const all=view==='bids'?bids:view==='events'?events:savedRows();visibleRows=sorted(all);
 $('resultTitle').textContent=view==='bids'?'맞춤 입찰공고':view==='events'?'다가오는 전시·행사':'관심 목록';
 const d=data[view];$('resultMeta').textContent=(view==='saved'?'이 브라우저에 저장한 공고와 행사':d?'데이터 갱신 '+(d.updated||'미상'):'데이터 조회 실패')+' · '+C.fmt(all.length)+'건';
 const insight=$('resultInsight');
 if(view==='bids'&&all.length){const urgent=all.filter(x=>x.d!==null&&x.d>=0&&x.d<=7).length;
 insight.textContent=urgent?'선택 조건 중 '+C.fmt(urgent)+'건이 오늘부터 7일 내 마감됩니다. 관심 공고를 저장하고 원문에서 입찰 자격을 확인하세요.':'선택 조건에 맞는 공고를 마감일과 함께 비교하세요. 조건 일치순은 키워드·분야·지역 일치 정도이며 낙찰 가능성이 아닙니다.'}
 else if(view==='events')insight.textContent='공개 등록 일정 중 아직 종료되지 않은 행사입니다. 참가 모집 공고가 있다는 의미는 아닙니다.';
 else if(view==='saved')insight.textContent='저장 항목은 브라우저에 남습니다. 데이터에서 사라진 항목은 저장 당시 내용과 원문 링크로 표시합니다.';
 else insight.textContent='';
 const list=$('results');list.replaceChildren();for(const x of visibleRows.slice(0,limit))list.append(card(x));if(!all.length){const msg=view==='saved'?'관심 공고나 행사의 ☆ 버튼을 눌러 저장해 보세요.':!d?'데이터를 불러오지 못했습니다. 잠시 후 새로고침하거나 포털 목록을 확인하세요.':'조건에 맞는 등록 자료가 없습니다. 검색어 또는 범위를 넓혀 보세요.';add(list,'p',msg,'empty-result')}
 $('more').hidden=limit>=visibleRows.length;$('export').disabled=!visibleRows.length;
}
function change(v){view=v;limit=12;$('sort').value=v==='bids'?'match':'due';render();A?.event('biz_tab_click',{section:v})}
$('profileForm').addEventListener('submit',e=>{e.preventDefault();if(applyForm()){$('filterMsg').textContent='조건을 적용했어요. 원하면 이 브라우저에 기억할 수 있습니다.';change('bids');A?.event('biz_filter_apply',{section:'bids'})}});
$('saveProfile').addEventListener('click',()=>{if(!applyForm())return;$('filterMsg').textContent=write(PROFILE,filter)?'이 브라우저에 조건을 저장했어요.':'이 브라우저에서는 조건을 저장할 수 없습니다.';change('bids')});
$('reset').onclick=()=>{filter={...defaults};setForm(filter);write(PROFILE,defaults);$('filterMsg').textContent='저장 조건을 초기화했어요.';change('bids')};
document.querySelectorAll('.biz-tabs button').forEach(el=>el.onclick=()=>change(el.dataset.view));
$('sort').onchange=()=>{limit=12;render()};$('more').onclick=()=>{limit+=12;render()};$('eventQuery').oninput=()=>{limit=12;render()};$('eventRegion').onchange=()=>{limit=12;render()};
$('export').onclick=()=>{const rows=[['구분','제목','기관/장소','지역','분류','예산(원문)','마감/시작일','종료일','출처','원문 주소'],...visibleRows.map(({kind,row:r})=>[kind==='bids'?'입찰':'행사',r.title,r.org||r.venue,r.region,r.type,r.budget,r.deadline||r.start,r.end,r.src,C.safeUrl(r.url)])];const href=URL.createObjectURL(new Blob([C.csv(rows)],{type:'text/csv;charset=utf-8'})),a=node('a');a.href=href;a.download='CatchMICE-Biz-'+view+'-'+now+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(href),1000);A?.event('biz_export',{section:view,format:'csv'})};
A?.page('/biz/','CatchMICE Biz · 사업기회 레이더');
Promise.all(['bids','events'].map(async k=>{try{data[k]=await C.load(k,'../'+k+'.json')}catch{fail.add(k)}})).then(()=>{
 const b=data.bids?.items||[],e=data.events?.items||[];selectOptions($('type'),b.map(x=>x.type));selectOptions($('region'),b.map(x=>x.region));selectOptions($('eventRegion'),e.map(x=>x.region));
 const remembered=read(PROFILE,defaults);setForm({...defaults,...remembered});filter=getForm();
 $('heroOpen').textContent=data.bids?C.fmt(b.filter(r=>C.status('bids',r,now)==='open').length)+'건':'—';
 $('heroUrgent').textContent=data.bids?C.fmt(b.filter(r=>{const d=C.days(C.due('bids',r),now);return d!==null&&d>=0&&d<=7}).length)+'건':'—';
 $('heroEvents').textContent=data.events?C.fmt(upcoming().length)+'건':'—';
 $('bidUpdate').textContent=data.bids?'갱신 '+data.bids.updated:'조회 실패';$('eventUpdate').textContent=data.events?'갱신 '+data.events.updated:'조회 실패';render();
});
})();
