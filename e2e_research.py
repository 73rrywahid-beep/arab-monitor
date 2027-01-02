"""Live integration test against public articles in the existing archive."""
import os, json, shutil, tempfile, subprocess
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
    b = pw.chromium.launch(executable_path=shutil.which("chromium"), args=["--no-sandbox"])
    p = b.new_page(viewport={"width":1440,"height":960})
    p.set_default_timeout(18000)
    p.goto(os.getenv("TEST_URL","https://arab-monitor-v2.vercel.app"))
    p.locator("article").first.wait_for()
    menu = p.locator("aside button")
    menu.nth(9).click()
    p.locator('.geo g[aria-label^=也门]').click()
    p.get_by_text("主题·",exact=False).first.click()
    p.locator("#timeline details[open] article .detailBtn").first.wait_for()
    print(p.locator("#timeline h2").inner_text())
    menu.nth(6).click()
    assert "对华影响" in p.locator(".print").inner_text()
    print("references",p.locator(".print a").count())
    data = {x["id"]: x for x in json.load(open("public/library.json"))["items"]}
    for uid in ["H249115aabf","H0efa2bdfee","H4a21181742"]:
        menu.nth(1).click()
        p.locator("nav input").fill(data[uid]["zh"][:24])
        p.locator("article .detailBtn").first.click()
        expect(p.locator(".reader footer")).to_contain_text(uid)
        p.wait_for_selector('.readerActions button:nth-child(2):enabled,.reader [role=alert]',timeout=140000)
        assert not p.locator(".reader [role=alert]").count(),p.locator(".reader").inner_text()[:300]
        assert p.locator(".pair").count() and "—" not in p.locator('.pair [lang=zh-CN]').all_inner_texts()
        path=tmp+"/"+uid+".pdf"
        p.pdf(path=path,prefer_css_page_size=True,print_background=True)
        pdf=subprocess.check_output(["pdftotext","-layout",path,"-"]).decode()
        print(uid,p.locator(".pair").count(),pdf[-180:])
        assert uid in pdf and "https://" in pdf and "中文摘要" in pdf
        p.get_by_text("← 返回报道").click()
    b.close()
