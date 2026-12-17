const { chromium } = require("playwright");

const SITE = "https://89philgood.github.io/meteo/";
const ENDPOINTS = [
  ["primary", "https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?json"],
  ["fallback", "https://bank.gov.ua/NBUStatService/v1/statdirectory/exchangeNew?json"],
];

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    page.on("framenavigated", (frame) => {
      if (frame === page.mainFrame()) console.log("[NBU LIVE] page origin ready:", frame.url());
    });
    await page.goto(SITE, { waitUntil: "load", timeout: 30000 });
    // GitHub Pages may complete a canonical redirect after DOMContentLoaded.
    // Wait for the final document to settle before running cross-origin fetches.
    await page.waitForLoadState("load");
    await page.waitForTimeout(750);
    const results = await page.evaluate(async (endpoints) => {
      const output = [];
      for (const [name, url] of endpoints) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 15000);
        try {
          const response = await fetch(url, {
            mode: "cors",
            cache: "no-store",
            signal: controller.signal,
          });
          const rows = await response.json();
          const valid = Array.isArray(rows) &&
            ["USD", "EUR"].every((code) => rows.some((row) =>
              row && row.cc === code && Number.isFinite(Number(row.rate)) && Number(row.rate) > 0
            ));
          output.push({
            name,
            ok: response.ok && valid,
            httpStatus: response.status,
            contentType: response.headers.get("content-type"),
            validUsdEur: valid,
            rows: Array.isArray(rows) ? rows.length : null,
          });
        } catch (error) {
          output.push({ name, ok: false, error: String(error && error.message || error) });
        } finally {
          clearTimeout(timer);
        }
      }
      return output;
    }, ENDPOINTS);
    for (const result of results) {
      console.log("[NBU LIVE]", JSON.stringify(result));
    }
    const passed = results.filter((result) => result.ok).length;
    console.log(`NBU live browser smoke test: ${passed}/${results.length} endpoints accessible with valid USD/EUR data.`);
    if (!passed) process.exitCode = 1;
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error("NBU live browser smoke test failed:", error);
  process.exitCode = 1;
});
