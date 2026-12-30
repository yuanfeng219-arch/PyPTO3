(function(root){
  'use strict';

  function select(search,{invocations,layerCount}){
    const options=new URLSearchParams(search);
    const id=options.get('invocation'), layer=options.get('layer')??'0';
    if (options.get('model')!=='qwen' || !/^\d+$/.test(layer) || +layer>=layerCount) return null;
    const request=invocations.findIndex(row=>row.id===id);
    if(request<0)return null;
    const event=invocations[request];
    return {model:'qwen',layer:+layer,request,invocationId:event.id,stage:event.stage,
      rank:event.rank,durationUs:event.durationUs,tokenPosition:event.tokenPosition??null};
  }

  const api={select};
  root.InferenceInvocationBinding=api;
  if(typeof module!=='undefined')module.exports=api;
})(globalThis);
