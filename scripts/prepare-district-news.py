#!/usr/bin/env python3
"""Build fresh, deduplicated news snapshots for all ten Kyiv districts."""
import datetime as dt
import email.utils
import json
import re
import sys
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "kyiv-district-news.json"
DISTRICTS = {
    "holosiiv": ("Голосіївський", "https://golos.kyivcity.gov.ua/"),
    "darn": ("Дарницький", "https://darn.kyivcity.gov.ua/"),
    "desn": ("Деснянський", "https://desn.kyivcity.gov.ua/"),
    "dnipro": ("Дніпровський", "https://dnipr.kyivcity.gov.ua/"),
    "obolon": ("Оболонський", "https://obolon.kyivcity.gov.ua/"),
    "pechersk": ("Печерський", "https://pechersk.kyivcity.gov.ua/"),
    "podil": ("Подільський", "https://podil.kyivcity.gov.ua/"),
    "svyatoshyn": ("Святошинський", "https://svyat.kyivcity.gov.ua/"),
    "solomianskyi": ("Солом'янський", "https://solom.kyivcity.gov.ua/"),
    "shevchenkivskyi": ("Шевченківський", "https://shev.kyivcity.gov.ua/"),
}
MAX_AGE = dt.timedelta(hours=48)
FUTURE_TOLERANCE = dt.timedelta(hours=1)


def parse_items(raw):
    if len(raw) > 4 * 1024 * 1024:
        raise ValueError("RSS exceeds 4 MiB")
    root = ET.fromstring(raw)
    items = []
    for node in root.iter():
        if node.tag.rsplit("}", 1)[-1].lower() != "item":
            continue
        fields = {}
        for child in list(node):
            fields[child.tag.rsplit("}", 1)[-1].lower()] = "".join(child.itertext()).strip()
        title = fields.get("title", "")
        if title:
            items.append({"title": title, "pubDate": fields.get("pubdate") or fields.get("date") or fields.get("published") or ""})
    return items


def normalize_title(value):
    value = re.sub(r"\s+", " ", str(value or "")).strip()
    value = re.sub(r"\s+-\s+[^-]{2,100}$", "", value).strip()
    return re.sub(r"[^0-9a-zа-яіїєґ]+", "", value.casefold())


def filter_items(items, now=None):
    now = now or dt.datetime.now(dt.timezone.utc)
    cutoff = now - MAX_AGE
    future_limit = now + FUTURE_TOLERANCE
    result, seen = [], set()
    for item in items:
        title = re.sub(r"\s+", " ", str(item.get("title") or "")).strip()
        try:
            published = email.utils.parsedate_to_datetime(str(item.get("pubDate") or "").strip())
            if published.tzinfo is None:
                published = published.replace(tzinfo=dt.timezone.utc)
            published = published.astimezone(dt.timezone.utc)
        except Exception:
            continue
        if published < cutoff or published > future_limit:
            continue
        letters = re.findall(r"[A-Za-zА-Яа-яІіЇїЄєҐґ]", title)
        cyrillic = re.findall(r"[А-Яа-яІіЇїЄєҐґ]", title)
        if len(title) < 18 or not letters or len(cyrillic) / len(letters) < 0.45:
            continue
        key = normalize_title(title)
        if not key or key in seen:
            continue
        seen.add(key)
        result.append({"title": title, "pubDate": email.utils.format_datetime(published)})
    result.sort(key=lambda item: email.utils.parsedate_to_datetime(item["pubDate"]), reverse=True)
    return result[:12]


def fetch_district(key, name, homepage):
    host = urllib.parse.urlparse(homepage).netloc
    query = urllib.parse.urlencode({
        "q": f"site:{host}", "hl": "uk", "gl": "UA", "ceid": "UA:uk"
    })
    url = "https://news.google.com/rss/search?" + query
    errors = []
    for attempt in range(3):
        try:
            request = urllib.request.Request(url, headers={
                "User-Agent": "Mozilla/5.0 (compatible; DailyHub/1.0)",
                "Accept": "application/rss+xml, application/xml, text/xml",
            })
            with urllib.request.urlopen(request, timeout=30) as response:
                items = parse_items(response.read(4 * 1024 * 1024 + 1))
            fresh = filter_items(items)
            if fresh:
                print(f"{name}: Google News site search: {len(fresh)} fresh headlines")
                time.sleep(2)
                return {"name": name, "url": homepage, "stale": False, "items": fresh}
            errors.append("Google News: no fresh Ukrainian headlines")
            break
        except Exception as exc:
            if getattr(exc, "code", None) == 429 and attempt < 2:
                delay = 3 * (attempt + 1)
                print(f"{name}: Google News rate-limited; retrying in {delay}s")
                time.sleep(delay)
                continue
            errors.append(f"Google News: {exc}")
            break
    print(f"WARNING {name}: " + " | ".join(errors))
    time.sleep(2)
    return {"name": name, "url": homepage, "stale": True, "items": [], "error": " | ".join(errors)[:500]}

def self_test():
    assert len(DISTRICTS) == 10, "Expected all ten Kyiv districts"
    now = dt.datetime(2026, 12, 17, 12, 0, tzinfo=dt.timezone.utc)
    fresh = email.utils.format_datetime(now - dt.timedelta(hours=2))
    old = email.utils.format_datetime(now - dt.timedelta(days=4))
    future = email.utils.format_datetime(now + dt.timedelta(hours=3))
    items = [
        {"title": "У Деснянському районі ремонтують важливу ділянку дороги", "pubDate": fresh},
        {"title": "У Деснянському районі ремонтують важливу ділянку дороги!", "pubDate": fresh},
        {"title": "Старе повідомлення про ремонт дороги в районі", "pubDate": old},
        {"title": "Нове повідомлення про важливу подію у районі", "pubDate": future},
        {"title": "New district road repair announcement", "pubDate": fresh},
        {"title": "Матеріал без дати публікації"},
    ]
    filtered = filter_items(items, now)
    assert len(filtered) == 1, filtered
    assert filtered[0]["title"].startswith("У Деснянському")
    print("District news self-tests passed: freshness, future dates, language, duplicates, missing dates.")


def main():
    if "--self-test" in sys.argv:
        self_test()
        return
    try:
        previous = json.loads(OUTPUT.read_text(encoding="utf-8"))
        previous_districts = previous.get("districts", {})
    except Exception:
        previous_districts = {}
    result = {}
    for key, (name, homepage) in DISTRICTS.items():
        fresh = fetch_district(key, name, homepage)
        if fresh["items"]:
            result[key] = fresh
            continue
        cached = previous_districts.get(key, {})
        cached_items = cached.get("items", []) if isinstance(cached, dict) else []
        if cached_items:
            result[key] = {
                "name": name, "url": homepage, "stale": True,
                "items": cached_items[:12], "error": fresh.get("error", "Source temporarily unavailable"),
            }
            print(f"Using cached {name} headlines: {len(result[key]['items'])}")
        else:
            result[key] = fresh
    output = {
        "updated_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
        "districts": result,
    }
    OUTPUT.write_text(json.dumps(output, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    total = sum(len(item["items"]) for item in result.values())
    print(f"Kyiv district snapshot complete: {total} headlines across {len(DISTRICTS)} districts.")


if __name__ == "__main__":
    main()
