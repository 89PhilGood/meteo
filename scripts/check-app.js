const fs = require("fs");
const vm = require("vm");
const postcss = require("postcss");
const assert = require("assert");
const html = fs.readFileSync("index.html", "utf8");
const manifest = JSON.parse(fs.readFileSync("manifest.webmanifest", "utf8"));
const ids = [...html.matchAll(/\bid=["']([^"']+)["']/g)].map(match => match[1]);
const seen = new Set(), duplicates = [];
for (const id of ids) { if (seen.has(id)) duplicates.push(id); seen.add(id); }
assert.deepStrictEqual(duplicates, [], "HTML contains duplicate IDs");
for (const match of html.matchAll(/getElementById\(\s*["']([^"']+)["']\s*\)/g)) assert(seen.has(match[1]), "Missing HTML element: " + match[1]);
let scriptCount = 0;
for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
  if (/\bsrc\s*=/.test(match[1]) || !match[2].trim()) continue;
  new vm.Script(match[2], { filename: "inline-script-" + (++scriptCount) + ".js" });
}
assert(scriptCount >= 8, "Expected application scripts to be present");
let styleCount = 0;
for (const match of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) postcss.parse(match[1], { from: "inline-style-" + (++styleCount) + ".css" });
assert(styleCount >= 5, "Expected application styles to be present");
assert(/user-scalable=no/.test(html), "The requested zoom restriction was changed");
assert(/landscape-all-devices-no-clipping/.test(html), "Landscape layout protection is missing");
assert(/overflow-y:auto!important/.test(html), "Landscape page scrolling fallback is missing");
assert(/data\.stale===true/.test(html), "Air alert stale-data protection is missing");
assert(/FACT_DISPLAY_INTERVAL=30\*60\*1000/.test(html), "Fact display interval is not 30 minutes");
assert(/Date\.now\(\)-lastFactShownAt<FACT_DISPLAY_INTERVAL/.test(html), "Fact rotation due check is missing");
assert(/isInterestingSummary\(item\)/.test(html), "Wikipedia fact quality filter is missing");
assert(/сайтів знайомств/.test(html), "Localized Wikipedia fact quality filter is missing");
assert(/fuel:currentFuel\(\)/.test(html), "Fuel station query does not include selected fuel");
assert(/rel="manifest"/.test(html), "PWA manifest link is missing");
assert(manifest.name === "DailyHub by PhilGood", "PWA manifest name is incorrect");
assert(manifest.start_url === "./" && manifest.scope === "./", "PWA scope/start URL is incorrect");
const serviceWorker = fs.readFileSync("service-worker.js", "utf8");
assert(/meteo-shell-v12/.test(serviceWorker), "Service worker cache version was not updated");
assert(/return cached \|\| response/.test(serviceWorker), "App assets do not fall back to cache on HTTP errors");
assert(/const appShell = await cache.match\(self.registration.scope\)/.test(serviceWorker), "Offline navigation shell fallback is missing");
console.log("DailyHub checks passed:", scriptCount, "scripts;", styleCount, "styles;", ids.length, "unique IDs.");
