const http=require("http"),fs=require("fs"),path=require("path");
const {chromium,firefox,webkit}=require("playwright");
const root=process.cwd(),mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".json":"application/json; charset=utf-8",".webmanifest":"application/manifest+json",".svg":"image/svg+xml",".png":"image/png",".jpg":"image/jpeg"};
const server=http.createServer((req,res)=>{let p;try{p=decodeURIComponent(new URL(req.url,"http://127.0.0.1").pathname)}catch(_){res.writeHead(400);res.end();return}const f=path.resolve(root,p==="/"?"index.html":p.replace(/^\/+/,""));if(!f.startsWith(root+path.sep)&&f!==path.join(root,"index.html")){res.writeHead(403);res.end();return}fs.readFile(f,(e,d)=>{if(e){res.writeHead(404);res.end();return}res.writeHead(200,{"Content-Type":mime[path.extname(f)]||"application/octet-stream","Cache-Control":"no-store"});res.end(d)})});
const profiles=[
{name:"iphone-14-portrait",w:390,h:844,ua:"Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",o:"portrait"},
{name:"iphone-se-portrait",w:375,h:667,ua:"Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",o:"portrait"},
{name:"iphone-5-compact-portrait",w:320,h:568,ua:"Mozilla/5.0 (iPhone; CPU iPhone OS 12_5_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1.2 Mobile/15E148 Safari/604.1",o:"portrait"},
{name:"android-compact-portrait",w:360,h:800,ua:"Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",o:"portrait"},
{name:"iphone-landscape",w:844,h:390,ua:"Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",o:"landscape"},
{name:"short-landscape",w:568,h:320,ua:"Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",o:"landscape"},
{name:"ipad-portrait",w:820,h:1180,ua:"Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",o:"portrait"},
{name:"android-tablet-landscape",w:1280,h:800,ua:"Mozilla/5.0 (Linux; Android 15; SM-X900) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",o:"landscape"},
{name:"desktop",w:1366,h:768,ua:"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",o:"landscape"}
];
(async()=>{await new Promise(r=>server.listen(0,"127.0.0.1",r));const base="http://127.0.0.1:"+server.address().port+"/",fail=[];let count=0;
try{for(const e of [{n:"Chromium",t:chromium},{n:"Firefox",t:firefox},{n:"WebKit",t:webkit}]){const b=await e.t.launch({headless:true});try{for(const p of profiles){const c=await b.newContext({viewport:{width:p.w,height:p.h},userAgent:p.ua,serviceWorkers:"block"}),page=await c.newPage(),errs=[];page.on("pageerror",x=>errs.push(x.message));await page.addInitScript(()=>{try{localStorage.setItem("meteoBentoSettings",JSON.stringify({...JSON.parse(localStorage.getItem("meteoBentoSettings")||"{}"),marketView:"rates",dashboardLayout:"classic"}))}catch(_){}});await page.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
try{await page.goto(base,{waitUntil:"domcontentloaded",timeout:20000});await page.waitForTimeout(500);
if(p.name==="iphone-14-portrait"){
 const unnamed=await page.evaluate(()=>{
  const visible=el=>{const s=getComputedStyle(el);return s.display!=="none"&&s.visibility!=="hidden"&&el.getClientRects().length>0&&!el.closest("[aria-hidden='true'],[hidden]")};
  const named=el=>{
   const labelled=el.getAttribute("aria-labelledby");
   const labelledText=labelled?labelled.split(/\s+/).map(id=>document.getElementById(id)?.textContent||"").join(" "):"";
   const labels=el.labels?[...el.labels].map(x=>x.textContent||"").join(" "):"";
   const imageAlt=[...el.querySelectorAll("img[alt]")].map(x=>x.alt).join(" ");
   return [el.getAttribute("aria-label"),labelledText,el.getAttribute("title"),el.innerText,el.value,el.getAttribute("placeholder"),labels,imageAlt].some(x=>String(x||"").trim().length>0);
  };
  return [...document.querySelectorAll("button,a[href],input:not([type=hidden]),select,textarea,[role=button]")].filter(el=>visible(el)&&!named(el)).map(el=>({tag:el.tagName,type:el.type||"",id:el.id||"",className:typeof el.className==="string"?el.className:"",html:el.outerHTML.slice(0,240)}));
 });
 if(unnamed.length)fail.push(e.n+"/"+p.name+": visible interactive controls lack accessible names "+JSON.stringify(unnamed));
}
await page.evaluate(()=>scrollTo(0,0));
await page.locator(".card-clock").evaluate(el=>el.dispatchEvent(new MouseEvent("click",{bubbles:true,cancelable:true,view:window})));
await page.locator("#alarmModal.open").waitFor({state:"visible",timeout:5000});
const alarmLayout=await page.evaluate(()=>{
 const modal=document.getElementById("alarmModal"),sheet=modal.querySelector(".alarm-sheet"),time=document.getElementById("alarmHourInput"),save=document.getElementById("alarmSave"),off=document.getElementById("alarmOff"),close=document.getElementById("alarmClose");
 const rect=e=>{const r=e.getBoundingClientRect();return{left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}};
 const before={modal:rect(modal),sheet:rect(sheet),time:rect(time),save:rect(save),off:rect(off),close:rect(close),scrollHeight:sheet.scrollHeight,clientHeight:sheet.clientHeight,scrollWidth:sheet.scrollWidth,clientWidth:sheet.clientWidth};
 sheet.scrollTop=sheet.scrollHeight;
 const after={scrollTop:sheet.scrollTop,scrollHeight:sheet.scrollHeight,clientHeight:sheet.clientHeight,sheet:rect(sheet),save:rect(save),off:rect(off),close:rect(close),viewportHeight:innerHeight};
 const buttons=[save,off,close].map(e=>({id:e.id,insideSheet:e.getBoundingClientRect().left>=sheet.getBoundingClientRect().left-1&&e.getBoundingClientRect().right<=sheet.getBoundingClientRect().right+1,width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height}));
 const textNodes=[...sheet.querySelectorAll(".alarm-kicker,.alarm-time-caption,.alarm-time-hint,.alarm-file-label,.alarm-sound-status,.alarm-note p")].filter(e=>e.getClientRects().length>0&&getComputedStyle(e).visibility!=="hidden").map(e=>{const r=e.getBoundingClientRect();return{className:e.className,scrollWidth:e.scrollWidth,clientWidth:e.clientWidth,scrollHeight:e.scrollHeight,clientHeight:e.clientHeight,rect:{left:r.left,right:r.right,top:r.top,bottom:r.bottom},withinSheet:r.left>=sheet.getBoundingClientRect().left-1&&r.right<=sheet.getBoundingClientRect().right+1}});
 return{visible:getComputedStyle(modal).display!=="none"&&modal.getAttribute("aria-hidden")==="false",before,after,buttons,textNodes};
});
if(!alarmLayout.visible)fail.push(e.n+"/"+p.name+": alarm modal did not become visible");
if(alarmLayout.before.sheet.width<=0||alarmLayout.before.sheet.left< -1||alarmLayout.before.sheet.right>p.w+1)fail.push(e.n+"/"+p.name+": alarm sheet exceeds viewport horizontally "+JSON.stringify(alarmLayout.before.sheet));
if(alarmLayout.before.scrollWidth>alarmLayout.before.clientWidth+1)fail.push(e.n+"/"+p.name+": alarm sheet has horizontal overflow "+JSON.stringify(alarmLayout.before));
if(alarmLayout.before.time.width<=0||alarmLayout.before.save.width<=0||alarmLayout.before.off.width<=0||alarmLayout.before.close.width<=0)fail.push(e.n+"/"+p.name+": alarm controls have zero width");
if(alarmLayout.buttons.some(x=>!x.insideSheet))fail.push(e.n+"/"+p.name+": alarm action button escapes sheet "+JSON.stringify(alarmLayout.buttons));
if(alarmLayout.textNodes.some(x=>!x.withinSheet||x.scrollWidth>x.clientWidth+2||x.scrollHeight>x.clientHeight+2))fail.push(e.n+"/"+p.name+": alarm text clips or overflows "+JSON.stringify(alarmLayout.textNodes));
if(alarmLayout.after.scrollHeight>alarmLayout.after.clientHeight+1&&alarmLayout.after.scrollTop<=0)fail.push(e.n+"/"+p.name+": alarm sheet cannot scroll to its actions");
if(alarmLayout.after.close.bottom>alarmLayout.after.viewportHeight+1)fail.push(e.n+"/"+p.name+": alarm close action remains below viewport after scrolling "+JSON.stringify(alarmLayout.after));
const alarmPersistence=await (async()=>{
 await page.locator("#alarmHourInput").fill("06");await page.locator("#alarmMinuteInput").fill("45");
 await page.locator("#alarmSound").selectOption("gentle");
 await page.locator("#alarmHourInput").fill("24");await page.locator("#alarmSave").click();
 if(await page.locator("#alarmHourInput").getAttribute("aria-invalid")!=="true")throw Error("Invalid 24-hour entry was not rejected");
 await page.locator("#alarmHourInput").fill("23");await page.locator("#alarmHourUp").click();
 if(await page.locator("#alarmHourInput").inputValue()!=="00")throw Error("Hour stepper did not wrap");
 await page.locator("#alarmHourInput").fill("06");await page.locator("#alarmSave").click();
 const saved=await page.evaluate(()=>({primary:JSON.parse(localStorage.getItem("meteoAlarm")||"null"),backup:JSON.parse(localStorage.getItem("meteoAlarmBackup")||"null")}));
 await page.locator("#alarmHourInput").fill("12");await page.locator("#alarmSound").selectOption("digital");
 await page.locator("#alarmClose").click({timeout:5000});
await page.locator(".card-clock").focus();
await page.keyboard.press("Enter");
await page.locator("#alarmModal.open").waitFor({state:"visible",timeout:5000});
const keyboardAlarm=await (async()=>{
 const initial=await page.evaluate(()=>document.activeElement.id);
 await page.keyboard.press("Shift+Tab");
 const wrapped=await page.evaluate(()=>document.activeElement.id);
 await page.keyboard.press("Escape");
 await page.locator("#alarmModal.open").waitFor({state:"hidden",timeout:5000});
 const returned=await page.evaluate(()=>document.activeElement.classList.contains("card-clock"));
 return {initial,wrapped,returned};
})();
if(keyboardAlarm.initial!=="alarmHourInput"||keyboardAlarm.wrapped!=="alarmClose"||!keyboardAlarm.returned)fail.push(e.n+"/"+p.name+": alarm keyboard focus flow is incorrect "+JSON.stringify(keyboardAlarm));

 await page.locator(".card-clock").evaluate(el=>el.dispatchEvent(new MouseEvent("click",{bubbles:true,cancelable:true,view:window})));
 await page.locator("#alarmModal.open").waitFor({state:"visible",timeout:5000});
 const reopened=await page.evaluate(()=>({time:document.getElementById("alarmTime").value,sound:document.getElementById("alarmSound").value}));
 await page.locator("#alarmOff").click();
 const disabled=await page.evaluate(()=>JSON.parse(localStorage.getItem("meteoAlarm")||"null"));
 return {saved,reopened,disabled};
})();
for(const [label,value] of [["saved",alarmPersistence.saved.primary],["backup",alarmPersistence.saved.backup],["disabled",alarmPersistence.disabled]]) {
 if(!value||value.time!=="06:45"||value.sound!=="gentle"||value.enabled!==(label!=="disabled"))fail.push(e.n+"/"+p.name+": alarm "+label+" state was not preserved "+JSON.stringify(value));
}
if(alarmPersistence.reopened.time!=="06:45"||alarmPersistence.reopened.sound!=="gentle")fail.push(e.n+"/"+p.name+": alarm values were not restored when reopening the modal "+JSON.stringify(alarmPersistence.reopened));
await page.locator("#alarmClose").click({timeout:5000});
await page.locator("#alarmModal.open").waitFor({state:"hidden",timeout:5000});
const statusBar=await page.evaluate(()=>{
 const bar=document.querySelector(".bottom-bar"),alert=document.getElementById("airAlertStatus"),updated=document.getElementById("lastUpdateChip");
 if(!bar||!alert)return {missing:true};
 const samples=["🔴 ТРИВОГА","🟡 ЗАГРОЗА","🟢 БЕЗ ТРИВОГИ","⚠ НЕМАЄ ДАНИХ","🟢 НЕТ ТРЕВОГИ","⚠ NO DATA","⚠ ТРИВОГА*","⚠ ЗАГРОЗА*","⚠ ДАНІ ЗАСТАРІЛІ"];
 const cases=samples.map(label=>{
  alert.textContent=label;
  const r=alert.getBoundingClientRect(),s=getComputedStyle(alert),range=document.createRange();
  range.selectNodeContents(alert);
  const t=range.getBoundingClientRect();
  return {label,width:r.width,height:r.height,scrollWidth:alert.scrollWidth,clientWidth:alert.clientWidth,
   textWithin:r.width>0&&t.left>=r.left-1&&t.right<=r.right+1&&t.top>=r.top-1&&t.bottom<=r.bottom+1,
   insideBar:r.left>=bar.getBoundingClientRect().left-1&&r.right<=bar.getBoundingClientRect().right+1,
   fontSize:s.fontSize,paddingLeft:s.paddingLeft,paddingRight:s.paddingRight,borderRadius:s.borderRadius};
 });
 const a=getComputedStyle(alert),u=updated&&getComputedStyle(updated);
 const sameGeometry=!!updated&&updated.getClientRects().length>0?["height","fontSize","paddingLeft","paddingRight","borderRadius","lineHeight"].every(k=>a[k]===u[k]):null;
 return {missing:false,livePresent:!!bar.querySelector(".ticker-label"),sameGeometry,geometry:updated&&updated.getClientRects().length>0?{alert:{height:a.height,fontSize:a.fontSize,paddingLeft:a.paddingLeft,paddingRight:a.paddingRight,borderRadius:a.borderRadius,lineHeight:a.lineHeight},updated:{height:u.height,fontSize:u.fontSize,paddingLeft:u.paddingLeft,paddingRight:u.paddingRight,borderRadius:u.borderRadius,lineHeight:u.lineHeight}}:null,cases};
});
if(statusBar.missing)fail.push(e.n+"/"+p.name+": air-alert badge missing");
else {
 if(statusBar.livePresent)fail.push(e.n+"/"+p.name+": obsolete LIVE label is still present");
 for(const item of statusBar.cases)if(item.width<=0||item.scrollWidth>item.clientWidth+1||!item.textWithin||!item.insideBar)fail.push(e.n+"/"+p.name+": alert text does not fit its badge "+JSON.stringify(item));
 if(statusBar.sameGeometry===false)fail.push(e.n+"/"+p.name+": alert badge geometry differs from Updated chip "+JSON.stringify(statusBar.geometry));
}
const m=await page.evaluate(()=>{const d=document.querySelector(".dashboard"),v=e=>e&&getComputedStyle(e).display!=="none"&&e.getClientRects().length&&!e.classList.contains("market-hidden"),cards=d?[...d.children].filter(v):[],r=cards.map(e=>{const x=e.getBoundingClientRect();return{l:x.left,r:x.right,t:x.top,b:x.bottom,id:e.id||e.className}}),ov=[];for(let i=0;i<r.length;i++)for(let j=i+1;j<r.length;j++)if(Math.min(r[i].r,r[j].r)-Math.max(r[i].l,r[j].l)>1&&Math.min(r[i].b,r[j].b)-Math.max(r[i].t,r[j].t)>1)ov.push([r[i].id,r[j].id]);const hs=getComputedStyle(document.documentElement),bs=getComputedStyle(document.body);return{iw:innerWidth,sw:document.documentElement.scrollWidth,bw:document.body.scrollWidth,sh:document.documentElement.scrollHeight,rootOverflowX:hs.overflowX,bodyOverflowX:bs.overflowX,oh:document.documentElement.classList.contains("orientation-portrait")?"portrait":"landscape",cards:r,ov,gear:!!document.getElementById("globalSettingsBtn"),overflow:getComputedStyle(document.documentElement).overflowY}});count++;
const horizontalScrollBlocked=["hidden","clip"].includes(m.rootOverflowX)||["hidden","clip"].includes(m.bodyOverflowX);
if(!horizontalScrollBlocked&&(m.sw>p.w+1||m.bw>p.w+1))fail.push(e.n+"/"+p.name+": horizontal overflow "+JSON.stringify(m));
if(m.oh!==p.o)fail.push(e.n+"/"+p.name+": wrong orientation "+m.oh);
if(!m.gear)fail.push(e.n+"/"+p.name+": settings button missing");
if(m.ov.length)fail.push(e.n+"/"+p.name+": card overlap "+JSON.stringify(m.ov));
if(p.o==="portrait")for(let i=1;i<m.cards.length;i++)if(Math.abs(m.cards[i].l-m.cards[0].l)>2||Math.abs(m.cards[i].r-m.cards[0].r)>2||m.cards[i].t<m.cards[i-1].b-1){fail.push(e.n+"/"+p.name+": portrait cards not stacked "+JSON.stringify(m.cards));break}
if(m.sh>p.h+2){const s=await page.evaluate(()=>{const y=scrollY;scrollTo(0,document.documentElement.scrollHeight);return{before:y,after:scrollY,max:document.documentElement.scrollHeight-innerHeight}});if(s.max>2&&s.after<=s.before)fail.push(e.n+"/"+p.name+": vertical scroll blocked "+JSON.stringify(s))}
if(errs.length)fail.push(e.n+"/"+p.name+": JS errors "+errs.join(" | "));
console.log("ENGINE-CHECK",e.n,p.name,p.w+"x"+p.h,"cards="+m.cards.length);
}catch(x){fail.push(e.n+"/"+p.name+": "+(x.stack||x.message))}finally{await c.close()}}}finally{await b.close()}}
const recoveryBrowser=await chromium.launch({headless:true});
try{
 const recoveryContext=await recoveryBrowser.newContext({viewport:{width:1280,height:900},serviceWorkers:"block"});
 await recoveryContext.addInitScript(()=>{
  localStorage.setItem("meteoBentoSettings","{corrupted");
  localStorage.setItem("meteoBentoSettingsBackup",JSON.stringify({theme:"light",palette:"rose",lang:"en",marketView:"rates",dashboardLayout:"classic"}));
  localStorage.setItem("meteoAlarm","{corrupted");
  localStorage.setItem("meteoAlarmBackup",JSON.stringify({enabled:true,time:"06:42",sound:"gentle"}));
 });
 const recoveryPage=await recoveryContext.newPage(),recoveryErrors=[];
 recoveryPage.on("pageerror",error=>recoveryErrors.push(error.message));
 await recoveryPage.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
 await recoveryPage.goto(base,{waitUntil:"domcontentloaded",timeout:20000});
 await recoveryPage.waitForTimeout(700);
 const restoredSettings=await recoveryPage.evaluate(()=>({theme:document.documentElement.dataset.theme,lang:document.documentElement.lang||"",backup:localStorage.getItem("meteoBentoSettingsBackup")}));
 if(restoredSettings.theme!=="light")fail.push("storage-recovery: corrupted primary settings did not fall back to the valid backup "+JSON.stringify(restoredSettings));
 await recoveryPage.locator(".card-clock").evaluate(el=>el.dispatchEvent(new MouseEvent("click",{bubbles:true,cancelable:true,view:window})));
 await recoveryPage.locator("#alarmModal.open").waitFor({state:"visible",timeout:5000});
 const restoredAlarm=await recoveryPage.evaluate(()=>({time:document.getElementById("alarmTime").value,sound:document.getElementById("alarmSound").value,enabled:!document.getElementById("alarmIndicator").hidden}));
 if(restoredAlarm.time!=="06:42"||restoredAlarm.sound!=="gentle"||!restoredAlarm.enabled)fail.push("storage-recovery: corrupted primary alarm did not fall back to the valid backup "+JSON.stringify(restoredAlarm));
 await recoveryPage.locator("#alarmClose").click();
 await recoveryPage.reload({waitUntil:"domcontentloaded",timeout:20000});
 await recoveryPage.waitForTimeout(400);
 const afterReloadTheme=await recoveryPage.evaluate(()=>document.documentElement.dataset.theme);
 if(afterReloadTheme!=="light")fail.push("storage-recovery: selected theme was not restored after reload "+afterReloadTheme);
 await recoveryPage.locator(".card-clock").evaluate(el=>el.dispatchEvent(new MouseEvent("click",{bubbles:true,cancelable:true,view:window})));
 await recoveryPage.locator("#alarmModal.open").waitFor({state:"visible",timeout:5000});
 const afterReloadAlarm=await recoveryPage.evaluate(()=>({time:document.getElementById("alarmTime").value,sound:document.getElementById("alarmSound").value}));
 if(afterReloadAlarm.time!=="06:42"||afterReloadAlarm.sound!=="gentle")fail.push("storage-recovery: alarm was not restored after full page reload "+JSON.stringify(afterReloadAlarm));
 await recoveryPage.locator("#alarmClose").click();
 await recoveryContext.setOffline(true);
 await recoveryPage.waitForFunction(()=>/Offline|Нет интернета|Немає інтернету/.test(document.getElementById("syncChip")?.textContent||""),{timeout:5000}).catch(()=>fail.push("offline-transition: sync status did not change immediately after network loss"));
 await recoveryContext.setOffline(false);
 if(recoveryErrors.length)fail.push("storage-recovery: page errors "+recoveryErrors.join(" | "));
 await recoveryContext.close();
 const disabledContext=await recoveryBrowser.newContext({viewport:{width:1280,height:900},serviceWorkers:"block"});
 await disabledContext.addInitScript(()=>{
  const blocked=()=>{throw new DOMException("Storage disabled","SecurityError")};
  Object.defineProperty(Storage.prototype,"getItem",{value:blocked});
  Object.defineProperty(Storage.prototype,"setItem",{value:blocked});
  Object.defineProperty(Storage.prototype,"removeItem",{value:blocked});
 });
 const disabledPage=await disabledContext.newPage(),disabledErrors=[];
 disabledPage.on("pageerror",error=>disabledErrors.push(error.message));
 await disabledPage.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
 await disabledPage.goto(base,{waitUntil:"domcontentloaded",timeout:20000});
 await disabledPage.waitForTimeout(500);
 const disabledDashboard=await disabledPage.locator(".dashboard").count();
 if(!disabledDashboard||disabledErrors.length)fail.push("storage-disabled: dashboard failed to initialize when browser storage is blocked "+JSON.stringify({dashboard:disabledDashboard,errors:disabledErrors}));
 await disabledContext.close();
 const swContext=await recoveryBrowser.newContext({viewport:{width:1280,height:900}});
 const swPage=await swContext.newPage(),swErrors=[];
 swPage.on("pageerror",error=>swErrors.push(error.message));
 await swPage.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
 await swPage.goto(base,{waitUntil:"domcontentloaded",timeout:20000});
 await swPage.waitForFunction(()=>!!navigator.serviceWorker.controller,{timeout:15000}).catch(()=>fail.push("service-worker: app shell was not controlled after registration"));
 let swCache=null;
 for(let attempt=0;attempt<3&&!swCache;attempt++){
  try{
   await swPage.waitForLoadState("domcontentloaded",{timeout:5000}).catch(()=>{});
   swCache=await swPage.evaluate(async()=>({controller:!!navigator.serviceWorker.controller,keys:await caches.keys(),scope:(await navigator.serviceWorker.getRegistration())?.scope||""}));
  }catch(error){
   if(!/Execution context was destroyed|most likely because of a navigation|Cannot find context/i.test(error.message))throw error;
   await swPage.waitForLoadState("domcontentloaded",{timeout:5000}).catch(()=>{});
  }
 }
 if(!swCache)fail.push("service-worker: page kept navigating while checking shell cache");
 if(!swCache.controller||!swCache.keys.some(key=>key.startsWith("dailyhub-philgood-shell-")))fail.push("service-worker: shell cache or controller missing "+JSON.stringify(swCache));
 await swContext.setOffline(true);
 await swPage.reload({waitUntil:"domcontentloaded",timeout:15000}).catch(error=>fail.push("service-worker: cached app shell failed to load after offline reload "+error.message));
 const offlineShell=await swPage.locator(".dashboard").count().catch(()=>0);
 if(!offlineShell)fail.push("service-worker: dashboard is unavailable after offline reload");
 if(swErrors.length)fail.push("service-worker: page errors "+swErrors.join(" | "));
 await swContext.close();
 console.log("RECOVERY-CHECK corrupted backups, reload persistence, offline transition, blocked storage and service-worker shell");

}finally{await recoveryBrowser.close()}
}finally{await new Promise(r=>server.close(r))}
console.log("Cross-engine viewport checks:",count);if(fail.length){console.error(fail.join("\n"));process.exitCode=1}else console.log("All cross-engine viewport checks passed.")})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
