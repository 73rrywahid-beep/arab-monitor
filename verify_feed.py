"""Compare a rolling feed with the immutable baseline without rewriting either."""

import json
import sys
from collections import Counter
from restore import git, base


def check(revision):
    original = json.loads(git("show", base + ":store.json"))["items"]
    latest = json.loads(git("show", revision + ":store.json"))["items"]
    fields = Counter()
    for key, row in original.items():
        assert key in latest, key
        for name in ("id", "u", "t", "d", "ts", "m"):
            assert row.get(name) == latest[key].get(name), (key, name)
        fields.update(k for k in row if row[k] != latest[key].get(k))
    print("新闻原始标识、链接、题名、日期和来源一致", len(original))
    print("主分支新增记录", len(latest.keys() - original.keys()))
    print("衍生字段差异（保留分支各自版本）", dict(fields))


if __name__ == "__main__":
    check(sys.argv[1])
