/* Shared, production-only GA4 measurement. No raw search terms, saved notes or arbitrary URL parameters. */
(() => {
  const id = "G-W0GSDY4VL7";
  const enabled = location.hostname === "catchmice.github.io" && location.protocol === "https:" && !window.CM_NATIVE && !new URLSearchParams(location.search).has("ga_debug_off");
  const dbg = new URLSearchParams(location.search).get("ga_debug") === "1";
  const campaigns = ["utm_source","utm_medium","utm_campaign","utm_content","utm_term","utm_id"];
  const clean = (url, keepCampaign = false) => { try { if(!url)return ""; const u = new URL(url,location.origin); const q = new URLSearchParams(); if(keepCampaign) for(const k of campaigns){ const v=u.searchParams.get(k); if(v && /^[\w.-]{1,80}$/.test(v))q.set(k,v); } return u.origin+u.pathname+(q.size?"?"+q:""); } catch { return ""; } };
  let last = "", previous = clean(document.referrer), first = true;
  if (enabled) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function(){window.dataLayer.push(arguments)};
    gtag("js",new Date());
    gtag("config",id,{send_page_view:false,page_location:clean(location.href,true),page_referrer:previous,...(dbg?{debug_mode:true}:{})});
    const script=document.createElement("script");script.async=true;script.src="https://www.googletagmanager.com/gtag/js?id="+id;document.head.append(script);
  }
  const event=(name,params={})=>{if(enabled)gtag("event",name,params)};
  const page=(path,title)=>{
    const href=clean(new URL(path,location.origin).href);
    if(!href||href===last)return;
    // Keep only safe campaign tokens from actual entry URL.
    const campaign=first?clean(location.href,true).split("?")[1]:"";
    event("page_view",{page_title:title,page_location:href+(campaign?"?"+campaign:""),page_referrer:previous||undefined});
    previous=href;last=href;first=false;
  };
  window.CatchMICEAnalytics={enabled,event,page};
  document.addEventListener("click",e=>{const b=e.target.closest("[data-language]");if(b&&b.dataset.language!==document.documentElement.lang)event("language_switch",{language:b.dataset.language});},true);
})();
