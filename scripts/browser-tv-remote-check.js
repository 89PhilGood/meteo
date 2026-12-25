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
  const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:["--no-sandbox"]});
  try{
    for(const [width,height] of [[960,540],[1280,720],[1920,1080],[3840,2160]].filter(([w,h])=>!process.env.DH_TV_HEIGHT||Number(process.env.DH_TV_HEIGHT)===h)){
      const context=await browser.newContext({viewport:{width,height},serviceWorkers:"block",userAgent:"Mozilla/5.0 (Linux; Android 14; Google TV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"});
      const page=await context.newPage(),errors=[];
      page.on("pageerror",err=>errors.push(err.message));
      await page.addInitScript(layout=>localStorage.setItem("meteoBentoSettings",JSON.stringify({dashboardLayout:layout})),process.env.DH_TV_LAYOUT||"classic");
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
      const assertStaticFocus=async()=>{const state=await page.evaluate(()=>{const el=document.activeElement,c=getComputedStyle(el);return {id:el.id||el.dataset.settingsCategory||el.className,outline:c.outlineStyle,outlineWidth:parseFloat(c.outlineWidth),outlineColor:c.outlineColor,theme:document.documentElement.dataset.theme,transform:c.transform,filter:c.filter,animation:c.animationName,rect:el.getBoundingClientRect().toJSON()}});assert.ok(state.outline!=="none"&&state.outlineWidth>=3,"visible focus "+JSON.stringify(state));assert.equal(state.transform,"none","focus must not scale");assert.equal(state.filter,"none","focus must not blur/change brightness");assert.equal(state.animation,"none","focus must not pulse");assert.equal(state.outlineColor,state.theme==="light"?"rgb(7, 87, 119)":"rgb(110, 220, 255)","TV focus is cool cyan, not the yellow alert color");};
      const press=async key=>{await page.keyboard.press(key);await page.waitForTimeout(55);};
      await assertStaticFocus();
      const alertColors=await page.evaluate(()=>["air-alert-yellow","air-alert-active"].map(className=>{
        document.body.classList.add(className);
        const dashboard=getComputedStyle(document.querySelector(".dashboard"),"::after"),status=getComputedStyle(document.getElementById("airAlertStatus")),focus=getComputedStyle(document.activeElement);
        const out={frame:dashboard.borderTopColor,alert:status.backgroundColor,focus:focus.outlineColor};
        document.body.classList.remove(className);return out;
      }));
      assert.notEqual(alertColors[0].frame,alertColors[1].frame,"red and yellow alert frames remain distinct");for(const c of alertColors){assert.notEqual(c.focus,c.frame);assert.notEqual(c.focus,c.alert,"TV focus is visually distinct from alert pill and border");}
      assert.equal(await page.locator("#calendarPrevMonth").isVisible(),false,"TV calendar arrows hidden until calendar selected");
      assert.equal(await page.locator("#calendarMonthLabel").getAttribute("tabindex"),"-1","TV uses contextual arrows, not a second invisible keyboard target");
      const open=id=>page.locator("#"+id).evaluate(el=>el.classList.contains("open"));
      const back=()=>page.evaluate(()=>window.dailyhubHandleBack());
      // The complete settings path uses no mouse or synthetic .click().
      await press("ArrowRight");
      assert.equal(await focus(),"weatherCard");await assertStaticFocus();
      await press("ArrowDown");
      assert.ok(["financeCard","fuelCard"].includes(await focus()));
      await press("ArrowDown");
      assert.ok(["refreshNowBtn","globalSettingsBtn","airAlertStatus"].includes(await focus()),"market → bottom bar");
      for(let i=0;i<3&&await focus()!=="globalSettingsBtn";i++)await press("ArrowRight");
      assert.equal(await focus(),"globalSettingsBtn");await assertStaticFocus();
      if(process.env.DH_TV_SCREENSHOTS&&height===1080)await page.screenshot({path:process.env.DH_TV_SCREENSHOTS+"/tv-gear-focus-"+(process.env.DH_TV_LAYOUT||"classic")+".png"});
      await press("Enter");
      await page.waitForFunction(()=>document.activeElement.id==="gsLang");
      assert.equal(await open("globalSettings"),true);await assertStaticFocus();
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
            if(active==="gsScreenDiagnosticsToggle"&&height>=1080){
              const metrics=await page.locator("#gsScreenDiagnosticsContent").evaluate(el=>({label:parseFloat(getComputedStyle(el.querySelector("dt")).fontSize),value:parseFloat(getComputedStyle(el.querySelector("dd")).fontSize)}));
              assert.ok(metrics.label>=(height===2160?23:16)&&metrics.value>=(height===2160?26:18),JSON.stringify(metrics));
              // Screenshot after the next arrow actually scrolls the values into view.
            }
          }
          if(active==="gsScreenDiagnosticsContent"){
            await assertStaticFocus();
            if(process.env.DH_TV_SCREENSHOTS&&height===1080)await page.screenshot({path:process.env.DH_TV_SCREENSHOTS+"/tv-diagnostics-"+(process.env.DH_TV_LAYOUT||"classic")+".png"});
          }
          if(active.startsWith("fuel-network:")&&!seen.has("network-refresh-verified")){
            // Trigger the exact render path used by a data refresh without a
            // real network or a delayed timer, and ensure focus survives.
            await page.evaluate(()=>window.dispatchEvent(new Event("meteo-language-change")));
            assert.equal(await focus(),active,"background rerender must retain focused network");
            seen.add("network-refresh-verified");
          }
          const scrollInfo=await page.locator("#globalSettings .settings-sheet").evaluate(el=>({top:el.scrollTop,overflow:el.scrollHeight>el.clientHeight+2}));scroll=Math.max(scroll,scrollInfo.top);overflowSeen=overflowSeen||scrollInfo.overflow;
          if(active===last)break;
          last=active;const visibleFocus=await page.evaluate(()=>{const sheet=document.querySelector("#globalSettings .settings-sheet"),s=sheet.getBoundingClientRect(),a=document.activeElement,e=a.getBoundingClientRect(),header=document.querySelector("#globalSettings .settings-top");return e.bottom<=s.bottom+2&&e.top>=s.top-2&&e.left>=s.left-2&&e.right<=s.right+2&&(header.contains(a)||e.top>=header.getBoundingClientRect().bottom-2)});assert.ok(visibleFocus,"focused control should scroll into view: "+active);await press("ArrowDown");
        }
        // Left returns to the active sidebar item; if the bottom control is a
        // text field, Up traverses back until the active sidebar is focused.
        await press("ArrowLeft");for(let i=0;i<100&&await focus()!=="category:"+category;i++)await press("ArrowUp");
        assert.equal(await focus(),"category:"+category);
        if(category!=="weather")await press("ArrowDown");
      }
      for(const id of ["gsDashboardLayout","gsFuelStationSearch","gsFuelNearMe","gsClockStyle","gsCustomText","weatherModeSelect","horizonFullClock","gsScreenDiagnosticsContent"])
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
      assert.equal(await page.locator("#calendarPrevMonth").isVisible(),true,"TV contextual arrows appear on calendar focus");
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
      assert.equal(await page.locator("#calendarPrevMonth").isVisible(),false,"TV arrows hide when remote leaves calendar");
      await press("Enter");assert.equal(await open("alarmModal"),true);assert.equal(await focus(),"alarmHourDown");await assertStaticFocus();
      const hourBefore=await page.locator("#alarmHourInput").inputValue();await press("Enter");
      assert.equal(Number(await page.locator("#alarmHourInput").inputValue()),(Number(hourBefore)+23)%24);
      await press("ArrowRight");assert.equal(await focus(),"alarmHourUp");await press("Enter");assert.equal(await page.locator("#alarmHourInput").inputValue(),hourBefore);
      assert.equal(await back(),true);assert.equal(await open("alarmModal"),false);
      await press("Enter");assert.equal(await open("alarmModal"),true);
      await press("Backspace");assert.equal(await open("alarmModal"),false);
      await press("ArrowRight");await press("Enter");
      assert.equal(await open("weatherDetailsModal"),true);await assertStaticFocus();
      // The visible Close button must restore to the card, not the hidden CTA.
      assert.equal(await focus(),"closeWeatherDetails");await press("Enter");assert.equal(await focus(),"weatherCard");assert.equal(await open("weatherDetailsModal"),false);
      await press("Enter");assert.equal(await open("weatherDetailsModal"),true);assert.equal(await back(),true);assert.equal(await focus(),"weatherCard");
      await press("ArrowDown");if(await focus()==="financeCard")await press("ArrowRight");assert.equal(await focus(),"fuelCard");
      await press("Enter");assert.equal(await open("globalSettings"),true);assert.equal(await focus(),"gsFuelType");
      assert.equal(await page.locator("#settingsPane-fuel").isVisible(),true);
      // Right from an unselected category chooses that category before entry.
      await press("ArrowLeft");assert.equal(await focus(),"category:fuel");await press("ArrowUp");assert.equal(await focus(),"category:appearance");await press("ArrowRight");
      assert.equal(await page.locator("#settingsPane-appearance").isVisible(),true);assert.equal(await focus(),"gsTheme");
      if(process.env.DH_TV_SCREENSHOTS&&height===1080){await page.screenshot({path:process.env.DH_TV_SCREENSHOTS+"/tv-settings-focus-"+(process.env.DH_TV_LAYOUT||"classic")+".png"});}
      // The setting is an actual app control, and the next D-pad step must
      // retain a high-contrast focus outline in the opposite theme.
      await page.locator("#gsTheme").selectOption("light");await press("ArrowDown");await assertStaticFocus();
      if(process.env.DH_TV_SCREENSHOTS&&height===1080)await page.screenshot({path:process.env.DH_TV_SCREENSHOTS+"/tv-settings-light-"+(process.env.DH_TV_LAYOUT||"classic")+".png"});
      await page.locator("#gsTheme").selectOption("dark");
      assert.equal(await back(),true);assert.equal(await focus(),"fuelCard");
      await press("ArrowLeft");assert.equal(await focus(),"financeCard");await press("Enter");assert.equal(await focus(),"refreshNowBtn");
      await assertStaticFocus();
      if(process.env.DH_TV_SCREENSHOTS&&height===1080)await page.screenshot({path:process.env.DH_TV_SCREENSHOTS+"/tv-footer-focus-"+(process.env.DH_TV_LAYOUT||"classic")+".png"});
      assert.equal(await back(),false,"dashboard Back remains system navigation");
      assert.deepEqual(errors,[]);
      console.log("PASS TV remote",width+"x"+height,"settings controls",seen.size,"scroll",scroll);
      await context.close();
    }
  }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(err=>{console.error(err);server.close();process.exitCode=1;});
