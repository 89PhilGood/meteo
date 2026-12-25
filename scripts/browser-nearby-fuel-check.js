// Browser regression for explicit geolocation and privacy. Coordinates are synthetic
// public city-center test coordinates, deliberately different from the weather city.
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{settingsControl}=require('./settings-test-utils');
const root=process.cwd(),legacyRoot=process.env.DH_TEST_ROOT||root,headless=process.env.CHROMIUM_PATH;
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://127.0.0.1'),f=path.resolve(legacyRoot,u.pathname==='/'?'index.html':u.pathname.slice(1));
 if(!f.startsWith(legacyRoot+path.sep)){res.writeHead(403);return res.end()}
 fs.readFile(f,(e,d)=>{if(e){res.writeHead(404);return res.end()}res.writeHead(200,{'Content-Type':f.endsWith('.html')?'text/html; charset=utf-8':'application/octet-stream'});res.end(d)})
});
const gps={latitude:49.837123,longitude:24.031234,accuracy:35};
const now=new Date().toISOString(),old=new Date(Date.now()-3*86400000).toISOString(),expired=new Date(Date.now()-20*86400000).toISOString();
const price=(value,level,updated_at=now,confirmations=null)=>({price:value,level,updated_at,confirmations});
const close={id:'near-1',name:'Near One',network:'OKKO',address:'Test street 12',lat:49.838,lng:24.031,price:price(71.11,'network_region')};
const far={id:'near-2',name:'Near Two',network:'WOG',address:'Test street 18',lat:49.856,lng:24.04,price:price(65.21,'station_confirmed',now,2)};
const stale={id:'near-3',name:'Expired exact',network:'UNKNOWN',address:'Test road 3',lat:49.87,lng:24.04,price:price(49.99,'station_confirmed',old,2)};
const wrong={id:'near-4',name:'Unconfirmed',network:'UNKNOWN',lat:49.89,lng:24.05,price:price(51,'station_confirmed',now,1)};
const regional={id:'near-5',name:'Regional estimate',network:null,lat:49.88,lng:24.05,price:price(73.15,'region')};
const city={id:'weather-city',name:'Weather City Station',network:'CITY',address:'Weather address',lat:46.481,lng:30.73};
const invalid=[{id:'bad-1',name:'Bad blank',lat:'',lng:24},{id:'bad-2',name:'Bad null',lat:null,lng:24},{id:'bad-3',name:'Bad range',lat:91,lng:24},{id:'bad-4',name:'Missing coordinates'}];
const nearFixture={stations:[far,stale,regional,close,wrong,close,...invalid],truncated:true,meta:{freshness:{source_status:'fresh'}}};
const uaPhone='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const uaIpad='Mozilla/5.0 (iPad; CPU OS 12_5_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1.2 Mobile/15E148 Safari/604.1';
const uaTV='Mozilla/5.0 (Linux; Android 14; Google TV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const profiles=[['iphone14 portrait',390,844,uaPhone,'uk'],['iphone14 landscape',844,390,uaPhone,'ru'],['iphone17 portrait',440,956,uaPhone,'en'],['iphone17 landscape',956,440,uaPhone,'uk'],['ipad mini2 portrait',768,1024,uaIpad,'uk'],['ipad mini2 landscape',1024,768,uaIpad,'en'],['TV',1280,720,uaTV,'ru']].filter(([name])=>!process.env.DH_PROFILE||name.includes(process.env.DH_PROFILE));
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/';const browser=await chromium.launch({headless:true,...(headless?{executablePath:headless}:{}),args:['--no-sandbox']});
try{
 for(const [name,width,height,userAgent,lang] of profiles){
  const context=await browser.newContext({viewport:{width,height},userAgent,serviceWorkers:'block'});
  const page=await context.newPage(),errors=[],nearRequests=[];let mode='success',responseMode='success';
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(({gps,lang})=>{
   localStorage.setItem('meteoBentoSettings',JSON.stringify({...JSON.parse(localStorage.getItem('meteoBentoSettings')||'{}'),lang,dashboardLayout:'classic'}));
   localStorage.setItem('meteoWeatherLocation',JSON.stringify({name:'Одеса',latitude:46.4822,longitude:30.7233}));
   window.geoCalls=0;window.geoMode='success';
   Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition(ok,err){
    window.geoCalls++;
    if(window.geoMode==='denied')return setTimeout(()=>err({code:1}),0);
    if(window.geoMode==='timeout')return setTimeout(()=>err({code:3}),0);
    if(window.geoMode==='unavailable')return setTimeout(()=>err({code:2}),0);
    if(window.geoMode==='pending'){window.pendingGeo=()=>ok({coords:gps});return;}
    return setTimeout(()=>ok({coords:gps}),0);
   }}});
  },{gps,lang});
  await page.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.pathname==='/api/v1/stations/bbox'){
    const isNear=/^-?\d+\.\d$/.test(u.searchParams.get('south'));
    if(isNear){nearRequests.push(u.href);if(responseMode==='error')return r.fulfill({status:503,body:'no',headers:{'Access-Control-Allow-Origin':'*'}});if(responseMode==='empty')return r.fulfill({status:200,json:{stations:invalid},headers:{'Access-Control-Allow-Origin':'*'}});}
    return r.fulfill({status:200,json:isNear?nearFixture:{stations:[city]},headers:{'Access-Control-Allow-Origin':'*'}});
   }
   if(u.pathname==='/fuel-prices.json')return r.fulfill({status:200,json:{prices:[{network:'OKKO',fuel:'a95',avg_uah:72,date:now.slice(0,10)}],updated_utc:now}});
   return u.href.startsWith(base)?r.continue():r.abort();
  });
  await page.goto(base+(name==='TV'?'?tv=1':''),{waitUntil:'load'});await page.locator('#globalSettingsBtn').click();
  const near=await settingsControl(page,'#gsFuelNearMe');
  assert.equal(await page.evaluate(()=>window.geoCalls),0,name+' must not prompt automatically');
  await page.waitForFunction(()=>document.querySelector('#gsFuelStations')?.textContent.includes('Weather City Station'));
  if(name==='TV'){await near.focus();assert.equal(await page.evaluate(()=>document.activeElement.id),'gsFuelNearMe');await page.keyboard.press('ArrowDown');assert.equal(await page.evaluate(()=>document.activeElement.id),'gsFuelFindStations');await page.keyboard.press('ArrowUp');assert.equal(await page.evaluate(()=>document.activeElement.id),'gsFuelNearMe');await page.keyboard.press('Enter')}
  else await near.click();
  await page.waitForFunction(()=>document.querySelectorAll('#gsFuelStations .nearby').length===5);
  assert.equal(await page.evaluate(()=>window.geoCalls),1);
  assert.equal(nearRequests.length,1);assert.ok(!nearRequests[0].includes(String(gps.latitude))&&!nearRequests[0].includes(String(gps.longitude)));
  const url=new URL(nearRequests[0]);assert.deepEqual(['south','west','north','east'].map(k=>url.searchParams.get(k)),['49.7','23.9','50.0','24.2']);
  const first=page.locator('#gsFuelStations .fuel-station-option').first(),rows=await page.locator('#gsFuelStations .fuel-station-option-name').allTextContents();
  assert.match(rows[0],/Near One/);assert.match(rows[1],/Near Two/);
  const msg=await page.locator('#gsFuelStationHint').innerText();assert.match(msg,lang==='en'?/straight-line.*partial/:lang==='ru'?/по прямой.*неполный/:/по прямій.*неповний/);
  const p1=await first.locator('.fuel-station-option-price').innerText();
  assert.match(p1,lang==='en'?/Network average in region/:lang==='ru'?/Средняя сети в области/:/Середня мережі в області/);
  const p2=await page.locator('#gsFuelStations .fuel-station-option').nth(1).locator('.fuel-station-option-price').innerText();
  assert.match(p2,lang==='en'?/Confirmed station price/:lang==='ru'?/Подтверждённая цена АЗС/:/Підтверджена ціна АЗС/);
  const content=await page.locator('#gsFuelStations').innerText();assert.ok(!content.includes('49,99')&&!content.includes('49.99')&&!content.includes('51,00')&&!content.includes('51.00'));
  const route=first.locator('.fuel-station-route');const href=await route.getAttribute('href');assert.ok(href.includes('destination=49.838%2C24.031')&&!href.includes('origin='));
  await first.locator('.fuel-station-star').click();
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('meteoFuelFavoriteStations')));
  assert.equal(saved[0].id,'near-1');assert.ok(!('dist'in saved[0]));
  const stored=await page.evaluate(()=>JSON.stringify({...localStorage}));assert.ok(!stored.includes(String(gps.latitude))&&!stored.includes(String(gps.longitude))&&!stored.includes('near-2'));
  const layout=await page.evaluate(()=>{const s=document.querySelector('#globalSettings .settings-sheet'),list=document.querySelector('#gsFuelStations'),a=document.querySelector('#gsFuelNearMe').getBoundingClientRect(),p=document.querySelector('#gsFuelFindStations').getBoundingClientRect();return {sheet:s.scrollWidth-s.clientWidth,list:list.scrollWidth-list.clientWidth,button:a.width,overlap:a.bottom>p.top+1}});
  assert.ok(layout.sheet<=2&&layout.list<=2&&layout.button>0&&!layout.overlap,name+' '+JSON.stringify(layout));
  if(name==='iphone17 portrait'&&process.env.DH_SCREENSHOT){await first.scrollIntoViewIfNeeded();await page.screenshot({path:process.env.DH_SCREENSHOT})}
  if(name==='ipad mini2 landscape'&&process.env.DH_IPAD_SHOT){await first.scrollIntoViewIfNeeded();await page.screenshot({path:process.env.DH_IPAD_SHOT})}
  // City fallback must not be described as GPS, even when weather city differs.
  await page.evaluate(()=>window.geoMode='denied');await near.click();
  await page.waitForFunction(()=>document.querySelector('#gsFuelStations')?.textContent.includes('Weather City Station'));
  assert.match(await page.locator('#gsFuelStationHint').innerText(),lang==='en'?/denied.*Weather city fallback/:lang==='ru'?/запрещён.*город погоды/:/заборонено.*місто погоди/);
  assert.equal(nearRequests.length,1);
  if(name==='iphone17 portrait'){
   for(const [geoMode,substring] of [['timeout','timed out'],['unavailable','Could not determine']]){
    await page.evaluate(x=>window.geoMode=x,geoMode);await near.click();await page.waitForFunction(x=>document.querySelector('#gsFuelStationHint').textContent.includes(x),substring);
   }
   await page.evaluate(()=>window.geoMode='success');
   responseMode='error';await near.click();await page.waitForFunction(()=>document.querySelector('#gsFuelStationHint').textContent.includes('Could not load nearby stations'));
   responseMode='empty';await near.click();await page.waitForFunction(()=>document.querySelector('#gsFuelStationHint').textContent.includes('No stations with coordinates'));
   responseMode='success';await page.evaluate(()=>window.geoMode='pending');await near.click();await page.locator('#gsFuelFindStations').click();await page.evaluate(()=>window.pendingGeo());await page.waitForFunction(()=>document.querySelector('#gsFuelFindStations').getAttribute('aria-pressed')==='true');assert.equal(await page.locator('#gsFuelStations .nearby').count(),0);
   await page.evaluate(()=>Object.defineProperty(navigator,'geolocation',{configurable:true,value:undefined}));await near.click();await page.waitForFunction(()=>document.querySelector('#gsFuelStationHint').textContent.includes('Location unavailable'));
  }
  assert.deepEqual(errors,[],name+' page errors');
  console.log('PASS',name,lang,'explicit request, coarse bounds, ordering, price labels, favorite privacy, city fallback, layout');
  await context.close();
 }
}finally{await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
