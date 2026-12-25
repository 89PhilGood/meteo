const assert=require("node:assert/strict");
const fs=require("node:fs"),http=require("node:http"),path=require("node:path");
const {chromium}=require("playwright");
const {settingsControl}=require("./settings-test-utils");
const root=process.cwd(),shots=path.join(root,"kyiv-scene-previews");
fs.mkdirSync(shots,{recursive:true});
const files=fs.readdirSync(path.join(root,"assets/kyiv-scenes")).filter(x=>x.endsWith(".jpg"));
assert.equal(files.length,22);
for(const f of files)assert.ok(fs.statSync(path.join(root,"assets/kyiv-scenes",f)).size<=170000,f+" image is too heavy");
const mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".jpg":"image/jpeg",".json":"application/json",".png":"image/png",".svg":"image/svg+xml",".webmanifest":"application/manifest+json"};
const server=http.createServer((req,res)=>{
 const rel=new URL(req.url,"http://127.0.0.1").pathname;
 const local=path.resolve(root,rel==="/"?"index.html":rel.slice(1));
 if(rel==="/fuel-prices.json"){res.writeHead(200,{"Content-Type":"application/json"});return res.end(JSON.stringify({updated_utc:new Date().toISOString(),prices:[{network:"OKKO",fuel:"a95",avg_uah:55,date:new Date().toISOString().slice(0,10)}]}));}
 if(!local.startsWith(root+path.sep)||!fs.existsSync(local)||!fs.statSync(local).isFile()){res.writeHead(404);return res.end();}
 res.writeHead(200,{"Content-Type":mime[path.extname(local)]||"application/octet-stream","Cache-Control":"no-store"});fs.createReadStream(local).pipe(res);
});
const legacy={name:"ipad-mini2-ios12",width:1024,height:768,ua:"Mozilla/5.0 (iPad; CPU OS 12_5_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1.2 Mobile/15E148 Safari/604.1",touch:true};
const desktop={name:"desktop-1916x919",width:1916,height:919};
const iphone={name:"iphone-landscape",width:956,height:440,ua:"Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile Safari/604.1",touch:true};
const tv={name:"tv-4k",width:3840,height:2160,ua:"Mozilla/5.0 (Linux; Android 14; Google TV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",query:"?tv=1"};
const additionalProfiles=[
 {...iphone,name:"iphone17-portrait",width:440,height:956},
 {...iphone,name:"iphone14-portrait",width:390,height:844},
 {...iphone,name:"iphone14-landscape",width:844,height:390},
 {...legacy,name:"ipad-mini2-portrait",width:768,height:1024},
 {...desktop,name:"laptop-1366x625",width:1366,height:625},
 {...tv,name:"tv-720p",width:1280,height:720}
];
const cases=[
 ["2026-12-25T08:15",1,0,"winter-morning"],["2026-12-25T13:15",1,0,"winter-day"],["2027-01-05T20:15",0,0,"winter-night"],
 ["2026-12-25T13:15",1,73,"winter-snowday"],["2026-12-25T20:15",0,71,"winter-snownight"],
 ["2027-03-01T13:15",1,45,"spring-day"],["2027-05-30T22:15",0,61,"spring-night"],
 ["2027-06-01T13:15",1,0,"summer-day"],["2027-08-31T23:15",0,0,"summer-night"],
 ["2027-09-01T13:15",1,3,"autumn-day"],["2027-11-30T20:15",0,3,"autumn-night"]
];
function fixture(c){
 const [time,day,code]=c,date=time.slice(0,10);
 const dates=Array.from({length:5},(_,i)=>new Date(Date.parse(date+"T00:00:00Z")+i*86400000).toISOString().slice(0,10));
 const hourly=Array.from({length:48},(_,i)=>new Date(Date.parse(date+"T00:00:00Z")+i*3600000).toISOString().slice(0,16));
 return {current:{time,is_day:day,temperature_2m:code===71||code===73?-1:6,apparent_temperature:code===71||code===73?-3:4,weather_code:code,relative_humidity_2m:68,wind_speed_10m:9,wind_direction_10m:45,pressure_msl:1013,precipitation:code>=51?1:0},daily:{time:dates,sunrise:dates.map(d=>d+"T07:45"),sunset:dates.map(d=>d+"T15:55"),weather_code:[code,3,61,73,1],temperature_2m_max:[8,6,5,2,4],temperature_2m_min:[-2,-1,0,-3,-1]},hourly:{time:hourly,temperature_2m:hourly.map((_,i)=>Math.round(2+3*Math.sin(i/24*2*Math.PI))),apparent_temperature:hourly.map(()=>1),precipitation_probability:hourly.map(()=>20),weather_code:hourly.map(()=>code)}};
}
async function checkForecast(page) {
 await page.waitForFunction(()=>document.querySelectorAll("#dhWeatherForecast .dh-wf-day").length===5);
 const f=await page.evaluate(()=>{
   const host=document.getElementById("dhWeatherForecast"), bounds=host.getBoundingClientRect(),items=Array.from(host.querySelectorAll(".dh-wf-day")), boxes=items.map(e=>e.getBoundingClientRect());
   const visible=boxes.every((b,i)=>b.width>8&&b.height>8&&b.left>=bounds.left-2&&b.right<=bounds.right+2&&b.top>=bounds.top-2&&b.bottom<=bounds.bottom+2&&(i===0||b.left>=boxes[i-1].right-2));
   const solar=["sunriseText","sunsetText"].map(id=>{const e=document.getElementById(id),b=e.getBoundingClientRect();return {text:e.textContent,w:b.width,h:b.height}});
   const snow=host.querySelector(".dh-wf-snow"),rain=host.querySelector(".dh-wf-rain"),mainSnow=document.querySelector("#weatherEmoji .dh-snow"),low=host.querySelector("strong small"),high=host.querySelector("strong");
   return {visible,solar,badgeCount:document.querySelectorAll(".kyiv-photo-caption").length,weatherGlyphs:{snow:!!snow&&snow.querySelector("path").getAttribute("d"),rain:!!rain&&rain.querySelector("path").getAttribute("d"),snowStroke:snow&&getComputedStyle(snow).stroke,rainStroke:rain&&getComputedStyle(rain).stroke,lowWeight:low&&getComputedStyle(low).fontWeight,lowColor:low&&getComputedStyle(low).color,highColor:high&&getComputedStyle(high).color,lowSize:low&&parseFloat(getComputedStyle(low).fontSize),highSize:high&&parseFloat(getComputedStyle(high).fontSize),textFit:items.every(item=>{const strong=item.querySelector("strong");return strong&&strong.scrollWidth<=strong.clientWidth+2}),mainSnow:mainSnow&&mainSnow.querySelector("path").getAttribute("d"),theme:document.documentElement.dataset.heroTone}};
 });assert.ok(f.visible,"Five forecast cells must be visible and nonoverlapping");assert.equal(f.solar[0].text,"07:45");assert.equal(f.solar[1].text,"15:55");assert.ok(f.solar.every(e=>e.w>0&&e.h>0),"Solar labels must be visible");assert.equal(f.badgeCount,0,"No visible illustration badge on dashboard");assert.ok(f.weatherGlyphs.snow&&f.weatherGlyphs.rain&&f.weatherGlyphs.snow!==f.weatherGlyphs.rain,"snow and rain should have visibly distinct paths");assert.ok(f.weatherGlyphs.snow.includes("M8 32l10 6"),"forecast snowflake has crossed arms, not rain dashes");assert.ok(Number(f.weatherGlyphs.lowWeight)>=600,"forecast low temperature is readable");assert.equal(f.weatherGlyphs.lowColor,f.weatherGlyphs.highColor,"forecast low temperature uses high-contrast ink");assert.ok(f.weatherGlyphs.lowSize>=.8*f.weatherGlyphs.highSize&&f.weatherGlyphs.textFit,"forecast lows scale with highs, including 4K, without truncation");if(f.weatherGlyphs.theme==="light"){assert.equal(f.weatherGlyphs.snowStroke,"rgb(20, 86, 121)");assert.equal(f.weatherGlyphs.rainStroke,"rgb(20, 86, 121)")}if(f.weatherGlyphs.mainSnow)assert.ok(f.weatherGlyphs.mainSnow.includes("M47 99l14 8"),"main snowfall icon uses crossed snowflakes");
}
async function init(browser,d,base,c,opts={}){
 const ctx=await browser.newContext({viewport:{width:d.width,height:d.height},deviceScaleFactor:1,userAgent:d.ua,hasTouch:!!d.touch,isMobile:!!d.touch,serviceWorkers:opts.sw?"allow":"block",reducedMotion:opts.normalMotion?"no-preference":"reduce"});
 const page=await ctx.newPage(),state={weather:c,weatherRequests:0,images:[],fail:false,imageFail:!!opts.imageFail,delayWeather:0,weatherOverride:opts.weatherOverride||null};
 page.on("request",r=>{if(/\/assets\/kyiv-scenes\/.+\.jpg/.test(r.url()))state.images.push(r.url())});
 await ctx.route("**/*",async r=>{
  const u=r.request().url();
  if(u.startsWith(base)){if(state.imageFail&&u.includes("/assets/kyiv-scenes/"))return r.fulfill({status:404,body:"fixture image unavailable"});return r.continue();}
  if(u.startsWith("https://api.open-meteo.com/v1/forecast")){state.weatherRequests++;if(state.delayWeather)await new Promise(resolve=>setTimeout(resolve,state.delayWeather));return state.fail?r.fulfill({status:500,body:"fixture no forecast"}):r.fulfill({status:200,json:state.weatherOverride?state.weatherOverride(fixture(state.weather)):fixture(state.weather)});}
  if(u.startsWith("https://geocoding-api.open-meteo.com/v1/search")){
   const q=new URL(u).searchParams.get("name");
   const city=/львів|lviv/i.test(q)?{name:"Львів",latitude:49.84,longitude:24.03}:{name:"Київ",latitude:50.45,longitude:30.52};
   return r.fulfill({status:200,json:{results:[{...city,timezone:"Europe/Kyiv",country:"Україна"}]}});
  }
  if(u.startsWith("https://bank.gov.ua/NBUStatService"))return r.fulfill({status:200,json:[{cc:"USD",rate:42.1,exchangedate:new Date().toLocaleDateString("uk-UA"),txt:"USD"},{cc:"EUR",rate:49.25,exchangedate:new Date().toLocaleDateString("uk-UA"),txt:"EUR"}]});
  return r.abort();
 });
 await page.addInitScript(({city,theme})=>{if(!localStorage.getItem("meteoBentoSettings"))localStorage.setItem("meteoBentoSettings",JSON.stringify({dashboardLayout:"horizon",marketView:"rates",lang:"uk",theme,palette:"cyan",news:false,facts:false}));if(city)localStorage.setItem("meteoWeatherLocation",JSON.stringify({name:city,latitude:49.84,longitude:24.03,timezone:"Europe/Kyiv",country:"Україна"}));},{city:opts.city,theme:opts.theme||"dark"});
 await page.goto(base+(d.query||""),{waitUntil:"domcontentloaded"});
 return {ctx,page,state};
}
async function expectScene(page,scene,size){
 await page.waitForFunction(scene=>document.querySelector(".horizon-backdrop").getAttribute("data-kyiv-scene")===scene,scene,{timeout:15000});
 const s=await page.evaluate(()=>{const img=document.getElementById("kyivSceneImage"),box=img.getBoundingClientRect(),backdrop=img.closest(".horizon-backdrop").getBoundingClientRect(),cs=getComputedStyle(img);return{src:img.getAttribute("src"),width:img.naturalWidth,complete:img.complete,count:document.querySelectorAll(".kyiv-photo-layer img").length,profile:document.documentElement.dataset.performanceProfile,description:document.getElementById("weatherCard").getAttribute("aria-describedby"),badgeCount:document.querySelectorAll(".kyiv-photo-caption").length,disclosure:document.getElementById("gsKyivSceneNote").textContent,animation:cs.animationName,transition:cs.transitionDuration,geometry:box.width>0&&box.height>0&&box.left>=backdrop.left-1&&box.right<=backdrop.right+1&&box.bottom<=backdrop.bottom+1}});
 assert.equal(s.src,"assets/kyiv-scenes/"+scene+"-"+size+".jpg");assert.ok(s.complete&&s.geometry);assert.equal(s.count,1);assert.equal(s.width,size==="compact"?1024:1600);assert.equal(s.animation,"none");assert.equal(s.transition,"0s");assert.equal(s.badgeCount,0);assert.equal(s.description,"gsKyivSceneNote");assert.ok(s.disclosure.includes("згенеровані ілюстрації"));return s;
}
async function noScene(page){await page.waitForFunction(()=>!document.querySelector(".horizon-backdrop").classList.contains("kyiv-photo-active"),null,{timeout:15000});assert.equal(await page.locator(".kyiv-photo-layer img[src]").count(),0);assert.notEqual(await page.locator("#weatherCard").getAttribute("aria-describedby"),"gsKyivSceneNote");}
async function verifyHourlyDetails(browser,base){
 const local=["2026-12-25T22:15",0,71,"winter-snownight"];
 const provider=data=>{
   data.hourly.is_day=data.hourly.time.map(t=>Number(t.slice(11,13))>=8&&Number(t.slice(11,13))<16?1:0);
   data.hourly.temperature_2m.splice(23,4,0,-1,3,null);
   data.hourly.weather_code.splice(23,4,0,73,61,null);
   return data;
 };
 for(const d of [legacy,{...legacy,name:"ipad-mini2-portrait",width:768,height:1024},{...iphone,name:"iphone14-landscape",width:844,height:390},{...iphone,name:"iphone17-portrait",width:440,height:956},{...tv,name:"tv-720p",width:1280,height:720},{...tv,name:"tv1080",width:1920,height:1080},tv,desktop]){
   const {ctx,page,state}=await init(browser,d,base,local,{theme:d.width===440?"light":"dark",weatherOverride:provider});
   const errors=[];page.on("pageerror",e=>errors.push(e.message));
   try{
     await expectScene(page,local[3],d.width<=1200?"compact":"wide");
     if(d.query){await page.locator("#weatherCard").focus();await page.keyboard.press("Enter");}
     else await page.locator("#weatherCard").click();
     await page.waitForFunction(()=>document.querySelector("#weatherDetailsModal").classList.contains("open")&&document.querySelectorAll("#dhHourlyChart .dh-hourly-cell").length===12);
     const result=await page.evaluate(()=>{
       const scroll=document.getElementById("dhHourlyScroll"),chart=document.getElementById("dhHourlyChart"),sheet=document.querySelector("#weatherDetailsModal .weather-modal-sheet"),cells=Array.from(chart.querySelectorAll(".dh-hourly-cell")),r=scroll.getBoundingClientRect(),s=sheet.getBoundingClientRect();
       return {count:document.getElementById("horizonHourlyModalSummary").dataset.horizonPoints,hours:cells.map(e=>e.dataset.hour),dates:cells.map(e=>e.querySelector(".dh-hourly-date").textContent.trim()),values:cells.map(e=>e.querySelector(".dh-hourly-temp").textContent),icons:cells.map(e=>{const icon=e.querySelector(".dh-hourly-icon");return icon.querySelector(".dh-wf-moon")?"moon":icon.querySelector(".dh-wf-snow")?"snow":icon.querySelector(".dh-wf-rain")?"rain":""}),line:chart.querySelector(".dh-hourly-stroke").getAttribute("d"),fit:r.left>=s.left&&r.right<=s.right+1,overflow:scroll.scrollWidth>scroll.clientWidth+2,scrollTop:scroll.scrollLeft,sheetFit:s.left>=0&&s.right<=window.innerWidth+1};
     });
     assert.equal(result.count,"11");assert.equal(result.hours[0],"2026-12-25T23:00");assert.equal(result.hours[1],"2026-12-26T00:00");assert.equal(result.dates[0],"25.12");assert.equal(result.dates[1],"26.12");
     assert.deepEqual(result.values.slice(0,4),["0°","-1°","+3°","—"]);assert.deepEqual(result.icons.slice(0,4),["moon","snow","rain",""]);assert.equal((result.line.match(/M/g)||[]).length,2,"missing reading splits the curve");assert.ok(result.fit&&result.sheetFit);
     await page.screenshot({path:path.join(shots,"hourly-"+d.name+".png")});
     const scroll=page.locator("#dhHourlyScroll");
     if(d.query){for(let i=0;i<5&&await page.evaluate(()=>document.activeElement.id)!=="dhHourlyScroll";i++)await page.keyboard.press("ArrowDown");assert.equal(await page.evaluate(()=>document.activeElement.id),"dhHourlyScroll");}
     else await scroll.focus();
     if(result.overflow){await page.keyboard.press("ArrowRight");await page.waitForFunction(()=>document.getElementById("dhHourlyScroll").scrollLeft>0);assert.equal(await page.evaluate(()=>document.activeElement.id),"dhHourlyScroll");await page.keyboard.press("ArrowLeft");await page.waitForFunction(()=>document.getElementById("dhHourlyScroll").scrollLeft===0);}
     if(d.touch&&result.overflow){const rect=await scroll.boundingBox(),cdp=await ctx.newCDPSession(page);const y=Math.round(Math.min(d.height-18,rect.y+rect.height*.5)),x=Math.round(rect.x+rect.width*.83);await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});for(let i=1;i<=6;i++)await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:x-i*28,y}]});await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});await page.waitForFunction(()=>document.getElementById("dhHourlyScroll").scrollLeft>0);await scroll.evaluate(e=>e.scrollLeft=0);await cdp.detach();}
     if(d.query){await page.keyboard.press("ArrowDown");assert.equal(await page.evaluate(()=>document.activeElement.id),"dailyForecast");await page.keyboard.press("ArrowUp");assert.equal(await page.evaluate(()=>document.activeElement.id),"dhHourlyScroll");}
     if(d.query){await page.keyboard.press("Escape");assert.equal(await page.evaluate(()=>document.activeElement.id),"weatherCard");}
     else await page.locator("#closeWeatherDetails").click();
     if(d===legacy){
       // A locale change reuses the existing provider data, keeping date and
       // conditions correct. A real cached payload uses city local today.
       await (await openSetting(page,"#gsLang")).selectOption("en");await closeSetting(page);
       await page.locator("#weatherCard").click();assert.match(await page.locator("#dhHourlyTitle").innerText(),/Next hours/i);assert.match(await page.locator("#dhHourlyChart .dh-hourly-cell").nth(1).getAttribute("title"),/Snow/);await page.locator("#closeWeatherDetails").click();
       await (await openSetting(page,"#gsLang")).selectOption("uk");await closeSetting(page);
       const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Kyiv",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date()),get=t=>parts.find(p=>p.type===t).value,localNow=get("year")+"-"+get("month")+"-"+get("day")+"T"+get("hour")+":"+get("minute");
       state.weatherOverride=()=>({...fixture([localNow,1,3,""]),timezone:"Europe/Kyiv"});await page.locator("#refreshNowBtn").click();await page.waitForFunction(()=>{const x=JSON.parse(localStorage.getItem("meteoWeatherCache")||"null");return x&&x.data&&x.data.timezone==="Europe/Kyiv"});
       await ctx.setOffline(true);await page.waitForFunction(()=>!document.getElementById("dhHourlyCached").hidden);await page.locator("#weatherCard").click();assert.equal(await page.locator("#dhHourlyCached").innerText(),"З кешу");assert.ok(await page.locator("#dhHourlyReady").isVisible());await page.locator("#closeWeatherDetails").click();
       state.weatherOverride=data=>{data.hourly={};return data;};await ctx.setOffline(false);const before=state.weatherRequests;await page.locator("#refreshNowBtn").click();await page.waitForFunction(()=>!document.getElementById("horizonHourlyModalSummary").hasAttribute("data-horizon-points"));assert.ok(state.weatherRequests>before);await page.locator("#weatherCard").click();assert.ok(await page.locator("#dhHourlyUnavailable").isVisible());assert.equal(await page.locator("#dhHourlyReady").isVisible(),false);
     }
     assert.deepEqual(errors,[]);
     console.log("PASS hourly detail actual provider local midnight, gap, night icon, keyboard/remote/touch",d.name);
   }finally{await ctx.close();}
 }
}
async function openSetting(page,selector){await page.locator("#globalSettingsBtn").click({force:true});return await settingsControl(page,selector)}
async function closeSetting(page){await page.locator("#closeGlobalSettings").click()}
(async()=>{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const base="http://127.0.0.1:"+server.address().port+"/",browser=await chromium.launch({headless:true});
 try{
  await verifyHourlyDetails(browser,base);
  // All month bands, winter morning/day/night, snow, actual rain/fog independent.
  for(const c of cases){const {ctx,page,state}=await init(browser,legacy,base,c);try{const s=await expectScene(page,c[3],"compact");assert.equal(s.profile,"legacy");assert.equal(state.images.length,1,c[3]+" must request only one selected compact asset");assert.ok(await page.evaluate(()=>document.body.classList.contains("weather-effects-off")));}finally{await ctx.close()}}
  console.log("PASS 11/11 scene slots on legacy iPad profile: one compact JPEG each, actual snowfall only, no animation.");
  for(const d of [desktop,iphone,tv,...additionalProfiles])for(const theme of ["dark","light"]){
   const c=cases.find(x=>x[3]==="winter-snowday"),{ctx,page,state}=await init(browser,d,base,c,{theme});
   try{await expectScene(page,c[3],d.width<=1200?"compact":"wide");assert.equal(state.images.length,1);await checkForecast(page);await page.screenshot({path:path.join(shots,d.name+"-"+theme+".png")});}
   finally{await ctx.close()}
  }
  console.log("PASS desktop/laptop, iPhone14/17 both orientations, iPad portrait, TV 720p/4K, dark/light, static one asset and no visible illustration badge.");
  const c=cases[1],{ctx,page,state}=await init(browser,legacy,base,c,{normalMotion:true});
  try{
   await expectScene(page,c[3],"compact");
   const n=state.weatherRequests,imgs=state.images.length;
   await page.locator("#refreshNowBtn").click();await page.waitForFunction(()=>document.getElementById("weatherTempMain").textContent.includes("+6"),null,{timeout:15000});
   for(let i=0;i<45&&state.weatherRequests<=n;i++)await page.waitForTimeout(100);
   assert.ok(state.weatherRequests>n,"actual refresh did not run");await expectScene(page,c[3],"compact");assert.equal(state.images.length,imgs,"no image request on unchanged scene");
   // Actual weather tint changes without downloading a different city view.
   for(const [code,mode] of [[45,"fog"],[61,"rain"],[95,"storm"],[3,"clouds"],[0,"clear"]]){
     state.weather=[c[0],c[1],code,c[3]];
     await page.locator("#refreshNowBtn").click();
     await page.waitForFunction(m=>document.querySelector(".horizon-backdrop").getAttribute("data-kyiv-weather")===m,mode,{timeout:15000});
     assert.equal(state.images.length,imgs,"same season/time keeps same photo");
     const tint=await page.evaluate(()=>{const cs=getComputedStyle(document.querySelector(".kyiv-photo-layer"),":after");return {color:cs.backgroundColor,image:cs.backgroundImage,filter:cs.filter,animation:cs.animationName}});
     assert.equal(tint.filter,"none");assert.equal(tint.animation,"none");if(mode!=="clear")assert.ok(tint.image!=="none"||tint.color!=="rgba(0, 0, 0, 0)");
   }
   console.log("PASS actual fog/rain/storm/cloud tint, no photo change or animation.");
   // Explicit animation Off must still select the actual scene.
   const weather=await openSetting(page,"#weatherModeSelect");await weather.selectOption("none");await closeSetting(page);await expectScene(page,c[3],"compact");
   assert.ok(await page.evaluate(()=>document.body.classList.contains("weather-effects-off")));
   // The disclosure belongs only in settings, with an accessible reference
   // on the active weather card (not a visible main-screen badge).
   assert.equal(await page.locator("#gsKyivSceneNote").isVisible(),false);
   await openSetting(page,"#weatherModeSelect");
   assert.ok(await page.locator("#gsKyivSceneNote").isVisible());
   assert.match(await page.locator("#gsKyivSceneNote").innerText(),/згенеровані ілюстрації.*не зображення з вебкамери/);
   for(const [lang,pattern] of [["en",/generated illustrations.*not live webcam images/],["ru",/сгенерированные иллюстрации.*не изображение с веб-камеры/],["uk",/згенеровані ілюстрації.*не зображення з вебкамери/]]){
     await (await settingsControl(page,"#gsLang")).selectOption(lang);
     await settingsControl(page,"#weatherModeSelect");
     assert.match(await page.locator("#gsKyivSceneNote").innerText(),pattern);
   }
   await closeSetting(page);await expectScene(page,c[3],"compact");
   console.log("PASS no main-screen badge; localized weather settings disclosure and accessible active scene description.");
   // Custom photo wins, then reset restores the configured-city scene.
   const file=await openSetting(page,"#gsCustomBgFile");
   await file.setInputFiles({name:"tiny.png",mimeType:"image/png",buffer:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aK1sAAAAASUVORK5CYII=","base64")});
   await page.waitForFunction(()=>document.body.classList.contains("has-custom-photo"));await noScene(page);
   await (await settingsControl(page,"#gsResetAppearance")).click();await closeSetting(page);await expectScene(page,c[3],"compact");
   // Classic mode is not altered.
   await (await openSetting(page,"#gsDashboardLayout")).selectOption("classic");await closeSetting(page);await noScene(page);
   await (await openSetting(page,"#gsDashboardLayout")).selectOption("horizon");await closeSetting(page);await expectScene(page,c[3],"compact");
   // Actual city selection UI: switching to other city clears Kyiv immediately.
   await page.locator("#weatherCard").click();await page.locator("#weatherCitySearchInput").fill("Львів");await page.locator("#weatherCitySearchButton").click();await page.locator("#weatherCitySearchResults button").click();await page.locator("#closeWeatherDetails").click();await noScene(page);
   await page.waitForFunction(()=>document.getElementById("weatherCity").textContent.includes("Львів")&&document.getElementById("weatherTempMain").textContent.includes("+6"));
   state.delayWeather=1800;
   await page.locator("#weatherCard").click();await page.locator("#weatherCitySearchInput").fill("Київ");await page.locator("#weatherCitySearchButton").click();await page.locator("#weatherCitySearchResults button").click();await page.locator("#closeWeatherDetails").click();
   await noScene(page);await page.evaluate(()=>window.dispatchEvent(new Event("meteo-language-change")));await noScene(page);
   await expectScene(page,c[3],"compact");state.delayWeather=0;
   // Stale/offline data leaves generic skyline and no active image.
   await ctx.setOffline(true);await noScene(page);
   await ctx.setOffline(false);await expectScene(page,c[3],"compact");
   await checkForecast(page);await page.screenshot({path:path.join(shots,"ipad-mini2-actual.png")});
   console.log("PASS settings, custom photo, Classic, actual city search, refresh deduplication, online/offline fallback.");
   // Conservative CPU4x measurement. TaskDuration is renderer main-thread time,
   // not battery or physical iPad temperature.
   const client=await ctx.newCDPSession(page);await client.send("Performance.enable");await client.send("Emulation.setCPUThrottlingRate",{rate:4});
   const metric=async()=>Object.fromEntries((await client.send("Performance.getMetrics")).metrics.map(x=>[x.name,x.value]));
   const a=await metric(),before=state.images.length;await page.waitForTimeout(10000);const b=await metric();
   assert.equal(state.images.length,before,"no extra image requests while static");
   console.log("CPU4x legacy 10s: main-thread task seconds",+(b.TaskDuration-a.TaskDuration).toFixed(3),"JS heap delta bytes",Math.round(b.JSHeapUsedSize-a.JSHeapUsedSize),"photo requests",state.images.length-before);
   await client.detach();
  }finally{await ctx.close()}
  for(const theme of ["dark","light"]){
    const snow=cases[3],{ctx,page}=await init(browser,legacy,base,snow,{theme});
    try{await expectScene(page,snow[3],"compact");await checkForecast(page);await page.screenshot({path:path.join(shots,"ipad-mini2-snow-"+theme+".png")});}finally{await ctx.close()}
  }
  console.log("PASS five-day forecast and solar visibility on iPad dark/light, desktop, phone and TV.");
  const generic=await init(browser,legacy,base,c,{city:"Львів",normalMotion:true});
  try{
    await generic.page.waitForFunction(()=>document.getElementById("weatherTempMain").textContent.includes("+6"));await checkForecast(generic.page);await noScene(generic.page);
    const client=await generic.ctx.newCDPSession(generic.page);await client.send("Performance.enable");await client.send("Emulation.setCPUThrottlingRate",{rate:4});
    const metric=async()=>Object.fromEntries((await client.send("Performance.getMetrics")).metrics.map(x=>[x.name,x.value]));
    const a=await metric(),before=generic.state.images.length;await generic.page.waitForTimeout(10000);const b=await metric();
    assert.equal(generic.state.images.length,before);
    console.log("CPU4x generic legacy 10s: main-thread task seconds",+(b.TaskDuration-a.TaskDuration).toFixed(3),"JS heap delta bytes",Math.round(b.JSHeapUsedSize-a.JSHeapUsedSize),"photo requests",generic.state.images.length-before);
    await client.detach();
  }finally{await generic.ctx.close()}
  // Unknown city and failed asset: never invent a view or repeatedly fetch failed same image.
  for(const opts of [{city:"Львів"},{imageFail:true}]){
   const {ctx,page,state}=await init(browser,legacy,base,c,opts);
   try{await page.waitForFunction(()=>document.getElementById("weatherTempMain").textContent.includes("+6"));await page.waitForTimeout(250);await noScene(page);assert.equal(state.images.length,opts.city?0:1);if(opts.imageFail){await page.locator("#refreshNowBtn").click();await page.waitForTimeout(800);assert.equal(state.images.length,1,"failed scene must not retry on unchanged weather");}}finally{await ctx.close()}
  }
  console.log("PASS non-Kyiv city and failed image fallback.");
 }finally{await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
