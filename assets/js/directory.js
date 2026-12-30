(()=>{const a=window.CatchMICEAnalytics;a?.page(location.pathname,document.title);const $=id=>document.getElementById(id);
const q=$("directorySearch"), closed=$("showEnded"), count=$("directoryCount");const cards=[...document.querySelectorAll("#directory .entry")];
const d=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date()).reduce((m,x)=>(m[x.type]=x.value,m),{}); const today=[d.year,d.month,d.day].join("-");
function render(){let n=0;for(const c of cards){const expired=c.dataset.expiry&&c.dataset.expiry<today;const match=!q.value.trim()||c.textContent.toLocaleLowerCase().includes(q.value.trim().toLocaleLowerCase());c.hidden=!match||(!closed.checked&&expired);if(!c.hidden)n++;}count.textContent=n+"건 표시 · 전체 등록 "+cards.length+"건";}
if(q&&closed&&count){q.addEventListener("input",render);closed.addEventListener("change",render);render();}
document.addEventListener("click",e=>{const b=e.target.closest("a[data-track]");if(!b)return;const u=new URL(b.href);a?.event(b.dataset.track,{section:location.pathname.split("/")[1],source_domain:u.hostname});},true);
})();
