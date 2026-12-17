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
from html.parser import HTMLParser
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "kyiv-district-news.json"
DISTRICTS = {
    "holosiiv": ("Голосіївський", "https://golos.kyivcity.gov.ua/"),
    "darn": ("Дарницький", "https://darn.kyivcity.gov.ua/"),
    "desn": ("Деснянський", "https://desn.kyivcity.gov.ua/"),
    "dnipro": ("Дніпровський", "https://dnipr.kyivcity.gov.ua/"),
    "obolon": ("Оболонський", "https://obolon.kyivcity.gov.ua/"),
    "pechersk": ("Печерський", "https://pechersk.kyivcity.gov.ua/?mode=news"),
    "podil": ("Подільський", "https://podil.kyivcity.gov.ua/"),
    "svyatoshyn": ("Святошинський", "https://svyat.kyivcity.gov.ua/"),
    "solomianskyi": ("Солом'янський", "https://solom.kyivcity.gov.ua/"),
    "shevchenkivskyi": ("Шевченківський", "https://shev.kyivcity.gov.ua/"),
}
MAX_AGE = dt.timedelta(days=7)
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


class NewsLinkParser(HTMLParser):
    def __init__(self, base_url):
        super().__init__()
        self.base_url = base_url
        self.active = None
        self.links = []

    def handle_starttag(self, tag, attrs):
        if tag.lower() != "a":
            return
        href = dict(attrs).get("href", "")
        path = urllib.parse.urlparse(href).path
        if re.search(r"/news/[^/]+", path):
            self.active = [urllib.parse.urljoin(self.base_url, href), []]

    def handle_data(self, data):
        if self.active is not None:
            self.active[1].append(data)

    def handle_endtag(self, tag):
        if tag.lower() == "a" and self.active is not None:
            url, parts = self.active
            title = re.sub(r"\s+", " ", " ".join(parts)).strip()
            if title and len(title) >= 18:
                self.links.append((url, title))
            self.active = None


def parse_article_date(raw_html):
    class DateParser(HTMLParser):
        def __init__(self):
            super().__init__()
            self.values = []
            self.text = []

        def handle_starttag(self, tag, attrs):
            attrs = dict(attrs)
            if tag.lower() == "meta":
                key = (attrs.get("property") or attrs.get("name") or "").lower()
                if key in {"article:published_time", "date", "pubdate", "publishdate"} and attrs.get("content"):
                    self.values.append(attrs["content"])
            if tag.lower() == "time" and attrs.get("datetime"):
                self.values.append(attrs["datetime"])

        def handle_data(self, data):
            self.text.append(data)

    parser = DateParser()
    parser.feed(raw_html)
    for value in parser.values:
        try:
            parsed = dt.datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
            if parsed.tzinfo is None:
                parsed = parsed.replace(tzinfo=ZoneInfo("Europe/Kyiv"))
            return parsed.astimezone(dt.timezone.utc)
        except Exception:
            try:
                parsed = email.utils.parsedate_to_datetime(value.strip())
                if parsed.tzinfo is None:
                    parsed = parsed.replace(tzinfo=dt.timezone.utc)
                return parsed.astimezone(dt.timezone.utc)
            except Exception:
                pass
    text = re.sub(r"\s+", " ", " ".join(parser.text))
    months = {
        "січня": 1, "лютого": 2, "березня": 3, "квітня": 4, "травня": 5, "червня": 6,
        "липня": 7, "серпня": 8, "вересня": 9, "жовтня": 10, "листопада": 11, "грудня": 12,
    }
    match = re.search(r"Опубліковано\s+(\d{1,2})\s+([А-Яа-яІіЇїЄєҐґ]+)\s+(\d{4})\s+року(?:\s+о\s+(\d{1,2}):(\d{2}))?", text, re.IGNORECASE)
    if not match:
        return None
    month = months.get(match.group(2).lower())
    if not month:
        return None
    published = dt.datetime(
        int(match.group(3)), month, int(match.group(1)),
        int(match.group(4) or 0), int(match.group(5) or 0),
        tzinfo=ZoneInfo("Europe/Kyiv"),
    )
    return published.astimezone(dt.timezone.utc)


