// Test public-page spacing, real content fit and secondary-page fixtures.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=process.env.BN_PREVIEW_URL||'http://127.0.0.1:8768/';
const url=path=>new URL(path,base).href;
(async()=>{
 const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
 try{
  for(const theme of ['light','dark']){
   const page=await browser.newPage({viewport:{width:390,height:900},colorScheme:theme,reducedMotion:'reduce'});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.route('https://www.instagram.com/embed.js',r=>r.abort());
   await page.goto(base,{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>window.BN_CHAPTER_DIRECTORY);
   await page.waitForFunction(()=>!document.documentElement.classList.contains('is-loading'));
   for(const width of [320,390,768,1001,1440]){
    await page.setViewportSize({width,height:900});
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const result=await page.evaluate(()=>{
     const style=s=>getComputedStyle(document.querySelector(s));
     const cardGroups=['.pillar','.how__step','.member','.join__card'];
     const onScale=value=>value.split(' ').every(x=>x==='normal'||x==='auto'||Math.abs(parseFloat(x)/4-Math.round(parseFloat(x)/4))<.01);
     const selectors=['.container','.eyebrow','.mission','.mission__title','.mission__body','.pillars','.program','.impact__grid','.stat','.chapters__tools','.chapter','.network','.member','.join__foot','.footer__grid'];
     return{
      overflow:document.documentElement.scrollWidth>innerWidth+1,
      offScale:selectors.flatMap(s=>{const c=style(s);return ['padding','gap'].filter(k=>!onScale(c[k])).map(k=>[s,k,c[k]])}),
      titleGaps:['.mission__title','.chapters__title','.team__title'].map(s=>style(s).marginBottom),
      cards:cardGroups.map(s=>({s,inset:parseFloat(style(s).paddingLeft)})),
      contentGap:parseFloat(style('.mission__body').marginBottom)
     };
    });
    assert.equal(result.overflow,false,`${width}: horizontal overflow`);
    assert.deepEqual(result.offScale,[],`${width}: component spacing off 4px scale`);
    assert.equal(new Set(result.titleGaps).size,1,'heading/copy groups have inconsistent spacing');
    assert.ok(result.cards.every(c=>c.inset>=24),'card content is cramped');
    assert.ok(result.contentGap>=32,'separate content groups need breathing room');
   }
   await page.setViewportSize({width:390,height:900});
   await page.locator('#impactInstagram').scrollIntoViewIfNeeded();
   await page.locator('#instagramRetry:not([hidden])').waitFor();
   assert.ok((await page.locator('.instagram__window').boundingBox()).height<=160,'failed embed left a large blank panel');
   await page.locator('#chapterInsights').evaluate(e=>e.closest('details').open=true);
   assert.ok(await page.locator('#networkMetric').count());
   assert.deepEqual(errors,[]);
   await page.close();
   console.log(`${theme}: homepage scale, content grouping, card insets and compact Instagram fallback passed`);
  }
  const page=await browser.newPage({viewport:{width:320,height:900},reducedMotion:'reduce'});
  await page.route('**/firebase-site-content.js',r=>r.fulfill({contentType:'text/javascript',body:`export async function applyLiveContent(){window.CONTENT.blog={posts:[{published:true,slug:'spacing-fixture',title:'Community field notes',excerpt:'A fixture for layout checks.',project:'Community',paragraphs:['A short field note for layout verification.']}]};}`}));
  await page.goto(url('blog.html'),{waitUntil:'domcontentloaded'});
  await page.locator('.journal-card').waitFor();
  for(const width of [320,390,768,1440]){
   await page.setViewportSize({width,height:900});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,`journal overflow ${width}`);
   const controls=await page.locator('.journal-tools input,.journal-tools select').evaluateAll(es=>es.map(e=>e.getBoundingClientRect().toJSON()));
   assert.ok(controls.every(r=>r.height>=48&&r.x>=0&&r.right<=width+1));
  }
  await page.locator('.journal-card a').click();await page.locator('#articleBody p').waitFor();
  await page.route('https://www.gstatic.com/firebasejs/**/firebase-app.js',r=>r.fulfill({contentType:'text/javascript',body:'export const initializeApp=()=>({}),getApps=()=>[],getApp=()=>({});'}));
  await page.route('https://www.gstatic.com/firebasejs/**/firebase-firestore.js',r=>r.fulfill({contentType:'text/javascript',body:`export const getFirestore=()=>({}),doc=()=>({}),getDoc=async()=>({exists:()=>true,id:'spacing-fixture',data:()=>({restaurant_name:'A donor with a long community business name',volunteer_name:'A community volunteer',chapter_name:'Memphis',weight_lbs:100,meals_equivalent:120,receipt_no:'TEST-ONLY',org:{legalName:'BetterNature Inc.',website:'betternatureofficial.org'}})});`}));
  await page.goto(url('receipt.html?id=spacing-fixture'),{waitUntil:'domcontentloaded'});
  await page.locator('.impact-tile').first().waitFor();
  for(const width of [320,390,768,1440]){
   await page.setViewportSize({width,height:900});
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,`receipt overflow ${width}`);
   const r=await page.locator('.receipt').boundingBox();assert.ok(r.x>=0&&r.x+r.width<=width);
   assert.ok(await page.locator('.receipt').evaluate(e=>parseFloat(getComputedStyle(e).paddingLeft)>=24));
   if(width===390)await page.screenshot({path:'/tmp/bn-spacing-receipt.png',fullPage:true});
  }
  await page.emulateMedia({media:'print'});
  assert.equal(await page.locator('.actions').evaluate(e=>getComputedStyle(e).display),'none');
  console.log('Journal listing/article, long receipt fields, mobile receipt grid and print layout passed');
  await page.close();
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
