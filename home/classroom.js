(() => {
  "use strict";
  const root=document.documentElement, prefs=window.PlaygroundPrefs;
  const {classLab,labName}=document.currentScript?.dataset || {};
  const byId=id=>document.getElementById(id);
  const storageKey="pp.ink."+location.pathname.replace(/(?:index\.html)?$/,"");
  const hasSlides=()=>window.Reveal?.getCurrentSlide?.();
  let lastInk,failed=false;
  const inkMessage=txt=>{const status=byId("class-status");if(status)status.textContent=txt;};
  function restoreInk(){
    const restored=new Map();
    if (prefs?.get().ink) {
      try{
        const data=JSON.parse(sessionStorage.getItem(storageKey));
        if (data?.version===1 && Array.isArray(data.slides)){
          for(const [key,strokes] of data.slides){
            if(typeof key!=="string" || !byId(key)?.matches(".slides section") || !Array.isArray(strokes)) continue;
            const accepted=strokes.filter(s=>/^#[0-9a-f]{6}$/i.test(s?.paint) && Array.isArray(s.points) && s.points.length &&
              s.points.every(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y)));
            if(accepted.length)restored.set(key,accepted);
          }
        }
      }catch{ /* no cache in private mode, or a previous format */ }
    }
    lastInk=restored;return restored;
  }
  function saveInk(inks){
    lastInk=inks;
    if(!prefs?.get().ink || window.Reveal?.isSpeakerNotes?.())return;
    try {
      const slides=[];
      for (const [key,strokes] of inks){
        if (!key || !strokes?.length)continue;
        const clean=strokes.map(({paint,points})=>({paint,points:points.map(p=>({
          x:Math.round(p.x*100000)/100000,y:Math.round(p.y*100000)/100000
        }))}));
        slides.push([key,clean]);
      }
      if (slides.length) sessionStorage.setItem(storageKey,JSON.stringify({version:1,slides}));
      else sessionStorage.removeItem(storageKey);
      failed=false;
    }catch{
      failed=true;
      // Do not restore an older drawing that the teacher already erased.
      try{sessionStorage.removeItem(storageKey);}catch{}
      inkMessage("此分頁未能暫存筆跡，重新載入會清除筆跡。");
    }
  }
  window.PhysicsClass={restoreInk,saveInk};
  window.addEventListener("physics-clear-ink",()=>{
    try {sessionStorage.removeItem(storageKey);}catch{}
    lastInk?.clear();
  });
  function attach(){
    if(!prefs || !document.querySelector(".reveal .slides"))return;
    const host=document.createElement("div");
    host.id="teaching-preferences";
    host.innerHTML=`
      <button id="class-open" type="button" title="課堂設定" aria-label="課堂設定" aria-haspopup="dialog" aria-controls="class-preferences">
        <svg width="21" height="21" aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round"><rect x="2.5" y="3.5" width="19" height="12" rx="1.7"/><path d="M12 16v4M8 21h8M7 8h10m-10 3h6"/></svg>
        <span>課堂</span>
      </button>
      <dialog id="class-preferences" aria-labelledby="class-heading">
        <form method="dialog"><strong id="class-heading">課堂設定</strong><button type="submit" aria-label="完成" autofocus>完成</button></form>
        <label for="project-mode"><span>投影模式</span><input type="checkbox" role="switch" id="project-mode"></label>
        <p id="project-explain">隱藏來源頁碼及章節列。必要的題目、圖例和翻頁鍵會保留。</p>
        <label for="keep-ink"><span>暫存簡報筆跡</span><input id="keep-ink" type="checkbox" role="switch"></label>
        <p>只在這個分頁暫存。關閉分頁或停用暫存會清除筆跡。</p>
        <button type="button" id="erase-deck">清除本課筆跡</button>
        <p id="class-status" role="status"></p>
        <section id="class-details" hidden>
          <strong>本頁資料</strong>
          <p id="class-source"></p>
          <nav id="class-links" aria-label="跳至本章其他課題"></nav>
        </section>
        <p class="class-keys">快捷鍵　D 畫筆　T 計時　S 備註</p>
      </dialog>`;
    document.body.append(host);
    const modal=byId("class-preferences"), open=byId("class-open"), erase=byId("erase-deck");
    const shortcut=document.createElement("a");
    if(classLab){
      shortcut.id="class-lab";
      shortcut.target="_blank";
      shortcut.rel="noopener";
      shortcut.textContent="開啟實驗 · "+labName+" ↗";
      shortcut.setAttribute("aria-label","另開分頁啟動實驗："+labName);
      modal.querySelector("form").after(shortcut);
    }
    const project=byId("project-mode"), ink=byId("keep-ink");
    const classic=!!document.querySelector(".class-tools--classic");
    if(classic)byId("project-explain").textContent="暫時隱藏頁碼，保留教學內容、動畫和翻頁鍵。";
    for(const [id,value] of [["draw-toggle","畫筆"],["time-toggle","計時"],["notes-toggle","備註"]]){
      const key=byId(id);if (key)key.textContent=value;
    }
    let confirming=false;
    function refresh(){
      project.checked=prefs.get().project;ink.checked=prefs.get().ink;
      confirming=false;
      erase.textContent="清除本課筆跡";
      erase.disabled=![...(lastInk?.values()||[])].some(strokes=>strokes.length);
      open.title=project.checked?"課堂設定（投影模式）":"課堂設定";
    }
    function references(){
      const slide=hasSlides(), links=byId("class-links");
      if(classLab){
        const lab=new URL(classLab,document.baseURI);
        // Prefer the slide's own activity, e.g. trial, study or challenge.
        const activity=slide?.querySelector("a.lab-open");
        shortcut.href=activity && activity.pathname===lab.pathname ? activity.href : lab.href;
      }
      links.replaceChildren();
      const source=slide?.querySelector(".meta > span:first-child, .source-ref")?.textContent || "";
      const locationText=byId("place")?.textContent || document.querySelector(".reveal .slide-number")?.textContent || "";
      byId("class-source").textContent=[source,locationText].filter(Boolean).join("　");
      for (const a of slide?.querySelectorAll(".meta nav a, .deck-map a")||[]) {
        const btn=document.createElement("button");
        btn.type="button";btn.textContent=a.textContent;
        if(a.hasAttribute("aria-current"))btn.setAttribute("aria-current","location");
        btn.addEventListener("click",()=>{modal.close();a.click();});
        links.append(btn);
      }
      byId("class-details").hidden=!links.childElementCount && !source && !locationText;
    }
    open.addEventListener("click",()=>{
      refresh();references();
      inkMessage(failed?"此分頁未能暫存筆跡，重新載入會清除筆跡。":"");
      modal.showModal();
    });
    modal.addEventListener("click",e=>{
      const r=modal.getBoundingClientRect();
      if (e.target===modal && (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom))modal.close();
    });
    modal.addEventListener("close",()=>open.focus({preventScroll:true}));
    window.addEventListener("keydown",e=>{
      if(modal.open) e.stopPropagation();
    },true);
    for (const [control,name] of [[project,"project"],[ink,"ink"]]) control.addEventListener("change",()=>{
      const saved=prefs.set({[name]:control.checked});
      if(!saved)inkMessage("瀏覽器未能儲存偏好，這次調整只在本頁有效。");
      else inkMessage("");
      if (name==="ink" && control.checked && lastInk)saveInk(lastInk);
    });
    erase.addEventListener("click",()=>{
      if(!confirming){
        confirming=true;erase.textContent="確認清除所有頁面";
        inkMessage("此操作會清除整份簡報的筆跡，無法復原。");
        return;
      }
      window.dispatchEvent(new Event("physics-clear-ink"));
      refresh();inkMessage("已清除本課筆跡。");
    });
    window.addEventListener("playground-settings",refresh);
    refresh();
    // Keep the secondary speaker preview clear of presentation controls.
    function presenterState(){
      const isSpeaker=!!window.Reveal?.isSpeakerNotes?.();
      root.toggleAttribute("data-pp-speaker",isSpeaker);
    }
    window.addEventListener("load",presenterState,{once:true});
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",attach,{once:true});
  else attach();
})();
