import os, json, hashlib, time, uuid, ipaddress, socket, datetime as dt
from urllib.parse import urlsplit, urljoin
from functools import lru_cache
import redis, urllib3, requests

env = os.getenv


class Denied(Exception):
    def __init__(self, status, message):
        self.status = status
        super().__init__(message)


@lru_cache
def db():
    url = env("REDIS_URL", "")
    if not url.startswith(("rediss://", "redis://127.0.0.1:")):
        raise Denied(503, "尚未配置额度存储")
    return redis.Redis.from_url(
        url, decode_responses=True, socket_timeout=5, socket_connect_timeout=5
    )


def digest(x):
    return hashlib.sha256(x.encode()).hexdigest()


def rate(key, limit):
    if (
        db().eval(
            "local n=redis.call('incr',KEYS[1]); if n==1 then redis.call('expire',KEYS[1],60) end; return n",
            1,
            "am:" + key,
        )
        > limit
    ):
        raise Denied(429, "请求过于频繁")


def fetch_public(url):
    for _ in range(5):
        u = urlsplit(url)
        if (
            u.scheme not in ("https", "http")
            or u.username is not None
            or not u.hostname
            or u.port not in (None, 443 if u.scheme == "https" else 80)
        ):
            raise ValueError()
        host = u.hostname.encode("idna").decode()
        addresses = [
            ipaddress.ip_address(a[4][0])
            for a in socket.getaddrinfo(host, None, type=socket.SOCK_STREAM)
        ]
        if not addresses or any(
            not a.is_global
            or a.is_multicast
            or getattr(a, "ipv4_mapped", None)
            or a.version == 6
            and (a.sixtofour or a.teredo or a in ipaddress.ip_network("64:ff9b::/96"))
            for a in addresses
        ):
            raise ValueError()
        addr = str(addresses[0])
        pool = (
            urllib3.HTTPSConnectionPool(
                addr, server_hostname=host, assert_hostname=host
            )
            if u.scheme == "https"
            else urllib3.HTTPConnectionPool(addr)
        )
        with pool:
            r = pool.urlopen(
                "GET",
                (u.path or "/") + ("?" + u.query if u.query else ""),
                headers={
                    "Host": host,
                    "User-Agent": "ArabMonitor/2.0",
                    "Accept-Encoding": "identity",
                },
                timeout=8,
                retries=False,
                redirect=False,
                preload_content=False,
            )
            try:
                if r.status in (301, 302, 303, 307, 308):
                    url = urljoin(url, r.headers["location"])
                    continue
                if (
                    r.status != 200
                    or r.headers.get("Content-Encoding", "identity") != "identity"
                ):
                    raise ValueError()
                data = r.read(3000001)
                if len(data) > 3000000:
                    raise ValueError()
                return data
            finally:
                r.close()
    raise ValueError()


def profiles():
    out = {}
    for name, url, model, key in [
        (
            "deepseek",
            "https://api.deepseek.com",
            "deepseek-v4-flash",
            env("DEEPSEEK_API_KEY") or env("ANTHROPIC_API_KEY"),
        ),
        (
            "legacy",
            "https://api.deepseek.com/anthropic",
            "deepseek-flash",
            env("ANTHROPIC_API_KEY") or env("DEEPSEEK_API_KEY"),
        ),
        ("openai", "https://api.openai.com/v1", "gpt-4.1-mini", env("OPENAI_API_KEY")),
        (
            "custom",
            env("CUSTOM_BASE_URL", ""),
            env("CUSTOM_MODEL"),
            env("CUSTOM_API_KEY"),
        ),
    ]:
        prefix = name.upper()
        if key and model and url.startswith("https://"):
            out[name] = (
                url.rstrip("/"),
                env(prefix + "_MODEL") or model,
                key,
                int(env(prefix + "_IN", "2000000")),
                int(env(prefix + "_OUT", "10000000")),
            )
    return out


def month():
    return "am:" + dt.datetime.now(dt.timezone.utc).strftime("%Y%m")


def budget():
    return int(float(env("MONTHLY_USD", "8")) * 1e6)


def stats():
    m = month()
    return dict(
        models=[k + " / " + v[1] for k, v in profiles().items()],
        limit=budget() / 1e6,
        cost=int(db().get(m) or 0) / 1e6,
        input=int(db().get(m + "i") or 0),
        output=int(db().get(m + "o") or 0),
    )


