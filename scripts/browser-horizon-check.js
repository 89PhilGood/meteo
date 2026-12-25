const {settingsControl}=require("./settings-test-utils");
const assert=require("node:assert/strict");
const fs = require("fs");
const http = require("http");
const path = require("path");
const { chromium, firefox, webkit } = require("playwright");

const root = process.cwd();
const screenshotDir = path.join(root, "layout-screenshots");
fs.mkdirSync(screenshotDir, { recursive: true });

const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg"
};

let serviceWorkerTestRevision=0;
const server = http.createServer((req, res) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname); }
  catch (_) { res.writeHead(400); res.end(); return; }
  const relative = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const file = path.resolve(root, relative);
  if (!file.startsWith(root + path.sep) && file !== path.join(root, "index.html")) {
    res.writeHead(403); res.end(); return;
  }
  fs.readFile(file, (error, data) => {
    if (error) { res.writeHead(404); res.end("Not found"); return; }
    res.writeHead(200, { "Content-Type": mime[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
    if(relative==="service-worker.js"&&serviceWorkerTestRevision)res.end(Buffer.concat([data,Buffer.from("\n// test-update "+serviceWorkerTestRevision+"\n")]));
    else res.end(data);
  });
});

const devices = [
  { name: "iphone-17-pro-max-portrait", width: 440, height: 956, kind: "phone", orientation: "portrait", ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1" },
  { name: "iphone-17-pro-max-landscape", width: 956, height: 440, kind: "phone", fitViewport:true, orientation:"landscape", ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1" },
  { name: "iphone-14-portrait", width: 390, height: 844, kind: "phone", orientation: "portrait", fitViewport: true, ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "iphone-14-pro-portrait", width: 393, height: 852, kind: "phone", orientation: "portrait", ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "iphone-se-portrait", width: 375, height: 667, kind: "phone", orientation: "portrait", ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "android-compact-portrait", width: 360, height: 800, kind: "phone", orientation: "portrait", ua: "Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36" },
  { name: "android-large-portrait", width: 412, height: 915, kind: "phone", orientation: "portrait", ua: "Mozilla/5.0 (Linux; Android 15; Pixel 9 Pro) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36" },
  { name: "ipad-portrait", width: 820, height: 1180, kind: "tablet", orientation: "portrait", ua: "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "iphone-compact", width: 568, height: 320, kind: "phone", fitViewport: true, ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "iphone-14-landscape", width: 844, height: 390, kind: "phone", fitViewport: true, ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "iphone-se", width: 667, height: 375, kind: "phone", fitViewport: true, ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "android-compact", width: 640, height: 360, kind: "phone", fitViewport: true, ua: "Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36" },
  { name: "android-large", width: 915, height: 412, kind: "phone", fitViewport: true, ua: "Mozilla/5.0 (Linux; Android 15; Pixel 9 Pro) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36" },
  { name: "ipad-mini-1-portrait-ios9", width: 768, height: 1024, kind: "tablet", orientation: "portrait", ua: "Mozilla/5.0 (iPad; CPU OS 9_3 like Mac OS X) AppleWebKit/601.1.46 (KHTML, like Gecko) Version/9.0 Mobile/13E233 Safari/601.1" },
  { name: "ipad-mini-1-landscape-ios9", width: 1024, height: 768, kind: "tablet", fitViewport: true, ua: "Mozilla/5.0 (iPad; CPU OS 9_3 like Mac OS X) AppleWebKit/601.1.46 (KHTML, like Gecko) Version/9.0 Mobile/13E233 Safari/601.1" },
  { name: "ipad-mini-2-portrait-ios12", width: 768, height: 1024, kind: "tablet", orientation: "portrait", ua: "Mozilla/5.0 (iPad; CPU OS 12_5_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1.2 Mobile/15E148 Safari/604.1" },
  { name: "ipad-mini-2-landscape-ios12", width: 1024, height: 768, kind: "tablet", fitViewport: true, ua: "Mozilla/5.0 (iPad; CPU OS 12_5_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1.2 Mobile/15E148 Safari/604.1" },
  { name: "ipad-mini", width: 1024, height: 768, kind: "tablet", fitViewport: true, ua: "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "ipad-air", width: 1180, height: 820, kind: "tablet", fitViewport: true, ua: "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "ipad-pro", width: 1366, height: 1024, kind: "tablet", fitViewport: true, ua: "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "android-tablet", width: 1280, height: 800, kind: "tablet", fitViewport: true, ua: "Mozilla/5.0 (Linux; Android 15; SM-X900) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" },
  { name: "very-short-landscape", width: 568, height: 240, kind: "phone", fitViewport: true, ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "desktop-laptop", width: 1366, height: 768, kind: "desktop", orientation: "landscape", fitViewport: true, ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" },
  { name: "desktop-win-browser-1916x919", width: 1916, height: 919, kind: "desktop", orientation: "landscape", fitViewport: true, ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" },
  { name: "laptop-browser-1366x625", width: 1366, height: 625, kind: "desktop", orientation: "landscape", fitViewport: true, ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" },
  { name: "desktop-full-hd", width: 1920, height: 1080, kind: "desktop", orientation: "landscape", fitViewport: true, ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" },
  { name: "desktop-compact", width: 1280, height: 800, kind: "desktop", orientation: "landscape", fitViewport: true, ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15" },
  { name: "android-tv-compact-540p", width: 960, height: 540, kind: "tv", orientation: "landscape", fitViewport: true, query: "?tv=1", ua: "Mozilla/5.0 (Linux; Android 14; Google TV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" },
  { name: "android-tv-720p", width: 1280, height: 720, kind: "tv", orientation: "landscape", fitViewport: true, query: "?tv=1", ua: "Mozilla/5.0 (Linux; Android 14; Google TV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" },
  { name: "android-tv-full-hd", width: 1920, height: 1080, kind: "tv", orientation: "landscape", fitViewport: true, query: "?tv=1", ua: "Mozilla/5.0 (Linux; Android 14; Google TV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" },
  { name: "android-tv-4k", width: 3840, height: 2160, kind: "tv", orientation: "landscape", fitViewport: true, query: "?tv=1", ua: "Mozilla/5.0 (Linux; Android 14; Google TV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" }
];

function overlap(a, b) {
  return Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
}

function weatherFixture(){
 const start=new Date();start.setHours(0,0,0,0);
 const stamp=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
 const days=Array.from({length:5},(_,i)=>{const d=new Date(start);d.setDate(d.getDate()+i);return stamp(d);});
 const times=Array.from({length:48},(_,i)=>days[Math.floor(i/24)]+"T"+String(i%24).padStart(2,"0")+":00");
 const now=new Date(),hour=now.getHours();
 return { current:{time:times[hour],temperature_2m:6,apparent_temperature:-2,relative_humidity_2m:78,wind_speed_10m:12,wind_direction_10m:45,pressure_msl:1015,precipitation:0,weather_code:3,is_day:1},
 hourly:{time:times,temperature_2m:times.map((_,i)=>Math.round(4*Math.sin(i/3))),apparent_temperature:times.map(()=>-2),precipitation_probability:times.map(()=>10),weather_code:times.map(()=>3)},
 daily:{time:days,sunrise:days.map(d=>d+"T07:45"),sunset:days.map(d=>d+"T15:55"),temperature_2m_max:[7,6,5,4,6],temperature_2m_min:[1,0,-1,-2,0],weather_code:[3,2,61,71,1]}};
}
async function setup(page,base){
 const now=new Date().toISOString(),networks=["OKKO","WOG","UPG","SOCAR","KLO","БРСМ","Motto","AMIC","BVS","Укрнафта","Marshal","Avantage"];
 await page.route("**/*",route=>{
  const url=route.request().url();
  if(url.startsWith(base+"fuel-prices.json"))return route.fulfill({status:200,json:{updated_utc:now,prices:networks.flatMap((network,i)=>["a95","dp"].map(fuel=>({network,fuel,avg_uah:60+i,date:now.slice(0,10)})))}});
  if(url.startsWith(base))return route.continue();
  if(url.startsWith("https://api.open-meteo.com/v1/forecast"))return route.fulfill({status:200,json:weatherFixture()});
  if(url.startsWith("https://bank.gov.ua/NBUStatService"))return route.fulfill({status:200,json:[{cc:"USD",rate:42.1,exchangedate:"25.12.2026",txt:"USD"},{cc:"EUR",rate:49.25,exchangedate:"25.12.2026",txt:"EUR"}]});
  return route.abort();
 });
}
async function geometry(page){
 return page.evaluate(()=>{
  const r=el=>{const a=el.getBoundingClientRect();return {left:a.left,right:a.right,top:a.top,bottom:a.bottom,width:a.width,height:a.height}};
  const visible=el=>!!el&&getComputedStyle(el).display!=="none"&&getComputedStyle(el).visibility!=="hidden"&&el.getClientRects().length>0;
  const dashboard=document.querySelector(".dashboard");const cards=Array.from(dashboard.children).filter(x=>x.classList.contains("card")&&visible(x));
  const tiny=document.querySelector(".card-calendar");const grid=document.getElementById("weekGrid");const dayClips=Array.from(grid.querySelectorAll(".day-cell .day-num")).filter(n=>{const a=r(n),b=r(n.parentElement);return a.top<b.top-1||a.bottom>b.bottom+1||a.left<b.left-1||a.right>b.right+1}).length;
  const rects=cards.map(c=>[c.id||c.className,r(c)]),clock=document.getElementById("clockHM"),weather=document.getElementById("weatherCard"),temp=document.getElementById("weatherTempMain"),art=document.querySelector(".dh-weather-art-wrap"),feel=document.getElementById("gwFeelsLike"),condition=document.getElementById("weatherCondition"),astro=document.querySelector(".dh-weather-astronomy");
  return {layout:document.documentElement.dataset.dashboardLayout,width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight,rects,grid:r(grid),dayClips,forecastPoints:document.getElementById("horizonHourlyModalSummary").getAttribute("data-horizon-points"),footer:r(document.querySelector(".ticker-card")),gear:r(document.getElementById("globalSettingsBtn")),clock:r(clock),clockCard:r(document.getElementById("card-clock")),weather:r(weather),temp:r(temp),art:r(art),feel:r(feel),condition:r(condition),astro:r(astro),legacyEffects:getComputedStyle(document.getElementById("weatherLayer")).display,backdropFilter:getComputedStyle(tiny).backdropFilter};
 });
}
function within(a,b,t=2){return a.left>=b.left-t&&a.right<=b.right+t&&a.top>=b.top-t&&a.bottom<=b.bottom+t}
async function testGeometry(page,device,marketView){
 const g=await geometry(page),tag=device.name+"/"+marketView;
 assert.equal(g.layout,"horizon",tag+" mode");assert.equal(await page.locator("#horizonHeader strong").textContent(),"Daily Hub",tag+" clean title");assert.equal(await page.locator("#horizonHeader small").textContent(),"by PhilGood",tag+" brand credit");assert.equal(await page.locator("#horizonHeader button,#horizonHeader nav,#horizonLive").count(),0,tag+" header controls removed");assert.ok(g.scrollWidth<=device.width+2,tag+" horizontal overflow "+g.scrollWidth);
 if(device.orientation!=="portrait")assert.ok(g.footer.bottom<=device.height+2,tag+" footer clipped "+g.footer.bottom);
 for(let i=0;i<g.rects.length;i++)for(let j=i+1;j<g.rects.length;j++)assert.ok(!overlap(g.rects[i][1],g.rects[j][1]),tag+" overlapping cards "+g.rects[i][0]+" "+g.rects[j][0]);
 assert.ok(g.dayClips===0,tag+" clipped calendar dates: "+g.dayClips+" grid="+JSON.stringify(g.grid));
 assert.equal(g.forecastPoints,"12",tag+" hourly provider data");assert.equal(await page.locator("#horizonForecast").count(),0,tag+" redundant forecast removed");
 assert.ok(within(g.clock,g.clockCard),tag+" clock overflow");assert.equal(await page.locator("#horizonSeconds").count(),0,tag+" no duplicated seconds number");
 assert.ok(within(g.temp,g.weather),tag+" weather temp outside card");assert.ok(within(g.feel,g.weather),tag+" feels outside card");
 assert.ok(!overlap(g.art,g.temp),tag+" weather art/temp overlap");
 assert.ok(!overlap(g.temp,g.condition),tag+" weather condition/temp overlap");
 assert.ok(g.gear.width>0&&within(g.gear,g.footer,4),tag+" gear inaccessible");
 if(device.kind==="tablet"||device.kind==="phone"){assert.equal(g.legacyEffects,"none",tag+" extra ambient layer");assert.ok(!g.backdropFilter||g.backdropFilter==="none",tag+" expensive blur");}
 // Inspect the inner content, not just outer card borders. A fully visible
 // calendar means its actual dates, markers and first two holidays are readable.
 if((device.width>=1150&&device.height>=601&&device.orientation!=="portrait")||(device.width>=740&&device.height>=350&&device.height<=600&&device.width>device.height)){
   const inner=await page.evaluate(()=>{
     const box=e=>{const q=e.getBoundingClientRect();return {left:q.left,right:q.right,top:q.top,bottom:q.bottom,width:q.width,height:q.height}};
     const grid=document.getElementById("weekGrid"),list=document.getElementById("holidayList");
     return {weatherHead:box(document.querySelector(".dh-weather-topline")),condition:box(document.getElementById("weatherCondition")),weatherArt:box(document.querySelector(".dh-weather-art-wrap")),feels:box(document.getElementById("gwFeelsLike")),astro:box(document.querySelector(".dh-weather-astronomy")),grid:box(grid),calendar:box(document.querySelector(".card-calendar")),days:Array.from(grid.querySelectorAll(".day-cell")).map(c=>({cell:box(c),num:box(c.querySelector(".day-num")),dots:Array.from(c.querySelectorAll(".calendar-day-dot")).map(box)})),
       list:box(list),holidays:Array.from(list.querySelectorAll(".holiday-item")).slice(0,2).map(e=>({row:box(e),name:box(e.querySelector(".holiday-item-name")),date:box(e.querySelector(".holiday-item-date"))})),
       rates:Array.from(document.querySelectorAll("#financeCard .rates-grid>div")).filter(e=>e.getClientRects().length).map(e=>({tile:box(e),caption:box(e.querySelector(".rate-caption")),main:box(e.querySelector(".rate-main")),note:box(e.querySelector(".sub-line"))})),
       fuelRows:Array.from(document.querySelectorAll("#fuelNetworkList .fuel-network-card")).filter(e=>e.getClientRects().length).map(e=>({tile:box(e),name:box(e.querySelector(".fuel-network-name")),price:box(e.querySelector(".fuel-network-price")),meta:e.querySelector(".fuel-network-meta")?.getClientRects().length?box(e.querySelector(".fuel-network-meta")):null}))};
   });
   assert.ok(within(inner.grid,inner.calendar),tag+" calendar grid bounds");
   if(device.name==="desktop-win-browser-1916x919"||device.name==="laptop-browser-1366x625"){assert.ok(!overlap(inner.weatherHead,inner.condition),tag+" weather header/condition overlap");assert.ok(!overlap(inner.feels,inner.astro)&&!overlap(inner.weatherArt,inner.astro),tag+" weather overlaps astronomy");}
   for(const d of inner.days){assert.ok(d.cell.height>=(device.height<=600?12:18),tag+" cramped calendar row "+d.cell.height);assert.ok(within(d.num,d.cell,1),tag+" calendar number clipped");for(const dot of d.dots){assert.ok(within(dot,d.cell,1),tag+" holiday dot outside cell");assert.ok(!overlap(dot,d.num),tag+" holiday dot overlaps date")}}
   if(device.kind!=="tv")for(const h of inner.holidays){assert.ok(within(h.row,inner.list,2),tag+" holiday row clipped");assert.ok(within(h.name,h.row,1),tag+" holiday name clipped");assert.ok(!overlap(h.name,h.date),tag+" holiday name/date overlap")}
   for(const rate of inner.rates){for(const k of ["caption","main","note"])assert.ok(within(rate[k],rate.tile,2),tag+" rate "+k+" clipped");assert.ok(!overlap(rate.caption,rate.main)&&!overlap(rate.main,rate.note),tag+" rates text overlap")}
   for(const fuel of inner.fuelRows){for(const k of ["name","price","meta"])if(fuel[k])assert.ok(within(fuel[k],fuel.tile,2),tag+" fuel "+k+" clipped");assert.ok(!overlap(fuel.name,fuel.price)&&(!fuel.meta||!overlap(fuel.price,fuel.meta)),tag+" fuel text overlap")}
 }
 if(device.kind==="tv"&&device.width>=2560){
   const typography=await page.evaluate(()=>({clock:parseFloat(getComputedStyle(document.getElementById("clockHM")).fontSize),temp:parseFloat(getComputedStyle(document.getElementById("weatherTempMain")).fontSize),day:parseFloat(getComputedStyle(document.querySelector(".day-num")).fontSize),rate:parseFloat(getComputedStyle(document.getElementById("usdRate")).fontSize),fuel:parseFloat(getComputedStyle(document.querySelector(".fuel-network-price")).fontSize),footer:parseFloat(getComputedStyle(document.getElementById("airAlertStatus")).fontSize)}));
   assert.ok(typography.clock>=device.width*.105&&typography.temp>=device.width*.05&&typography.day>=30&&typography.rate>=60&&typography.fuel>=38&&typography.footer>=20,tag+" Ultra-HD readability "+JSON.stringify(typography));
 }
 return g;
}
async function pinch(page,out){
 await page.evaluate(out=>{
  const target=document.querySelector(".dashboard");
  const touch=(x,y,id)=>new Touch({identifier:id,target,clientX:x,clientY:y});
  const a=[touch(220,220,1),touch(280,220,2),touch(250,270,3)],b=[touch(130,130,1),touch(400,130,2),touch(265,390,3)];
  const event=(type,touches)=>target.dispatchEvent(new TouchEvent(type,{touches,bubbles:true,cancelable:true}));
  event("touchstart",out?a:b);event("touchmove",out?b:a);event("touchend",[]);
 },out);
}
// Exercise actual calendar settings, repeated personal date with age, visible
// marker, long title, reload and touchscreen deletion in isolated test storage.

// The physical iPhone report showed the app title under the translucent
// iOS system status bar. Simulate standalone mode and the actual safe-area
// values; the browser does not expose a real iPhone notch in CI.
async function verifyStandaloneAndAmbientClock(browser,base){
 const profiles=[
  {name:"iphone-17-pwa",width:440,height:956,ua:devices.find(d=>d.name==="iphone-17-pro-max-portrait").ua,top:59,bottom:34,left:0,right:0},
  {name:"iphone-14-pwa",width:390,height:844,ua:devices.find(d=>d.name==="iphone-14-portrait").ua,top:47,bottom:34,left:0,right:0},
  {name:"iphone-se-pwa",width:375,height:667,ua:devices.find(d=>d.name==="iphone-se-portrait").ua,top:20,bottom:0,left:0,right:0},
  {name:"iphone-17-pwa-landscape",width:956,height:440,ua:devices.find(d=>d.name==="iphone-17-pro-max-landscape").ua,top:0,bottom:21,left:62,right:62},
  {name:"iphone-14-pwa-landscape",width:844,height:390,ua:devices.find(d=>d.name==="iphone-14-landscape").ua,top:0,bottom:21,left:47,right:47}
 ];
 for(const p of profiles){
  const context=await browser.newContext({viewport:{width:p.width,height:p.height},deviceScaleFactor:1,hasTouch:true,isMobile:true,userAgent:p.ua,serviceWorkers:"block",reducedMotion:"reduce"});
  const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.addInitScript(()=>{Object.defineProperty(navigator,"standalone",{configurable:true,value:true});localStorage.setItem("meteoBentoSettings",JSON.stringify({dashboardLayout:"horizon",lang:"uk",theme:"dark",palette:"cyan",news:false,facts:false}));});
  try{
   await setup(page,base);await page.goto(base,{waitUntil:"domcontentloaded"});await page.waitForFunction(()=>document.getElementById("horizonHourlyModalSummary").getAttribute("data-horizon-points")==="12");
   await page.evaluate(insets=>Object.entries(insets).forEach(([k,v])=>document.documentElement.style.setProperty("--dh-safe-"+k,v+"px")),{top:p.top,bottom:p.bottom,left:p.left,right:p.right});
   const check=await page.evaluate(()=>{const r=e=>{const b=e.getBoundingClientRect();return {top:b.top,left:b.left,right:b.right,bottom:b.bottom,width:b.width,height:b.height}};return {isPwa:document.documentElement.classList.contains("is-pwa"),brand:r(document.querySelector(".horizon-brand")),header:r(document.getElementById("horizonHeader")),body:r(document.body),footer:r(document.querySelector(".ticker-card")),clock:r(document.getElementById("clockHM")),card:r(document.getElementById("card-clock")),scrollWidth:document.documentElement.scrollWidth,clockFont:parseFloat(getComputedStyle(document.getElementById("clockHM")).fontSize)}});
   assert.ok(check.isPwa,p.name+" standalone profile");assert.ok(check.brand.top>=p.top-1&&check.brand.left>=p.left-1&&check.brand.right<=p.width-p.right+1,p.name+" Daily Hub header in safe area "+JSON.stringify(check.brand));
   assert.ok(check.clockFont>30,p.name+" legible clock font");assert.ok(within(check.clock,check.card,2),p.name+" clock clipped");assert.ok(check.scrollWidth<=p.width+2,p.name+" horizontal overflow");
   if(p.width>p.height){
    assert.ok(check.footer.bottom<=p.height-p.bottom+2,p.name+" landscape footer safe "+check.footer.bottom);
    const weather=await page.evaluate(()=>{const rect=e=>{const b=e.getBoundingClientRect();return {x:b.x,y:b.y,width:b.width,height:b.height,top:b.top,bottom:b.bottom,left:b.left,right:b.right}};const card=rect(document.getElementById("weatherCard"));return {card,parts:Array.from(document.querySelectorAll("#weatherCity,#weatherUpdated,#weatherTempMain,#weatherCondition,.dh-weather-feels,#weatherEmoji,.dh-wf-day>strong")).map(e=>({id:e.id||e.className||e.tagName,...rect(e)}))}});
    for(const part of weather.parts)assert.ok(within(part,weather.card,2),p.name+" clipped weather "+JSON.stringify(part));
   }
   assert.equal(await page.locator("#horizonSeconds").count(),0);assert.ok(await page.locator(".clock-bar-track").isVisible());
   await page.screenshot({path:path.join(screenshotDir,"safe-"+p.name+".png"),fullPage:p.width<p.height});
   await page.locator("#globalSettingsBtn").click();await (await settingsControl(page,"#horizonFullClock")).click();assert.ok(await page.locator("#horizonClockReturn").isVisible());
   const ret=await page.locator("#horizonClockReturn").boundingBox();assert.ok(ret.x+ret.width<=p.width-p.right+1&&ret.y+ret.height<=p.height-p.bottom+1,p.name+" return control safe");
   await page.waitForFunction(()=>document.getElementById("clockWeatherTemp").textContent==="+6°");assert.ok(await page.locator("#clockWeather").isVisible());const wx=await page.locator("#clockWeather").boundingBox();assert.ok(wx.x>=p.left-1&&wx.x+wx.width<=p.width-p.right+1&&wx.y>=p.top-1&&wx.y+wx.height<=p.height-p.bottom+1,p.name+" ambient weather safe "+JSON.stringify(wx));assert.ok(wx.y+wx.height<=ret.y+1||wx.x+wx.width<=ret.x+1,p.name+" weather/return overlap");
   await page.screenshot({path:path.join(screenshotDir,"ambient-"+p.name+".png")});await page.locator("#horizonClockReturn").click();
   assert.deepEqual(errors,[]);console.log("PASS SAFE AREA",p.name,JSON.stringify({top:p.top,brandTop:check.brand.top,footer:check.footer.bottom,clockFont:check.clockFont}));
  }finally{await context.close();}
 }
 // Every fullscreen face keeps real geometry, all palette tokens and live
 // controls. Test Forest, Arctic and a light palette on core user displays.
 for(const name of ["ipad-mini-2-landscape-ios12","ipad-mini-2-portrait-ios12","desktop-win-browser-1916x919","android-tv-720p","android-tv-4k"]){
  const d=devices.find(x=>x.name===name),context=await browser.newContext({viewport:{width:d.width,height:d.height},deviceScaleFactor:1,hasTouch:d.kind==="tablet",isMobile:d.kind==="tablet",userAgent:d.ua,serviceWorkers:"block",reducedMotion:"reduce"}),page=await context.newPage();
  try{
   await setup(page,base);await page.addInitScript(()=>{localStorage.setItem("meteoBentoSettings",JSON.stringify({dashboardLayout:"horizon",lang:"uk",theme:"dark",palette:"emerald",news:false,facts:false}));localStorage.setItem("meteoAlarm",JSON.stringify({enabled:true,time:"07:35",sound:"classic"}));});
   await page.goto(base+(d.query||""),{waitUntil:"domcontentloaded"});await page.locator("#globalSettingsBtn").click();
   for(const [theme,palette] of [["dark","emerald"],["dark","cyan"],["light","coral"]]){
    await (await settingsControl(page,"#gsTheme")).selectOption(theme);await (await settingsControl(page,"#gsPalette")).selectOption(palette);
    await (await settingsControl(page,"#horizonFullClock")).click();const state=await page.evaluate(()=>{const el=document.getElementById("card-clock"),r=el.getBoundingClientRect(),cs=getComputedStyle(el),digit=getComputedStyle(document.getElementById("clockHM"));return {mode:document.documentElement.classList.contains("clock-only-mode"),width:r.width,height:r.height,bg:getComputedStyle(document.body).backgroundImage,ink:digit.color,bar:getComputedStyle(document.getElementById("clockSecBar")).backgroundColor,weatherVisible:document.getElementById("weatherCard").getClientRects().length>0,track:document.querySelector(".clock-bar-track").getAttribute("aria-valuenow")}});
    assert.ok(state.mode&&state.width>=d.width-2&&state.height>=d.height-2,name+" ambient coverage");assert.match(state.bg,/linear-gradient/);assert.ok(!state.weatherVisible);assert.ok(state.track!==null);assert.ok(await page.locator("#alarmIndicator").isVisible());
    await page.waitForFunction(()=>document.getElementById("clockWeatherTemp").textContent!==""&&document.getElementById("clockWeatherRiseTime").textContent!=="");
    const weather=await page.evaluate(()=>{const r=e=>{const b=e.getBoundingClientRect();return {left:b.left,right:b.right,top:b.top,bottom:b.bottom,width:b.width,height:b.height}};return {card:r(document.getElementById("card-clock")),line:r(document.getElementById("clockWeather")),date:r(document.getElementById("dateText")),return:r(document.getElementById("horizonClockReturn")),temp:document.getElementById("clockWeatherTemp").textContent,rise:document.getElementById("clockWeatherRiseTime").textContent,set:document.getElementById("clockWeatherSetTime").textContent,font:parseFloat(getComputedStyle(document.getElementById("clockWeatherTemp")).fontSize)}})
    assert.ok(within(weather.line,weather.card,2)&&!overlap(weather.line,weather.date)&&!overlap(weather.line,weather.return),name+" clock weather safe "+JSON.stringify(weather));
    assert.equal(weather.temp,"+6°");assert.equal(weather.rise,"07:45");assert.equal(weather.set,"15:55");assert.ok(weather.font>=18);
    await page.screenshot({path:path.join(screenshotDir,"ambient-"+name+"-"+palette+"-"+theme+".png")});
    // Night/idle darkness is intentional even in a light palette.
    await page.evaluate(()=>document.body.classList.add("dashboard-dim"));
    const night=await page.evaluate(()=>getComputedStyle(document.body).backgroundColor);
    assert.ok(/^rgb\(/.test(night)&&Math.max(...night.match(/\d+/g).map(Number))<35,name+" night dim base "+night);
    await page.evaluate(()=>document.body.classList.remove("dashboard-dim"));
    await page.locator("#horizonClockReturn").click();await page.locator("#globalSettingsBtn").click();
   }
   await page.locator("#closeGlobalSettings").click();console.log("PASS AMBIENT CLOCK",name, "Forest/Arctic/light/night");
  }finally{await context.close();}
 }
}

async function verifyOfflineCacheAndAlert(browser,base){
 for(const name of ["ipad-mini-2-landscape-ios12","iphone-17-pro-max-portrait"]){
  const d=devices.find(q=>q.name===name),context=await browser.newContext({viewport:{width:d.width,height:d.height},userAgent:d.ua,hasTouch:true,isMobile:true,serviceWorkers:"allow",reducedMotion:"reduce"}),page=await context.newPage();
  try{
   await setup(page,base);
   // Isolated provider fixtures: exercise the UI and recovery path without
   // issuing actual air-alert claims or relying on live provider availability.
   let alertMode="safe",weatherCount=0,nbuCount=0,alertCount=0;
   await page.route("https://tryvoha.online/api/v1/alerts/**",r=>{alertCount++;return r.fulfill({status:200,json:{active_anywhere:alertMode==="red",active:alertMode==="red",level:alertMode==="red"?"red":null,stale:alertMode==="stale",alerts:[]}})});
   page.on("request",r=>{if(r.url().startsWith("https://api.open-meteo.com/"))weatherCount++;if(r.url().startsWith("https://bank.gov.ua/NBUStatService"))nbuCount++});
   await page.addInitScript(()=>{if(!localStorage.getItem("meteoBentoSettings"))localStorage.setItem("meteoBentoSettings",JSON.stringify({dashboardLayout:"horizon",lang:"uk",theme:"dark",palette:"emerald",news:false,facts:false}));});
   await page.goto(base,{waitUntil:"load"});await page.waitForFunction(()=>navigator.serviceWorker.controller&&document.getElementById("usdRate").textContent.includes("42.10")&&document.getElementById("weatherTempMain").textContent==="+6°C"&&document.getElementById("airAlertStatus").classList.contains("safe"),{timeout:20000});
   // The shell must survive a real browser-level offline reload.
   await page.waitForTimeout(350);const counts={weatherCount,nbuCount,alertCount};await context.setOffline(true);
   await page.waitForFunction(()=>document.getElementById("airAlertStatus").classList.contains("unknown")&&document.getElementById("weatherUpdated").dataset.cached==="true"&&document.getElementById("usdNote").dataset.cached==="true");
   assert.ok(!await page.locator("#airAlertStatus").evaluate(e=>e.classList.contains("safe")),name+" green alert invalidated");
   await page.reload({waitUntil:"load"});await page.waitForFunction(()=>document.getElementById("weatherTempMain").textContent==="+6°C"&&document.getElementById("usdRate").textContent.includes("42.10")&&document.getElementById("clockWeatherCached").hidden===false);
   assert.equal(weatherCount,counts.weatherCount);assert.equal(nbuCount,counts.nbuCount);assert.equal(alertCount,counts.alertCount);
   assert.equal(await page.locator("#usdNote").getAttribute("data-cached"),"true");assert.equal(await page.locator("#weatherUpdated").getAttribute("data-cached"),"true");
   await page.locator("#globalSettingsBtn").click();await (await settingsControl(page,"#horizonFullClock")).click();assert.ok(await page.locator("#clockWeather").isVisible()&&await page.locator("#clockWeatherCached").isVisible()&&await page.locator("#clockAlertNotice").isVisible());
   const bounds=await page.evaluate(()=>{const r=e=>{const b=document.getElementById(e).getBoundingClientRect();return {left:b.left,right:b.right,top:b.top,bottom:b.bottom}};return {wx:r("clockWeather"),card:r("card-clock"),date:r("dateText"),back:r("horizonClockReturn"),notice:r("clockAlertNotice"),face:r("clockHM")}});
   assert.ok(within(bounds.wx,bounds.card)&&!overlap(bounds.wx,bounds.date)&&!overlap(bounds.wx,bounds.back)&&within(bounds.notice,bounds.card)&&!overlap(bounds.notice,bounds.face),name+" cached ambient weather and offline notice geometry");
   await page.screenshot({path:path.join(screenshotDir,"offline-clock-"+name+".png")});
   await page.locator("#horizonClockReturn").click();
   // Cache from yesterday: today's sunrise/sunset must come from the daily
   // forecast entry, and the next-hour display must not begin yesterday.
   await page.evaluate(()=>{const c=JSON.parse(localStorage.getItem("meteoWeatherCache")),day=d=>d.toISOString().slice(0,10),t=new Date(),y=new Date(t.getTime()-86400000),tom=new Date(t.getTime()+86400000),next=new Date(t.getTime()+2*86400000),dates=[day(y),day(t),day(tom),day(next)];
    c.savedAt=Date.now()-12*3600000;c.data.timezone="UTC";c.data.utc_offset_seconds=0;c.data.current.time=dates[0]+"T12:00";
    c.data.daily={time:dates,sunrise:dates.map((d,i)=>d+"T"+(i===0?"06:01":"07:02")),sunset:dates.map((d,i)=>d+"T"+(i===0?"18:01":"19:03")),temperature_2m_max:[7,8,9,10],temperature_2m_min:[1,2,3,4],weather_code:[3,3,3,3]};
    const times=Array.from({length:96},(_,i)=>dates[Math.floor(i/24)]+"T"+String(i%24).padStart(2,"0")+":00");c.data.hourly={time:times,temperature_2m:times.map(()=>6),precipitation_probability:times.map(()=>10),weather_code:times.map(()=>3)};localStorage.setItem("meteoWeatherCache",JSON.stringify(c))});
   await page.reload({waitUntil:"load"});await page.waitForFunction(()=>document.getElementById("sunriseText").textContent==="07:02"&&document.getElementById("sunsetText").textContent==="19:03");
   assert.equal(await page.locator("#clockWeatherRiseTime").textContent(),"07:02");assert.equal(await page.locator("#clockWeatherSetTime").textContent(),"19:03");
   // Explicitly reject another city's cache instead of showing mismatched data.
   await page.evaluate(()=>{const c=JSON.parse(localStorage.getItem("meteoWeatherCache"));c.location="Other city";localStorage.setItem("meteoWeatherCache",JSON.stringify(c))});
   await page.reload({waitUntil:"load"});await page.waitForFunction(()=>document.getElementById("weatherCondition").textContent==="Погода недоступна");assert.ok(await page.locator("#clockWeather").evaluate(e=>e.hidden));
   // Lose absolutely no stale status from a last-known threat. After new
   // confirmed fresh safe data, the stale red frame can clear.
   await context.setOffline(false);alertMode="red";await page.evaluate(()=>window.dispatchEvent(new Event("focus")));
   await page.waitForFunction(()=>document.getElementById("airAlertStatus").classList.contains("active"));alertMode="stale";await page.evaluate(()=>window.dispatchEvent(new Event("focus")));await page.waitForFunction(()=>document.getElementById("airAlertStatus").textContent.includes("*"));await context.setOffline(true);
   await page.waitForFunction(()=>document.getElementById("airAlertStatus").textContent.includes("*"));
   assert.ok(await page.locator("body").evaluate(e=>e.classList.contains("air-alert-active")));assert.match(await page.locator("#airAlertStatus").getAttribute("title"),/застарілі/);
   await page.locator("#globalSettingsBtn").click();await (await settingsControl(page,"#horizonFullClock")).click();await page.reload({waitUntil:"load"});
   await page.waitForFunction(()=>document.documentElement.classList.contains("clock-only-mode")&&document.body.classList.contains("air-alert-active")&&document.getElementById("clockAlertNotice").classList.contains("stale-threat"));
   assert.ok(await page.locator("#clockAlertNotice").isVisible());await page.locator("#horizonClockReturn").click();
   await context.setOffline(false);alertMode="safe";await page.evaluate(()=>window.dispatchEvent(new Event("focus")));
   await page.waitForFunction(()=>document.getElementById("airAlertStatus").classList.contains("safe"));
   await context.setOffline(true);
   // Previous online requests may finish after the offline event. Wait for
   // restoration to label both readouts cached and network quiescence before
   // deliberately aging storage; otherwise a valid in-flight NBU response can
   // overwrite the test's artificial expiry.
   await page.waitForFunction(()=>document.getElementById("weatherUpdated").dataset.cached==="true"&&document.getElementById("usdNote").dataset.cached==="true");
   await page.waitForLoadState("networkidle");
   // Explicitly expire the user-independent fixture caches. Wrong or stale
   // values must never be restored just because the browser is offline.
   await page.evaluate(()=>{const w=JSON.parse(localStorage.getItem("meteoWeatherCache")),n=JSON.parse(localStorage.getItem("meteoNbuRatesCache"));w.savedAt=Date.now()-37*3600000;n.savedAt=Date.now()-73*3600000;localStorage.setItem("meteoWeatherCache",JSON.stringify(w));localStorage.setItem("meteoNbuRatesCache",JSON.stringify(n));});
   await page.reload({waitUntil:"load"});await page.waitForFunction(()=>document.getElementById("weatherCondition").textContent==="Погода недоступна"&&document.getElementById("usdNote").dataset.source==="unavailable");
   assert.equal(await page.locator("#weatherTempMain").textContent(),"--°");assert.equal(await page.locator("#usdRate").textContent(),"--.-- грн");assert.ok(await page.locator("#clockWeather").evaluate(e=>e.hidden));
   console.log("PASS actual offline PWA, cached readouts, alert loss and recovery, expired cache",name);
  }finally{await context.close()}
 }
}
async function verifyAlertFreshness(browser,base){
 const d=devices.find(x=>x.name==="ipad-mini-2-landscape-ios12"),context=await browser.newContext({viewport:{width:d.width,height:d.height},userAgent:d.ua,isMobile:true,hasTouch:true,serviceWorkers:"block",reducedMotion:"reduce"}),page=await context.newPage();
 try{
  await setup(page,base);let mode="safe",requests=0,held=[];
  await page.route("https://tryvoha.online/api/v1/alerts/**",r=>{
   requests++;
   if(mode==="stall"){held.push(r);return new Promise(()=>{})}
   return r.fulfill({status:200,json:{active_anywhere:mode==="red",active:mode==="red",level:mode==="red"?"red":null,stale:false,alerts:[]}})
  });
  await page.addInitScript(()=>{localStorage.setItem("meteoBentoSettings",JSON.stringify({dashboardLayout:"horizon",theme:"dark",palette:"cyan",lang:"uk",news:false,facts:false}))});
  await page.clock.install({time:new Date()});await page.goto(base,{waitUntil:"load"});await page.waitForFunction(()=>document.getElementById("airAlertStatus").classList.contains("safe"));await page.waitForTimeout(300);
  await page.locator("#globalSettingsBtn").click();await (await settingsControl(page,"#horizonFullClock")).click();
  assert.ok(!await page.locator("#clockAlertNotice").isVisible(),"fresh clear must not show an uncertainty notice");
  mode="stall";const countBefore=requests;
  // The provider is online but a poll handler never responds. At the end of
  // the last clear validity window the UI must become unknown regardless.
  await page.clock.fastForward(61000);
  await page.waitForFunction(()=>document.getElementById("airAlertStatus").classList.contains("unknown"));
  assert.ok(await page.locator("#clockAlertNotice").isVisible(),"expired clear uncertainty is visible in clock mode");
  assert.ok(!await page.locator("body").evaluate(e=>e.classList.contains("air-alert-active")||e.classList.contains("air-alert-yellow")));
  assert.ok(requests<=countBefore+1,"freshness timer must not issue extra network requests: "+requests+" vs "+countBefore);
  // Allow the existing request timeout, then a new fresh response.
  await page.clock.fastForward(11000);mode="safe";await page.evaluate(()=>window.fetchAirAlert());await page.waitForFunction(()=>document.getElementById("airAlertStatus").classList.contains("safe"));
  // Simulate a delayed background callback / wall-clock jump without
  // running the timer. Foreground focus must invalidate synchronously.
  mode="stall";await page.evaluate(()=>{const real=Date.now;Date.now=()=>real.call(Date)+61000;window.dispatchEvent(new Event("focus"))});
  assert.ok(await page.locator("#airAlertStatus").evaluate(e=>e.classList.contains("unknown")),"foreground resume must never retain expired safe state");
  await page.clock.fastForward(11000);mode="red";await page.evaluate(()=>window.fetchAirAlert());await page.waitForFunction(()=>document.body.classList.contains("air-alert-active"));
  // Expired last active threat stays marked stale with its red frame.
  mode="stall";await page.clock.fastForward(61000);await page.waitForFunction(()=>document.getElementById("airAlertStatus").textContent.includes("*"));
  assert.ok(await page.locator("body").evaluate(e=>e.classList.contains("air-alert-active")));
  assert.ok(await page.locator("#clockAlertNotice").evaluate(e=>e.classList.contains("stale-threat")));
  await page.clock.fastForward(11000);mode="safe";await page.evaluate(()=>window.fetchAirAlert());await page.waitForFunction(()=>document.getElementById("airAlertStatus").classList.contains("safe"));
  assert.ok(!await page.locator("#clockAlertNotice").isVisible());console.log("PASS alert freshness deadline, stalled provider, foreground, last threat and fresh recovery");
 }finally{await context.close()}
}
async function verifyAlarmRedesign(browser,base){
 const devicesToTest=["iphone-14-landscape","iphone-17-pro-max-portrait","ipad-mini-2-landscape-ios12","android-tv-4k"];
 for(const name of devicesToTest){
  const d=devices.find(x=>x.name===name),c=await browser.newContext({viewport:{width:d.width,height:d.height},userAgent:d.ua,hasTouch:!name.includes("tv"),serviceWorkers:"block",reducedMotion:"reduce"}),page=await c.newPage();
  try{
   await setup(page,base);await page.goto(base+(d.query||""),{waitUntil:"load"});await page.locator("#card-clock").click();await page.locator("#alarmModal.open").waitFor();
   const sheet=await page.locator("#alarmModal .alarm-sheet").evaluate(e=>({h:e.clientHeight,sh:e.scrollHeight,w:e.clientWidth,sw:e.scrollWidth,y:e.getBoundingClientRect().top,bottom:e.getBoundingClientRect().bottom}));
   assert.ok(sheet.sw<=sheet.w+1&&sheet.y>=0&&sheet.bottom<=d.height+1,name+" modal inside viewport "+JSON.stringify(sheet));
   if(name.includes("landscape"))assert.ok(sheet.sh<=sheet.h+2,name+" landscape actions visible without scrolling "+JSON.stringify(sheet));
   const hour=page.locator("#alarmHourInput"),minute=page.locator("#alarmMinuteInput"),sound=page.locator("#alarmSound"),save=page.locator("#alarmSave");
   await hour.fill("24");await save.click();assert.equal(await hour.getAttribute("aria-invalid"),"true");
   await hour.fill("23");await page.locator("#alarmHourUp").click();assert.equal(await hour.inputValue(),"00");
   await minute.fill("59");await page.locator("#alarmMinuteUp").click();assert.equal(await minute.inputValue(),"00");
   await hour.fill("06");await minute.fill("45");await sound.selectOption("gentle");await save.click();
   const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem("meteoAlarm")));assert.deepEqual(saved,{time:"06:45",enabled:true,sound:"gentle"});assert.ok(await page.locator("#alarmIndicator").isVisible());
   await hour.fill("12");await sound.selectOption("digital");await page.locator("#alarmClose").click();await page.locator("#card-clock").click();assert.equal(await hour.inputValue(),"06");assert.equal(await minute.inputValue(),"45");assert.equal(await sound.inputValue(),"gentle");
   if(name.includes("tv")){
    await hour.focus();await page.keyboard.press("ArrowDown");assert.notEqual(await page.evaluate(()=>document.activeElement.id),"alarmHourInput","TV remote can leave time field");
    await page.locator("#alarmMinuteUp").focus();await page.keyboard.press("Enter");assert.equal(await minute.inputValue(),"46");
    await save.focus();await page.keyboard.press("Enter");assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem("meteoAlarm")).time),"06:46");
    assert.equal(await page.evaluate(()=>window.dailyhubHandleBack()),true);await page.locator("#alarmModal.open").waitFor({state:"hidden"});
   }else await page.locator("#alarmClose").click();
   await page.reload({waitUntil:"load"});await page.locator("#card-clock").click();assert.equal(await hour.inputValue(),"06");assert.equal(await minute.inputValue(),name.includes("tv")?"46":"45");assert.equal(await sound.inputValue(),"gentle");
   if(name==="ipad-mini-2-landscape-ios12"){
    // No music in this fixture: one second of zero-amplitude PCM tests local file storage.
    const pcm=Buffer.alloc(44+16000);pcm.write("RIFF",0);pcm.writeUInt32LE(pcm.length-8,4);pcm.write("WAVEfmt ",8);pcm.writeUInt32LE(16,16);pcm.writeUInt16LE(1,20);pcm.writeUInt16LE(1,22);pcm.writeUInt32LE(8000,24);pcm.writeUInt32LE(16000,28);pcm.writeUInt16LE(2,32);pcm.writeUInt16LE(16,34);pcm.write("data",36);pcm.writeUInt32LE(16000,40);
    await page.locator("#alarmMusicFile").setInputFiles({name:"silent-fixture.wav",mimeType:"audio/wav",buffer:pcm});await page.waitForFunction(()=>document.getElementById("alarmSound").value==="custom");await save.click();await page.reload({waitUntil:"load"});await page.locator("#card-clock").click();assert.equal(await sound.inputValue(),"custom");await page.waitForFunction(()=>document.getElementById("alarmCustomAudio").src.startsWith("blob:"));
   }
   await page.locator("#alarmOff").click();assert.ok(await page.locator("#alarmIndicator").isHidden());assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem("meteoAlarm")).enabled),false);
   console.log("PASS redesigned alarm 24h validation, draft, persistence, modal, TV/custom file",name);
  }finally{await c.close()}
 }
}
async function verifyScheduledAlarm(browser,base){
 const d=devices.find(x=>x.name==="ipad-mini-2-landscape-ios12"),c=await browser.newContext({viewport:{width:d.width,height:d.height},userAgent:d.ua,serviceWorkers:"block",reducedMotion:"reduce"}),page=await c.newPage();try{await setup(page,base);await page.clock.install({time:new Date(2026,11,25,6,44,45)});await page.goto(base,{waitUntil:"load"});await page.locator("#card-clock").click();const pcm=Buffer.alloc(44+16000);pcm.write("RIFF",0);pcm.writeUInt32LE(pcm.length-8,4);pcm.write("WAVEfmt ",8);pcm.writeUInt32LE(16,16);pcm.writeUInt16LE(1,20);pcm.writeUInt16LE(1,22);pcm.writeUInt32LE(8000,24);pcm.writeUInt32LE(16000,28);pcm.writeUInt16LE(2,32);pcm.writeUInt16LE(16,34);pcm.write("data",36);pcm.writeUInt32LE(16000,40);await page.locator("#alarmMusicFile").setInputFiles({name:"silent-fixture.wav",mimeType:"audio/wav",buffer:pcm});await page.waitForFunction(()=>document.getElementById("alarmSound").value==="custom");await page.locator("#alarmHourInput").fill("06");await page.locator("#alarmMinuteInput").fill("45");await page.locator("#alarmSave").click();await page.locator("#alarmClose").click();await page.locator("#globalSettingsBtn").click();await (await settingsControl(page,"#horizonFullClock")).click();await page.clock.fastForward(20000);await page.locator("#alarmRinging.open").waitFor();assert.ok(await page.locator("#alarmStop").isVisible());await page.locator("#alarmStop").click();await page.clock.fastForward(5000);assert.ok(await page.locator("#alarmRinging").isHidden());assert.ok(await page.locator("#alarmIndicator").isVisible());console.log("PASS actual alarm scheduled in full-screen clock, ring modal and stop without duplicate trigger");}finally{await c.close()}
}
async function verifySettingsCategories(browser,base){
 for(const name of ["iphone-14-landscape","iphone-17-pro-max-portrait","ipad-mini-2-landscape-ios12","desktop-win-browser-1916x919","android-tv-4k"]){
  const d=devices.find(x=>x.name===name),context=await browser.newContext({viewport:{width:d.width,height:d.height},userAgent:d.ua,isMobile:d.kind==="phone"||d.kind==="tablet",hasTouch:d.kind==="phone"||d.kind==="tablet",serviceWorkers:"block",reducedMotion:"reduce"}),page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
  try{await setup(page,base);await page.addInitScript(()=>{if(!localStorage.getItem("meteoBentoSettings"))localStorage.setItem("meteoBentoSettings",JSON.stringify({dashboardLayout:"horizon",marketView:"fuel",lang:"uk",news:false,facts:false}))});await page.goto(base+(d.query||""),{waitUntil:"load"});await page.waitForFunction(()=>document.querySelectorAll("#fuelNetworkList .fuel-network-card").length===6);assert.equal(await page.locator("#fuelCard .fuel-network-brand").count(),0,name+" no logos or initials");
   await page.locator("#globalSettingsBtn").click();assert.ok(await page.locator("#settingsPane-panel").isVisible());assert.ok(!await page.locator("#horizonFullClock").isVisible(),name+" no redundant normal mode selector");
   const checkPane=async(id)=>{await settingsControl(page,id);const g=await page.evaluate(()=>{const s=document.querySelector("#globalSettings .settings-sheet"),r=s.getBoundingClientRect();return {visible:[...s.querySelectorAll("[data-settings-pane]")].filter(x=>!x.hidden).map(x=>x.dataset.settingsPane),width:r.width,bottom:r.bottom,top:r.top,left:r.left,right:r.right,overflow:s.scrollWidth-s.clientWidth,blur:getComputedStyle(document.getElementById("globalSettings")).backdropFilter}});assert.equal(g.visible.length,1,name+" one settings category");assert.ok(g.top>=-1&&g.bottom<=d.height+1&&g.left>=-1&&g.right<=d.width+1&&g.overflow<=1,name+" settings within viewport "+JSON.stringify(g));assert.equal(g.blur,"none");};
   await checkPane("#gsTheme");await (await settingsControl(page,"#gsPalette")).selectOption("emerald");await checkPane("#gsAlertRegion");await checkPane("#gsChurchOn");await (await settingsControl(page,"#gsChurchOn")).uncheck();await checkPane("#gsNewsMode");await (await settingsControl(page,"#gsNewsMode")).selectOption("districts");await checkPane("#weatherModeSelect");await (await settingsControl(page,"#weatherModeSelect")).selectOption("none");await checkPane("#gsFuelType");assert.equal(await page.locator("#gsFuelNetworksContent").isVisible(),false);assert.equal(await page.locator("#gsFuelStationsContent").isVisible(),false);await page.locator("#gsFuelType").selectOption("dp");await page.locator("#gsFuelNetworksToggle").click();let option=page.locator("#gsFuelNetworks input").first(),was=await option.isChecked();if(was)await option.uncheck();else await option.check();await page.locator("#gsFuelStationsTitle").click();assert.ok(await page.locator("#gsFuelStationSearch").isVisible());await page.locator("#closeGlobalSettings").click();await page.reload({waitUntil:"load"});await page.locator("#globalSettingsBtn").click();assert.ok(await page.locator("#settingsPane-panel").isVisible());assert.ok(!await page.locator("#horizonFullClock").isVisible());const cfg=await page.evaluate(()=>JSON.parse(localStorage.getItem("meteoBentoSettings")));assert.equal(cfg.palette,"emerald");assert.equal(cfg.church,false);assert.equal(cfg.newsMode,"districts");assert.equal(cfg.fuelType,"dp");await settingsControl(page,"#weatherModeSelect");assert.equal(await page.locator("#weatherModeSelect").inputValue(),"none");await settingsControl(page,"#gsFuelType");await page.locator("#gsFuelNetworksToggle").click();assert.equal(await page.locator("#gsFuelNetworks input").first().isChecked(),!was);await (await settingsControl(page,"#horizonFullClock")).click();assert.ok(await page.locator("#horizonClockReturn").isVisible(),name+" accessible fullscreen entry retained");await page.locator("#horizonClockReturn").click();assert.deepEqual(errors,[]);console.log("PASS settings categories, fuel selections, preferences and advanced fullscreen",name);
  }finally{await context.close()}
 }
}
async function verifyFavoriteFuelRows(browser,base){
 for(const name of ["ipad-mini-2-landscape-ios12","iphone-14-landscape","iphone-17-pro-max-portrait","android-tv-4k"]){
  const d=devices.find(x=>x.name===name),context=await browser.newContext({viewport:{width:d.width,height:d.height},userAgent:d.ua,serviceWorkers:"block",reducedMotion:"reduce"}),page=await context.newPage();
  try{await setup(page,base);await page.addInitScript(()=>{localStorage.setItem("meteoBentoSettings",JSON.stringify({dashboardLayout:"horizon",marketView:"fuel",lang:"uk",news:false,facts:false}));localStorage.setItem("meteoFuelFavoriteStations",JSON.stringify([{id:"fixture-1",name:"Тестова АЗС з дуже довгою назвою",network:"OKKO",address:"Приклад адреси",lat:50.45,lon:30.52,priceFuel:"a95",priceData:{providerQuote:{price:61.25,level:"station_confirmed",fuel:"a95",updatedAt:new Date().toISOString(),confirmations:2,sourceStale:false}}},{id:"fixture-2",name:"Тестова друга АЗС",network:"WOG",address:"Приклад адреси",lat:50.45,lon:30.52}]))});await page.goto(base+(d.query||""),{waitUntil:"load"});await page.waitForFunction(()=>document.querySelectorAll("#fuelFavoriteList .fuel-favorite-card").length===2&&document.querySelectorAll("#fuelNetworkList .fuel-network-card").length===3);
   const layout=await page.evaluate(()=>{const r=e=>{const b=e.getBoundingClientRect();return {left:b.left,right:b.right,top:b.top,bottom:b.bottom,width:b.width,height:b.height}};const f=document.getElementById("fuelCard"),list=document.getElementById("fuelFavoriteList"),net=document.getElementById("fuelNetworkList");return {card:r(f),fav:list.getBoundingClientRect().height,first:r(list.firstElementChild),favRect:r(list),net:r(net),netRows:[...net.querySelectorAll(".fuel-network-card")].map(r),brand:f.querySelectorAll(".fuel-network-brand").length,meta:[...list.querySelectorAll(".fuel-favorite-meta")].map(e=>e.textContent)}});assert.equal(layout.brand,0);assert.ok(layout.meta.some(x=>x.includes("Підтверджена ціна АЗС"))&&layout.meta.some(x=>x.includes("Середня ціна мережі")),name+" exact station / network fallback distinction");assert.ok(within(layout.first,layout.favRect,2),name+" first saved station completely visible");for(const row of layout.netRows)assert.ok(within(row,layout.net,2),name+" no clipped comparison prices "+JSON.stringify(layout));assert.ok(!overlap(layout.favRect,layout.net),name+" favorites and network rows separated");
   const scroll=await page.locator("#fuelFavoriteList").evaluate(e=>{if(e.scrollHeight>e.clientHeight+2){e.scrollTop=e.scrollHeight;return {overflow:true,top:e.scrollTop}}return {overflow:false,top:e.scrollTop}});if(scroll.overflow)assert.ok(scroll.top>0,name+" additional favorites scroll");console.log("PASS individual fuel stations, exact/average and compact network comparison",name);
  }finally{await context.close()}
 }
}
async function verifyFuelTypography(browser,base){
 const names=["KLO","БРСМ-Нафта","OKKO","WOG","УКРНАФТА","UPG"],today=new Date(),date=today.toISOString().slice(0,10),previous=new Date(today.getTime()-86400000).toISOString().slice(0,10);
 const tvProfiles=["android-tv-compact-540p","android-tv-720p","android-tv-full-hd","android-tv-4k"];
 const all=tvProfiles.flatMap(name=>["classic","horizon"].flatMap(layout=>[
   {name,layout,theme:"dark",font:"Verdana, sans-serif",scale:1.25,count:6},
   {name,layout,theme:"light",font:"Georgia, serif",scale:.85,count:6},
 ]));
 for(const name of tvProfiles.slice(0,2))for(const layout of ["classic","horizon"])all.push({name,layout,theme:"dark",font:"Verdana, sans-serif",scale:1.25,count:3,favorites:true});
 for(const name of ["android-tv-720p","ipad-mini-2-landscape-ios12","iphone-14-landscape","iphone-17-pro-max-portrait","desktop-win-browser-1916x919"])all.push({name,layout:"horizon",theme:"dark",font:"system",scale:1,count:1});
 for(const test of all){
  const d=devices.find(x=>x.name===test.name),ctx=await browser.newContext({viewport:{width:d.width,height:d.height},userAgent:d.ua,serviceWorkers:"block",reducedMotion:"reduce"}),page=await ctx.newPage(),tag=test.name+"/"+test.layout+"/"+test.theme+"/"+test.count;
  try{await setup(page,base);
    await page.route(base+"fuel-prices.json*",r=>r.fulfill({status:200,json:{updated_utc:today.toISOString(),prices:names.map((network,i)=>({network,fuel:"a95",avg_uah:70+i,date:i===0?date:previous}))}}));
    await page.addInitScript(({test,names})=>{localStorage.setItem("meteoBentoSettings",JSON.stringify({dashboardLayout:test.layout,marketView:"fuel",font:test.font,theme:test.theme,scale:test.scale,lang:"uk",news:false,facts:false,fuelNetworks:test.count===1?["БРСМ-Нафта"]:names}));if(test.favorites)localStorage.setItem("meteoFuelFavoriteStations",JSON.stringify([{id:"fixture-1",name:"Тестова АЗС",network:"KLO",address:"Приклад адреси",lat:50.45,lon:30.52}]))},{test,names});
    await page.goto(base+(d.query||""),{waitUntil:"load"});await page.waitForFunction(n=>document.querySelectorAll("#fuelNetworkList .fuel-network-card").length===n,test.count);
    const x=await page.evaluate(()=>{
      const net=document.getElementById("fuelNetworkList"),rangeRect=e=>{const q=document.createRange();q.selectNodeContents(e);return Array.from(q.getClientRects()).map(b=>({left:b.left,right:b.right,top:b.top,bottom:b.bottom}))},rect=e=>{const b=e.getBoundingClientRect();return{left:b.left,right:b.right,top:b.top,bottom:b.bottom,width:b.width,height:b.height}},contains=(a,b)=>a.left>=b.left-1&&a.right<=b.right+1&&a.top>=b.top-1&&a.bottom<=b.bottom+1;
      const favorite=document.querySelector("#fuelFavoriteList .fuel-favorite-meta"),prefix="Середня ціна мережі",favoritePrefixFit=(()=>{if(!favorite)return true;const q=document.createRange();q.setStart(favorite.firstChild,0);q.setEnd(favorite.firstChild,Math.min(prefix.length,favorite.textContent.length));const b=q.getBoundingClientRect(),r=favorite.getBoundingClientRect();return favorite.textContent.startsWith(prefix)&&b.right<=r.right+1&&b.left>=r.left-1})();
      return {favoritePrefixFit,grid:rect(net),overflow:net.scrollHeight>net.clientHeight+2,rows:Array.from(net.querySelectorAll(".fuel-network-card")).map(c=>{const box=rect(c),label=c.querySelector(".fuel-network-name>span"),price=c.querySelector(".fuel-network-price"),meta=c.querySelector(".fuel-network-meta"),l=rangeRect(label),p=rangeRect(price),m=meta.hidden?[]:rangeRect(meta),fit=[...l,...p,...m].every(r=>contains(r,box));return{name:label.textContent,fit,box,labels:l,price:p,meta:m,overflow:label.scrollWidth>label.clientWidth+1,priceSize:parseFloat(getComputedStyle(price).fontSize),labelSize:parseFloat(getComputedStyle(label).fontSize)}})};
    });
    assert.ok(x.rows.every(row=>row.fit&&!row.overflow),tag+" full network name, price and dated quote fit the card "+JSON.stringify(x));
    assert.ok(x.rows.every(row=>row.labels.every(l=>row.price.every(p=>Math.min(l.right,p.right)<=Math.max(l.left,p.left)+1||Math.min(l.bottom,p.bottom)<=Math.max(l.top,p.top)+1))),tag+" names and prices do not overlap");
    if(test.count===1)assert.ok(x.rows[0].box.width>x.grid.width-5,tag+" single chosen network spans the whole available width");
    assert.ok(!x.overflow,tag+" all presented network rows remain visible");if(test.favorites)assert.ok(x.favoritePrefixFit,tag+" average-price source shown before address, without truncation");
    if(test.name==="android-tv-720p"&&test.layout==="horizon"&&test.theme==="dark")await page.screenshot({path:path.join(screenshotDir,"fuel-readable-"+test.count+".png")});
    console.log("PASS full fuel network label/price/date typography",tag);
  }finally{await ctx.close()}
 }
}
async function verifyClockSession(browser,base){
 for(const name of ["ipad-mini-2-landscape-ios12","iphone-17-pro-max-portrait","android-tv-720p"])for(const layout of ["horizon","classic"]){
  const d=devices.find(x=>x.name===name),touch=d.kind==="tablet"||d.kind==="phone",context=await browser.newContext({viewport:{width:d.width,height:d.height},userAgent:d.ua,hasTouch:touch,isMobile:touch,serviceWorkers:"block",reducedMotion:"reduce"}),page=await context.newPage();
  try{await setup(page,base);await page.addInitScript(layout=>{if(!localStorage.getItem("meteoBentoSettings"))localStorage.setItem("meteoBentoSettings",JSON.stringify({dashboardLayout:layout,lang:"uk",theme:"dark",palette:"emerald",news:false,facts:false}));},layout);
   await page.goto(base+(d.query||""),{waitUntil:"load"});const isClock=()=>page.evaluate(()=>document.documentElement.classList.contains("clock-only-mode"));assert.equal(await isClock(),false);
   if(touch){await pinch(page,true);await page.waitForFunction(()=>document.documentElement.classList.contains("clock-only-mode"));await page.reload({waitUntil:"load"});assert.ok(await isClock(),name+"/"+layout+" pinch-open persisted");await pinch(page,false);await page.waitForFunction(()=>!document.documentElement.classList.contains("clock-only-mode"));await page.reload({waitUntil:"load"});assert.equal(await isClock(),false,name+"/"+layout+" pinch-close persisted");}
   await page.locator("#globalSettingsBtn").click();await (await settingsControl(page,"#horizonFullClock")).click();await page.reload({waitUntil:"load"});assert.ok(await isClock(),name+"/"+layout+" mode remained after shell reload");
   const separate=await context.newPage();await setup(separate,base);await separate.goto(base+(d.query||""),{waitUntil:"load"});assert.equal(await separate.evaluate(()=>document.documentElement.classList.contains("clock-only-mode")),false,name+"/"+layout+" new session does not open unexpectedly");await separate.close();
   if(touch)await page.locator("#horizonClockReturn").click();else await page.keyboard.press("Escape");await page.waitForFunction(()=>!document.documentElement.classList.contains("clock-only-mode"));await page.reload({waitUntil:"load"});assert.equal(await isClock(),false,name+"/"+layout+" manual exit persisted");
   console.log("PASS session-only fullscreen and manual exit reload",name,layout);
  }finally{await context.close()}
 }
 // Exercise a real service-worker update (new worker bytes), not just a
 // manually dispatched controllerchange event. The app's actual handler reloads.
 const ctx=await browser.newContext({viewport:{width:1024,height:768},serviceWorkers:"allow",reducedMotion:"reduce"}),page=await ctx.newPage();
 try{
  await setup(page,base);
  await page.addInitScript(()=>sessionStorage.setItem("testColdDocumentCount",String(Number(sessionStorage.getItem("testColdDocumentCount")||0)+1)));
  await page.goto(base,{waitUntil:"load"});
  await page.waitForFunction(()=>navigator.serviceWorker.controller);
  await page.waitForTimeout(1000);
  assert.equal(await page.evaluate(()=>Number(sessionStorage.getItem("testColdDocumentCount"))),1,"initial SW claim must not restart page/feeds");
  for(const [lang,fuel,forecast,status] of [["en","Fuel prices","Five-day forecast","Status and updates"],["ru","Цены на топливо","Прогноз на пять дней","Статус и обновления"],["uk","Ціни на пальне","Прогноз на п’ять днів","Статус і оновлення"]]){
    await page.locator("#globalSettingsBtn").click();await (await settingsControl(page,"#gsLang")).selectOption(lang);await page.locator("#closeGlobalSettings").click();
    assert.equal(await page.locator("#fuelCard").getAttribute("aria-label"),fuel);assert.equal(await page.locator("#dhWeatherForecast").getAttribute("aria-label"),forecast);assert.equal(await page.locator(".ticker-card").getAttribute("aria-label"),status);
  }
  console.log("PASS initial SW claim does not reload; Ukrainian/Russian/English accessible labels stay localized");
  await page.locator("#globalSettingsBtn").click();await (await settingsControl(page,"#horizonFullClock")).click();await page.waitForFunction(()=>document.documentElement.classList.contains("clock-only-mode"));
  serviceWorkerTestRevision++;
  const reloaded=page.waitForEvent("framenavigated",{predicate:f=>f===page.mainFrame(),timeout:30000});
  await page.evaluate(async()=>{const r=await navigator.serviceWorker.ready;await r.update()}).catch(()=>{});
  await reloaded;await page.waitForLoadState("load");await page.waitForFunction(()=>document.documentElement.classList.contains("clock-only-mode"));assert.ok(await page.locator("#horizonClockReturn").isVisible());
  assert.equal(await page.evaluate(()=>Number(sessionStorage.getItem("testColdDocumentCount"))),2,"replacement SW must cause exactly one reload");
  await page.locator("#horizonClockReturn").click();await page.reload({waitUntil:"load"});assert.equal(await page.evaluate(()=>document.documentElement.classList.contains("clock-only-mode")),false);
  console.log("PASS genuine SW controller update preserves active fullscreen and manual exit");
 }finally{await ctx.close()}
}

async function verifyClockWeatherStyles(browser,base){
 for(const name of ["iphone-14-landscape","iphone-17-pro-max-portrait","ipad-mini-2-landscape-ios12","ipad-mini-2-portrait-ios12","android-tv-720p","android-tv-4k"]){
  const d=devices.find(x=>x.name===name),context=await browser.newContext({viewport:{width:d.width,height:d.height},deviceScaleFactor:1,hasTouch:d.kind==="phone"||d.kind==="tablet",isMobile:d.kind==="phone"||d.kind==="tablet",userAgent:d.ua,serviceWorkers:"block",reducedMotion:"reduce"}),page=await context.newPage();
  try{await setup(page,base);await page.addInitScript(()=>{localStorage.setItem("meteoBentoSettings",JSON.stringify({dashboardLayout:"horizon",lang:"uk",theme:"dark",palette:"emerald",news:false,facts:false}));localStorage.setItem("meteoAlarm",JSON.stringify({enabled:true,time:"07:35",sound:"classic"}))});
   await page.goto(base+(d.query||""),{waitUntil:"domcontentloaded"});await page.waitForFunction(()=>document.getElementById("clockWeatherTemp").textContent==="+6°");await page.locator("#globalSettingsBtn").click();
   for(const style of ["classic","studio","flip","analog","roman","split","minimal"]){
    await page.locator("#gsClockStyle").selectOption(style);await (await settingsControl(page,"#horizonFullClock")).click();
    const state=await page.evaluate(()=>{const face={classic:"#clockHM",studio:"#clockHM",minimal:"#clockHM",flip:"#flipClock",analog:"#analogClock",roman:"#analogClock",split:"#splitClock"}[document.documentElement.dataset.clockStyle];const rect=e=>{const b=document.querySelector(e).getBoundingClientRect();return {left:b.left,right:b.right,top:b.top,bottom:b.bottom,width:b.width,height:b.height}};return {card:rect("#card-clock"),face:rect(face),date:rect("#dateText"),wx:rect("#clockWeather"),back:rect("#horizonClockReturn"),alarm:rect("#alarmIndicator")}})
    assert.ok(within(state.wx,state.card,2)&&within(state.face,state.card,2)&&state.face.width>0&&state.face.height>0&&state.wx.width>0&&state.wx.height>0,name+"/"+style+" clock weather coverage "+JSON.stringify(state));
    for(const k of ["face","date","back","alarm"])assert.ok(!overlap(state.wx,state[k]),name+"/"+style+" clock weather overlaps "+k+" "+JSON.stringify(state));
    await page.screenshot({path:path.join(screenshotDir,"clock-weather-"+name+"-"+style+".png")});await page.locator("#horizonClockReturn").click();await page.locator("#globalSettingsBtn").click();
   }await page.locator("#closeGlobalSettings").click();console.log("PASS seven clock styles with live weather",name);
  }finally{await context.close()}
 }
}

async function verifyClockWeatherRefresh(browser,base){
 const context=await browser.newContext({viewport:{width:1024,height:768},serviceWorkers:"block",reducedMotion:"reduce"}),page=await context.newPage();
 try{
  await setup(page,base);let count=0,rateCount=0,mode="normal";
  await page.route("https://api.open-meteo.com/v1/forecast**",r=>{count++;const data=weatherFixture();if(mode==="partial"){data.current.temperature_2m=2;data.current.weather_code=71;delete data.daily.sunrise;delete data.daily.sunset}if(mode==="fail")return r.fulfill({status:500,body:"fixture unavailable"});return r.fulfill({status:200,json:data})});
  page.on("request",r=>{if(r.url().startsWith("https://bank.gov.ua/NBUStatService"))rateCount++});
  await page.goto(base,{waitUntil:"domcontentloaded"});await page.waitForFunction(()=>document.getElementById("clockWeatherTemp").textContent==="+6°");assert.ok(!await page.locator("#clockWeather").isVisible());
  await page.locator("#globalSettingsBtn").click();await (await settingsControl(page,"#horizonFullClock")).click();await page.waitForTimeout(500);
  const before=count,beforeRates=rateCount;mode="partial";await page.evaluate(()=>window.dispatchEvent(new Event("focus")));await page.waitForFunction(()=>document.getElementById("clockWeatherTemp").textContent==="+2°");
  assert.ok(count>before);assert.equal(rateCount,beforeRates);assert.ok(!await page.locator("#clockWeatherSun").isVisible());assert.equal(await page.locator("#clockWeatherCondition").textContent(),"Сніг");
  // Clear cache and fail the existing weather refresh: do not display fabricated values.
  await page.evaluate(()=>localStorage.removeItem("meteoWeatherCache"));mode="fail";await page.waitForTimeout(250);await page.evaluate(()=>window.dispatchEvent(new Event("focus")));await page.waitForFunction(()=>document.getElementById("clockWeather").hidden);
  await page.locator("#horizonClockReturn").click();mode="normal";await page.locator("#globalSettingsBtn").click();await page.locator("#gsLang").selectOption("en");await page.locator("#closeGlobalSettings").click();await page.locator("#refreshNowBtn").click();await page.waitForFunction(()=>document.getElementById("clockWeatherTemp").textContent==="+6°"&&!document.getElementById("clockWeather").hidden);
  await page.locator("#globalSettingsBtn").click();await (await settingsControl(page,"#horizonFullClock")).click();assert.equal(await page.locator("#clockWeatherCondition").textContent(),"Overcast");assert.equal(await page.locator("#clockWeatherRise").getAttribute("aria-label"),"Sunrise 07:45");
  console.log("PASS clock weather refresh, no extra rates, partial/no data and English translation");
 }finally{await context.close()}
}

async function verifySecondBarCadence(browser,base){
 const d=devices.find(x=>x.name==="ipad-mini-2-landscape-ios12"),context=await browser.newContext({viewport:{width:d.width,height:d.height},deviceScaleFactor:1,hasTouch:true,isMobile:true,userAgent:d.ua,serviceWorkers:"block",reducedMotion:"no-preference"}),page=await context.newPage();
 try{
  await setup(page,base);await page.addInitScript(()=>{localStorage.setItem("meteoBentoSettings",JSON.stringify({dashboardLayout:"horizon",lang:"uk",theme:"dark",palette:"emerald",news:false,facts:false,oledShift:false}));const RealDate=Date;let offset=0;window.auditSecond=s=>{const d=new RealDate();d.setSeconds(s,0);offset=d.getTime()-RealDate.now()};window.Date=class extends RealDate{constructor(...a){if(a.length)super(...a);else super(RealDate.now()+offset)}static now(){return RealDate.now()+offset}}});
  await page.goto(base,{waitUntil:"domcontentloaded"});await page.waitForFunction(()=>document.getElementById("clockSecBar").style.transform.includes("scaleX"));
  const client=await context.newCDPSession(page);await client.send("Emulation.setCPUThrottlingRate",{rate:4});
  const sample=async(duration,start)=>page.evaluate(async({duration,start})=>{if(start!==null)window.auditSecond(start);const bar=document.getElementById("clockSecBar"),rows=[];return new Promise(resolve=>{const begin=performance.now();function read(t){const n=parseFloat(bar.style.transform.slice(7)),d=new Date();rows.push([t,n,(d.getSeconds()+d.getMilliseconds()/1000)/60]);if(t-begin>=duration)resolve(rows);else requestAnimationFrame(read)}requestAnimationFrame(read)})},{duration,start});
  const assess=(rows,minutes)=>{const a=rows.slice(2),deltas=a.slice(1).map((v,i)=>v[1]-a[i][1]);const resets=deltas.filter(x=>x<-.8).length,regressions=deltas.filter(x=>x<-.001&&x>=-.8).length,span=(a.at(-1)[0]-a[0][0])/1000,fps=Math.round((a.length-1)/span);assert.ok(fps>=20,"CPU4x cadence "+fps);assert.equal(regressions,0);assert.equal(resets,minutes);assert.ok(a.every(r=>Math.abs(r[1]-r[2])<.035||Math.abs(r[1]-r[2])>.965),"wall-clock alignment");const writes=deltas.filter(x=>x!==0).length,writesPerSecond=Math.round(writes/span);assert.ok(writesPerSecond>=12&&writesPerSecond<=35,"legacy clock DOM writes per second "+writesPerSecond);return {fps,resets,samples:a.length,writes,writesPerSecond}};
  const normal=assess(await sample(1250,10),0);
  await page.locator("#globalSettingsBtn").click({force:true});await (await settingsControl(page,"#horizonFullClock")).click();const fullscreen=assess(await sample(4300,57),1);
  await page.setViewportSize({width:d.height,height:d.width});const rotated=assess(await sample(1250,10),0);
  await page.evaluate(()=>{Object.defineProperty(document,"hidden",{configurable:true,value:true});document.dispatchEvent(new Event("visibilitychange"))});const paused=await page.locator("#clockSecBar").evaluate(e=>e.style.transform);await page.waitForTimeout(400);assert.equal(await page.locator("#clockSecBar").evaluate(e=>e.style.transform),paused);
  await page.evaluate(()=>{Object.defineProperty(document,"hidden",{configurable:true,value:false});document.dispatchEvent(new Event("visibilitychange"))});const resumed=assess(await sample(1100,20),0);
  await page.emulateMedia({reducedMotion:"reduce"});await page.waitForTimeout(150);const reduced=await sample(1300,null);assert.ok(new Set(reduced.map(x=>x[1])).size<=3,"reduced motion advances whole seconds");
  await page.locator("#horizonClockReturn").click();console.log("PASS CPU4x second bar cadence",JSON.stringify({normal,fullscreen,rotated,resumed,reducedValues:new Set(reduced.map(x=>x[1])).size}));
 }finally{await context.close()}
}

async function verifyPersonalCalendar(browser,base){
 for(const layout of ["horizon","classic"]){
  const device=devices.find(d=>d.name==="ipad-mini-2-landscape-ios12");
  const context=await browser.newContext({viewport:{width:device.width,height:device.height},deviceScaleFactor:1,hasTouch:true,isMobile:true,userAgent:device.ua,serviceWorkers:"block",reducedMotion:"reduce"});
  const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
  try{
   await setup(page,base);await page.addInitScript(mode=>{if(!localStorage.getItem("meteoBentoSettings"))localStorage.setItem("meteoBentoSettings",JSON.stringify({dashboardLayout:mode,lang:"uk",news:false,facts:false}));},layout);
   await page.goto(base,{waitUntil:"domcontentloaded"});await page.waitForFunction(()=>document.getElementById("horizonHourlyModalSummary").getAttribute("data-horizon-points")==="12");
   const title="Довге ім’я особистої події для аудиту календаря";
   const original=await page.evaluate(()=>{const d=new Date(),month=d.getMonth();d.setDate(d.getDate()+1);if(d.getMonth()!==month)d.setDate(0);d.setFullYear(d.getFullYear()-32);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")});
   await page.locator("#calendarAddDate").click();await page.locator("#pdName").fill(title);await page.locator("#pdDate").fill(original);await page.locator("#pdRepeat").check();await page.locator("#pdAge").check();await page.locator("#pdSave").click();
   await page.waitForFunction(()=>!!document.querySelector(".day-cell.has-personal-date .holiday-dot-personal"));
   const marker=page.locator(".day-cell.has-personal-date .holiday-dot-personal").first();
   assert.ok(await marker.isVisible(),layout+" personal date marker");assert.ok(await page.locator(".day-cell.has-personal-date").first().getAttribute("title"));
   await page.reload({waitUntil:"domcontentloaded"});await marker.waitFor({state:"visible"});
   await page.locator(".day-cell.has-personal-date").first().click();
   const event=page.locator("#holidayList .personal-holiday-item").filter({hasText:title});assert.ok(await event.isVisible());
   assert.match(await event.textContent(),/32 років/,layout+" recurring birthday age");
   const bounds=await event.evaluate(e=>{const title=e.querySelector(".holiday-item-name"),a=e.getBoundingClientRect(),b=title.getBoundingClientRect();return b.left>=a.left-1&&b.right<=a.right+1&&b.top>=a.top-1&&b.bottom<=a.bottom+1;});assert.ok(bounds,layout+" long personal event text clipped");
   await event.evaluate(target=>{const point=(x,y)=>new Touch({identifier:1,target,clientX:x,clientY:y});const r=target.getBoundingClientRect(),x=r.left+Math.min(r.width-5,100),y=r.top+r.height/2;target.dispatchEvent(new TouchEvent("touchstart",{touches:[point(x,y)],bubbles:true}));target.dispatchEvent(new TouchEvent("touchend",{touches:[],changedTouches:[point(x-70,y)],bubbles:true}));});
   await page.waitForFunction(()=>!document.querySelector(".day-cell.has-personal-date .holiday-dot-personal"));await page.reload({waitUntil:"domcontentloaded"});
   assert.equal(await page.locator(".day-cell.has-personal-date .holiday-dot-personal").count(),0,layout+" deletion survives reload");assert.deepEqual(errors,[]);
   console.log("PASS personal calendar",layout,"created, marker, age, reload, long name, swipe deletion");
  }finally{await context.close();}
 }
}
async function verifyDevicePreferenceTransfer(browser,base){
 const phone=devices.find(d=>d.name==="iphone-14-portrait"),tv=devices.find(d=>d.name==="android-tv-full-hd");
 const presets=[{dashboardLayout:"horizon",lang:"en",theme:"dark",palette:"emerald",font:"Verdana, sans-serif",scale:1.25,marketView:"fuel",news:false,facts:false},{dashboardLayout:"horizon",lang:"uk",theme:"light",palette:"sand",font:"Georgia, serif",scale:.85,marketView:"rates",news:false,facts:false}];
 const profiles=[...devices.filter(d=>/iphone-17|iphone-14-|iphone-se-portrait|ipad-mini-2-|android-tablet|android-tv-|desktop-win-browser|laptop-browser/.test(d.name)),
  {...phone,name:"iphone-320",width:320,height:568},{...phone,name:"iphone-430",width:430,height:932},
  {...phone,name:"android-handset-app",ua:devices.find(d=>d.name==="android-compact-portrait").ua,query:"?app=android&tv=1"},
  {...devices.find(d=>d.name==="ipad-portrait"),name:"ipados-desktop-UA",ua:devices.find(d=>d.name==="desktop-compact").ua,desktopUA:true}];
 for(const preset of presets)for(const device of profiles){
  const mobile=device.kind==="phone"||device.kind==="tablet",context=await browser.newContext({viewport:{width:device.width,height:device.height},deviceScaleFactor:mobile?2:1,hasTouch:mobile,isMobile:mobile,userAgent:device.ua,serviceWorkers:"block",reducedMotion:"reduce"});
  try{
   const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));await setup(page,base);
   await page.addInitScript(({preset,desktopUA})=>{if(desktopUA){Object.defineProperty(navigator,"platform",{get:()=>"MacIntel"});Object.defineProperty(navigator,"maxTouchPoints",{get:()=>5});}if(!localStorage.getItem("meteoBentoSettings"))localStorage.setItem("meteoBentoSettings",JSON.stringify(preset));},{preset,desktopUA:!!device.desktopUA});
   await page.goto(base+(device.query|| (mobile?"?tv=1":device.kind==="tv"?"":"")),{waitUntil:"domcontentloaded"});
   await page.waitForFunction(()=>document.getElementById("horizonHourlyModalSummary").getAttribute("data-horizon-points")==="12");
   const profile=await page.evaluate(()=>({classes:document.documentElement.className,query:location.search,cfg:JSON.parse(localStorage.getItem("meteoBentoSettings"))}));const kind=device.kind==="phone"?"mobile":device.kind;
   assert.ok(profile.classes.includes("device-"+kind),device.name+" profile "+profile.classes);if(mobile)assert.ok(!new URLSearchParams(profile.query).has("tv"),device.name+" copied TV query");
   for(const k of ["scale","font","theme","palette","marketView"])assert.equal(profile.cfg[k],preset[k],device.name+" transferred preference "+k);
   await testGeometry(page,device,preset.marketView);
   const solar=await page.evaluate(()=>Array.from(document.querySelectorAll(".dh-weather-astronomy > *")).filter(e=>e.getClientRects().length).map(e=>({text:e.textContent,scroll:e.scrollWidth,client:e.clientWidth})));
   for(const item of solar)assert.ok(item.scroll<=item.client+3,device.name+" solar content clipped "+JSON.stringify(item));
   if(["iphone-17-pro-max-landscape","ipad-mini-2-landscape-ios12","android-tv-full-hd","android-tv-4k"].includes(device.name)&&preset.scale===1.25){
    await page.screenshot({path:path.join(screenshotDir,"profile-transfer-"+device.name+".png")});
    await page.locator("#globalSettingsBtn").click();await (await settingsControl(page,"#gsScreenDiagnosticsToggle")).click();
    assert.equal(await page.locator("#diagViewport").textContent(),device.width+" × "+device.height);
    assert.equal(await page.locator("#diagDpr").textContent(),mobile?"2":"1");
    assert.equal(await page.locator("#diagBacking").textContent(),device.width*(mobile?2:1)+" × "+device.height*(mobile?2:1));
    if(mobile){await page.setViewportSize({width:device.height,height:device.width});await page.waitForTimeout(180);assert.equal(await page.locator("#diagViewport").textContent(),device.height+" × "+device.width);assert.ok((await page.evaluate(()=>document.documentElement.className)).includes("device-"+kind));}
   }
   assert.deepEqual(errors,[],device.name);
   console.log("PASS transferred display settings",device.name,preset.scale,preset.font);
  }finally{await context.close()}
 }
}
async function verifyLegacyLongRun(browser,base){
 const d=devices.find(x=>x.name==="ipad-mini-2-landscape-ios12"),context=await browser.newContext({viewport:{width:d.width,height:d.height},userAgent:d.ua,isMobile:true,hasTouch:true,serviceWorkers:"block",reducedMotion:"no-preference"}),page=await context.newPage();
 const counts={};const errors=[];page.on("pageerror",e=>errors.push(e.message));page.on("request",r=>{const host=new URL(r.url()).host;counts[host]=(counts[host]||0)+1;});
 try{
 await setup(page,base);await page.clock.install({time:new Date()});await page.addInitScript(()=>{localStorage.setItem("meteoBentoSettings",JSON.stringify({dashboardLayout:"horizon",lang:"uk",news:false,facts:false}));localStorage.setItem("meteoWeatherAnimationMode","auto")});
 await page.goto(base,{waitUntil:"load"});await page.waitForFunction(()=>document.getElementById("horizonHourlyModalSummary").getAttribute("data-horizon-points")==="12");const c=await context.newCDPSession(page);await c.send("Emulation.setCPUThrottlingRate",{rate:4});await c.send("Performance.enable");await page.waitForTimeout(300);
 const metrics=async()=>{await c.send("HeapProfiler.collectGarbage");const m=await c.send("Performance.getMetrics");return {heap:m.metrics.find(x=>x.name==="JSHeapUsedSize")?.value,domNodes:await page.evaluate(()=>document.querySelectorAll("*").length),particles:await page.locator("#weatherLayer .particle").count(),profile:await page.evaluate(()=>document.documentElement.dataset.performanceProfile)}};
 const initial=await metrics();
 for(let i=0;i<12;i++){await page.clock.fastForward(300000);await page.waitForTimeout(200)}
 const after=await metrics();const visibleCounts={...counts};
 await page.evaluate(()=>{Object.defineProperty(document,"hidden",{configurable:true,value:true});document.dispatchEvent(new Event("visibilitychange"))});await page.waitForTimeout(300);const hiddenStart={...counts};
 await page.evaluate(()=>window.dispatchEvent(new Event("online")));await page.clock.fastForward(45*60000);await page.waitForTimeout(400);const hiddenEnd={...counts};
 await page.evaluate(()=>{Object.defineProperty(document,"hidden",{configurable:true,value:false});document.dispatchEvent(new Event("visibilitychange"))});await page.waitForTimeout(500);
 const resumed=await metrics();assert.equal(initial.profile,"legacy");assert.equal(after.particles,0);assert.equal(resumed.particles,0);assert.deepEqual(hiddenEnd,hiddenStart,"no background network requests after pending calls settled");assert.ok(after.domNodes<=initial.domNodes+12,"DOM nodes didn't grow across repeated refreshes");assert.ok(after.heap<initial.heap*2+1000000,"retained JS heap did not grow unbounded");assert.deepEqual(errors,[]);
 console.log("PASS LEGACY LONG RUN",JSON.stringify({initial,after,resumed,visibleCounts,hiddenStart,hiddenEnd,foregroundCounts:counts,simulatedVisibleMinutes:60,simulatedHiddenMinutes:45}));
 }finally{await context.close()}
}
(async()=>{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const base="http://127.0.0.1:"+server.address().port+"/";
 const browser=await chromium.launch({headless:true});const failures=[];let count=0;
 try{
 if(process.env.HORIZON_TRANSFER_ONLY){await verifyDevicePreferenceTransfer(browser,base);return;}
 for(const device of devices)for(const marketView of ["rates","fuel"]){
  const context=await browser.newContext({viewport:{width:device.width,height:device.height},deviceScaleFactor:1,hasTouch:device.kind==="tablet"||device.kind==="phone",isMobile:device.kind==="tablet"||device.kind==="phone",userAgent:device.ua,serviceWorkers:"block",reducedMotion:"reduce"});
  const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.addInitScript(view=>{if(!localStorage.getItem("meteoBentoSettings"))localStorage.setItem("meteoBentoSettings",JSON.stringify({marketView:view,lang:"uk",theme:"dark",palette:"cyan",news:false,facts:false}));localStorage.setItem("meteoAlarm",JSON.stringify({enabled:true,time:"07:35",sound:"classic"}));},marketView);
  await setup(page,base);
  try{
   await page.goto(base+(device.query||""),{waitUntil:"domcontentloaded"});await page.waitForFunction(()=>document.getElementById("horizonHourlyModalSummary").getAttribute("data-horizon-points")==="12");
   const shiftMonth=async direction=>{
     const tv=await page.evaluate(()=>document.documentElement.classList.contains("tv-mode"));
     if(tv){await page.locator(".card-calendar").focus();await page.locator(direction>0?"#calendarNextMonth":"#calendarPrevMonth").click();}
     else {await page.locator("#calendarMonthLabel").focus();await page.keyboard.press(direction>0?"ArrowRight":"ArrowLeft");}
   };
   await page.waitForTimeout(180);
   if(device.name==="desktop-win-browser-1916x919"||device.name==="laptop-browser-1366x625"){
     await page.locator("#globalSettingsBtn").click();await (await settingsControl(page,"#gsPalette")).selectOption("emerald");await page.locator("#closeGlobalSettings").click();
   }
   await testGeometry(page,device,marketView);
   await page.screenshot({path:path.join(screenshotDir,"horizon-"+device.name+"-"+marketView+".png"),fullPage:true});
   assert.deepEqual(errors,[]);
   if(marketView==="rates"&&["desktop-win-browser-1916x919","laptop-browser-1366x625","ipad-mini-2-landscape-ios12","android-tv-720p","iphone-14-landscape","iphone-17-pro-max-landscape","android-tv-4k"].includes(device.name)){
     let steps=0;while(await page.locator("#weekGrid").getAttribute("data-week-count")!=="6"&&steps<12){await shiftMonth(1);steps++}
     assert.equal(await page.locator("#weekGrid").getAttribute("data-week-count"),"6","six-week calendar month");
     await testGeometry(page,device,marketView);
     for(let i=0;i<steps;i++)await shiftMonth(-1);
   }

   if(device.name==="ipad-mini-2-landscape-ios12"&&marketView==="rates"){
    // Same real controls, alarm indicator, orientation and two settings formats.
    assert.ok(await page.locator("#alarmIndicator").isVisible(),"enabled alarm must be visible");
    await page.locator("#globalSettingsBtn").click();await (await settingsControl(page,"#horizonFullClock")).click();assert.ok(await page.evaluate(()=>document.documentElement.classList.contains("clock-only-mode")));
    assert.ok(await page.locator("#alarmIndicator").isVisible(),"full-screen alarm");
    const borders=await page.evaluate(()=>["air-alert-active","air-alert-yellow"].map(state=>{document.body.classList.add(state);const style=getComputedStyle(document.body,"::after"),result={width:style.borderTopWidth,color:style.borderTopColor};document.body.classList.remove(state);return result;}));assert.equal(borders[0].width,"3px","full-screen red alert frame");assert.equal(borders[1].width,"3px","full-screen yellow alert frame");assert.notEqual(borders[0].color,borders[1].color,"red and yellow alert frames are distinct");
    const full=await page.locator("#card-clock").boundingBox();assert.ok(full.width>=device.width-2&&full.height>=device.height-2,"fullscreen clock coverage");
    await page.locator("#horizonClockReturn").click();await pinch(page,true);assert.ok(await page.evaluate(()=>document.documentElement.classList.contains("clock-only-mode")));await pinch(page,false);assert.ok(!await page.evaluate(()=>document.documentElement.classList.contains("clock-only-mode")));
    await page.locator("#card-clock").click();assert.ok(await page.locator("#alarmModal").isVisible());await page.locator("#alarmClose").click();
    await page.locator("#weatherCard .dh-weather-hero").click();assert.ok(await page.locator("#weatherDetailsModal").isVisible());assert.match(await page.locator("#horizonHourlyModalSummary").textContent(),/\d{2}:\d{2}/);assert.equal(await page.locator("#dailyForecast .daily-item").count(),5);await page.locator("#closeWeatherDetails").click();
    const month=await page.locator("#calendarMonthLabel").textContent();await shiftMonth(1);assert.notEqual(await page.locator("#calendarMonthLabel").textContent(),month);await shiftMonth(-1);
    await page.locator("#globalSettingsBtn").click();await page.locator("#gsDashboardLayout").selectOption("classic");assert.ok(!await page.locator("#horizonHeader").isVisible());await page.locator("#closeGlobalSettings").click();await page.reload({waitUntil:"domcontentloaded"});await page.waitForFunction(()=>document.documentElement.dataset.dashboardLayout==="classic");await page.locator("#globalSettingsBtn").click();await page.locator("#gsDashboardLayout").selectOption("horizon");await page.locator("#closeGlobalSettings").click();
    for(const style of ["flip","analog","roman","split","studio","minimal","classic"]){
      await page.locator("#globalSettingsBtn").click();await page.locator("#gsClockStyle").selectOption(style);await page.locator("#closeGlobalSettings").click();
      const vis=await page.evaluate(()=>[".time-block","#flipClock","#analogClock","#splitClock"].filter(s=>document.querySelector(s).getClientRects().length>0));assert.equal(vis.length,1,"only one clock face "+style);
      await page.locator("#globalSettingsBtn").click();await (await settingsControl(page,"#horizonFullClock")).click();assert.ok(await page.locator("#alarmIndicator").isVisible());await page.locator("#horizonClockReturn").click();
    }
    await page.setViewportSize({width:768,height:1024});await page.waitForTimeout(220);await testGeometry(page,{...device,width:768,height:1024,orientation:"portrait"},marketView);await page.setViewportSize({width:1024,height:768});await page.waitForTimeout(220);await testGeometry(page,device,marketView);
    const cfg=await page.evaluate(()=>JSON.parse(localStorage.getItem("meteoBentoSettings")));assert.equal(cfg.dashboardLayout,"horizon");assert.equal(cfg.marketView,"rates");assert.equal(cfg.lang,"uk");
   }
   if(device.name==="android-tv-720p"&&marketView==="rates"){
     await page.locator("#card-clock").focus();await page.keyboard.press("ArrowRight");assert.equal(await page.evaluate(()=>document.activeElement.id),"weatherCard");await page.keyboard.press("ArrowDown");
     assert.ok(["financeCard","fuelCard","card-calendar"].includes(await page.evaluate(()=>document.activeElement.id)));
     await page.keyboard.press("ArrowDown");for(let i=0;i<5&&await page.evaluate(()=>document.activeElement.id)!=="globalSettingsBtn";i++)await page.keyboard.press("ArrowRight");
     assert.equal(await page.evaluate(()=>document.activeElement.id),"globalSettingsBtn");await page.keyboard.press("Enter");await page.waitForFunction(()=>document.activeElement.id==="gsLang");await page.keyboard.press("ArrowDown");assert.equal(await page.evaluate(()=>document.activeElement.id),"gsDashboardLayout");await page.keyboard.press("ArrowLeft");assert.equal(await page.evaluate(()=>document.activeElement.dataset.settingsCategory),"panel");await page.keyboard.press("ArrowDown");assert.equal(await page.evaluate(()=>document.activeElement.dataset.settingsCategory),"appearance");await page.keyboard.press("Enter");await page.keyboard.press("ArrowRight");assert.equal(await page.evaluate(()=>document.activeElement.id),"gsTheme");for(let i=0;i<12&&await page.evaluate(()=>document.activeElement.id)!=="gsScreenModesToggle";i++)await page.keyboard.press("ArrowDown");assert.equal(await page.evaluate(()=>document.activeElement.id),"gsScreenModesToggle");await page.keyboard.press("Enter");await page.keyboard.press("ArrowDown");assert.equal(await page.evaluate(()=>document.activeElement.id),"horizonPanel");await page.keyboard.press("ArrowDown");assert.equal(await page.evaluate(()=>document.activeElement.id),"horizonFullClock");await page.keyboard.press("Enter");assert.ok(await page.locator("#horizonClockReturn").isVisible());assert.equal(await page.evaluate(()=>window.dailyhubHandleBack()),true);assert.ok(!await page.locator("#horizonClockReturn").isVisible());
   }
   count++;console.log("PASS Horizon",device.name,marketView);
  }catch(e){failures.push(device.name+"/"+marketView+": "+e.message);console.error(failures.at(-1));}
  finally{await context.close();}
 }
 await verifyPersonalCalendar(browser,base);
 await verifyStandaloneAndAmbientClock(browser,base);
 await verifySecondBarCadence(browser,base);
 await verifyLegacyLongRun(browser,base);
 await verifyClockWeatherRefresh(browser,base);
 await verifyClockWeatherStyles(browser,base);
 await verifyOfflineCacheAndAlert(browser,base);
 await verifyClockSession(browser,base);
 await verifyAlarmRedesign(browser,base);
 await verifyScheduledAlarm(browser,base);
 await verifySettingsCategories(browser,base);
 await verifyDevicePreferenceTransfer(browser,base);
 await verifyFavoriteFuelRows(browser,base);
 await verifyFuelTypography(browser,base);
 await verifyAlertFreshness(browser,base);
 // Verify actual engines on the two legacy-device layouts. Browser identity is a profile, not a physical iPad.
 if(!process.env.HORIZON_SKIP_OTHER_ENGINES)for(const [name,engine] of [["Firefox",firefox],["WebKit",webkit]]){
  const other=await engine.launch({headless:true});
  try{for(const [width,height] of [[1024,768],[768,1024]]){
   const device=devices.find(d=>d.name==="ipad-mini-2-"+(width>height?"landscape":"portrait")+"-ios12");const ctx=await other.newContext({viewport:{width,height},userAgent:device.ua,hasTouch:true,serviceWorkers:"block",reducedMotion:"reduce"}),page=await ctx.newPage();
   await setup(page,base);await page.goto(base,{waitUntil:"domcontentloaded"});await page.waitForFunction(()=>document.getElementById("horizonHourlyModalSummary").getAttribute("data-horizon-points")==="12");await testGeometry(page,device,"rates");await ctx.close();console.log("PASS Horizon",name,width+"x"+height);
  }}finally{await other.close();}
 }
 }finally{await browser.close();await new Promise(r=>server.close(r));}
 assert.equal(failures.length,0,failures.join("\n"));console.log("Horizon profiles passed:",count);
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
