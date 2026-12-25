// Minimal month UI: focusable title on normal displays, no phantom controls,
// real wheel/keyboard and CDP touch swipes, personal calendars unchanged.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const root=process.env.DH_TEST_ROOT||process.cwd(),base='https://89philgood.github.io/meteo/';
const iphone='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const ipad='Mozilla/5.0 (iPad; CPU OS 12_5_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1.2 Mobile/15E148 Safari/604.1';
const desktop='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const profiles=[['iPhone14 portrait',390,844,iphone,true,'uk'],['iPhone14 landscape',844,390,iphone,true,'ru'],['iPhone17 portrait',440,956,iphone,true,'en'],['iPhone17 landscape',956,440,iphone,true,'uk'],['iPad mini2 portrait',768,1024,ipad,true,'ru'],['iPad mini2 landscape',1024,768,ipad,true,'uk'],['Desktop',1366,768,desktop,false,'en']].filter(([name])=>!process.env.DH_PROFILE||name.includes(process.env.DH_PROFILE));
(async()=>{const b=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
try{for(const layout of ['classic','horizon'])for(const [name,width,height,userAgent,hasTouch,lang] of profiles){
const c=await b.newContext({viewport:{width,height},userAgent,hasTouch,isMobile:hasTouch,deviceScaleFactor:1,serviceWorkers:'block',reducedMotion:'reduce'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.addInitScript(({lang,layout})=>{if(!localStorage.getItem('meteoBentoSettings'))localStorage.setItem('meteoBentoSettings',JSON.stringify({lang,dashboardLayout:layout,news:false,facts:false}))},{lang,layout});
await p.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='89philgood.github.io')return r.abort();const f=path.resolve(root,u.pathname.replace(/^\/meteo\//,'')||'index.html');if(!fs.existsSync(f)||!fs.statSync(f).isFile())return r.fulfill({status:404});return r.fulfill({status:200,body:fs.readFileSync(f),contentType:f.endsWith('.html')?'text/html; charset=utf-8':'application/octet-stream'})});
await p.goto(base,{waitUntil:'load'});const title=p.locator('#calendarMonthLabel'),prev=p.locator('#calendarPrevMonth'),next=p.locator('#calendarNextMonth'),grid=p.locator('#weekGrid');
assert.equal(await prev.isVisible(),false);assert.equal(await next.isVisible(),false);
const before=await title.innerText();assert.ok(before);assert.equal(await title.getAttribute('tabindex'),'0');
await title.focus();assert.equal(await p.evaluate(()=>document.activeElement.id),'calendarMonthLabel');
await p.keyboard.press('ArrowRight');assert.notEqual(await title.innerText(),before);await p.keyboard.press('ArrowLeft');assert.equal(await title.innerText(),before);
await p.keyboard.press('Home');assert.equal(await title.innerText(),before);
assert.match(await title.getAttribute('aria-keyshortcuts'),/ArrowLeft ArrowRight Home/);
let clipping=[];
for(let i=0;i<12;i++){const g=await p.evaluate(()=>{const t=document.getElementById('calendarMonthLabel'),a=t.getBoundingClientRect(),parent=t.closest('.calendar-head').getBoundingClientRect(),btn=document.getElementById('calendarAddDate').getBoundingClientRect(),week=document.getElementById('calendarWeekNumber').getBoundingClientRect();const overlap=(r,q)=>Math.min(r.right,q.right)-Math.max(r.left,q.left)>1&&Math.min(r.bottom,q.bottom)-Math.max(r.top,q.top)>1;return {text:t.textContent,over:t.scrollWidth-t.clientWidth,inside:a.left>=parent.left-1&&a.right<=parent.right+1,overlap:overlap(a,btn)||overlap(a,week)}});if(g.over>2||!g.inside||g.overlap)clipping.push(g);await p.keyboard.press('ArrowRight')}
await p.keyboard.press("Home");assert.equal(await title.innerText(),before);assert.deepEqual(clipping,[],layout+' '+name+' title geometry');
await p.keyboard.press('Tab');assert.ok(!['calendarPrevMonth','calendarNextMonth'].includes(await p.evaluate(()=>document.activeElement.id)),'hidden arrow must not receive keyboard focus');
await grid.scrollIntoViewIfNeeded();
if(hasTouch){
 const client=await c.newCDPSession(p);const swipe=async left=>{const rect=await grid.boundingBox(),x=left?rect.x+rect.width*.78:rect.x+rect.width*.22,end=left?rect.x+rect.width*.22:rect.x+rect.width*.78,y=rect.y+rect.height*.45;await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});for(let i=1;i<=4;i++)await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+(end-x)*i/4,y}]});await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})};
 await swipe(true);assert.notEqual(await title.innerText(),before,layout+' '+name+' swipe left');await swipe(false);assert.equal(await title.innerText(),before);
}else{
 const rect=await grid.boundingBox();await p.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2);await p.mouse.wheel(0,-120);await p.waitForFunction(old=>document.getElementById('calendarMonthLabel').textContent!==old,before);await p.waitForTimeout(480);await p.mouse.wheel(0,120);await p.waitForFunction(old=>document.getElementById('calendarMonthLabel').textContent===old,before);
}
if(name==='iPad mini2 landscape'){
 const personal='Calendar QA item',today=await p.evaluate(()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')});
 await p.locator('#calendarAddDate').click();await p.locator('#pdName').fill(personal);await p.locator('#pdDate').fill(today);await p.locator('#pdSave').click();await p.waitForFunction(()=>document.querySelector('.day-cell.has-personal-date'));
 await p.reload({waitUntil:'load'});await p.locator('.day-cell.has-personal-date').first().waitFor();
 await p.locator('.day-cell.has-personal-date').first().click();
 const event=p.locator('#holidayList .personal-holiday-item').filter({hasText:personal});await event.waitFor();
 await event.evaluate(target=>{const point=(x,y)=>new Touch({identifier:1,target,clientX:x,clientY:y});const r=target.getBoundingClientRect(),x=r.left+Math.min(r.width-5,100),y=r.top+r.height/2;target.dispatchEvent(new TouchEvent('touchstart',{touches:[point(x,y)],bubbles:true}));target.dispatchEvent(new TouchEvent('touchend',{touches:[],changedTouches:[point(x-70,y)],bubbles:true}));});
 assert.ok(await p.evaluate(()=>!JSON.parse(localStorage.getItem('meteoPersonalDates')||'[]').some(x=>x.title==='Calendar QA item')));
 if(process.env.DH_CALENDAR_SCREENSHOTS)await p.screenshot({path:process.env.DH_CALENDAR_SCREENSHOTS+'/calendar-no-arrows-ipad-'+layout+'.png'});
}
assert.deepEqual(errors,[]);console.log('PASS minimal calendar',layout,name,lang,'12 months, keyboard, '+(hasTouch?'touch swipe':'physical wheel')+', no invisible focus');
await c.close();
}}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