def fetch_official_homepage(homepage, name):
    request = urllib.request.Request(homepage, headers={"User-Agent": "Mozilla/5.0 (compatible; DailyHub/1.0)"})
    with urllib.request.urlopen(request, timeout=20) as response:
        raw = response.read(3 * 1024 * 1024 + 1)
    if len(raw) > 3 * 1024 * 1024:
        raise ValueError("District homepage exceeds 3 MiB")
    html = raw.decode("utf-8", errors="replace")
    parser = NewsLinkParser(homepage)
    parser.feed(html)
    result = []
    seen_urls = set()
    for url, title in parser.links:
        if url in seen_urls:
            continue
        seen_urls.add(url)
        try:
            article_request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; DailyHub/1.0)"})
            with urllib.request.urlopen(article_request, timeout=15) as response:
                article_raw = response.read(2 * 1024 * 1024 + 1)
            if len(article_raw) > 2 * 1024 * 1024:
                continue
            published = parse_article_date(article_raw.decode("utf-8", errors="replace"))
            if published:
                result.append({"title": title, "pubDate": email.utils.format_datetime(published)})
        except Exception:
            continue
        if len(result) >= 12:
            break
        time.sleep(0.2)
    fresh = filter_items(result)
    if fresh:
        print(f"{name}: official homepage fallback: {len(fresh)} fresh headlines")
    return fresh


def fetch_official_reader(homepage, name):
    """Read the official timeline through Jina Reader when CI is blocked by the origin."""
    host = urllib.parse.urlparse(homepage).netloc.lower()
    timeline_url = urllib.parse.urljoin(homepage, "timeline")
    reader_url = "https://r.jina.ai/" + timeline_url
    request = urllib.request.Request(reader_url, headers={
        "User-Agent": "Mozilla/5.0 (compatible; DailyHub/1.0)",
        "Accept": "text/plain",
    })
    with urllib.request.urlopen(request, timeout=35) as response:
        raw = response.read(2 * 1024 * 1024 + 1)
    if len(raw) > 2 * 1024 * 1024:
        raise ValueError("Official timeline reader response exceeds 2 MiB")
    markdown = raw.decode("utf-8", errors="replace")
    links = re.findall(r"\[([^\]]{18,300})\]\((https?://[^)]+)\)", markdown)
    result, seen = [], set()
    for title, article_url in links:
        parsed = urllib.parse.urlparse(article_url)
        if parsed.netloc.lower() != host or not re.search(r"/news/[^/?#]+", parsed.path):
            continue
        article_url = urllib.parse.urlunparse((parsed.scheme, parsed.netloc, parsed.path, "", "", ""))
        if article_url in seen:
            continue
        seen.add(article_url)
        try:
            article_reader = "https://r.jina.ai/" + article_url
            article_request = urllib.request.Request(article_reader, headers={
                "User-Agent": "Mozilla/5.0 (compatible; DailyHub/1.0)",
                "Accept": "text/plain",
            })
            with urllib.request.urlopen(article_request, timeout=25) as response:
                article_raw = response.read(1024 * 1024 + 1)
            if len(article_raw) > 1024 * 1024:
                continue
            published = parse_article_date(article_raw.decode("utf-8", errors="replace"))
            if published:
                result.append({"title": re.sub(r"\s+", " ", title).strip(),
                               "pubDate": email.utils.format_datetime(published)})
        except Exception:
            continue
        if len(result) >= 12:
            break
        time.sleep(0.2)
    fresh = filter_items(result)
    if fresh:
        print(f"{name}: official timeline reader fallback: {len(fresh)} fresh headlines")
    return fresh


