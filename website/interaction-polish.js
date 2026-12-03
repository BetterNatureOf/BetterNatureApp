// Small native enhancements inspired by continuous tabs and contextual disclosures.
(() => {
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  function enhanceShare() {
    const button = document.querySelector('#shareApp');
    const label = button?.querySelector('[data-share-label]');
    if (!button || !label || button.dataset.morphReady) return;
    button.dataset.morphReady = 'true';
    let width = button.getBoundingClientRect().width, motion, textMotion;
    new MutationObserver(() => {
      const next = button.getBoundingClientRect().width;
      motion?.cancel(); textMotion?.cancel();
      if (!reduced.matches) {
        if (Math.abs(next-width)>1) motion = button.animate([{width:`${width}px`},{width:`${next}px`}], {duration:200,easing:'cubic-bezier(.23,1,.32,1)'});
        textMotion = label.animate([{opacity:.35,transform:'translateY(3px)'},{opacity:1,transform:'translateY(0)'}], {duration:160,easing:'ease-out'});
      }
      width = next;
    }).observe(label, {childList:true,subtree:true,characterData:true});
  }
  function init() {
    enhanceShare();
    const tabs = document.querySelector('#howTabs');
    if (!tabs || !tabs.querySelector('[aria-selected]') || tabs.querySelector('.how__indicator')) return;
    tabs.dataset.indicatorReady = 'true';
    const indicator = document.createElement('span'); indicator.className = 'how__indicator'; indicator.setAttribute('aria-hidden','true');
    tabs.append(indicator); tabs.classList.add('has-indicator');
    let scheduled = 0, animation, previous, keyboard = false;
    function update() {
      scheduled = 0;
      const active = tabs.querySelector('[aria-selected=true]');
      if (!active || !tabs.offsetWidth) return;
      const parent = tabs.getBoundingClientRect(), rect = active.getBoundingClientRect();
      const next = {x:rect.left-parent.left-tabs.clientLeft+tabs.scrollLeft,y:rect.top-parent.top-tabs.clientTop+tabs.scrollTop,width:rect.width,height:rect.height};
      animation?.cancel();
      indicator.style.width = `${next.width}px`; indicator.style.height = `${next.height}px`;
      indicator.style.transform = `translate(${next.x}px,${next.y}px)`;
      if (previous && !reduced.matches && !keyboard) animation = indicator.animate([
        {transform:`translate(${previous.x}px,${previous.y}px) scale(${previous.width/next.width},${previous.height/next.height})`},
        {transform:`translate(${next.x}px,${next.y}px) scale(1,1)`}
      ], {duration:220,easing:'cubic-bezier(.23,1,.32,1)'});
      previous = next; keyboard = false;
    }
    const schedule = () => { if (!scheduled) scheduled = requestAnimationFrame(update); };
    tabs.addEventListener('keydown', () => { keyboard = true; }, true);
    tabs.addEventListener('pointerdown', () => { keyboard = false; }, {passive:true});
    new MutationObserver(schedule).observe(tabs, {subtree:true,attributes:true,attributeFilter:['aria-selected']});
    const resize = new ResizeObserver(() => { previous = null; schedule(); }); resize.observe(tabs);
    reduced.addEventListener('change', () => { animation?.cancel(); previous = null; schedule(); });
    update();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once:true}); else init();
  window.addEventListener('bn:content-ready', init);
  const pendingTabs = document.querySelector('#howTabs');
  if (pendingTabs) new MutationObserver(init).observe(pendingTabs, {childList:true});
})();
