import hashlib, json
from pathlib import Path
from restore import git, base


def check():
    d = json.loads(Path("dist/library.json").read_text())
    raw = json.loads(git("show", base + ":store.json"))
    rows = {n["id"]: n for n in d["items"]}
    assert len(rows) == len(d["items"])
    current = json.loads(Path("store.json").read_text())
    for k, n in raw["items"].items():
        assert n == current["items"][k] and n["id"] == k
        assert rows[k] == current.get("enriched", {}).get(k, n)
    for k, n in json.loads(Path("recovered.json").read_text()).items():
        assert rows[k] == n
    assert d["feeds"] == json.loads(git("show", base + ":feeds.json"))
    assert raw["briefings"] in [a["topics"] for a in d["archive"]]
    assert raw["briefing"] in [a["topics"].get("综合简报") for a in d["archive"]]
    for a in json.loads(Path("archive.json").read_text()):
        old = json.loads(git("show", a["version"] + ":store.json"))
        assert a["topics"] in (old.get("briefings"), {"综合简报": old.get("briefing")})
    print(
        "原库",
        len(raw["items"]),
        "全库",
        len(rows),
        "信源",
        len(d["feeds"]),
        "简报",
        sum(len(a["topics"]) for a in d["archive"]),
    )
    for k in ("store.json", "feeds.json", "data.js"):
        data = Path(k).read_bytes()
        print(
            k,
            hashlib.sha256(data).hexdigest(),
            "原始字节一致",
            git("show", base + ":" + k).encode() == data,
        )


if __name__ == "__main__":
    check()
