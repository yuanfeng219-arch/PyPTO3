DeckKit.define('editor',(d,s,opt)=>{
if(!document.querySelector('#deck-copy-edits')){console.warn('缺少文案数据区');return}
const fields = [
  ['font-size','字号',1],['font-weight','字重',1,1000,''],
  ['line-height','行高',0],['letter-spacing','字距',-100],
  ['width','宽度',0],['gap','元素间距',0],
  ['margin-top','上间距',-5000],['margin-bottom','下间距',-5000],
  ['margin-left','左间距',-5000],['margin-right','右间距',-5000],
]
const allowed = new Set(['color',...fields.map(f=>f[0])])
let panel,selection
if(d.role==='deck'){
  s.html(d.nav.querySelector('.deck-editor-controls'),`
    <button type="button" id="deck-edit-toggle" aria-pressed="false">编辑</button>
    <span id="deck-edit-status" role="status" aria-live="polite"></span>`)
  panel=s.html(document.body,`<aside id="deck-inspector" hidden data-interactive aria-label="编辑幻灯片">
    <header><strong>编辑幻灯片</strong><button id="edit-side" title="切换面板位置">移至左侧</button></header>
    <div class="actions"><button id="edit-undo" title="⌘ / Ctrl + Z">撤销</button><button id="edit-redo" title="⌘ / Ctrl + Shift + Z">重做</button></div>
    <p id="edit-tip">单击选择元素，双击修改文字。</p>
    <section hidden>
      <header><strong id="edit-name"></strong><button id="edit-parent">选中外层</button></header>
      <label>文字颜色<input type="color" data-prop="color"></label>
      <div class="fields">${fields.map(([key,label,min,max=10000,unit='px'])=>`<label>${label}<input data-prop="${key}" type="number" min="${min}" max="${max}" step="any" placeholder="自动" title="${label} ${unit}"></label>`).join('')}</div>
      <p>除字重外，数值单位为像素。清空可恢复原样。</p>
      <button id="edit-reset">恢复所选元素样式</button>
    </section>
    <footer><button id="edit-export">导出 HTML</button><button id="deck-edit-bind">写回原文件</button></footer>
    <small role="status"></small>
  </aside>`)
  s.css(`
    #deck-inspector[hidden],#deck-inspector [hidden],body:is(.is-presenting,.is-audience,.light-table-open,.light-table-flight) #deck-inspector{display:none!important}
    #deck-inspector{position:fixed;z-index:2147483600;right:14px;bottom:calc(var(--deck-footer-height) + 12px);max-height:calc(100dvh - var(--deck-footer-height) - 34px);overflow:auto;width:min(272px,94vw);padding:16px;border:1px solid #40434b;border-radius:14px;color:#f2f4fa;background:#1b1d23;box-shadow:0 12px 48px #0005;font:13px/1.5 system-ui;text-align:left}
    #deck-inspector.left{right:auto;left:14px}
    #deck-inspector,#deck-inspector *{box-sizing:border-box}
    #deck-inspector :is(header,footer,.actions,label){display:flex;align-items:center;justify-content:space-between;gap:6px}
    #deck-inspector :is(footer,.actions){margin-top:12px}
    #deck-inspector button,#deck-inspector input{font:inherit;color:inherit;background:#2a2d35;border:1px solid #434751;border-radius:6px;padding:5px 8px}
    #deck-inspector button{cursor:pointer;white-space:nowrap}
    #deck-inspector button:disabled{opacity:.4;cursor:default}
    #deck-inspector :is(.actions,footer) button{flex:1}
    #deck-inspector button:hover:enabled{border-color:#9cbcff}
    #deck-inspector #edit-export{background:#b5ceff;color:#132342;font-weight:600}
    #deck-inspector .fields{display:grid;grid-template-columns:1fr 1fr;gap:8px}
    #deck-inspector label{font-size:12px;color:#d5d9e4;white-space:nowrap}
    #deck-inspector input{width:60px;min-width:0;padding:4px;color:white;background:#121419}
    #deck-inspector input[type=color]{height:30px;width:50%;margin:10px 0}
    #deck-inspector p,#deck-inspector small{font:12px/1.6 system-ui;color:#b3bdcc;margin:10px 0}
    #deck-inspector small:not(:empty){display:block;margin-bottom:0}
    #deck-inspector section{position:static;display:block;padding:12px 0 0;border-top:1px solid #383c46}
    #deck-inspector strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    #deck-edit-status{min-width:0;overflow:hidden;text-overflow:ellipsis}
  `)
}
/* Copy edits are stored in the deck HTML. Story renderers still own their markup and state. */
const DeckLocalEditor = (() => {
  const chrome = 'script,style,template,pre,code,input,textarea,select,output,.deck-mast,[data-deck-control-source],.controls,.transport,.local-navigation,[data-controls],.topbar,.dock,.overview,.shortcut-help,.proto-bar,.ha-nav';
  const copy = 'h1,h2,h3,h4,h5,h6,p,li,dt,dd,figcaption,th,td,summary,span,strong,b,em,small,label,div,button,text,tspan,aside.notes,[data-copy-id]';

  function mountSurface(root, onEdit, onSelect) {
    const doc = root.ownerDocument;
    const previous = new WeakMap();
    let entries = [];
    let enabled = false;
    let input;
    const style = doc.createElement('style');
    style.textContent = `
      .deck-copy-enabled [data-copy-surface] [data-copy-id] {pointer-events:bounding-box;cursor:text}
      .deck-copy-selected {outline:2px solid #819efe!important;outline-offset:3px}
      .deck-copy-hover {outline:1px dashed #819efe;outline-offset:2px}
      .deck-copy-input {position:fixed;z-index:2147483647;box-sizing:border-box;margin:0;padding:2px 6px;
        color:#eff1f4;background:#17191f;border:1px solid #819efe;border-radius:4px}
    `;
    doc.head.append(style);

    function textNodes(element) {
      return [...element.childNodes].filter(node => node.nodeType === 3);
    }

    function locator(element) {
      if (element.dataset.copyId) return element.dataset.copyId;
      const path = [];
      for (let node = element; node !== root; node = node.parentElement) {
        path.unshift([node.localName,[...node.parentElement.children].indexOf(node)]);
      }
      return path;
    }

    function locate(path) {
      if (typeof path === 'string') return [...root.querySelectorAll('[data-copy-id="' + CSS.escape(path) + '"]')];
      let element = root;
      for (const [tag,index] of path) {
        element = element.children[index];
        if (element?.localName !== tag) return [];
      }
      return [element];
    }

    // Remember inline declarations so undo also restores inherited and responsive values.
    const styled = new Map(), changedText = new Set();
    function apply() {
      const liveText = new Set(), liveStyles = new Map();
      for (const {path,part,original,value,prop} of entries) {
        for (const element of locate(path)) {
          if (prop) {
            if (!allowed.has(prop) || !CSS.supports(prop,value)) continue;
            if (!liveStyles.has(element)) liveStyles.set(element,new Set());
            liveStyles.get(element).add(prop);
            if (!styled.has(element)) styled.set(element,new Map());
            const style=element.style, originals=styled.get(element);
            if (!originals.has(prop)) originals.set(prop,[style.getPropertyValue(prop),style.getPropertyPriority(prop)]);
            style.setProperty(prop,value,'important');
            continue;
          }
          const node = textNodes(element)[part];
          if (!node) continue;
          const last = previous.get(node);
          if ((last?.value === node.data ? last.original : node.data) !== original) continue;
          liveText.add(node);
          changedText.add(node);
          previous.set(node,{original,value});
          if (node.data !== value) node.data = value;
        }
      }
      for (const node of changedText) if (!liveText.has(node)) {
        const last=previous.get(node);
        if (node.data===last.value) node.data=last.original;
        previous.delete(node);
        changedText.delete(node);
      }
      for (const [element,props] of styled) {
        for (const [prop,[value,priority]] of props) if (!liveStyles.get(element)?.has(prop)) {
          element.style.setProperty(prop,value,priority);
          props.delete(prop);
        }
        if (!props.size) styled.delete(element);
      }
    }

    function selectable(event) {
      if (!enabled) return;
      const el=event.target.closest?.(copy+',article,aside,section,header,footer,figure,ul,ol,blockquote,img,table,svg');
      if (el && el!==root && root.contains(el) && !el.closest(chrome+',a,button,[role="button"],[hidden],[inert],[aria-hidden="true"]')) return el;
    }
    function select(element) {
      onSelect(element && {element,root,path:locator(element),select});
    }
    s.on(root,'click',event=>{
      if (!enabled) return;
      const element=selectable(event);
      if (element) {
        event.preventDefault();
        event.stopPropagation();
      }
      select(element);
    },true);
    // Captions may be recreated as the story advances. Attributes and animation frames
    // that only change style do not trigger this observer.
    const observer = new MutationObserver(apply);
    function sync(nextEnabled, edits) {
      enabled = nextEnabled;
      root.classList.toggle('deck-copy-enabled',enabled);
      if (!enabled) {
        hovered?.classList.remove('deck-copy-hover');
        hovered = null;
        input?.blur();
      }
      observer.disconnect();
      entries = Object.values(edits);
      apply();
      if (entries.length) observer.observe(root,{subtree:true,childList:true,characterData:true});
    }

    function editable(event) {
      if (!enabled) return;
      const element = event.target.closest?.(copy);
      if (!element || !root.contains(element) || element.closest(chrome) ||
          element.closest('[hidden],[inert]') || !textNodes(element).some(node => node.data.trim())) return;
      if (!element.hasAttribute('data-copy-id') && element.closest('a,button,[role="button"]')) return;
      return element;
    }

    let hovered;
    s.on(root,'pointermove',event => {
      const next = selectable(event);
      if (next === hovered) return;
      hovered?.classList.remove('deck-copy-hover');
      hovered = next;
      hovered?.classList.add('deck-copy-hover');
    });
    s.on(root,'pointerleave',() => {
      hovered?.classList.remove('deck-copy-hover');
      hovered = null;
    });

    s.on(root,'dblclick',event => {
      const element = editable(event);
      if (!element) return;
      select(element);
      const nodes = textNodes(element);
      const caret = doc.caretRangeFromPoint?.(event.clientX,event.clientY)?.startContainer;
      const node = nodes.includes(caret) && caret.data.trim() ? caret : nodes.find(item => item.data.trim());
      const path = locator(element);
      const part = nodes.indexOf(node);
      event.preventDefault();
      event.stopPropagation();
      const bounds = doc.createRange();
      bounds.selectNode(node);
      const textRect = bounds.getBoundingClientRect();
      const rect = textRect.width ? textRect : element.getBoundingClientRect();
      const computed = doc.defaultView.getComputedStyle(element);
      const field = doc.createElement('input');
      field.type = 'text';
      field.className = 'deck-copy-input';
      field.setAttribute('aria-label','编辑文字');
      const before = node.data;
      const last = previous.get(node);
      const original = last?.value === before ? last.original : before;
      field.value = before.trim();
      const width = Math.min(Math.max(180,rect.width + 18),doc.documentElement.clientWidth - 16);
      Object.assign(field.style,{
        left:Math.max(8,Math.min(rect.left - 4,doc.documentElement.clientWidth - width - 8))+'px',
        top:Math.max(0,rect.top - 3)+'px',width:width+'px',height:Math.max(26,rect.height + 6)+'px',
        fontFamily:computed.fontFamily,fontSize:Math.max(13,rect.height * .75)+'px',
      });
      function finish(commit) {
        if (input !== field) return;
        input = null;
        const content = field.value.trim();
        field.remove();
        if (!commit || !content || content === before.trim()) return;
        const value = before.match(/^\s*/)[0] + content + before.match(/\s*$/)[0];
        onEdit({path,part,original,value});
      }
      field.addEventListener('blur',() => finish(true));
      field.addEventListener('keydown',event => {
        event.stopPropagation();
        if (event.isComposing || event.keyCode === 229) return;
        if (!['Enter','Escape'].includes(event.key) &&
            !((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's')) return;
        event.preventDefault();
        finish(event.key !== 'Escape');
      });
      doc.body.append(field);
      input = field;
      field.focus({preventScroll:true});
      field.select();
    },true);
    s.cleanup(()=>{input?.remove();input=null;sync(false,{});observer.disconnect();style.remove();root.classList.remove('deck-copy-enabled');hovered?.classList.remove('deck-copy-hover')});return {sync};
  }

  function mountDeck({slides,role,page,isPresenting = () => false}) {
    const source = document.querySelector('#deck-copy-edits');
    const edits = JSON.parse(source.textContent);
    const original = d.originalEdits ??= JSON.parse(source.textContent);
    const undo = d.editUndo ??= [], redo = d.editRedo ??= [];
    const draftKey = 'deck:draft:v2:' + location.pathname;
    let draftSafe = true;
    const q = selector => panel?.querySelector(selector);
    const editKey = e => JSON.stringify(e.prop ? [e.path,'style',e.prop] : [e.path,e.part,e.original]);
    const saved = d.savedEdits??=new Map();
    const pending = d.pendingEdits??=new Map();
    const surfaces = new Map();
    const enabledButton = document.querySelector('#deck-edit-toggle');
    const saveButton = document.querySelector('#deck-edit-bind');
    const status = document.querySelector('#deck-edit-status');
    const external = document.querySelector('img[src]:not([src^="data:"]),video[src],audio[src],iframe[src]:not([srcdoc]),link[rel="stylesheet"][href]');
    const fileName = decodeURIComponent(location.pathname.split('/').pop());

    const canWrite = typeof window.showOpenFilePicker === 'function';
    const block = /(<script type="application\/json" id="deck-copy-edits">)([\s\S]*?)(<\/script>)/;
    const localOrigin = /^https?:$/.test(location.protocol) && ['127.0.0.1','localhost'].includes(location.hostname);
    let enabled = false;
    let handle, busy = false;
    let localMode = false, localActive = false;
    const autoWrite = () => Boolean(handle) || (localMode && localActive);

    function syncPage(index) {
      const slide = slides[index];
      const embedded = slide.matches('iframe');
      const root = embedded ? slide.contentDocument?.querySelector('main, #slide, body') : slide;
      if (!root) return;
      if (index !== page() && !edits[index] && !surfaces.has(index)) return;
      if (surfaces.get(index)?.root !== root) {
        surfaces.set(index,{root,editor:mountSurface(root,edit => stage(index,edit),choose)});
      }
      surfaces.get(index).editor.sync(enabled && !isPresenting() && index === page(),edits[index] ?? {});
    }

    function refresh() {
      if (!enabled || isPresenting() || selection?.root !== surfaces.get(page())?.root) choose(null);
      slides.forEach((_,index) => syncPage(index));
    }

    function setStatus(label,description=label) {
      if (!panel) return;
      status.textContent=label;
      status.title=description;
      q('small').textContent=description;
    }
    function updateControls() {
      if (!panel) return;
      enabledButton.textContent=enabled?'完成':'编辑';
      enabledButton.setAttribute('aria-pressed',String(enabled));
      panel.hidden=!enabled;
      saveButton.hidden=localMode?false:!canWrite;
      saveButton.disabled=busy;
      if (localMode) {
        saveButton.textContent=localActive?'暂停自动写回':'恢复自动写回';
        saveButton.title=localActive?'暂停后修改只保存在浏览器草稿':'恢复后修改将自动写回原 HTML 文件';
      } else {
        saveButton.textContent=handle?'停止写回':'写回原文件';
        saveButton.title=handle?'停止自动写回':'选择当前文件，后续修改将自动写入，直到停止或关闭页面';
      }
      q('#edit-undo').disabled=!undo.length;
      q('#edit-redo').disabled=!redo.length;
    }
    function persist() {
      try {
        if (pending.size) localStorage.setItem(draftKey,JSON.stringify([...pending].map(([id,change])=>({...change,base:saved.get(id)}))));
        else localStorage.removeItem(draftKey);
        draftSafe=true;
        if (!autoWrite()) setStatus(pending.size?'草稿已保存':'',pending.size?'草稿保存在此浏览器。导出后可分享。':'');
      } catch {
        draftSafe=false;
        setStatus('请导出','浏览器无法保存草稿，请在关闭前导出 HTML。');
      }
    }
    function restore() {
      if (pending.size) { if (panel) persist(); return; }
      try {
        const draft=JSON.parse(localStorage.getItem(draftKey)||'[]');
        let skipped=0;
        for (const {index,key,entry,base} of draft) {
          if (!Number.isInteger(index)||!slides[index]||typeof key!=='string'||!key.startsWith('[')) continue;
          const value=original[index]?.[key]?.value;
          if (value===entry?.value) continue;
          if (value!==base) { skipped++; continue; }
          if (panel && d.pages.includes(slides[index])) undo.push([{index,key,before:original[index]?.[key],after:entry}]);
          record(index,key,entry);
        }
        if (pending.size) {
          serialize();
          setStatus('已恢复草稿','已恢复此浏览器中的修改，原文件未变。');
        }
        if (skipped) setStatus('部分未恢复','原文件已变化，跳过了 '+skipped+' 处冲突。');
      } catch {
        setStatus('草稿不可用','无法读取本机草稿，请及时导出。');
      }
    }
    function serialize() {
      source.textContent=JSON.stringify(edits).replace(/</g,'\\u003c');
    }
    function record(index,key,entry) {
      const changes=edits[index]??={};
      const id=JSON.stringify([index,key]);
      if (!saved.has(id)) saved.set(id,original[index]?.[key]?.value);
      if (entry) changes[key]=entry; else delete changes[key];
      if (!busy && saved.get(id)===entry?.value) pending.delete(id);
      else pending.set(id,{index,key,entry});
    }
    function applyGroup(group,forward) {
      const index=group[0].index;
      if (index!==page() && d.pages.includes(slides[index])) d.go(d.pages.indexOf(slides[index]));
      for (const item of group) record(index,item.key,forward?item.after:item.before);
      serialize();
      syncPage(index);
      persist();
      showSelection();
      updateControls();
      if (autoWrite()) void write();
    }
    function stage(index,edit) {
      const group=[];
      for (const item of [edit].flat()) {
        const key=editKey(item),before=edits[index]?.[key];
        const after=item.value==null || (!item.prop && item.value===item.original) ? undefined : item;
        if (before?.value!==after?.value) group.push({index,key,before,after});
      }
      if (!group.length) return;
      undo.push(group);
      if (undo.length>150) undo.shift();
      redo.length=0;
      applyGroup(group,true);
    }
    function travel(forward) {
      const group=(forward?redo:undo).pop();
      if (!group) return;
      (forward?undo:redo).push(group);
      applyGroup(group,forward);
    }
    function choose(next) {
      selection?.element.classList.remove('deck-copy-selected');
      selection=next;
      selection?.element.classList.add('deck-copy-selected');
      showSelection();
    }
    function showSelection() {
      if (!panel) return;
      if (selection && !selection.element.isConnected) selection=null;
      q('section').hidden=!selection;
      q('#edit-tip').hidden=!!selection;
      if (!selection) return;
      const {element,root,path}=selection;
      const computed=element.ownerDocument.defaultView.getComputedStyle(element);
      q('#edit-name').textContent=element.localName+' · '+(element.textContent.trim().slice(0,18)||'所选元素');
      q('#edit-parent').disabled=element.parentElement===root;
      for (const [prop] of fields) {
        const input=q('[data-prop="'+prop+'"]');
        const n=parseFloat(computed.getPropertyValue(prop));
        input.value=Number.isFinite(n)?Math.round(n*100)/100:'';
        input.disabled=prop==='width' && computed.display==='inline';
        if (input.disabled) input.title='行内文字请选中外层后调宽度';
      }
      const ctx=document.createElement('canvas').getContext('2d');
      ctx.fillStyle=computed.color;
      q('[data-prop=color]').value=ctx.fillStyle.startsWith('#')?ctx.fillStyle:'#000000';
      q('#edit-reset').disabled=![...allowed].some(prop=>edits[page()]?.[editKey({path,prop})]);
    }
    function setup() {
      s.cleanup(()=>choose(null));
      q('#edit-side').onclick=e=>e.target.textContent=panel.classList.toggle('left')?'移至右侧':'移至左侧';
      q('#edit-parent').onclick=()=>selection.select(selection.element.parentElement);
      q('#edit-reset').onclick=()=>stage(page(),[...allowed].map(prop=>({path:selection.path,prop})));
      q('#edit-undo').onclick=()=>travel(false);
      q('#edit-redo').onclick=()=>travel(true);
      panel.onchange=event=>{
        const input=event.target,prop=input.dataset.prop;
        if (!selection || !allowed.has(prop)) return;
        if (!input.validity.valid) {input.reportValidity();return;}
        const value=input.value===''?undefined:input.value+(['color','font-weight'].includes(prop)?'':'px');
        stage(page(),{path:selection.path,prop,value});
      };
      panel.onkeydown=e=>{if(e.key==='Enter' && e.target.type==='number')e.target.blur()};
      function shortcut(e) {
        if (!enabled || isPresenting() || d.locked || !(e.ctrlKey||e.metaKey) || e.target.closest?.('input,textarea,[contenteditable]')) return;
        const key=e.key.toLowerCase();
        if (key==='z'||key==='y') {e.preventDefault();travel(key==='y'||e.shiftKey)}
      }
      s.on(document,'keydown',shortcut);
      s.on(d,'frame',e=>s.on(e.detail,'keydown',shortcut));
      q('#edit-export').onclick=async event=>{
        const button=event.currentTarget;
        button.disabled=true;
        try {
          const html=await d.exportHTML(edits);
          const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));
          const link=document.createElement('a');
          link.href=url;
          link.download=(fileName.replace(/(-edited)?\.html?$/i,'')||'Deck')+'-edited.html';
          link.click();
          setTimeout(()=>URL.revokeObjectURL(url),60000);
          setStatus('已发起下载','已发起下载，见浏览器下载列表。'+(external?'外部素材需保留原路径。':'')+(handle?'仍在自动写回原文件。':''));
        } catch(error) {setStatus('导出失败',error.message)}
        finally {button.disabled=false}
      };
    }

    function readBlock(text) {
      const match = text.match(block);
      if (!match) throw new Error('请选择当前 Deck 的原 HTML 文件');
      return {match,data:JSON.parse(match[2])};
    }

    async function write() {
      const local = localMode && localActive;
      if (s.dead || (!handle && !local) || !pending.size || busy) return;
      busy = true;
      updateControls();
      setStatus('保存中…');
      const snapshot = new Map(pending);
      let stream, retry = true;
      try {
        if (local) {
          const response = await fetch('/__deck_edit_api__/save', {
            method:'POST',
            headers:{'Content-Type':'application/json'},
            cache:'no-store',
            body:JSON.stringify({path:location.pathname,edits}),
          });
          const result = await response.json().catch(() => ({}));
          if (!response.ok || result.ok !== true) throw new Error(result.error || ('本机保存失败（' + response.status + '）'));
        } else {
          const text = await (await handle.getFile()).text();
          const {match,data} = readBlock(text);
          for (const [id,{index,key,entry}] of snapshot) {
            const changes = data[index] ??= {};
            if (changes[key]?.value !== saved.get(id) && changes[key]?.value !== entry?.value) {
              throw new Error('原文件中的同一项已修改，请先导出副本再重新打开。');
            }
            if (entry) changes[key] = entry; else delete changes[key];
          }
          const json = JSON.stringify(data,null,2).replace(/</g,'\\u003c');
          const next = text.slice(0,match.index) + match[1] + '\n' + json + '\n' + match[3] +
            text.slice(match.index + match[0].length);
          if (next !== text) {
            stream = await handle.createWritable({mode:'exclusive'});
            if (await (await handle.getFile()).text() !== text) throw new Error('保存时原文件发生变化，请重新关联');
            await stream.write(next);
            await stream.close();
          }
        }
        for (const [id,change] of snapshot) {
          const data=original[change.index]??={};
          if (change.entry) data[change.key]=change.entry; else delete data[change.key];
          saved.set(id,change.entry?.value);
          if (pending.get(id) === change) pending.delete(id);
        }
        if (!pending.size) {
          persist();
          if (local) setStatus('已自动保存','已自动保存到原 HTML 文件。');
          else setStatus('已写回','已保存到原文件，后续修改将自动写回。');
        }
      } catch (error) {
        retry = false;
        await stream?.abort().catch(() => {});
        if (local) {
          try {
            if (pending.size) localStorage.setItem(draftKey,JSON.stringify([...pending].map(([id,change])=>({...change,base:saved.get(id)}))));
          } catch { draftSafe=false; }
          setStatus('保存失败',error.name === 'Error' ? error.message : '无法连接本机编辑服务，修改已保存在草稿中');
        } else {
          handle = null;
          setStatus('保存失败',error.name === 'Error' ? error.message : '修改仍在页面中，请重新关联原文件');
        }
      } finally {
        busy = false;
        updateControls();
        if (retry && (local ? (localMode && localActive) : handle) && pending.size) void write();
      }
    }

    function probeLocalServer() {
      if (!localOrigin) return;
      fetch('/__deck_edit_api__/ping',{cache:'no-store'})
        .then(response => response.ok ? response.json() : null)
        .then(info => {
          if (s.dead || !info || info.ok !== true || info.mode !== 'local-autosave') return;
          localMode = true;
          localActive = true;
          updateControls();
          setStatus('自动写回已开启（免选文件）','已连接本机编辑服务，修改将自动写回原 HTML 文件。');
          if (pending.size) void write();
          else {
            try { localStorage.removeItem(draftKey); } catch {}
            draftSafe = true;
          }
        })
        .catch(() => {});
    }

    if (role === 'deck') {
      enabledButton.onclick = () => {
        enabled = !enabled;
        updateControls();
        refresh();
      };
      saveButton.onclick = async () => {
        if (localMode) {
          localActive = !localActive;
          if (localActive) {
            setStatus('自动写回已开启（免选文件）','已连接本机编辑服务，修改将自动写回原 HTML 文件。');
            updateControls();
            if (pending.size) void write();
          } else {
            persist();
            setStatus('已暂停自动写回','后续修改只保存在浏览器草稿，点击“恢复自动写回”可继续写回原文件。');
            updateControls();
          }
          return;
        }
        if (handle) {
          handle=null;
          updateControls();
          setStatus('已停止写回','后续修改只保存为浏览器草稿。');
          return;
        }
        busy = true;
        updateControls();
        try {
          const [candidate] = await window.showOpenFilePicker({
            id:'local-deck',types:[{description:'HTML Deck',accept:{'text/html':['.html']}}],
          });
          if (candidate.name !== fileName) throw new Error('请选择 ' + fileName);
          if (await candidate.requestPermission({mode:'readwrite'}) !== 'granted') {
            setStatus('未授权','需要写入权限才能保存到原文件');
            return;
          }
          readBlock(await (await candidate.getFile()).text());
          handle = candidate;
          setStatus('自动保存','双击幻灯片文字可编辑，确认后自动保存');

        } catch (error) {
          if (error.name !== 'AbortError') setStatus('关联失败',error.message);
        } finally {
          busy = false;
          updateControls();
          void write();
        }
      };
      s.on(window,'beforeunload',event => {
        if (pending.size && !draftSafe) {
          event.preventDefault();
          event.returnValue = true;
        }
      });
      setup();
    }
    restore();
    updateControls();
    if (role === 'deck') probeLocalServer();

    slides.forEach((slide,index) => {
      if (slide.matches('iframe')) s.on(slide,'load',() => syncPage(index));
    });
    return {
      refresh,
    };
  }
  return {mountDeck,mountSurface};
})();

const editor=DeckLocalEditor.mountDeck({slides:d.all,role:d.role,page:()=>d.all.indexOf(d.page),isPresenting:()=>document.body.classList.contains('is-audience')})
editor.refresh();s.on(d,'change',editor.refresh);s.on(d,'audience',editor.refresh)

},['nav'])
