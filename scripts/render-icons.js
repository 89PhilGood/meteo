const { chromium } = require("playwright");
const fs = require("fs");
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const svg = fs.readFileSync("favicon.svg").toString("base64");
    const page = await browser.newPage({ viewport: { width: 256, height: 256 }, deviceScaleFactor: 1 });
    await page.setContent(`<html><body style="margin:0;width:100vw;height:100vh;overflow:hidden"><img src="data:image/svg+xml;base64,${svg}" style="display:block;width:100vw;height:100vh" /></body></html>`);
    await page.screenshot({ path: "favicon-32.png", clip: { x: 0, y: 0, width: 32, height: 32 } });
    await page.setViewportSize({ width: 180, height: 180 });
    await page.screenshot({ path: "apple-touch-icon.png" });
    for (const file of ["favicon-32.png", "apple-touch-icon.png"]) {
      if (!fs.existsSync(file) || fs.statSync(file).size < 500) throw new Error("Generated icon is missing or unexpectedly small: " + file);
    }
    console.log("Rendered updated PG favicon assets.");
  } finally { await browser.close(); }
})();