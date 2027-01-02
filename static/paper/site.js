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
  const resource = $("#resource-filter");
  if (resource) {
    const groups = [...document.querySelectorAll(".collection")];
    let previous;
    resource.oninput = () => {
      const q = resource.value.trim().toLowerCase();
      if (q && !previous) previous = groups.map(group => group.open);
      groups.forEach((group, i) => {
        group.querySelectorAll("a").forEach(a => {
          a.hidden = ![group.dataset.title, a.textContent, a.href].join(" ").toLowerCase().includes(q);
        });
        group.hidden = !group.querySelector("a:not([hidden])");
        if (q) group.open = !group.hidden;
        else if (previous) group.open = previous[i];
      });
      $("#no-links").hidden = groups.some(group => !group.hidden);
      if (!q) previous = null;
    };
  }

  async function copyValue(button, text) {
    const previous = button.dataset.label || button.textContent;
    button.dataset.label = previous;
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = "已复制";
    } catch {
      window.prompt("请手动复制",text);
    }
    setTimeout(()=>button.textContent=previous,1400);
  }
  for (const p of document.querySelectorAll("article p")) {
    const line = p.firstChild;
    if (!line || line.nodeType!==Node.TEXT_NODE || !/^\/{2,3}[A-Za-z]/.test(line.textContent)) continue;
    const row=document.createElement("span");
    row.className="command";
    const code=document.createElement("code"), button=document.createElement("button");
    code.textContent=line.textContent.trim();
    button.textContent="复制";
    button.onclick=()=>copyValue(button,code.textContent);
    row.append(code,button);
    if (line.nextSibling?.nodeName==="BR") line.nextSibling.remove();
    line.replaceWith(row);
  }
  const fps=$("#fps"), frames=$("#frames"), tc=$("#tc");
  if (fps) {
    const copy=$("#copy-time"), duration=$("#duration");
    function update(fromTC) {
      const rate=Number(fps.value);
      let n=Number(frames.value);
      function invalid(text) {
        copy.disabled=true;
        duration.textContent=text;
        if (fromTC) frames.value=""; else tc.value="";
      }
      if (fromTC) {
        if (!/^\d{1,6}:\d{2}:\d{2}:\d{2}$/.test(tc.value)) return invalid("格式示例 00:00:05:00");
        const [h,m,s,f]=tc.value.split(":").map(Number);
        if (m>=60||s>=60||f>=rate) return invalid("分、秒须小于 60，帧须小于 "+rate);
        n=((h*60+m)*60+s)*rate+f;
      } else if (!/^\d{1,9}$/.test(frames.value)) return invalid("请填写非负整数帧数");
      if (n>999999999) return invalid("最多支持 999999999 帧");
      if (fromTC) frames.value=n;
      else {
        const s=Math.floor(n/rate);
        tc.value=[Math.floor(s/3600),Math.floor(s/60)%60,s%60,n%rate].map(v=>String(v).padStart(2,"0")).join(":");
      }
      copy.disabled=false;
      duration.textContent=(n/rate).toFixed(3)+" 秒";
    }
    frames.oninput=()=>update(false);
    tc.oninput=()=>update(true);
    fps.onchange=()=>update(frames.value==="");
    copy.onclick=()=>copyValue(copy,tc.value);
    update(false);
  }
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
  });
  if (!font || !$("article")) return;
  const article = $("article");
  // Only indent prose directly in the article. Keep lists, quotes and standalone links intact.
  let firstParagraph = true;
  for (const el of article.children) {
    if (/^H[1-6]$/.test(el.tagName)) firstParagraph = true;
    if (el.tagName !== "P" || el.querySelector("img, video, iframe, button")) continue;
    const text = el.textContent.trim();
    if (!text || el.querySelector("a,code")?.textContent.trim() === text ||
        /^(?:[0-9]+[.、]|\/\/|https?:)/.test(text)) continue;
    el.classList.add("prose");
    if (firstParagraph) el.classList.add("lead");
    firstParagraph = false;
  }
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
  const chapters = $("#chapters");
  const folds = [];
  for (const link of links) {
    if (link.classList.contains('sub')) continue;
    const children = links.filter(l=>l.classList.contains('sub') && l.dataset.chapter===link.dataset.chapter);
    if (!children.length) continue;
    const row = document.createElement('div');
    row.className='toc-row';
    link.before(row);
    const btn = document.createElement('button');
    btn.setAttribute('aria-label','切换小节 · '+link.textContent);
    row.append(link,btn);
    function expand(on) {
      btn.setAttribute('aria-expanded',String(on));
      for (const child of children) child.hidden=!on;
    }
    folds.push({link,expand});
    btn.onclick=e=>{e.stopPropagation();expand(btn.getAttribute('aria-expanded')!=='true')};
  }

  function menu(on) {
    chapters.setAttribute("aria-expanded",on);
    if (on) {
      const active = nav.querySelector("[aria-current]");
      if (active) nav.scrollTop += active.getBoundingClientRect().top-nav.getBoundingClientRect().top-12;
    }
  }
  chapters.onclick = () => menu(chapters.getAttribute("aria-expanded")!=="true");
  document.addEventListener("click", e => { if (!chapters.contains(e.target)) menu(false); });
  document.addEventListener("keydown", e => {
    if (e.key==="Escape" && chapters.getAttribute("aria-expanded")==="true") {
      menu(false);
      chapters.focus();
    }
  });
  let current = -1, picked = -1;
  nav?.addEventListener("chapter-picked", e => {
    picked=links.indexOf(e.detail);
    current=-1;
    sync();
  });
  mobile.addEventListener("change", () => { menu(false); current=-1; sync(); });
  function sync() {
    const max = Math.max(1,root.scrollHeight-innerHeight);
    $("#bar").style.width = Math.min(100,100*scrollY/max)+"%";
    if (!links.length) return;
    let pos = 0;
    while (pos+1<headings.length && headings[pos+1].getBoundingClientRect().top<=(mobile.matches ? 86 : 125)) pos++;
    if (mobile.matches && scrollY>=max-1 && scrollY>0) {
      pos=picked>=0 ? picked : headings.length-1;
    } else picked=-1;
    if (pos===current) return;
    current=pos;
    chapters.querySelector("span").textContent = links[pos].textContent;
    links.forEach((link,i)=>{
      if (i===pos) link.setAttribute("aria-current","location");
      else link.removeAttribute("aria-current");
      link.hidden = link.dataset.chapter!=="0" && link.classList.contains("sub") && link.dataset.chapter!==links[pos].dataset.chapter;
    });
    for (const f of folds) f.expand(f.link.dataset.chapter===links[pos].dataset.chapter);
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
