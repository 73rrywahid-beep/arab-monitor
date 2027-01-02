import json
import unittest
from pathlib import Path
from urllib.parse import urlsplit
from datetime import date

from api.catalog import sources


class CatalogTests(unittest.TestCase):
    def test_snapshot(self):
        groups = json.loads(Path("src/catalog.json").read_text())
        self.assertEqual([g["url"] for g in groups], [s[2] for s in sources])
        ids = set()
        for group in groups:
            self.assertTrue(group["rows"], group["m"])
            host = urlsplit(group["url"]).hostname.removeprefix("www.")
            for entry in group["rows"]:
                parsed = urlsplit(entry["u"])
                self.assertEqual(parsed.scheme, "https")
                self.assertEqual(parsed.hostname.removeprefix("www."), host)
                self.assertNotIn(entry["id"], ids)
                self.assertTrue(entry["t"])
                if entry["d"]:
                    date.fromisoformat(entry["d"])
                ids.add(entry["id"])

    def test_no_external_scripts(self):
        for name in ("vercel.json", "vercel.free.json"):
            headers = json.loads(Path(name).read_text())["headers"][0]["headers"]
            csp = next(
                h["value"] for h in headers if h["key"] == "Content-Security-Policy"
            )
            self.assertIn("img-src 'self' data:", csp)
            for rule in csp.split(";"):
                if rule.strip().startswith(("default-src", "script-src")):
                    self.assertNotIn("data:", rule)
