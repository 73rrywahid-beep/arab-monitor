"""One-time archive reconstruction from the original revision."""

import json, subprocess, pathlib

base = "86086038442f3efb3314c58af7a7c74850253aa0"


def git(*args):
    return subprocess.check_output(["git", *args]).decode()


def restore():
    archive = []
    seen = set()
    extra = {}
    current = json.loads(git("show", base + ":store.json"))["items"]
    for h in git("rev-list", "--reverse", base, "--", "store.json").split():
        s = json.loads(git("show", h + ":store.json"))
        for k, v in s["items"].items():
            if k not in current:
                extra[k] = v
        for key in ["briefings", "briefing"]:
            t = s.get(key)
            if not t:
                continue
            if key == "briefing":
                t = {"综合简报": t}
            sig = json.dumps(t, sort_keys=True)
            if sig in seen:
                continue
            seen.add(sig)
            archive.append(
                dict(
                    date=max(n["d"] for n in s["items"].values()),
                    version=h[:8],
                    topics=t,
                )
            )

    def save(f, x):
        pathlib.Path(f + ".json").write_text(json.dumps(x, ensure_ascii=False))

    save("archive", archive[::-1])
    save("recovered", extra)
    print(
        len(archive),
        sum(len(a["topics"]) for a in archive),
        len(extra),
        next(iter(extra.values()), {}).keys(),
    )


if __name__ == "__main__":
    restore()
