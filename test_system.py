import json, os, tempfile, subprocess, unittest, time, secrets, socket, shutil
from unittest.mock import patch
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import gateway as g, monitor as m
from api.ai import app


class Security(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
        cls.server = subprocess.Popen(
            [
                shutil.which("redis-server"),
                "--bind",
                "127.0.0.1",
                "--port",
                str(port),
                "--save",
                "",
                "--dir",
                cls.tmp.name,
            ],
            stdout=subprocess.DEVNULL,
        )
        cls.token = secrets.token_hex(32)
        cls.env = patch.dict(
            os.environ,
            {
                "VERCEL": "",
                "DEEPSEEK_API_KEY": "",
                "OPENAI_API_KEY": "",
                "CUSTOM_API_KEY": "",
                "ANTHROPIC_API_KEY": "",
                "ADMINS": "",
                "USERS": json.dumps({"reader": cls.token}),
                "APP_ORIGIN": "https://research.example",
                "REDIS_URL": f"redis://127.0.0.1:{port}",
            },
            clear=False,
        )
        cls.env.start()
        g.db.cache_clear()
        time.sleep(0.25)
        cls.c = app.test_client()

    @classmethod
    def tearDownClass(cls):
        g.db.cache_clear()
        cls.env.stop()
        cls.server.terminate()
        cls.server.wait()
        cls.tmp.cleanup()

    def setUp(self):
        g.db().flushdb()

    def post(self, x, auth=True, origin="https://research.example"):
        return self.c.post(
            "/api/ai",
            headers={
                "Origin": origin,
                "Authorization": "Bearer " + (self.token if auth else ""),
            },
            json=x,
        )

    def test_admin(self):
        self.assertEqual(self.post({"task": "dispatch"}).status_code, 403)

    def test_auth(self):
        self.assertEqual(self.post({"task": "status"}, False).status_code, 401)
        self.assertEqual(self.post({"task": "status"}).json["cost"], 0)

    def test_csrf(self):
        r = self.post({}, origin="https://other.example")
        self.assertEqual(r.status_code, 403)
        self.assertNotIn("Access-Control-Allow-Origin", r.headers)

    def test_size(self):
        for n, status in [(1201, 400), (70000, 413)]:
            self.assertEqual(
                self.post({"task": "translate", "text": "x" * n}).status_code, status
            )

    def test_ip(self):
        g.db().set("am:ip:" + g.digest("127.0.0.1"), 40)
        self.assertEqual(self.post({}).status_code, 429)

    def test_user(self):
        g.db().set("am:user:" + g.digest("reader")[:12], 20)
        self.assertEqual(self.post({}).status_code, 429)

    def test_ssrf(self):
        for url in (
            "http://127.0.0.1",
            "http://[::1]",
            "http://169.254.169.254",
            "file:///etc/hosts",
            "https://user@localhost",
            "http://10.0.0.1",
        ):
            with self.assertRaises(ValueError):
                g.fetch_public(url)

    def reserve(self, i, limit=20):
        return g.db().eval(
            g.RESERVE, 2, g.month(), "am:busy", int(time.time()), limit, 30, 100, str(i)
        )

    def test_budget(self):
        with ThreadPoolExecutor(8) as pool:
            results = list(pool.map(self.reserve, range(16)))
        self.assertEqual(results.count(0), 3)
        self.assertEqual(results.count(2), 13)
        self.assertEqual(g.stats()["cost"], 0.00009)

    def test_busy(self):
        self.assertEqual(self.reserve(1, 1), 0)
        self.assertEqual(self.reserve(2, 1), 1)

    def test_unconfigured(self):
        self.assertEqual(self.post({"task": "test"}).status_code, 503)

    def test_ai_limits(self):
        with patch.dict(
            os.environ,
            {
                "OPENAI_API_KEY": secrets.token_hex(32),
                "DEFAULT_PROVIDER": "openai",
                "MONTHLY_USD": "0",
            },
        ):
            for p, n, err in [
                ("x" * 33000, 50, g.Denied),
                ("x", 5001, ValueError),
                ("x", 32, g.Denied),
            ]:
                with self.assertRaises(err):
                    g.call("chat", "", p, n)

    def test_duplicate(self):
        with patch.dict(
            os.environ,
            {"OPENAI_API_KEY": secrets.token_hex(32), "DEFAULT_PROVIDER": "openai"},
        ):
            u, mid, *_ = g.profiles()["openai"]
            key = "am:cache:" + g.digest(json.dumps(["job", u, mid, "", "input", 32]))
            g.db().set(key + ":pending", 1)
            with self.assertRaises(g.Denied) as cm:
                g.call("chat", "", "input", 32)
            self.assertEqual(cm.exception.status, 409)
            g.db().set(key, "cached")
            self.assertEqual(g.call("chat", "", "input", 32), "cached")


class Data(unittest.TestCase):
    def test_ingest(self):
        n = next(iter(m.load_store()["items"].values()))
        row = dict(t=n["t"], m=n["m"], when=n["ts"], raw=n["s"], l="ar", u=n["u"])
        s = {"items": {}}
        with patch.dict(os.environ, {}, clear=True):
            self.assertEqual(m.process(None, s, [row, row.copy()]), 1)
            self.assertEqual(m.process(None, s, [row]), 0)

    def test_workflow(self):
        import yaml

        w = yaml.load(
            Path(".github/workflows/monitor.yml").read_text(), Loader=yaml.BaseLoader
        )
        self.assertEqual(len(w["on"]["schedule"]), 3)
        self.assertIn("topic", w["on"]["workflow_dispatch"]["inputs"])
        for step in w["jobs"]["run"]["steps"]:
            if "run" in step:
                subprocess.run(["bash", "-n", "-c", step["run"]], check=True)
