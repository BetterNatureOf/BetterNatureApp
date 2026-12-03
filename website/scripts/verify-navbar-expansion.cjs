// The theme picker is now a compact switch; its footprint must stay fixed.
const{chromium}=require('playwright');const assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});try{for(const width of[1000,1001,1126,1286,1440]){
const p=await b.newPage({viewport:{width,height:900},colorScheme:'light'});await p.goto(process.env.BN_PREVIEW_URL||'http://127.0.0.1:8766/');await p.waitForFunction(()=>!document.documentElement.classList.contains('is-loading'));
const before=await p.locator('.nav__quick').boundingBox();const toggle=p.locator('[data-theme-toggle]');await toggle.click();await p.waitForTimeout(280);const after=await p.locator('.nav__quick').boundingBox();assert.ok(Math.abs(before.width-after.width)<2&&Math.abs(before.y-after.y)<2,'compact switch must not shift navigation');
assert.equal(await p.locator('.nav__quick a:visible').count(),5);assert.equal(await p.locator('#nav').evaluate(e=>e.scrollWidth>e.clientWidth+1),false);
const fits=await toggle.evaluate(e=>{const b=e.getBoundingClientRect(),t=e.querySelector('.theme-switch__thumb').getBoundingClientRect();return t.left>=b.left&&t.right<=b.right&&t.top>=b.top&&t.bottom<=b.bottom;});assert.ok(fits,'thumb stays inside track');
await toggle.focus();await p.keyboard.press('Home');assert.equal(await p.locator('html').getAttribute('data-theme-preference'),'system');console.log(`${width}px: five links, fixed navbar footprint, contained switch and keyboard Auto passed`);await p.close();
}}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
