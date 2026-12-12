const fs = require("fs");
const vm = require("vm");

const html = fs.readFileSync("index.html", "utf8");
const match = html.match(/const feedsByLanguage\s*=\s*(\{[\s\S]*?\n \});/);
if (!match) throw new Error("Could not read feedsByLanguage from index.html");
const feedsByLanguage = vm.runInNewContext("(" + match[1] + ")");
const report = [];
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

const languageMarkers = {
  uk: ["що", "це", "які", "який", "яка", "також", "повідомили", "повідомляє", "зазначили", "зазначає", "наразі", "щодо", "зокрема", "внаслідок", "унаслідок", "під час"],
  ru: ["что", "это", "который", "которая", "которые", "также", "сообщили", "сообщает", "отметили", "отмечает", "сейчас", "по данным", "заявил", "заявила", "в результате", "во время"]
};

function classifyHeadlineLanguage(value) {
  const title = String(value || "").toLocaleLowerCase("uk");
  const words = title.match(/[\\p{L}]+/gu) || [];
  const ukWords = languageMarkers.uk.filter(marker => marker.includes(" ") ? title.includes(marker) : words.includes(marker)).length;
  const ruWords = languageMarkers.ru.filter(marker => marker.includes(" ") ? title.includes(marker) : words.includes(marker)).length;
  const ukLetters = (title.match(/[іїєґ]/g) || []).length;
  const ruLetters = (title.match(/[ыэъё]/g) || []).length;
  if (ukWords >= 2 || (ukWords >= 1 && ukLetters >= 1) || ukLetters >= 2) return "uk";
  if (ruWords >= 2 || (ruWords >= 1 && ruLetters >= 1) || ruLetters >= 2) return "ru";
  return "undetermined";
}

function headlineLanguageRatio(items) {
  const titles = items.slice(0, 12).map(item => String(item.title || ""));
  const text = titles.join(" ");
  const letters = text.match(/[A-Za-zА-Яа-яІіЇїЄєҐґ]/g) || [];
  const latin = text.match(/[A-Za-z]/g) || [];
  const cyrillic = text.match(/[А-Яа-яІіЇїЄєҐґ]/g) || [];
  const classified = titles.map(classifyHeadlineLanguage);
  return {
    headlines: items.length,
    latinRatio: letters.length ? Number((latin.length / letters.length).toFixed(2)) : 0,
    cyrillicRatio: letters.length ? Number((cyrillic.length / letters.length).toFixed(2)) : 0,
    likelyUkrainian: classified.filter(language => language === "uk").length,
    likelyRussian: classified.filter(language => language === "ru").length,
    undetermined: classified.filter(language => language === "undetermined").length
  };
}

function runLanguageClassifierSelfTests() {
  const cases = [
    ["Що відомо про ситуацію в Києві", "uk"],
    ["Україна отримала нову допомогу, повідомили урядовці", "uk"],
    ["Что известно о ситуации в Киеве", "ru"],
    ["Россия заявила о новых мерах, сообщили власти", "ru"],
    ["European leaders meet in Brussels", "undetermined"]
  ];
  for (const [headline, expected] of cases) {
    const actual = classifyHeadlineLanguage(headline);
    if (actual !== expected) throw new Error("Language classifier self-test failed: " + headline + " => " + actual + ", expected " + expected);
  }
}
runLanguageClassifierSelfTests();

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
    const alphabetExpected = lang === "en" ? ratios.latinRatio >= 0.55 : ratios.cyrillicRatio >= 0.35;
    const confidentlyOther = lang === "uk" ? ratios.likelyRussian : lang === "ru" ? ratios.likelyUkrainian : 0;
    const likelyOtherRatio = ratios.headlines ? confidentlyOther / Math.min(ratios.headlines, 12) : 0;
    const expected = alphabetExpected && likelyOtherRatio < 0.5;
    return {
      language: lang, key, name: feed.name, url: feed.url,
      status: expected ? "ok" : "language-warning",
      ...ratios,
      note: !alphabetExpected ? "Unexpected writing system ratio." : likelyOtherRatio >= 0.5 ? "Several headlines contain strong markers of the other Cyrillic language; inspect manually." : "Ukrainian/Russian classification is heuristic and intentionally reports only strong signals."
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
