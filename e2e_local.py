"""Free edition checks. Never send a message or download the model."""

from playwright.sync_api import sync_playwright
from urllib.parse import urlparse, parse_qs
import shutil, os

with sync_playwright() as pw:
    b = pw.chromium.launch(
        executable_path=shutil.which("chromium"), args=["--no-sandbox"]
    )
    c = b.new_context(permissions=["clipboard-read", "clipboard-write"])
    c.route("https://chatgpt.com/**", lambda r: r.abort())
    p = c.new_page()
    p.set_default_timeout(16000)
    requests = []
    p.on("request", lambda r: requests.append(r.url))
    p.goto(os.environ.get("TEST_URL", "https://arab-monitor-v2.vercel.app"))
    p.locator(".title").first.click()
    panel = p.locator(".dialog .local")
    url = panel.locator("a").first.get_attribute("href")
    assert parse_qs(urlparse(url).query)["u"][0] == p.locator(
        ".dialog .grid a"
    ).first.get_attribute("href")
    text = p.locator(".dialog .grid p").first.inner_text()
    panel.locator("textarea").first.fill(text)
    panel.locator("textarea").last.fill("报道的来源是什么？")
    for label in ["复制全文", "复制材料"]:
        with c.expect_page() as opened:
            panel.get_by_text(label, exact=False).first.click()
        opened.value.close()
        p.bring_to_front()
        clip = p.evaluate("navigator.clipboard.readText()")
        assert text in clip
        if label == "复制材料":
            assert "报道的来源是什么？" in clip and "[1]" in clip
    p.keyboard.press("Escape")
    for i in range(2):
        p.locator("article input[type=checkbox]").nth(i).check()
    p.locator(".tray button").first.click()
    assert p.locator(".dialog .local small a").count() == 2
    p.keyboard.press("Escape")
    p.locator("aside button").nth(6).click()
    p.locator("section.local").wait_for()
    assert not any("/api/ai" in u or "huggingface.co" in u for u in requests)
    print(
        "handoff, full-page URL, comparison, briefing, zero automatic model traffic PASS"
    )
    print(
        "GPU available:",
        p.evaluate("async()=> !!(await navigator.gpu?.requestAdapter())"),
    )
    b.close()
