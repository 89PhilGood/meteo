const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const small = fs.readFileSync("favicon.svg").toString("base64");
const full = fs.readFileSync("brand-full.svg").toString("base64");
const maskable = fs.readFileSync("brand-maskable.svg").toString("base64");
const adaptive = fs.readFileSync("brand-adaptive.svg").toString("base64");
const res = "android-tv/app/src/main/res";
function validatePng(file, width, height) {
  const png = fs.readFileSync(file);
  if (png.length < 100 || !png.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) ||
      png.readUInt32BE(16) !== width || png.readUInt32BE(20) !== height) {
    throw new Error("Generated icon has invalid PNG data or dimensions: " + file);
  }
}
(async () => {
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.CHROMIUM_EXECUTABLE ? { executablePath: process.env.CHROMIUM_EXECUTABLE } : {})
  });
  try {
    const page = await browser.newPage({ viewport: { width: 32, height: 32 }, deviceScaleFactor: 1 });
    const outputs = [
      { file: "favicon-16.png", size: 16, source: small, background: "transparent" },
      { file: "favicon-32.png", size: 32, source: small, background: "transparent" },
      { file: "apple-touch-icon.png", size: 180, source: full, background: "#101C32" },
      { file: "android-icon-192.png", size: 192, source: full, background: "#101C32" },
      { file: "android-icon-512.png", size: 512, source: full, background: "#101C32" },
      { file: "android-icon-maskable-512.png", size: 512, source: maskable, background: "#101C32" },
      { file: res + "/drawable-nodpi/tv_icon_brand.png", size: 512, source: full, background: "#101C32" },
      { file: res + "/drawable-nodpi/tv_icon_foreground_brand.png", size: 512, source: adaptive, background: "transparent" },
      ...[["mdpi",48],["hdpi",72],["xhdpi",96],["xxhdpi",144],["xxxhdpi",192]].map(([density,size]) => ({
        file: res + "/mipmap-" + density + "/ic_launcher.png", size, source: small, background: "transparent"
      }))
    ];
    for (const output of outputs) {
      fs.mkdirSync(path.dirname(output.file), { recursive: true });
      await page.setViewportSize({ width: output.size, height: output.size });
      await page.setContent(`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;width:100vw;height:100vh;overflow:hidden;background:${output.background}"><img src="data:image/svg+xml;base64,${output.source}" style="display:block;width:100vw;height:100vh" /></body></html>`);
      await page.locator("img").evaluate(image => image.decode());
      await page.screenshot({ path: output.file, type: "png", omitBackground: true });
      validatePng(output.file, output.size, output.size);
    }
    // Android TV uses the landscape banner, with the compact approved mark at left
    // and full brand text rendered large enough for couch-distance recognition.
    await page.setViewportSize({ width: 320, height: 180 });
    await page.setContent(`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;width:320px;height:180px;overflow:hidden;background:linear-gradient(135deg,#101C32,#192A47);display:flex;align-items:center;padding:22px 18px;box-sizing:border-box;color:#F0F5FA;font-family:Arial,sans-serif"><img src="data:image/svg+xml;base64,${small}" style="width:104px;height:104px;object-fit:contain;flex:none;margin-right:15px"/><div style="min-width:0;flex:1"><div style="font-size:27px;font-weight:700;letter-spacing:-.7px;color:#F0F5FA;white-space:nowrap">Daily Hub</div><div style="font-size:15px;font-weight:600;color:#FFC84B;margin-top:6px;white-space:nowrap">by PhilGood</div><div style="height:3px;max-width:136px;background:#4C9BFF;margin-top:13px;border-radius:2px"></div></div></body></html>`);
    await page.locator("img").evaluate(image => image.decode());
    const bannerPath = res + "/drawable-nodpi/tv_banner_brand.png";
    await page.screenshot({ path: bannerPath, type: "png" });
    validatePng(bannerPath, 320, 180);
    await page.close();
    console.log("Rendered approved Horizon Daily Hub by PhilGood favicon, full PWA/iOS icons, Android adaptive/legacy launcher icons, and branded TV banner.");
  } finally {
    await browser.close();
  }
})();
