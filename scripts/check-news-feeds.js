const fs = require("fs");
const vm = require("vm");

const html = fs.readFileSync("index.html", "utf8");
const match = html.match(/const feedsByLanguage\s*=\s*(\{[\s\S]*?\n \});/);
if (!match) throw new Error("Could not read feedsByLanguage from index.html");
const feedsByLanguage = vm.runInNewContext("(" + match[1] + ")");
const report = [];
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function headlineLanguageRatio(items) {
  const text = items.slice(0, 12).map(item => String(item.title || "")).join(" ");
  const letters = text.match(/[A-Za-zА-Яа-яІіЇїЄєҐґ]/g) || [];
  const latin = text.match(/[A-Za-z]/g) || [];
  const cyrillic = text.match(/[А-Яа-яІіЇїЄєҐґ]/g) || [];
  return {
    headlines: items.length,
    latinRatio: letters.length ? Number((latin.length / letters.length).toFixed(2)) : 0,
    cyrillicRatio: letters.length ? Number((cyrillic.length / letters.length).toFixed(2)) : 0
  };
}

async function checkFeed(lang, key, feed) {
  if (lang === "uk" && key === "kyiv") {
    return { language: lang, key, name: feed.name, url: feed.url, status: "snapshot-managed", note: "Checked by the separate Kyiv snapshot step in the Pages workflow." };
  }
  const url = "https://api.rss2json.com/v1/api.json?rss_url=" + encodeURIComponent(feed.url);
  try {
    const response = await fetch(url, {
      headers: { "User-Agent": "DailyHub-News-Monitor/1.0" },
      signal: AbortSignal.timeout(15000)
    });
    if (!response.ok) {
      const status = [401, 403, 429].includes(response.status) ? "blocked-or-rate-limited" : "http-error";
      return { language: lang, key, name: feed.name, url: feed.url, status, http: response.status };
    }
    const data = await response.json();
    if (data.status !== "ok" || !Array.isArray(data.items)) {
      return { language: lang, key, name: feed.name, url: feed.url, status: "invalid-feed", note: String(data.message || data.status || "Invalid RSS response").slice(0, 180) };
    }
    const items = data.items.filter(item => item && typeof item.title === "string" && item.title.trim());
    if (!items.length) return { language: lang, key, name: feed.name, url: feed.url, status: "empty" };
    const ratios = headlineLanguageRatio(items);
    const expected = lang === "en" ? ratios.latinRatio >= 0.55 : ratios.cyrillicRatio >= 0.35;
    return {
      language: lang, key, name: feed.name, url: feed.url,
      status: expected ? "ok" : "language-warning",
      ...ratios,
      note: lang === "ru" || lang === "uk" ? "Alphabet check only; Cyrillic does not distinguish Russian from Ukrainian." : undefined
    };
  } catch (error) {
    return { language: lang, key, name: feed.name, url: feed.url, status: "request-error", note: String(error && error.message || error).slice(0, 180) };
  }
}

(async () => {
  for (const lang of ["uk", "ru", "en"]) {
    for (const [key, feed] of Object.entries(feedsByLanguage[lang] || {})) {
      report.push(await checkFeed(lang, key, feed));
      await sleep(350);
    }
  }
  const counts = report.reduce((result, item) => {
    result[item.status] = (result[item.status] || 0) + 1;
    return result;
  }, {});
  const output = { checkedAt: new Date().toISOString(), total: report.length, counts, feeds: report };
  fs.mkdirSync("news-monitor-report", { recursive: true });
  fs.writeFileSync("news-monitor-report/report.json", JSON.stringify(output, null, 2) + "\n");
  console.log("DailyHub RSS monitoring summary");
  console.log(JSON.stringify(counts, null, 2));
  for (const item of report) console.log(item.language.toUpperCase(), item.name + ":", item.status, item.http ? "HTTP " + item.http : "", item.headlines ? item.headlines + " headlines" : "", item.note || "");
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
