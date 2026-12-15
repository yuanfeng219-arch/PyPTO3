/* Shared accessible dropdown presentation; native selects remain controller inputs. */
(()=>{'use strict';let active=null,queued=0;
const arrow='<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
const panel=document.createElement('div');panel.className='explorer-dropdown-menu';panel.hidden=true;panel.setAttribute('role','listbox');document.body.append(panel);
function close(){if(active)active.button.setAttribute('aria-expanded','false');panel.hidden=true;active=null;}
function open(select,button){if(active?.select===select){close();return;}close();active={select,button};button.setAttribute('aria-expanded','true');

panel.replaceChildren();panel.setAttribute('aria-label',button.getAttribute('aria-label'));[...select.options].forEach((option,index)=>{if(select.matches('[data-compute-task]')&&option.parentElement.tagName==='OPTGROUP'&&option===option.parentElement.firstElementChild){const heading=document.createElement('div');heading.className='explorer-dropdown-group';heading.textContent=option.parentElement.label;panel.append(heading);}const item=document.createElement('button');item.type='button';item.role='option';item.textContent=option.textContent;item.disabled=option.disabled;item.setAttribute('aria-selected',String(index===select.selectedIndex));item.onclick=()=>{select.selectedIndex=index;close();select.dispatchEvent(new Event('change',{bubbles:true}));sync();if(button.isConnected)button.focus();};panel.append(item);});panel.hidden=false;const r=button.getBoundingClientRect(),w=Math.min(320,Math.max(150,r.width));panel.style.width=w+'px';panel.style.left=Math.min(innerWidth-w-12,Math.max(12,r.left))+'px';panel.style.top=Math.max(12,Math.min(innerHeight-panel.offsetHeight-12,r.bottom+6))+'px';const selected=panel.querySelector('[aria-selected="true"]');selected?.focus();if(select.matches('[data-compute-task]'))selected?.scrollIntoView({block:'center'});}
// A Work Item menu owns Escape before the embedded host can dismiss the investigation.
panel.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !globalThis.PtoStoryPipeline || !active?.select.matches('[data-qp-select-item]')) return;
  event.stopPropagation();
  event.preventDefault();
  const button=active.button;
  close();
  button.focus();
});
function sync(){queued=0;if(active&&!active.select.isConnected)close();document.querySelectorAll('.viz2 select').forEach(select=>{if(select.multiple)return;let button=select.nextElementSibling;if(!button?.classList.contains('explorer-dropdown-trigger')){button=document.createElement('button');button.type='button';button.className='explorer-dropdown-trigger';button.setAttribute('aria-haspopup','listbox');button.setAttribute('aria-expanded','false');select.after(button);select.classList.add('explorer-native-select');select.tabIndex=-1;select.setAttribute('aria-hidden','true');button.onclick=()=>open(select,button);select.addEventListener('change',()=>sync());}const text=select.dataset.displayLabel||(select.selectedOptions[0]?.textContent||'选择');if(button.dataset.value!==text){button.dataset.value=text;button.replaceChildren();const value=document.createElement('span');value.textContent=text;button.append(value);button.insertAdjacentHTML('beforeend',arrow);}const label=select.getAttribute('aria-label')||select.closest('label')?.childNodes[0]?.textContent?.trim()||select.dataset.qkRequest!==undefined&&'Request'||'选择';button.setAttribute('aria-label',label+'：'+text);button.disabled=select.disabled;});}
window.PtoExplorerDropdowns=Object.freeze({flush:sync});
new MutationObserver(()=>{if(!queued)queued=requestAnimationFrame(sync);}).observe(document.getElementById('ideWorkarea'),{childList:true,subtree:true,attributes:true,attributeFilter:['data-display-label']});
document.addEventListener('pointerdown',e=>{if(active&&!panel.contains(e.target)&&!active.button.contains(e.target))close();});document.addEventListener('keydown',e=>{if(!active)return;if(e.key==='Escape'){const b=active.button;close();b.focus();e.preventDefault();}if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){const items=[...panel.querySelectorAll('button:not(:disabled)')],i=items.indexOf(document.activeElement),n=e.key==='Home'?0:e.key==='End'?items.length-1:(i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length;items[n]?.focus();e.preventDefault();}});window.addEventListener('resize',()=>{
  if(active && globalThis.PtoStoryPipeline && active.select.matches('[data-qp-select-item]')){
    const r=active.button.getBoundingClientRect();
    panel.style.top=Math.max(12,Math.min(innerHeight-panel.offsetHeight-12,r.bottom+6))+'px';
    panel.style.left=Math.min(innerWidth-panel.offsetWidth-12,Math.max(12,r.left))+'px';
    return;
  }
  close();
});sync();
})();
