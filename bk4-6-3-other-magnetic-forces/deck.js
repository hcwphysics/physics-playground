(() => {
  "use strict";

  const reveal = window.Reveal;
  const byId = id => document.getElementById(id);
  const slideCoords = new Map([...document.querySelectorAll("[data-coordinate]")].map(slide=>{
    const [,h,v]=slide.id.match(/^h(\d+)-v(\d+)$/);
    return [slide.id, [Number(h)-1, Number(v)]];
  }));
  const rootFragments = new Map();
  const savedReturns = new Map();
  const horizCount = document.querySelectorAll(".slides > section").length;

  for (const math of document.querySelectorAll("[data-math]")) {
    try {
      const output=math.closest("aside.notes")?"mathml":"htmlAndMathml";
      window.katex.render(math.dataset.math,math,{throwOnError:true,displayMode:false,strict:"error",output});
    } catch (error) {
      math.classList.add("math-error");
      console.error(error);
    }
  }

  function fragmentIndex(slide) {
    const visible=[...slide.querySelectorAll(".fragment.visible")];
    return visible.reduce((max,node)=>Math.max(max,Number(node.dataset.fragmentIndex)), -1);
  }

  function updateFragmentView() {
    const slide=reveal.getCurrentSlide();
    if (!slide) return;
    const step=fragmentIndex(slide)+1;
    for (const item of slide.querySelectorAll("[data-from]")) {
      item.hidden=step<Number(item.dataset.from) || step>Number(item.dataset.through ?? Infinity);
    }
    motion.step(step);
    updateLocation();
  }

  const motion=OxfordMotion.mount({
    fragment(index) {
      reveal.navigateFragment(index);
      updateFragmentView();
    },
  });
  window.oxfordMotion=motion;

  function updateLocation() {
    const slide=reveal.getCurrentSlide();
    if (!slide) return;
    const {h,v}=reveal.getIndices();
    const step=fragmentIndex(slide)+1;
    byId("place").textContent=slide.dataset.coordinate;
    document.querySelector('[data-nav="previous"]').disabled=h===0 && v===0 && step===0;
    document.querySelector('[data-nav="next"]').disabled=h===horizCount-1 && !reveal.getSlide(h,v+1) && step>=Number(slide.dataset.reveals);
    document.querySelector('[data-nav="up"]').disabled=v===0;
    document.querySelector('[data-nav="down"]').disabled=!reveal.getSlide(h,v+1);
  }

  function go(h,v=0,f=-1) {
    if (!reveal.getSlide(h,v)) return;
    const here=reveal.getIndices();
    if (here.v===0 && here.h===h && v>0) rootFragments.set(h,fragmentIndex(reveal.getCurrentSlide()));
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    reveal.slide(h,v,f);
  }

  function returnToRoot(h) {
    go(h,0,rootFragments.get(h) ?? -1);
  }

  function next() {
    const slide=reveal.getCurrentSlide();
    if (fragmentIndex(slide)+1<Number(slide.dataset.reveals) && reveal.nextFragment()) return;
    const {h,v}=reveal.getIndices();
    if (v===0) {
      if (h+1<horizCount) go(h+1);
      else if (reveal.getSlide(h,1)) go(h,1);
    } else if (reveal.getSlide(h,v+1)) {
      go(h,v+1);
    } else if (h<horizCount-1) {
      returnToRoot(h);
    }
  }

  function previous() {
    if (fragmentIndex(reveal.getCurrentSlide())>=0 && reveal.prevFragment()) return;
    const {h,v}=reveal.getIndices();
    if (v===0) {
      if (h>0) go(h-1);
    } else if (v>1) {
      go(h,v-1);
    } else {
      returnToRoot(h);
    }
  }

  function down() {
    const {h,v}=reveal.getIndices();
    go(h,v+1);
  }

  function up() {
    const {h,v}=reveal.getIndices();
    if (v===1) returnToRoot(h);
    if (v>1) go(h,v-1);
  }

  const nav={next,previous,up,down};
  for (const button of document.querySelectorAll("[data-nav]")) {
    button.addEventListener("click",()=>nav[button.dataset.nav]());
  }
  function updateReturnLink(slide) {
    const back=slide.querySelector("[data-return-link]");
    if (!back) return;
    const route=savedReturns.get(slide.id);
    back.hidden=!route;
    if (route) {
      back.dataset.jump=route.id;
      back.href="#/"+route.id;
      back.textContent="↩ 返回原頁 "+byId(route.id).dataset.coordinate;
    }
  }

  document.addEventListener("click",event=>{
    const item=event.target.closest("a[data-jump]");
    if (!item || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target=slideCoords.get(item.dataset.jump);
    if (!target) return;
    event.preventDefault();
    event.stopPropagation();
    const origin=reveal.getCurrentSlide();

    if (item.hasAttribute("data-restore-fragment")) {
      const route=savedReturns.get(origin.id);
      if (!route || route.id!==item.dataset.jump) return;
      savedReturns.delete(origin.id);
      updateReturnLink(origin);
      go(...target,route.step);
      return;
    }
    if (item.classList.contains("chip") && item.textContent.startsWith("↑") && target[0]===reveal.getIndices().h) {
      returnToRoot(target[0]);
      return;
    }
    if (item.hasAttribute("data-remember-source") && origin.id!==item.dataset.jump) {
      savedReturns.set(item.dataset.jump,{id:origin.id,step:fragmentIndex(origin)});
    }
    go(...target);
    if (item.dataset.motionJumpAction) motion.jumpPreset(item.dataset.motionJumpAction);
  },true);

  const penCanvas=byId("ink-layer");
  const penContext=penCanvas.getContext("2d");
  const inks=window.PhysicsClass?.restoreInk() || new Map();
  function saveInk() { window.PhysicsClass?.saveInk(inks); }
  // Normalise against the live slide, including Reveal's letterbox offset.
  function inkFrame() {
    const box=reveal.getCurrentSlide()?.getBoundingClientRect();
    if (box?.width && box.height) return box;
    return {left:0,top:0,width:window.innerWidth,height:window.innerHeight};
  }
  let drawing=false, color="#a0392e", stroke=null;

  function currentStrokes() {
    const key=reveal.getCurrentSlide()?.id;
    if (!inks.has(key)) inks.set(key,[]);
    return inks.get(key);
  }

  function redrawInk() {
    penContext.clearRect(0,0,window.innerWidth,window.innerHeight);
    const {left,top,width:w,height:h}=inkFrame();
    const strokes=currentStrokes();
    byId("clear-ink").disabled=strokes.length===0;
    for (const {paint,points} of strokes) {
      penContext.strokeStyle=paint;
      penContext.fillStyle=paint;
      penContext.lineWidth=4;
      penContext.lineCap="round";
      penContext.lineJoin="round";
      const [first,...rest]=points;
      penContext.beginPath();
      if (rest.length) {
        penContext.moveTo(left+first.x*w,top+first.y*h);
        for (const p of rest) penContext.lineTo(left+p.x*w,top+p.y*h);
        penContext.stroke();
      } else {
        penContext.arc(left+first.x*w,top+first.y*h,2,0,Math.PI*2);
        penContext.fill();
      }
    }
  }

  function resizeInk() {
    const ratio=window.devicePixelRatio || 1;
    penCanvas.width=Math.round(window.innerWidth*ratio);
    penCanvas.height=Math.round(window.innerHeight*ratio);
    penCanvas.style.width=window.innerWidth+"px";
    penCanvas.style.height=window.innerHeight+"px";
    penContext.setTransform(ratio,0,0,ratio,0,0);
    redrawInk();
  }

  function syncActivity() {
    motion.suspend(byId("notes-fallback").open || drawing || reveal.isOverview() || reveal.isPaused() || reveal.isPrintView() || reveal.isSpeakerNotes());
  }

  function setDrawing(active) {
    drawing=active;
    if (active) timerMenu(false);
    stroke=null;
    byId("pen-tools").hidden=!drawing;
    byId("draw-toggle").setAttribute("aria-pressed",String(drawing));
    penCanvas.classList.toggle("active",drawing);
    penCanvas.hidden=!drawing && currentStrokes().length===0;
    redrawInk();
    syncActivity();
  }

  function toPoint(event,box=inkFrame()) {
    return {x:(event.clientX-box.left)/box.width,y:(event.clientY-box.top)/box.height};
  }
  penCanvas.addEventListener("pointerdown",event=>{
    if (!drawing || stroke) return;
    stroke={paint:color,points:[toPoint(event)],pointer:event.pointerId};
    currentStrokes().push(stroke);
    penCanvas.setPointerCapture(event.pointerId);
    redrawInk();
  });
  penCanvas.addEventListener("pointermove",event=>{
    if (!stroke || event.pointerId!==stroke.pointer) return;
    const samples=event.getCoalescedEvents?.() || [event];
    const box=inkFrame();
    for (const sample of samples.length?samples:[event]) stroke.points.push(toPoint(sample,box));
    redrawInk();
  });
  for (const name of ["pointerup","pointercancel","lostpointercapture"]) {
    penCanvas.addEventListener(name,event=>{ if (stroke?.pointer===event.pointerId) { stroke=null; saveInk(); } });
  }
  let inkFrameRequest=0;
  function refreshInk() {
    cancelAnimationFrame(inkFrameRequest);
    inkFrameRequest=requestAnimationFrame(resizeInk);
  }
  window.addEventListener("resize",refreshInk);
  reveal.on("resize",refreshInk);
  window.addEventListener("pagehide",saveInk);
  window.addEventListener("physics-clear-ink",()=>{
    inks.clear(); stroke=null; redrawInk();
    penCanvas.hidden=!drawing;
  });
  byId("draw-toggle").addEventListener("click",()=>setDrawing(!drawing));
  byId("clear-ink").addEventListener("click",()=>{
    currentStrokes().length=0; saveInk();
    redrawInk();
  });
  const pens=[...document.querySelectorAll("[data-pen]")];
  for (const pen of pens) pen.disabled=pen.dataset.pen===color;
  for (const pen of pens) pen.addEventListener("click",()=>{
    color=pen.dataset.pen;
    for (const item of pens) {
      item.setAttribute("aria-pressed",String(item===pen));
      item.disabled=item===pen;
    }
  });

  let deadline=0, timerJob=0;
  const timer=byId("timer");
  const stopTimer=byId("stop-timer");
  stopTimer.disabled=true;
  function tickTimer() {
    const seconds=Math.max(0,Math.ceil((deadline-Date.now())/1000));
    timer.value=String(Math.floor(seconds/60)).padStart(2,"0")+":"+String(seconds%60).padStart(2,"0");
    if (!seconds) {
      clearInterval(timerJob);
      timerJob=0;
    }
  }

  function timerMenu(show) {
    if (show && drawing) setDrawing(false);
    byId("timer-tools").hidden=!show;
    byId("time-toggle").setAttribute("aria-expanded",String(show));
  }

  for (const button of document.querySelectorAll("[data-minutes]")) {
    button.addEventListener("click",()=>{
      clearInterval(timerJob);
      deadline=Date.now()+Number(button.dataset.minutes)*60_000;
      timer.hidden=false;
      stopTimer.disabled=false;
      tickTimer();
      timerJob=setInterval(tickTimer,250);
      timerMenu(false);
      button.blur();
    });
  }
  byId("time-toggle").addEventListener("click",()=>timerMenu(byId("timer-tools").hidden));
  stopTimer.addEventListener("click",()=>{
    deadline=0;
    clearInterval(timerJob);
    timerJob=0;
    timer.hidden=true;
    stopTimer.disabled=true;
    timerMenu(false);
  });
  function openNotes() {
    const open=window.open;
    const blocked=new Error("Speaker view blocked");
    // Stop the Reveal plugin from replacing its speaker handle with null.
    window.open=function(...args) {
      const popup=open.apply(window,args);
      if (!popup) throw blocked;
      return popup;
    };
    try {
      reveal.getPlugin("notes").open();
    } catch (error) {
      if (error!==blocked) throw error;
      const original=reveal.getCurrentSlide().querySelector(".notes");
      const content=[...original.children].map(child=>child.cloneNode(true));
      byId("notes-fallback-body").replaceChildren(...content);
      byId("notes-fallback").showModal();
      syncActivity();
    } finally {
      window.open=open;
    }
  }
  byId("notes-fallback").addEventListener("close",()=>{
    syncActivity();
    byId("notes-toggle").focus();
  });
  byId("notes-toggle").addEventListener("click",openNotes);

  document.addEventListener("keydown",event=>{
    if (byId("notes-fallback").open || !reveal.isReady() || event.metaKey || event.ctrlKey || event.altKey) return;
    const code=event.code||event.key;
    if (code==="Escape") {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (drawing || !byId("timer-tools").hidden) {
        setDrawing(false);
        timerMenu(false);
      } else {
        reveal.toggleOverview();
      }
      return;
    }
    const target=event.target;
    const field=target.closest?.("input,textarea,select,[contenteditable]");
    const rangeDeckKey=field?.matches('input[type="range"]') && ["PageDown","PageUp","KeyD","KeyT","KeyS"].includes(code);
    if (field && !rangeDeckKey) return;
    const tools={KeyD:()=>setDrawing(!drawing),KeyT:()=>timerMenu(byId("timer-tools").hidden),KeyS:openNotes};
    const directions={ArrowRight:next,PageDown:next,Space:next,ArrowLeft:previous,PageUp:previous,ArrowDown:down,ArrowUp:up};
    if (code==="Space" && target.closest?.("button,a")) return;
    if (reveal.isOverview() || reveal.isPaused()) return;
    const action=tools[code] || directions[code];
    if (action) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) action();
    }
  },true);

  function syncSlide() {
    const slide=reveal.getCurrentSlide();
    updateReturnLink(slide);
    const focused=document.activeElement;
    const origin=focused?.closest("[data-coordinate]");
    if (origin && origin!==slide) focused.blur();
    setDrawing(false);
    motion.activate(slide);
    updateFragmentView();
    syncActivity();
  }
  reveal.on("ready",()=>{resizeInk();syncSlide();});
  reveal.on("slidechanged",syncSlide);
  reveal.on("fragmentshown",updateFragmentView);
  reveal.on("fragmenthidden",updateFragmentView);
  for (const event of ["overviewshown","overviewhidden","paused","resumed"]) reveal.on(event,syncActivity);
  reveal.initialize({
    scrollActivationWidth:null,
    width:1440,height:810,margin:0,minScale:.12,maxScale:2.25,center:false,
    controls:false,progress:true,hash:true,transition:"none",backgroundTransition:"none",
    keyboardCondition:event=>!event.target?.closest?.("input,button,textarea,select"),
    plugins:[RevealNotes]
  });
})();
