"""Read only the URL associated with a known news ID. Never accept URLs or prompts."""

import json, re, time, threading, hashlib, os
from functools import lru_cache
from collections import OrderedDict
from pathlib import Path
from urllib.parse import urlsplit
from flask import Flask, request, jsonify
import trafilatura, requests
from lxml import html
from gateway import fetch_public
from engines import translate

app = Flask(__name__)
ROOT = Path(__file__).resolve().parents[1]
LANG = {"阿拉伯语": "ar", "英语": "en", "法语": "fr"}
gate = threading.BoundedSemaphore(1)
recent = OrderedDict()
guard = threading.Lock()


@lru_cache(maxsize=1)
def archive():
    return {
        **json.loads((ROOT / "recovered.json").read_text()),
        **json.loads((ROOT / "store.json").read_text())["items"],
    }


@lru_cache(maxsize=1)
def updates(interval):
    r = requests.get(
        "https://raw.githubusercontent.com/73rrywahid-beep/arab-monitor/main/data.js",
        timeout=10,
    )
    r.raise_for_status()
    return {
        x["id"]: x
        for x in json.loads(
            r.content.decode().strip().removeprefix("window.DATA=").removesuffix(";")
        )["items"]
    }


def extract(raw, n):
    doc = html.fromstring(raw, parser=html.HTMLParser(encoding="utf-8"))
    for node in doc.xpath('//script[@type="application/ld+json"]'):
        if re.search(r'"isAccessibleForFree"\s*:\s*"?false', node.text or "", re.I):
            raise ValueError("restricted")
    title = " ".join(doc.xpath("(//h1)[1]//text()")).strip() or next(
        iter(doc.xpath('//meta[@property="og:title"]/@content')), n["t"]
    )
    title = " ".join(title.split())
    if len(title) > 500 or "�" in title:
        title = n["t"]
    if re.search(
        r"captcha|access denied|just a moment|not found|verify you are|page unavailable|404 error",
        title,
        re.I,
    ):
        raise ValueError("error page")
    text = trafilatura.extract(
        raw,
        include_comments=False,
        include_tables=False,
        include_links=False,
        favor_precision=True,
        deduplicate=True,
    )
    if (
        not text
        or len(text) < 160
        or re.search(
            "verify you are human|enable javascript and cookies|please enable cookies",
            text,
            re.I,
        )
    ):
        raise ValueError("empty")
    paras = [p.strip() for p in text.splitlines() if p.strip() and p.strip() != title]
    if not paras or len(text) > 90000:
        raise ValueError("length")
    return title, paras


@lru_cache(maxsize=36)
def article(uid, slot):
    n = archive().get(uid) or updates(slot).get(uid)
    if not n:
        raise KeyError()
    url = n["u"]
    host = urlsplit(url).hostname
    if (
        host not in {urlsplit(v["u"]).hostname for v in archive().values()}
        or urlsplit(url).scheme != "https"
    ):
        raise KeyError()
    title, paragraphs = extract(fetch_public(url), n)
    return dict(
        title=title,
        paragraphs=paragraphs,
        lang=LANG[n["l"]],
        url=url,
        fingerprint=hashlib.sha256(
            json.dumps([title, paragraphs]).encode()
        ).hexdigest()[:20],
    )


def batches(paras):
    out = []
    batch = []
    size = 0
    for p in paras:
        if batch and size + len(p) > 3300:
            out.append(batch)
            batch = []
            size = 0
        batch.append(p)
        size += len(p)
    if batch:
        out.append(batch)
    return out


@lru_cache(maxsize=150)
def translated(lang, paras):
    return translate(lang, list(paras))


@app.after_request
def headers(r):
    r.headers["Cache-Control"] = "private, no-store"
    r.headers["X-Content-Type-Options"] = "nosniff"
    return r


@app.get("/api/read")
def read():
    uid = request.args.get("id", "")
    part = request.args.get("part", "")
    if not re.fullmatch("H[0-9a-f]{10}", uid) or (
        part and not re.fullmatch("[0-9]{1,3}", part)
    ):
        return jsonify(error="报道编号无效"), 400
    if (
        request.headers.get("Sec-Fetch-Site") not in (None, "same-origin")
        or request.headers.get("X-Reader") != "v2"
    ):
        return jsonify(error="请通过站内详情访问"), 403
    ip = request.headers.get("x-vercel-forwarded-for", request.remote_addr)
    with guard:
        now = time.monotonic()
        hits = [t for t in recent.get(ip, []) if t > now - 60]
        if len(hits) >= 36:
            return jsonify(error="请稍后再试"), 429
        recent[ip] = hits + [now]
        if len(recent) > 2000:
            recent.popitem(last=False)
    try:
        a = article(uid, int(time.time() / 1800))
    except KeyError:
        return jsonify(error="该信源暂不支持自动读取，请打开原文"), 404
    except Exception:
        return (
            jsonify(
                error="来源限制访问、正文不足或暂时不可用。请打开原文，可在研究助手中粘贴正文。"
            ),
            422,
        )
    groups = batches([a["title"], *a["paragraphs"]])
    if not part:
        return jsonify(**a, parts=len(groups))
    if request.args.get("v") != a["fingerprint"]:
        return jsonify(error="原文内容已更新，请重新打开详情"), 409
    if int(part) >= len(groups):
        return jsonify(error="段落编号无效"), 400
    if not gate.acquire(timeout=5):
        return jsonify(error="翻译正在排队，请稍后重试"), 429
    try:
        return jsonify(lines=translated(a["lang"], tuple(groups[int(part)])))
    except Exception as error:
        print("reader translation", type(error).__name__, flush=True)
        return (
            jsonify(error="云端翻译暂不可用，已保留原文。请重试或使用本地翻译。"),
            503,
        )
    finally:
        gate.release()
