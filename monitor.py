#!/usr/bin/env python3
"""阿拉伯世界媒体情报监测：抓取订阅源 -> Claude Haiku 生成中文条目 -> 写入 data.js
用法：python monitor.py [run|check|serve|topic 主题]"""
import os, sys, json, re, hashlib, html, datetime as dt, urllib.request, urllib.parse
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import feedparser
from anthropic import Anthropic
from json_repair import repair_json  # <--- 新增这一行
import trafilatura

ROOT = Path(__file__).resolve().parent
MODEL = "deepseek-flash"
PRICE_IN, PRICE_OUT = 0.15, 0.60      # 美元/百万词元（提示不超过10万词元时的价格）
MONTHLY_BUDGET = 8.0                   # 当月估算花费达到此值后，不再调用模型
MAX_NEW_PER_RUN = 200                  # 每次最多处理的新文章数
HOURS_BACK, BATCH = 72, 8
PAGE_DAYS, STORE_DAYS = 10, 365
UA = "Mozilla/5.0 (compatible; ArabMonitor/1.0)"
import urllib.parse

def clean_text(text):
    if not text:
        return ""
    # 如果发现大面积的 URL 编码（比如 %D8），尝试解码
    if text.count('%D') > 10 or text.count('%D8') > 5:
        try:
            text = urllib.parse.unquote(text)
        except:
            pass
    # 过滤掉可能导致 JavaScript 崩溃的非法控制字符
    text = re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]', '', text)
    # 限制全文最大长度，防止 data.js 体积过大（保留前 8000 个字符足以翻译）
    return text[:8000]
LANG = {"ar": "阿拉伯语", "fr": "法语", "en": "英语", "de": "德语"}
TOPICS = ["区域冲突", "外交与政策", "制裁与过渡", "能源与航运", "经济", "人道危机", "国际法与问责", "难民与移民", "安全反恐", "气候水资源", "区域观察"]
ACTORS = ["美国", "欧盟", "英国", "法国", "德国", "北约"]
COUNTRIES = ["摩洛哥", "阿尔及利亚", "突尼斯", "利比亚", "埃及", "巴勒斯坦", "黎巴嫩", "叙利亚", "约旦", "伊拉克", "沙特阿拉伯", "阿联酋", "卡塔尔", "科威特", "也门", "苏丹", "区域性", "以色列", "伊朗", "土耳其", "其他"]
KW = re.compile(r"غزة|لبنان|سوريا|العراق|اليمن|السودان|ليبيا|مصر|السعودية|الإمارات|قطر|الكويت|الأردن|فلسطين|المغرب|الجزائر|تونس|حزب الله|الحوثي|الخليج|"
                r"Gaza|Liban|Syrie|Irak|Yémen|Soudan|Libye|Égypte|Egypte|Arabie|Émirats|Qatar|Koweït|Jordanie|Palestin|Maroc|Algérie|Tunisie|Hezbollah|Houthi|Golfe|arabe|"
                r"Lebanon|Syria|Iraq|Yemen|Sudan|Libya|Egypt|Saudi|Emirates|Kuwait|Jordan|Palestin|Morocco|Algeria|Tunisia|Gulf|Arab|Hormuz|Red Sea", re.I)

SYS = ("你是国际政治研究机构的编辑。输入是一个JSON数组，每项是一条新闻（阿拉伯语、法语、英语或德语）的标题与摘要。"
       "只依据给定内容，不要编造细节；内容不足时概要写“摘要信息有限”。\n"
       "**严格要求：必须返回一个JSON对象，格式为：{\"results\": [ ... ]}，不要输出任何 markdown 标记（如```json），不要输出解释文字。**\n"
       "数组中的每一项与输入一一对应，必须包含以下字段：\n"
       "id（原样返回）；zh（中文标题，40字内）；s（中文概要，100字内，客观中性）；kp（2条要点，字符串数组，每条40字内）；"
       "tp（只能从 " + json.dumps(TOPICS, ensure_ascii=False) + " 选一个）；c（国家，从 " + json.dumps(COUNTRIES, ensure_ascii=False) + " 选一个，不确定写“区域性”）；"
       "ac（涉及的欧美行为体，只能从 " + json.dumps(ACTORS, ensure_ascii=False) + " 选，可为空数组）；im（重要性1到5的整数）；"
       "ev（若属于持续数周的重大事件，写不超过12字的中文事件名，尽量沿用常见名称；否则空字符串）；"
       "rel（是否与阿拉伯国家或阿拉伯世界相关，true或false）。")
TOPIC_SYS = ("把用户给出的中文主题翻译成适合新闻搜索的关键词，只输出JSON："
             "{\"ar\":\"阿拉伯语关键词\",\"fr\":\"法语关键词\",\"en\":\"英语关键词\"}，每项不超过6个词。")


