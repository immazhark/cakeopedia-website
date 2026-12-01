// Browser-engine proof of the open form, with deterministic synthetic transports.
// This is not a live Turnstile, Worker, real-device or production test.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { firefox, webkit } from 'playwright-core';
import sharp from 'sharp';

const base = new URL(process.env.BASE ?? 'http://127.0.0.1:4321');
assert.ok(['127.0.0.1', 'localhost'].includes(base.hostname) && base.protocol === 'http:', 'local synthetic tests only');
const axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const picture = await sharp({ create: { width: 160, height: 120, channels: 3, background: '#91ae8f' } }).png().toBuffer();
const attachmentId = '89ac434f-763c-4568-9db1-7ffba3c6dbf4';
const receipt = 'CK-3f0c1c52-8f3e-4a7e-9f5b-0d2d6e8e6a11';
const widget = "window.turnstile={render(el,o){this.o=o;return 'synthetic-widget'},reset(){queueMicrotask(()=>this.o.callback('synthetic-test-token'))},remove(){}};window.syntheticUnlock=()=>window.turnstile.o.callback('synthetic-test-token')";
for (const [engine, type] of Object.entries({ firefox, webkit })) {
  const browser = await type.launch();
  try {
    // Menu links must dismiss the native dialog and restore the scroll state before navigation.
    // The pre-navigation snapshot catches the defect even when back navigation is not cached by CI.
    for(const viewport of [{width:390,height:844},{width:844,height:390}]){
      const context=await browser.newContext({viewport,reducedMotion:'reduce'});
      try{
        const p=await context.newPage(),errors=[];
        p.on('pageerror',e=>errors.push(String(e)));
        await p.route('**/*',r=>new URL(r.request().url()).origin===base.origin?r.continue():r.abort());
        await p.goto(new URL('/story/',base).href);
        const menu=p.locator('#menu'),button=p.locator('#menu-btn');
        await button.click();
        await menu.waitFor({state:'visible'});
        assert.equal(await p.locator('html').evaluate(e=>e.classList.contains('c-lock')),true);
        await p.evaluate(()=>{
          document.addEventListener('click',e=>{
            if(e.target.closest('#menu a[href="/size-guide/"]')){
              const menu=document.getElementById('menu');
              sessionStorage.setItem('synthetic-menu-state',JSON.stringify({open:menu.open,animated:menu.classList.contains('c-open-now'),locked:document.documentElement.classList.contains('c-lock')}));
            }
          });
        });
        await Promise.all([p.waitForURL('**/size-guide/'),menu.locator('a[href="/size-guide/"]').click()]);
        assert.deepEqual(await p.evaluate(()=>JSON.parse(sessionStorage.getItem('synthetic-menu-state'))),{open:false,animated:false,locked:false},'menu fully dismissed before navigation');
        await p.goBack();await p.waitForURL('**/story/');
        assert.equal(await menu.evaluate(e=>e.open),false,'back returns to an unobstructed page');
        assert.equal(await p.locator('html').evaluate(e=>e.classList.contains('c-lock')),false);
        await button.click();await menu.waitFor({state:'visible'});
        await p.setViewportSize({width:1440,height:900});
        await menu.waitFor({state:'hidden'});
        assert.equal(await p.locator('html').evaluate(e=>e.classList.contains('c-lock')),false,'desktop resize releases menu scroll lock');
        assert.equal(await p.locator('.c-brand').evaluate(e=>e===document.activeElement),true,'focus moves to visible brand on desktop');
        await p.setViewportSize(viewport);
        await button.click();await menu.waitFor({state:'visible'});
        await p.keyboard.press('Escape');await menu.waitFor({state:'hidden'});
        assert.equal(await button.evaluate(e=>e===document.activeElement),true,'Escape restores mobile menu button focus');
        assert.deepEqual(errors,[]);
        console.log('PASS '+engine+' '+viewport.width+'px menu navigation, back, resize and focus');
      }finally{await context.close()}
    }
    // Collection cover presentation under a controlled failed request and a successful image.
    // Synthetic bytes are confined to the local test; no substitutions in site content.
    for (const width of [390,1440]) {
      const context=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'});
      try {
        const p=await context.newPage(),errors=[];
        p.on('pageerror',error=>errors.push(String(error)));
        await p.route('**/*',r=>{
          const u=new URL(r.request().url());
          if(u.origin!==base.origin)return r.abort();
          if(/^\/media\/img\/pink-rose-crown-\d+\.(?:avif|webp|jpg)$/.test(u.pathname))return r.abort();
          if(/^\/media\/img\/(?:balloon-he-or-she|vintage-fig-cross-stitch)-\d+\.(?:avif|webp|jpg)$/.test(u.pathname))return r.fulfill({contentType:'image/png',body:picture});
          return r.continue();
        });
        await p.goto(new URL('/collections/',base).href);
        const failed=p.locator('.c-cat--1 .c-catpic'),ok=p.locator('.c-cat--2 .c-catpic');
        await failed.scrollIntoViewIfNeeded();
        await p.waitForFunction(()=>document.querySelector('.c-cat--1 .c-catpic')?.getAttribute('data-photo-state')==='unavailable');
        assert.equal(await failed.locator('img').isVisible(),false,'broken browser photo is not visible');
        const fallback=failed.locator('.c-catfallback');
        assert.equal(await fallback.textContent().then(t=>t.trim()),'Photo temporarily unavailable');
        assert.equal(await fallback.isVisible(),true);
        const geometry=await failed.evaluate(el=>{const r=el.getBoundingClientRect(),f=el.querySelector('.c-catfallback').getBoundingClientRect();return{ratio:r.width/r.height,contained:f.left>=r.left-1&&f.right<=r.right+1&&f.top>=r.top-1&&f.bottom<=r.bottom+1}});
        assert.ok(Math.abs(geometry.ratio-.8)<.015&&geometry.contained,'stable contained 4:5 cover');
        await ok.scrollIntoViewIfNeeded();
        await p.waitForFunction(()=>document.querySelector('.c-cat--2 .c-catpic')?.getAttribute('data-photo-state')==='ready');
        assert.equal(await ok.locator('img').isVisible(),true);
        assert.equal(await ok.locator('.c-catfallback').isVisible(),false);
        await Promise.all([p.waitForURL('**/collections/floral/'),p.locator('.c-cat--1 a').click()]);
        assert.deepEqual(errors,[]);
        console.log('PASS '+engine+' '+width+'px collection cover failure presentation, successful photo and navigation');
      }finally{await context.close()}
    }
    // With scripts blocked, do not invite someone to type details into a non-working form.
    const offline = await browser.newContext({viewport:{width:390,height:844}, javaScriptEnabled:false});
    try {
      const p = await offline.newPage();
      await p.goto(new URL('/enquiry/',base).href);
      assert.equal(await p.locator('#f-name').isDisabled(),true,'personal input unavailable without initialized JS');
      assert.equal(await p.locator('#btn-next').isDisabled(),true,'cannot submit a native GET form');
      assert.equal(await p.locator('#form-unavailable').isVisible(),true,'clear fallback message');
      assert.match(await p.locator('#form-unavailable a').getAttribute('href'),/^https:\/\/www\.instagram\.com\/cakeopedia\.austin\//);
      console.log('PASS '+engine+' script-disabled enquiry fallback');
    } finally { await offline.close(); }
    // Test the exact DOM transition separately, with the real initializer blocked.
    // Normal initialization and submission are exercised below; this isolates geometry from module timing.
    for (const width of [320,390,1440]) {
      const c=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'});
      try {
        const p=await c.newPage();
        let blocked=false;
        await p.route('**/*',route=>{
          const u=new URL(route.request().url());
          if (u.origin!==base.origin) return route.abort();
          if (u.pathname.endsWith('/scripts/wizard.ts')) { blocked=true; return route.abort(); }
          return route.continue();
        });
        await p.goto(new URL('/enquiry/',base).href,{timeout:20000});
        await p.evaluate(async()=>{
          await Promise.race([document.fonts.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('font timeout')),8000))]);
          await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        });
        assert.equal(blocked,true,'real initializer blocked');
        assert.equal(await p.locator('#form-unavailable').isVisible(),true,'clear fallback when module fails');
        assert.equal(await p.locator('#btn-next').isDisabled(),true,'failed module cannot collect details');
        const before=await p.locator('#wiz-form').evaluate(e=>e.getBoundingClientRect().top);
        await p.evaluate(()=>{
          document.getElementById('wiz-controls').disabled=false;
          document.getElementById('form-unavailable').hidden=true;
        });
        const after=await p.locator('#wiz-form').evaluate(e=>e.getBoundingClientRect().top);
        assert.equal(await p.locator('#form-unavailable').isVisible(),false);
        assert.ok(Math.abs(after-before)<=1,'initializing form moved its top by '+(after-before)+'px at '+width+'px');
        console.log('PASS '+engine+' '+width+'px stable initialization geometry: '+(after-before)+'px');
      } finally {await c.close();}
    }
    // Real native-dialog interactions on both engines; local approved media only.
    for (const width of [320,1440]) {
      const c=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'});
      try {
        const p=await c.newPage(), errors=[];
        p.on('pageerror',e=>errors.push(String(e)));
        await p.route('**/*',r=>new URL(r.request().url()).origin===base.origin?r.continue():r.abort());
        await p.goto(new URL('/collections/',base).href);
        const opener=p.locator('[data-open="blush-gold"]');
        await opener.focus();await p.keyboard.press('Enter');
        const dialog=p.locator('#detail'), more=p.locator('#detail-more');
        await dialog.waitFor({state:'visible'});
        await p.waitForFunction(()=>document.activeElement?.id==='detail-close');
        assert.equal(await dialog.getAttribute('aria-labelledby'),'detail-title');
        const heart=p.locator('#detail-heart'), feedback=p.locator('#detail-save-status');
        await heart.click();
        assert.equal(await heart.getAttribute('aria-pressed'),'true');
        assert.equal(await feedback.textContent(),'Saved to your moodboard');
        assert.equal(await feedback.getAttribute('data-persisted'),'true');
        assert.equal(await feedback.evaluate(e=>e.closest('dialog')?.open),true,'feedback is in the active top-layer dialog');
        assert.equal(await p.locator('#toast').evaluate(e=>e.classList.contains('c-on')),false,'no hidden background toast');
        await heart.click();
        assert.equal(await feedback.textContent(),'Removed from your moodboard');
        // Simulate denied writes in this isolated browser context; never touch actual user storage.
        await p.evaluate(()=>{
          window.__originalSaveWrite=Storage.prototype.setItem;
          Storage.prototype.setItem=function(){throw Error('synthetic storage denial')};
        });
        try{
          await heart.click();
          assert.equal(await heart.getAttribute('aria-pressed'),'true');
          assert.equal(await feedback.textContent(),'Saved for this page only. Browser storage is unavailable.');
          assert.equal(await feedback.getAttribute('data-persisted'),'false');
          await feedback.scrollIntoViewIfNeeded();
          assert.equal(await feedback.evaluate(e=>{const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return hit===e||e.contains(hit)}),true,'feedback remains visible and unobscured');
          await heart.click();
          assert.equal(await feedback.textContent(),'Removed for this page only. Browser storage is unavailable.');
        }finally{await p.evaluate(()=>{Storage.prototype.setItem=window.__originalSaveWrite;delete window.__originalSaveWrite;});}
        await heart.click();await heart.click();
        assert.equal(await feedback.getAttribute('data-persisted'),'true','recovery resumes durable saving');
        assert.equal(await more.evaluate(e=>e.inert),width<1024,'collapsed mobile content excluded; desktop exposed');
        if(width<1024){
          await p.locator('#detail-exp').click();
          assert.equal(await p.locator('#detail-exp').getAttribute('aria-expanded'),'true');
          assert.equal(await more.evaluate(e=>e.inert),false);
          await p.locator('#detail-exp').click();
          assert.equal(await more.evaluate(e=>e.inert),true);
          await p.locator('#detail-exp').focus();
          await p.setViewportSize({width:1440,height:900});
          await p.waitForFunction(()=>!document.getElementById('detail-more').inert);
          await p.waitForFunction(()=>document.activeElement?.id==='detail-close');
          await p.setViewportSize({width:320,height:844});
          await p.waitForFunction(()=>document.getElementById('detail-more').inert);
        }
        await p.locator('#detail-next').focus();
        await p.keyboard.press('ArrowRight');
        await p.waitForFunction(()=>document.getElementById('detail-title').textContent==='Blush roses');
        assert.equal(await p.locator('#detail-title').textContent(),'Blush roses');
        assert.match(await p.locator('#detail-announcement').textContent(),/Blush roses/,'live announcement identifies current cake');
        assert.equal(await feedback.textContent(),'','feedback does not follow a different cake');
        await p.addScriptTag({path:axePath});
        const violations=await p.evaluate(async()=>(await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>v.id));
        assert.deepEqual(violations,[]);
        await p.keyboard.press('Escape');
        await dialog.waitFor({state:'hidden'});
        assert.equal(await opener.evaluate(e=>e===document.activeElement),true);
        await p.goForward();await dialog.waitFor({state:'visible'});
        // Rapid back/forward during a closing transition must not leave a dead open dialog.
        await p.evaluate(()=>history.back());
        await p.waitForFunction(()=>!location.hash);
        await p.evaluate(()=>history.forward());
        await p.waitForFunction(()=>location.hash==='#cake-blush-roses');
        await p.waitForFunction(()=>document.querySelector('#detail[open].c-open-now'));
        await p.waitForTimeout(350);
        assert.equal(await dialog.evaluate(e=>e.open),true);
        await p.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
        assert.equal(await p.locator('html').evaluate(e=>e.classList.contains('c-lock')),false);
        assert.deepEqual(errors,[]);
        console.log('PASS '+engine+' '+width+'px gallery: modal, expansion, resize, keyboard, history, axe');
      }finally{await c.close();}
    }
    // Actual failed-photo and recovery journey in an isolated local browser. Deliberately
    // block only the requested design; strict release-media audits remain unchanged.
    for (const width of [320,1440]) {
      const context=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'});
      try {
        const p=await context.newPage(), errors=[];
        p.on('pageerror',e=>errors.push(String(e)));
        await p.route('**/*',r=>{
          const u=new URL(r.request().url());
          if(u.origin!==base.origin)return r.abort();
          return /^\/atelier\/img\/blush-roses(?:-480)?\.webp$/.test(u.pathname)?r.abort():r.continue();
        });
        await p.goto(new URL('/collections/',base).href);
        await p.locator('[data-open="blush-gold"]').click();
        await p.waitForFunction(()=>document.getElementById('detail-img')?.dataset.photoState==='ready');
        await p.locator('#detail-next').click();
        await p.waitForFunction(()=>document.getElementById('detail-img')?.dataset.photoState==='unavailable');
        assert.equal(await p.locator('#detail-title').textContent(),'Blush roses');
        const feedback=p.locator('#detail-photo-status'), image=p.locator('#detail-img');
        assert.equal(await image.isVisible(),false,'broken image is not exposed');
        assert.equal(await feedback.textContent(),'Photo temporarily unavailable. You can still browse other designs.');
        assert.equal(await feedback.getAttribute('role'),'status');
        assert.equal(await feedback.isVisible(),true);
        assert.equal(await p.locator('#detail-next').isEnabled(),true);
        await p.evaluate(()=>{window.__oldPhoto=document.getElementById('detail-img')});
        await p.locator('#detail-next').click();
        await p.waitForFunction(()=>document.getElementById('detail-img')?.dataset.photoState==='ready');
        assert.equal(await p.locator('#detail-title').textContent(),'Tiered with red florals');
        assert.equal(await image.isVisible(),true);
        assert.equal(await feedback.textContent(),'','feedback clears on a valid design');
        await p.evaluate(()=>{window.__oldPhoto.dispatchEvent(new Event('error'));delete window.__oldPhoto;});
        assert.equal(await image.getAttribute('data-photo-state'),'ready','detached photo cannot corrupt current state');
        assert.equal(await feedback.textContent(),'');
        await p.locator('#detail-prev').click();
        await p.waitForFunction(()=>document.getElementById('detail-img')?.dataset.photoState==='unavailable');
        await p.locator('#detail-prev').click();
        await p.waitForFunction(()=>document.getElementById('detail-img')?.dataset.photoState==='ready');
        assert.equal(await feedback.textContent(),'');
        await p.keyboard.press('Escape');
        await p.locator('#detail').waitFor({state:'hidden'});
        assert.deepEqual(errors,[]);
        console.log('PASS '+engine+' '+width+'px gallery photo failure, recovery and stale-event isolation');
      }finally{await context.close()}
    }
    for (const width of [320, 390, 1440]) {
      const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce' });
      const page = await context.newPage();
      const errors = [], submissions = [];
      let uploads = 0, removals = 0, releaseFirst, releaseUpload, releaseRemoval;
      const firstResponse = new Promise(resolve=>{releaseFirst=resolve;});
      const uploadResponse = new Promise(resolve=>{releaseUpload=resolve;});
      const removalResponse = new Promise(resolve=>{releaseRemoval=resolve;});
      page.on('pageerror', e => errors.push(String(e)));
      await page.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (url.origin === 'https://challenges.cloudflare.com') {
          if (url.pathname === '/turnstile/v0/api.js') return route.fulfill({ contentType: 'application/javascript', body: widget });
          return route.abort();
        }
        if (url.origin !== base.origin) return route.abort();
        if (url.pathname === '/api/catalogue') {
          return route.fulfill({ status: 200, json: { version: 7, catalogue: { flavours: [
            { name: 'Synthetic available flavour', available: true },
            { name: 'Synthetic paused flavour', available: false },
          ] } } });
        }
        if (url.pathname === '/api/uploads' && route.request().method() === 'POST') {
          uploads++;
          assert.equal(route.request().headers()['x-bot-token'], 'synthetic-test-token');
          await uploadResponse;
          return route.fulfill({ status: 201, json: { attachmentId } });
        }
        if (url.pathname === '/api/uploads/' + attachmentId && route.request().method() === 'DELETE') {
          removals++;
          await removalResponse;
          return route.fulfill({ status: 204 });
        }
        if (url.pathname === '/api/enquiries') {
          submissions.push(route.request().postDataJSON());
          if(submissions.length===1) await firstResponse;
          return route.fulfill(submissions.length === 1 ? { status: 503, json: { error: 'receipt_unconfirmed' } } : submissions.length === 2 ? { status: 201, json: { reference: 'invalid' } } : { status: 200, json: { reference: receipt } });
        }
        return route.continue();
      });
      try {
        await page.goto(new URL('/enquiry/', base).href);
        await page.locator('#btn-next').waitFor();
        await page.waitForFunction(()=>!document.getElementById('btn-next').matches(':disabled'));
        assert.equal(await page.locator('#form-unavailable').isVisible(),false,'fallback hidden only after initialization');
        await page.locator('#f-flavour option[value="Synthetic available flavour"]').waitFor({ state: 'attached', timeout: 5000 });
        assert.deepEqual(await page.locator('#f-flavour option').evaluateAll(options => options.map(o => o.value)), ['', 'Synthetic available flavour', 'Not sure yet'], 'only current available published flavours and the unsure option');

        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'no horizontal overflow');
        assert.equal(await page.locator('[data-pick],[data-occ],#creation-chip').count(), 0, 'no cake picker');
        await page.locator('#btn-next').focus();
        await page.keyboard.press('Enter');
        await page.waitForFunction(() => document.activeElement?.id === 'f-date');
        assert.equal(await page.locator('#f-date').getAttribute('aria-invalid'), 'true');
        assert.equal(await page.locator('#f-servings').getAttribute('aria-describedby'), 'serv-h err-servings');
        await page.fill('#f-date', '2099-01-15');
        await page.fill('#f-servings', '24');
        assert.equal(await page.locator('#f-servings').getAttribute('aria-describedby'), 'serv-h');
        await page.selectOption('#f-flavour', 'Not sure yet');
        await page.fill('#f-theme', 'Synthetic floral theme');
        await page.fill('#f-name', 'Synthetic Tester');
        await page.locator('[data-kind="phone"]').click();
        assert.equal(await page.locator('#f-contact').getAttribute('type'), 'tel');
        await page.fill('#f-contact', '(512) 555-0100');
        // Preserve the real repeated native checkbox checks. Record pointer/focus event order only,
        // never input values, to diagnose the intermittent desktop Firefox click if it recurs.
        const ack=page.locator('#f-ack');
        await page.evaluate(()=>{
          const events=[];
          const capture=e=>{
            const target=e.target;
            const ack=document.getElementById('f-ack'),r=ack.getBoundingClientRect();
            events.push({type:e.type,target:target.id||target.tagName,active:document.activeElement?.id,checked:ack.checked,x:r.x,y:r.y,scrollY,fonts:document.fonts.status,kb:document.documentElement.classList.contains('c-kb'),t:Math.round(performance.now())});
            if(events.length>40)events.shift();
          };
          for(const type of ['pointerdown','pointerup','click','focusin','focusout','input','change'])document.addEventListener(type,capture,true);
          window.__consentEvents=events;
        });
        assert.equal(await ack.evaluate(e=>e.labels.length),1,'one explicit native label');
        assert.equal(await ack.evaluate(e=>e.labels[0].htmlFor), 'f-ack');
        assert.equal(await ack.evaluate(e=>e.labels[0].querySelector('a')===null),true,'privacy link is independent');
        assert.equal(await page.locator('#ack-privacy').getAttribute('href'),'/privacy/');
        assert.equal(await ack.evaluate(e=>e.labels[0].getBoundingClientRect().height>=44),true,'label has a generous touch area');
        for(let i=0;i<4;i++){
          try {
            await page.check('#f-ack');
            assert.equal(await ack.isChecked(),true);
            await page.uncheck('#f-ack');
            assert.equal(await ack.isChecked(),false);
          } catch(error){
            console.error('CHECKBOX_DIAGNOSTIC '+JSON.stringify(await ack.evaluate(e=>{
              const r=e.getBoundingClientRect(), hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
              return {checked:e.checked,active:document.activeElement?.id,rect:r.toJSON(),hit:hit?.id,hitClass:hit?.className,scrollY,viewport:[innerWidth,innerHeight]};
            })));
            console.error('CHECKBOX_EVENTS '+JSON.stringify(await page.evaluate(()=>window.__consentEvents)));
            throw error;
          }
        }
        await page.locator('#ack-copy').click();
        assert.equal(await ack.isChecked(),true,'label activates native checkbox');
        await page.locator('#ack-copy').click();
        assert.equal(await ack.isChecked(),false,'label deactivates native checkbox');
        await ack.focus();await page.keyboard.press('Space');
        assert.equal(await ack.isChecked(),true,'keyboard activates native checkbox');
        await page.keyboard.press('Space');
        assert.equal(await ack.isChecked(),false,'keyboard deactivates native checkbox');
        await page.check('#f-ack');
        await page.waitForFunction(() => typeof window.syntheticUnlock === 'function');
        // A pending selection must be cancellable even before the widget issues a token.
        await page.setInputFiles('#f-ph', { name: 'synthetic.png', mimeType: 'image/png', buffer: picture });
        await page.locator('#photo-cancel').waitFor({ state: 'visible' });
        assert.equal(await page.locator('#f-ph').isDisabled(), true);
        await page.locator('#btn-next').evaluate(el => el.click());
        assert.equal(submissions.length, 0);
        await page.locator('#photo-cancel').click();
        assert.equal(await page.locator('#f-ph').isDisabled(), false);
        await page.evaluate(() => window.syntheticUnlock());
        assert.equal(uploads, 0, 'cancelled photo never uploads');
        await page.setInputFiles('#f-ph', { name: 'synthetic.png', mimeType: 'image/png', buffer: picture });
        try {
          await page.waitForFunction(()=>document.getElementById('photos')?.getAttribute('aria-busy')==='true');
          assert.equal(await page.locator('#ph-count').textContent(),'0 of 3 added · Adding photo…');
          assert.equal(await page.locator('#f-ph').isDisabled(),true);
        } finally { releaseUpload(); }
        await page.waitForFunction(() => document.getElementById('ph-count')?.textContent === '1 of 3 added' && !document.getElementById('f-ph').disabled);
        assert.equal(uploads, 1);
        await page.getByRole('button', { name: 'Remove photo 1' }).click();
        try {
          await page.waitForFunction(()=>document.getElementById('photos')?.getAttribute('aria-busy')==='true');
          assert.equal(await page.locator('#ph-count').textContent(),'1 of 3 added · Removing photo…');
          assert.equal(await page.locator('#f-ph').isDisabled(),true);
        } finally { releaseRemoval(); }
        await page.waitForFunction(() => document.getElementById('ph-count')?.textContent === '0 of 3 added');
        assert.equal(removals, 1);
        await page.waitForFunction(()=>document.activeElement?.id==='f-ph');
        assert.equal(await page.evaluate(() => document.activeElement?.id), 'f-ph', 'focus returns after photo removal');
        await page.addScriptTag({ path: axePath });
        const violations = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'] } })).violations.map(v => v.id));
        assert.deepEqual(violations, [], 'automated accessibility rules');
        await page.locator('#btn-next').evaluate(el => el.click());
        await page.waitForFunction(()=>document.getElementById('btn-next').getAttribute('aria-disabled')==='true');
        try {
          for(const id of ['f-date','f-servings','f-flavour','f-theme','f-name','f-contact','f-notes','f-ack']) assert.equal(await page.locator('#'+id).isDisabled(),true,id+' is locked while response pending');
          assert.equal(await page.locator('[data-kind="phone"]').isDisabled(),true);
        } finally {releaseFirst();}
        await page.locator('#sent-fail .c-errbox').waitFor();
        await page.waitForFunction(()=>!document.getElementById('f-theme').matches(':disabled'));
        assert.equal(await page.locator('#f-theme').inputValue(), 'Synthetic floral theme');
        assert.equal(await page.locator('#f-contact').inputValue(), '(512) 555-0100');
        await page.locator('#btn-next').evaluate(el => el.click());
        await page.locator('#sent-fail .c-errbox').waitFor();
        assert.equal(await page.locator('#f-contact').inputValue(), '(512) 555-0100');
        assert.equal(new URL(page.url()).pathname, '/enquiry/', 'invalid HTTP success does not confirm receipt');
        await page.locator('#btn-next').evaluate(el => el.click());
        await page.waitForURL('**/enquiry-received/?ref='+receipt);
        await page.locator('#ref').waitFor({state:'visible'});
        assert.equal(await page.locator('#ref-value').textContent(),receipt);
        assert.equal(submissions.length, 3);
        assert.equal(submissions[0].submissionId, submissions[2].submissionId);
        assert.equal(submissions[0].submissionId, submissions[1].submissionId, 'same idempotency key on retry');
        assert.deepEqual(submissions[1].attachmentIds, []);
        assert.equal(submissions[1].contact.kind, 'phone');
        assert.deepEqual(errors, [], 'no uncaught page errors');
        console.log('PASS ' + engine + ' ' + width + 'px: open form, keyboard, hints, attachments, cancellation, retry, axe');
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}
