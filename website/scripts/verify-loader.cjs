const{chromium}=require('playwright');const assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});try{
 for(const width of[390,819,1001,1440]){
  const p=await b.newPage({viewport:{width,height:900},colorScheme:'dark'});
  await p.goto(process.env.BN_PREVIEW_URL||'http://127.0.0.1:8766/',{waitUntil:'domcontentloaded'});
  assert.ok(await p.locator('.site-loader__tree').count()>0,'actual tree outline is present');
  await p.waitForFunction(()=>!document.documentElement.classList.contains('is-loading'));
  const elapsed=await p.evaluate(()=>performance.now()-window.bnLoadingStarted);
  assert.ok(elapsed>=1950&&elapsed<7000,`loader duration ${elapsed}`);
  assert.equal(await p.locator('[data-site-loader]').count(),0);
  assert.equal(await p.locator('#nav').getAttribute('inert'),null);
  assert.equal(await p.locator('.nav__quick').isVisible(),width>=768);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  if(width>=768){await p.locator('[data-theme-toggle]').hover();await p.waitForTimeout(250);assert.equal(await p.locator('.nav__quick').isVisible(),true);assert.equal(await p.locator('#nav').evaluate(e=>e.scrollWidth>e.clientWidth+1),false);}
  console.log(`${width}px: ${Math.round(elapsed)}ms logo intro, page unlocked, navigation and expanding theme fit`);
  await p.close();
 }
 const slow=await b.newPage({reducedMotion:'reduce'});
 await slow.route('**/botanical-garden.webp',()=>new Promise(()=>{}));
 await slow.goto(process.env.BN_PREVIEW_URL||'http://127.0.0.1:8766/',{waitUntil:'domcontentloaded'});
 assert.equal(await slow.locator('.site-loader__trace').evaluate(e=>getComputedStyle(e).animationName),'none');
 assert.equal(await slow.locator('.site-loader__tree').first().evaluate(e=>getComputedStyle(e).animationName),'none');
 await slow.waitForFunction(()=>!document.documentElement.classList.contains('is-loading'));
 assert.equal(await slow.locator('#nav').getAttribute('inert'),null);
 console.log('Stalled artwork times out safely; reduced-motion intro remains static.');
 await slow.close();
 const p=await b.newPage({javaScriptEnabled:false});await p.goto(process.env.BN_PREVIEW_URL||'http://127.0.0.1:8766/');assert.equal(await p.locator('[data-site-loader]').isVisible(),false);assert.ok(await p.locator('#heroCta1').isVisible());await p.close();
 console.log('No-JavaScript page stays accessible without an overlay.');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
