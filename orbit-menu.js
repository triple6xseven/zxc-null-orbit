/* NULL ORBIT // DOM projection of the level catalog; no audio or game state. */
(function (root) {
  'use strict';
  function mount(node,catalog) {
    const doc=node.ownerDocument, states=new Map(), first=new Map();
    const bar=doc.createElement('div');
    bar.className='course-tabs';bar.setAttribute('role','group');bar.setAttribute('aria-label','Группа уровней');
    const parts=doc.createDocumentFragment(), buttons=new Map();
    let onSelect=()=>{};
    function grid(className, label) {
      const row=doc.createElement('div');row.className=className;
      if(label){row.setAttribute('role','group');row.setAttribute('aria-label',label);}
      return row;
    }
    function makeButton(text){
      const button=doc.createElement('button');button.type='button';
      if(text)button.textContent=text;
      button.setAttribute('aria-pressed','false');
      return button;
    }
    for(const {id,label,ids} of catalog.collections){
      const tab=makeButton(label), block=doc.createElement('div');
      tab.dataset.collection=id;tab.setAttribute('aria-controls','collection-'+id);
      block.id='collection-'+id;block.dataset.modeSet=id;block.hidden=true;
      block.setAttribute('role','group');block.setAttribute('aria-label',label);
      tab.addEventListener('click',()=>{if(tab.getAttribute('aria-pressed')!=='true')onSelect(first.get(id)||ids[0]);});
      bar.append(tab);parts.append(block);states.set(id,{tab,block});
      const normal=grid(id==='signal'?'modes signal':id==='trial'?'challenges':'modes');
      const extremes=grid('challenges extremes','Повышенная сложность');
      for(const courseId of ids){
        const {badge,bpm,label,style}=catalog.courses[courseId];
        const item=makeButton();
        item.dataset.mode=courseId;
        if(badge){
          const tag=doc.createElement('small');tag.textContent=badge==='bpm'?bpm+' BPM':badge;item.append(tag);
        }
        item.append(doc.createTextNode(label));
        if(style==='vapor-pick')item.classList.add(style);
        item.addEventListener('click',()=>onSelect(courseId));buttons.set(courseId,item);
        (style==='extreme'?extremes:normal).append(item);
      }
      if(normal.childElementCount)block.append(normal);
      if(extremes.childElementCount)block.append(extremes);
    }
    node.replaceChildren(bar,parts);
    return Object.freeze({
      bind(select){onSelect=select;},
      select(id){
        const group=catalog.courses[id].group;
        first.set(group,id);
        for(const [key,{tab,block}] of states){tab.setAttribute('aria-pressed',String(key===group));block.hidden=key!==group;}
        for(const [key,button] of buttons)button.setAttribute('aria-pressed',String(key===id));
      }
    });
  }
  root.OrbitMenu=Object.freeze({mount});
})(typeof globalThis==='object'?globalThis:this);