def load_env():
    p = ROOT / ".env"
    if p.exists():
        for line in p.read_text(encoding="utf-8").splitlines():
            if "=" in line and not line.strip().startswith("#"):
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip())


def load_feeds():
    return json.loads((ROOT / "feeds.json").read_text(encoding="utf-8"))


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=25) as r:
        return r.read()


def strip(t):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", t or ""))).strip()


def entry_time(e):
    for k in ("published_parsed", "updated_parsed"):
        v = getattr(e, k, None)
        if v:
            return dt.datetime(*v[:6], tzinfo=dt.timezone.utc)
    return None


def read_feed(f, since):
    d = feedparser.parse(fetch(f["u"]))
    out = []
    for e in d.entries:
        t = entry_time(e)
        if t and t < since:
            continue
        link, title = e.get("link"), strip(e.get("title"))
        raw = strip(e.get("summary") or e.get("description"))[:500]
        if not link or not title:
            continue
        
        m = f["n"]
        if f.get("gn"):
            src = (e.get("source") or {}).get("title")
            m = src or m
            title = re.sub(r"\s+-\s+[^-]+$", "", title)
            raw = ""
        if f.get("f") and not KW.search(title + " " + raw):
            continue
        
        # 尝试抓取全文并清洗
        full_text = ""
        try:
            downloaded = trafilatura.fetch_url(link)
            if downloaded:
                full_text = trafilatura.extract(downloaded) or ""
                full_text = clean_text(full_text)
        except Exception:
            pass

        out.append(dict(m=m, l=f["l"], u=link, t=title, raw=raw, full=full_text, when=(t or dt.datetime.now(dt.timezone.utc)).isoformat()))
        
    return out, len(d.entries)


def load_store():
    p = ROOT / "store.json"
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else {"items": {}, "spend": {}}


def save_store(s):
    cut = (dt.datetime.now() - dt.timedelta(days=STORE_DAYS)).strftime("%Y-%m-%d")
    s["items"] = {k: v for k, v in s["items"].items() if v["d"] >= cut}
    (ROOT / "store.json").write_text(json.dumps(s, ensure_ascii=False), encoding="utf-8")


def month():
    return dt.datetime.now().strftime("%Y-%m")


def spend(store, r):
    store["spend"][month()] = store["spend"].get(month(), 0) + (r.usage.input_tokens * PRICE_IN + r.usage.output_tokens * PRICE_OUT) / 1e6


def text_of(r):
    return "".join(b.text for b in r.content if getattr(b, "type", "") == "text")


def llm(client, chunk, store):
    payload = [{"id": c["id"], "media": c["m"], "title": c["t"], "text": c["raw"]} for c in chunk]
    r = client.messages.create(model=MODEL, max_tokens=4000, system=SYS,
                               messages=[{"role": "user", "content": json.dumps(payload, ensure_ascii=False)}],
                               ) # 降低随机性
    spend(store, r)
    
    raw_text = text_of(r)
    if not raw_text:
        return []
        
    # 1. 去除可能存在的 Markdown 标记
    text = raw_text.strip()
    text = re.sub(r'^```json\s*', '', text, flags=re.MULTILINE)
    text = re.sub(r'^```\s*$', '', text, flags=re.MULTILINE)
    
    # 2. 正则提取
    m = re.search(r'(\{.*\}|\[.*\])', text, re.DOTALL)
    json_str = m.group(1) if m else text
    
    # 3. 尝试正常解析
    try:
        data = json.loads(json_str)
    except json.JSONDecodeError:
        # 4. 兜底：使用 json_repair 强行修复格式错误（比如缺逗号、未转义引号）
        try:
            data = json.loads(repair_json(json_str))
            print("  [提示] 发现模型返回格式瑕疵，已自动修复")
        except Exception as e:
            print(f"  [严重] JSON彻底无法修复: {e}")
            return []
            
    # 5. 兼容返回结构
    if isinstance(data, dict):
        return data.get("results", data.get("data", []))
    return data


