import shutil

chromium = shutil.which("chromium")
from test_system import Security
from api.ai import app
from werkzeug.serving import make_server
import threading
from playwright.sync_api import sync_playwright

Security.setUpClass()
server = make_server("127.0.0.1", 5000, app)
threading.Thread(target=server.serve_forever, daemon=True).start()
import os

os.environ["APP_ORIGIN"] = "http://localhost:5173"
try:
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=chromium, args=["--no-sandbox"])
        p = b.new_page()
        p.set_default_timeout(5000)
        p.goto("http://localhost:5173")
        p.locator("aside").get_by_text("模型与额度", exact=True).click()
        for token, msg in [
            ("invalid", "请先填写有效访问令牌"),
            (Security.token, "本月全局"),
        ]:
            p.get_by_placeholder("个人访问令牌").fill(token)
            p.get_by_text("认证并读取额度").click()
            p.get_by_text(msg, exact=False).wait_for()
        b.close()
finally:
    server.shutdown()
    Security.tearDownClass()
