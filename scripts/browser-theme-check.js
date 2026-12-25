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
 assert.equal(g.layout,"horizon",tag+" mode");assert.ok(g.scrollWidth<=device.width+2,tag+" horizontal overflow "+g.scrollWidth);
 if(device.orientation!=="portrait")assert.ok(g.footer.bottom<=device.height+2,tag+" footer clipped "+g.footer.bottom);
 for(let i=0;i<g.rects.length;i++)for(let j=i+1;j<g.rects.length;j++)assert.ok(!overlap(g.rects[i][1],g.rects[j][1]),tag+" overlapping cards "+g.rects[i][0]+" "+g.rects[j][0]);
 assert.ok(g.dayClips===0,tag+" clipped calendar dates: "+g.dayClips+" grid="+JSON.stringify(g.grid));
 assert.equal(g.forecastPoints,"12",tag+" hourly provider data");
 assert.ok(within(g.clock,g.clockCard),tag+" clock overflow");assert.equal(await page.locator("#horizonSeconds").count(),0,tag+" no duplicated seconds number");
 assert.ok(within(g.temp,g.weather),tag+" weather temp outside card");assert.ok(within(g.feel,g.weather),tag+" feels outside card");
 assert.ok(!overlap(g.art,g.temp),tag+" weather art/temp overlap");
 assert.ok(!overlap(g.temp,g.condition),tag+" weather condition/temp overlap");
 assert.ok(g.gear.width>0&&within(g.gear,g.footer,4),tag+" gear inaccessible");
 if(device.kind==="tablet"||device.kind==="phone"){assert.equal(g.legacyEffects,"none",tag+" extra ambient layer");assert.ok(!g.backdropFilter||g.backdropFilter==="none",tag+" expensive blur");}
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
const profiles=["desktop-full-hd","ipad-mini-2-landscape-ios12","ipad-mini-2-portrait-ios12","iphone-14-landscape","iphone-14-portrait","android-tv-720p","android-tv-4k"].map(n=>devices.find(d=>d.name===n));
const palettes=["cyan","violet","emerald","coral","sand","mono","burgundy","turquoise","orchid","olive","copper"];
function color(c){if(/^#[0-9a-f]{6}$/i.test(c))return [1,3,5].map(i=>parseInt(c.slice(i,i+2),16));const m=c.match(/\d+(?:\.\d+)?/g);return m&&m.slice(0,3).map(Number)}
function luminance(c){return c.map(n=>{const x=n/255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0)}
function ratio(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
async function themeSnapshot(page){
 return page.evaluate(()=>{
  const root=document.documentElement,sel=id=>document.getElementById(id),css=(id,p)=>getComputedStyle(sel(id))[p],rect=el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}};
  const cards=Array.from(document.querySelector(".dashboard").children).filter(x=>x.classList.contains("card")&&getComputedStyle(x).display!=="none"&&x.getClientRects().length>0);
  const grid=sel("weekGrid"),holiday=sel("holidayNext"),list=sel("holidayList"),first=list.querySelector(".holiday-item");
  return {layout:root.dataset.dashboardLayout,theme:root.dataset.theme,palette:root.dataset.palette,tone:root.dataset.heroTone,
   accent:getComputedStyle(root).getPropertyValue("--hz-accent").trim(),nativeAccent:getComputedStyle(root).getPropertyValue("--accent").trim(),
   surfaceStart:getComputedStyle(root).getPropertyValue("--hz-surface-start").trim(),
   surfaceEnd:getComputedStyle(root).getPropertyValue("--hz-surface-end").trim(),
   surfaceTile:getComputedStyle(root).getPropertyValue("--hz-surface-tile").trim(),
   calendarBg:getComputedStyle(document.querySelector(".card-calendar")).backgroundImage,
   financeBg:css("financeCard","backgroundImage"),fuelBg:css("fuelCard","backgroundImage"),
   calendarInk:getComputedStyle(document.querySelector(".card-calendar")).color,rateInk:css("usdRate","color"),outerBg:getComputedStyle(document.querySelector(".horizon-backdrop")).backgroundImage,
   sky:getComputedStyle(document.querySelector(".hz-sky-top")).stopColor,
   bar:css("clockSecBar","backgroundColor"),
   clockInk:css("clockHM","color"),tempInk:css("weatherTempMain","color"),buttonBg:css("horizonPanel","backgroundColor"),buttonInk:css("horizonPanel","color"),
   tvBg:css("horizonTV","backgroundColor"),tvInk:css("horizonTV","color"),
   bg:getComputedStyle(document.body).backgroundColor,cardBg:css("financeCard","backgroundColor"),
   textPicker:sel("gsTextColor").value,bgPicker:sel("gsBgColor").value,mainInk:getComputedStyle(root).getPropertyValue("--text-main").trim(),
   font:getComputedStyle(document.body).fontFamily,clockFont:parseFloat(css("clockHM","fontSize")),rateFont:parseFloat(getComputedStyle(document.querySelector("#financeCard .rate-main")).fontSize),
   photo:document.body.classList.contains("has-custom-photo"),bgImage:getComputedStyle(document.body).backgroundImage,skyVisible:getComputedStyle(document.querySelector(".horizon-sky")).display!=="none",heroBg:getComputedStyle(document.querySelector(".horizon-backdrop")).backgroundColor,
   cards:cards.map(c=>[c.id||c.className,rect(c)]),scrollWidth:root.scrollWidth,width:innerWidth,height:innerHeight,footer:rect(document.querySelector(".ticker-card")),clock:rect(sel("clockHM")),clockCard:rect(sel("card-clock")),temp:rect(sel("weatherTempMain")),weather:rect(sel("weatherCard")),
   dayClips:Array.from(grid.querySelectorAll(".day-cell .day-num")).filter(n=>{const a=rect(n),b=rect(n.parentElement);return a.top<b.top-1||a.bottom>b.bottom+1||a.left<b.left-1||a.right>b.right+1}).length,
   headerVisible:sel("horizonHeader").getClientRects().length>0,firstRow:first?rect(first):null,holidayList:rect(list),holidayBox:rect(holiday),holidayOverflow:getComputedStyle(list).overflowY,
   graphPoints:sel("horizonHourlyModalSummary").getAttribute("data-horizon-points")
  };
 });
}
function assertTheme(g,d,layout,theme,palette,tag){
 assert.equal(g.layout,layout,tag+" design");assert.equal(g.theme,theme,tag+" theme");assert.equal(g.palette,palette,tag+" palette");
 assert.ok(g.scrollWidth<=d.width+2,tag+" horizontal overflow: "+g.scrollWidth);
 if(d.orientation!=="portrait")assert.ok(g.footer.bottom<=d.height+3,tag+" footer outside display");
 for(let i=0;i<g.cards.length;i++)for(let j=i+1;j<g.cards.length;j++)assert.ok(!overlap(g.cards[i][1],g.cards[j][1]),tag+" overlapping cards "+g.cards[i][0]+"/"+g.cards[j][0]);
 assert.ok(within(g.clock,g.clockCard,4),tag+" clock outside card");assert.ok(within(g.temp,g.weather,4),tag+" temperature outside card");
 assert.equal(g.graphPoints,"12",tag+" data integration");
 if(layout==="horizon"){
   assert.equal(g.tone,theme,tag+" hero tone");
   assert.equal(g.calendarBg,g.financeBg,tag+" common calendar and rates surface");assert.equal(g.financeBg,g.fuelBg,tag+" common rates and fuel surface");
   assert.equal(g.calendarInk,g.rateInk,tag+" common widget text ink");assert.equal(g.clockInk,g.rateInk,tag+" common hero and lower text ink");
   for(const p of ["surfaceStart","surfaceEnd","surfaceTile"])assert.ok(ratio(color(g[p]),color(g.rateInk))>=4.35,tag+" surface text contrast "+p);
   if(d.orientation!=="portrait"&&d.width>d.height)assert.match(g.outerBg,/linear-gradient/,tag+" common atmospheric frame");
   assert.equal(g.clockInk,g.tempInk,tag+" hero colors not coordinated");assert.ok(g.sky!==null&&g.bar!==null,tag+" hero palette missing");
   const bg=color(d.kind==="tv"?g.tvBg:g.buttonBg),ink=color(d.kind==="tv"?g.tvInk:g.buttonInk);
   assert.ok(bg&&ink&&ratio(bg,ink)>=4.35,tag+" mode text contrast "+(bg&&ink&&ratio(bg,ink)));
   assert.equal(g.dayClips,0,tag+" clipped calendar dates");
   if(g.firstRow&&g.holidayList.height>0&&d.height>=601&&d.orientation!=="portrait"){
     assert.ok(g.firstRow.height<=g.holidayList.height+2,tag+" first holiday row clipped "+JSON.stringify([g.firstRow,g.holidayList]));
     assert.ok(g.holidayList.bottom<=g.holidayBox.bottom+2,tag+" holiday list outside calendar container");
   }
 }
}
// Reload the actual settings UI, including a low-load iPad and a reversible
// system Reduce Motion preference. API fixtures keep the auto weather check deterministic.
async function checkAnimationPreferences(browser,base){
 for(const device of [devices.find(d=>d.name==="desktop-full-hd"),devices.find(d=>d.name==="ipad-mini-2-landscape-ios12")]){
  const compact=device.kind==="tablet";
  const context=await browser.newContext({viewport:{width:device.width,height:device.height},deviceScaleFactor:1,hasTouch:compact,isMobile:compact,userAgent:device.ua,serviceWorkers:"block",reducedMotion:"no-preference"});
  const page=await context.newPage(),errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  try{
   await setup(page,base);
   let fixtureCode=3,fixtureDay=1;
   await page.route("https://api.open-meteo.com/v1/forecast**",route=>{const f=weatherFixture();f.current.weather_code=fixtureCode;f.current.is_day=fixtureDay;return route.fulfill({status:200,json:f});});
   await page.addInitScript(layout=>{if(!localStorage.getItem("meteoBentoSettings")){localStorage.setItem("meteoBentoSettings",JSON.stringify({dashboardLayout:layout,lang:"en",news:false,facts:false}));localStorage.setItem("meteoWeatherAnimationMode","rain");}},compact?"classic":"horizon");
   const weather=page.locator("#weatherModeSelect"),oled=page.locator("#toggleOledBtn");
   // OLED shifting intentionally moves the gear slightly; click without waiting for animation stability.
   const open=async()=>{await page.locator("#globalSettingsBtn").click({force:true});await page.locator("#globalSettings").waitFor({state:"visible"});await settingsControl(page,"#weatherModeSelect");};
   const reload=async()=>{await page.reload({waitUntil:"domcontentloaded"});await page.waitForFunction(()=>document.getElementById("horizonHourlyModalSummary").getAttribute("data-horizon-points")==="12");};
   const snapshot=()=>page.evaluate(()=>({weather:document.getElementById("weatherModeSelect").value,mode:Array.from(document.body.classList).filter(x=>/^weather-(clear|night|partly|clouds|fog|rain|snow|storm|none)$/.test(x)),oled:document.getElementById("toggleOledBtn").getAttribute("aria-pressed"),disabled:document.getElementById("toggleOledBtn").disabled,fxOff:document.body.classList.contains("weather-effects-off"),art:document.getElementById("weatherEmoji").getAttribute("data-weather-art"),particles:document.querySelectorAll("#weatherLayer .particle").length,transform:getComputedStyle(document.querySelector(".dashboard")).transform,animation:document.querySelector(".dashboard").style.animationName}));
   const verify=async(mode,effective,disabled=false,weatherClass="clouds")=>{
    const actual=await snapshot();
    assert.equal(actual.weather,mode,device.name+" chosen weather mode");
    assert.equal(actual.fxOff,compact||mode==="none"||disabled,device.name+" actual effect enablement");
    assert.equal(actual.transform,"none",device.name+" integer OLED movement");
    assert.equal(actual.art,weatherClass,device.name+" real weather artwork");
    if(actual.fxOff)assert.equal(actual.particles,0,device.name+" no particles with effects disabled");
    assert.deepEqual(actual.mode,["weather-"+weatherClass],device.name+" active weather mode");
    assert.equal(actual.oled,String(effective),device.name+" OLED control");
    assert.equal(actual.disabled,disabled,device.name+" OLED reduced motion lock");
    assert.equal(actual.animation,effective?"oledShift":"none",device.name+" active OLED animation");
   };
   await page.goto(base,{waitUntil:"domcontentloaded"});
   await page.waitForFunction(()=>document.getElementById("horizonHourlyModalSummary").getAttribute("data-horizon-points")==="12");
   // Unsaved defaults must stay automatic weather and no OLED shifting on a small iPad.
   await verify("auto",!compact);
   assert.deepEqual(await weather.locator("option").evaluateAll(options=>options.map(o=>o.value)),["auto","none"]);
   await open();await weather.selectOption("none");await oled.click();
   await verify("none",compact,false,"clouds");
   await page.locator("#closeGlobalSettings").click();
   fixtureCode=73;await page.locator("#refreshNowBtn").click({force:true});await page.waitForFunction(()=>document.body.classList.contains("weather-snow"));await verify("none",compact,false,"snow");
   await reload();await open();await verify("none",compact,false,"snow");
   await page.emulateMedia({reducedMotion:"reduce"});
   await page.waitForFunction(()=>document.getElementById("toggleOledBtn").disabled);
   await verify("none",false,true,"snow");
   await reload();await open();await verify("none",false,true,"snow");
   await page.emulateMedia({reducedMotion:"no-preference"});
   await page.waitForFunction(()=>!document.getElementById("toggleOledBtn").disabled);
   await verify("none",compact,false,"snow");
   // Explicit auto and reversed OLED state must overwrite the prior choices.
   await weather.selectOption("auto");await oled.click();await verify("auto",!compact,false,"snow");
   await reload();await open();await verify("auto",!compact,false,"snow");
   await page.locator("#closeGlobalSettings").click();
   for(const [code,day,expected] of [[0,1,"clear"],[0,0,"night"],[45,1,"fog"],[61,1,"rain"],[95,1,"storm"],[3,1,"clouds"]]){
    fixtureCode=code;fixtureDay=day;await page.locator("#refreshNowBtn").click({force:true});
    await page.waitForFunction(expected=>document.body.classList.contains("weather-"+expected),expected);
    await verify("auto",!compact,false,expected);
   }
   assert.deepEqual(errors,[],device.name+" page errors");
   console.log("PASS ANIMATION PREFERENCES",device.name,"automatic/off weather and OLED choice survive reload and Reduce Motion");
  }finally{await context.close();}
 }
}
async function verifyPaletteReload(browser,base){
 for(const [name,layout] of [["desktop-full-hd","horizon"],["desktop-full-hd","classic"],["ipad-mini-2-landscape-ios12","horizon"]]){
  const d=devices.find(x=>x.name===name),context=await browser.newContext({viewport:{width:d.width,height:d.height},userAgent:d.ua,hasTouch:d.kind==="tablet",isMobile:d.kind==="tablet",serviceWorkers:"block",reducedMotion:"reduce"}),page=await context.newPage();await setup(page,base);
  await page.addInitScript(layout=>{if(!localStorage.getItem("meteoBentoSettings"))localStorage.setItem("meteoBentoSettings",JSON.stringify({dashboardLayout:layout,marketView:"fuel",lang:"uk",theme:"dark",palette:"burgundy",news:false,facts:false}));},layout);
  try{
   await page.goto(base,{waitUntil:"load"});const fresh=await themeSnapshot(page);assert.equal(fresh.accent,fresh.nativeAccent,name+"/"+layout+" first-load palette");
   for(const theme of ["dark","light"])for(const palette of palettes){
    await page.locator("#globalSettingsBtn").click();await (await settingsControl(page,"#gsTheme")).selectOption(theme);await (await settingsControl(page,"#gsPalette")).selectOption(palette);await page.locator("#closeGlobalSettings").click();
    const before=await themeSnapshot(page);await page.reload({waitUntil:"load"});const after=await themeSnapshot(page),tag=name+"/"+layout+"/"+theme+"/"+palette;
    assert.equal(after.palette,palette,tag+" persisted palette");assert.equal(after.accent,after.nativeAccent,tag+" native vs hero accent");
    for(const k of ["accent","surfaceStart","surfaceEnd","surfaceTile","sky","bar","clockInk","tempInk","bg","textPicker","bgPicker"])assert.equal(after[k],before[k],tag+" reload "+k);
   }
   await page.locator("#globalSettingsBtn").click();await (await settingsControl(page,"#gsTheme")).selectOption("dark");await (await settingsControl(page,"#gsPalette")).selectOption("cyan");
   const setColor=async(id,value)=>(await settingsControl(page,id)).evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event("input",{bubbles:true}));},value);
   if(layout==="horizon"){
    await (await settingsControl(page,"#gsTheme")).selectOption("light");await setColor("#gsBgColor","#1d0f19");let auto=await themeSnapshot(page);assert.ok(ratio(color(auto.clockInk),color(auto.bg))>=4.5,name+" automatic custom background contrast");
    await page.locator("#closeGlobalSettings").click();await page.reload({waitUntil:"load"});auto=await themeSnapshot(page);assert.ok(ratio(color(auto.clockInk),color(auto.bg))>=4.5,name+" automatic contrast after reload");
    await page.locator("#globalSettingsBtn").click();await (await settingsControl(page,"#gsTheme")).selectOption("dark");
   }
   await setColor("#gsBgColor","#1d0f19");await setColor("#gsTextColor","#f6e7c0");await page.locator("#closeGlobalSettings").click();let before=await themeSnapshot(page);await page.reload({waitUntil:"load"});let after=await themeSnapshot(page);
   assert.equal(after.bg,"rgb(29, 15, 25)");assert.equal(after.textPicker,"#f6e7c0");assert.ok(ratio(color(after.clockInk),color(after.surfaceEnd))>=4.5,name+" custom surface contrast");assert.ok(Math.hypot(...color(after.surfaceEnd).map((v,i)=>v-color("#1d0f19")[i]))<22,name+" custom surface should stay near the chosen background hue");for(const k of ["surfaceStart","surfaceEnd","surfaceTile","sky","bar","clockInk","tempInk","bg","textPicker","bgPicker"])assert.equal(after[k],before[k],name+" custom colors reload "+k);
   await page.locator("#globalSettingsBtn").click();await (await settingsControl(page,"#gsCustomBgFile")).setInputFiles({name:"theme-test.png",mimeType:"image/png",buffer:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aK1sAAAAASUVORK5CYII=","base64")});
   await page.waitForFunction(()=>document.body.classList.contains("has-custom-photo"));await page.locator("#closeGlobalSettings").click();before=await themeSnapshot(page);await page.reload({waitUntil:"load"});after=await themeSnapshot(page);assert.ok(after.photo&&after.bgImage.includes("data:image"),name+" saved photo reload");assert.equal(after.bgImage,before.bgImage);assert.equal(after.accent,after.nativeAccent);console.log("PASS PALETTE COLD RELOAD",name,layout,"22 presets + custom colors and photo");
  }finally{await context.close()}
 }
}
(async()=>{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const base="http://127.0.0.1:"+server.address().port+"/";
 const browser=await chromium.launch({headless:true});let checks=0;const failures=[];
 try{
 for(const device of profiles)for(const layout of ["classic","horizon"]){
  const context=await browser.newContext({viewport:{width:device.width,height:device.height},deviceScaleFactor:1,hasTouch:device.kind==="tablet"||device.kind==="phone",isMobile:device.kind==="tablet"||device.kind==="phone",userAgent:device.ua,serviceWorkers:"block",reducedMotion:"reduce"});
  const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.addInitScript(mode=>{if(!localStorage.getItem("meteoBentoSettings"))localStorage.setItem("meteoBentoSettings",JSON.stringify({dashboardLayout:mode,marketView:"rates",lang:"uk",theme:"dark",palette:"cyan",news:false,facts:false}));},layout);
  await setup(page,base);
  try{
   await page.goto(base+(device.query||""),{waitUntil:"domcontentloaded"});await page.waitForFunction(()=>document.getElementById("horizonHourlyModalSummary").getAttribute("data-horizon-points")==="12");
   await page.locator("#globalSettingsBtn").click();
   const signatures={dark:new Set(),light:new Set()};
   for(const theme of ["dark","light"]){
    await (await settingsControl(page,"#gsTheme")).selectOption(theme);
    for(const palette of palettes){
      const tag=device.name+"/"+layout+"/"+theme+"/"+palette;
      try{
       await (await settingsControl(page,"#gsPalette")).selectOption(palette);const g=await themeSnapshot(page);
       assertTheme(g,device,layout,theme,palette,tag);
       signatures[theme].add(g.sky+"|"+g.bar+"|"+g.accent+"|"+g.surfaceEnd);
       assert.equal(g.textPicker.toLowerCase(),g.mainInk.toLowerCase(),tag+" color picker should show applied preset");
       checks++;
      }catch(e){failures.push(tag+": "+e.message);console.error(failures.at(-1));}
    }
    if(layout==="horizon")assert.equal(signatures[theme].size,palettes.length,device.name+" each palette should have its own hero identity in "+theme);
   }
   // Test actual controls and custom colors, photo, font, text-scale, reset, language, market on both layouts.
   await (await settingsControl(page,"#gsTheme")).selectOption("dark");await (await settingsControl(page,"#gsPalette")).selectOption("emerald");
   const setColor=async(id,value)=>(await settingsControl(page,id)).evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event("input",{bubbles:true}));},value);
   await setColor("#gsTextColor","#f6e7c0");await setColor("#gsBgColor","#12253a");
   let g=await themeSnapshot(page);assert.equal(g.textPicker,"#f6e7c0");assert.equal(g.bgPicker,"#12253a");assert.equal(g.bg,"rgb(18, 37, 58)");
   if(layout==="horizon"){assert.equal(g.clockInk,"rgb(246, 231, 192)");assert.equal(g.tempInk,g.clockInk);assert.equal(g.skyVisible,false);assert.equal(g.heroBg,"rgb(18, 37, 58)")}
   // A tiny real PNG is sufficient to exercise the file upload/resizing/persistence code.
   await (await settingsControl(page,"#gsCustomBgFile")).setInputFiles({name:"theme-test.png",mimeType:"image/png",buffer:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aK1sAAAAASUVORK5CYII=","base64")});
   await page.waitForFunction(()=>document.body.classList.contains("has-custom-photo"));
   g=await themeSnapshot(page);assert.ok(g.bgImage.includes("data:image/jpeg"),"custom photo was not stored");
   if(layout==="horizon")assert.ok(!g.skyVisible,"photo should not be hidden by the stock skyline");
   await (await settingsControl(page,"#gsResetAppearance")).click();g=await themeSnapshot(page);assert.ok(!g.photo&&!g.bgImage.includes("data:image"),"reset must remove selected photo and custom colors");assert.notEqual(g.textPicker,"#f6e7c0");
   await (await settingsControl(page,"#gsFont")).selectOption("Georgia, serif");assert.match((await themeSnapshot(page)).font,/Georgia/);
   await (await settingsControl(page,"#gsFont")).selectOption("system");
   const range=await settingsControl(page,"#gsScale");await range.evaluate(el=>{el.value="0.85";el.dispatchEvent(new Event("input",{bubbles:true}));});const small=await themeSnapshot(page);
   await range.evaluate(el=>{el.value="1.25";el.dispatchEvent(new Event("input",{bubbles:true}));});const big=await themeSnapshot(page);
   if(layout==="horizon"){assert.ok(big.clockFont>=small.clockFont,"scale should not make clock smaller");assert.ok(big.rateFont>=small.rateFont,"scale should not shrink rates");assertTheme(big,device,layout,"dark","emerald",device.name+" maximum scale");}
   await range.evaluate(el=>{el.value="1";el.dispatchEvent(new Event("input",{bubbles:true}));});
   if(device.kind!=="tv"){await (await settingsControl(page,"#gsMarketView")).selectOption("fuel");assert.ok(await page.locator("#fuelCard").isVisible()&&!await page.locator("#financeCard").isVisible());await (await settingsControl(page,"#gsMarketView")).selectOption("rates");}
   await (await settingsControl(page,"#gsLang")).selectOption("en");assert.equal(await page.evaluate(()=>document.documentElement.lang),"en");
   await (await settingsControl(page,"#gsLang")).selectOption("ru");assert.equal(await page.evaluate(()=>document.documentElement.lang),"ru");
   await (await settingsControl(page,"#gsLang")).selectOption("uk");
   await page.locator("#closeGlobalSettings").click();
   await page.screenshot({path:path.join(screenshotDir,"theme-"+device.name+"-"+layout+"-forest.png"),fullPage:true});
   assert.equal(errors.length,0,errors.join("\n"));
   console.log("PASS THEMES",device.name,layout,"22 presets + custom colors, photo, reset, font, scale, languages, markets");
  }catch(e){failures.push(device.name+"/"+layout+": "+e.message);console.error(failures.at(-1));}
  finally{await context.close();}
 }
 await checkAnimationPreferences(browser,base);
 await verifyPaletteReload(browser,base);
 }finally{await browser.close();await new Promise(r=>server.close(r));}
 assert.equal(failures.length,0,failures.join("\n"));console.log("Theme preset checks passed:",checks);
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
