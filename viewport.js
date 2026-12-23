// Account for fixed bottom panels. Only the app layout is adjusted.
(() => {
  const root=document.documentElement, body=document.body;
  const selector='ins[data-anchor-status]';
  let pending=false;
  const watch=new ResizeObserver(queue),tracked=new WeakSet();
  // Sliding panels can become visible without ever changing their size.
  const visibility=new IntersectionObserver(queue,{threshold:[0,.1,.5,.9,.99,1]});
  let settled;
  function checkMovement(){
    queue();
    clearTimeout(settled);
    settled=setTimeout(queue,650);
  }
  function queue(){
    if(pending)return;
    pending=true;
    requestAnimationFrame(measure);
  }
  function measure(){
    pending=false;
    let inset=0;
    for(const panel of root.querySelectorAll(selector)){
      if(!tracked.has(panel)){watch.observe(panel);visibility.observe(panel);tracked.add(panel)}
      if(panel.getAttribute('data-anchor-status')!=='displayed')continue;
      const box=panel.getBoundingClientRect(),style=getComputedStyle(panel);
      if(style.position==='fixed' && style.visibility==='visible' &&
         box.width>120 && box.height>24 && box.bottom>=innerHeight-10 &&
         box.top>innerHeight*.35 && box.top<innerHeight-20){
        inset=Math.max(inset,Math.ceil(innerHeight-box.top)+32);
      }
    }
    const extra=Math.max(0,inset-parseFloat(getComputedStyle(body).paddingBottom));
    root.classList.toggle('bottom-panel',inset>0);
    root.style.setProperty('--edge',inset+'px');
    root.style.setProperty('--extra',extra+'px');
  }
  const changes=new MutationObserver(records=>{
    if(records.some(r=>r.target===body||r.target.matches?.(selector)||
      [...r.addedNodes,...r.removedNodes].some(el=>el.matches?.(selector))))checkMovement();
  });
  changes.observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['data-anchor-status','style','data-anchor-shown']});
  addEventListener('resize',queue,{passive:true});
  addEventListener('pageshow',checkMovement);
  document.addEventListener('animationend',e=>{if(e.target.matches?.(selector))queue()});
  document.addEventListener('transitionend',e=>{if(e.target.matches?.(selector))queue()});
  queue();
})();
