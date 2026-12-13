#!/usr/bin/env python3
"""Live endpoint smoke checks for DailyHub's public data providers.

This checks the same public services used by the web app. It intentionally
uses Kyiv's built-in default coordinates and does not read user location data.
"""
import csv
import datetime as dt
import io
import json
import math
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

USER_AGENT = "DailyHub-LiveDataHealth/1.0 (+https://89philgood.github.io/meteo/)"
NOW = dt.datetime.now(dt.timezone.utc)


def fetch(name, url, accept="application/json", require_cors=False):
    last_error = None
    for attempt in range(2):
        request = urllib.request.Request(
            url,
            headers={"User-Agent": USER_AGENT, "Accept": accept},
        )
        try:
            with urllib.request.urlopen(request, timeout=18) as response:
                status = response.status
                body = response.read(8 * 1024 * 1024 + 1)
                if len(body) > 8 * 1024 * 1024:
                    raise RuntimeError("response exceeds 8 MiB")
                if status != 200:
                    raise RuntimeError("HTTP " + str(status))
                if require_cors:
                    cors = response.headers.get("Access-Control-Allow-Origin", "")
                    if cors.strip() not in ("*", "https://89philgood.github.io"):
                        raise RuntimeError("missing/invalid Access-Control-Allow-Origin header")
                print("PASS", name, "HTTP", status, "bytes", len(body))
                return body
        except Exception as exc:
            last_error = exc
            if attempt == 0:
                time.sleep(2)
    raise RuntimeError(name + ": " + str(last_error))


def json_data(name, url, require_cors=False):
    body = fetch(name, url, require_cors=require_cors)
    try:
        return json.loads(body.decode("utf-8-sig"))
    except Exception as exc:
        raise RuntimeError(name + ": invalid JSON: " + str(exc))


def check_weather():
    query = urllib.parse.urlencode({
        "latitude": "50.4501",
        "longitude": "30.5234",
        "timezone": "Europe/Kyiv",
        "forecast_days": "5",
        "models": "best_match",
        "cell_selection": "land",
        "current": "temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,precipitation,weather_code,is_day",
        "hourly": "temperature_2m,apparent_temperature,precipitation_probability,weather_code",
        "daily": "sunrise,sunset,temperature_2m_max,temperature_2m_min,weather_code",
    })
    data = json_data("Open-Meteo forecast", "https://api.open-meteo.com/v1/forecast?" + query)
    current = data.get("current") or {}
    daily = data.get("daily") or {}
    required = ("temperature_2m", "apparent_temperature", "relative_humidity_2m", "wind_speed_10m", "weather_code", "is_day")
    missing = [key for key in required if not isinstance(current.get(key), (int, float))]
    if missing:
        raise RuntimeError("Open-Meteo current payload missing numeric fields: " + ", ".join(missing))
    if not all(len(daily.get(key, [])) >= 5 for key in ("time", "sunrise", "sunset", "temperature_2m_max", "temperature_2m_min", "weather_code")):
        raise RuntimeError("Open-Meteo daily forecast does not contain five complete days")
    print("PASS Open-Meteo schema: current conditions and five forecast days")


def check_geocoding():
    query = urllib.parse.urlencode({"name": "Kyiv", "count": "5", "language": "uk", "format": "json"})
    data = json_data("Open-Meteo geocoding", "https://geocoding-api.open-meteo.com/v1/search?" + query)
    results = data.get("results") or []
    if not any(isinstance(item.get("latitude"), (int, float)) and isinstance(item.get("longitude"), (int, float)) for item in results if isinstance(item, dict)):
        raise RuntimeError("Open-Meteo geocoding returned no usable city coordinates")
    print("PASS Open-Meteo geocoding: Kyiv search returned usable coordinates")


def check_nbu():
    data = json_data("National Bank of Ukraine rates", "https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?json")
    if not isinstance(data, list):
        raise RuntimeError("NBU response is not a list")
    rates = {item.get("cc"): item.get("rate") for item in data if isinstance(item, dict)}
    for currency in ("USD", "EUR"):
        value = rates.get(currency)
        if not isinstance(value, (int, float)) or not math.isfinite(value) or value <= 0:
            raise RuntimeError("NBU response has no valid " + currency + " rate")
    print("PASS NBU rates: USD", rates["USD"], "EUR", rates["EUR"])


