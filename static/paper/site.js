(() => {
  const $ = selector => document.querySelector(selector);
  const root = document.documentElement;
  const theme = $("#theme");
  function setTheme(dark) {
    root.dataset.theme = dark ? "dark" : "light";
    theme.title = dark ? "切换到浅色模式" : "切换到深色模式";
    theme.setAttribute("aria-label",theme.title);
  }
  setTheme(root.dataset.theme === "dark");
  theme.onclick = () => {
    setTheme(root.dataset.theme !== "dark");
    try {localStorage.setItem("paper.theme",root.dataset.theme);} catch {}
  };
  window.addEventListener("storage", event => {
    if (event.key === "paper.theme") setTheme(event.newValue === "dark");
  });
  window.addEventListener("pageshow", event => {
    if (event.persisted) {
      try {setTheme(localStorage.getItem("paper.theme") === "dark");} catch {}
    }
  });
  const mobile = matchMedia("(max-width:800px)");
  const shelf = $("#library");
  const search = $("#search");
  const folders = [...shelf.querySelectorAll("details")];
  const openButton = $("#open");
  const expanded = () => root.classList.contains("expanded");

  // Do not persist the full-screen mobile panel across document navigations.
  function save() {
    try {
      if (!mobile.matches) sessionStorage.setItem("paper.open", expanded() ? "1" : "0");
      sessionStorage.setItem("paper.library", JSON.stringify({
        query:search.value, scroll:shelf.scrollTop,
        folders:folders.filter(d => d.open).map(d => d.dataset.folder)
      }));
    } catch {}
  }
  function filter(reveal) {
    const term = search.value.trim().toLowerCase();
    for (const folder of folders) {
      const links = [...folder.querySelectorAll("a")];
      for (const link of links) link.hidden = !link.textContent.toLowerCase().includes(term);
      folder.hidden = links.every(link => link.hidden);
      if (term && reveal && !folder.hidden) folder.open = true;
    }
    $("#empty").hidden = folders.some(d => !d.hidden);
  }
  function restore() {
    try {
      const state = JSON.parse(sessionStorage.getItem("paper.library"));
      root.classList.toggle("expanded", !mobile.matches && sessionStorage.getItem("paper.open")==="1");
      if (state) {
        search.value = state.query;
        for (const d of folders) d.open = state.folders.includes(d.dataset.folder);
        filter(false);
        shelf.scrollTop = state.scroll;
      }
    } catch {}
    openButton.setAttribute("aria-expanded", expanded());
  }
  restore();
  window.addEventListener("pagehide",save);
  window.addEventListener("pageshow",event => { if (event.persisted) restore(); });
  mobile.addEventListener("change", () => {
    // Keep the live filter, folders and scroll offset instead of replaying an earlier page.
    let open = false;
    try { open = !mobile.matches && sessionStorage.getItem("paper.open")==="1"; } catch {}
    root.classList.toggle("expanded",open);
    openButton.setAttribute("aria-expanded",open);
  });
  shelf.addEventListener("click",event => { if (event.target.closest("a")) save(); });
  search.addEventListener("input",() => { filter(true); shelf.scrollTop=0; });
  function toggle(on) {
    const anchor = [...document.querySelectorAll("article :is(h2,h3,h5,p,li)")].reverse()
      .find(node => node.getBoundingClientRect().top < 110);
    const before = anchor?.getBoundingClientRect().top;
    root.classList.toggle("expanded",on);
    openButton.setAttribute("aria-expanded",on);
    if (on && !mobile.matches) search.focus({preventScroll:true});
    if (!on) openButton.focus({preventScroll:true});
    save();
    if (anchor && !mobile.matches && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const stage = $("#stage");
      const settle = () => window.scrollBy(0,anchor.getBoundingClientRect().top-before);
      stage.ontransitionend = event => {
        if (event.target!==stage || event.propertyName!=="margin-left") return;
        stage.ontransitionend=null;
        settle();
      };
    }
  }
  openButton.onclick = () => toggle(!expanded());
  $("#close").onclick = () => toggle(false);
  const font = $("#font");
  const sizes = $("#sizes");
  function hideSizes() {
    if (!sizes) return;
    sizes.hidden = true;
    font.setAttribute("aria-expanded",false);
  }
  document.addEventListener("keydown", e => {
    if (e.key!=="Escape") return;
    if (sizes && !sizes.hidden) hideSizes();
    else if (expanded()) toggle(false);
  });
  if (!font) return;
  const article = $("article");
  function resize(value) {
    const offset = Math.max(-2,Math.min(4,value));
    root.style.setProperty("--size",offset);
    $("#minus").disabled = offset===-2;
    $("#plus").disabled = offset===4;
    $("output").value = getComputedStyle(article).fontSize;
    try { localStorage.setItem("paper.font",offset); } catch {}
  }
  const offset = () => Number(root.style.getPropertyValue("--size")) || 0;
  font.onclick = () => {
    sizes.hidden = !sizes.hidden;
    font.setAttribute("aria-expanded",!sizes.hidden);
    resize(offset());
  };
  document.addEventListener("click",e => {
    if (!sizes.contains(e.target) && !font.contains(e.target)) hideSizes();
  });
  $("#minus").onclick = () => resize(offset()-1);
  $("#plus").onclick = () => resize(offset()+1);
  $("#reset").onclick = () => resize(0);

  // Preserve Markdown IDs. H3 and H5 are the usual chapter/subsection pair.
  const outline = $("#outline");
  const nav = $("#TableOfContents");
  const headings = [...article.querySelectorAll("h2[id],h3[id],h4[id],h5[id]")];
  const hasChapters = headings.some(h=>h.matches("h2,h3"));
  outline.hidden = !headings.length;
  const links = [];
  let chapter=0;
  if (nav) nav.replaceChildren();
  for (const heading of headings) {
    const link = document.createElement("a");
    link.href = "#" + encodeURIComponent(heading.id);
    const title = heading.textContent.trim().replace(/^[\p{Extended_Pictographic}\uFE0F\u200d]+\s*/u,"");
    if (title && heading.firstChild?.nodeType===Node.TEXT_NODE) {
      heading.firstChild.textContent = heading.firstChild.textContent.replace(/^[\p{Extended_Pictographic}\uFE0F\u200d]+\s*/u,"");
    }
    link.textContent = title || heading.textContent;

    if (!hasChapters || heading.matches("h2,h3")) {
      link.dataset.no = String(++chapter).padStart(2,"0");
      if (!/^(第|[一二三四五六七八九十]+、|\d+[.、])/.test(title)) {
        heading.classList.add("numbered");
        heading.dataset.no = link.dataset.no;
      }
    } else link.className = "sub";
    link.dataset.chapter = chapter;
    nav?.append(link);
    links.push(link);
  }
  let current = -1;
  function sync() {
    const max = Math.max(1,root.scrollHeight-innerHeight);
    $("#bar").style.width = Math.min(100,100*scrollY/max)+"%";
    if (!links.length) return;
    let pos = 0;
    while (pos+1<headings.length && headings[pos+1].getBoundingClientRect().top<=125) pos++;
    if (pos===current) return;
    current=pos;
    links.forEach((link,i)=>{
      if (i===pos) link.setAttribute("aria-current","location");
      else link.removeAttribute("aria-current");
      link.hidden = link.classList.contains("sub") && link.dataset.chapter!==links[pos].dataset.chapter;
    });
    if (!mobile.matches) {
      const box = outline.getBoundingClientRect(), active = links[pos].getBoundingClientRect();
      if (active.bottom>box.bottom || active.top<box.top) outline.scrollTop+=active.top-box.top-65;
    }
  }
  window.addEventListener("scroll",sync,{passive:true});
  window.addEventListener("resize",sync);
  window.addEventListener("load",sync);
  sync();
})();
