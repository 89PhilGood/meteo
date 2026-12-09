const http=require("http"),fs=require("fs"),path=require("path");
const {chromium,firefox,webkit}=require("playwright");
const root=process.cwd(),mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".json":"application/json; charset=utf-8",".webmanifest":"application/manifest+json",".svg":"image/svg+xml",".png":"image/png"};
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
try{for(const e of [{n:"Chromium",t:chromium},{n:"Firefox",t:firefox},{n:"WebKit",t:webkit}]){const b=await e.t.launch({headless:true});try{for(const p of profiles){const c=await b.newContext({viewport:{width:p.w,height:p.h},userAgent:p.ua,serviceWorkers:"block"}),page=await c.newPage(),errs=[];page.on("pageerror",x=>errs.push(x.message));await page.addInitScript(()=>{try{localStorage.setItem("meteoBentoSettings",JSON.stringify({...JSON.parse(localStorage.getItem("meteoBentoSettings")||"{}"),marketView:"rates"}))}catch(_){}});await page.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
try{await page.goto(base,{waitUntil:"domcontentloaded",timeout:20000});await page.waitForTimeout(500);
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
const m=await page.evaluate(()=>{const d=document.querySelector(".dashboard"),v=e=>e&&getComputedStyle(e).display!=="none"&&e.getClientRects().length&&!e.classList.contains("market-hidden"),cards=d?[...d.children].filter(v):[],r=cards.map(e=>{const x=e.getBoundingClientRect();return{l:x.left,r:x.right,t:x.top,b:x.bottom,id:e.id||e.className}}),ov=[];for(let i=0;i<r.length;i++)for(let j=i+1;j<r.length;j++)if(Math.min(r[i].r,r[j].r)-Math.max(r[i].l,r[j].l)>1&&Math.min(r[i].b,r[j].b)-Math.max(r[i].t,r[j].t)>1)ov.push([r[i].id,r[j].id]);return{iw:innerWidth,sw:document.documentElement.scrollWidth,bw:document.body.scrollWidth,sh:document.documentElement.scrollHeight,oh:document.documentElement.classList.contains("orientation-portrait")?"portrait":"landscape",cards:r,ov,gear:!!document.getElementById("globalSettingsBtn"),overflow:getComputedStyle(document.documentElement).overflowY}});count++;
if(m.sw>p.w+1||m.bw>p.w+1)fail.push(e.n+"/"+p.name+": horizontal overflow "+JSON.stringify(m));
if(m.oh!==p.o)fail.push(e.n+"/"+p.name+": wrong orientation "+m.oh);
if(!m.gear)fail.push(e.n+"/"+p.name+": settings button missing");
if(m.ov.length)fail.push(e.n+"/"+p.name+": card overlap "+JSON.stringify(m.ov));
if(p.o==="portrait")for(let i=1;i<m.cards.length;i++)if(Math.abs(m.cards[i].l-m.cards[0].l)>2||Math.abs(m.cards[i].r-m.cards[0].r)>2||m.cards[i].t<m.cards[i-1].b-1){fail.push(e.n+"/"+p.name+": portrait cards not stacked "+JSON.stringify(m.cards));break}
if(m.sh>p.h+2){const s=await page.evaluate(()=>{const y=scrollY;scrollTo(0,document.documentElement.scrollHeight);return{before:y,after:scrollY,max:document.documentElement.scrollHeight-innerHeight}});if(s.max>2&&s.after<=s.before)fail.push(e.n+"/"+p.name+": vertical scroll blocked "+JSON.stringify(s))}
if(errs.length)fail.push(e.n+"/"+p.name+": JS errors "+errs.join(" | "));
console.log("ENGINE-CHECK",e.n,p.name,p.w+"x"+p.h,"cards="+m.cards.length);
}catch(x){fail.push(e.n+"/"+p.name+": "+(x.stack||x.message))}finally{await c.close()}}}finally{await b.close()}}}finally{await new Promise(r=>server.close(r))}
console.log("Cross-engine viewport checks:",count);if(fail.length){console.error(fail.join("\n"));process.exitCode=1}else console.log("All cross-engine viewport checks passed.")})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