def parse_date(value):
    value = (value or "").strip()
    for fmt in ("%Y-%m-%d", "%d.%m.%Y", "%Y/%m/%d"):
        try:
            return dt.datetime.strptime(value[:10], fmt).date()
        except ValueError:
            pass
    return None


def check_fuel_prices():
    body = fetch("AZS24 network fuel prices", "https://azs24.com.ua/vidkryti-dani/tsiny-merezhi.csv", accept="text/csv, text/plain")
    rows = csv.DictReader(io.StringIO(body.decode("utf-8-sig")))
    allowed = {"a95", "a95plus", "dp", "dpplus", "gaz"}
    unique = {}
    fresh = {}
    today = NOW.date()
    for row in rows:
        fuel = (row.get("fuel") or "").strip().lower()
        network = (row.get("network") or "").strip()
        try:
            price = float(row.get("avg_uah") or 0)
        except (TypeError, ValueError):
            continue
        if fuel not in allowed or not network or not math.isfinite(price) or price <= 0:
            continue
        key = (network, fuel)
        stamp = parse_date(row.get("date"))
        if key not in unique or (row.get("date") or "") > (unique[key].get("date") or ""):
            unique[key] = row
        if stamp and 0 <= (today - stamp).days <= 14:
            if key not in fresh or stamp > fresh[key][0]:
                fresh[key] = (stamp, row)
    if len(unique) < 20:
        raise RuntimeError("AZS24 returned fewer than 20 valid network/fuel prices: " + str(len(unique)))
    if len(fresh) < 20:
        raise RuntimeError("AZS24 returned fewer than 20 fresh (14-day) network/fuel prices: " + str(len(fresh)))
    latest = max(stamp for stamp, _ in fresh.values())
    print("PASS AZS24 prices:", len(unique), "valid pairs;", len(fresh), "fresh pairs; latest date", latest.isoformat())


def station_items(payload):
    if isinstance(payload, list):
        return payload
    if not isinstance(payload, dict):
        return []
    for key in ("stations", "items", "results", "features"):
        if isinstance(payload.get(key), list):
            return payload[key]
    data = payload.get("data")
    if isinstance(data, list):
        return data
    if isinstance(data, dict):
        return station_items(data)
    return []


def check_stations():
    params = urllib.parse.urlencode({
        "south": "50.37510",
        "west": "30.41340",
        "north": "50.52510",
        "east": "30.63340",
        "fuel": "a95",
    })
    data = json_data("20.com.ua nearby stations", "https://20.com.ua/api/v1/stations/bbox?" + params, require_cors=True)
    items = station_items(data)
    usable = 0
    for item in items:
        if not isinstance(item, dict):
            continue
        obj = item.get("properties") if isinstance(item.get("properties"), dict) else item
        coords = (item.get("geometry") or {}).get("coordinates") if isinstance(item.get("geometry"), dict) else None
        lat = obj.get("lat", obj.get("latitude", obj.get("y")))
        lon = obj.get("lon", obj.get("lng", obj.get("longitude", obj.get("x"))))
        if isinstance(coords, list) and len(coords) >= 2:
            lon = lon if lon is not None else coords[0]
            lat = lat if lat is not None else coords[1]
        try:
            lat, lon = float(lat), float(lon)
        except (TypeError, ValueError):
            continue
        if math.isfinite(lat) and -90 <= lat <= 90 and math.isfinite(lon) and -180 <= lon <= 180:
            usable += 1
    if usable == 0:
        raise RuntimeError("20.com.ua returned no stations with usable coordinates")
    print("PASS 20.com.ua stations:", usable, "geolocated stations; browser CORS header present")


def main():
    checks = (check_weather, check_geocoding, check_nbu, check_fuel_prices, check_stations)
    errors = []
    for check in checks:
        try:
            check()
        except Exception as exc:
            errors.append(str(exc))
            print("FAIL", str(exc))
    if errors:
        print("\nLive data health failed:", len(errors), "of", len(checks), "checks")
        sys.exit(1)
    print("\nAll", len(checks), "live data provider checks passed.")


if __name__ == "__main__":
    main()