class TelegramChannelParser(HTMLParser):
    """Extract dated text posts from Telegram's public channel preview."""

    def __init__(self):
        super().__init__()
        self.stack = []
        self.current = None
        self.wrapper_depth = None
        self.text_depth = None
        self.items = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        classes = set((attrs.get("class") or "").split())
        depth = len(self.stack) + 1
        if "tgme_widget_message_wrap" in classes:
            self.current = {"title_parts": [], "pubDate": ""}
            self.wrapper_depth = depth
            self.text_depth = None
        if self.current is not None:
            if "tgme_widget_message_text" in classes:
                self.text_depth = depth
            if tag.lower() == "time" and attrs.get("datetime"):
                try:
                    published = dt.datetime.fromisoformat(attrs["datetime"].replace("Z", "+00:00"))
                    if published.tzinfo is None:
                        published = published.replace(tzinfo=ZoneInfo("Europe/Kyiv"))
                    self.current["pubDate"] = email.utils.format_datetime(published.astimezone(dt.timezone.utc))
                except ValueError:
                    self.current["pubDate"] = ""
        if tag.lower() not in {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}:
            self.stack.append((tag.lower(), classes))

    def handle_data(self, data):
        if self.current is not None and self.text_depth is not None and len(self.stack) >= self.text_depth:
            self.current["title_parts"].append(data)

    def handle_endtag(self, tag):
        depth = len(self.stack)
        if self.current is not None and self.text_depth == depth:
            self.text_depth = None
        if self.current is not None and self.wrapper_depth == depth:
            title = re.sub(r"\s+", " ", " ".join(self.current["title_parts"])).strip()
            if title and self.current["pubDate"]:
                self.items.append({"title": title, "pubDate": self.current["pubDate"]})
            self.current = None
            self.wrapper_depth = None
            self.text_depth = None
        if self.stack:
            self.stack.pop()


def fetch_official_telegram_channel(channel, name):
    """Use the public preview of a verified official district administration channel."""
    url = "https://t.me/s/" + channel
    request = urllib.request.Request(url, headers={
        "User-Agent": "Mozilla/5.0 (compatible; DailyHub/1.0)",
        "Accept": "text/html,application/xhtml+xml",
    })
    with urllib.request.urlopen(request, timeout=25) as response:
        raw = response.read(3 * 1024 * 1024 + 1)
    if len(raw) > 3 * 1024 * 1024:
        raise ValueError("Official Telegram preview exceeds 3 MiB")
    parser = TelegramChannelParser()
    parser.feed(raw.decode("utf-8", errors="replace"))
    fresh = filter_items(parser.items)
    if fresh:
        print(f"{name}: official Telegram channel fallback: {len(fresh)} fresh headlines")
    return fresh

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
                # Sparse district feeds should be supplemented by the official
                # timeline instead of treating a single indexed headline as complete.
                if len(fresh) < 3:
                    combined = list(fresh)
                    known = {normalize_title(item["title"]) for item in combined}
                    # Broaden sparse feeds beyond the district website domain.
                    # Keep only headlines that explicitly identify this district.
                    district_stems = {
                        "holosiiv": ("голосіїв", "голосеев"),
                        "darn": ("дарницьк", "дарниц"),
                        "desn": ("деснян", "троєщин", "троещин"),
                        "dnipro": ("дніпровськ", "днепровск"),
                        "obolon": ("оболон",),
                        "pechersk": ("печерськ", "печерск"),
                        "podil": ("подільськ", "подольск", "поділ", "подол"),
                        "svyatoshyn": ("святошин",),
                        "solomianskyi": ("солом'ян", "соломян", "соломен"),
                        "shevchenkivskyi": ("шевченківськ", "шевченковск"),
                    }
                    stems = district_stems.get(key, ())
                    district_query = urllib.parse.urlencode({
                        "q": f'"{name} район" Київ', "hl": "uk", "gl": "UA", "ceid": "UA:uk"
                    })
                    try:
                        broad_request = urllib.request.Request(
                            "https://news.google.com/rss/search?" + district_query,
                            headers={"User-Agent": "Mozilla/5.0 (compatible; DailyHub/1.0)",
                                     "Accept": "application/rss+xml, application/xml, text/xml"},
                        )
                        with urllib.request.urlopen(broad_request, timeout=20) as response:
                            broad_raw = response.read(4 * 1024 * 1024 + 1)
                        broad_items = filter_items(parse_items(broad_raw))
                        for item in broad_items:
                            title_folded = item["title"].casefold()
                            if stems and any(stem in title_folded for stem in stems):
                                title_key = normalize_title(item["title"])
                                if title_key and title_key not in known:
                                    combined.append(item)
                                    known.add(title_key)
                        if len(combined) > len(fresh):
                            print(f"{name}: district-keyword Google News enrichment: {len(combined)} total fresh headlines")
                    except Exception as exc:
                        errors.append(f"Google News district keyword search: {exc}")
                    try:
                        official_items = fetch_official_homepage(homepage, name)
                        for item in official_items:
                            key_title = normalize_title(item["title"])
                            if key_title and key_title not in known:
                                combined.append(item)
                                known.add(key_title)
                    except Exception as exc:
                        errors.append(f"official homepage: {exc}")
                    if len(combined) < 3:
                        try:
                            reader_items = fetch_official_reader(homepage, name)
                            for item in reader_items:
                                key_title = normalize_title(item["title"])
                                if key_title and key_title not in known:
                                    combined.append(item)
                                    known.add(key_title)
                        except Exception as exc:
                            errors.append(f"official timeline reader: {exc}")
                    # The Pechersk RDA also publishes through its verified
                    # Telegram channel. Treat it as a supplemental source when
                    # indexed media coverage is sparse, not only as last resort.
                    if key == "pechersk" and len(combined) < 3:
                        try:
                            telegram_items = fetch_official_telegram_channel("pechersk_rda", name)
                            for item in telegram_items:
                                key_title = normalize_title(item["title"])
                                if key_title and key_title not in known:
                                    combined.append(item)
                                    known.add(key_title)
                        except Exception as exc:
                            errors.append(f"official Telegram channel: {exc}")
                    combined.sort(key=lambda item: email.utils.parsedate_to_datetime(item["pubDate"]), reverse=True)
                    fresh = combined[:12]
                    print(f"{name}: sparse-feed enrichment: {len(fresh)} total fresh headlines")
                time.sleep(4)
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
    try:
        official_items = fetch_official_homepage(homepage, name)
        if official_items:
            time.sleep(4)
            return {"name": name, "url": homepage, "stale": False, "items": official_items}
        errors.append("official homepage: no fresh news")
    except Exception as exc:
        errors.append(f"official homepage: {exc}")
    try:
        reader_items = fetch_official_reader(homepage, name)
        if reader_items:
            time.sleep(4)
            return {"name": name, "url": homepage, "stale": False, "items": reader_items}
        errors.append("official timeline reader: no fresh news")
    except Exception as exc:
        errors.append(f"official timeline reader: {exc}")
    if key == "pechersk":
        try:
            telegram_items = fetch_official_telegram_channel("pechersk_rda", name)
            if telegram_items:
                time.sleep(4)
                return {"name": name, "url": "https://t.me/pechersk_rda", "stale": False, "items": telegram_items}
            errors.append("official Telegram channel: no fresh posts")
        except Exception as exc:
            errors.append(f"official Telegram channel: {exc}")
    print(f"WARNING {name}: " + " | ".join(errors))
    time.sleep(4)
    return {"name": name, "url": homepage, "stale": True, "items": [], "error": " | ".join(errors)[:500]}

