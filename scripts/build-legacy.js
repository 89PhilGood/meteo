const fs = require("fs");
const babel = require("@babel/core");
const presetEnv = require("@babel/preset-env");
const postcss = require("postcss");

const file = "index.html";
let html = fs.readFileSync(file, "utf8");
let scriptCount = 0;

html = html.replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script>)/gi, function (whole, open, source, close) {
  if (!source.trim() || /\bsrc\s*=/.test(open)) return whole;
  scriptCount++;
  const result = babel.transformSync(source, {
    filename: "meteo-inline-" + scriptCount + ".js",
    sourceType: "script",
    comments: true,
    compact: false,
    presets: [[presetEnv, {
      targets: { ios: "12.0", safari: "12.0" },
      modules: false,
      bugfixes: true,
      useBuiltIns: false
    }]]
  });
  return open + result.code + close;
});

let styleCount = 0;
html = html.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, function (whole, open, css, close) {
  styleCount++;
  const root = postcss.parse(css, { from: "meteo-inline-" + styleCount + ".css" });
  root.walkDecls(function (decl) {
    const value = decl.value;
    if (/clamp\(/i.test(value)) {
      decl.cloneBefore({
        value: value.replace(/clamp\(\s*([^,]+),\s*([^,]+),\s*([^)]+)\)/ig, "$1")
      });
    }
    if (/100dvh/i.test(value)) decl.cloneBefore({ value: value.replace(/100dvh/ig, "100vh") });
    if (/100svh/i.test(value)) decl.cloneBefore({ value: value.replace(/100svh/ig, "100vh") });
    if (decl.prop === "inset") {
      const v = decl.value;
      decl.cloneBefore({ prop: "top", value: v });
      decl.cloneBefore({ prop: "right", value: v });
      decl.cloneBefore({ prop: "bottom", value: v });
      decl.cloneBefore({ prop: "left", value: v });
    }
    if (decl.prop === "gap") decl.cloneBefore({ prop: "grid-gap", value: decl.value });
  });
  return open + root.toString() + close;
});

if (!scriptCount) throw new Error("No inline JavaScript found; refusing to build.");
if (!styleCount) throw new Error("No inline CSS found; refusing to build.");
const jsOnly = Array.from(html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))
  .map(function (match) { return match[1]; }).join("\n");
if (/\?\./.test(jsOnly) || /\?\?/.test(jsOnly)) {
  throw new Error("Modern optional/nullish syntax remains after transpilation.");
}
html = html.replace(/(<meta name="meteo-build" content=")[^"]+(")/, "$1" + new Date().toISOString() + "$2");
fs.writeFileSync(file, html, "utf8");
console.log("Legacy Safari build complete:", scriptCount, "scripts,", styleCount, "styles; target iOS 12 / Safari 12.");
