(() => {
  const $ = selector => document.querySelector(selector)
  const root = document.documentElement
  const tree = $('#files'), toggle = $('#showfiles'), panel = $('#library')
  const wide = matchMedia('(min-width:1111px)')
  const key = 'paper.navigation.' + (tree?.dataset.key || '')
  function read(k) {
    try { return JSON.parse(sessionStorage.getItem(k)) || {} } catch { return {} }
  }
  function save(k, state) {
    try { sessionStorage.setItem(k, JSON.stringify(state)) } catch {}
  }

  const art = $('#heroart'), artButton = $('#arttoggle')
  if (art) {
    function showCover(on) {
      art.hidden = !on
      artButton.textContent = on ? '− 收起头图' : '＋ 展开头图'
      artButton.setAttribute('aria-expanded',on)
    }
    showCover(read('paper.cover').open)
    artButton.onclick = () => { showCover(art.hidden); save('paper.cover',{open:!art.hidden}) }
  }

  const treeState = read(key)
  function updateToggle() {
    if (!tree) return
    const visible = !tree.hidden && panel.hidden
    toggle.setAttribute('aria-expanded',visible)
    toggle.title = (visible ? '收起' : '展开') + tree.getAttribute('aria-label')
    toggle.setAttribute('aria-label',toggle.title)
  }
  function showTree(on) {
    if (!tree) return
    if (!tree.hidden) treeState.scroll = tree.scrollTop
    tree.hidden = !on
    for (const el of document.querySelectorAll('.reader .hero,.reader article,.reader #outline,.reader footer')) el.inert=on && !wide.matches
    if (wide.matches) treeState.open = on
    updateToggle()
    if (on) {
      tree.scrollTop = treeState.scroll || 0
      const current = tree.querySelector('[aria-current]')
      if (current) {
        const a = current.getBoundingClientRect(), b = tree.getBoundingClientRect()
        if (a.top < b.top+34 || a.bottom > b.bottom) tree.scrollTop += a.top-b.top-b.height/3
      }
    }
    save(key,treeState)
  }
  if (tree) {
    treeState.groups ||= {}
    for (const group of tree.querySelectorAll('details')) {
      if (!group.querySelector('[aria-current]')) group.open = !!treeState.groups[group.dataset.dir]
      group.ontoggle = () => {
        treeState.groups[group.dataset.dir] = group.open
        save(key,treeState)
      }
    }
    showTree(wide.matches && !!treeState.open)
    toggle.onclick = () => {
      if (!panel.hidden) { closeSearch(); showTree(true); toggle.focus({preventScroll:true}) }
      else showTree(tree.hidden)
    }
    $('.dismiss').onclick = () => { showTree(false); toggle.focus({preventScroll:true}) }
    addEventListener('pagehide',()=>{
      if (!tree.hidden) treeState.scroll = tree.scrollTop
      save(key,treeState)
    })
    document.addEventListener('click',e=>{
      if (!wide.matches && !tree.hidden && !e.target.closest('#files,#showfiles')) showTree(false)
    })
  }

  const input = $('#search'), results = $('#search-results'), status = $('#feedback'), open = $('#open')
  const searchKey = 'paper.search', previous = read(searchKey)
  const page = location.pathname
  const urlPath = item => new URL(item.url,location.href).pathname
  function saveSearch(next='') {
    save(searchKey,{q:input.value,top:results.scrollTop,next})
  }
  let indexPromise, revision = 0
  async function draw(top=0) {
    const request = ++revision
    const q = input.value.trim().toLowerCase()
    results.replaceChildren()
    if (!q) {
      status.textContent = '输入关键词，按空格组合多个词'
      return
    }
    status.textContent = '正在搜索…'
    let catalog
    try {
      indexPromise ||= fetch(input.dataset.index).then(response=>{
        if (!response.ok) throw Error()
        return response.json()
      })
      catalog = await indexPromise
    } catch {
      indexPromise = null
      if (request===revision) status.textContent = '搜索暂不可用，请稍后重试。'
      return
    }
    if (request!==revision) return
  const words=q.split(/\s+/)
  const list=catalog.map(i=>{
   let body=i.body.replace(/\s+/g,' ').trim()
   if(body.startsWith(i.title))body=body.slice(i.title.length).trim()
   body=body.replace(/^.{0,95}?类型[：:].{0,18}?说明[：:]\s*/,'').replace(/^[^\p{L}\p{N}“《「]+/u,'')
   return {...i,body}
  }).filter(i=>words.every(w=>(i.title+' '+i.body).toLowerCase().includes(w)))
  list.sort((a,b)=>Number(b.title.toLowerCase().includes(q))-Number(a.title.toLowerCase().includes(q)))
  status.textContent=list.length?list.length+' 条结果':'没有匹配的内容，试试更短的词。'
  const terms=new RegExp('('+words.map(w=>w.replace(/[.*+?^$()|[\]\\]/g,'\\$&')).join('|')+')','ig')
  function mark(node,text){
   text.split(terms).forEach((piece,i)=>{
    if(i%2){const m=document.createElement('mark');m.textContent=piece;node.append(m)}
    else node.append(piece)
   })
  }
  for(const item of list){
   const a=document.createElement('a'),cat=document.createElement('small'),title=document.createElement('strong'),desc=document.createElement('span')
   a.href=item.url
   cat.textContent=item.group
   if(urlPath(item)===page){cat.textContent+=' · 当前页';a.setAttribute('aria-current','page')}
   mark(title,item.title)
   const p=item.body.toLowerCase().indexOf(words[0]),from=Math.max(0,p-9)
   mark(desc,(from?'…':'')+item.body.slice(from,from+48)+(item.body.length>from+48?'…':''))
   a.append(cat,title,desc)
   a.onclick=e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey)return
    if(urlPath(item)===page){e.preventDefault();if(root.dataset.docked==='full')closeSearch();return}
    saveSearch(urlPath(item))
   }
   results.append(a)
  }
  results.scrollTop = top
 }

  function layout() {
    const dock = panel.hidden ? '' : wide.matches && document.body.classList.contains('reader') ? 'right' : 'full'
    root.dataset.docked = dock
    for (const el of document.querySelectorAll('main > :not(#library)')) el.inert = dock==='full' || (!wide.matches && tree && !tree.hidden && el!==tree)
    updateToggle()
    open.setAttribute('aria-expanded',!panel.hidden)
  }
  function showSearch(focus=true) {
    if (panel.hidden) {
      if (!wide.matches) showTree(false)
      panel.hidden=false
      layout()
      draw(read(searchKey).top || 0)
    }
    if (focus) { input.focus({preventScroll:true}); input.select() }
  }
  function closeSearch() {
    saveSearch()
    panel.hidden=true
    layout()
    open.focus({preventScroll:true})
  }
  open.onclick = () => panel.hidden ? showSearch() : closeSearch()
  $('#close').onclick = closeSearch
  input.oninput = () => { draw(); saveSearch() }
  input.onkeydown = e => {
    if (e.key==='Enter' && !e.isComposing) results.querySelector('a')?.click()
  }
  document.addEventListener('keydown', e => {
    if (e.key==='Escape') {
      if (!panel.hidden) { e.preventDefault(); closeSearch() }
      else if (!wide.matches && tree && !tree.hidden) showTree(false)
    }
    if (document.querySelector('#sheet[open]')) return
    if (e.key==='/' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.matches('input,select,textarea,[contenteditable]')) {
      e.preventDefault()
      showSearch()
    }
  })
  wide.addEventListener('change',()=>{showTree(wide.matches && !!treeState.open); layout()})
  input.value=previous.q || ''
  if(previous.next===page && wide.matches && document.body.classList.contains('reader')) showSearch(false)
  if(previous.next) save(searchKey,{...previous,next:''})
  addEventListener('pageshow',e=>{if(e.persisted) layout()})
})()
