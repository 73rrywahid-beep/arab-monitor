import os
import shutil
from playwright.sync_api import sync_playwright
import zipfile, tempfile

with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
    b = pw.chromium.launch(
        executable_path=shutil.which("chromium"), args=["--no-sandbox"]
    )
    p = b.new_page()
    p.set_default_timeout(18000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    calls = []
    p.on("request", lambda r: calls.append(r.url))
    p.goto(os.environ.get("TEST_URL", "http://localhost:5173"))
    p.locator("article").first.wait_for()
    for i in range(9):
        p.locator("aside button").nth(i).click()
        print(i, p.locator("h1").inner_text())
        if i == 1:
            p.locator('select[aria-label="国家"]').select_option(label=None, index=1)
            p.locator(".title").first.click()
            p.locator("[role=dialog]").wait_for()
            p.keyboard.press("Escape")
            for j in range(2):
                p.locator("article input[type=checkbox]").nth(j).check()
            p.locator(".tray button").first.click()
            assert p.locator(".dialog .grid section").count() == 2
            p.keyboard.press("Escape")
            p.locator(".tray button").last.click()
        if i == 5:
            assert p.locator("tr").count() == 29
        if i == 6:
            with p.expect_download() as d:
                p.get_by_text("Word", exact=True).click()
            assert "word/document.xml" in zipfile.ZipFile(d.value.path()).namelist()
            assert len(p.pdf()) > 2000
            for j in range(p.locator("select[aria-label=版本] option").count()):
                p.locator("select[aria-label=版本]").select_option(index=j)
        if i == 7:
            p.locator("input[type=search]").fill("غزة")
            p.locator("article").first.wait_for()
    p.locator("nav button").nth(1).click()
    assert p.locator("html").get_attribute("data-mode") == "dark"
    p.set_viewport_size(dict(width=390, height=840))
    p.locator(".menu").click()
    p.locator("aside button").first.click()
    assert p.evaluate("document.body.scrollWidth") <= 390
    if os.getenv("TEST_FREE"):
        assert not any("/api/ai" in u for u in calls)
        assert p.locator("aside").get_by_text("免费模式").count() == 1
    assert not errors, errors
    print("E2E PASS")
    b.close()
