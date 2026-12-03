const{chromium}=require('playwright');const assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});try{
const c=await b.newContext({viewport:{width:1001,height:861},colorScheme:'light'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.goto(process.env.BN_PREVIEW_URL||'http://127.0.0.1:8766/');await p.waitForFunction(()=>!document.documentElement.classList.contains('is-loading'));await p.locator('#impactGrid .stat').first().waitFor();
const toggle=p.locator('[data-theme-toggle]');
assert.equal(await p.locator('html').getAttribute('data-theme-preference'),'system');assert.equal(await p.locator('[data-theme-choice]').count(),0);
await toggle.click();assert.equal(await toggle.getAttribute('aria-checked'),'true');await p.reload();await p.waitForFunction(()=>!document.documentElement.classList.contains('is-loading'));assert.equal(await p.locator('html').getAttribute('data-theme'),'dark');
await toggle.focus();await p.keyboard.press('Home');assert.equal(await p.locator('html').getAttribute('data-theme-preference'),'system');
await p.emulateMedia({colorScheme:'dark'});await p.waitForFunction(()=>document.documentElement.dataset.theme==='dark');
const dark=await p.locator('#impactInstagram').evaluate(e=>getComputedStyle(e).backgroundColor);await toggle.click();const light=await p.locator('#impactInstagram').evaluate(e=>getComputedStyle(e).backgroundColor);assert.notEqual(light,dark);
const box=await toggle.boundingBox();await p.mouse.move(box.x+box.width/2,box.y+box.height/2);await p.mouse.down();await p.waitForTimeout(720);await p.mouse.up();assert.equal(await p.locator('html').getAttribute('data-theme-preference'),'system','hold resets system');
const cards=p.locator('#impactGrid .stat');await cards.first().scrollIntoViewIfNeeded();const rs=await cards.evaluateAll(es=>es.map(e=>e.getBoundingClientRect().toJSON()));assert.ok(rs.every(r=>Math.abs(r.top-rs[0].top)<2),'five metrics share a row');
await p.mouse.move(2,200);await p.waitForTimeout(220);assert.equal(await cards.first().locator('.stat__sub').evaluate(e=>getComputedStyle(e).opacity),'0');await cards.first().hover();await p.waitForTimeout(220);assert.equal(await cards.first().locator('.stat__sub').evaluate(e=>getComputedStyle(e).opacity),'1');await cards.nth(1).focus();await p.waitForTimeout(220);assert.equal(await cards.nth(1).locator('.stat__sub').evaluate(e=>getComputedStyle(e).opacity),'1');
await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(200);const scene=p.locator('#botanicalScene');const r=await scene.boundingBox();
for(const [object,x,y]of[['sun',1150,320],['water',1275,805],['plant',1048,750],['produce',575,680],['blossom',1390,240]]){
 await p.mouse.move(r.x+x/1536*r.width,r.y+y/1024*r.height);await p.waitForFunction(o=>document.querySelector('#botanicalScene').dataset.activeObject===o,object);
 assert.equal(await p.locator('.bn-pointer').evaluate(e=>getComputedStyle(e).opacity),'1');
}
assert.match(await p.locator('.bn-pointer').getAttribute('class'),/is-reveal/);await p.screenshot({path:'/tmp/bn-ecology-preview.png'});
await p.locator('#heroCta1').hover();await p.waitForTimeout(150);assert.equal(await scene.locator('.botanical__reveal').evaluate(e=>getComputedStyle(e).opacity),'0');assert.equal((await p.locator('#heroCta1').innerText()).replace(/\s+/g,' '),'Explore ↗');assert.deepEqual(errors,[]);
await p.emulateMedia({reducedMotion:'reduce'});await p.mouse.move(r.x+r.width*.8,r.y+r.height*.8);assert.equal(await scene.evaluate(e=>e.classList.contains('is-hovering')),false);
console.log('System default, saved theme, hold reset, themed Instagram, balanced hover/focus metrics, adaptive bubble, and five ecological objects passed.');await c.close();
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
