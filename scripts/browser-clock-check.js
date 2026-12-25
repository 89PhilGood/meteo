const fs = require("fs");
const http = require("http");
const path = require("path");
const { chromium } = require("playwright");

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
  { name: "iphone-14-portrait", width: 390, height: 844, ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "iphone-14-landscape", width: 844, height: 390, ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "iphone-se-portrait", width: 375, height: 667, ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "ipad-air-landscape", width: 1180, height: 820, ua: "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "ipad-mini-2-landscape", width: 1024, height: 768, kind: "tablet", ua: "Mozilla/5.0 (iPad; CPU OS 12_5_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1.2 Mobile/15E148 Safari/604.1" },
  { name: "ipad-mini-2-portrait", width: 768, height: 1024, kind: "tablet", ua: "Mozilla/5.0 (iPad; CPU OS 12_5_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1.2 Mobile/15E148 Safari/604.1" },
  { name: "ipad-mini-1-landscape", width: 1024, height: 768, kind: "tablet", ua: "Mozilla/5.0 (iPad; CPU OS 9_3_5 like Mac OS X) AppleWebKit/601.1.46 (KHTML, like Gecko) Version/9.0 Mobile/13G36 Safari/601.1" },
  { name: "ipad-mini-1-portrait", width: 768, height: 1024, kind: "tablet", ua: "Mozilla/5.0 (iPad; CPU OS 9_3_5 like Mac OS X) AppleWebKit/601.1.46 (KHTML, like Gecko) Version/9.0 Mobile/13G36 Safari/601.1" },
  { name: "desktop-laptop", width: 1366, height: 768, kind: "desktop", ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" },
  { name: "desktop-full-hd", width: 1920, height: 1080, kind: "desktop", ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Version/18.0 Safari/605.1.15" }
];
const styles = ["classic", "flip", "analog", "roman", "split", "studio", "minimal"];
const expected = {
  classic: { time: true, flip: false, analog: false, split: false, bar: true },
  flip: { time: false, flip: true, analog: false, split: false, bar: true },
  analog: { time: false, flip: false, analog: true, split: false, bar: false },
  roman: { time: false, flip: false, analog: true, split: false, bar: false },
  split: { time: false, flip: false, analog: false, split: true, bar: false },
  studio: { time: true, flip: false, analog: false, split: false, bar: true },
  minimal: { time: true, flip: false, analog: false, split: false, bar: false }
};

(async () => {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const base = "http://127.0.0.1:" + server.address().port + "/";
  const browser = await chromium.launch({ headless: true });
  const failures = [];
  let screenshots = 0;
  try {
    for (const device of devices) {
      for (const style of styles) {
        const context = await browser.newContext({
          viewport: { width: device.width, height: device.height },
          deviceScaleFactor: 1,
          isMobile: device.kind === "phone" || device.kind === "tablet",
          hasTouch: device.kind !== "desktop",
          userAgent: device.ua,
          serviceWorkers: "block",
          reducedMotion: "no-preference"
        });
        const page = await context.newPage();
        const pageErrors = [];
        page.on("pageerror", error => pageErrors.push(error.message));
        await page.addInitScript(clockStyle => {
          let saved = {};
          try { saved = JSON.parse(localStorage.getItem("meteoBentoSettings") || "{}"); } catch (_) {}
          localStorage.setItem("meteoBentoSettings", JSON.stringify({ ...saved, clockStyle, dashboardLayout: "classic", marketView: "rates", lang: "ru" }));
          if (!sessionStorage.getItem("__dailyhubAlarmTestSeeded")) {
            localStorage.setItem("meteoAlarm", JSON.stringify({ enabled: true, time: "07:35", sound: "classic" }));
            sessionStorage.setItem("__dailyhubAlarmTestSeeded", "1");
          }
          window.__dailyhubClockBarRafRequests=0;
          window.__dailyhubAnalogRafRequests=0;
          const nativeRaf=window.requestAnimationFrame.bind(window);
          window.requestAnimationFrame=callback=>{
            if(callback&&callback.name==="renderClockSecondBarFrame")window.__dailyhubClockBarRafRequests++;
            if(callback&&callback.name==="runAnalogClockFrame")window.__dailyhubAnalogRafRequests++;
            return nativeRaf(callback);
          };
        }, style);
        await page.route("**/*", route => route.request().url().startsWith(base) ? route.continue() : route.abort());
        await page.goto(base, { waitUntil: "domcontentloaded", timeout: 20000 });
        await page.waitForTimeout(650);

        const layout = await page.evaluate(() => {
          const visible = selector => {
            const element = document.querySelector(selector);
            if (!element) return false;
            const style = getComputedStyle(element);
            return style.display !== "none" && style.visibility !== "hidden" && element.getClientRects().length > 0;
          };
          const card = document.querySelector(".card-clock");
          const rect = element => {
            const r = element.getBoundingClientRect();
            return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
          };
          const bar = document.getElementById("clockSecBar");
          const barStyle = bar ? getComputedStyle(bar) : null;
          const date = document.getElementById("dateText");
          const time = document.getElementById("clockHM");
          const timeBlock = document.querySelector(".card-clock .time-block");
          const timeRect = time.getBoundingClientRect();
          const timeBlockRect = timeBlock.getBoundingClientRect();
          return {
            clockStyle: document.documentElement.dataset.clockStyle,
            alarmIndicator: visible("#alarmIndicator"),
            alarmIndicatorText: document.getElementById("alarmIndicatorTime")?.textContent || "",
            card: rect(card),
            cardScrollWidth: card.scrollWidth,
            cardClientWidth: card.clientWidth,
            timeText: rect(time),
            timeContainer: rect(timeBlock),
            time: visible(".card-clock .time-block"),
            flip: visible(".card-clock .flip-clock"),
            analog: visible(".card-clock .analog-clock"),
            split: visible(".card-clock .split-clock"),
            bar: visible(".card-clock .clock-progress-wrap"),
            barAnimation: barStyle && barStyle.animationName,
            barDuration: barStyle && barStyle.animationDuration,
            timeOverflow: visible(".card-clock .time-block") && (timeRect.left < timeBlockRect.left - 1 || timeRect.right > timeBlockRect.right + 1),
            dateOverflow: date.scrollWidth > date.clientWidth + 2,
            hands: ["analogHour", "analogMinute", "analogSecond"].map(id => document.getElementById(id)?.getAttribute("transform") || ""),
            reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches
          };
        });
        const want = expected[style];
        if (!layout.alarmIndicator) failures.push(device.name + "/" + style + ": enabled alarm indicator is hidden");
        if (layout.alarmIndicatorText !== "07:35") failures.push(device.name + "/" + style + ": alarm indicator time mismatch (" + layout.alarmIndicatorText + ")");
        for (const key of ["time", "flip", "analog", "split", "bar"]) {
          if (layout[key] !== want[key]) failures.push(device.name + "/" + style + ": unexpected visibility for " + key + " " + JSON.stringify(layout));
        }
        if (layout.clockStyle !== style) failures.push(device.name + "/" + style + ": selected style was not applied (" + layout.clockStyle + ")");
        if (layout.card.left < -1 || layout.card.right > device.width + 1 || layout.card.width <= 0) failures.push(device.name + "/" + style + ": clock card is outside viewport " + JSON.stringify(layout.card));
        if (layout.cardScrollWidth > layout.cardClientWidth + 2) failures.push(device.name + "/" + style + ": horizontal overflow in clock card " + layout.cardScrollWidth + "/" + layout.cardClientWidth);
        if (layout.timeOverflow || layout.dateOverflow) failures.push(device.name + "/" + style + ": clock text overflows its layout " + JSON.stringify(layout));
        if (want.bar && layout.barAnimation !== "none") failures.push(device.name + "/" + style + ": seconds bar must be driven by the frame-synced clock loop, not a competing CSS animation " + JSON.stringify(layout));
        const initialBarRaf=await page.evaluate(()=>window.__dailyhubClockBarRafRequests||0);
        if((initialBarRaf>0)!==want.bar) failures.push(device.name+"/"+style+": hidden/visible seconds bar RAF state is incorrect "+JSON.stringify({requests:initialBarRaf,expectedVisible:want.bar}));

        const lifecycle=await page.evaluate(async()=>{
          const bar=window.__dailyhubClockBarRafRequests||0;
          const analog=window.__dailyhubAnalogRafRequests||0;
          const setHidden=value=>{
            Object.defineProperty(document,"hidden",{configurable:true,value});
            document.dispatchEvent(new Event("visibilitychange"));
          };
          setHidden(true);
          await new Promise(resolve=>setTimeout(resolve,100));
          const hiddenBar=window.__dailyhubClockBarRafRequests||0;
          const hiddenAnalog=window.__dailyhubAnalogRafRequests||0;
          setHidden(false);
          await new Promise(resolve=>setTimeout(resolve,100));
          return {
            barBefore:bar,analogBefore:analog,
            barPaused:hiddenBar===bar,analogPaused:hiddenAnalog===analog,
            barResumed:(window.__dailyhubClockBarRafRequests||0)>hiddenBar,
            analogResumed:(window.__dailyhubAnalogRafRequests||0)>hiddenAnalog
          };
        });
        if(want.bar&&!lifecycle.barPaused)failures.push(device.name+"/"+style+": seconds bar kept requesting frames while the page was hidden "+JSON.stringify(lifecycle));
        if(want.analog&&!lifecycle.analogPaused)failures.push(device.name+"/"+style+": analog clock kept requesting frames while the page was hidden "+JSON.stringify(lifecycle));
        if(want.bar&&!lifecycle.barResumed)failures.push(device.name+"/"+style+": seconds bar did not resume after the page became visible "+JSON.stringify(lifecycle));
        if(want.analog&&!lifecycle.analogResumed)failures.push(device.name+"/"+style+": analog clock did not resume after the page became visible "+JSON.stringify(lifecycle));

        if (want.bar) {
          const movement = await page.evaluate(async () => {
            const bar = document.getElementById("clockSecBar");
            const scale = () => {
              const transform = getComputedStyle(bar).transform;
              if (!transform || transform === "none") return 0;
              const match = transform.match(/^matrix\(([^,]+)/);
              return match ? Number(match[1]) : 0;
            };
            const before = scale();
            await new Promise(resolve => setTimeout(resolve, 220));
            return { before, after: scale() };
          });
          const advanced = movement.after > movement.before + 0.0001 || (movement.before > 0.98 && movement.after < 0.03);
          if (!advanced) failures.push(device.name + "/" + style + ": seconds bar did not advance smoothly " + JSON.stringify(movement));
        }

        if (want.analog) {
          const movement = await page.evaluate(async () => {
            const hand = document.getElementById("analogSecond");
            const before = hand.getAttribute("transform");
            await new Promise(resolve => setTimeout(resolve, 220));
            return { before, after: hand.getAttribute("transform") };
          });
          if (movement.before === movement.after) failures.push(device.name + "/" + style + ": analog second hand did not move between animation frames " + JSON.stringify(movement));
        }

        const clockOnly = await page.evaluate(async () => {
          const points = scale => {
            const base = [{x:0,y:0},{x:100,y:0},{x:50,y:86}];
            return base.map(point => ({
              clientX: 200 + (point.x - 50) * scale,
              clientY: 200 + (point.y - 29) * scale
            }));
          };
          const dispatchTouches = (type, touches) => {
            const event = new Event(type, { bubbles:true, cancelable:true });
            Object.defineProperty(event, "touches", { value:touches });
            window.dispatchEvent(event);
            return event.defaultPrevented;
          };
          const gesture = (from, to) => {
            const start = points(from);
            /* Model iOS Safari's real sequence: one finger, then two, then three. */
            dispatchTouches("touchstart", [start[0]]);
            dispatchTouches("touchstart", start.slice(0,2));
            const startPrevented = dispatchTouches("touchstart", start);
            const movePrevented = dispatchTouches("touchmove", points(to));
            dispatchTouches("touchend", []);
            return { startPrevented, movePrevented };
          };
          const visible = selector => {
            const element = document.querySelector(selector);
            if (!element) return false;
            const style = getComputedStyle(element);
            return style.display !== "none" && style.visibility !== "hidden" && element.getClientRects().length > 0;
          };
          const faces = {
            classic:".card-clock .time-block", studio:".card-clock .time-block",
            minimal:".card-clock .time-block", flip:".card-clock .flip-clock",
            split:".card-clock .split-clock", analog:".card-clock .analog-clock",
            roman:".card-clock .analog-clock"
          };
          const faceSelectors = [".card-clock .time-block",".card-clock .flip-clock",".card-clock .split-clock",".card-clock .analog-clock"];
          const snapshot = () => {
            const card = document.querySelector(".card-clock");
            const r = card.getBoundingClientRect();
            const selected = document.querySelector(faces[document.documentElement.dataset.clockStyle]);
            const face = selected.getBoundingClientRect();
            const hm = document.getElementById("clockHM");
            const flipDigit = document.querySelector(".flip-digit");
            const splitNumber = document.querySelector(".split-number");
            const analog = document.querySelector(".analog-clock");
            return {
              mode:document.body.classList.contains("clock-only-mode") &&
                document.documentElement.classList.contains("clock-only-mode"),
              card:{left:r.left,top:r.top,width:r.width,height:r.height},
              visibleFaces:faceSelectors.filter(visible).length,
              selectedVisible:visible(faces[document.documentElement.dataset.clockStyle]),
              face:{left:face.left,top:face.top,right:face.right,bottom:face.bottom,width:face.width,height:face.height},
              selectedFontSize:document.documentElement.dataset.clockStyle==="flip"
                ?parseFloat(getComputedStyle(flipDigit).fontSize)
                :document.documentElement.dataset.clockStyle==="split"
                  ?parseFloat(getComputedStyle(splitNumber).fontSize)
                  :document.documentElement.dataset.clockStyle==="analog"||document.documentElement.dataset.clockStyle==="roman"
                    ?analog.getBoundingClientRect().width
                    :parseFloat(getComputedStyle(hm).fontSize)
            };
          };
          const spreadEvents = gesture(1,2.5);
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          const expanded = snapshot();
          const barRafInClockOnly=window.__dailyhubClockBarRafRequests||0;

          document.body.classList.add("air-alert-active");
          const alertBorder = getComputedStyle(document.body,"::after").borderTopWidth;
          document.body.classList.remove("air-alert-active");

          const alarmModal = document.getElementById("alarmModal");
          let alarmOpenDisplay="not-installed",alarmClosedDisplay="not-installed";
          if(alarmModal){
            alarmModal.classList.add("open");
            alarmOpenDisplay=getComputedStyle(alarmModal).display;
            alarmModal.classList.remove("open");
            alarmClosedDisplay=getComputedStyle(alarmModal).display;
          }

          const alarmRinging = document.getElementById("alarmRinging");
          let ringingOpenDisplay="not-installed",ringingClosedDisplay="not-installed";
          if(alarmRinging){
            alarmRinging.classList.add("open");
            ringingOpenDisplay=getComputedStyle(alarmRinging).display;
            alarmRinging.classList.remove("open");
            ringingClosedDisplay=getComputedStyle(alarmRinging).display;
          }

          const pinchEvents = gesture(2.5,1);
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          const restored = {
            mode:document.body.classList.contains("clock-only-mode"),
            rootMode:document.documentElement.classList.contains("clock-only-mode")
          };
          const barRafAfterRestore=window.__dailyhubClockBarRafRequests||0;
          return {expanded,restored,spreadEvents,pinchEvents,alertBorder,alarmOpenDisplay,alarmClosedDisplay,ringingOpenDisplay,ringingClosedDisplay,barRafInClockOnly,barRafAfterRestore};
        });
        const full = clockOnly.expanded;
        if (!clockOnly.spreadEvents.startPrevented || !clockOnly.spreadEvents.movePrevented) failures.push(device.name + "/" + style + ": Safari three-finger spread was not captured before native zoom " + JSON.stringify(clockOnly.spreadEvents));
        if (!clockOnly.pinchEvents.startPrevented || !clockOnly.pinchEvents.movePrevented) failures.push(device.name + "/" + style + ": Safari three-finger pinch was not captured before native zoom " + JSON.stringify(clockOnly.pinchEvents));
        if (!full.mode) failures.push(device.name + "/" + style + ": three-finger spread did not enable clock-only mode " + JSON.stringify(clockOnly));
        if (clockOnly.restored.mode || clockOnly.restored.rootMode) failures.push(device.name + "/" + style + ": three-finger pinch did not restore the dashboard " + JSON.stringify(clockOnly.restored));
        if (full.visibleFaces !== 1 || !full.selectedVisible) failures.push(device.name + "/" + style + ": full-screen mode must show exactly the selected clock face " + JSON.stringify(full));
        if (Math.abs(full.card.left) > 1 || Math.abs(full.card.top) > 1 || full.card.width < device.width - 2 || full.card.height < device.height - 2) failures.push(device.name + "/" + style + ": clock card does not cover the full viewport " + JSON.stringify(full.card));
        if (full.face.left < -2 || full.face.top < -2 || full.face.right > device.width + 2 || full.face.bottom > device.height + 2) failures.push(device.name + "/" + style + ": selected clock face is clipped " + JSON.stringify(full.face));
        if (full.selectedFontSize < 64) failures.push(device.name + "/" + style + ": selected clock face is not enlarged in full-screen mode " + JSON.stringify(full));
        if (clockOnly.alertBorder !== "3px") failures.push(device.name + "/" + style + ": air-alert frame is missing in clock-only mode " + JSON.stringify(clockOnly));
        if (clockOnly.alarmOpenDisplay !== "not-installed" && (clockOnly.alarmOpenDisplay === "none" || clockOnly.alarmClosedDisplay !== "none")) failures.push(device.name + "/" + style + ": alarm setup dialog does not open and close correctly in clock-only mode " + JSON.stringify(clockOnly));
        if (clockOnly.ringingOpenDisplay !== "not-installed" && (clockOnly.ringingOpenDisplay === "none" || clockOnly.ringingClosedDisplay !== "none")) failures.push(device.name + "/" + style + ": ringing alarm dialog does not open and close correctly in clock-only mode " + JSON.stringify(clockOnly));
        if(clockOnly.barRafInClockOnly<=initialBarRaf) failures.push(device.name+"/"+style+": visible seconds bar did not resume in clock-only mode "+JSON.stringify(clockOnly));
        if(!want.bar&&clockOnly.barRafAfterRestore>clockOnly.barRafInClockOnly+1) failures.push(device.name+"/"+style+": hidden seconds bar kept requesting animation frames after leaving clock-only mode "+JSON.stringify(clockOnly));
        if (pageErrors.length) failures.push(device.name + "/" + style + ": JavaScript errors " + pageErrors.join(" | "));
        const fullScreenFile = path.join(screenshotDir, "clock-only-" + device.name + "-" + style + ".png");
        await page.evaluate(() => {
          const base = [{x:0,y:0},{x:100,y:0},{x:50,y:86}];
          const dispatch = (type,scale) => {
            const touches = base.map(point => ({clientX:200+(point.x-50)*scale,clientY:200+(point.y-29)*scale}));
            const event = new Event(type,{bubbles:true,cancelable:true});
            Object.defineProperty(event,"touches",{value:type==="touchend"?[]:touches});
            window.dispatchEvent(event);
          };
          dispatch("touchstart",1);
          dispatch("touchmove",2.5);
          dispatch("touchend",2.5);
        });
        await page.screenshot({ path: fullScreenFile, fullPage: true });
        screenshots++;

        const file = path.join(screenshotDir, "clock-" + device.name + "-" + style + ".png");
        await page.screenshot({ path: file, fullPage: true });
        screenshots++;
        await page.evaluate(() => localStorage.setItem("meteoAlarm", JSON.stringify({ enabled: false, time: "07:35", sound: "classic" })));
        await page.reload({ waitUntil: "domcontentloaded", timeout: 20000 });
        await page.waitForTimeout(350);
        const disabledIndicatorVisible = await page.evaluate(() => {
          const element = document.getElementById("alarmIndicator");
          if (!element) return true;
          const style = getComputedStyle(element);
          return !element.hidden && style.display !== "none" && style.visibility !== "hidden" && element.getClientRects().length > 0;
        });
        if (disabledIndicatorVisible) failures.push(device.name + "/" + style + ": alarm indicator remains visible when alarm is disabled");
        if (pageErrors.length) failures.push(device.name + "/" + style + ": JavaScript errors after alarm state reload " + pageErrors.join(" | "));
        await context.close();
        console.log("PASS", device.name, style, JSON.stringify({ width: layout.card.width, height: layout.card.height, bar: layout.bar, analog: layout.analog, alarmTime: layout.alarmIndicatorText, alarmHiddenWhenDisabled: !disabledIndicatorVisible }));
      }
    }
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
  console.log("Clock style screenshots:", screenshots);
  if (failures.length) {
    console.error("CLOCK VISUAL / MOTION FAILURES:\n" + failures.join("\n"));
    process.exitCode = 1;
  } else {
    console.log("All seven clock styles passed on all phone, tablet, and desktop profiles.");
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
  server.close();
});
