(() => {
const $ = selector => document.querySelector(selector)
const root = document.documentElement
const mobile = matchMedia('(max-width:800px)')
const nav = $('#TableOfContents')
const panel = $('#sheet'), dock = $('#dock'), toc = $('#listButton'), handle = $('#grip')
const files = $('#showfiles'), font = $('#font'), sizes = $('#sizes')
const key = 'toc:' + location.pathname
const label = document.createElement('span')
label.textContent = '字号'
const folder = document.createElement('span')
folder.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 7V5a1 1 0 0 1 1-1H9l2.5 3h9a1 1 0 0 1 1 1v10a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2V7Zm0 3h19"/></svg> 栏目目录'
folder.style.display = 'contents'
const controls = [font, sizes, files, nav].filter(Boolean)
const slots = controls.map(el => {
  const slot = document.createComment(el.id)
  el.before(slot)
  return slot
})
let previous = scrollY
function layout() {
  if (panel.open) panel.close()
  if(nav)nav.hidden=false
  sizes.hidden = true
  font.setAttribute('aria-expanded', 'false')
  dock.hidden = !mobile.matches
  if (mobile.matches) {
    toc.hidden = !nav?.querySelector('a')
    if (nav) panel.append(nav)
    dock.append(font, sizes)
    font.append(label)
    if (files) { files.append(folder); dock.append(files); files.setAttribute('aria-controls','sheet') }
    dock.classList.remove('gone')
    previous = scrollY
    progress()
  } else {
    label.remove()
    folder.remove()
    files?.setAttribute('aria-controls','files')
    controls.forEach((el, i) => slots[i].after(el))
  }
}
mobile.addEventListener('change',layout)
layout()
function progress(){
 if (!mobile.matches) return
 const pct=Math.round(100*scrollY/Math.max(1,root.scrollHeight-innerHeight))
 $('#percent').textContent=Math.min(100,Math.max(0,pct))+'%'
 if(Math.abs(scrollY-previous)>7){
  dock.classList.toggle('gone',scrollY>previous && scrollY>85 && scrollY+innerHeight<root.scrollHeight-20 && sizes.hidden && !panel.open)
  previous=scrollY
 }
}
addEventListener('scroll',progress,{passive:true});progress()
// Keep the desktop file tree in place. Mobile shares one dialog for both directories.
const library = document.createElement('nav')
library.id = 'articleIndex'
library.hidden = true
const title = $('#sheetTitle')
const meter = $('#percent')
if (files) {
 const tree = $('#files')
 const groups = tree.querySelector('.branches').cloneNode(true)
 library.append(groups)
 panel.append(library)
 const localKey='mobile.groups:'+tree.dataset.key
 let state={}
 try { state=JSON.parse(sessionStorage.getItem(localKey)||'{}') || {} } catch {}
 for(const group of groups.querySelectorAll('details')){
   group.open=!!group.querySelector('[aria-current]')||!!state[group.dataset.dir]
   group.ontoggle=()=>{
     state[group.dataset.dir]=group.open
     try { sessionStorage.setItem(localKey,JSON.stringify(state)) } catch {}
   }
 }
 const here=library.querySelector('a[aria-current]')
 if(here){
   here.removeAttribute('href')
   here.setAttribute('aria-disabled','true')
   here.insertAdjacentHTML('beforeend','<small>当前</small>')
 }
 files.addEventListener('click',e=>{
   if(!mobile.matches)return
   e.stopImmediatePropagation()
   if(!sizes.hidden)font.click()
   if(nav) nav.hidden=true
   library.hidden=false
   title.textContent='栏目目录'
   meter.textContent=tree.getAttribute('aria-label').replace(/目录$/,'')
   files.setAttribute('aria-expanded','true')
   panel.showModal()
   if(here){
    here.closest('details').open=true
    library.scrollTop=0
    if(here.getBoundingClientRect().bottom>library.getBoundingClientRect().bottom-16)
      library.scrollTop=here.getBoundingClientRect().top-library.getBoundingClientRect().top-library.clientHeight*.32
   }
 },true)
 library.addEventListener('click',e=>{
   const a=e.target.closest('a[href]')
   if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return
   e.preventDefault()
   window.location.assign(a.href)
 })
}
function remember(){
 if(!library.hidden)return
 try {sessionStorage.setItem(key,JSON.stringify([nav.scrollTop,nav.querySelector('[aria-current]')?.hash]))} catch {}
}
toc.onclick=()=>{
 if(nav) nav.hidden=false
 library.hidden=true
 title.textContent='本文目录'
 if(files&&!$('#files').hidden) files.click()
 if(!sizes.hidden) font.click()
 if(!$('#library').hidden)$('#close').click()
 panel.showModal()
 toc.setAttribute('aria-expanded','true')
 const current=nav.querySelector('[aria-current]')
 if(current?.hidden){
  const row=[...nav.querySelectorAll('.toc-row')].find(el=>el.querySelector('a').dataset.chapter===current.dataset.chapter)
  row?.querySelector('button[aria-expanded="false"]')?.click()
 }
 let top, hash
 try { [top,hash]=JSON.parse(sessionStorage.getItem(key)||'[]') } catch {}
 if(current&&current.hash===hash)nav.scrollTop=top
 if(current && (current.hash!==hash || current.getBoundingClientRect().bottom>nav.getBoundingClientRect().bottom || current.getBoundingClientRect().top<nav.getBoundingClientRect().top))nav.scrollTop+=current.getBoundingClientRect().top-nav.getBoundingClientRect().top-55
 progress()
}
panel.onclose=()=>{
 if(nav) nav.hidden=false
 library.hidden=true
 files?.setAttribute('aria-expanded','false')
 toc.setAttribute('aria-expanded','false');dock.classList.remove('gone')}
function close(){remember();panel.close()}
$('#exitSheet').onclick=close
panel.oncancel=remember
panel.onclick=e=>{
 const b=panel.getBoundingClientRect()
 if(e.target===panel&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))close()
}
nav?.addEventListener('click',e=>{
 if(!panel.open)return
 const link=e.target.closest('a');if(!link)return
 e.preventDefault()
 const id=decodeURIComponent(link.hash.slice(1))
 close()
 const target=document.getElementById(id)
 if(target){
  history.replaceState(history.state,'',link.hash)
  window.scrollTo({top:scrollY+target.getBoundingClientRect().top-72,behavior:'instant'})
  nav.dispatchEvent(new CustomEvent('chapter-picked',{detail:link}))
  requestAnimationFrame(()=>dock.classList.remove('gone'))
 }
})
function tall(on){panel.classList.toggle('tall',on);handle.setAttribute('aria-expanded',on)}
let startY,startH,drag=false
handle.onpointerdown=e=>{startY=e.clientY;startH=panel.offsetHeight;drag=false;handle.setPointerCapture(e.pointerId)}
handle.onpointermove=e=>{
 if(!handle.hasPointerCapture(e.pointerId))return
 let dy=startY-e.clientY
 if(Math.abs(dy)>6)drag=true
 if(drag)panel.style.height=Math.max(110,Math.min(innerHeight*.87,startH+dy))+'px'
}
handle.onpointerup=e=>{
 panel.style.height=''
 if(!drag)return
 const h=(startH+startY-e.clientY)/innerHeight
 if(h<.34)close();else tall(h>.65)
}
handle.onpointercancel=()=>{panel.style.height='';drag=false}
handle.onclick=e=>{if(!drag||!e.detail)tall(!panel.classList.contains('tall'));drag=false}

})()