def self_test():
    assert len(DISTRICTS) == 10, "Expected all ten Kyiv districts"
    link_parser = NewsLinkParser("https://pechersk.kyivcity.gov.ua/")
    link_parser.feed('<a href="/news/test-article">Новина Печерського району з важливою інформацією</a>')
    assert len(link_parser.links) == 1 and link_parser.links[0][0].endswith("/news/test-article")
    telegram_parser = TelegramChannelParser()
    telegram_parser.feed('<div class="tgme_widget_message_wrap"><div class="tgme_widget_message"><div class="tgme_widget_message_text">Офіційне   повідомлення Печерської РДА про важливу подію</div><time datetime="2026-12-17T12:03:00+02:00"></time></div></div>')
    assert len(telegram_parser.items) == 1 and telegram_parser.items[0]["title"].startswith("Офіційне повідомлення") and "  " not in telegram_parser.items[0]["title"], telegram_parser.items
    assert email.utils.parsedate_to_datetime(telegram_parser.items[0]["pubDate"]) == dt.datetime(2026, 12, 17, 10, 3, tzinfo=dt.timezone.utc), telegram_parser.items
    article_date = parse_article_date("<p>Опубліковано 17 грудня 2026 року о 12:03</p>")
    assert article_date == dt.datetime(2026, 12, 17, 10, 3, tzinfo=dt.timezone.utc), article_date
    now = dt.datetime(2026, 12, 17, 12, 0, tzinfo=dt.timezone.utc)
    fresh = email.utils.format_datetime(now - dt.timedelta(hours=2))
    old = email.utils.format_datetime(now - dt.timedelta(days=9))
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
