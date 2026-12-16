(() => {
  "use strict";
  const prefs=window.PlaygroundPrefs;
  const $=s=>document.getElementById(s);
  const prefDialog=$("preferences"), panel=$("preference-form");
  let booting=false, failed=false;
  const pendulum=$("pendulum"), openPendulum=$("pendulum-tools");
  function showCradle(show,focus=false) {
    pendulum.hidden=!show;
    openPendulum.setAttribute("aria-expanded",String(show));
    if (focus) openPendulum.focus({preventScroll:true});
  }
  openPendulum.addEventListener("click",()=>showCradle(pendulum.hidden));
  $("close-pendulum").addEventListener("click",()=>showCradle(false,true));
  $("cradle-start").addEventListener("click",()=>player.start());
  window.addEventListener("keydown",e=>{
    if (e.key==="Escape" && !pendulum.hidden && !prefDialog.open){
      e.preventDefault();showCradle(false,true);
    }
  },true);
  window.addEventListener("pointerdown",e=>{
    if (pendulum.hidden || pendulum.contains(e.target) || openPendulum.contains(e.target) || e.target.closest("#playground")) return;
    showCradle(false);
  },true);
  window.addEventListener("hashchange",()=>showCradle(false));
  const reduce=matchMedia("(prefers-reduced-motion: reduce)");
  const isDirectory=()=>["#lessons","#simulations"].includes(location.hash);
  let deferred=isDirectory();
  const wanted=()=>prefs.get().motion==="on" || prefs.get().motion==="auto" && !reduce.matches;
  function fill() {
    const state=prefs.get();
    for (const input of panel.querySelectorAll("[name]")) {
      if (input.type==="checkbox") input.checked=state[input.name];
      else input.value=state[input.name];
    }
  }
  $("open-settings").addEventListener("click",()=>{
    fill();prefDialog.showModal();window.dispatchEvent(new Event("playground-overlay"));
  });
  prefDialog.querySelector(".pref-close").addEventListener("click",()=>prefDialog.close());
  prefDialog.addEventListener("click",e=>{
    if (e.target!==prefDialog) return;
    const b=prefDialog.getBoundingClientRect();
    if (e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom) prefDialog.close();
  });
  prefDialog.addEventListener("close",()=>{
    $("open-settings").focus({preventScroll:true});window.dispatchEvent(new Event("playground-overlay"));
  });
  panel.addEventListener("change",e=>{
    const input=e.target;
    if (input.name==="motion") deferred=false;
    prefs.set({[input.name]:input.type==="checkbox" ? input.checked : input.value});
  });
  $("reset-settings").addEventListener("click",()=>{
    deferred=false; prefs.reset();fill();$("save-message").textContent="已重設偏好。";
  });
  function poster(){
    const img=document.querySelector(".poster"), src=document.querySelector(".stage source");
    const name=prefs.get().dog ? "playground":"cradle";
    if (img.dataset.variant===name) return;
    img.dataset.variant=name;
    src.srcset="home/"+name+"-portrait.webp?v=studio1";
    img.src="home/"+name+".webp?v=studio1";
    img.alt=prefs.get().dog ? "柴犬與藍色牛頓擺" : "藍色牛頓擺";
  }
  // The stills are transparent renders of the same model. Match the live
  // camera to the real table anchor, including on short or split screens.
  const preview=document.querySelector(".poster"), table=$("table-anchor");
  const portrait=matchMedia("(max-aspect-ratio: 1/1)");
  function fitPoster(){
    const b=table.getBoundingClientRect();
    const [width,height,x,y,scale]=portrait.matches ?
      [834,1194,417,743.09,69.86645] : [1440,900,962.7,457.75,75.30983];
    const k=Math.min(b.width/11.70,b.height/6.95)/scale;
    const cy=b.top+b.height/2;
    const crop=!portrait.matches && (isDirectory() || cy+(795-y)*k>innerHeight-43);
    Object.assign(preview.style,{
      width:width*k+"px",height:height*k+"px",left:b.left+b.width/2-x*k+"px",
      top:cy-y*k+"px",clipPath:crop?"inset(0 0 0 38%)":"none"
    });
    preview.alt=prefs.get().dog && !crop ? "柴犬與藍色牛頓擺" : "藍色牛頓擺";
  }
  new ResizeObserver(fitPoster).observe(table);
  document.addEventListener("playground-directory",fitPoster);
  window.addEventListener("resize",fitPoster);
  const player=window.PlaygroundScene={
    shouldPlay:()=>wanted() && !deferred,
    isDeferred:()=>deferred,
    start:()=>{ deferred=false; if(!wanted()) prefs.set({motion:"on"}); else update(); },
    fail:()=>{
      failed=true;booting=false;$("stage").removeAttribute("data-live");
      $("motion").hidden=true;
      showCradle(false);openPendulum.hidden=true;
      document.body.removeAttribute("data-animated");
    }
  };
  function update() {
    fill(); poster();fitPoster();
    const play=player.shouldPlay();
    $("cradle-start").hidden=play;
    $("cradle-buttons").hidden=!play || !$("stage").hasAttribute("data-live");
    $("motion").setAttribute("aria-pressed",String(!play));
    $("motion-label").textContent=play?"暫停動畫":"播放動畫";
    document.body.toggleAttribute("data-paused",!play);
    if (!booting && play && !failed) {
      booting=true;
      const script=document.createElement("script");
      script.src="home/playground.js?v=studio1";script.onerror=player.fail;
      document.head.append(script);
    }
    window.dispatchEvent(new Event("playground-sync"));
  }
  $("motion").addEventListener("click",()=>{
    const next=player.shouldPlay()?"off":"on";
    deferred=false; prefs.set({motion:next});
  });
  window.addEventListener("playground-settings",update);
  window.addEventListener("hashchange",()=>{if(!isDirectory()) deferred=false;update();});
  reduce.addEventListener("change",update);
  // Let the header and any directly linked lesson list paint before starting WebGL.
  update();
})();
