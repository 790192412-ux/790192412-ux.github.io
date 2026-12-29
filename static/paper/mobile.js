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
  sizes.hidden = true
  font.setAttribute('aria-expanded', 'false')
  dock.hidden = !mobile.matches
  if (mobile.matches) {
    toc.hidden = !nav?.querySelector('a')
    if (nav) panel.append(nav)
    dock.append(font, sizes)
    font.append(label)
    if (files) { files.append(folder); dock.append(files) }
    dock.classList.remove('gone')
    previous = scrollY
    progress()
  } else {
    label.remove()
    folder.remove()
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
function remember(){
 try {sessionStorage.setItem(key,JSON.stringify([nav.scrollTop,nav.querySelector('[aria-current]')?.hash]))} catch {}
}
toc.onclick=()=>{
 if(files&&!$('#files').hidden) files.click()
 if(!sizes.hidden) font.click()
 if(!$('#library').hidden)$('#close').click()
 panel.showModal()
 toc.setAttribute('aria-expanded','true')
 const current=nav.querySelector('[aria-current]')
 let top, hash
 try { [top,hash]=JSON.parse(sessionStorage.getItem(key)||'[]') } catch {}
 if(current&&current.hash===hash)nav.scrollTop=top
 else if(current)nav.scrollTop+=current.getBoundingClientRect().top-nav.getBoundingClientRect().top-55
 progress()
}
panel.onclose=()=>{toc.setAttribute('aria-expanded','false');dock.classList.remove('gone')}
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
