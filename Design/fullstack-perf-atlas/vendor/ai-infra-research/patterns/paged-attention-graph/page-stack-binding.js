(function(root){
  'use strict';

  function partition(length,{pageTokens,pagesPerStack}){
    if (![length,pageTokens,pagesPerStack].every(value=>Number.isSafeInteger(value)&&value>0)) {
      throw new RangeError('Expected positive token and page counts');
    }
    const pages = Array.from({length:Math.ceil(length/pageTokens)},(_,id)=>{
      const start=id*pageTokens;
      const validTokens=Math.min(pageTokens,length-start);
      return {id,start,end:start+validTokens-1,validTokens};
    });
    const stacks=Array.from({length:Math.ceil(pages.length/pagesPerStack)},(_,id)=>({
      id,pages:pages.slice(id*pagesPerStack,(id+1)*pagesPerStack)
    }));
    return {pages,stacks,pageCount:pages.length,stackCount:stacks.length};
  }

  function scenario(search,model) {
    const params=new URLSearchParams(search);
    const seq=params.get('seq'),task=params.get('task')??'0';
    if (seq==null || !/^\d+$/.test(seq) || !/^\d+$/.test(task) ||
        +seq<1 || +seq>model.constants.SEQ_LEN.value || +task>=model.constants.NUM_TASKS.value) return null;
    return {seqLen:+seq,task:+task};
  }

  const api={partition,scenario};
  root.PagedAttentionBinding=api;
  if (typeof module!=='undefined') module.exports=api;
})(globalThis);
