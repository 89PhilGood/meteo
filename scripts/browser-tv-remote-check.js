// Real Chromium keyboard events model a TV D-pad, OK and Back.
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const root = process.cwd();
const server = http.createServer((req,res)=>{
  const pathname=new URL(req.url,"http://127.0.0.1").pathname;
  const file=path.resolve(root,pathname==="/"?"index.html":pathname.slice(1));
  if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
  fs.readFile(file,(err,data)=>{
    if(err){res.writeHead(404);res.end();return;}
    res.setHeader("Content-Type",file.endsWith(".html")?"text/html; charset=utf-8":"application/octet-stream");
    res.end(data);
  });
});
(async()=>{
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  const base="http://127.0.0.1:"+server.address().port+"/";
  const browser=await chromium.launch({headless:true});
  try{
    for(const [width,height] of [[960,540],[1280,720],[1920,1080],[3840,2160]]){
      const context=await browser.newContext({viewport:{width,height},serviceWorkers:"block",userAgent:"Mozilla/5.0 (Linux; Android 14; Google TV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"});
      const page=await context.newPage(),errors=[];
      page.on("pageerror",err=>errors.push(err.message));
      await page.addInitScript(()=>localStorage.setItem("meteoBentoSettings",JSON.stringify({dashboardLayout:"classic"})));
      // Pin a current dated fixture so CI does not depend on whether the
      // generated market file is present, and exercise populated fuel controls.
      const now=new Date().toISOString(),networks=["OKKO","WOG","UPG","SOCAR","KLO","БРСМ","Motto","AMIC","BVS","Укрнафта","Marshal","Avantage"];
      await page.route("**/*",route=>{
        const url=route.request().url();
        if(url.startsWith(base+"fuel-prices.json"))return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({
          updated_utc:now,prices:networks.map((network,i)=>({network,fuel:"a95",avg_uah:60+i,date:now.slice(0,10)}))
        })});
        return url.startsWith(base)?route.continue():route.abort();
      });
      await page.goto(base+"?tv=1",{waitUntil:"load"});
      await page.waitForFunction(()=>document.activeElement?.id==="card-clock");
      await page.waitForFunction(()=>document.querySelectorAll("#gsFuelNetworks input").length===12);
      const focus=()=>page.evaluate(()=>{
        const el=document.activeElement;
        if(el.dataset.settingsCategory)return "category:"+el.dataset.settingsCategory;
        if(el.id)return el.id;
        if(el.classList.contains("card-calendar"))return "card-calendar";
        if(el.closest("#gsFuelNetworks"))return "fuel-network:"+el.value;
        return "control:"+Array.prototype.indexOf.call(document.querySelectorAll("*"),el);
      });
      const press=async key=>{await page.keyboard.press(key);await page.waitForTimeout(85);};
      const open=id=>page.locator("#"+id).evaluate(el=>el.classList.contains("open"));
      const back=()=>page.evaluate(()=>window.dailyhubHandleBack());
      // The complete settings path uses no mouse or synthetic .click().
      await press("ArrowRight");
      assert.equal(await focus(),"weatherCard");
      await press("ArrowDown");
      assert.ok(["financeCard","fuelCard"].includes(await focus()));
      await press("ArrowDown");
      assert.ok(["refreshNowBtn","globalSettingsBtn","airAlertStatus"].includes(await focus()),"market → bottom bar");
      for(let i=0;i<3&&await focus()!=="globalSettingsBtn";i++)await press("ArrowRight");
      assert.equal(await focus(),"globalSettingsBtn");
      await press("Enter");
      await page.waitForFunction(()=>document.activeElement.id==="gsLang");
      assert.equal(await open("globalSettings"),true);
      await press("Enter");await press("Escape");await press("ArrowDown");
      assert.notEqual(await focus(),"gsLang","select cancellation cannot trap focus");
      await press("ArrowUp");
      assert.equal(await focus(),"gsLang");
      await press("Enter");await press("Enter");await press("ArrowDown");
      assert.notEqual(await focus(),"gsLang","same select option cannot trap focus");
      const seen=new Set([await focus()]);let scroll=0,last="",overflowSeen=false;
      // Navigate sidebar via real keys, enter each category, and expand the two
      // fuel disclosures + appearance advanced controls on demand.
      await press("ArrowLeft");assert.equal(await focus(),"category:panel");
      for(const category of ["panel","appearance","fuel","calendar","alert","news","weather"]){
        assert.equal(await focus(),"category:"+category);await press("Enter");await press("ArrowRight");
        last="";
        for(let i=0;i<100;i++){
          const active=await focus();seen.add(active);
          if(["gsFuelNetworksToggle","gsFuelStationsTitle","gsAppearanceAdvancedToggle","gsScreenModesToggle","gsScreenDiagnosticsToggle"].includes(active)){
            const expanded=await page.locator("#"+active).getAttribute("aria-expanded");if(expanded==="false")await press("Enter");
          }
          const scrollInfo=await page.locator("#globalSettings .settings-sheet").evaluate(el=>({top:el.scrollTop,overflow:el.scrollHeight>el.clientHeight+2}));scroll=Math.max(scroll,scrollInfo.top);overflowSeen=overflowSeen||scrollInfo.overflow;
          if(active===last)break;
          last=active;const visibleFocus=await page.evaluate(()=>{const s=document.querySelector("#globalSettings .settings-sheet").getBoundingClientRect(),e=document.activeElement.getBoundingClientRect();return e.bottom<=s.bottom+2&&e.top>=s.top-2&&e.left>=s.left-2&&e.right<=s.right+2});assert.ok(visibleFocus,"focused control should scroll into view: "+active);await press("ArrowDown");
        }
        // Left returns to the active sidebar item; if the bottom control is a
        // text field, Up traverses back until the active sidebar is focused.
        await press("ArrowLeft");for(let i=0;i<100&&await focus()!=="category:"+category;i++)await press("ArrowUp");
        assert.equal(await focus(),"category:"+category);
        if(category!=="weather")await press("ArrowDown");
      }
      for(const id of ["gsDashboardLayout","gsFuelStationSearch","gsClockStyle","gsCustomText","weatherModeSelect","horizonFullClock"])
        assert.ok(seen.has(id),"D-pad should reach "+id);
      assert.ok([...seen].filter(x=>x.startsWith("fuel-network:")).length===12,"all network checkboxes must be reachable");
      if(height<=720&&overflowSeen)assert.ok(scroll>0,"expanded fuel settings must scroll on the small TV viewport");
      assert.equal(await back(),true);
      assert.equal(await open("globalSettings"),false);
      assert.equal(await focus(),"globalSettingsBtn");
      // Navigate back to the calendar via the market cards; this is still key-only.
      for(let i=0;i<4&&!(await focus()).includes("card-calendar");i++){
        const current=await focus();
        await press(["globalSettingsBtn","refreshNowBtn","airAlertStatus"].includes(current)?"ArrowUp":"ArrowLeft");
      }
      if(!(await focus()).includes("card-calendar")){
        for(let i=0;i<4&&await focus()!=="card-clock";i++)
          await press(await focus()==="weatherCard"?"ArrowLeft":"ArrowUp");
        await press("ArrowDown");
      }
      assert.match(await focus(),/card-calendar/);
      const label=()=>page.locator("#calendarMonthLabel").textContent();
      const before=await label();
      await press("Enter");assert.equal(await focus(),"calendarNextMonth");
      await press("ArrowLeft");assert.equal(await focus(),"calendarPrevMonth");
      await press("Enter");assert.notEqual(await label(),before);
      await press("ArrowRight");assert.equal(await focus(),"calendarNextMonth");
      await press("Enter");assert.equal(await label(),before);
      await press("ArrowDown");assert.equal(await focus(),"calendarAddDate");
      await press("Enter");assert.equal(await open("personalDateModal"),true);
      assert.equal(await back(),true);assert.equal(await open("personalDateModal"),false);
      assert.equal(await back(),true);assert.match(await focus(),/card-calendar/);
      await press("ArrowUp");assert.equal(await focus(),"card-clock");
      await press("Enter");assert.equal(await open("alarmModal"),true);
      assert.equal(await back(),true);assert.equal(await open("alarmModal"),false);
      await press("Enter");assert.equal(await open("alarmModal"),true);
      await press("Backspace");assert.equal(await open("alarmModal"),false);
      await press("ArrowRight");await press("Enter");
      assert.equal(await open("weatherDetailsModal"),true);
      assert.equal(await back(),true);assert.equal(await focus(),"weatherCard");
      assert.equal(await back(),false,"dashboard Back remains system navigation");
      assert.deepEqual(errors,[]);
      console.log("PASS TV remote",width+"x"+height,"settings controls",seen.size,"scroll",scroll);
      await context.close();
    }
  }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(err=>{console.error(err);server.close();process.exitCode=1;});