RESERVE = """
redis.call('zremrangebyscore',KEYS[2],0,ARGV[1])
if redis.call('zcard',KEYS[2])>=tonumber(ARGV[2]) then return 1 end
if tonumber(redis.call('get',KEYS[1]) or 0)+tonumber(ARGV[3])>tonumber(ARGV[4]) then return 2 end
redis.call('incrby',KEYS[1],ARGV[3])
redis.call('zadd',KEYS[2],ARGV[1]+180,ARGV[5])
return 0
"""


def call(task, system, prompt, max_tokens, model="", user="job"):
    name = (
        model or env(task.upper() + "_PROVIDER") or env("DEFAULT_PROVIDER", "deepseek")
    ).split(" / ")[0]
    if name not in profiles():
        raise Denied(503, "模型未配置")
    url, mid, key, pi, po = profiles()[name]
    if min(pi, po) <= 0 or not 1 <= max_tokens <= 5000:
        raise ValueError()
    size = len((system + prompt).encode()) + 512
    if size > 32000:
        raise Denied(413, "上下文过长，请减少对照或追问内容")

    def price(i, o):
        return (pi * i + po * o + 999999) // 1000000

    reserve = price(size, max_tokens)
    cache = "am:cache:" + digest(
        json.dumps([user, url, mid, system, prompt, max_tokens])
    )
    conn = db()
    if task != "test":
        value = conn.get(cache)
        if value:
            return value
    lock = cache + ":pending"
    if not conn.set(lock, 1, nx=True, ex=180):
        raise Denied(409, "相同请求正在处理")
    m = month()
    uid = uuid.uuid4().hex
    try:
        status = conn.eval(
            RESERVE,
            2,
            m,
            "am:busy",
            int(time.time()),
            int(env("MAX_CONCURRENT", "4")),
            reserve,
            budget(),
            uid,
        )
        if status:
            raise Denied(429, "月度预算不足" if status == 2 else "并发已满")
        payload = dict(
            model=mid,
            messages=[
                dict(role="system", content=system),
                dict(role="user", content=prompt),
            ],
        )
        payload["max_completion_tokens" if name == "openai" else "max_tokens"] = (
            max_tokens
        )
        if name == "deepseek":
            payload["thinking"] = {"type": "disabled"}
        headers = {"Authorization": "Bearer " + key}
        endpoint = "/chat/completions"
        if name == "legacy":
            endpoint = "/v1/messages"
            headers = {"x-api-key": key, "anthropic-version": "2023-06-01"}
            payload["system"] = system
            payload["messages"] = payload["messages"][1:]
        resp = requests.post(
            url + endpoint,
            headers=headers,
            json=payload,
            timeout=(6, 85),
            allow_redirects=False,
        )
        if resp.status_code != 200:
            raise Denied(502, "模型请求失败，请检查服务配置")
        data = resp.json()
        usage = data["usage"]
        if name == "legacy":
            usage["prompt_tokens"] = (
                usage["input_tokens"]
                + usage.get("cache_read_input_tokens", 0)
                + usage.get("cache_creation_input_tokens", 0)
            )
            usage["completion_tokens"] = usage["output_tokens"]
            data["choices"] = [
                dict(
                    message=dict(
                        content="".join(
                            v["text"] for v in data["content"] if v["type"] == "text"
                        )
                    ),
                    finish_reason=(
                        "length" if data.get("stop_reason") == "max_tokens" else "stop"
                    ),
                )
            ]
        i = int(usage["prompt_tokens"])
        o = int(usage["completion_tokens"])
        if min(i, o) < 0:
            raise ValueError()
        conn.pipeline().incrby(m, price(i, o) - reserve).incrby(m + "i", i).incrby(
            m + "o", o
        ).execute()
        answer = data["choices"][0]
        if answer.get("finish_reason") == "length" or o > max_tokens:
            raise Denied(502, "输出达到上限，请缩短输入")
        value = answer["message"]["content"]
        if not isinstance(value, str) or not value.strip() or len(value) > 50000:
            raise ValueError()
        if task != "test":
            conn.set(cache, value, ex=1800)
        return value
    finally:
        conn.zrem("am:busy", uid)
        conn.delete(lock)
