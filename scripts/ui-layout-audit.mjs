// Critical UI layout gate: test actual local Astro pages in three engines and iPhone-like viewports.
// No external requests, live submissions, personal information or production access.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium, firefox, webkit, devices } from 'playwright-core';
const base = new URL(process.env.BASE ?? 'http://127.0.0.1:4321');
assert.ok(['127.0.0.1','localhost'].includes(base.hostname) && base.protocol==='http:','local UI audit only');
const out='ui-layout-evidence';
mkdirSync(out,{recursive:true});
const pages=['/','/collections/','/collections/floral/','/collections/custom-theme/','/collections/vintage/','/menu/','/enquiry/','/story/','/faq/','/size-guide/','/cake-care/','/how-it-works/','/saved/','/privacy/'];
const viewports=[[320,568],[360,640],[375,667],[390,844],[412,915],[430,932],[844,390],[768,1024],[1023,768],[1024,768],[1280,800],[1440,900],[2560,1440]];
const observations=[], failures=[];
const fail=(label,problems)=>{if(problems.length){failures.push({label,problems});console.error('FAIL '+label+' '+JSON.stringify(problems));}};
for(const [engine,type] of Object.entries({chromium,firefox,webkit})){
  const browser=await type.launch(engine==='chromium'?{channel:'chrome'}:{});
  try{
    for(const [width,height] of viewports){
      const mobile=width<1024;
      const context=await browser.newContext({
        ...(mobile && engine!=='firefox'?devices['iPhone 13']:{}),
        viewport:{width,height},deviceScaleFactor:1,
        hasTouch:mobile,reducedMotion:'reduce',
      });
      try{
        const page=await context.newPage();
        const errors=[];
        page.on('pageerror',e=>errors.push(String(e)));
        await page.route('**/*',r=>new URL(r.request().url()).origin===base.origin?r.continue():r.abort());
        for(const path of pages){
          errors.length=0;
          const label=engine+' '+width+'x'+height+' '+path;
          try{
            const response=await page.goto(new URL(path,base).href,{waitUntil:'domcontentloaded',timeout:20000});
            assert.equal(response?.status(),200,'route must render');
            await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});
            const report=await page.evaluate(()=>{
              const issues=[], rect=e=>e.getBoundingClientRect(), vw=document.documentElement.clientWidth;
              const visible=e=>e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
              const allowScroll=e=>{for(let p=e.parentElement;p&&p!==document.body;p=p.parentElement){if(/^(auto|scroll)$/.test(getComputedStyle(p).overflowX)&&p.scrollWidth>p.clientWidth+1)return true}return false};
              const identify=e=>e.id?'#'+e.id:e.tagName+'.'+(typeof e.className==='string'?e.className.replace(/\s+/g,'.'):'');
              const bounded=(e)=>{if(!visible(e)||allowScroll(e))return;const r=rect(e);if(r.left < -1||r.right > vw+1)issues.push(identify(e)+' outside viewport '+Math.round(r.left)+'…'+Math.round(r.right)+' of '+vw)};
              const overflow=document.documentElement.scrollWidth-vw;
              if(overflow>1)issues.push('document horizontal overflow '+overflow+'px');
              const header=document.querySelector('.c-top');
              if(!header)issues.push('missing site header');else{
                const hr=rect(header);
                if(Math.abs(hr.left)>1||Math.abs(hr.right-vw)>1)issues.push('header does not span viewport');
                const brand=header.querySelector('.c-brand'), nav=header.querySelector('.c-dnav'), menu=header.querySelector('.c-menubtn');
                for(const e of [brand,nav,menu].filter(Boolean))bounded(e);
                if(brand){const br=rect(brand);for(const e of [nav,menu].filter(e=>e&&visible(e))){if(rect(e).left<br.right-1)issues.push('brand overlaps visible navigation')}}
              }
              for(const e of document.querySelectorAll('main h1,main h2,main .c-btn,main .btn,main .c-chip,main .c-fi,main .c-field,main .gal-open,main .gal-pick,main .c-pickup,main .c-cat'))bounded(e);
              const tab=document.querySelector('.c-tabbar');
              if(tab&&visible(tab)){
                const tr=rect(tab);
                if(Math.abs(tr.left)>1||Math.abs(tr.right-vw)>1)issues.push('bottom navigation does not span viewport');
                const links=[...tab.querySelectorAll('a')];
                const expected=['home','grid','enquiry','heart'];
                const slots=[],labels=[];
                for(const [i,e] of links.entries()){
                  bounded(e);const r=rect(e);if(r.width<44||r.height<44)issues.push('undersized mobile navigation target');
                  const slot=e.querySelector('.c-tab-icon'),glyph=slot?.querySelector('svg'),label=e.querySelector('.c-tab-label');
                  if(!slot||!glyph||!label||glyph.dataset.icon!==expected[i]){issues.push('incorrect tab icon '+i);continue}
                  const sr=rect(slot),gr=rect(glyph),lr=rect(label);slots.push(sr.top);labels.push(lr.top);
                  if(Math.abs(sr.width-34)>1||Math.abs(sr.height-34)>1||Math.abs(gr.width-24)>1||Math.abs(gr.height-24)>1||Math.abs((gr.left+gr.right-r.left-r.right)/2)>1)issues.push('inconsistent tab icon geometry '+i);
                  if(lr.top<sr.bottom-1)issues.push('tab label overlaps icon '+i);
                }
                if(links.length!==4||slots.length!==4||Math.max(...slots)-Math.min(...slots)>1||Math.max(...labels)-Math.min(...labels)>1)issues.push('tab icon or label baselines differ');
              }
              // A collection descendant retains the section highlight; exact routes use page semantics.
              const pathname=location.pathname;
              if(/^\/collections\//.test(pathname)){
                for(const selector of ['.c-dnav','.c-tabbar']){
                  const nav=document.querySelector(selector), active=nav?.querySelectorAll('a[aria-current]');
                  const link=nav?.querySelector('a[href="/collections/"]');
                  if(!link||active?.length!==1||link.getAttribute('aria-current')!==(pathname==='/collections/'?'page':'location'))issues.push('collection navigation loses section context '+selector);
                }
              }
              const stage=document.querySelector('.c-stage'), cake=stage?.querySelector('img');
              let hero=null;
              if(stage&&cake){
                const sr=rect(stage),ir=rect(cake),hr=header&&rect(header),tx=document.querySelector('.c-htxt')&&rect(document.querySelector('.c-htxt'));
                hero={top:ir.top-sr.top,bottom:sr.bottom-ir.bottom,left:ir.left-sr.left,right:sr.right-ir.right};
                if(hero.top<8||hero.bottom<8||hero.left < -1||hero.right < -1)issues.push('hero cake escapes its image stage '+JSON.stringify(hero));
                if(hr&&ir.top<hr.bottom+8)issues.push('cake lacks header clearance');
                if(tx&&ir.left<tx.right-1&&ir.right>tx.left+1&&ir.top<tx.bottom-1&&ir.bottom>tx.top+1)issues.push('cake overlaps hero text');
                const arch=stage.querySelector('.c-arch');if(arch){const ar=rect(arch);if(ar.left<sr.left-1||ar.right>sr.right+1||ar.top<sr.top-1||ar.bottom>sr.bottom+1)issues.push('decorative arch escapes hero stage')}
              }
              const controls=[...document.querySelectorAll('#wiz-form .c-fi')].filter(e=>!e.closest('[hidden]'));
              let fields=null;
              if(controls.length){
                const reference=rect(document.querySelector('#f-serv'));
                fields=controls.map(e=>{const r=rect(e);return{id:e.id,left:r.left,right:r.right,height:r.height}});
                for(const field of fields)if(Math.abs(field.left-reference.left)>1||Math.abs(field.right-reference.right)>1)issues.push('misaligned form field '+field.id);
                for(const field of fields.filter(f=>f.id!=='f-notes'))if(Math.abs(field.height-reference.height)>2)issues.push('inconsistent single-line control height '+field.id);
                const action=document.querySelector('.c-actions');
                if(!action||getComputedStyle(action).position!=='static')issues.push('submit action must remain in document flow');
                if(action&&rect(action).top<rect(document.querySelector('#bot4')).bottom-1)issues.push('submit action covers preceding content');
              }
              const finder=document.querySelector('#finder');
              let sizeFinder=null;
              if(finder){
                const input=finder.querySelector('#guests'),button=finder.querySelector('button'),ask=finder.querySelector('.c-size-ask');
                if(!input||!button||!ask)issues.push('size finder missing unified controls');else{
                  const ir=rect(input),br=rect(button),ar=rect(ask);
                  sizeFinder={input:ir.toJSON(),button:br.toJSON(),ask:ar.toJSON()};
                  if(Math.abs(ir.height-br.height)>1||ir.height<52||br.height<52)issues.push('size finder control height mismatch');
                  if(innerWidth<640){
                    if(Math.abs(ir.left-ar.left)>1||Math.abs(ir.right-ar.right)>1||Math.abs(br.left-ar.left)>1||Math.abs(br.right-ar.right)>1||br.top<ir.bottom+8)issues.push('size finder mobile controls not aligned');
                  }else if(Math.abs(ir.top-br.top)>1||br.left<ir.right+8||Math.abs(br.right-ar.right)>1)issues.push('size finder wide control alignment');
                }
              }
              return{issues,overflow,hero,fields,sizeFinder};
            });
            const problems=[...report.issues,...errors.map(e=>'page error: '+e)];
            if(path==='/enquiry/'){
              // Native date control must remain editable; compare filled-state geometry, too.
              await page.waitForFunction(()=>!document.getElementById('f-date')?.matches(':disabled'));
              await page.locator('#f-date').fill('2099-12-17');
              const filled=await page.evaluate(()=>{
                const date=document.getElementById('f-date'),a=date.getBoundingClientRect(),b=document.getElementById('f-serv').getBoundingClientRect();
                return{type:date.type,value:date.value,leftDelta:a.left-b.left,rightDelta:a.right-b.right,heightDelta:a.height-b.height,overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth};
              });
              if(filled.type!=='date'||filled.value!=='2099-12-17'||Math.abs(filled.leftDelta)>1||Math.abs(filled.rightDelta)>1||Math.abs(filled.heightDelta)>2||filled.overflow>1)problems.push('filled native date alignment '+JSON.stringify(filled));
              report.filled=filled;
              // Focus transitions must not shrink the form and move controls as the keyboard/nav changes.
              const padding=()=>page.locator('#wiz').evaluate(e=>getComputedStyle(e).paddingBottom);
              await page.locator('#f-ack').focus();
              await page.waitForFunction(()=>!document.documentElement.classList.contains('c-kb'));
              const restingPadding=await padding();
              await page.locator('#f-contact').focus();
              if(await padding()!==restingPadding)problems.push('form padding changes when text input gains focus');
              await page.locator('#f-ack').focus();
              await page.waitForFunction(()=>!document.documentElement.classList.contains('c-kb'));
              const consent=await page.locator('#f-ack').evaluate(e=>{
                const label=e.labels[0],link=document.getElementById('ack-privacy');
                return{labelHeight:label.getBoundingClientRect().height,explicitLabel:label.htmlFor==='f-ack',separateLink:!!link&&!label.contains(link),linkHeight:link?.getBoundingClientRect().height??0};
              });
              report.consent=consent;
              if(consent.labelHeight<44||!consent.explicitLabel||!consent.separateLink||consent.linkHeight<44)problems.push('consent touch targets or privacy link not independent');
              // Exercise scrolling to each field/submit without invoking a live submission.
              for(const id of ['f-date','f-size','f-serv','f-flavour','f-theme','f-notes','f-name','f-contact','f-ack','ack-privacy','btn-next']){
                const hit=await page.locator('#'+id).evaluate(e=>{e.scrollIntoView({block:'center',behavior:'instant'});const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;const hit=document.elementFromPoint(x,y);return !!hit&&(hit===e||e.contains(hit))});
                if(!hit)problems.push('control obscured after scrolling #'+id);
              }
              await page.evaluate(()=>{document.activeElement?.blur();window.scrollTo(0,0)});
            }
            if(path==='/size-guide/'){
              const guest=page.locator('#guests'),suggest=page.locator('#finder button'),result=page.locator('#result');
              await guest.fill('0');await suggest.click();
              if(await guest.getAttribute('aria-invalid')!=='true'||!(await result.textContent())?.includes('1 to 10,000'))problems.push('size finder invalid count not explained');
              await guest.fill('24');
              if(await result.textContent()!==''||await guest.getAttribute('aria-invalid')!==null)problems.push('size finder stale state after editing');
              await suggest.click();
              if(!(await result.textContent())?.includes('7 inch round, about 25 servings')||await result.locator('a').getAttribute('href')!=='/enquiry/?servings=24')problems.push('size finder recommendation/handoff mismatch');
              await guest.fill('101');await suggest.click();
              if(!(await result.textContent())?.includes('consultation')||await result.locator('a').getAttribute('href')!=='/enquiry/')problems.push('size finder large party consultation mismatch');
              if(await page.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1))problems.push('size finder result overflows');
              await guest.fill('');await page.evaluate(()=>{document.activeElement?.blur();window.scrollTo(0,0)});
            }
            fail(label,problems);
            observations.push({engine,width,height,path,...report,problems});
            if((width===390||width===1440||problems.length)&&['/','/enquiry/','/size-guide/'].includes(path)){
              await page.screenshot({path:out+'/'+engine+'-'+width+'x'+height+'-'+(path==='/'?'home':path.slice(1,-1))+'.png',animations:'disabled'});
            }
          }catch(error){fail(label,[String(error)]);observations.push({engine,width,height,path,problems:[String(error)]});}
        }
      }finally{await context.close()}
    }
  }finally{await browser.close()}
}
writeFileSync(out+'/observations.json',JSON.stringify({revision:process.env.GITHUB_SHA??null,expected:3*viewports.length*pages.length,observations,failures},null,2));
console.log('UI layout audit: '+observations.length+'/'+(3*viewports.length*pages.length)+' route/viewport/engine cases; '+failures.length+' failed');
assert.equal(failures.length,0,'critical layout failures; inspect observations.json');
