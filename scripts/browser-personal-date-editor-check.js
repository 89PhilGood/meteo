const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),{chromium,webkit}=require('playwright');
const root=process.cwd(),out=path.join(root,'layout-screenshots');
fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{
 const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/+/, '')||'index.html';
 const f=path.resolve(root,rel);
 if(!f.startsWith(root+path.sep)){res.writeHead(403);return res.end();}
 fs.readFile(f,(err,buf)=>{if(err){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':({'.html':'text/html; charset=utf-8','.js':'text/javascript','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml'})[path.extname(f)]||'application/octet-stream'});res.end(buf);});
});
const phone='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
 ipad='Mozilla/5.0 (iPad; CPU OS 12_5_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1.2 Mobile/15E148 Safari/604.1',
 tv='Mozilla/5.0 (Linux; Android 14; Google TV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const profiles=[['se-p',375,667,phone,'uk'],['se-l',667,375,phone,'ru'],['14-p',390,844,phone,'en'],['14-l',844,390,phone,'uk'],['17-p',440,956,phone,'ru'],['17-l',956,440,phone,'en'],['ipad-p',768,1024,ipad,'uk'],['ipad-l',1024,768,ipad,'ru'],['desktop',1366,768,undefined,'en'],['tv720',1280,720,tv,'uk'],['tv4k',3840,2160,tv,'en']].filter(x=>!process.env.DH_DATE_PROFILE||x[0]===process.env.DH_DATE_PROFILE);
const engines=process.env.DH_LOCAL_CHROMIUM?[['chromium',chromium,{executablePath:process.env.DH_LOCAL_CHROMIUM,args:['--no-sandbox']}]]:[['chromium',chromium,{}],['webkit',webkit,{}]];
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/';let n=0;try{for(const [engine,type,opts] of engines){const b=await type.launch({headless:true,...opts});try{
 for(const [name,w,h,ua,lang] of profiles){if(engine==='webkit'&&ua===tv)continue;for(const layout of ['horizon','classic']){
 const touch=ua===phone||ua===ipad,c=await b.newContext({viewport:{width:w,height:h},...(ua?{userAgent:ua}:{}),isMobile:touch,hasTouch:touch,deviceScaleFactor:1,serviceWorkers:'block',reducedMotion:'reduce'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 try{
 await p.route('**/*',r=>{
  if(r.request().url().startsWith(base))return r.continue();
  // Offline regression: deterministic network failure, not an actual external request.
  return r.fulfill({status:503,headers:{'Access-Control-Allow-Origin':'*','Content-Type':'application/json'},body:'{"error":"fixture unavailable"}'});
 });
 const existing=[{date:'1990-02-28',title:'Legacy event',icon:'🌻',repeatYearly:true,countAge:true},{date:'2030-04-15',title:'Other event',icon:'🎁',repeatYearly:false,countAge:false}];
 await p.addInitScript(({lang,layout,existing})=>{
  // The date editor owns no data API. All fetch calls use deterministic offline
  // fixtures, including same-origin fuel/news, so a reload cannot cancel an
  // unrelated in-flight response and generate a WebKit transport exception.
  window.fetch=()=>Promise.resolve(new Response('{"error":"fixture unavailable"}',{status:503,headers:{'Content-Type':'application/json'}}));
  if(!localStorage.getItem('meteoBentoSettings'))localStorage.setItem('meteoBentoSettings',JSON.stringify({lang,dashboardLayout:layout,news:false,facts:false}));if(!localStorage.getItem('meteoPersonalDates'))localStorage.setItem('meteoPersonalDates',JSON.stringify(existing));},{lang,layout,existing});
 await p.goto(base+(ua===tv?'?tv=1':''),{waitUntil:'load'});
 const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('meteoPersonalDates'))),modal=p.locator('#personalDateModal'),sheet=p.locator('#personalDateForm');
 await p.locator('#calendarAddDate').click();await modal.locator('#pdName').waitFor();
 const geometry=await sheet.evaluate(e=>{const r=e.getBoundingClientRect(),g=e.querySelector('.pd-editor-grid'),grid=getComputedStyle(g).gridTemplateColumns;return {x:r.x,y:r.y,w:r.width,h:r.height,sw:e.scrollWidth,cw:e.clientWidth,grid}});
 assert.ok(geometry.x>=-1&&geometry.y>=-1&&geometry.x+geometry.w<=w+1&&geometry.y+geometry.h<=h+1&&geometry.sw<=geometry.cw+2,JSON.stringify({engine,name,layout,geometry}));
 assert.equal(geometry.grid.trim().split(/\s+/).length,w>600&&w>h?2:1);
 if(w>h&&h<=480){
   const measure=()=>sheet.evaluate(e=>{const b=e.querySelector('#pdScrollBody'),r=b.getBoundingClientRect(),a=e.querySelector('.pd-actions').getBoundingClientRect(),save=e.querySelector('#pdSave').getBoundingClientRect(),cancel=e.querySelector('#pdCancel').getBoundingClientRect(),f=e.getBoundingClientRect();
     return {top:r.top,bottom:r.bottom,actionsTop:a.top,actionsBottom:a.bottom,saveTop:save.top,saveBottom:save.bottom,cancelTop:cancel.top,cancelBottom:cancel.bottom,formBottom:f.bottom,scrollHeight:b.scrollHeight,clientHeight:b.clientHeight,scrollTop:b.scrollTop};});
   let m=await measure();assert.ok(m.actionsTop>=m.bottom-1&&m.actionsBottom<=m.formBottom+1&&m.saveTop>=m.actionsTop-1&&m.cancelTop>=m.actionsTop-1&&m.saveBottom<=m.formBottom+1&&m.cancelBottom<=m.formBottom+1&&m.top<m.bottom,JSON.stringify({engine,name,layout,m}));
   await p.locator('#pdScrollBody').evaluate(e=>{e.scrollTop=e.scrollHeight});const bottom=await measure();assert.equal(bottom.actionsTop,m.actionsTop);assert.equal(bottom.actionsBottom,m.actionsBottom);
   if(m.scrollHeight>m.clientHeight+1)assert.ok(bottom.scrollTop>0);
   await p.locator('#pdScrollBody').evaluate(e=>{e.scrollTop=0});
 }
 assert.equal(await p.locator('#pdTypes button').count(),4);
 for(const preset of ['holiday','custom','anniversary','birthday']){
   const button=p.locator('[data-pd-type="'+preset+'"]');await button.click();assert.equal(await button.getAttribute('aria-pressed'),'true');
   assert.equal(await p.locator('#pdRepeat').isChecked(),preset!=='custom');assert.equal(await p.locator('#pdAge').isChecked(),preset==='birthday');
 }
 await p.locator('#pdName').fill('QA birthday');await p.locator('#pdDate').fill('2000-02-29');assert.equal(await p.locator('#pdPreviewName').textContent(),'QA birthday');assert.ok((await p.locator('#pdPreviewAge').textContent()).length>0);
 await p.locator('#pdRepeat').uncheck();assert.equal(await p.locator('#pdAge').isDisabled(),true);assert.equal(await p.locator('#pdAge').isChecked(),false);
 await p.locator('#pdRepeat').check();await p.locator('#pdAge').check();
 if(['14-l','14-p','ipad-l','tv720'].includes(name))await p.screenshot({path:path.join(out,'personal-date-'+engine+'-'+name+'-'+layout+'.png')});
 await p.locator('#pdSave').click();await modal.waitFor({state:'hidden'});let saved=await read();assert.deepEqual(saved.slice(0,2),existing);assert.deepEqual(saved[2],{date:'2000-02-29',title:'QA birthday',icon:'🎂',repeatYearly:true,countAge:true});
 await p.waitForLoadState('networkidle');await p.reload({waitUntil:'networkidle'});await p.locator('#calendarAddDate').click();
 if(ua===tv){await p.locator('#pdSavedToggle').focus();await p.keyboard.press('Enter');}else await p.locator('#pdSavedToggle').click();
 const target=p.locator('.pd-saved-item').filter({hasText:'Legacy event'});await target.waitFor();
 if(ua===tv){await target.focus();await p.keyboard.press('Enter');}else await target.click();
 assert.equal(await p.locator('#pdName').inputValue(),'Legacy event');assert.equal(await p.locator('#pdDate').inputValue(),'1990-02-28');assert.equal(await p.locator('#pdCustomEmoji').inputValue(),'🌻');
 await p.locator('#pdName').fill('Not saved');await p.locator('#pdCancel').click();assert.deepEqual(await read(),saved);
 await p.locator('#calendarAddDate').click();await p.locator('#pdSavedToggle').click();await p.locator('.pd-saved-item').filter({hasText:'Legacy event'}).click();
 await p.locator('#pdName').fill('Edited legacy event');await p.locator('#pdSave').click();await modal.waitFor({state:'hidden'});
 const edited=await read();assert.equal(edited.length,3);assert.deepEqual(edited[0],{...existing[0],title:'Edited legacy event'});assert.deepEqual(edited.slice(1),saved.slice(1));
 const backup=await p.evaluate(()=>JSON.parse(localStorage.getItem('meteoPersonalDatesBackup')));assert.equal(backup.version,1);assert.deepEqual(backup.dates,edited);
 await p.locator('#calendarAddDate').click();if(ua===tv){assert.equal(await p.evaluate(()=>window.dailyhubHandleBack()),true);}else await p.locator('#personalDateClose').click();await modal.waitFor({state:'hidden'});
 assert.deepEqual(errors,[]);n++;console.log('PASS important date',engine,name,layout,lang);
 }finally{await c.close()}
 }}
 }finally{await b.close()}}
 console.log('PASS personal date editor profiles',n)
 }finally{server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
