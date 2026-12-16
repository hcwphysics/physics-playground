(() => {
  "use strict";
  const KEY="pp.preferences.v1";
  const defaults=Object.freeze({motion:"auto",quality:"balanced",dog:true,sound:false,remember:true,project:false,ink:false});
  const choices={motion:["auto","on","off"],quality:["high","balanced","low"]};
  function clean(values) {
    return Object.fromEntries(Object.entries(defaults).map(([k,v])=>[k,
      (choices[k]?.includes(values?.[k]) ?? (typeof values?.[k]==="boolean")) ? values[k] : v]));
  }
  function read() {
    try {return clean(JSON.parse(localStorage.getItem(KEY)));} catch {return {...defaults};}
  }
  function dropInk() {
    try {
      for (const key of Object.keys(sessionStorage)) if (key.startsWith("pp.ink.")) sessionStorage.removeItem(key);
    } catch {}
  }
  let state=read();
  function apply(prev){
    if (!state.remember) try {
      for (const k of ["lessons","simulations"]) sessionStorage.removeItem("playground.last."+k);
    } catch {}
    if (!state.ink) dropInk();
    if (prev.ink && !state.ink) window.dispatchEvent(new Event("physics-clear-ink"));
    document.documentElement.toggleAttribute("data-project",state.project);
    document.documentElement.toggleAttribute("data-no-dog",!state.dog);
    window.dispatchEvent(new CustomEvent("playground-settings",{detail:{before:prev,now:state}}));
  }
  function set(values) {
    const prev=state;
    state=clean({...prev,...values});
    let saved=true;
    try { localStorage.setItem(KEY,JSON.stringify(state)); } catch { saved=false; }
    apply(prev);
    const msg=document.getElementById("save-message");
    if (msg) msg.textContent=saved ? "" : "瀏覽器未能儲存偏好，這次設定只在本頁有效。";
    return saved;
  }
  window.PlaygroundPrefs={get:()=>({...state}),set,reset:()=>set(defaults)};
  apply(state);
  function refresh(){
    const prev=state, latest=read();
    if (JSON.stringify(latest)===JSON.stringify(prev)) return;
    state=latest;apply(prev);
  }
  window.addEventListener("storage",e=>{if (!e.key || e.key===KEY) refresh();});
  window.addEventListener("pageshow",e=>{if (e.persisted) refresh();});
})();