def process(client, store, cands, force_rel=False, tag=""):
    # 1. 寻找历史上未翻译的数据（降级入库的）
    untranslated = []
    for k, v in store["items"].items():
        if v.get("zh") == v.get("t"):
            untranslated.append({
                "id": k, "m": v["m"], "l": v["l"], "u": v["u"], 
                "t": v["t"], "raw": v.get("s", ""), "when": v["ts"]
            })
    if untranslated:
        print(f"发现 {len(untranslated)} 条历史未翻译数据，准备重新处理...")

    # 2. 将打捞出的数据和最新抓取的合并
    all_cands_dict = {c["id"]: c for c in untranslated}
    for c in cands:
        c["id"] = "H" + hashlib.sha1(c["u"].encode()).hexdigest()[:10]
        all_cands_dict[c["id"]] = c
    cands = list(all_cands_dict.values())

    # 3. 去重表只记录已经翻译过的
    seen = {re.sub(r"\W+", "", v["t"].lower()) for k, v in store["items"].items() if v.get("zh") != v.get("t")}
    
    new = []
    for c in cands:
        key = re.sub(r"\W+", "", c["t"].lower())
        if c["id"] in store["items"] and store["items"][c["id"]].get("zh") != store["items"][c["id"]].get("t"):
            continue
        if key in seen:
            continue
        seen.add(key)
        new.append(c)

    new.sort(key=lambda x: x["when"], reverse=True)
    
    # 【关键修复】：必须在这里初始化 added 变量
    new, added = new[:MAX_NEW_PER_RUN], 0
    
    # 4. 分批处理
    for i in range(0, len(new), BATCH):
        if store["spend"].get(month(), 0) >= MONTHLY_BUDGET:
            print("已达到本月预算上限，停止调用模型")
            break
            
        chunk = new[i:i + BATCH]
        res = []
        try:
            res = llm(client, chunk, store)
        except Exception as e:
            print("模型调用失败：", e)

        # 降级兜底逻辑
        if not res:
            print("  [降级] 模型未返回有效数据，原文直接入库")
            for c in chunk:
                store["items"][c["id"]] = dict(
                    id=c["id"], t=c["t"], zh=c["t"], m=c["m"], c="区域性", l=LANG.get(c["l"], c["l"]),
                    d=dt.datetime.fromisoformat(c["when"]).astimezone().strftime("%Y-%m-%d"),
                    tp="区域观察", ac=[], im=3,
                    s=c["raw"][:100] if c["raw"] else "摘要信息有限", kp=[], u=c["u"], ev="", ts=c["when"], q=tag
                )
                added += 1
            continue

        # 正常入库逻辑
        by = {r.get("id"): r for r in res if isinstance(r, dict)}
        
        for c in chunk:
            r = by.get(c["id"])
            if not r or (r.get("rel") is False and not force_rel):
                continue
                
            try:
                im = max(1, min(5, int(r.get("im", 3))))
            except Exception:
                im = 3
                
            store["items"][c["id"]] = dict(
                id=c["id"], t=c["t"], zh=r.get("zh") or c["t"], m=c["m"], c=r.get("c") or "区域性", l=LANG.get(c["l"], c["l"]),
                d=dt.datetime.fromisoformat(c["when"]).astimezone().strftime("%Y-%m-%d"),
                tp=r.get("tp") if r.get("tp") in TOPICS else "区域观察", ac=[a for a in (r.get("ac") or []) if a in ACTORS], im=im,
                s=r.get("s") or "", kp=[str(x) for x in (r.get("kp") or [])][:3], u=c["u"], ev=r.get("ev") or "", ts=c["when"], q=tag
            )
            added += 1
            
    return added

def generate_topic_briefings(client, store):
    print("正在生成多主题深度简报...")
    today_str = dt.datetime.now().strftime("%Y-%m-%d")
    today_items = [i for i in store["items"].values() if i["d"] == today_str]
    if not today_items:
        return {}

    # 定义你需要监测的主题
    TOPICS = ["能源安全", "战线变化", "金融与投资", "外交与制裁"]
    topic_briefings = {}

    for topic in TOPICS:
        # 粗略筛选相关新闻（或直接把最近 30 条全给模型，让它自己挑）
        payload = [{"media": i["m"], "title": i["zh"], "summary": i["s"], "topic": i["tp"]} for i in today_items[:20]]
        
        prompt = f"""你是一个顶尖的国际政治情报分析师。请针对今天的新闻，专门围绕【{topic}】主题撰写一份深度情报简报。
新闻列表：{json.dumps(payload, ensure_ascii=False)}

必须严格返回合法的 JSON 对象（不要 Markdown 标记），字段如下：
1. "title": 标题（结合该主题自拟，12字内）
2. "overview": 该主题的综合局势概述（约 150 字）
3. "china_impact": 对中国的具体影响（约 100 字）
4. "outlook": 下一步发展可能（约 100 字）
5. "key_sources": 引用到的关键信源数组（例如 ["半岛电视台", "路透社"]）
"""
        try:
            r = client.messages.create(
                model=MODEL, max_tokens=1500,
                system="你是一个严格输出合法 JSON 的国际政治情报分析师。",
                messages=[{"role": "user", "content": prompt}]
            )
            text = text_of(r)
            m = re.search(r'\{.*\}', text, re.S)
            if m:
                topic_briefings[topic] = json.loads(m.group(0))
                print(f"  [成功] 主题【{topic}】简报生成完毕")
        except Exception as e:
            print(f"  [失败] 主题【{topic}】生成错误: {e}")
            
    return topic_briefings


