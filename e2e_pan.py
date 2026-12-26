"""Verify desktop pan, synchronised zoom, real Chromium touch events and source coverage."""

import shutil, os, json
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    b = pw.chromium.launch(
        executable_path=shutil.which("chromium"), args=["--no-sandbox"]
    )
    p = b.new_page(viewport={"width": 1420, "height": 980}, has_touch=True)
    p.set_default_timeout(8000)
    url = os.getenv("TEST_URL", "http://127.0.0.1:5191")
    p.goto(url + "#今日也门局势图")
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))

    def zoom():
        return p.locator("output").first.evaluate("n=>parseInt(n.value)")

    def transforms():
        return p.locator("[data-plane]").evaluate_all(
            "els=>els.map(n=>n.getAttribute('transform'))"
        )

    def center():
        svg = p.locator("svg:has([data-plane])").first
        svg.evaluate("e=>e.scrollIntoView({block:'center'})")
        r = svg.bounding_box()
        return r["x"] + r["width"] * 0.5, r["y"] + r["height"] * 0.5

    menu = p.locator("aside button")
    for i in [11, 12, 9]:
        menu.nth(i).click()
        if i == 11:
            p.get_by_text("双日对比", exact=True).click()
        x, y = center()
        initial = transforms()
        p.mouse.move(x, y)
        p.mouse.wheel(0, -230)
        p.wait_for_function('parseInt(document.querySelector("output").value)>100')
        after = transforms()
        assert after != initial
        p.mouse.down()
        p.mouse.move(x + 57, y - 31, steps=6)
        p.mouse.up()
        moved = transforms()
        assert moved != after and len(set(moved)) == 1
        if i == 11:
            assert len(moved) == 2
        p.get_by_text("复位", exact=True).click()
        assert zoom() == 100 and transforms() == initial
        print(i, "desktop pan and zoom OK")
    p.locator(".geo [aria-label^=也门]").first.click()
    expect(p.locator("#timeline h2")).to_contain_text("也门")
    menu.nth(11).click()
    p.set_viewport_size(dict(width=390, height=850))
    x, y = center()
    c = p.context.new_cdp_session(p)

    def touch(kind, delta):
        c.send(
            "Input.dispatchTouchEvent",
            {
                "type": kind,
                "touchPoints": (
                    [dict(x=x - delta, y=y, id=1), dict(x=x + delta, y=y, id=2)]
                    if delta
                    else []
                ),
            },
        )

    touch("touchStart", 30)
    touch("touchMove", 66)
    touch("touchEnd", 0)
    p.wait_for_function('parseInt(document.querySelector("output").value)>150')
    print("mobile pinch", zoom())
    p.set_viewport_size(dict(width=1420, height=980))
    menu.nth(16).click()
    expect(p.locator(".work article .basis")).to_have_count(9)
    names = [n["n"] for n in json.load(open("feeds.json"))]
    labels = p.locator(".work details summary").all_text_contents()
    for name in names:
        assert any(name in label and "信源 " in label for label in labels), name
    assert p.locator("[name=score]").count() == 0
    print("38 ratings OK")
    assert not errors, errors
    b.close()
