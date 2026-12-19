"""Test clipboard round trips with local test inputs. Never send to ChatGPT."""
import json, re, shutil, tempfile, zipfile
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
    def launch(): return pw.chromium.launch_persistent_context(tmp,permissions=["clipboard-read","clipboard-write"],executable_path=shutil.which("chromium"),args=["--no-sandbox"])
    c=launch()
    c.route("https://chatgpt.com/**",lambda r:r.abort())
    p=c.new_page()
    p.set_default_timeout(30000)
    p.goto("https://arab-monitor-v2.vercel.app")
    menu=p.locator("aside button")
    def prompt():
        with p.expect_popup() as op:
            p.locator(".exchange button").first.click()
        op.value.close()
        p.bring_to_front()
        clip=p.evaluate("navigator.clipboard.readText()")
        if "刊号 " in clip: return re.search(r"刊号 (B[0-9a-f]+)",clip)[1],clip
        return re.search(r'"id":"([^"]+)"',clip)[1],clip
    def put(obj):
        p.evaluate("x=>navigator.clipboard.writeText(x)",'\x60\x60\x60json\n'+json.dumps(obj,ensure_ascii=False)+'\n\x60\x60\x60')
        p.locator(".exchange button").nth(1).click()
    menu.nth(6).click()
    uid,clip=prompt()
    assert "JSON" not in clip
    def brief(body):
        text="阿拉伯世界媒体监测简报\n刊号 "+uid+"\n"+"".join(h+"\n"+body+"\n" for h in re.findall(r"^[一二三四]、.*$",clip,re.M)[:4])
        p.evaluate("x=>navigator.clipboard.writeText(x)",text)
        p.locator(".exchange button").nth(1).click()
    brief("[9999]")
    expect(p.locator(".exchange small")).to_contain_text("有效资料编号")
    brief("导入测试 [1]")
    expect(p.locator(".print")).to_contain_text("导入测试")
    with p.expect_download() as d:
        p.get_by_text("Word",exact=True).click()
    assert "导入测试" in zipfile.ZipFile(d.value.path()).read("word/document.xml").decode()
    p.once("dialog",lambda d:d.accept())
    p.get_by_text("恢复原版",exact=True).click()
    brief("导入测试 [1]")
    expect(p.locator(".print")).to_contain_text("导入测试")
    print("brief OK")
    menu.nth(1).click()
    n=next(x for x in json.load(open("public/library.json"))["items"] if x["id"]=="H249115aabf")
    p.locator("nav input").fill(n["zh"][:24])
    p.locator("article .detailBtn").first.click()
    uid,clip=prompt()
    paragraphs=json.loads(clip.split("原文资料\n")[1])["paragraphs"]
    data=dict(id=uid,title=n["zh"],summary=n["s"] or n["zh"],paragraphs=["测试"+str(i) for i in range(len(paragraphs))])
    put(dict(data,paragraphs=data["paragraphs"][:-1]))
    expect(p.locator(".exchange small")).to_contain_text("段译文")
    put(data)
    expect(p.locator(".pair").last).to_contain_text(data["paragraphs"][-1])
    assert len(p.pdf())>10000
    p.once("dialog",lambda d:d.accept())
    p.get_by_text("恢复原版",exact=True).click()
    p.evaluate("Object.defineProperty(navigator,'clipboard',{value:undefined})")
    p.locator(".exchange button").nth(1).click()
    box=p.get_by_label("粘贴回答")
    box.evaluate("""(el,t)=>{let d=new DataTransfer();d.setData('text/plain',t);el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true}))}""",json.dumps(data))
    expect(p.locator(".pair").last).to_contain_text(data["paragraphs"][-1])
    print("article, PDF, manual OK",len(paragraphs))
    c.close()
    c=launch()
    p=c.new_page()
    calls=[]
    p.on("request",lambda r:calls.append(r.url) if "/api/read" in r.url else None)
    p.goto("https://arab-monitor-v2.vercel.app/#已保存")
    expect(p.locator("article")).to_have_count(2)
    p.locator("article").filter(has_text="研究简报").locator(".title").click()
    expect(p.locator(".print")).to_contain_text("导入测试")
    p.get_by_text("← 返回已保存").click()
    p.locator("article").filter(has_text="双语翻译").locator(".title").click()
    expect(p.locator(".pair").last).to_contain_text(data["paragraphs"][-1])
    assert not calls,calls
    print("browser restart OK, no translation requests")
    c.close()