def write_page(store, feeds):
    cut = (dt.datetime.now() - dt.timedelta(days=PAGE_DAYS)).strftime("%Y-%m-%d")
    items = sorted([i for i in store["items"].values() if i["d"] >= cut], key=lambda x: x["ts"], reverse=True)
    
    media = [[f["n"], f["c"], f["ty"], f["t"], "https://" + urllib.parse.urlparse(f["u"]).netloc, f.get("note", ""), LANG.get(f["l"], f["l"])] for f in feeds]
    briefing = store.get("briefing", {})
    
    data = {
        "updated": dt.datetime.now().strftime("%Y-%m-%d %H:%M"), 
        "repo": os.environ.get("GITHUB_REPOSITORY", ""), 
        "media": media, 
        "items": items, 
        "briefings": store.get("briefings", {})
    }
    
    # ========= 必须保留这两行 =========
    json_str = json.dumps(data, ensure_ascii=False)
    json_str = json_str.replace('\u2028', '').replace('\u2029', '')
    # ==================================
    
    # 写入文件
    (ROOT / "data.js").write_text("window.DATA=" + json_str + ";", encoding="utf-8")
    (ROOT / "data.json").write_text(json_str, encoding="utf-8")

def run():
    feeds, client, store = load_feeds(), Anthropic(base_url="https://api.deepseek.com/anthropic", api_key=os.environ.get("ANTHROPIC_API_KEY")), load_store()
    since, cands = dt.datetime.now(dt.timezone.utc) - dt.timedelta(hours=HOURS_BACK), []
    for f in feeds:
        try:
            items, _ = read_feed(f, since)
            cands += items
            print(f"OK   {f['n']}: {len(items)}")
        except Exception as e:
            print(f"失败 {f['n']}: {str(e)[:80]}")
    n = process(client, store, cands)
# 生成多主题简报并保存
    store["briefings"] = generate_topic_briefings(client, store)
    save_store(store)
    write_page(store, feeds)
    print(f"新增 {n} 条；本月估算花费 ${store['spend'].get(month(), 0):.2f}")


def check():
    since = dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=7)
    for f in load_feeds():
        try:
            items, total = read_feed(f, since)
            print(("OK   " if total else "空   ") + f"{f['n']}  共{total}条，近7天命中{len(items)}条")
        except Exception as e:
            print(f"失败 {f['n']}  {str(e)[:80]}")


def run_topic(q):
    client, store, feeds = Anthropic(base_url="https://api.deepseek.com/anthropic", api_key=os.environ.get("ANTHROPIC_API_KEY")), load_store(), load_feeds()
    r = client.messages.create(model=MODEL, max_tokens=400, system=TOPIC_SYS, messages=[{"role": "user", "content": q}])
    spend(store, r)
    m = re.search(r"\{.*\}", text_of(r), re.S)
    kw = json.loads(m.group(0)) if m else {}
    since, cands = dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=7), []
    for lg, gl in (("ar", "SA"), ("fr", "FR"), ("en", "US")):
        url = ("https://news.google.com/rss/search?q=" + urllib.parse.quote((kw.get(lg) or q) + " when:7d") + f"&hl={lg}&gl={gl}&ceid={gl}:{lg}")
        try:
            items, _ = read_feed({"n": "Google 新闻聚合", "l": lg, "u": url, "gn": True}, since)
            cands += items[:25]
        except Exception as e:
            print("主题检索失败：", lg, str(e)[:80])
    n = process(client, store, cands, force_rel=True, tag=q)
    save_store(store)
    write_page(store, feeds)
    return n


class Handler(SimpleHTTPRequestHandler):
    OK = ("/", "/index.html", "/data.js")

    def __init__(self, *a, **k):
        super().__init__(*a, directory=str(ROOT), **k)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        if u.path == "/api/topic":
            q = urllib.parse.parse_qs(u.query).get("q", [""])[0].strip()
            try:
                body = {"ok": True, "added": run_topic(q) if q else 0}
            except Exception as e:
                body = {"ok": False, "error": str(e)[:200]}
            b = json.dumps(body, ensure_ascii=False).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(b)))
            self.end_headers()
            self.wfile.write(b)
        elif u.path in self.OK:
            super().do_GET()
        else:
            self.send_error(404)


def serve():
    print("请在浏览器打开 http://127.0.0.1:8000 （按 Ctrl+C 停止）")
    ThreadingHTTPServer(("127.0.0.1", 8000), Handler).serve_forever()


if __name__ == "__main__":
    load_env()
    cmd = sys.argv[1] if len(sys.argv) > 1 else "run"
    if cmd == "check":
        check()
    elif cmd == "serve":
        serve()
    elif cmd == "topic" and len(sys.argv) > 2:
        print("新增", run_topic(sys.argv[2]))
    else:
        run()
