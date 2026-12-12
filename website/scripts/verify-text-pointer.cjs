const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=process.env.BN_PREVIEW_URL||'http://127.0.0.1:8768/';
(async()=>{const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});try{
 for(const theme of ['light','dark']){
  const page=await browser.newPage({viewport:{width:1280,height:1000},colorScheme:theme});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  for(const path of ['', 'blog.html']){
   await page.goto(new URL(path,base).href,{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>!document.documentElement.classList.contains('is-loading'));
   const field=page.locator(path?'#journalSearch':'#chapterSearch');
   await field.scrollIntoViewIfNeeded();await field.hover();await page.waitForTimeout(200);
   assert.equal(await field.evaluate(e=>getComputedStyle(e).cursor),'none');
   await field.click();await page.keyboard.type('Community');
   assert.equal(await field.inputValue(),'Community');
   assert.equal(await page.locator('html').evaluate(e=>e.classList.contains('bn-pointer-on')),true,'typing uncovers native cursor');
   assert.equal(await page.locator('.bn-pointer').evaluate(e=>getComputedStyle(e).opacity),'1');
   await page.keyboard.press('ControlOrMeta+A');await page.keyboard.press('Backspace');
   await page.keyboard.press('Tab');
   assert.equal(await page.locator('html').evaluate(e=>e.classList.contains('bn-pointer-on')),true,'Tab uncovers native cursor');
   const copy=page.locator(path?'.journal-intro p':'.chapters__body');
   await copy.hover();assert.equal(await copy.evaluate(e=>getComputedStyle(e).cursor),'none');
   // Native text selection and the insertion caret continue to work.
   await copy.evaluate(e=>{const range=document.createRange();range.selectNodeContents(e);getSelection().removeAllRanges();getSelection().addRange(range);});
   assert.ok((await page.evaluate(()=>getSelection().toString())).length>10);
  }
  await page.goto(new URL('receipt.html',base).href,{waitUntil:'domcontentloaded'});
  await page.mouse.move(80,80);await page.waitForTimeout(100);
  assert.equal(await page.locator('body').evaluate(e=>getComputedStyle(e).cursor),'none');
  assert.equal(await page.locator('.bn-pointer').evaluate(e=>getComputedStyle(e).opacity),'1');
  await page.evaluate(()=>{const dialog=document.createElement('dialog');dialog.innerHTML='<label>Pointer test <input id="modal-pointer-input"></label>';document.body.append(dialog);dialog.showModal();});
  const modalField=page.locator('#modal-pointer-input');await modalField.hover();await modalField.click();await page.keyboard.type('BN');
  assert.equal(await modalField.inputValue(),'BN');
  assert.equal(await modalField.evaluate(e=>getComputedStyle(e).cursor),'none');
  assert.equal(await modalField.evaluate(e=>e===document.activeElement),true);
  assert.equal(await page.locator('.bn-pointer').evaluate(e=>e.matches(':popover-open')),true,'pointer must paint above the modal');
  await page.keyboard.press('Escape');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(()=>!document.documentElement.classList.contains('bn-pointer-on'));
  assert.equal(await page.locator('html').evaluate(e=>e.classList.contains('bn-pointer-on')),false);
  assert.notEqual(await page.locator('body').evaluate(e=>getComputedStyle(e).cursor),'none');
  assert.deepEqual(errors,[]);await page.close();console.log(`${theme}: text, typing, Tab, selection, journal and receipt use the BN pointer; accessibility fallback works`);
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
