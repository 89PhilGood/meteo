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
  ".png": "image/png"
};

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
    res.end(data);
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
  const rects=cards.map(c=>[c.id||c.className,r(c)]),clock=document.getElementById("clockHM"),seconds=document.getElementById("horizonSeconds"),weather=document.getElementById("weatherCard"),temp=document.getElementById("weatherTempMain"),art=document.querySelector(".dh-weather-art-wrap"),feel=document.getElementById("gwFeelsLike"),condition=document.getElementById("weatherCondition"),astro=document.querySelector(".dh-weather-astronomy");
  return {layout:document.documentElement.dataset.dashboardLayout,width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight,rects,grid:r(grid),dayClips,forecastPoints:document.getElementById("horizonHourlyModalSummary").getAttribute("data-horizon-points"),footer:r(document.querySelector(".ticker-card")),gear:r(document.getElementById("globalSettingsBtn")),clock:r(clock),seconds:r(seconds),clockCard:r(document.getElementById("card-clock")),weather:r(weather),temp:r(temp),art:r(art),feel:r(feel),condition:r(condition),astro:r(astro),legacyEffects:getComputedStyle(document.getElementById("weatherLayer")).display,backdropFilter:getComputedStyle(tiny).backdropFilter};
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
 assert.ok(within(g.clock,g.clockCard),tag+" clock overflow");assert.ok(within(g.seconds,g.clockCard),tag+" seconds overflow");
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
       fuelRows:Array.from(document.querySelectorAll("#fuelNetworkList .fuel-network-card")).filter(e=>e.getClientRects().length).map(e=>({tile:box(e),name:box(e.querySelector(".fuel-network-name")),price:box(e.querySelector(".fuel-network-price")),meta:box(e.querySelector(".fuel-network-meta"))}))};
   });
   assert.ok(within(inner.grid,inner.calendar),tag+" calendar grid bounds");
   if(device.name==="desktop-win-browser-1916x919"||device.name==="laptop-browser-1366x625"){assert.ok(!overlap(inner.weatherHead,inner.condition),tag+" weather header/condition overlap");assert.ok(!overlap(inner.feels,inner.astro)&&!overlap(inner.weatherArt,inner.astro),tag+" weather overlaps astronomy");}
   for(const d of inner.days){assert.ok(d.cell.height>=(device.height<=600?12:18),tag+" cramped calendar row "+d.cell.height);assert.ok(within(d.num,d.cell,1),tag+" calendar number clipped");for(const dot of d.dots){assert.ok(within(dot,d.cell,1),tag+" holiday dot outside cell");assert.ok(!overlap(dot,d.num),tag+" holiday dot overlaps date")}}
   if(device.kind!=="tv")for(const h of inner.holidays){assert.ok(within(h.row,inner.list,2),tag+" holiday row clipped");assert.ok(within(h.name,h.row,1),tag+" holiday name clipped");assert.ok(!overlap(h.name,h.date),tag+" holiday name/date overlap")}
   for(const rate of inner.rates){for(const k of ["caption","main","note"])assert.ok(within(rate[k],rate.tile,2),tag+" rate "+k+" clipped");assert.ok(!overlap(rate.caption,rate.main)&&!overlap(rate.main,rate.note),tag+" rates text overlap")}
   for(const fuel of inner.fuelRows){for(const k of ["name","price","meta"])assert.ok(within(fuel[k],fuel.tile,2),tag+" fuel "+k+" clipped");assert.ok(!overlap(fuel.name,fuel.price)&&!overlap(fuel.price,fuel.meta),tag+" fuel text overlap")}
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
(async()=>{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const base="http://127.0.0.1:"+server.address().port+"/";
 const browser=await chromium.launch({headless:true});const failures=[];let count=0;
 try{
 for(const device of devices)for(const marketView of ["rates","fuel"]){
  const context=await browser.newContext({viewport:{width:device.width,height:device.height},deviceScaleFactor:1,hasTouch:device.kind==="tablet"||device.kind==="phone",isMobile:device.kind==="tablet"||device.kind==="phone",userAgent:device.ua,serviceWorkers:"block",reducedMotion:"reduce"});
  const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.addInitScript(view=>{if(!localStorage.getItem("meteoBentoSettings"))localStorage.setItem("meteoBentoSettings",JSON.stringify({marketView:view,lang:"uk",theme:"dark",palette:"cyan",news:false,facts:false}));localStorage.setItem("meteoAlarm",JSON.stringify({enabled:true,time:"07:35",sound:"classic"}));},marketView);
  await setup(page,base);
  try{
   await page.goto(base+(device.query||""),{waitUntil:"domcontentloaded"});await page.waitForFunction(()=>document.getElementById("horizonHourlyModalSummary").getAttribute("data-horizon-points")==="12");
   await page.waitForTimeout(180);
   if(device.name==="desktop-win-browser-1916x919"||device.name==="laptop-browser-1366x625"){
     await page.locator("#globalSettingsBtn").click();await page.locator("#gsPalette").selectOption("emerald");await page.locator("#closeGlobalSettings").click();
   }
   await testGeometry(page,device,marketView);
   await page.screenshot({path:path.join(screenshotDir,"horizon-"+device.name+"-"+marketView+".png"),fullPage:true});
   assert.deepEqual(errors,[]);
   if(marketView==="rates"&&["desktop-win-browser-1916x919","laptop-browser-1366x625","ipad-mini-2-landscape-ios12","android-tv-720p","iphone-14-landscape","iphone-17-pro-max-landscape","android-tv-4k"].includes(device.name)){
     let steps=0;while(await page.locator("#weekGrid").getAttribute("data-week-count")!=="6"&&steps<12){await page.locator("#calendarNextMonth").click();steps++}
     assert.equal(await page.locator("#weekGrid").getAttribute("data-week-count"),"6","six-week calendar month");
     await testGeometry(page,device,marketView);
     for(let i=0;i<steps;i++)await page.locator("#calendarPrevMonth").click();
   }

   if(device.name==="ipad-mini-2-landscape-ios12"&&marketView==="rates"){
    // Same real controls, alarm indicator, orientation and two settings formats.
    assert.ok(await page.locator("#alarmIndicator").isVisible(),"enabled alarm must be visible");
    await page.locator("#globalSettingsBtn").click();await page.locator("#horizonFullClock").click();assert.ok(await page.evaluate(()=>document.documentElement.classList.contains("clock-only-mode")));
    assert.ok(await page.locator("#alarmIndicator").isVisible(),"full-screen alarm");
    const borders=await page.evaluate(()=>["air-alert-active","air-alert-yellow"].map(state=>{document.body.classList.add(state);const style=getComputedStyle(document.body,"::after"),result={width:style.borderTopWidth,color:style.borderTopColor};document.body.classList.remove(state);return result;}));assert.equal(borders[0].width,"3px","full-screen red alert frame");assert.equal(borders[1].width,"3px","full-screen yellow alert frame");assert.notEqual(borders[0].color,borders[1].color,"red and yellow alert frames are distinct");
    const full=await page.locator("#card-clock").boundingBox();assert.ok(full.width>=device.width-2&&full.height>=device.height-2,"fullscreen clock coverage");
    await page.locator("#horizonClockReturn").click();await pinch(page,true);assert.ok(await page.evaluate(()=>document.documentElement.classList.contains("clock-only-mode")));await pinch(page,false);assert.ok(!await page.evaluate(()=>document.documentElement.classList.contains("clock-only-mode")));
    await page.locator("#card-clock").click();assert.ok(await page.locator("#alarmModal").isVisible());await page.locator("#alarmClose").click();
    await page.locator("#weatherCard .dh-weather-hero").click();assert.ok(await page.locator("#weatherDetailsModal").isVisible());assert.match(await page.locator("#horizonHourlyModalSummary").textContent(),/\d{2}:\d{2}/);assert.equal(await page.locator("#dailyForecast .daily-item").count(),5);await page.locator("#closeWeatherDetails").click();
    const month=await page.locator("#calendarMonthLabel").textContent();await page.locator("#calendarNextMonth").click();assert.notEqual(await page.locator("#calendarMonthLabel").textContent(),month);await page.locator("#calendarPrevMonth").click();
    await page.locator("#globalSettingsBtn").click();await page.locator("#gsDashboardLayout").selectOption("classic");assert.ok(!await page.locator("#horizonHeader").isVisible());await page.locator("#closeGlobalSettings").click();await page.reload({waitUntil:"domcontentloaded"});await page.waitForFunction(()=>document.documentElement.dataset.dashboardLayout==="classic");await page.locator("#globalSettingsBtn").click();await page.locator("#gsDashboardLayout").selectOption("horizon");await page.locator("#closeGlobalSettings").click();
    for(const style of ["flip","analog","roman","split","studio","minimal","classic"]){
      await page.locator("#globalSettingsBtn").click();await page.locator("#gsClockStyle").selectOption(style);await page.locator("#closeGlobalSettings").click();
      const vis=await page.evaluate(()=>[".time-block","#flipClock","#analogClock","#splitClock"].filter(s=>document.querySelector(s).getClientRects().length>0));assert.equal(vis.length,1,"only one clock face "+style);
      await page.locator("#globalSettingsBtn").click();await page.locator("#horizonFullClock").click();assert.ok(await page.locator("#alarmIndicator").isVisible());await page.locator("#horizonClockReturn").click();
    }
    await page.setViewportSize({width:768,height:1024});await page.waitForTimeout(220);await testGeometry(page,{...device,width:768,height:1024,orientation:"portrait"},marketView);await page.setViewportSize({width:1024,height:768});await page.waitForTimeout(220);await testGeometry(page,device,marketView);
    const cfg=await page.evaluate(()=>JSON.parse(localStorage.getItem("meteoBentoSettings")));assert.equal(cfg.dashboardLayout,"horizon");assert.equal(cfg.marketView,"rates");assert.equal(cfg.lang,"uk");
   }
   if(device.name==="android-tv-720p"&&marketView==="rates"){
     await page.locator("#card-clock").focus();await page.keyboard.press("ArrowRight");assert.equal(await page.evaluate(()=>document.activeElement.id),"weatherCard");await page.keyboard.press("ArrowDown");
     assert.ok(["financeCard","fuelCard","card-calendar"].includes(await page.evaluate(()=>document.activeElement.id)));
     await page.keyboard.press("ArrowDown");for(let i=0;i<5&&await page.evaluate(()=>document.activeElement.id)!=="globalSettingsBtn";i++)await page.keyboard.press("ArrowRight");
     assert.equal(await page.evaluate(()=>document.activeElement.id),"globalSettingsBtn");await page.keyboard.press("Enter");await page.waitForFunction(()=>document.activeElement.id==="gsLang");await page.keyboard.press("ArrowDown");assert.equal(await page.evaluate(()=>document.activeElement.id),"gsDashboardLayout");await page.keyboard.press("ArrowDown");assert.equal(await page.evaluate(()=>document.activeElement.id),"horizonPanel");await page.keyboard.press("ArrowDown");assert.equal(await page.evaluate(()=>document.activeElement.id),"horizonFullClock");await page.keyboard.press("Enter");assert.ok(await page.locator("#horizonClockReturn").isVisible());assert.equal(await page.evaluate(()=>window.dailyhubHandleBack()),true);assert.ok(!await page.locator("#horizonClockReturn").isVisible());
   }
   count++;console.log("PASS Horizon",device.name,marketView);
  }catch(e){failures.push(device.name+"/"+marketView+": "+e.message);console.error(failures.at(-1));}
  finally{await context.close();}
 }
 await verifyPersonalCalendar(browser,base);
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
