(() => {
  "use strict";
  const api=window.PhysicsClass, reveal=window.Reveal;
  if (!api || !reveal || document.querySelector(".class-tools")) return;
  const $=id=>document.getElementById(id);
  const ui=document.createElement("div");
  ui.className="class-tools class-tools--classic";
  ui.setAttribute("aria-label","課堂工具");
  ui.innerHTML=`
    <div id="pen-tools" class="tool-menu" hidden>
      <button type="button" data-pen="#a0392e" aria-pressed="true">紅筆</button>
      <button type="button" data-pen="#175e7a" aria-pressed="false">藍筆</button>
      <button type="button" id="clear-ink">清除</button>
    </div>
    <div id="timer-tools" class="tool-menu" hidden>
      <button type="button" data-minutes="2">2 分鐘</button>
      <button type="button" data-minutes="3">3 分鐘</button>
      <button type="button" data-minutes="5">5 分鐘</button>
      <button type="button" id="stop-timer" disabled>停止</button>
    </div>
    <output id="timer" aria-label="剩餘時間" hidden></output>
    <button type="button" id="draw-toggle" title="畫筆 (D)" aria-pressed="false">畫筆</button>
    <button type="button" id="time-toggle" title="倒數計時 (T)" aria-expanded="false">計時</button>
    <button type="button" id="notes-toggle" title="講者備註 (S)">備註</button>`;
  const canvas=document.createElement("canvas"), ctx=canvas.getContext("2d");
  canvas.id="ink-layer";canvas.hidden=true;canvas.setAttribute("aria-hidden","true");
  const notes=document.createElement("dialog");notes.id="class-notes";
  notes.setAttribute("aria-label","講者備註");
  notes.innerHTML='<form method="dialog"><strong>講者備註</strong><button type="submit" autofocus>關閉</button></form><div></div>';
  document.body.append(canvas,ui,notes);
  const inks=api.restoreInk();
  let drawing=false, stroke=null, color="#a0392e", resizeId=0;
  const slide=()=>reveal.getCurrentSlide?.();
  const id=()=>slide()?.id;
  const current=()=>inks.get(id()) || [];
  const save=()=>api.saveInk(inks);
  function draw(){
    if(!id())return;
    const strokes=current();
    $("clear-ink").disabled=!strokes.length;
    canvas.hidden=!drawing&&!strokes.length;
    ctx.clearRect(0,0,innerWidth,innerHeight);
    const box=slide().getBoundingClientRect();
    for(const {paint,points} of strokes){
      ctx.strokeStyle=paint;ctx.lineWidth=4;ctx.lineCap="round";ctx.lineJoin="round";
      ctx.beginPath();
      const x=p=>box.x+p.x*box.width,y=p=>box.y+p.y*box.height;
      ctx.moveTo(x(points[0]),y(points[0]));
      for(const p of points)ctx.lineTo(x(p),y(p));
      if(points.length===1)ctx.lineTo(x(points[0])+.01,y(points[0]));
      ctx.stroke();
    }
  }
  function resize(){
    cancelAnimationFrame(resizeId);
    resizeId=requestAnimationFrame(()=>{
      const ratio=Math.min(devicePixelRatio||1,2);
      canvas.width=Math.round(innerWidth*ratio);canvas.height=Math.round(innerHeight*ratio);
      ctx.setTransform(ratio,0,0,ratio,0,0);draw();
    });
  }
  function endStroke(){
    if(!stroke)return;
    stroke=null;save();
  }
  function setPen(on){
    endStroke();drawing=on;canvas.classList.toggle("active",on);
    $("pen-tools").hidden=!on;$("draw-toggle").setAttribute("aria-pressed",String(on));
    if(on)setTimer(false);
    draw();
  }
  function point(e,box){return {x:(e.clientX-box.x)/box.width,y:(e.clientY-box.y)/box.height};}
  canvas.addEventListener("pointerdown",e=>{
    if(!drawing || stroke || !id() || e.button!==0 || !e.isPrimary)return;
    e.preventDefault();canvas.setPointerCapture(e.pointerId);
    stroke={paint:color,pointer:e.pointerId,points:[point(e,slide().getBoundingClientRect())]};
    const items=current();items.push(stroke);inks.set(id(),items);draw();
  });
  canvas.addEventListener("pointermove",e=>{
    if(e.pointerId!==stroke?.pointer)return;
    const box=slide().getBoundingClientRect(),values=e.getCoalescedEvents?.();
    for (const sample of values?.length?values:[e])stroke.points.push(point(sample,box));
    draw();
  });
  for(const name of ["pointerup","pointercancel","lostpointercapture"])canvas.addEventListener(name,e=>{
    if(e.pointerId===stroke?.pointer)endStroke();
  });
  $("draw-toggle").addEventListener("click",()=>setPen(!drawing));
  $("clear-ink").addEventListener("click",()=>{inks.delete(id());stroke=null;save();draw();});
  for(const pen of ui.querySelectorAll("[data-pen]"))pen.addEventListener("click",()=>{
    color=pen.dataset.pen;
    for(const item of ui.querySelectorAll("[data-pen]"))item.setAttribute("aria-pressed",String(item===pen));
  });
  window.addEventListener("physics-clear-ink",()=>{inks.clear();stroke=null;draw();});
  window.addEventListener("resize",resize);
  window.addEventListener("pagehide",save);
  function setTimer(show){
    if(show && drawing)setPen(false);
    $("timer-tools").hidden=!show;$("time-toggle").setAttribute("aria-expanded",String(show));
  }
  let end=0, job=0;
  const timer=$("timer");
  function tick(){
    const seconds=Math.max(0,Math.ceil((end-Date.now())/1000));
    timer.value=[Math.floor(seconds/60),seconds%60].map(v=>String(v).padStart(2,"0")).join(":");
    if(!seconds)clearInterval(job);
  }
  $("time-toggle").addEventListener("click",()=>setTimer($("timer-tools").hidden));
  for(const button of ui.querySelectorAll("[data-minutes]"))button.addEventListener("click",()=>{
    clearInterval(job);end=Date.now()+Number(button.dataset.minutes)*60000;
    timer.hidden=false;$("stop-timer").disabled=false;tick();job=setInterval(tick,500);setTimer(false);
  });
  $("stop-timer").addEventListener("click",()=>{
    clearInterval(job);timer.hidden=true;$("stop-timer").disabled=true;setTimer(false);
  });
  $("notes-toggle").addEventListener("click",()=>{
    const source=slide()?.querySelector("aside.notes");
    notes.querySelector("div").textContent=source?.textContent?.trim()||"本頁沒有講者備註。";
    notes.showModal();
  });
  window.addEventListener("keydown",e=>{
    if(notes.open){e.stopPropagation();return;}
    if(e.altKey||e.metaKey||e.ctrlKey||e.repeat||document.querySelector("dialog[open]")||
       e.target?.closest?.("input,select,textarea,[contenteditable]"))return;
    const action={KeyD:"draw-toggle",KeyT:"time-toggle",KeyS:"notes-toggle"}[e.code];
    if(action){e.preventDefault();e.stopPropagation();$(action).click();}
  },true);
  function ready(){
    reveal.on("slidechanged",()=>{setPen(false);setTimer(false);resize();});
    reveal.on("resize",resize);resize();
  }
  if (reveal.isReady?.())ready();else reveal.on("ready",ready);
})();
