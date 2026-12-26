const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
const root=process.cwd(),out=path.join(root,'layout-screenshots');fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{
 const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/+/, '')||'index.html';
 const f=path.resolve(root,rel);if(!f.startsWith(root+path.sep)){res.writeHead(403);return res.end()}
 fs.readFile(f,(err,buf)=>{if(err){res.writeHead(404);return res.end()}res.writeHead(200,{'Content-Type':{'.html':'text/html; charset=utf-8','.js':'text/javascript','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml'}[path.extname(f)]||'application/octet-stream'});res.end(buf)});
});
const phone='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
 ipad='Mozilla/5.0 (iPad; CPU OS 12_5_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1.2 Mobile/15E148 Safari/604.1',
 tv='Mozilla/5.0 (Linux; Android 14; Google TV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const devices=[
 ['iphone-se-l',667,375,phone],['iphone14-l',844,390,phone],['iphone17-l',956,440,phone],
 ['iphone14-p',390,844,phone],['iphone17-p',440,956,phone],['iphone-se-p',375,667,phone],
 ['ipad-mini2-l',1024,768,ipad],['ipad-mini2-p',768,1024,ipad],
 ['desktop',1366,768],['laptop-short',1366,625],['tv540',960,540,tv],['tv720',1280,720,tv],['tv1080',1920,1080,tv],['tv4k',3840,2160,tv]
];
function weather(){
 const now=new Date(),start=new Date(now);start.setHours(0,0,0,0);
 const stamp=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
 const days=Array.from({length:5},(_,i)=>{const d=new Date(start);d.setDate(d.getDate()+i);return stamp(d)});
 const times=Array.from({length:48},(_,i)=>days[Math.floor(i/24)]+'T'+String(i%24).padStart(2,'0')+':00');
 return {current:{time:times[now.getHours()],temperature_2m:1,apparent_temperature:-2,relative_humidity_2m:78,wind_speed_10m:12,wind_direction_10m:45,pressure_msl:1015,precipitation:0,weather_code:3,is_day:1},hourly:{time:times,temperature_2m:times.map((_,i)=>Math.round(4*Math.sin(i/3))),apparent_temperature:times.map(()=>-2),precipitation_probability:times.map(()=>10),weather_code:times.map(()=>3)},daily:{time:days,sunrise:days.map(d=>d+'T07:45'),sunset:days.map(d=>d+'T15:55'),temperature_2m_max:[7,6,5,4,6],temperature_2m_min:[1,0,-1,-2,0],weather_code:[3,2,61,71,1]}};
}
async function measure(page,selector){
 return page.locator(selector).evaluate(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return {x:r.x,y:r.y,w:r.width,h:r.height,sw:e.scrollWidth,cw:e.clientWidth,sh:e.scrollHeight,ch:e.clientHeight,radius:s.borderRadius,overflow:s.overflowY}});
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/';
 const mode=process.env.DH_MODAL_BASELINE==='1', browsers=process.env.DH_LOCAL_CHROMIUM?[['chromium',chromium,{executablePath:process.env.DH_LOCAL_CHROMIUM,args:['--no-sandbox']}]]:[['chromium',chromium,{}],['webkit',webkit,{}]];
 let tested=0;
 try{
 for(const [engine,type,opts] of browsers){
 const browser=await type.launch({headless:true,...opts});
 try{
 for(const [name,w,h,ua] of devices){
 if(engine==='webkit'&&ua===tv)continue;
 for(const layout of (mode?['horizon']:['horizon','classic'])){
 const context=await browser.newContext({viewport:{width:w,height:h},...(ua?{userAgent:ua}:{}),isMobile:ua===phone||ua===ipad,hasTouch:ua===phone||ua===ipad,deviceScaleFactor:1,serviceWorkers:'block',reducedMotion:'reduce'});
 const page=await context.newPage();
 try{
 await page.route('**/*',route=>{const u=route.request().url();if(u.startsWith(base))return route.continue();if(u.startsWith('https://api.open-meteo.com/v1/forecast'))return route.fulfill({status:200,json:weather()});return route.abort()});
 await page.addInitScript(layout=>localStorage.setItem('meteoBentoSettings',JSON.stringify({dashboardLayout:layout,marketView:'rates',lang:'uk'})),layout);
 await page.goto(base+(ua===tv?'?tv=1':''),{waitUntil:'load'});
 if(!mode&&name==='iphone14-l')await page.addStyleTag({content:'html{--dh-safe-left:44px!important;--dh-safe-right:44px!important;--dh-safe-bottom:21px!important}'});
 await page.locator('#card-clock').click();
 await page.locator('#alarmModal.open').waitFor();
 const a=await measure(page,'#alarmModal .alarm-sheet');
 if(mode||name==='iphone14-l'||name==='tv4k')await page.screenshot({path:path.join(out,`modal-${mode?'before':'after'}-${engine}-${name}-${layout}-alarm.png`)});
 await page.locator('#alarmClose').click();
 await page.locator('#weatherCard').click({position:{x:12,y:12}});
 await page.locator('#weatherDetailsModal.open').waitFor();
 await page.locator('#dailyForecast .daily-item').first().waitFor();
 const b=await measure(page,'#weatherDetailsModal .weather-modal-sheet');
 console.log(engine,name,layout,'alarm',JSON.stringify(a),'weather',JSON.stringify(b));
 if(mode||name==='iphone14-l'||name==='tv4k')await page.screenshot({path:path.join(out,`modal-${mode?'before':'after'}-${engine}-${name}-${layout}-weather.png`)});
 if(!mode){
 for(const k of ['x','y','w','h'])assert.ok(Math.abs(a[k]-b[k])<=1,`${engine} ${name} ${layout}: different ${k}: ${a[k]}/${b[k]}`);
 for(const v of [a,b])assert.ok(v.x>=0&&v.y>=0&&v.x+v.w<=w+1&&v.y+v.h<=h+1&&v.sw<=v.cw+1,`${name}: overflow ${JSON.stringify(v)}`);
 assert.equal(await page.locator('#dailyForecast .daily-item').count(),5);
 assert.ok(await page.locator('#dhHourlyReady').isVisible());
 const sheet=page.locator('#weatherDetailsModal .weather-modal-sheet');
 await sheet.evaluate(e=>{e.scrollTop=e.scrollHeight});await page.locator('#weatherDetailsModal .weather-source-note').last().scrollIntoViewIfNeeded();
 await page.locator('#closeWeatherDetails').click();
 assert.ok(await page.locator('#weatherDetailsModal').isHidden());
 }
 tested++;
 }finally{await context.close()}
 }
 }
 }finally{await browser.close()}
 }
 console.log('PASS profiles:',tested);
 }finally{server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
