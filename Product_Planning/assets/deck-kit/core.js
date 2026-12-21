window.DeckKit=(function createDeckKit(){
 const coreIndex=[...document.scripts].indexOf(document.currentScript)
 const base=document.currentScript.src, registry=new Map(), loading=new Map()
 function load(name){
  if(registry.has(name))return
  if(!/^[a-z][a-z-]*$/.test(name))throw Error(name)
  if(!loading.has(name))loading.set(name,new Promise(resolve=>{
   const script=document.createElement('script')
   script.src=new URL(name+'.js',base)
   script.onload=script.onerror=()=>{script.remove();loading.delete(name);resolve()}
   document.head.append(script)
  }))
  return loading.get(name)
 }
 function scope(d){
  const undo=[],listeners=new Map()
  function release(doc){listeners.get(doc)?.forEach(f=>f());listeners.delete(doc)}
  const s={cleanup:f=>undo.push(f),on(t,k,f,o){if(t===d&&k==='frame')s.bindFrame=doc=>f({detail:doc});t.addEventListener(k,f,o);const remove=()=>t.removeEventListener(k,f,o)
    if(t.nodeType===9&&t!==document){if(!listeners.has(t))listeners.set(t,[]);listeners.get(t).push(remove)}
    else undo.push(remove)},
   html(parent,markup){const t=document.createElement('template');t.innerHTML=markup.trim()
    const nodes=[...t.content.childNodes];parent.append(t.content);undo.push(()=>nodes.forEach(n=>n.remove()));return nodes[0]},
   css(text){const n=document.createElement('style');n.textContent=text;document.head.append(n);undo.push(()=>n.remove())},
   dispose(){s.dead=true;undo.reverse().forEach(f=>{try{f()}catch(e){console.warn(e)}})}}
  s.on(d,'unframe',e=>release(e.detail))
  s.cleanup(()=>[...listeners.keys()].forEach(release))
  return s
 }
 async function start({root='main',selector=':scope > section,:scope > iframe',plugins={},...options}={}){
  const stage=typeof root==='string'?document.querySelector(root):root
  const all=[...stage.querySelectorAll(selector)], params=new URLSearchParams(location.search)
  const role=params.get('deckRole')||'deck', pages=all.filter(p=>params.has('lightTable')||!p.hasAttribute('data-skip-presentation'))
  if(!pages.length)throw Error('没有可放映的页面')
  // Capture the authored deck before layout, steps and controls mutate the slides.
  const pristine=role==='deck' ? document.documentElement.outerHTML : null
  async function exportHTML(edits){
   if(!pristine||coreIndex<0)throw Error('请通过 Deck Kit 的启动脚本导出')
   const wanted=new Set([...Object.keys(plugins).filter(k=>plugins[k]),...active.keys(),...(options.exportPlugins||[])])
   for(const name of wanted){
    await load(name)
    const mod=registry.get(name)
    if(!mod)throw Error('组件加载失败，无法导出 '+name)
    mod.requires.forEach(dep=>wanted.add(dep))
   }
   const doc=new DOMParser().parseFromString(pristine,'text/html')
   const script=doc.scripts[coreIndex], data=doc.getElementById('deck-copy-edits')
   if(!script||!data)throw Error('缺少启动脚本或编辑数据区')
   const code=['window.DeckKit=('+createDeckKit.toString()+')();']
   for(const name of wanted){
    const {mount,requires}=registry.get(name)
    code.push('DeckKit.define('+JSON.stringify(name)+','+mount.toString()+','+JSON.stringify(requires)+');')
   }
   script.removeAttribute('src')
   script.removeAttribute('integrity')
   script.textContent=code.join('\n').replace(/<\/script/gi,'<\\/script')
   data.textContent=JSON.stringify(edits).replace(/</g,'\\u003c')
   return '<!doctype html>\n'+doc.documentElement.outerHTML
  }
  const original=all.map(p=>p.hidden), active=new Map()
  const d=Object.assign(new EventTarget(),{exportHTML,stage,all,pages,role,params,options,active,i:0,step:0,
   label:p=>p.dataset.slideLabel||p.querySelector('h1,h2')?.textContent||p.title||'未命名',
   count:i=>[i+1,pages.length].map(n=>String(n).padStart(2,'0')).join(' / '),
   emit:(type,detail)=>d.dispatchEvent(new CustomEvent(type,{detail})),
   go(i,step=0,context){
    if(!pages[i])return
    const before=d.page
    if(before!==pages[i])d.emit('leave',before)
    Object.assign(d,{i,page:pages[i],step:step<0&&!pages[i].querySelector('[data-step]')&&!pages[i].matches('[data-bridge]')?0:step,context})
    all.forEach(p=>p.hidden=p!==d.page)
    d.emit('change',before)
   },
   move(dir){if(!d.emitMove(dir))d.go(d.i+dir,dir<0?-1:0)},
   emitMove(dir){return !d.dispatchEvent(new CustomEvent('advance',{detail:dir,cancelable:true}))},
   url(r,i=0){const u=new URL(location.href);u.hash='';u.searchParams.set('deckRole',r);u.searchParams.set('page',i);return u.href},
   off(name){
    for(const [k,v] of active)if(v.requires.includes(name))d.off(k)
    active.get(name)?.dispose();active.delete(name);d.emit('plugins')
   },
   async use(name,opt=true){
    await load(name)
    const mod=registry.get(name)
    if(!mod){console.warn('未加载组件',name);return}
    for(const dep of mod.requires){if(!active.has(dep))await d.use(dep);if(!active.has(dep))return}
    if(active.has(name)||d.dead)return
    const s=scope(d);s.requires=mod.requires;active.set(name,s)
    try{mod.mount(d,s,opt);if(name!=='embed')for(const doc of d.docs?.values()||[])s.bindFrame?.(doc);d.emit('plugins',name)}catch(e){d.off(name);console.error(name,e)}
   },
   destroy(){d.dead=true;[...active.keys()].reverse().forEach(d.off);all.forEach((p,i)=>p.hidden=original[i])}
  })
  d.go(Number(params.get('page'))||0);if(!d.page)d.go(0)
  for(const [k,v] of Object.entries(plugins))if(v)await d.use(k,v)
  d.go(d.i,d.step,d.context)
  return d
 }
 return {start,define:(name,mount,requires=[])=>registry.set(name,{mount,requires})}
})()
