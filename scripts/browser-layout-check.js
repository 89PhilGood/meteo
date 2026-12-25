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
  { name: "iphone-14-portrait", width: 390, height: 844, kind: "phone", orientation: "portrait", fitViewport: true, ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "iphone-14-pro-portrait", width: 393, height: 852, kind: "phone", orientation: "portrait", ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "iphone-se-portrait", width: 375, height: 667, kind: "phone", orientation: "portrait", ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "android-compact-portrait", width: 360, height: 800, kind: "phone", orientation: "portrait", ua: "Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36" },
  { name: "android-large-portrait", width: 412, height: 915, kind: "phone", orientation: "portrait", ua: "Mozilla/5.0 (Linux; Android 15; Pixel 9 Pro) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36" },
  { name: "ipad-portrait", width: 820, height: 1180, kind: "tablet", orientation: "portrait", ua: "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "iphone-compact", width: 568, height: 320, kind: "phone", fitViewport: true, ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "iphone-14-landscape", width: 844, height: 390, kind: "phone", fitViewport: true, ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "iphone-se", width: 667, height: 375, kind: "phone", fitViewport: true, ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "android-compact", width: 640, height: 360, kind: "phone", fitViewport: true, ua: "Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36" },
  { name: "android-large", width: 915, height: 412, kind: "phone", fitViewport: true, ua: "Mozilla/5.0 (Linux; Android 15; Pixel 9 Pro) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36" },
  { name: "ipad-mini-1-portrait-ios9", width: 768, height: 1024, kind: "tablet", orientation: "portrait", ua: "Mozilla/5.0 (iPad; CPU OS 9_3 like Mac OS X) AppleWebKit/601.1.46 (KHTML, like Gecko) Version/9.0 Mobile/13E233 Safari/601.1" },
  { name: "ipad-mini-1-landscape-ios9", width: 1024, height: 768, kind: "tablet", fitViewport: true, ua: "Mozilla/5.0 (iPad; CPU OS 9_3 like Mac OS X) AppleWebKit/601.1.46 (KHTML, like Gecko) Version/9.0 Mobile/13E233 Safari/601.1" },
  { name: "ipad-mini-2-portrait-ios12", width: 768, height: 1024, kind: "tablet", orientation: "portrait", ua: "Mozilla/5.0 (iPad; CPU OS 12_5_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1.2 Mobile/15E148 Safari/604.1" },
  { name: "ipad-mini-2-landscape-ios12", width: 1024, height: 768, kind: "tablet", fitViewport: true, ua: "Mozilla/5.0 (iPad; CPU OS 12_5_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1.2 Mobile/15E148 Safari/604.1" },
  { name: "ipad-mini", width: 1024, height: 768, kind: "tablet", fitViewport: true, ua: "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "ipad-air", width: 1180, height: 820, kind: "tablet", fitViewport: true, ua: "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "ipad-pro", width: 1366, height: 1024, kind: "tablet", fitViewport: true, ua: "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "android-tablet", width: 1280, height: 800, kind: "tablet", fitViewport: true, ua: "Mozilla/5.0 (Linux; Android 15; SM-X900) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" },
  { name: "very-short-landscape", width: 568, height: 240, kind: "phone", fitViewport: true, ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "desktop-laptop", width: 1366, height: 768, kind: "desktop", orientation: "landscape", fitViewport: true, ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" },
  { name: "desktop-full-hd", width: 1920, height: 1080, kind: "desktop", orientation: "landscape", fitViewport: true, ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" },
  { name: "desktop-compact", width: 1280, height: 800, kind: "desktop", orientation: "landscape", fitViewport: true, ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15" },
  { name: "android-tv-compact-540p", width: 960, height: 540, kind: "tv", orientation: "landscape", fitViewport: true, query: "?tv=1", ua: "Mozilla/5.0 (Linux; Android 14; Google TV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" },
  { name: "android-tv-720p", width: 1280, height: 720, kind: "tv", orientation: "landscape", fitViewport: true, query: "?tv=1", ua: "Mozilla/5.0 (Linux; Android 14; Google TV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" },
  { name: "android-tv-full-hd", width: 1920, height: 1080, kind: "tv", orientation: "landscape", fitViewport: true, query: "?tv=1", ua: "Mozilla/5.0 (Linux; Android 14; Google TV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" },
  { name: "android-tv-4k", width: 3840, height: 2160, kind: "tv", orientation: "landscape", fitViewport: true, query: "?tv=1", ua: "Mozilla/5.0 (Linux; Android 14; Google TV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" }
];

function overlap(a, b) {
  return Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
}

(async () => {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const base = "http://127.0.0.1:" + server.address().port + "/";
  const browser = await chromium.launch({ headless: true });
  const failures = [];
  let screenshots = 0;

  try {
    for (const device of devices) {
      for (const marketView of ["rates", "fuel"]) {
        const context = await browser.newContext({
          viewport: { width: device.width, height: device.height },
          deviceScaleFactor: 1,
          isMobile: device.kind === "phone" || device.kind === "tablet",
          hasTouch: device.kind === "phone" || device.kind === "tablet",
          userAgent: device.ua,
          serviceWorkers: "block"
        });
        const page = await context.newPage();
        const pageErrors = [];
        page.on("pageerror", async error => {
          const stack = error.stack || error.message;
          const match = stack.match(/:(\d+):(\d+)/);
          let sourceLine = "";
          if (match) {
            try {
              const source = (await page.content()).split("\n");
              sourceLine = source.slice(Math.max(0, Number(match[1])-3), Number(match[1])+2)
                .map((line, index) => (Math.max(1, Number(match[1])-2+index)) + ": " + line)
                .join("\\n");
            } catch (_) {}
          }
          pageErrors.push(stack + (sourceLine ? "\\nSource context:\\n" + sourceLine : ""));
        });
        await page.addInitScript(view => {
          let saved = {};
          try { saved = JSON.parse(localStorage.getItem("meteoBentoSettings") || "{}"); } catch (_) {}
          localStorage.setItem("meteoBentoSettings", JSON.stringify({ ...saved, marketView: view, dashboardLayout: "classic" }));
        }, marketView);
        await page.route("**/*", async route => {
          const url = route.request().url();
          if (url.startsWith(base)) return route.continue();
          if (url.startsWith("https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange")) {
            const isFallback=url.includes("/exchangeNew?");
            if(device.name==="desktop-laptop"&&!isFallback&&!url.includes("?date=")){
              return route.fulfill({status:503,contentType:"text/plain",body:"Simulated primary NBU outage"});
            }
            const fixture = [
              {cc:"USD",rate:42.10,exchangedate:"17.12.2026",txt:"Долар США"},
              {cc:"EUR",rate:49.25,exchangedate:"17.12.2026",txt:"Євро"}
            ];
            return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(fixture)});
          }
          if (url.startsWith("https://api.open-meteo.com/v1/forecast")) {
            const start = new Date();
            start.setHours(0, 0, 0, 0);
            const dates = Array.from({length:5}, (_, i) => {
              const day = new Date(start);
              day.setDate(day.getDate() + i);
              return day.getFullYear() + "-" + String(day.getMonth()+1).padStart(2,"0") + "-" + String(day.getDate()).padStart(2,"0");
            });
            const now = new Date();
            const hour = String(now.getHours()).padStart(2,"0");
            const fixture = {
              current: {
                time: dates[0] + "T" + hour + ":00",
                temperature_2m: 6, apparent_temperature: -2,
                relative_humidity_2m: 78, wind_speed_10m: 12,
                wind_direction_10m: 45, pressure_msl: 1015,
                precipitation: 0, weather_code: 3, is_day: 1
              },
              hourly: {
                time: [dates[0] + "T" + hour + ":00", dates[0] + "T" + String((now.getHours()+1)%24).padStart(2,"0") + ":00"],
                temperature_2m: [6, 5], apparent_temperature: [-2, -3],
                precipitation_probability: [10, 15], weather_code: [3, 3]
              },
              daily: {
                time: dates,
                sunrise: dates.map(() => "2026-12-17T07:45"),
                sunset: dates.map(() => "2026-12-17T15:55"),
                temperature_2m_max: [7, 6, 5, 4, 6],
                temperature_2m_min: [1, 0, -1, -2, 0],
                weather_code: [3, 2, 61, 71, 1]
              }
            };
            return route.fulfill({status:200, contentType:"application/json", body:JSON.stringify(fixture)});
          }
          return route.abort();
        });

        await page.goto(base + (device.query || ""), { waitUntil: "domcontentloaded", timeout: 20000 });
        await page.waitForTimeout(900);

        if (device.name === "iphone-14-portrait" && marketView === "rates") {
          const gear = await page.$("#globalSettingsBtn");
          if (!gear) failures.push("theme-palette/gear: settings button is missing");
          else {
            await page.hover("#globalSettingsBtn");
            const paletteChecks = await page.evaluate(async () => {
              const root = document.documentElement;
              const button = document.getElementById("globalSettingsBtn");
              const fuelCard = document.getElementById("fuelCard");
              const fuelTitle = document.getElementById("fuelTitle");
              // Keep the layout stable after page.hover(); the hidden card still exposes computed theme styles.
              const originalTheme = root.getAttribute("data-theme");
              const originalPalette = root.getAttribute("data-palette");
              const palettes = {
                dark: ["cyan","violet","emerald","rose","amber","ocean","mono"],
                light: ["cyan","violet","emerald","rose","amber","ocean","mono","lavender","mint","coral","sand"]
              };
              const results = [];
              // Palette assertions compare final computed colors, not intermediate transition frames.
              const stableStyles = document.createElement("style");
              stableStyles.textContent = "*,*::before,*::after{transition:none!important;animation:none!important}";
              document.head.appendChild(stableStyles);
              // Cancel already-running CSS transitions and disable them directly on probed nodes.
              for (const element of [button, button.querySelector(".settings-icon"), fuelCard, fuelTitle]) {
                if (!element) continue;
                element.style.setProperty("transition", "none", "important");
                element.getAnimations?.().forEach(animation => animation.cancel());
              }
              void root.offsetHeight;
              for (const [theme, names] of Object.entries(palettes)) {
                for (const palette of names) {
                  root.dataset.theme = theme;
                  root.dataset.palette = palette;
                  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
                  const accentProbe = document.createElement("span");
                  accentProbe.style.color = "var(--accent)";
                  button.appendChild(accentProbe);
                  const accent = getComputedStyle(accentProbe).color;
                  accentProbe.remove();
                  const style = getComputedStyle(button);
                  const icon = button.querySelector(".settings-icon");
                  const iconColor = icon ? getComputedStyle(icon).color : style.color;
                  const backgroundProbe = document.createElement("span");
                  backgroundProbe.style.backgroundColor = "var(--card-bg)";
                  fuelCard?.appendChild(backgroundProbe);
                  const expectedFuelBackground = backgroundProbe.isConnected ? getComputedStyle(backgroundProbe).backgroundColor : "";
                  backgroundProbe.remove();
                  const fuelBackground = fuelCard ? getComputedStyle(fuelCard).backgroundColor : "";
                  const fuelTitleColor = fuelTitle ? getComputedStyle(fuelTitle).color : "";
                  if (style.outlineStyle === "none" || parseFloat(style.outlineWidth) < 1.5 ||
                      style.outlineColor !== accent || style.borderTopColor !== accent ||
                      style.color !== accent || iconColor !== accent) {
                    results.push({theme,palette,kind:"settings-gear",accent,outline:style.outlineColor,outlineStyle:style.outlineStyle,
                      outlineWidth:style.outlineWidth,border:style.borderTopColor,color:style.color,iconColor});
                  }
                  if (fuelCard && (fuelBackground !== expectedFuelBackground || fuelTitleColor !== accent)) {
                    results.push({theme,palette,kind:"fuel-theme",expectedFuelBackground,fuelBackground,fuelTitleColor,accent});
                  }
                }
              }
              if (originalTheme === null) delete root.dataset.theme; else root.setAttribute("data-theme", originalTheme);
              if (originalPalette === null) delete root.dataset.palette; else root.setAttribute("data-palette", originalPalette);
              stableStyles.remove();
              return results;
            });
            if (paletteChecks.length) failures.push("theme-palette: settings gear or fuel card ignores the active palette " + JSON.stringify(paletteChecks));
          }
        }

        const baselinePageHeight = await page.evaluate(() => document.documentElement.scrollHeight);
        await page.evaluate(() => {
          const long = "Очень длинное название города и подробное описание погодных условий для проверки переноса текста на узком экране";
          const set = (selector, value) => {
            const element = document.querySelector(selector);
            if (element) element.textContent = value;
          };
          set(".weather-city", "Камʼянець-Подільський та прилеглі населені пункти");
          set(".weather-condition", long);
          set("#weatherUpdated", "Оновлено щойно, тест довгого тексту для горизонтального режиму");
          set(".holiday-item-name", "День памʼяті та перемоги над нацизмом, довга назва календарної події для перевірки");
          set(".fuel-network-name>span:last-child", "Мережа автозаправних комплексів із дуже довгою назвою");
          set(".fuel-network-meta", "Актуальність даних та додаткова інформація про ціну й джерело оновлення");
        });

        const metrics = await page.evaluate((baselinePageHeight) => {
          const rect = element => {
            const r = element.getBoundingClientRect();
            return { left:r.left, right:r.right, top:r.top, bottom:r.bottom, width:r.width, height:r.height };
          };
          const visible = element => {
            const s = getComputedStyle(element);
            return s.display !== "none" && s.visibility !== "hidden" && !element.classList.contains("market-hidden");
          };
          const dashboard = document.querySelector(".dashboard");
          const cards = [...dashboard.children].filter(visible);
          const cardRects = cards.map(element => ({ id:element.id || element.className, rect:rect(element), overflowY:getComputedStyle(element).overflowY, scrollHeight:element.scrollHeight, clientHeight:element.clientHeight }));
          const overflowNodes = [...document.body.querySelectorAll("*")].map(element => {
            const r=element.getBoundingClientRect(), style=getComputedStyle(element);
            return {tag:element.tagName,id:element.id,className:typeof element.className==="string"?element.className:"",left:Math.round(r.left),right:Math.round(r.right),width:Math.round(r.width),scrollWidth:element.scrollWidth,clientWidth:element.clientWidth,display:style.display,position:style.position,overflowX:style.overflowX};
          }).filter(item => item.display!=="none" && (item.right>innerWidth+2 || item.left < -2 || item.width>innerWidth+2 || item.scrollWidth>item.clientWidth+20))
            .sort((a,b)=>Math.max(b.right-innerWidth,b.scrollWidth-b.clientWidth)-Math.max(a.right-innerWidth,a.scrollWidth-a.clientWidth)).slice(0,24);
          const overlaps = [];
          for (let i=0;i<cardRects.length;i++) for (let j=i+1;j<cardRects.length;j++) {
            if (Math.min(cardRects[i].rect.right,cardRects[j].rect.right)-Math.max(cardRects[i].rect.left,cardRects[j].rect.left)>1 &&
                Math.min(cardRects[i].rect.bottom,cardRects[j].rect.bottom)-Math.max(cardRects[i].rect.top,cardRects[j].rect.top)>1) {
              overlaps.push([cardRects[i].id,cardRects[j].id]);
            }
          }
          const sections = [
            [".card-weather",[".dh-weather-topline",".dh-weather-hero",".dh-weather-astronomy"]],
            [".dh-weather-hero",[".dh-weather-reading",".dh-weather-art-wrap"]],
            [".dh-weather-astronomy",[".weather-sun-item","#daylightDurationBadge","#weatherMoonPhase"]],
            [".card-calendar",[".calendar-head",".week-grid",".holiday-next"]],
            [".card-clock",[".clock-heading",".time-block",".clock-progress-wrap",".date-line"]],
            [".card-finance",[".section-label",".rates-grid"]],
            [".card-fuel",[".fuel-head",".fuel-favorite-list",".fuel-network-list",".fuel-updated"]]
          ];
          const sectionOverlaps = [];
          for (const [parentSelector, childSelectors] of sections) {
            const parent=document.querySelector(parentSelector);
            if(!parent||!visible(parent))continue;
            const children=childSelectors.map(selector=>parent.querySelector(selector)).filter(el=>el&&visible(el)).map(el=>({selector:el.className||el.id||el.tagName,rect:rect(el)}));
            for(let i=0;i<children.length;i++)for(let j=i+1;j<children.length;j++){
              const a=children[i].rect,b=children[j].rect;
              if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>2 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2) sectionOverlaps.push([parentSelector,children[i].selector,children[j].selector]);
            }
          }
          return {
            width:innerWidth,height:innerHeight,baselinePageHeight,
            htmlWidth:document.documentElement.scrollWidth,bodyWidth:document.body.scrollWidth,
            htmlClientWidth:document.documentElement.clientWidth,bodyClientWidth:document.body.clientWidth,
            htmlOverflow:getComputedStyle(document.documentElement).overflowX,bodyOverflow:getComputedStyle(document.body).overflowX,
            horizontalScrollWidth:(["hidden","clip"].includes(getComputedStyle(document.documentElement).overflowX)?0:Math.max(0,document.documentElement.scrollWidth-document.documentElement.clientWidth)),
            bodyOverflowDiagnostic:Math.max(0,document.body.scrollWidth-document.body.clientWidth),
            largestScrollNodes:[...document.body.querySelectorAll("*")].map(element=>({id:element.id,className:typeof element.className==="string"?element.className:"",tag:element.tagName,scrollWidth:element.scrollWidth,clientWidth:element.clientWidth,rect:Math.round(element.getBoundingClientRect().width),position:getComputedStyle(element).position,display:getComputedStyle(element).display})).filter(x=>x.display!=="none").sort((a,b)=>b.scrollWidth-a.scrollWidth).slice(0,12),
            htmlClasses:document.documentElement.className,
            cards:cardRects,overlaps,sectionOverlaps,overflowNodes,
            textTargets:[".weather-city",".weather-condition","#weatherUpdated",".weather-updated",".holiday-item-name",".fuel-network-name",".fuel-network-meta"]
              .map(selector=>({selector,element:document.querySelector(selector)}))
              .filter(item=>item.element&&item.element.getBoundingClientRect().width>0)
              .map(item=>({selector:item.selector,scrollWidth:item.element.scrollWidth,clientWidth:item.element.clientWidth,overflowX:getComputedStyle(item.element).overflowX})),
            dashboard:rect(dashboard),
            pageHeight:document.documentElement.scrollHeight
          };
        }, baselinePageHeight);

        const expectedClass = device.kind === "phone" ? "device-mobile" : device.kind === "desktop" ? "device-desktop" : device.kind === "tv" ? "device-tv" : "device-tablet";
        if (!metrics.htmlClasses.includes(expectedClass)) failures.push(device.name+"/"+marketView+": wrong device class "+metrics.htmlClasses);
        const expectedOrientation = device.orientation || "landscape";
        if (device.kind === "tv") {
          if (!metrics.htmlClasses.includes("tv-mode")) failures.push(device.name+"/"+marketView+": TV mode class is missing");
          const tvCheck = await page.evaluate(() => {
            const selectors = [".card-clock", ".card-weather", ".card-calendar", "#financeCard", "#fuelCard", ".ticker-card"];
            const missing = selectors.filter(selector => {
              const el = document.querySelector(selector);
              if (!el) return true;
              const rect = el.getBoundingClientRect(), style = getComputedStyle(el);
              return rect.width <= 0 || rect.height <= 0 || style.display === "none" || style.visibility === "hidden";
            });
            window.dispatchEvent(new Event("dailyhub-tv-focus-request"));
            const focused = document.activeElement;
            return {
              missing,
              initialFocus: !!focused && focused !== document.body &&
                !!focused.closest(".dashboard") && focused.getBoundingClientRect().width > 0
            };
          });
          if (tvCheck.missing.length) failures.push(device.name+"/"+marketView+": TV cards hidden or missing "+tvCheck.missing.join(", "));
          if (!tvCheck.initialFocus) failures.push(device.name+"/"+marketView+": remote-control initial focus was not assigned");
        }
        if (!metrics.htmlClasses.includes("orientation-"+expectedOrientation)) failures.push(device.name+"/"+marketView+": "+expectedOrientation+" class missing");
        if (metrics.horizontalScrollWidth > 1) failures.push(device.name+"/"+marketView+": page can scroll horizontally by "+metrics.horizontalScrollWidth+"px (raw scroll widths "+metrics.htmlWidth+"/"+metrics.bodyWidth+", root overflow "+metrics.htmlOverflow+"/"+metrics.bodyOverflow+") offenders "+JSON.stringify(metrics.overflowNodes));
        if (device.fitViewport && expectedOrientation === "landscape" && device.height > 340 && metrics.baselinePageHeight > device.height + 2) failures.push(device.name+"/"+marketView+": default dashboard exceeds one-screen height "+metrics.baselinePageHeight+" > "+device.height);
        if (expectedOrientation === "landscape" && device.kind !== "desktop" && device.height <= 340) {
          const shortLandscapeScroll = await page.evaluate(() => {
            const root = document.documentElement, body = document.body;
            const before = window.scrollY;
            const maxScroll = Math.max(0, root.scrollHeight - window.innerHeight);
            window.scrollTo(0, maxScroll);
            return {
              maxScroll,
              scrollMoved: window.scrollY > before,
              htmlOverflowY: getComputedStyle(root).overflowY,
              bodyOverflowY: getComputedStyle(body).overflowY
            };
          });
          if (shortLandscapeScroll.maxScroll > 2 && !shortLandscapeScroll.scrollMoved) {
            failures.push(device.name+"/"+marketView+": very short landscape page cannot scroll despite overflow "+JSON.stringify(shortLandscapeScroll));
          }
          if (["hidden","clip"].includes(shortLandscapeScroll.htmlOverflowY) || ["hidden","clip"].includes(shortLandscapeScroll.bodyOverflowY)) {
            failures.push(device.name+"/"+marketView+": very short landscape scrolling is blocked "+JSON.stringify(shortLandscapeScroll));
          }
          // The scrollability probe deliberately moves to the bottom; restore the
          // viewport before measuring card coordinates or taking visual screenshots.
          await page.evaluate(() => window.scrollTo(0,0));
          await page.waitForTimeout(50);
        }

        if (expectedOrientation === "portrait" && device.kind !== "desktop") {
          const scrollCheck = await page.evaluate(() => {
            const root = document.documentElement;
            const body = document.body;
            const before = window.scrollY;
            const maxScroll = Math.max(0, root.scrollHeight - window.innerHeight);
            window.scrollTo(0, maxScroll);
            const after = window.scrollY;
            return {
              pageHeight: root.scrollHeight,
              viewportHeight: window.innerHeight,
              htmlOverflowY: getComputedStyle(root).overflowY,
              bodyOverflowY: getComputedStyle(body).overflowY,
              htmlTouchAction: getComputedStyle(root).touchAction,
              bodyTouchAction: getComputedStyle(body).touchAction,
              maxScroll,
              scrollMoved: after > before
            };
          });
          // A portrait dashboard may legitimately fit on one screen. Require scrolling
          // only when content extends below the viewport; otherwise verify scroll is not blocked.
          if (scrollCheck.maxScroll > 2 && !scrollCheck.scrollMoved) {
            failures.push(device.name+"/"+marketView+": portrait page cannot scroll despite overflow "+JSON.stringify(scrollCheck));
          }
          if (scrollCheck.maxScroll > 2) {
            await page.evaluate(() => window.scrollTo(0,0));
            await page.waitForTimeout(60);
            const touchSession = await context.newCDPSession(page);
            const startY = Math.round(device.height*.78);
            const endY = Math.round(device.height*.28);
            // The holiday list deliberately scrolls independently (two visible rows).
            // Probe page scrolling outside nested scroll areas, and verify the nested
            // area separately instead of treating its own scroll as a page failure.
            const probe = await page.evaluate(({width,startY}) => {
              const nestedScroller = (x,y=startY) => {
                let el = document.elementFromPoint(x,y);
                while(el && el !== document.body && el !== document.documentElement) {
                  const overflow = getComputedStyle(el).overflowY;
                  if (/(auto|scroll|overlay)/.test(overflow) && el.scrollHeight > el.clientHeight+2) return el;
                  el = el.parentElement;
                }
                return null;
              };
              const center = Math.round(width/2);
              const nested = nestedScroller(center);
              if(nested){
                nested.setAttribute("data-dailyhub-scroll-probe", "true");
                nested.scrollTop=0;
              }
              // The whole width can be occupied by the intentionally scrolling
              // holiday list at the original 78% start. Find an actually visible
              // page-scroll start at another height, not an arbitrary x only.
              let pageStart=null;
              for(const y of [startY,Math.round(innerHeight*.68),Math.round(innerHeight*.58),Math.round(innerHeight*.48),Math.round(innerHeight*.38)]){
                const x=[.5,.06,.94,.2,.8].map(f=>Math.round(width*f)).find(x=>!nestedScroller(x,y));
                if(x!==undefined){pageStart={x,y};break;}
              }
              return {pageStart, nested:!!nested, center};
            }, {width:device.width,startY});
            const swipe = async (x,fromY=startY,toY=endY) => {
              await touchSession.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{id:1,x,y:fromY}]});
              for (let step=1;step<=3;step++) {
                const y = Math.round(fromY+(toY-fromY)*step/3);
                await touchSession.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{id:1,x,y}]});
                await page.waitForTimeout(35);
              }
              await touchSession.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
              await page.waitForTimeout(250);
            };
            if(probe.nested){
              await swipe(probe.center);
              const nestedMoved = await page.evaluate(() => {
                const el = document.querySelector("[data-dailyhub-scroll-probe]");
                const moved = !!el && el.scrollTop > 1;
                if(el){el.scrollTop=0;el.removeAttribute("data-dailyhub-scroll-probe");}
                window.scrollTo(0,0);
                return moved;
              });
              if(!nestedMoved) failures.push(device.name+"/"+marketView+": nested portrait scroll area did not respond to touch swipe");
              await page.waitForTimeout(100);
            }
            const beforeTouch = await page.evaluate(() => window.scrollY);
            if(probe.pageStart) await swipe(probe.pageStart.x,probe.pageStart.y,Math.max(50,probe.pageStart.y-Math.round(device.height*.50)));
            else failures.push(device.name+"/"+marketView+": no page swipe target outside nested scroll areas");
            const afterTouch = await page.evaluate(() => window.scrollY);
            await touchSession.detach();
            if (afterTouch <= beforeTouch+1) {
              failures.push(device.name+"/"+marketView+": vertical touch swipe did not scroll the portrait page "+JSON.stringify({beforeTouch,afterTouch,startY,endY}));
            }
          }
          if (scrollCheck.htmlOverflowY === "hidden" || scrollCheck.htmlOverflowY === "clip") {
            failures.push(device.name+"/"+marketView+": portrait root blocks vertical scrolling "+JSON.stringify(scrollCheck));
          }
        }

        if (expectedOrientation === "portrait") {
          const portraitStack = await page.evaluate(() => {
            const dashboard = document.querySelector(".dashboard");
            const bounds = [...dashboard.querySelectorAll(":scope > .card")]
              .filter(card => getComputedStyle(card).display !== "none" && card.getClientRects().length)
              .map(card => ({id:card.id || card.className, left:card.getBoundingClientRect().left,
                right:card.getBoundingClientRect().right, top:card.getBoundingClientRect().top,
                bottom:card.getBoundingClientRect().bottom}));
            return {dashboardWidth:dashboard.getBoundingClientRect().width, bounds};
          });
          for (let i=0;i<portraitStack.bounds.length;i++) {
            const card=portraitStack.bounds[i];
            if (Math.abs(card.left-portraitStack.bounds[0].left)>2 ||
                Math.abs(card.right-portraitStack.bounds[0].right)>2) {
              failures.push(device.name+"/"+marketView+": portrait cards are not full-width single-column sections "+JSON.stringify(portraitStack));
              break;
            }
            if (i>0 && card.top < portraitStack.bounds[i-1].bottom-1) {
              failures.push(device.name+"/"+marketView+": portrait cards are not stacked vertically "+JSON.stringify(portraitStack));
              break;
            }
          }
        }

        if (metrics.overlaps.length) failures.push(device.name+"/"+marketView+": dashboard cards overlap "+JSON.stringify(metrics.overlaps));
        if (metrics.sectionOverlaps.length) failures.push(device.name+"/"+marketView+": card sections overlap "+JSON.stringify(metrics.sectionOverlaps));
        for (const target of metrics.textTargets) {
          const textStyle = await page.evaluate(selector => getComputedStyle(document.querySelector(selector)).textOverflow, target.selector);
          if (target.scrollWidth > target.clientWidth + 1 && target.overflowX !== "auto" && target.overflowX !== "scroll" && !(target.overflowX === "hidden" && textStyle === "ellipsis")) {
            failures.push(device.name+"/"+marketView+": clipped long text in "+target.selector+" "+JSON.stringify(target));
          }
        }
        const weatherUpdatedBounds = await page.evaluate(() => {
          const label=document.querySelector(".weather-updated");
          const row=document.querySelector(".weather-condition-row");
          const primary=document.querySelector(".weather-primary");
          const sun=document.querySelector(".weather-sun-panel");
          if(!label||!row||!primary||!sun)return null;
          const a=label.getBoundingClientRect(),r=row.getBoundingClientRect(),p=primary.getBoundingClientRect(),b=sun.getBoundingClientRect();
          return {label:{left:a.left,right:a.right,top:a.top,bottom:a.bottom},row:{left:r.left,right:r.right,width:r.width},primary:{left:p.left,right:p.right,width:p.width},sun:{left:b.left,right:b.right}};
        });
        const weatherUpdateLabelVisible = weatherUpdatedBounds &&
          weatherUpdatedBounds.label.right > weatherUpdatedBounds.label.left;
        if(expectedOrientation === "landscape" && weatherUpdateLabelVisible && (weatherUpdatedBounds.row.width < weatherUpdatedBounds.primary.width*0.85 ||
          weatherUpdatedBounds.label.left < weatherUpdatedBounds.primary.left-1 ||
          weatherUpdatedBounds.label.right > weatherUpdatedBounds.primary.right+1 ||
          (weatherUpdatedBounds.label.left < weatherUpdatedBounds.sun.right-1 && weatherUpdatedBounds.label.right > weatherUpdatedBounds.sun.left+1))) {
          failures.push(device.name+"/"+marketView+": weather update label escapes primary column "+JSON.stringify(weatherUpdatedBounds));
        }
        if (device.kind === "tv") {
          const weatherTextBounds = await page.evaluate(() => {
            const primary = document.querySelector(".weather-primary");
            if (!primary) return null;
            const p = primary.getBoundingClientRect();
            const read = (selector) => {
              const el = document.querySelector(selector);
              if (!el) return null;
              const r = el.getBoundingClientRect(), style = getComputedStyle(el);
              if (style.display === "none" || style.visibility === "hidden" || r.width <= 0) return null;
              return {left:r.left,right:r.right};
            };
            return {primary:{left:p.left,right:p.right},city:read(".weather-city"),condition:read(".weather-condition")};
          });
          if (weatherTextBounds) {
            for (const field of ["city","condition"]) {
              const bounds = weatherTextBounds[field], primary = weatherTextBounds.primary;
              if (bounds && (bounds.left < primary.left - 1 || bounds.right > primary.right + 1)) {
                failures.push(device.name+"/"+marketView+": weather "+field+" escapes primary column "+JSON.stringify(weatherTextBounds));
              }
            }
          }
        }
        const moonBounds = await page.evaluate(() => {
          const row=document.querySelector("#weatherMoonPhase");
          const name=document.querySelector("#moonPhaseName");
          const illumination=document.querySelector("#moonPhaseIllumination");
          if(!row||!name||!illumination)return null;
          const r=row.getBoundingClientRect(),n=name.getBoundingClientRect(),i=illumination.getBoundingClientRect();
          const nameStyle=getComputedStyle(name);
          return {row:{left:r.left,right:r.right,top:r.top,bottom:r.bottom},name:{left:n.left,right:n.right,top:n.top,bottom:n.bottom,height:n.height,lineHeight:parseFloat(nameStyle.lineHeight)||0,scrollWidth:name.scrollWidth,clientWidth:name.clientWidth,scrollHeight:name.scrollHeight,clientHeight:name.clientHeight,overflowX:nameStyle.overflowX,overflowY:nameStyle.overflowY,textOverflow:nameStyle.textOverflow,whiteSpace:nameStyle.whiteSpace},illumination:{left:i.left,right:i.right,top:i.top,bottom:i.bottom},nameText:name.textContent,illuminationText:illumination.textContent};
        });
        if(moonBounds) {
          const horizontalOverlap=Math.min(moonBounds.name.right,moonBounds.illumination.right)-Math.max(moonBounds.name.left,moonBounds.illumination.left);
          const verticalOverlap=Math.min(moonBounds.name.bottom,moonBounds.illumination.bottom)-Math.max(moonBounds.name.top,moonBounds.illumination.top);
          if(horizontalOverlap>1 && verticalOverlap>1) failures.push(device.name+"/"+marketView+": moon phase label overlaps illumination "+JSON.stringify(moonBounds));
          if(moonBounds.name.left<moonBounds.row.left-1 || moonBounds.illumination.right>moonBounds.row.right+1) failures.push(device.name+"/"+marketView+": moon phase content escapes row "+JSON.stringify(moonBounds));
          if((moonBounds.name.scrollWidth>moonBounds.name.clientWidth+1 && !["auto","scroll"].includes(moonBounds.name.overflowX)) ||
             (moonBounds.name.scrollHeight>moonBounds.name.clientHeight+1 && !["auto","scroll"].includes(moonBounds.name.overflowY))) {
            failures.push(device.name+"/"+marketView+": moon phase label is clipped instead of fully displayed "+JSON.stringify(moonBounds));
          }
          if(device.kind==="phone" && moonBounds.name.height > Math.max(14,moonBounds.name.lineHeight*1.8)) failures.push(device.name+"/"+marketView+": moon phase name wraps into too many lines "+JSON.stringify(moonBounds));
        }
        for (const card of metrics.cards) {
          if (card.rect.left < -1 || card.rect.right > device.width + 1) failures.push(device.name+"/"+marketView+": card outside horizontal viewport "+card.id);
          if (card.id !== "ticker-card" && (card.overflowY === "hidden" || card.overflowY === "clip") && card.scrollHeight > card.clientHeight + 1) failures.push(device.name+"/"+marketView+": actual vertical content clipping on "+card.id+" "+card.scrollHeight+"/"+card.clientHeight);
        }

        if (marketView === "rates") {
          try {
            await page.waitForFunction(() => {
              const usd = document.getElementById("usdRate")?.textContent || "";
              const eur = document.getElementById("eurRate")?.textContent || "";
              return /42\.10/.test(usd) && /49\.25/.test(eur);
            }, {timeout:5000});
            const source=await page.locator("#usdNote").getAttribute("data-source");
            if(device.name==="desktop-laptop"&&source!=="fallback")failures.push(device.name+"/"+marketView+": fallback API was not used after simulated primary outage (source="+source+")");
            if(device.name!=="desktop-laptop"&&source!=="primary")failures.push(device.name+"/"+marketView+": primary API should be used in the normal success case (source="+source+")");
          } catch (_) {
            const values = await page.evaluate(() => ({
              usd:document.getElementById("usdRate")?.textContent || "",
              eur:document.getElementById("eurRate")?.textContent || ""
            }));
            failures.push(device.name+"/"+marketView+": NBU currency fixture did not render "+JSON.stringify(values));
          }
          await page.evaluate(() => window.scrollTo(0,0));
          await page.waitForTimeout(50);
          await page.evaluate(() => {
            const set = (selector, value) => {
              const element = document.querySelector(selector);
              if (element) element.textContent = value;
            };
            set(".weather-city", "Київ");
            set("#weatherUpdated", "Оновлено: 10:15");
            set("#weatherTempMain", "+6°");
            set("#weatherCondition", "Хмарно");
            set("#gwFeelsLike", "Відчувається як −2°");
          });
          const weatherVisual = await page.evaluate(() => {
            const card = document.getElementById("weatherCard");
            const peer = document.querySelector(".card-clock");
            const calendar = document.querySelector(".card-calendar");
            const reading = card?.querySelector(".dh-weather-reading");
            const selectors = ["#weatherTempMain", "#weatherCondition", "#gwFeelsLike"];
            const rect = element => {
              const r = element.getBoundingClientRect();
              return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};
            };
            const visible = element => {
              if (!element) return false;
              const s = getComputedStyle(element), r = element.getBoundingClientRect();
              return s.display !== "none" && s.visibility !== "hidden" && Number(s.opacity) > 0 && r.width > 0 && r.height > 0;
            };
            const overlaps = (a,b) => Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 &&
              Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;
            const style = element => {
              const s = getComputedStyle(element);
              return {background:s.backgroundColor,backgroundImage:s.backgroundImage,borderColor:s.borderTopColor,
                borderWidth:s.borderTopWidth,radius:s.borderTopLeftRadius,shadow:s.boxShadow};
            };
            const parts = selectors.map(selector => {
              const element = card?.querySelector(selector);
              return {selector,visible:visible(element),text:element?.textContent?.trim()||"",rect:element?rect(element):null,
                scrollWidth:element?.scrollWidth||0,clientWidth:element?.clientWidth||0,
                scrollHeight:element?.scrollHeight||0,clientHeight:element?.clientHeight||0};
            });
            const sectionSelectors = [".dh-weather-topline",".dh-weather-hero",".dh-weather-metrics",
              ".dh-weather-astronomy",".dh-weather-bottom"];
            const sections = sectionSelectors.map(selector => {
              const element=card?.querySelector(selector);
              return {selector,visible:visible(element),rect:element?rect(element):null};
            }).filter(x=>x.visible);
            const sectionOverlaps=[];
            for(let i=0;i<sections.length;i++)for(let j=i+1;j<sections.length;j++)
              if(overlaps(sections[i].rect,sections[j].rect))sectionOverlaps.push([sections[i].selector,sections[j].selector]);
            const partOverlaps=[];
            for(let i=0;i<parts.length;i++)for(let j=i+1;j<parts.length;j++)
              if(parts[i].rect&&parts[j].rect&&overlaps(parts[i].rect,parts[j].rect))partOverlaps.push([parts[i].selector,parts[j].selector]);
            const readingRect=reading?rect(reading):null, cardRect=card?rect(card):null;
            const feels=card?.querySelector("#gwFeelsLike");
            const feelsStyle=feels?getComputedStyle(feels):null;
            const forecast=card?.querySelector("#dhWeatherForecast");
            const forecastDays=forecast?[...forecast.querySelectorAll(".dh-wf-day")]:[];
            const forecastIcons=forecastDays.map(day=>day.querySelector("svg.dh-wf-icon"));
            const astronomy=[...card?.querySelectorAll(".dh-weather-astronomy > *")||[]].map(element=>{
              const r=rect(element);
              return {text:element.textContent.trim(),width:r.width,scrollWidth:element.scrollWidth,clientWidth:element.clientWidth};
            });
            // Compare the base card surface, not the temporary TV remote-focus
            // highlight. The TV layout test deliberately assigns initial focus,
            // which adds a yellow border/shadow to the focused peer card.
            const activeElement=document.activeElement;
            const activeCard=[peer,calendar].find(element=>element &&
              (element===activeElement || element.contains(activeElement))) || null;
            // TV navigation focuses a control inside the card, not the card itself.
            // Blur that actual control so :focus-visible cannot contaminate the
            // base border comparison, then restore the exact focused element.
            const restoreFocus=activeCard && activeElement && activeElement!==document.body ? activeElement : null;
            // TV focus is represented both by DOM focus and by a persistent
            // tv-card-focused class. Remove both transient states while reading
            // the baseline card styles, then restore them exactly.
            const focusedCards=[peer,calendar].filter(element=>element?.classList.contains("tv-card-focused"));
            const htmlTvMode=document.documentElement.classList.contains("tv-mode");
            const bodyTvMode=document.body.classList.contains("tv-mode");
            if(restoreFocus) restoreFocus.blur();
            focusedCards.forEach(element=>element.classList.remove("tv-card-focused"));
            // The TV theme can style the focused peer through html.tv-mode
            // selectors even after blur/class cleanup. Temporarily disable only
            // the TV mode class while measuring baseline surface styles.
            document.documentElement.classList.remove("tv-mode");
            document.body.classList.remove("tv-mode");
            const cardStyle=card?style(card):null, peerStyle=peer?style(peer):null, calendarStyle=calendar?style(calendar):null;
            if(htmlTvMode) document.documentElement.classList.add("tv-mode");
            if(bodyTvMode) document.body.classList.add("tv-mode");
            focusedCards.forEach(element=>element.classList.add("tv-card-focused"));
            if(restoreFocus && restoreFocus.isConnected) restoreFocus.focus({preventScroll:true});
            return {cardStyle,peerStyle,calendarStyle,parts,sections,sectionOverlaps,partOverlaps,
              feelsWithinReading:!!(feels&&readingRect&&rect(feels).left>=readingRect.left-1&&rect(feels).right<=readingRect.right+1&&
                rect(feels).top>=readingRect.top-1&&rect(feels).bottom<=readingRect.bottom+1),
              feelsFontSize:feelsStyle?.fontSize||"",feelsLineHeight:feelsStyle?.lineHeight||"",
              forecastDayCount:forecastDays.length,forecastIconCount:forecastIcons.filter(icon=>icon&&visible(icon)).length,
              astronomy,weatherCardRect:cardRect,readingRect};
          });
          const expectedWeatherText = weatherVisual.parts.find(x=>x.selector==="#gwFeelsLike");
          if (!weatherVisual.cardStyle || !weatherVisual.peerStyle || !weatherVisual.calendarStyle ||
              weatherVisual.cardStyle.background !== weatherVisual.peerStyle.background ||
              weatherVisual.cardStyle.background !== weatherVisual.calendarStyle.background ||
                            weatherVisual.cardStyle.borderColor !== weatherVisual.calendarStyle.borderColor ||
              weatherVisual.cardStyle.borderWidth !== weatherVisual.peerStyle.borderWidth ||
              weatherVisual.cardStyle.borderWidth !== weatherVisual.calendarStyle.borderWidth ||
              weatherVisual.cardStyle.radius !== weatherVisual.peerStyle.radius ||
              weatherVisual.cardStyle.radius !== weatherVisual.calendarStyle.radius ||
              weatherVisual.cardStyle.backgroundImage !== "none") {
            failures.push(device.name+"/weather: card surface differs from dashboard cards "+JSON.stringify(weatherVisual));
          }
          const isPhoneLandscape = device.kind === "phone" && (device.orientation === "landscape" || device.width > device.height);
          const minimumFeelsFont = isPhoneLandscape ? 10 : 12;
          if (!expectedWeatherText?.visible || !expectedWeatherText.text.includes("−2°") ||
              /°\s*°/.test(expectedWeatherText.text) || !weatherVisual.feelsWithinReading ||
              parseFloat(weatherVisual.feelsFontSize) < minimumFeelsFont ||
              expectedWeatherText.scrollWidth > expectedWeatherText.clientWidth + 1 ||
              expectedWeatherText.scrollHeight > expectedWeatherText.clientHeight + 1) {
            failures.push(device.name+"/weather: feels-like temperature is hidden, clipped or malformed "+JSON.stringify(weatherVisual));
          }
          if (weatherVisual.parts.some(x=>!x.visible) || weatherVisual.sectionOverlaps.length ||
              weatherVisual.partOverlaps.length) {
            failures.push(device.name+"/weather: weather content is hidden or overlapping "+JSON.stringify(weatherVisual));
          }
          if (weatherVisual.forecastDayCount !== 5 || weatherVisual.forecastIconCount !== 5) {
            failures.push(device.name+"/weather: five-day forecast is incomplete or uses missing glyphs "+JSON.stringify(weatherVisual));
          }
          if (weatherVisual.astronomy.some(item=>item.width < 1 || item.scrollWidth > item.clientWidth + 2)) {
            failures.push(device.name+"/weather: sunrise/sunset/daylight badge is clipped "+JSON.stringify(weatherVisual.astronomy));
          }
          const weatherFile = path.join(screenshotDir, "weather-"+device.name+".png");
          await page.screenshot({path:weatherFile,fullPage:true});
          screenshots++;
        }

        const file = path.join(screenshotDir, device.name+"-"+marketView+".png");
        await page.screenshot({ path:file, fullPage:true });
        screenshots++;

        // Exercise real calendar month navigation, not just its static layout.
        if (["iphone-14-portrait","ipad-mini-2-portrait-ios12","ipad-mini-2-landscape-ios12"].includes(device.name) && marketView === "rates") {
          const calendarSwipe = await page.evaluate(() => {
            const grid = document.getElementById("weekGrid");
            const label = document.getElementById("calendarMonthLabel");
            if (!grid || !label) return { missing:true };
            const before = label.textContent;
            const swipe = direction => {
              const bounds = grid.getBoundingClientRect();
              const startX = bounds.left + bounds.width * (direction > 0 ? .78 : .22);
              const endX = bounds.left + bounds.width * (direction > 0 ? .22 : .78);
              const y = bounds.top + bounds.height * .5;
              const start = new Event("touchstart", { bubbles:true, cancelable:true });
              Object.defineProperty(start, "touches", { value:[{clientX:startX,clientY:y}] });
              grid.dispatchEvent(start);
              const end = new Event("touchend", { bubbles:true, cancelable:true });
              Object.defineProperty(end, "changedTouches", { value:[{clientX:endX,clientY:y}] });
              Object.defineProperty(end, "touches", { value:[] });
              grid.dispatchEvent(end);
              return label.textContent;
            };
            const forward = swipe(1);
            const backward = swipe(-1);
            return { before, forward, backward, days:grid.querySelectorAll(".day-cell").length,
              weekNumber:document.getElementById("calendarWeekNumber")?.textContent || "" };
          });
          if (calendarSwipe.missing || calendarSwipe.before === calendarSwipe.forward ||
              calendarSwipe.backward !== calendarSwipe.before ||
              ![28,35,42].includes(calendarSwipe.days) || !calendarSwipe.weekNumber) {
            failures.push(device.name+"/calendar: bidirectional horizontal swipe failed "+JSON.stringify(calendarSwipe));
          } else {
            console.log("PASS",device.name,"calendar swipe both directions",JSON.stringify(calendarSwipe));
          }
        }
        if (device.name === "desktop-laptop" && marketView === "rates") {
          const calendarWheel = await page.evaluate(() => {
            const card = document.querySelector(".card-calendar");
            const label = document.getElementById("calendarMonthLabel");
            if (!card || !label) return { missing:true };
            const before = label.textContent;
            card.dispatchEvent(new WheelEvent("wheel", { bubbles:true, cancelable:true, deltaY:-120 }));
            return { before, after:label.textContent,
              days:document.querySelectorAll("#weekGrid .day-cell").length };
          });
          if (calendarWheel.missing || calendarWheel.before === calendarWheel.after ||
              ![28,35,42].includes(calendarWheel.days)) {
            failures.push("desktop-laptop/calendar: mouse-wheel month navigation failed "+JSON.stringify(calendarWheel));
          } else {
            console.log("PASS desktop-laptop calendar wheel",JSON.stringify(calendarWheel));
          }
        }

        // Settings must remain reachable on short landscape screens.
        await page.evaluate(() => document.getElementById("globalSettingsBtn").click());
        await page.waitForTimeout(100);
        const modal = await page.evaluate(() => {
          const sheet=document.querySelector("#globalSettings .settings-sheet");
          const r=sheet.getBoundingClientRect(),s=getComputedStyle(sheet);
          return {top:r.top,bottom:r.bottom,height:r.height,overflowY:s.overflowY,viewport:innerHeight};
        });
        if (modal.top < -1 || modal.bottom > device.height + 1 || modal.overflowY !== "auto") {
          failures.push(device.name+"/"+marketView+": settings sheet not scroll-safe "+JSON.stringify(modal));
        }
        if (pageErrors.length) failures.push(device.name+"/"+marketView+": JavaScript errors "+pageErrors.join(" | "));
        await context.close();
        console.log("PASS",device.name,marketView,JSON.stringify({width:metrics.width,height:metrics.height,baselinePageHeight:metrics.baselinePageHeight,testPageHeight:metrics.pageHeight,cards:metrics.cards.length}));
      }
    }
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }

  console.log("Responsive screenshots:",screenshots);
  if (failures.length) {
    console.error("LANDSCAPE LAYOUT FAILURES:\n"+failures.join("\n"));
    process.exitCode=1;
  } else {
    console.log("All responsive device and market-layout checks passed.");
  }
})().catch(error => {
  console.error(error);
  process.exitCode=1;
  server.close();
});
