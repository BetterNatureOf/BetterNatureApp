// iPad-inspired adaptive pointer. Progressive enhancement for mouse/trackpad only.
(() => {
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const transparency = matchMedia('(prefers-reduced-transparency: reduce)');
  const contrast = matchMedia('(forced-colors: active)');
  const bubble = document.createElement('div');
  const topLayer = typeof bubble.showPopover === 'function';
  if (topLayer) bubble.popover = 'manual';
  let layerHost = null;
  bubble.className = 'bn-pointer'; bubble.setAttribute('aria-hidden','true'); document.body.append(bubble);
  let frame = 0, point = null, visible = false, active = null, baseRect = null;
  const returns = new Map();
  let shape = null, lastFrame = 0, wasControl = false;
  const canvas = document.createElement('canvas');canvas.width=canvas.height=1;
  const swatch = canvas.getContext('2d',{willReadFrequently:true});
  function releaseControl(spring = true) {
    if (active) {
      const control = active;
      const dx = parseFloat(control.style.getPropertyValue('--pointer-x')) || 0;
      const dy = parseFloat(control.style.getPropertyValue('--pointer-y')) || 0;
      control.classList.remove('bn-jelly');
      control.style.removeProperty('--pointer-x'); control.style.removeProperty('--pointer-y');
      if (spring && enabled() && control.animate) {
        const animation = control.animate([
          {translate:`${dx}px ${dy}px`, scale:'1.025', offset:0},
          {translate:`${-dx * .28}px ${-dy * .28}px`, scale:'.995', offset:.45},
          {translate:`${dx * .09}px ${dy * .09}px`, scale:'1.003', offset:.72},
          {translate:'0px 0px', scale:'1', offset:1}
        ], {duration:420, easing:'ease-out'});
        returns.set(control, animation);
        animation.onfinish = () => returns.delete(control);
      }
    }
    active = null; baseRect = null;
  }
  const enabled = () => fine.matches && !reduced.matches && !contrast.matches && !transparency.matches;
  const native = 'iframe';
  function reset() { if (topLayer && bubble.matches(':popover-open')) bubble.hidePopover(); layerHost = null; releaseControl(false); returns.forEach(animation => animation.cancel()); returns.clear(); visible = false; shape = null; lastFrame = 0; wasControl = false; document.documentElement.classList.remove('bn-pointer-on'); bubble.classList.remove('is-visible'); }
  function render(time = performance.now()) {
    frame = 0;
    if (!point || !enabled() || document.hidden) return reset();
    const target = document.elementFromPoint(point.x, point.y);
    if (!target || target.closest(native)) return reset();
    // A body-level cursor sits behind modal dialogs. Keep this non-interactive
    // overlay above the active dialog/popover without moving keyboard focus.
    if (topLayer) {
      const host = target.closest('dialog[open],[popover]:popover-open');
      if (host !== layerHost && bubble.matches(':popover-open')) bubble.hidePopover();
      if (!bubble.matches(':popover-open')) bubble.showPopover();
      layerHost = host;
    }

    let x = point.x - 9, y = point.y - 9, width = 18, height = 18, radius = 12;
    const control = target.closest('a, button, summary, [role="button"]');
    const text = false;
    const inNav = !!target.closest('#nav');
    const scene = target.closest('[data-botanical-hero]')?.querySelector('.botanical.is-hovering');
    if (control !== active) releaseControl();
    if (control && !control.disabled) {
      if (!active) { returns.get(control)?.cancel(); returns.delete(control); active = control; baseRect = control.getBoundingClientRect(); }
      const rect = inNav ? control.getBoundingClientRect() : baseRect;
      const dx = inNav ? 0 : Math.max(-5, Math.min(5, (point.x - rect.left - rect.width / 2) * .09));
      const dy = inNav ? 0 : Math.max(-4, Math.min(4, (point.y - rect.top - rect.height / 2) * .09));
      if (!inNav && rect.width < 360 && rect.height < 120) {
        control.classList.add('bn-jelly');
        control.style.setProperty('--pointer-x', `${dx}px`); control.style.setProperty('--pointer-y', `${dy}px`);
      }
      if (rect.width < 360 && rect.height < 120) {
        x = rect.left - 3 + dx; y = rect.top - 3 + dy; width = rect.width + 6; height = rect.height + 6;
        radius = Math.min(height / 2, (parseFloat(getComputedStyle(control).borderRadius) || 0) + 3);
      }
    } else if (text) { x = point.x - 1.5; y = point.y - 12; width = 3; height = 24; radius = 2; }
    if (scene && !control) {
      const revealRadius = parseFloat(scene.style.getPropertyValue('--reveal-radius')) || 0;
      width = height = Math.max(18,revealRadius*2);radius = width/2;x=point.x-width/2;y=point.y-height/2;
    }
    // One interruptible geometry interpolation: the circle is absorbed into
    // the button, instead of its center teleporting ahead of its outline.
    // Reveal geometry stays exact so the outline never trails the image mask.
    const revealing = !!scene && !control;
    const goal = [x + width / 2, y + height / 2, width, height, radius];
    const dt = Math.min((time - (lastFrame || time - 16)) / 1000, .04);
    lastFrame = time;
    const morphing = !!control || wasControl;
    if (!shape || revealing || !morphing) shape = [...goal];
    const follow = 1 - Math.exp(-24 * dt);
    shape = shape.map((value, i) => value + (goal[i] - value) * follow);
    const unsettled = shape.some((value, i) => Math.abs(goal[i] - value) > .12);
    if (!unsettled) shape = [...goal];
    wasControl = !!control || (morphing && unsettled);
    [width, height, radius] = shape.slice(2);
    x = shape[0] - width / 2; y = shape[1] - height / 2;
    let dark = document.documentElement.dataset.theme === 'dark';
    for(let element=target;element;element=element.parentElement){
      const color=getComputedStyle(element).backgroundColor;
      swatch.clearRect(0,0,1,1);swatch.fillStyle=color;swatch.fillRect(0,0,1,1);
      const [red,green,blue,alpha]=swatch.getImageData(0,0,1,1).data;
      if(alpha>150){dark=(red*.2126+green*.7152+blue*.0722)<140;break;}
    }
    bubble.style.cssText = `--cursor-color:${dark ? '#d3e9d6' : '#27513a'};width:${width}px;height:${height}px;border-radius:${radius}px;transform:translate3d(${x+width/2}px,${y+height/2}px,0) translate(-50%,-50%)`;
    bubble.classList.toggle('is-reveal',!!scene&&!control);
    const engulfed = !!control;
    bubble.classList.toggle('is-control', engulfed);
    bubble.classList.toggle('is-text', !!text);
    bubble.classList.toggle('is-map', !!target.closest('path.country,path.state'));
    bubble.classList.add('is-visible'); document.documentElement.classList.add('bn-pointer-on'); visible = true;
    if (unsettled && !revealing && !frame) frame = requestAnimationFrame(render);
  }
  document.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return reset();
    point = {x:event.clientX,y:event.clientY};
    if (!frame) frame = requestAnimationFrame(render);
  }, {passive:true});
  document.addEventListener('bn:reveal-frame', () => { if(point){if(frame)cancelAnimationFrame(frame);render();} });
  document.addEventListener('pointerdown', () => bubble.classList.add('is-pressed'));
  document.addEventListener('pointerup', () => bubble.classList.remove('is-pressed'));
  // Keyboard focus and the mouse pointer are independent. Typing or tabbing
  // must not uncover the native I-beam beneath a stationary BN pointer.
  document.addEventListener('pointerleave', reset); addEventListener('blur', reset);
  addEventListener('scroll', () => { releaseControl(); if (visible && !frame) frame = requestAnimationFrame(render); }, {passive:true});
  document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });
  [fine,reduced,contrast,transparency].forEach(media => media.addEventListener('change', reset));
  addEventListener('pagehide', () => { if (frame) cancelAnimationFrame(frame); reset(); });
})();
