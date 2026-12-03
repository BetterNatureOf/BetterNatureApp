// A native two-image hover reveal. Essential copy and actions never depend on it.
(() => {
  const hero = document.querySelector('[data-botanical-hero]');
  const scene = hero?.querySelector('[data-hover-reveal]');
  const alternate = scene?.querySelector('[data-reveal-image]');
  if (!hero || !scene || !alternate) return;
  // Limit foreground foliage to a small, responsive overlap at the type edge.
  const headline = hero.querySelector('.hero__h1');
  const alignFoliage = () => {
    if (!headline) return;
    scene.style.setProperty('--foliage-edge', `${headline.getBoundingClientRect().bottom - scene.getBoundingClientRect().top - 9}px`);
  };
  const foliageObserver = new ResizeObserver(alignFoliage);
  foliageObserver.observe(hero); foliageObserver.observe(scene);
  if (headline) foliageObserver.observe(headline);
  document.fonts.ready.then(alignFoliage);
  alignFoliage();
  const fine = matchMedia('(hover:hover) and (pointer:fine)');
  const reduce = matchMedia('(prefers-reduced-motion:reduce)');
  const forced = matchMedia('(forced-colors:active)');
  const clamp = (number, min, max) => Math.max(min, Math.min(max, number));
  const radius = clamp(Number(scene.dataset.revealRadius) || 100, 32, 500);
  const softness = clamp(Number(scene.dataset.revealSoftness) || 18, 0, radius * .8);
  scene.style.setProperty('--reveal-softness', `${softness}px`);
  let ready = false, pending = null, point = null, frame = 0, last = 0;
  let x = 0, y = 0, r = 0, initialized = false;
  const canHover = () => fine.matches && !reduce.matches && !forced.matches;
  function stop() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0; last = 0; point = null; initialized = false; r = 0;
    scene.style.setProperty('--reveal-radius', '0px');
    delete scene.dataset.activeObject;
    scene.classList.remove('is-hovering');
    document.dispatchEvent(new Event('bn:reveal-frame'));
  }
  function ensureImage() {
    if (ready) return Promise.resolve(true);
    if (pending) return pending;
    alternate.src = alternate.dataset.src;
    pending = alternate.decode().then(() => {
      ready = true; scene.dataset.revealReady = 'true'; return true;
    }).catch(() => {
      return false;
    }).finally(() => { pending = null; });
    return pending;
  }
  function draw(time) {
    frame = 0;
    if (!point || !ready || !canHover() || document.hidden) return stop();
    const rect = scene.getBoundingClientRect();
    const tx = (point.x - rect.left) * scene.offsetWidth / rect.width, ty = (point.y - rect.top) * scene.offsetHeight / rect.height;
    if (tx < 0 || ty < 0 || tx > scene.offsetWidth || ty > scene.offsetHeight) return stop();
    const sx=tx/scene.offsetWidth*1536,sy=ty/scene.offsetHeight*1024;
    scene.dataset.activeObject = sy>650&&sx>1150&&sx<1430 ? 'water' : Math.hypot(sx-1150,sy-320)<145 ? 'sun' : sx>1250&&sy<650 ? 'blossom' : sx>800&&sx<1150&&sy>450 ? 'plant' : sx>150&&sx<800&&sy>470 ? 'produce' : '';
    scene.style.setProperty('--water-speed', `${(1.2+Math.min(Math.hypot(sx-1275,sy-805)/350,1)*.8).toFixed(2)}s`);
    if (!initialized) { x = tx; y = ty; initialized = true; }
    const desiredRadius = scene.dataset.activeObject === 'sun' ? 140 : radius;
    const dt = Math.min((time - (last || time - 16)) / 1000, .05);
    const follow = 1 - Math.exp(-18 * dt);
    last = time; x = tx; y = ty; r += (desiredRadius - r) * follow;
    // Keep changing variables on the two artwork layers, not the page root.
    scene.style.setProperty('--reveal-x', `${x.toFixed(2)}px`);
    scene.style.setProperty('--reveal-y', `${y.toFixed(2)}px`);
    scene.style.setProperty('--reveal-radius', `${r.toFixed(2)}px`);
    scene.classList.add('is-hovering');
    document.dispatchEvent(new Event('bn:reveal-frame'));
    if (Math.abs(tx - x) + Math.abs(ty - y) + Math.abs(desiredRadius - r) > .15) frame = requestAnimationFrame(draw);
  }
  hero.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || !canHover() || event.target.closest('a,button,input,select,summary')) return stop();
    const rect = scene.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) return stop();
    point = {x:event.clientX,y:event.clientY};
    ensureImage().then(ok => { if (ok && point && !frame) frame = requestAnimationFrame(draw); });
  }, {passive:true});
  let touchTimer;
  hero.addEventListener('pointerdown', async event => {
    if (event.pointerType !== 'touch' || reduce.matches || event.target.closest('a,button')) return;
    const rect=scene.getBoundingClientRect();
    const tx=(event.clientX-rect.left)*scene.offsetWidth/rect.width,ty=(event.clientY-rect.top)*scene.offsetHeight/rect.height;
    if(tx<0||ty<0||tx>scene.offsetWidth||ty>scene.offsetHeight)return;
    clearTimeout(touchTimer);
    if(!await ensureImage())return;
    const sx=tx/scene.offsetWidth*1536,sy=ty/scene.offsetHeight*1024;
    scene.dataset.activeObject=sy>650&&sx>1150 ? 'water' : Math.hypot(sx-1150,sy-320)<145 ? 'sun' : sx>1250&&sy<650 ? 'blossom' : sx>800&&sy>450 ? 'plant' : sx>150&&sy>470 ? 'produce' : '';
    scene.style.setProperty('--reveal-x',`${tx}px`);scene.style.setProperty('--reveal-y',`${ty}px`);scene.style.setProperty('--reveal-radius',`${scene.dataset.activeObject === 'sun' ? 140 : radius}px`);
    scene.classList.add('is-hovering');
    touchTimer=setTimeout(stop,1800);
  },{passive:true});
  hero.addEventListener('pointerleave', event => { if(event.pointerType !== 'touch') stop(); });
  for (const media of [fine, reduce, forced]) media.addEventListener('change', stop);
  addEventListener('resize', stop); addEventListener('scroll', stop, {passive:true}); addEventListener('blur', stop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
})();
