// Repeatable local browser lab, not Lighthouse, production traffic, or field CWV.
// Controlled A/B (docs/qa/performance-lab.md): LAB_SAMPLES=5 LAB_PATHS=/ LAB_OUT=<json> LAB_TRACE=<trace.json> LAB_SHOT=<png>; trace and screenshot cover sample 1.
// Git Bash rewrites LAB_PATHS=/ into a Windows path: also set MSYS2_ENV_CONV_EXCL=LAB_PATHS there.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
const origin = `http://127.0.0.1:${process.env.LAB_PORT ?? 4322}`; // LAB_PORT when 4322 is taken by another local server
const dir = 'performance-evidence';
mkdirSync(dir,{recursive:true});
const profile = { viewport:{width:390,height:844}, deviceScaleFactor:2, cpuSlowdown:4, latencyMs:150, downloadBytesPerSecond:200000, uploadBytesPerSecond:93750, samples:Number(process.env.LAB_SAMPLES??3), observationMs:6000 };
const report = { commit:process.env.GITHUB_SHA??'local', mode:'built preview; cold browser cache; normal motion; CDP throttled Chrome; no external requests; fixed six-second observation after load; no interaction/INP claim; legacy photos may be absent', profile, browser:null, cases:[], complete:false };
const median = values => [...values].sort((a,b)=>a-b)[Math.floor(values.length/2)];
const browser=await chromium.launch({channel:'chrome'});
report.browser=browser.version();
try {
  for(const path of (process.env.LAB_PATHS??'/,/collections/,/menu/,/enquiry/').split(',')){
    const samples=[];
    for(let sample=0;sample<profile.samples;sample++){
      const context=await browser.newContext({viewport:profile.viewport,deviceScaleFactor:profile.deviceScaleFactor,isMobile:true,hasTouch:true,reducedMotion:'no-preference',serviceWorkers:'block'});
      const page=await context.newPage();
      const session=await context.newCDPSession(page);
      const failed=[], media=[], errors=[], heroRequests=[];
      page.on('pageerror',e=>errors.push(String(e)));
      page.on('response',r=>{const url=new URL(r.url());if(url.origin===origin && r.status()>=400) failed.push({path:url.pathname,status:r.status()});});
      page.on('request',r=>{const url=new URL(r.url());if(/\.mp4$/i.test(url.pathname))media.push(url.pathname);if(/\/media\/img\/gold-leaf-garden-\d+\.webp$/.test(url.pathname))heroRequests.push(url.pathname);});
      try{
        await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
        await session.send('Network.enable');
        await session.send('Network.setCacheDisabled',{cacheDisabled:true});
        await session.send('Emulation.setCPUThrottlingRate',{rate:profile.cpuSlowdown});
        await session.send('Network.emulateNetworkConditions',{offline:false,latency:profile.latencyMs,downloadThroughput:profile.downloadBytesPerSecond,uploadThroughput:profile.uploadBytesPerSecond,connectionType:'cellular4g'});
        await page.addInitScript(()=>{
          const m=window.lab={lcp:null,lcpElement:null,cls:0,longTaskMs:0,blockingMs:0};
          let first=null,last=null,sum=0;
          new PerformanceObserver(list=>{for(const e of list.getEntries()){m.lcp=e.startTime;m.lcpElement=e.element?(e.element.tagName+(e.element.className?'.'+String(e.element.className).trim().split(/\s+/).join('.'):'')+(e.url?' '+new URL(e.url).pathname:'')+' size='+e.size):null;}}).observe({type:'largest-contentful-paint',buffered:true});
          new PerformanceObserver(list=>{for(const e of list.getEntries()){if(e.hadRecentInput)continue;if(first===null||e.startTime-last>=1000||e.startTime-first>=5000){first=e.startTime;sum=0;}sum+=e.value;last=e.startTime;m.cls=Math.max(m.cls,sum);}}).observe({type:'layout-shift',buffered:true});
          new PerformanceObserver(list=>{for(const e of list.getEntries()){m.longTaskMs+=e.duration;m.blockingMs+=Math.max(0,e.duration-50);}}).observe({type:'longtask',buffered:true});
        });
        if(sample===0&&process.env.LAB_TRACE)await browser.startTracing(page,{path:process.env.LAB_TRACE,screenshots:true,categories:['devtools.timeline','disabled-by-default-devtools.timeline','loading','blink.user_timing']});
        const response=await page.goto(origin+path,{waitUntil:'load',timeout:45000});
        assert.equal(response?.status(),200,path);
        await page.waitForTimeout(profile.observationMs);
        if(sample===0&&process.env.LAB_TRACE)await browser.stopTracing();
        if(sample===0&&process.env.LAB_SHOT)await page.screenshot({path:process.env.LAB_SHOT});
        const metrics=await page.evaluate(()=>{
          const entries=performance.getEntriesByType('resource');
          const nav=performance.getEntriesByType('navigation')[0];
          return {...window.lab, bytes:Math.round((nav?.transferSize??0)+entries.reduce((n,e)=>n+e.transferSize,0)), resources:entries.length, overflow:document.documentElement.scrollWidth-innerWidth, heroDecoded:document.querySelector('.c-orbit img')?.naturalWidth??null, heroBytes:entries.filter(e=>/\/media\/img\/gold-leaf-garden-\d+\.webp$/.test(new URL(e.name).pathname)).reduce((n,e)=>n+e.transferSize,0), enquiryOpen:!!document.querySelector('#wiz-form'), elapsed:performance.now()};
        });
        const result={sample:sample+1,...metrics,failed,media,errors,heroRequests};
        samples.push(result);
        assert.ok(Number.isFinite(metrics.lcp)&&metrics.lcp>0,path+': observed LCP');
        assert.equal(metrics.overflow,0,path+': no horizontal overflow');
        assert.deepEqual(errors,[],path+': no uncaught errors');
        assert.deepEqual(media,[],path+': no offscreen MP4 request');
        assert.deepEqual(failed.filter(f=>!f.path.startsWith('/media/')),[],path+': no unexpected failed assets');
        if(path==='/'){assert.ok(metrics.heroDecoded>0||failed.some(f=>f.path.startsWith('/media/img/gold-leaf-garden')),'hero decoded (gallery media is gitignored, so CI may have none)');assert.equal(new Set(heroRequests).size,1,'one hero derivative: the preload and the image select the same file');assert.ok(heroRequests.length<=1+failed.filter(f=>f.path.startsWith('/media/img/gold-leaf-garden')).length,'a repeat request is only the single bounded retry after a failed load');}
        if(path==='/enquiry/')assert.equal(metrics.enquiryOpen,false,'closed preview; no intake');
        console.log('SAMPLE '+path+' '+JSON.stringify(result));
      } finally {await context.close();}
    }
    const summary=Object.fromEntries(['lcp','cls','blockingMs','bytes'].map(k=>[k,median(samples.map(s=>s[k]))]));
    report.cases.push({path,samples,median:summary,completeMedia:samples.every(s=>s.failed.length===0)});
    console.log('MEDIAN '+path+' '+JSON.stringify(summary));
  }
  report.complete=true;
} finally {
  await browser.close();
  writeFileSync(process.env.LAB_OUT??dir+'/observations.json',JSON.stringify(report,null,2)+'\n');
}
