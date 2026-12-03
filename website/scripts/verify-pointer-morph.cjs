const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
 try{
  const page=await browser.newPage({viewport:{width:1286,height:966}});
  await page.goto(process.env.BN_PREVIEW_URL||'http://127.0.0.1:8766/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!document.documentElement.classList.contains('is-loading'));
  const links=page.locator('.nav__quick a');
  const first=await links.nth(0).boundingBox(),second=await links.nth(1).boundingBox();
  await page.mouse.move(first.x+first.width/2,first.y+first.height/2);
  await page.waitForTimeout(450);
  const read=()=>page.locator('.bn-pointer').evaluate(e=>{const r=e.getBoundingClientRect();return{x:r.x+r.width/2,width:r.width,height:r.height}});
  const before=await read();
  await page.mouse.move(second.x+second.width/2,second.y+second.height/2);
  await page.waitForTimeout(25);
  const during=await read();
  assert.ok(during.x>before.x&&during.x<second.x+second.width/2-1,'center should glide, not teleport');
  await page.waitForTimeout(500);
  const after=await read();
  assert.ok(Math.abs(after.x-(second.x+second.width/2))<1,'highlight must settle on the control');
  assert.ok(Math.abs(after.width-(second.width+6))<1,'highlight follows the button shape');
  const stable=await links.nth(1).boundingBox();
  assert.ok(Math.abs(stable.x-second.x)<.1,'navbar must not move while absorbing the pointer');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.mouse.move(30,400);
  assert.equal(await page.locator('html').evaluate(e=>e.classList.contains('bn-pointer-on')),false);
  console.log('Continuous control absorption, exact settled bounds, stable navbar and reduced-motion fallback passed');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
