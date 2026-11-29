const assert=require('node:assert/strict');
const {readFileSync,existsSync}=require('node:fs');
const {resolve,extname}=require('node:path');
const {chromium}=require('playwright');
const origin='http://river.test',start=Date.parse('2026-11-29T17:00:00Z'),H=3600000;
const at=ms=>new Date(start+ms).toISOString();
const g={id:'04157000',name:'Saginaw River',latitude:43.43,longitude:-83.94,distance_miles:2,discharge_cfs:432,gage_height_ft:2.34,water_temp_f:50,observation_times:{discharge_cfs:at(-3*H+60000),gage_height_ft:at(-2*H)},measured_at:at(-3*H+60000),fresh:true,sensors:{water_temperature:{value:50,unit:'°F',measured_at:at(-H)}},trend_percent_6h:10,flow_series_24h:[],historical_daily_flow:{p10:100,p25:200,p50:400,p75:500,p90:900},nwps:null};
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  for(const width of [390,1280]){
   const ctx=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block'});
   const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   let requests=0;
   await ctx.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.origin!==origin)return route.abort();
    if(u.pathname==='/api/national-rivers'){
     requests++;
     return route.fulfill({json:u.searchParams.get('mode')==='discovery'?{rivers:[{name:g.name,gauges:[g]}]}:{gauges:[g],context_pending:false,retrieved_at:at(0),disclaimer:'USGS provisional measurements'}});
    }
    // Stub only the shared location-picker contract. Exercise actual river renderer,
    // observation projector, activity lenses and paddle checkpoint scripts.
    if(u.pathname==='/assets/national-tools.js')return route.fulfill({contentType:'application/javascript',body:'window.NationalTools={esc:s=>String(s??""),fmtDate:s=>String(s),label:()=>"Saginaw",readJsonResponse:r=>r.json(),bind:(form,run)=>{form.addEventListener("submit",e=>{e.preventDefault();run({latitude:43.43,longitude:-83.94});});}};'});
    const file=resolve('public',u.pathname.endsWith('/')?'.'+u.pathname+'index.html':'.'+u.pathname);
    if(!file.startsWith(resolve('public')+'/')||!existsSync(file))return route.fulfill({status:404,body:''});
    return route.fulfill({body:readFileSync(file),contentType:extname(file)==='.html'?'text/html':extname(file)==='.js'?'application/javascript':'application/octet-stream'});
   });
   await page.clock.install({time:new Date(start)});
   await page.goto(origin+'/national-tools/rivers/?q=Saginaw',{waitUntil:'domcontentloaded'});
   await page.locator('[data-site-id="04157000"]').click();
   await page.waitForFunction(()=>document.querySelector('#primary-gauge')?.textContent.includes('432 cfs'));
   const initial=requests,metrics=page.locator('#primary-gauge .metrics');
   assert.match(await metrics.innerText(),/2\.34 ft/);assert.match(await metrics.innerText(),/50\.0°F/);
   await page.clock.fastForward(120000);
   assert.doesNotMatch(await metrics.innerText(),/432 cfs/);
   assert.match(await metrics.innerText(),/2\.34 ft/);assert.match(await metrics.innerText(),/50\.0°F/);
   assert.match(await page.locator('#paddle-title').innerText(),/Current river flow is unverified/);
   await page.locator('[data-river-lens="fish"]').click();
   assert.doesNotMatch(await page.locator('#lens-output').innerText(),/432 cfs/);
   await page.clock.setSystemTime(new Date(start+H+60000));await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
   assert.doesNotMatch(await metrics.innerText(),/2\.34 ft/);assert.match(await metrics.innerText(),/50\.0°F/);
   await page.clock.setSystemTime(new Date(start+2*H+60000));await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
   assert.doesNotMatch(await metrics.innerText(),/50\.0°F/);
   assert.equal(requests,initial);
   assert.equal(await page.locator('#paddle-usgs').getAttribute('href'),'https://waterdata.usgs.gov/monitoring-location/04157000/');
   assert.deepEqual(errors,[]);
   console.log('PASS national rivers '+width+'px independent source clocks, paddle checkpoint, activity lens, no polling');
   await ctx.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
