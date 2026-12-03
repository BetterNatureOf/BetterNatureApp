// Wait for the opening experience, never for offscreen third-party embeds.
(() => {
  const root = document.documentElement;
  const overlay = document.querySelector('[data-site-loader]');
  if (!overlay || !root.classList.contains('is-loading')) return;
  const began = window.bnLoadingStarted || performance.now();
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  let finished = false;
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const content = root.dataset.contentReady === 'true' ? Promise.resolve() : new Promise(resolve => window.addEventListener('bn:content-ready', resolve, {once:true}));
  const assets = [...document.querySelectorAll('.botanical__base,#nav .nav__logo')].map(image => image.decode().catch(() => {}));
  const ready = Promise.allSettled([document.fonts.ready, content, ...assets]);
  const unlock = () => {
    if (finished) return;
    finished = true;
    clearTimeout(window.bnLoadingFallback);
    overlay.classList.add('is-leaving');
    setTimeout(() => {
      root.classList.remove('is-loading');
      overlay.remove();
      document.querySelector('#nav')?.removeAttribute('inert');
      document.querySelector('main')?.removeAttribute('inert');
      document.querySelector('footer')?.removeAttribute('inert');
      window.dispatchEvent(new Event('bn:page-ready'));
    }, reduced.matches ? 0 : 220);
  };
  // Keep keyboard focus out of covered content, but never trap it in a loader.
  for (const element of document.querySelectorAll('#nav,main,footer')) element.inert = true;
  Promise.race([ready, wait(5200)]).then(async () => {
    await wait(Math.max(0, 1700 - (performance.now() - began)));
    overlay.classList.add('is-ready');
    await wait(reduced.matches ? 300 : 320);
    unlock();
  });
  // BFCache restores must immediately expose the existing page.
  addEventListener('pageshow', event => { if (event.persisted) unlock(); });
})();
