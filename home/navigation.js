(() => {
  "use strict";
  const sheet = document.querySelector(".sheet");
  const links = [...document.querySelectorAll(".switcher a")];
  const panels = [...document.querySelectorAll(".catalogue")];
  const enabled = () => window.PlaygroundPrefs?.get().remember !== false;
  const active = () => panels.find(p => "#" + p.id === location.hash);
  const key = panel => "playground.last." + panel.id;
  const slug = link => link?.getAttribute("href")?.split("/")[0];
  const lessons=document.getElementById("lessons"), simulations=document.getElementById("simulations");
  const labRows=[...simulations.querySelectorAll(".entries li")];
  const bookId=el=>el.closest("details").querySelector(".book-number").textContent;
  const topic=el=>el.querySelector(".topic").textContent;
  // Keep the source order for the remaining labs. A chapter number alone
  // isn't unique across books, and the orbital lab has its own URL.
  function showLabs(entry) {
    const lesson=read(lessons)?.entry;
    const link=lesson && [...lessons.querySelectorAll(".entries a")].find(a=>slug(a)===lesson);
    const match=labRows.find(row=>entry ? slug(row.querySelector("a"))===entry :
      link && bookId(row)===bookId(link) && topic(row)===topic(link));
    const previous=simulations.querySelector(".related-lab");
    if(previous && previous!==match){
      previous.classList.remove("related-lab");
      const list=previous.parentElement;
      list.append(...labRows.filter(row=>row.parentElement===list));
    }
    const ready=simulations.querySelectorAll("details:not(.coming)");
    if(match){
      match.parentElement.prepend(match);
      match.classList.add("related-lab");
      for(const book of ready)book.open=book.contains(match);
      simulations.querySelector(".book-list").scrollTop=0;
    }else if(ready.length===1)ready[0].open=true;
  }
  function read(panel) {
    if (!enabled()) return null;
    try { return JSON.parse(sessionStorage.getItem(key(panel))); } catch { return null; }
  }
  function remember(panel, target) {
    if (!enabled()) return;
    const current = panel.querySelector("details[open]");
    const book = current?.querySelector(".book-number")?.textContent;
    const list = panel.querySelector(".book-list");
    try {
      if (!book) { sessionStorage.removeItem(key(panel)); return; }
      const old = read(panel);
      const entry = slug(target) || (old?.book === book ? old.entry : "");
      sessionStorage.setItem(key(panel), JSON.stringify({book, entry, top:list.scrollTop, width:list.clientWidth}));
    } catch { /* Private browsing can disable storage. Links still work. */ }
  }
  function restore(panel, entry) {
    const state = read(panel);
    if (!enabled() || (!state && !entry)) return;
    const list = panel.querySelector(".book-list");
    const anchor = [...list.querySelectorAll(".entries a")].find(a => slug(a) === (entry || state?.entry));
    const book = anchor?.closest("details") || [...list.querySelectorAll("details")].find(el =>
      el.querySelector(".book-number").textContent === state?.book);
    if (!book) return;
    for (const item of list.querySelectorAll("details")) item.open = item === book;
    const exact = state?.book === book.querySelector(".book-number").textContent && state.width === list.clientWidth;
    list.scrollTop = exact ? state.top : 0;
    if (anchor) {
      // Limit scrolling to the directory, including after a portrait/landscape change.
      const row = anchor.getBoundingClientRect(), area = list.getBoundingClientRect();
      const top = area.top + book.querySelector("summary").offsetHeight;
      if (row.top < top-1) list.scrollTop += row.top - top;
      else if (row.bottom > area.bottom+1) list.scrollTop += row.bottom - area.bottom;
      if (entry) anchor.focus({preventScroll:true});
    }
  }
  let previous = null;
  function updateDirectory(focusHeading) {
    const panel = active();
    sheet.toggleAttribute("data-directory", Boolean(panel));
    for (const link of links) link.setAttribute("aria-expanded", String(link.hash === location.hash));
    const url = new URL(location.href);
    const entry = url.searchParams.get("entry");
    if (panel && (previous !== panel || entry)) {
      if (focusHeading) panel.querySelector("h2").focus({preventScroll:true});
      // On first load Chrome applies :target after defer scripts. Restore only
      // once the list participates in layout, before toggle can overwrite it.
      if (!panel.offsetWidth) {
        requestAnimationFrame(() => updateDirectory(false));
        return;
      }
      if (entry || !panel.querySelector("details[open]")) restore(panel, entry);
      if(panel===simulations)showLabs(entry);
      if(panel===lessons && entry){
        const link=[...lessons.querySelectorAll(".entries a")].find(a=>slug(a)===entry);
        if(link)remember(lessons,link);
      }
      if (entry) {
        url.searchParams.delete("entry");
        try { history.replaceState(history.state, "", url.href); } catch {}
        requestAnimationFrame(()=>{if (active()===panel) restore(panel, entry);});
      }
    }
    previous = panel;
    document.dispatchEvent(new Event("playground-directory"));
  }
  for (const panel of panels) {
    const list = panel.querySelector(".book-list");
    list.addEventListener("click",event=>{
      const a=event.target.closest(".entries a");
      if (a) remember(panel,a);
    },true);
    list.addEventListener("toggle",event=>{
      if (active() !== panel || event.target.tagName !== "DETAILS") return;
      remember(panel);
      document.dispatchEvent(new Event("playground-directory"));
    },true);
    window.addEventListener("pagehide",()=>{if (active()===panel) remember(panel);});
  }
  function enhance(panel) {
    const list=panel.querySelector(".book-list");
    const subtitle=panel.querySelector(".subtitle");
    const info=document.createElement("span"), count=document.createElement("span");
    const jump=document.createElement("select");
    info.className="directory-info";
    jump.setAttribute("aria-label","跳至章節");
    info.append(count,jump);
    subtitle.append(info);
    const books=[...list.querySelectorAll("details")];
    for (const book of books) {
      const total=book.querySelectorAll(".entries li").length;
      const amount=document.createElement("span");
      amount.className="book-count";
      amount.textContent=total ? total+(panel.id==="lessons"?" 份":" 個") : "準備中";
      book.querySelector("summary").append(amount);
      if (!total) {
        const summary=book.querySelector("summary");
        summary.setAttribute("aria-disabled","true");
        summary.addEventListener("click",e=>e.preventDefault());
        summary.tabIndex=-1;
        book.classList.add("coming");
      }
    }
    if(panel===simulations){
      const future=books.filter(b=>b.classList.contains("coming"));
      if(future.length){
        const line=document.createElement("p"),names=document.createElement("span");
        line.className="soon";
        line.textContent="準備中";
        names.textContent=future.map(book=>book.querySelector(".book-number").nextSibling.textContent.trim()).join("、");
        line.append(names);list.append(line);
      }
    }
    let rows=[],current=null,frame=0;
    function measure() {
      frame=0;
      const opened=list.querySelector("details[open]");
      if (!opened || !panel.offsetWidth) {
        info.hidden=true; current=null;list.removeAttribute("data-more");return;
      }
      if (opened!==current || rows[0]!==opened.querySelector(".entries a")) {
        rows=[...opened.querySelectorAll(".entries a")];
        const chapters=new Set();
        jump.replaceChildren(new Option("跳至章節",""));
        rows.forEach((row,i)=>{
          const no=row.querySelector(".topic").textContent.split(".")[0];
          if (chapters.has(no)) return;
          chapters.add(no);jump.add(new Option("第 "+no+" 章",String(i)));
        });
        jump.hidden=chapters.size<2 || rows.length<=4;
        current=opened;
      }
      info.hidden=!rows.length;
      const r=list.getBoundingClientRect(), top=r.top+current.querySelector("summary").offsetHeight;
      let first=0,last=0;
      for (const [i,row] of rows.entries()) {
        const b=row.getBoundingClientRect();
        if (b.top+b.height*.5>=top && b.top+b.height*.5<=r.bottom) {if (!first) first=i+1;last=i+1;}
      }
      count.textContent=first===1 && last===rows.length ? "" :
        (first===last?first:first+"–"+last)+" / "+rows.length;
      list.toggleAttribute("data-more",list.scrollHeight-list.clientHeight-list.scrollTop>4);
    }
    const schedule=()=>{if(!frame)frame=requestAnimationFrame(measure);};
    jump.addEventListener("change",()=>{
      if (jump.value==="" || !current) return;
      const row=rows[Number(jump.value)];jump.value="";
      list.scrollTop+=row.getBoundingClientRect().top-list.getBoundingClientRect().top-current.querySelector("summary").offsetHeight-1;
      row.focus({preventScroll:true});remember(panel,row);schedule();
    });
    list.addEventListener("scroll",schedule,{passive:true});
    document.addEventListener("playground-directory",schedule);
    new ResizeObserver(schedule).observe(list);
    measure();
  }
  panels.forEach(enhance);
  for (const link of links) link.addEventListener("click",event=>{
    if (link.hash !== location.hash) return;
    event.preventDefault();
    location.hash = "home";
    updateDirectory(false);
  });
  window.addEventListener("hashchange",()=>updateDirectory(true));
  window.addEventListener("keydown",event=>{
    const selected = links.find(link=>link.hash===location.hash);
    if (event.key==="Escape" && selected && !document.querySelector("dialog[open]") && !event.defaultPrevented) {
      location.hash = "home";
      updateDirectory(false);
      selected.focus({preventScroll:true});
    }
  });
  window.addEventListener("pageshow",()=>updateDirectory(false));
  updateDirectory(false);
})();
