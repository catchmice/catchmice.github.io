(function(){
'use strict';
const C=window.CMData,$=id=>document.getElementById(id),A=window.CatchMICEAnalytics,now=C.today();
const keys=['events','jobs','bids','staff','news','papers'],data={},charts=[],palette=['#235bd6','#198b83','#e2a249','#8598b8','#694ac0','#aec5f5','#dce5f1'];
const cfg={events:{date:'start',status:true,groups:[['region','개최 지역'],['type','행사 유형'],['venue','행사장']]},jobs:{status:true,groups:[['region','채용 지역'],['company','채용 기업']]},bids:{date:'posted',status:true,groups:[['type','용역 분야'],['region','발주 지역'],['org','발주기관']]},staff:{status:true,groups:[['region','모집 지역'],['kind','모집 유형'],['org','모집기관']]},news:{date:'date',groups:[['cat','보도 주제'],['source','보도 출처']]},papers:{date:'date',groups:[['topic','연구 주제'],['journal','학술지']]}};
let active='all',history=[],exportRows=[];
const by=(rows,fn)=>C.count(rows,fn),N=C.fmt,P=C.pct;
function node(tag,txt,cls){const x=document.createElement(tag);if(txt!==undefined)x.textContent=txt;if(cls)x.className=cls;return x}
function add(p,tag,t,cls){const x=node(tag,t,cls);p.append(x);return x}
function openRows(k,rows){return rows.filter(r=>C.status(k,r,now)==='open')}
function urgent(k,rows){return rows.filter(r=>{const d=C.days(C.due(k,r),now);return d!==null&&d>=0&&d<=7})}
function dateKey(k,r){return cfg[k].date?String(r[cfg[k].date]||'').slice(0,7):''}
function monthSeries(k,rows){return by(rows.filter(r=>/^\d{4}-(0[1-9]|1[0-2])$/.test(dateKey(k,r))),r=>dateKey(k,r)).sort((a,b)=>a[0].localeCompare(b[0]))}
function monthLabel(k){return {events:'개최 시작월',bids:'공고 게시월',news:'기사 게시월',papers:'연구 발행월'}[k]||'월'}
function top(rows,field){return by(rows,field).find(x=>x[0]!=='미분류')||null}
function filtered(k){const d=data[k]?.items||[];return d.filter(r=>(!$('region').value||r.region===$('region').value)&&(!$('month').value||dateKey(k,r)===$('month').value)&&($('rowStatus').value==='all'||C.status(k,r,now)===$('rowStatus').value))}
function rangeLabel(){return $('rowStatus').selectedOptions[0]?.textContent+', '+$('region').selectedOptions[0]?.textContent+', '+$('month').selectedOptions[0]?.textContent}
function statuses(k,rows){return ['open','closed','unknown'].map(s=>[C.statusNames[s],rows.filter(r=>C.status(k,r,now)===s).length]).filter(x=>x[1]>0)}
function dueGroups(k,rows){const counts=new Map(by(rows,r=>C.deadlineBand(k,r,now)));return ['오늘 마감','1~7일','8~14일','15~30일','31일 이상','마감 경과','마감일 미확인'].map(x=>[x,counts.get(x)||0]).filter(x=>x[1]>0)}
function insight(label,value,body,href,primary=false){const x=node('article',undefined,'insight-card'+(primary?' primary':''));add(x,'span',label,'insight-label');add(x,'strong',value);add(x,'p',body);if(href){const l=add(x,'a','관련 정보 보기 ↗');l.href=href}return x}
function displayOverviewInsights(){
 const out=$('insights');out.replaceChildren();$('insightTitle').textContent='핵심 인사이트';$('insightScope').textContent='전체 등록 자료 · '+now;
 const b=data.bids?.items,j=data.jobs?.items,e=data.events?.items;
 if(b){const keep=openRows('bids',b),u=urgent('bids',b).length;out.append(insight('7일 내 입찰 마감',N(u)+'건','마감일 미경과 '+N(keep.length)+'건 중 '+P(u,keep.length)+'%가 7일 내 마감 예정입니다. 자격과 제출 기한은 원문에서 확인하세요.','./biz/',true))}else out.append(insight('입찰 자료','조회 실패','현재 입찰 데이터를 불러오지 못했습니다.', './biz/',true));
 if(j){const t=top(j,'region');out.append(insight('채용 지역 집중도',t?t[0]+' '+P(t[1],j.length)+'%':'—',t?N(j.length)+'건 중 '+N(t[1])+'건이 '+t[0]+' 지역에 등록됐습니다. 실제 전체 채용시장의 비중은 아닙니다.':'지역 자료가 없습니다.','./jobs/'))}else out.append(insight('채용 자료','조회 실패','현재 채용 데이터를 불러오지 못했습니다.','./jobs/'));
 if(e){const next=e.filter(r=>{const d=C.days(r.start,now);return d!==null&&d>=0&&d<=90}),t=top(next,'region');out.append(insight('90일 내 시작 행사',N(next.length)+'건',t?'등록된 향후 90일 시작 행사 중 '+t[0]+' '+N(t[1])+'건이 가장 많습니다. 개최 일정과 참가 모집은 별개입니다.':'등록 자료 중 향후 90일 시작 행사입니다.','./calendar/'))}else out.append(insight('행사 자료','조회 실패','현재 행사 데이터를 불러오지 못했습니다.','./calendar/'));
}
function displayInsights(k,rows){
 const out=$('insights');out.replaceChildren();$('insightTitle').textContent=C.labels[k]+' 핵심 인사이트';$('insightScope').textContent=rangeLabel();
 if(!data[k]){out.append(insight('조회 실패','—','데이터를 불러오지 못했습니다.',null,true));return}
 if(!rows.length){out.append(insight('선택 조건','0건','검색 범위 또는 지역·월 필터를 변경해 보세요.',null,true));return}
 const total=rows.length,rate=(label,field,href,description)=>{const t=top(rows,field);return insight(label,t?t[0]+' '+P(t[1],total)+'%':'—',t?N(t[1])+' / '+N(total)+'건 · '+description:'분류 정보가 없습니다.',href)};
 if(k==='jobs'){
  const n=rows.filter(r=>r.newbie===true).length,full=rows.filter(r=>r.career&&/정규직/.test(r.career)).length;
  out.append(insight('신입 지원 가능 표기',P(n,total)+'%',N(total)+'건 중 '+N(n)+'건이 신입 가능으로 표시됐습니다. 개별 지원 조건은 원문 확인이 필요합니다.','./jobs/',true),rate('지역 집중도','region','./jobs/','등록 채용공고 기준'),insight('정규직 포함 공고',P(full,total)+'%',N(full)+'건에서 정규직이 표기됩니다. 복수 고용형태가 포함될 수 있습니다.','./jobs/'));
 }else if(k==='bids'){
  const u=urgent(k,rows).length,amount=rows.filter(r=>C.budget(r.budget)!==null),t=top(amount,r=>C.budgetBand(r));
  out.append(insight('7일 내 마감',N(u)+'건','선택한 '+N(total)+'건 중 마감일이 오늘부터 7일 이내인 입찰 수입니다.','./biz/',true),rate('주요 용역 분야','type','./biz/','입찰 등록 건수 기준'),insight('가장 많은 금액 구간',t?t[0]:'—',t?N(amount.length)+'건의 파싱 가능한 표기 금액 중 '+N(t[1])+'건입니다. 금액 기준은 서로 다릅니다.':'금액을 명확히 파싱할 수 있는 공고가 없습니다.','./biz/'));
 }else if(k==='events'){
  const live=openRows(k,rows),next=rows.filter(r=>{const d=C.days(r.start,now);return d!==null&&d>=0&&d<=90});
  out.append(insight('예정·진행 행사',N(live.length)+'건','선택한 '+N(total)+'건 중 종료일이 지나지 않은 행사입니다.','./calendar/',true),rate('주요 개최 지역','region','./calendar/','선택 등록 일정 기준'),insight('90일 내 시작',N(next.length)+'건','오늘부터 90일 이내에 시작하는 등록 행사입니다. 참가 신청 가능 여부는 주최사에 확인하세요.','./biz/'));
 }else if(k==='staff'){
  const n=urgent(k,rows).length;out.append(insight('7일 내 모집 마감',N(n)+'건','마감일이 확인된 정보로 계산했습니다.','./staff/',true),rate('주요 모집 유형','kind','./staff/','모집 등록 기준'),rate('모집 집중 지역','region','./staff/','모집 등록 기준'));
 }else if(k==='news'||k==='papers'){
  const field=k==='news'?'cat':'topic',t=top(rows,field),dateValid=rows.filter(r=>/^\d{4}-\d{2}/.test(String(r.date||''))).length;
  out.append(insight(k==='news'?'가장 많이 다룬 주제':'주요 연구 주제',t?t[0]:'—',t?N(t[1])+' / '+N(total)+'건 ('+P(t[1],total)+'%) · CatchMICE 수집 범위에서의 비중입니다.':'주제 분류가 없습니다.',k==='news'?'./news/':'./papers/',true),insight('등록 자료',N(total)+'건','현재 선택한 '+C.labels[k]+' 목록의 수이며 전체 발행량이 아닙니다.',k==='news'?'./news/':'./papers/'),insight('날짜 확인 자료',P(dateValid,total)+'%',N(dateValid)+'건에 연·월 날짜가 표기되어 있습니다.',null));
 }
}
function download(blob,name){const a=node('a');const href=URL.createObjectURL(blob);a.href=href;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(href),1000)}
function pngFallback(title,rows){const canvas=node('canvas'),height=130+Math.max(1,rows.length)*50;canvas.width=1100;canvas.height=height;const c=canvas.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,1100,height);c.font='bold 30px sans-serif';c.fillStyle='#14243d';c.fillText(title,30,48);c.font='18px sans-serif';c.fillStyle='#50647d';c.fillText('CatchMICE · 등록 자료 집계',30,80);const max=Math.max(1,...rows.map(x=>x[1]));rows.forEach(([label,n],i)=>{const y=105+i*50;c.font='19px sans-serif';c.fillStyle='#14243d';c.fillText(label.length>24?label.slice(0,24)+'…':label,30,y+27);c.fillStyle='#edf2f8';c.fillRect(402,y,575,30);c.fillStyle='#235bd6';c.fillRect(402,y,575*n/max,30);c.fillStyle='#14243d';c.fillText(N(n),990,y+25)});canvas.toBlob(blob=>blob&&download(blob,'CatchMICE-'+title.replaceAll('/','-')+'.png'))}
function makeTable(p,rows){const details=add(p,'details',undefined,'chart-table');add(details,'summary','수치표 보기');const table=add(details,'table');const header=add(add(table,'thead'),'tr');add(header,'th','분류');add(header,'th','건수');const body=add(table,'tbody');for(const [k,n] of rows){const tr=add(body,'tr');add(tr,'td',k);add(tr,'td',N(n))}}
function fallback(p,rows){if(!rows.length){add(p,'div','집계할 자료가 없습니다.','chart-empty');return}const b=add(p,'div',undefined,'fallback-bars'),max=Math.max(1,...rows.map(x=>x[1]));for(const [name,n] of rows){const r=add(b,'div',undefined,'fallback-row');add(r,'span',name);const track=add(r,'div',undefined,'fallback-track'),fill=add(track,'div',undefined,'fallback-fill');fill.style.width=(n/max*100)+'%';add(r,'b',N(n))}}
function chart(title,groups,total,note='',type='bar',wide=false,limit=9){
 const all=groups.filter(x=>Number.isFinite(x[1])),selected=all.slice(0,limit),panel=add($('charts'),'article',undefined,'chart-v2'+(wide?' wide':'')),head=add(panel,'div',undefined,'chart-title');add(head,'h3',title);const save=add(head,'button','PNG');save.type='button';save.disabled=!selected.length;
 add(panel,'p',note||(all.length>limit?'상위 '+limit+'개 표시':'등록 자료 분포')+' · 분모 '+N(total)+'건','chart-subtitle');
 const area=add(panel,'div',undefined,'chart-area');let c=null;
 if(!selected.length)fallback(area,selected);
 else if(window.echarts){try{
  const host=add(area,'div',undefined,'chart-host');host.style.height=(type==='donut'?240:Math.max(190,selected.length*29+54))+'px';c=window.echarts.init(host);
  const common={animation:false,color:palette,textStyle:{fontFamily:'Pretendard, Noto Sans KR, sans-serif'},aria:{enabled:true},tooltip:{trigger:type==='donut'?'item':'axis',confine:true}};
  if(type==='donut'){
   c.setOption({...common,legend:{orient:'horizontal',bottom:0,left:'center',textStyle:{fontSize:11,color:'#50647d'}},series:[{type:'pie',radius:['47%','70%'],center:['50%','42%'],label:{show:false},itemStyle:{borderColor:'#fff',borderWidth:2},data:selected.map(([name,value])=>({name,value}))}]});
  }else{
   c.setOption({...common,grid:{left:6,right:40,top:12,bottom:12,containLabel:true},xAxis:{type:'value',minInterval:1,axisLabel:{color:'#6b7d90',fontSize:10},splitLine:{lineStyle:{color:'#edf2f8'}}},yAxis:{type:'category',data:selected.map(x=>x[0]),inverse:true,axisLabel:{width:118,overflow:'truncate',color:'#263b57',fontSize:11},axisLine:{show:false},axisTick:{show:false}},series:[{type:'bar',data:selected.map((x,i)=>({value:x[1],itemStyle:{color:i===0?'#235bd6':'#6790e0',borderRadius:[0,4,4,0]}})),barMaxWidth:18,label:{show:true,position:'right',color:'#14243d',fontWeight:700,fontSize:11}}]});
  }charts.push(c);
 }catch{if(c)try{c.dispose()}catch{}c=null;area.replaceChildren();fallback(area,selected)}}
 else fallback(area,selected);
 if(all.length)makeTable(panel,all);
 exportRows.push(...all.map(([k,n])=>[title,k,n,total]));
 save.onclick=()=>{if(c){try{const a=node('a');a.href=c.getDataURL({pixelRatio:2,backgroundColor:'#fff'});a.download='CatchMICE-'+title.replaceAll('/','-')+'.png';a.click()}catch{pngFallback(title,selected)}}else pngFallback(title,selected);A?.event('chart_download',{section:active,format:'png'})};
}
function historyChart(k){
 const h=history.filter(x=>C.validDate(x.date)&&x.counts&&typeof x.counts==='object').sort((a,b)=>a.date.localeCompare(b.date));
 const cur={date:now,counts:Object.fromEntries(keys.filter(x=>data[x]).map(x=>[x,data[x].items.length]))};
 const hist=[...h.filter(x=>x.date<now),cur].slice(-30),series=(k==='all'?['jobs','bids','events']: [k]).filter(x=>hist.some(y=>Number.isFinite(y.counts[x])));
 const panel=add($('charts'),'article',undefined,'chart-v2 wide'),head=add(panel,'div',undefined,'chart-title');add(head,'h3','등록 자료 기록');const save=add(head,'button','PNG');save.type='button';
 add(panel,'p','일별 저장 스냅샷과 오늘 조회값 · 전체 등록 수(선택 필터 미적용) · 시장 증가율이나 신규 공고 수가 아닙니다.','chart-subtitle');
 const area=add(panel,'div',undefined,'chart-area'),rows=series.flatMap(s=>hist.filter(x=>Number.isFinite(x.counts[s])).map(x=>[C.labels[s]+' '+x.date+(x.date===now?' (오늘)':''),x.counts[s]]));
 if(hist.length<2||!series.length){add(area,'div','기록이 2일 이상 쌓이면 일별 추이를 표시합니다.','chart-empty');save.disabled=true;return}
 let c=null; if(window.echarts){try{const host=add(area,'div',undefined,'chart-host');host.style.height='255px';c=echarts.init(host);c.setOption({aria:{enabled:true},animation:false,color:palette,legend:{data:series.map(x=>C.labels[x]),top:0},tooltip:{trigger:'axis',confine:true},grid:{left:20,right:20,top:38,bottom:20,containLabel:true},xAxis:{type:'category',data:hist.map(x=>x.date.slice(5)),boundaryGap:false,axisLabel:{color:'#607087'}},yAxis:{type:'value',min:0,minInterval:1,splitLine:{lineStyle:{color:'#edf2f8'}}},series:series.map(s=>({name:C.labels[s],type:'line',data:hist.map(x=>Number.isFinite(x.counts[s])?x.counts[s]:null),symbol:'circle',symbolSize:7,lineStyle:{width:2},connectNulls:false}))});charts.push(c)}catch{if(c)try{c.dispose()}catch{}c=null;area.replaceChildren();fallback(area,rows.slice(-12))}}else fallback(area,rows.slice(-12));
 makeTable(panel,rows);exportRows.push(...rows.map(([x,n])=>['등록 자료 기록',x,n,'']));save.onclick=()=>{if(c){const a=node('a');a.href=c.getDataURL({pixelRatio:2,backgroundColor:'#fff'});a.download='CatchMICE-등록기록.png';a.click()}else pngFallback('등록 자료 기록',rows.slice(-12))};
}
function render(){
 for(const x of charts.splice(0))try{x.dispose()}catch{}$('charts').replaceChildren();exportRows=[];
 $('heading').textContent=active==='all'?'산업 종합':C.labels[active]+' 분석';document.querySelectorAll('.kpi-tile').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.key===active)));
 if(active==='all'){
  displayOverviewInsights();const available=keys.filter(k=>data[k]),total=available.reduce((n,k)=>n+data[k].items.length,0);
  $('status').textContent=available.length+' / 6개 분야 조회 · 전체 등록 자료 · 각 집계 기준과 갱신일은 상단에서 확인';
  chart('분야별 등록 자료',available.map(k=>[C.labels[k],data[k].items.length]).sort((a,b)=>b[1]-a[1]),total,'서로 다른 자료 유형의 등록 건수입니다. 시장 규모 비교 지표는 아닙니다.');
  if(data.bids){const rows=data.bids.items;chart('입찰 마감 분포',dueGroups('bids',rows),rows.length,'오늘부터 남은 기한 기준 · 마감일 미확인 별도 표시');}
  if(data.jobs){const rows=data.jobs.items;chart('채용 지역 분포',by(rows,'region'),rows.length,'등록 공고의 지역별 분포 · 전국 채용시장 비율 아님');chart('채용공고 현재 상태',statuses('jobs',rows),rows.length,'전체 등록 채용 · 상시·마감일 미확인은 별도 분류','donut')}
  if(data.events){const e=openRows('events',data.events.items);chart('예정·진행 행사 개최월',monthSeries('events',e),e.length,'종료일이 지나지 않은 등록 행사 · 시작월 기준');}
  if(data.bids){const rows=data.bids.items;chart('입찰 용역 분야',by(rows,'type'),rows.length)}
  historyChart('all');return;
 }
 const k=active,rows=filtered(k),d=data[k];displayInsights(k,rows);
 $('status').textContent=d?'갱신 '+(d.updated||'미상')+' · 선택 '+N(rows.length)+' / '+N(d.items.length)+'건':'자료 조회 실패';
 if(!d){add($('charts'),'p','자료를 불러오지 못했습니다. 잠시 후 새로고침하세요.','chart-empty');return}
 const total=rows.length;
 if(cfg[k].status)chart('현재 상태',statuses(k,rows),total,'선택 범위의 상태 분포 · 마감일 미확인 별도 표시','donut');
 if(k==='jobs'||k==='bids'||k==='staff')chart('마감까지 남은 기간',dueGroups(k,rows),total,'선택 범위 · 조회일 '+now);
 for(const [key,title] of cfg[k].groups)chart(title,by(rows,key),total);
 if(k==='jobs'){
  chart('신입 지원 여부',by(rows,r=>r.newbie===true?'신입 가능':r.newbie===false?'신입 표시 없음':'미분류'),total,'공고의 신입 허용 표기 기준','donut');
  chart('정규직 포함 여부',by(rows,r=>!r.career?'미분류':/정규직/.test(r.career)?'정규직 포함':'정규직 표시 없음'),total,'복수 고용형태가 함께 표기된 경우 포함','donut');
  chart('고정 연봉 구간',by(rows,C.salaryBand),total,'연봉·연 단일 금액만 파싱 · 범위·월급·협의는 미확인');
  chart('급여 공개 방식',by(rows,r=>!r.pay?'미분류':/\d/.test(r.pay)?'수치 명시':/협의|면접|회사내규/.test(r.pay)?'협의·미확정':'기타 표기'),total);
 }else if(k==='bids'){
  chart('입찰 표기 금액 구간',by(rows,C.budgetBand),total,'원화로 명확히 파싱 가능한 금액 · 배정·추정 등 기준이 달라 합산하지 않음');
  chart('입찰 금액 표기 기준',by(rows,r=>/배정예산/.test(r.budget||'')?'배정예산':/^추정/.test(r.budget||'')?'추정 표기':r.budget?'기준 별도 미표기':'미분류'),total,'원문 표기 문자열에 따른 참고 분류','donut');
 }
 if(cfg[k].date)chart(monthLabel(k)+' 분포',monthSeries(k,rows),total,'자료의 '+monthLabel(k)+' 기준 · 수집 시계열 아님','bar',false,18);
 historyChart(k);
}
function choose(k,scroll=false){active=k;const conf=cfg[k],r=data[k]?.items||[];$('region').replaceChildren(new Option('전체 지역',''));$('month').replaceChildren(new Option('전체 월',''));$('rowStatus').value='all';
 for(const v of [...new Set(r.map(x=>x.region).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko')))$('region').add(new Option(v,v));
 for(const v of [...new Set(r.map(x=>dateKey(k,x)).filter(x=>/^\d{4}-(0[1-9]|1[0-2])$/.test(x)))].sort())$('month').add(new Option(v,v));
 $('rowStatus').disabled=!conf?.status;$('region').disabled=!r.some(x=>x.region);$('month').disabled=!conf?.date;document.querySelectorAll('#tabs button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.key===k)));render();if(scroll)$('insightTitle').scrollIntoView({block:'start',behavior:'smooth'});
}
function initMap(){const venues=[['코엑스',37.512,127.059,'코엑스'],['킨텍스',37.668,126.745,'킨텍스'],['벡스코',35.169,129.136,'벡스코'],['엑스코',35.907,128.612,'엑스코'],['대전컨벤션센터',36.375,127.392,'대전컨벤션센터'],['송도컨벤시아',37.389,126.645,'송도컨벤시아'],['김대중컨벤션센터',35.147,126.84,'김대중컨벤션센터'],['제주국제컨벤션센터',33.241,126.425,'제주국제컨벤션센터']];
 const upcoming=openRows('events',data.events?.items||[]);for(const [name,lat,lon,needle] of venues){const row=add($('venues'),'div',undefined,'venue-item'),info=add(row,'div');add(info,'strong',name);add(info,'small',' · 예정·진행 '+N(upcoming.filter(e=>String(e.venue||'').includes(needle)).length)+'건');const link=add(row,'a','지도 ↗');link.href='https://map.naver.com/p/search/'+encodeURIComponent(name);link.target='_blank';link.rel='noopener noreferrer'}
 if(window.L){try{const map=L.map('map',{scrollWheelZoom:false}).setView([36,127.7],7);L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap contributors',maxZoom:19}).addTo(map);for(const [n,lat,lon] of venues)L.marker([lat,lon]).addTo(map).bindPopup(n);return}catch{}}
 $('map').textContent='지도 라이브러리를 불러오지 못했습니다. 시설별 지도 링크를 이용하세요.';$('map').style.padding='20px';
}
for(const k of ['all',...keys]){const b=add($('tabs'),'button',k==='all'?'산업 종합':C.labels[k]);b.type='button';b.dataset.key=k;b.onclick=()=>{choose(k);A?.event('datalab_tab_click',{section:k})}}
for(const id of ['rowStatus','region','month'])$(id).addEventListener('change',()=>{render();A?.event('datalab_filter',{section:active,filter:id})});
$('export').onclick=()=>{download(new Blob([C.csv([['분석','분류','건수','분모'],...exportRows])],{type:'text/csv;charset=utf-8'}),'CatchMICE-'+active+'-집계.csv');A?.event('chart_download',{section:active,format:'csv'})};
window.addEventListener('resize',()=>charts.forEach(c=>{try{c.resize()}catch{}}));
A?.page('/data-lab.html','CatchMICE · 데이터랩');A?.event('datalab_view');
Promise.all([...keys.map(async k=>{try{data[k]=await C.load(k,k+'.json')}catch{}}),(async()=>{try{if(window.CatchMICE_SNAPSHOT?.history)history=window.CatchMICE_SNAPSHOT.history;else{const r=await fetch('data/history/index.json',{cache:'no-store'});if(r.ok){const h=await r.json();if(Array.isArray(h))history=h}}}catch{}})()]).then(()=>{
 $('asof').textContent='조회 '+now+' · 갱신일은 분야별 표시';
 for(const k of keys){const d=data[k],b=add($('kpis'),'button',undefined,'kpi-tile');b.type='button';b.dataset.key=k;const top=add(b,'span',C.labels[k]+' 등록');add(top,'span','↗','kpi-mark');add(b,'strong',d?N(d.items.length):'—');add(b,'small',d?'갱신 '+(d.updated||'미상'):'조회 실패');b.onclick=()=>choose(k,true)}
 initMap();choose('all');window.CatchMICE_LAB_DATA={data,history,asof:now};window.dispatchEvent(new Event('cm:lab-data'));
});
})();
