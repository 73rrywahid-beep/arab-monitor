"""Fixed institutional endpoints. No user-supplied URLs or paid services."""

import json, re, html, hashlib
from datetime import datetime, timezone
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urljoin, urlsplit
from time import strftime, monotonic
import requests, feedparser
from flask import Flask, jsonify
from lxml.html import fromstring

app = Flask(__name__)
sources = [
    (
        "联合国新闻",
        "国际组织",
        "https://news.un.org/feed/subscribe/en/news/region/middle-east/feed/rss.xml",
    ),
    ("美国能源信息署", "政府研究", "https://www.eia.gov/rss/todayinenergy.xml"),
    ("国际危机组织", "智库", "https://www.crisisgroup.org/rss.xml"),
    (
        "萨那战略研究中心",
        "智库",
        "https://sanaacenter.org/wp-json/wp/v2/posts?per_page=20",
    ),
    ("中国外交部", "官方表态", "https://www.mfa.gov.cn/web/wjdt_674879/fyrbt_674889/"),
    (
        "国际海事组织",
        "国际组织",
        "https://www.imo.org/en/mediacentre/pressbriefings/pages/default.aspx",
    ),
    (
        "英国外交发展部",
        "政府公告",
        "https://www.gov.uk/foreign-travel-advice/yemen.atom",
    ),
    ("也门萨巴通讯社（亚丁）", "政府媒体", "https://www.sabanew.net/"),
    ("美国白宫", "官方表态", "https://www.whitehouse.gov/briefings-statements/feed/"),
]


def collect(source):
    m, kind, url = source
    rows = {}

    def add(t, u, d, s="", pdf=""):
        u = urljoin(url, u)
        if urlsplit(u).scheme != "https" or urlsplit(u).hostname.replace(
            "www.", ""
        ) != urlsplit(url).hostname.replace("www.", ""):
            return

        def clean(v):
            return " ".join(html.unescape(re.sub("<[^>]+>", " ", v)).split())

        title = clean(t)
        if not title:
            return
        rows[u] = dict(
            m=m,
            kind=kind,
            t=title,
            u=u,
            d=d,
            s=clean(s)[:280],
            pdf=pdf,
            id="D" + hashlib.sha256(u.encode()).hexdigest()[:16],
        )

    try:
        with requests.get(url, timeout=(3, 7), stream=True, allow_redirects=False) as r:
            if r.status_code != 200:
                raise ValueError()
            data = bytearray()
            for chunk in r.iter_content(32768):
                data.extend(chunk)
                if len(data) > 3000000:
                    raise ValueError()
            data = bytes(data)
        if "wp-json" in url:
            for a in json.loads(data):
                links = fromstring(a["content"]["rendered"]).xpath("//a/@href")
                pdf = next(
                    (
                        u
                        for u in links
                        if u.startswith("https://sanaacenter.org/")
                        and u.lower().endswith(".pdf")
                    ),
                    "",
                )
                add(
                    a["title"]["rendered"],
                    a["link"],
                    a["date"][:10],
                    a["excerpt"]["rendered"],
                    pdf,
                )
        elif "mfa.gov" in url:
            for a in fromstring(data.decode()).xpath("//a[@href]"):
                d = re.search(r"t(\d{4})(\d\d)(\d\d)_", a.get("href"))
                if d:
                    add(a.text_content(), a.get("href"), "-".join(d.groups()))
        elif "imo.org" in url:
            for card in fromstring(data.decode()).xpath(
                '//div[contains(@class,"card shadow")]'
            ):
                a = card.xpath(".//h3/a")[0]
                add(
                    a.text_content(),
                    a.get("href"),
                    datetime.strptime(
                        card.xpath('.//span[contains(@class,"badge")]')[0]
                        .text_content()
                        .strip(),
                        "%d %B %Y",
                    )
                    .date()
                    .isoformat(),
                )
        elif "sabanew" in url:
            for a in fromstring(data.decode()).xpath(
                '//a[starts-with(@href,"/story/ar/")]'
            ):
                if len(a.text_content().strip()) > 20:
                    add(a.text_content(), a.get("href"), "")
        else:
            for entry in feedparser.parse(data).entries[:35]:
                stamp = entry.get("published_parsed") or entry.get("updated_parsed")
                if stamp:
                    add(
                        entry.title,
                        entry.link,
                        strftime("%Y-%m-%d", stamp),
                        entry.get("summary", ""),
                    )
    except Exception:
        pass
    return dict(
        m=m,
        kind=kind,
        url=url,
        rows=list(rows.values())[:25],
        checked=datetime.now(timezone.utc).isoformat(),
    )


_cache = None


def update():
    with ThreadPoolExecutor(9) as pool:
        return list(pool.map(collect, sources))


@app.get("/api/catalog")
def catalog():
    global _cache
    if not _cache or monotonic() - _cache[0] > 21600:
        _cache = (monotonic(), update())
    r = jsonify(_cache[1])
    r.headers["Cache-Control"] = (
        "public, max-age=600, s-maxage=21600, stale-while-revalidate=86400"
    )
    return r


if __name__ == "__main__":
    result = update()
    print([(s["m"], len(s["rows"])) for s in result])
    with open("src/catalog.json", "w") as f:
        json.dump(result, f, ensure_ascii=False, separators=(",", ":"))
