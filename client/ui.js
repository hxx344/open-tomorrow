import {ROLES} from '../shared/catalog.js'
export const $=s=>document.querySelector(s)
export const hide=(s,v)=>{$(s).hidden=v}
const icons=__ICONS__
export const icon=(name,size=20)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]||icons.Package}</svg>`
export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
export const key=v=>`<kbd>${v}</kbd>`
export const btn=(act,body,cl='',attrs='')=>`<button type="button" data-do="${act}" class="${cl}" ${attrs}>${body}</button>`
export const ib=(act,label,image,cl='')=>btn(act,icon(image),'iconbtn '+cl,`title="${label}" aria-label="${label}"`)
export const head=(title,sub='')=>`<header><h2>${title}</h2><small>${sub}</small>${ib('close','返回 (Esc)','X')}</header>`
export const time=hour=>[Math.floor(hour)%24,Math.floor(hour*60)%60].map(n=>String(n).padStart(2,'0')).join(':')
export const color=Object.fromEntries(Object.entries(ROLES).map(([key,role])=>[key,role.color]))
export function toast(msg,bad=false){
  const root=$('#toasts'),node=document.createElement('div')
  node.textContent=msg
  if(bad)node.className='bad'
  while(root.children.length>=3)root.firstElementChild.remove()
  root.append(node)
  setTimeout(()=>node.remove(),bad?4300:3200)
}
const prefKey=k=>k==='saves'||k.startsWith('guide.')?'bastion.depot-v4.'+k:'bastion.'+k
export const pref={
  get(k,def){try{return JSON.parse(localStorage.getItem(prefKey(k)))??def}catch{return def}},
  set(k,v){try{localStorage.setItem(prefKey(k),JSON.stringify(v))}catch{toast('当前浏览器未允许保存，下次打开时可能无法找回席位。',true)}}
}
export function layout(body,cl=''){
  const root=$('#layer')
  root.className=cl
  root.hidden=!body
  root.innerHTML=body?`<section role="dialog" aria-modal="true" class="panel">${body}</section>`:''
  $('#start').inert=!!body
  $('#hud').inert=!!body
}
export function updateHtml(el,html){
  // Keep the click target alive when a live counter changes mid-press.
  if(el._html!==html&&!el.querySelector('button:active')){
    el.innerHTML=html
    el._html=html
  }
}
export function listenButton(callback){
  document.addEventListener('click',e=>{
    const b=e.target.closest('button[data-do]')
    if(b&&!b.disabled)callback(...b.dataset.do.split(':'),b)
  })
}
