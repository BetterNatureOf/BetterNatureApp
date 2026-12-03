const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
  try {
    for(const system of ['light','dark']) for(const touch of [false,true]) {
      const context=await browser.newContext({colorScheme:system,hasTouch:touch,viewport:{width:1001,height:861}});
      const page=await context.newPage();
      await page.goto(process.env.BN_PREVIEW_URL||'http://127.0.0.1:8766/',{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>!document.documentElement.classList.contains('is-loading'));
      const button=page.locator('[data-theme-toggle]');
      const state=()=>page.locator('html').evaluate(e=>[e.dataset.themePreference,e.dataset.theme]);
      assert.deepEqual(await state(),['system',system]);
      assert.equal(await page.locator('#heroEyebrow').count(),0);
      await button.click();
      const opposite=system==='dark'?'light':'dark';
      assert.deepEqual(await state(),[opposite,opposite]);
      // Browsers may deliver contextmenu before the long-press timer, then a
      // synthetic click after release. That click must not cancel System.
      await button.dispatchEvent('pointerdown',{pointerType:touch?'touch':'mouse',button:0});
      await button.dispatchEvent('contextmenu');
      await button.dispatchEvent('pointerup',{pointerType:touch?'touch':'mouse',button:0});
      await button.dispatchEvent('click',{detail:1});
      assert.deepEqual(await state(),['system',system]);
      await button.click();
      const box=await button.boundingBox();
      await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
      await page.mouse.down();await page.waitForTimeout(700);await page.mouse.up();
      assert.deepEqual(await state(),['system',system]);
      await page.emulateMedia({colorScheme:opposite});
      await page.waitForFunction(t=>document.documentElement.dataset.theme===t,opposite);
      await page.reload({waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>!document.documentElement.classList.contains('is-loading'));
      assert.deepEqual(await state(),['system',opposite]);
      await button.click();
      await page.emulateMedia({colorScheme:system});
      assert.deepEqual(await state(),[system,system]);
      console.log(`${system}, ${touch?'touch-capable':'mouse'}: press/context-menu, release, live System changes and persistence passed`);
      await context.close();
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
