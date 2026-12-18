const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const svg = fs.readFileSync("favicon.svg").toString("base64");
    const page = await browser.newPage({ viewport: { width: 32, height: 32 }, deviceScaleFactor: 1 });
    await page.setContent(`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;width:100vw;height:100vh;overflow:hidden"><img src="data:image/svg+xml;base64,${svg}" style="display:block;width:100vw;height:100vh" /></body></html>`);
    await page.locator("img").evaluate(image => image.decode());

    const outputs = [
      { file: "favicon-32.png", width: 32, height: 32 },
      { file: "apple-touch-icon.png", width: 180, height: 180 },
      { file: "android-icon-192.png", width: 192, height: 192 },
      { file: "android-icon-512.png", width: 512, height: 512 },
      { file: "android-tv/app/src/main/res/drawable-nodpi/tv_icon_brand.png", width: 512, height: 512 }
    ];

    for (const output of outputs) {
      fs.mkdirSync(path.dirname(output.file), { recursive: true });
      await page.setViewportSize({ width: output.width, height: output.height });
      await page.screenshot({ path: output.file, type: "png" });
      const buffer = fs.readFileSync(output.file);
      const validPng = buffer.length > 500
        && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
      const actualWidth = validPng ? buffer.readUInt32BE(16) : 0;
      const actualHeight = validPng ? buffer.readUInt32BE(20) : 0;
      if (!validPng || actualWidth !== output.width || actualHeight !== output.height) {
        throw new Error("Generated icon has invalid dimensions or PNG data: " + output.file
          + " (" + actualWidth + "x" + actualHeight + ")");
      }
    }
    // Android TV launchers display the 16:9 banner, not the square launcher icon.
    const bannerPage = await browser.newPage({ viewport: { width: 320, height: 180 }, deviceScaleFactor: 1 });
    await bannerPage.setContent(`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;width:320px;height:180px;overflow:hidden;background:linear-gradient(135deg,#171719,#05070d 55%,#101a2d);display:flex;align-items:center;gap:18px;padding:14px 22px;box-sizing:border-box;color:#f2dfb7;font-family:Arial,sans-serif"><img src="data:image/svg+xml;base64,${svg}" style="width:142px;height:142px;object-fit:contain;flex:none"/><div style="min-width:0"><div style="font-size:31px;font-weight:700;letter-spacing:-1px;color:#fff">DailyHub</div><div style="font-size:15px;letter-spacing:1.5px;color:#ffcf45;margin-top:5px">BY PHILGOOD</div><div style="height:3px;width:130px;background:#f5b82e;margin-top:13px;border-radius:2px"></div></div></body></html>`);
    await bannerPage.locator("img").evaluate(image => image.decode());
    const bannerPath = "android-tv/app/src/main/res/drawable-nodpi/tv_banner_brand.png";
    await bannerPage.screenshot({ path: bannerPath, type: "png" });
    const banner = fs.readFileSync(bannerPath);
    if (banner.length < 500 || banner.readUInt32BE(16) !== 320 || banner.readUInt32BE(20) !== 180) {
      throw new Error("Generated Android TV banner is invalid or has incorrect dimensions.");
    }
    await bannerPage.close();
    console.log("Rendered matching DailyHub favicon, iOS touch icon, Android launcher icon and branded Android TV banner from favicon.svg.");
  } finally {
    await browser.close();
  }
})();
