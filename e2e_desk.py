from playwright.sync_api import sync_playwright, expect
import os, shutil, zipfile, tempfile

with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
    b = pw.chromium.launch(
        executable_path=shutil.which("chromium"), args=["--no-sandbox"]
    )
    p = b.new_page(viewport=dict(width=1440, height=970), accept_downloads=True)
    errors = []
    p.on("pageerror", lambda err: errors.append(str(err)))
    p.on("console", lambda msg: print(msg.text[:180]) if msg.type == "error" else None)
    p.goto(os.getenv("TEST_URL", "http://127.0.0.1:5189") + "#今日也门局势图")
    p.wait_for_timeout(1500)
    print(p.locator("body").inner_text()[:220], errors)
    p.screenshot(path="/tmp/desk.png")

    def click(t):
        p.get_by_text(t, exact=True).first.click(timeout=6000)

    def save(t):
        with p.expect_download(timeout=12000) as d:
            click(t)
        print(t, d.value.path().stat().st_size)
        return d.value.path()

    p.locator(".mapBoard [aria-label^=塔伊兹]").first.click(timeout=6000)
    expect(p.locator("#place h2")).to_contain_text("塔伊兹")
    p.locator("#place article .detailBtn").first.wait_for(timeout=5000)
    click("双日对比")
    expect(p.locator(".mapBoard svg")).to_have_count(2)
    save("高清 PNG")
    save("16:9 汇报图")
    assert any("media/" in f for f in zipfile.ZipFile(save("含图 Word")).namelist())
    p.evaluate('document.body.classList.add("mapPrint")')
    p.pdf(path="/tmp/yemen.pdf", prefer_css_page_size=True, print_background=True)
    p.evaluate('document.body.classList.remove("mapPrint")')
    click("收藏地图")
    click("＋ 材料篮")
    menu = p.locator("aside button")
    for i in [12, 13, 14, 15, 16, 17]:
        menu.nth(i).click()
        print(i, p.locator("h1").inner_text(), p.locator("article").count())
        if i == 12:
            p.screenshot(path="/tmp/hormuz.png")
            p.get_by_label("地图尺度").select_option(index=1)
            p.get_by_label("地名语言").select_option(index=3)
            p.set_viewport_size(dict(width=390, height=860))
            print("mobile", p.evaluate("document.body.scrollWidth"))
            p.set_viewport_size(dict(width=1440, height=970))
        if i == 13:
            save("BibTeX")
            save("RIS")
            click("＋ 材料篮")
        if i == 15:
            expect(p.locator(".work")).to_contain_text("材料篮 · 2")
            p.get_by_label("研究笔记").first.fill("核验笔记")
            p.once("dialog", lambda d: d.accept("专题测试"))
            click("将当前材料加入专题")
            expect(p.locator(".work")).to_contain_text("管理专题关联")
            path = save("备份全部本机资料")
            p.evaluate("localStorage.removeItem('am-desk-v1')")
            p.once("dialog", lambda d: d.accept())
            with p.expect_navigation():
                p.locator("input[type=file]").set_input_files(path)
            expect(p.locator(".work")).to_contain_text("专题测试")
            expect(p.get_by_label("研究笔记").first).to_have_value("核验笔记")
        if i == 16:
            expect(p.locator("article .basis")).to_have_count(9)
            assert p.locator("input[name=score]").count() == 0
            assert "待评" not in p.locator(".work").inner_text()
            assert (
                p.locator(".work details summary").filter(has_text="信源 ").count()
                >= 29
            )
    assert not errors, errors
    b.close()
