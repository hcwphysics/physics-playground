(() => {
  "use strict";
  const sheet = document.querySelector(".sheet");
  const links = [...document.querySelectorAll(".switcher a")];
  const panels = [...document.querySelectorAll(".catalogue")];
  const enabled = () => window.PlaygroundPrefs?.get().remember !== false;
  const active = () => panels.find(p => "#" + p.id === location.hash);
  const key = panel => "playground.last." + panel.id;
  const slug = link => link?.getAttribute("href")?.split("/")[0];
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
