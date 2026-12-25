// Regression for native Android TV marker and copied-URL safety.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{chromium}=require("playwright");
const root=process.env.DH_TEST_ROOT||process.cwd(),base="https://89philgood.github.io/meteo/";
const generic="Mozilla/5.0 (Linux; Android 12; Build/Generic; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Safari/537.36";
const phone="Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36";
const tabletChrome="Mozilla/5.0 (Linux; Android 14; Pixel Tablet) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const ipad="Mozilla/5.0 (iPad; CPU OS 12_5_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1.2 Mobile/15E148 Safari/604.1";
const cases=[
 ["Leanback-marked generic WebView exposes touch",generic+" DailyHubAndroidTV/1",true,1920,1080,"?tv=1","tv","native"],
 ["Legacy generic Android TV WebView",generic,false,1280,720,"?tv=1","tv","native-query"],
 ["Legacy generic TV WebView exposes touch",generic,true,960,540,"?tv=1","tv","native-query"],
 ["Legacy TV WebView exposes both Mobile UA and touch",phone,true,1920,1080,"?tv=1","tv","native-query"],
 ["Unmarked ordinary Android Chrome tablet with copied TV URL",tabletChrome,true,1280,800,"?tv=1","tablet",""],
 ["Large Android handset wrapper remains handset even with TV URL",phone,true,1920,1080,"?app=android&tv=1","mobile",""],
 ["Compact Android handset wrapper with copied TV URL",phone,true,430,932,"?app=android&tv=1","mobile",""],
 ["Compact embedded Android phone with copied TV URL",phone,true,430,932,"?tv=1","mobile",""],
 ["iPad mini copied TV URL",ipad,true,1024,768,"?tv=1","tablet",""],
 ["Android Google TV user agent",generic.replace("Build/Generic","Google TV"),true,1920,1080,"","tv","native"],
 ["Desktop preview","Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",false,1366,768,"?tv=1","tv","preview"]
];
(async()=>{const b=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:["--no-sandbox"]});
try{for(const [name,userAgent,hasTouch,width,height,query,expected,source] of cases){
 const p=await b.newPage({viewport:{width,height},userAgent,hasTouch,serviceWorkers:"block"});
 await p.route("**/*",r=>{const u=new URL(r.request().url());if(u.hostname!=="89philgood.github.io")return r.abort();const f=path.resolve(root,u.pathname.replace(/^\/meteo\//,"")||"index.html");if(!fs.existsSync(f)||!fs.statSync(f).isFile())return r.fulfill({status:404});return r.fulfill({status:200,body:fs.readFileSync(f),contentType:f.endsWith(".html")?"text/html; charset=utf-8":"application/octet-stream"})});
 await p.goto(base+query,{waitUntil:"load"});
 const identity=await p.evaluate(()=>({cls:document.documentElement.className,source:document.documentElement.dataset.tvSource,query:location.search,touch:navigator.maxTouchPoints}));
 assert.ok(identity.cls.includes("device-"+expected),JSON.stringify(identity));
 assert.equal(identity.source,source,name);
 if(expected==="tv"){await p.waitForFunction(()=>document.activeElement?.id==="card-clock");await p.keyboard.press("ArrowRight");assert.equal(await p.evaluate(()=>document.activeElement.id),"weatherCard")}
 else{assert.ok(!identity.cls.includes("tv-mode"));assert.ok(!new URLSearchParams(identity.query).has("tv"),"copied tv parameter stripped");}
 if(hasTouch)assert.ok(identity.touch>0,"test context actually exposed touch");
 await p.close();console.log("PASS identity",name,expected,source);
 }}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
