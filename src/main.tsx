import { rank, Rubric } from "./Trust";
import { Desk, Tools } from "./Desk";
import { heads, reportTask, useAnswer, shelf } from "./Exchange";
import { Reader } from "./Reader";
import { Atlas } from "./Atlas";
import { buildBrief } from "./brief";
import { MapPinned } from "lucide-react";
import "./research.css";
import { Local } from "./Local";
import { useState as state, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Globe2,
  Database,
  Map,
  CalendarDays,
  Landmark,
  Radio,
  FileText,
  Search,
  Settings,
  SunMoon,
  RefreshCw,
  Layers,
  Menu,
} from "lucide-react";
import { RG, NOTE } from "./regions";
import "./style.css";
export type News = {
  id: string;
  t: string;
  zh: string;
  s: string;
  m: string;
  l: string;
  c: string;
  d: string;
  tp: string;
  ev: string;
  ac: string[];
  kp: string[];
  im: number;
  u: string;
  q: string;
  ts: string;
};
type Feed = {
  n: string;
  u: string;
  l: string;
  c: string;
  t: string;
  ty: string;
  note?: string;
};
const free = import.meta.env.VITE_FREE_ONLY === "1";
const pages = [
  "全球情报总览",
  "新闻数据库",
  "区域国别研究",
  "热点事件追踪",
  "欧美对阿政策",
  "媒体信源",
  "每日情报简报",
  "多语种检索",
  free ? "免费模式" : "模型与额度",
  "区域热度地图",
  "已保存",
  "今日也门局势图",
  "霍尔木兹海峡形势图",
  "研究文献库",
  "对华影响",
  "研究工作区",
  "信源档案",
  "事件综述",
];
const icons = [
  Globe2,
  Database,
  Map,
  CalendarDays,
  Landmark,
  Radio,
  FileText,
  Search,
  Settings,
  MapPinned,
  FileText,
  MapPinned,
  MapPinned,
  FileText,
  Globe2,
  Layers,
  Radio,
  CalendarDays,
];
const repository =
  import.meta.env.VITE_REPOSITORY || "73rrywahid-beep/arab-monitor";
const actions =
  "https://github.com/" + repository + "/actions/workflows/monitor.yml";
const region = (n: News) =>
  Object.keys(RG).find((k) => RG[k].includes(n.c)) || "其他地区";
const fields: Record<string, (n: News) => string[]> = {
  最低: (n) => [String(n.im)],
  地区: (n) => [region(n)],
  国家: (n) => [n.c],
  行为体: (n) => n.ac,
  主题: (n) => [n.tp],
  语言: (n) => [n.l],
  媒体: (n) => [n.m],
  事件: (n) => [n.ev],
  重要性: (n) => [String(n.im)],
};
const count = (a: string[]) => {
  let m = new globalThis.Map<string, number>();
  for (let x of a) if (x) m.set(x, (m.get(x) || 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1]);
};
const Link = ({ n }: { n: News }) =>
  /^https?:\/\//i.test(n.u) ? (
    <a href={n.u} target="_blank" rel="noreferrer">
      {n.m} ↗
    </a>
  ) : (
    <span>{n.m}</span>
  );
let token = "";
async function api(task: string, data: object = {}) {
  let r = await fetch("/api/ai", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ task, ...data }),
  });
  if (!r.headers.get("content-type")?.includes("json"))
    throw Error("服务端未启动或请求超时");
  let j = await r.json();
  if (!r.ok) throw Error(j.error || "请求失败");
  return j;
}
function Assistant({ news, brief }: { news: News[]; brief?: any }) {
  const [body, B] = state(""),
    [q, Q] = state(""),
    [chat, C] = state<string[]>([]),
    [busy, W] = state(false),
    [msg, M] = state("");
  async function run(task: string) {
    W(true);
    M("");
    try {
      if (task === "extract") B((await api(task, { id: news[0].id })).text);
      else if (task === "translate") {
        let result = "";
        for (let part of body.match(/[\s\S]{1,1200}/gu) || []) {
          result +=
            (await api(task, { text: part, model: localStorage.translate }))
              .translated + "\n";
          M(result);
        }
      } else {
        let r = await api("chat", {
          model: localStorage.chat,
          ids: news.map((n) => n.id),
          brief,
          history: [...chat.slice(-6), q],
        });
        C([...chat, q, r.reply]);
        Q("");
      }
    } catch (e) {
      M(String(e));
    } finally {
      W(false);
    }
  }
  return (
    <section>
      <h3>研究助手 · AI 研判</h3>
      <small>请先在模型与额度中认证。提交内容将发送至已配置的模型服务。</small>
      {news.length === 1 && !brief && (
        <>
          <textarea
            dir="auto"
            placeholder="粘贴有权使用的新闻全文，或从来源提取"
            value={body}
            onChange={(e) => B(e.target.value)}
          />
          <button disabled={busy} onClick={() => run("extract")}>
            提取原文
          </button>
          <button
            disabled={!body.trim() || busy}
            onClick={() => run("translate")}
          >
            全文翻译
          </button>
        </>
      )}
      {chat.map((t, i) => (
        <p key={i}>
          {i % 2 ? "AI 研判" : "提问"} · {t}
        </p>
      ))}
      <p>{msg}</p>
      {news.map((n, i) => (
        <span key={n.id}>
          {" "}
          [{i + 1}] <Link n={n} />{" "}
        </span>
      ))}
      <textarea
        placeholder="围绕所列报道追问，比较各方立场…"
        value={q}
        onChange={(e) => Q(e.target.value)}
      />
      <button disabled={busy || !q.trim()} onClick={() => run("chat")}>
        {busy ? "正在处理…" : "发送追问"}
      </button>
    </section>
  );
}
function SettingsPanel() {
  const [admin, setAdmin] = state(false),
    [topic, setTopic] = state("");
  async function update() {
    try {
      M((await api("dispatch", { topic })).reply);
    } catch (e) {
      M(String(e));
    }
  }
  const [msg, M] = state(""),
    [models, S] = state<string[]>([]);
  async function run(task: string) {
    try {
      let r = await api(task, { model: localStorage.test });
      if (r.models) {
        S(r.models);
        setAdmin(r.admin);
      }
      M(
        r.reply ||
          "本月全局 · 输入 " +
            r.input +
            " / 输出 " +
            r.output +
            " tokens · 预算占用 $" +
            r.cost +
            " / $" +
            r.limit,
      );
    } catch (e) {
      M(String(e));
    }
  }
  return (
    <section>
      <h3>个人访问凭证</h3>
      {admin && (
        <div>
          <input
            value={topic}
            placeholder="留空执行常规更新"
            onChange={(e) => setTopic(e.target.value)}
          />
          <button onClick={update}>触发采集</button>
        </div>
      )}
      <p>仅保存在当前页面内存中。模型 ID 与接口地址由管理员在服务端配置。</p>
      <input
        type="password"
        placeholder="个人访问令牌"
        onChange={(e) => (token = e.target.value)}
      />
      <button onClick={() => run("status")}>认证并读取额度</button>
      <p>{msg}</p>
      {models.length > 0 && (
        <>
          {["chat", "translate", "test"].map((k, i) => (
            <label key={k}>
              {["追问", "翻译", "连接测试"][i]}{" "}
              <select
                defaultValue={localStorage[k]}
                onChange={(e) => (localStorage[k] = e.target.value)}
              >
                <option value="">服务端默认</option>
                {models.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          ))}
          <button onClick={() => run("test")}>测试连接（计费）</button>
        </>
      )}
    </section>
  );
}
async function word(lines: string[]) {
  const { Document, Paragraph, Packer, ExternalHyperlink, TextRun } =
    await import("docx");
  let file = new Document({
    sections: [
      {
        children: lines.map((text) =>
          /^https?:\/\//.test(text)
            ? new Paragraph({
                children: [
                  new ExternalHyperlink({
                    link: text,
                    children: [new TextRun({ text, style: "Hyperlink" })],
                  }),
                ],
              })
            : new Paragraph({
                alignment:
                  text === "阿拉伯世界媒体监测简报" ? "center" : "left",
                spacing: { after: 140, line: 380 },
                children: [
                  new TextRun({
                    text,
                    bold: /^([一二三四五]、|阿拉伯世界媒体监测简报)/.test(text),
                    size: text === "阿拉伯世界媒体监测简报" ? 36 : 24,
                  }),
                ],
              }),
        ),
      },
    ],
  });
  let a = document.createElement("a");
  a.href = URL.createObjectURL(await Packer.toBlob(file));
  a.download = "情报简报.docx";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function App({
  items,
  feeds,
  archive,
  updated,
}: {
  items: News[];
  feeds: Feed[];
  archive: any[];
  updated: string;
}) {
  const [p, P] = state(
      Math.max(0, pages.indexOf(decodeURIComponent(location.hash.slice(1)))),
    ),
    [q, Q] = state(""),
    [filters, F] = state<Record<string, string>>({}),
    [limit, L] = state(30),
    [reading, Read] = state<News | null>(null),
    [scope, Scope] = state(""),
    [detail, D] = state<News[]>([]),
    [selected, S] = state<News[]>([]),
    [mobile, U] = state(false),
    [version, V] = state(0),
    [topic, T] = state(""),
    [stars, A] = state<string[]>(JSON.parse(localStorage.stars || "[]"));
  useEffect(() => {
    window.onkeydown = (e) => {
      if (e.key === "Escape") {
        if (reading) Read(null);
        else D([]);
      }
    };
    window.onhashchange = () => {
      let i = pages.indexOf(decodeURIComponent(location.hash.slice(1)));
      if (i >= 0 && p !== i) go(i);
    };
  }, [p, reading]);
  function go(i: number, f: Record<string, string> = {}, text = "") {
    P(i);
    Q(text);
    F(f);
    L(30);
    U(false);
    location.hash = pages[i];
    window.scrollTo(0, 0);
  }
  function filter(k: string, v: string) {
    F({ ...filters, [k]: v });
    L(30);
  }
  const today = items[0].d,
    day = items.filter((n) => n.d === today);
  const options = (k: string) => count(items.flatMap(fields[k]));
  const rows = items.filter(
    (n) =>
      (!q ||
        [n.t, n.zh, n.s, n.m, n.q, n.c, n.ev, n.tp, ...n.ac, ...n.kp]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase())) &&
      Object.entries(filters).every(
        ([k, v]) =>
          !v ||
          (k === "从"
            ? n.d >= v
            : k === "至"
              ? n.d <= v
              : k === "最低"
                ? n.im >= +v
                : fields[k](n).includes(v)),
      ) &&
      (p !== 3 || n.ev) &&
      (p !== 4 || n.ac.length),
  );
  const bars = (k: string, list: News[]) => (
    <section>
      <h3>{k}分布</h3>
      {count(list.flatMap(fields[k]))
        .slice(0, 6)
        .map(([v, c], i, a) => (
          <button className="bar" key={v} onClick={() => go(1, { [k]: v })}>
            {v}
            <i style={{ width: (45 * c) / a[0][1] + "%" }} />
            {c}
          </button>
        ))}
    </section>
  );
  const list = (a: News[]) => (
    <section>
      {!a.length && <p>没有符合条件的报道</p>}
      {a.slice(0, limit).map((n) => (
        <article key={n.id}>
          <input
            type="checkbox"
            aria-label="选择对照"
            checked={selected.includes(n)}
            onChange={(e) =>
              S(
                e.target.checked
                  ? [...selected, n]
                  : selected.filter((x) => x !== n),
              )
            }
          />
          <div>
            <small>
              <strong className={n.im >= 4 ? "high" : ""}>{n.im} / 5</strong>{" "}
              {n.d}　<Link n={n} />　{n.c} · {n.tp}　{n.ev}
            </small>
            <button className="title" dir="auto" onClick={() => D([n])}>
              {n.zh}
            </button>
            <div className="summary" dir="auto">
              {n.s}
            </div>
            <Tools n={n} />
          </div>
          <button className="detailBtn" onClick={() => Read(n)}>
            详情
          </button>
        </article>
      ))}
      {a.length > limit && (
        <button onClick={() => L(limit + 30)}>
          继续加载 · 余 {a.length - limit}
        </button>
      )}
    </section>
  );
  const digests = count(items.map((n) => n.d))
    .map(([date]) => date)
    .sort()
    .reverse()
    .map((date) => {
      const reports = items
        .filter((n) => n.d === date)
        .sort((a, b) => b.im - a.im);
      const picked: News[] = [];
      for (const n of reports) {
        if (!picked.some((r) => r.m === n.m)) picked.push(n);
        if (picked.length === 10) break;
      }
      return {
        date,
        version: "当日报道选读",
        topics: { 报道选读: { digest: true, ids: picked.map((n) => n.id) } },
      };
    });
  const reports = digests.map(({ date }) => ({
    date,
    version: "研究简报",
    topics: { 研究简报: { report: true } },
  }));
  const editions = [...reports, ...archive, ...digests].sort((a, b) =>
    b.date.localeCompare(a.date),
  );
  const edition = editions[version],
    subject = Object.hasOwn(edition.topics, topic)
      ? topic
      : Object.keys(edition.topics)[0],
    b = edition.topics[subject];
  const report = b.report ? buildBrief(items, edition.date, scope) : null;
  const refs: News[] = report
    ? report.refs
    : (b.ids || [])
        .map((id: string) => items.find((n) => n.id === id))
        .filter(Boolean);
  const related = items
    .filter((n) => n.d === edition.date)
    .sort((a, b) => b.im - a.im);
  const original = report
    ? report.lines
    : b.digest
      ? [
          edition.date + " · 当日报道选读",
          "按重要性排序，每家媒体最多一条。以下为报道摘要，尚待核实。",
          ...refs.flatMap((n, i) => [
            "[" + (i + 1) + "] " + n.zh + " · " + n.m,
            n.s,
            n.u,
          ]),
        ]
      : [
          edition.date + " · " + subject,
          b.title || subject,
          "AI 研判 · 局势概述",
          b.overview,
          "对华影响",
          b.china_impact,
          "趋势展望",
          b.outlook,
          refs.length
            ? "证据索引"
            : "历史简报未记录逐条引用 · 下列报道仅为日期匹配。原列信源 " +
              (b.key_sources || []).join("、"),
          ...(refs.length ? refs : related.slice(0, 10)).flatMap((n, i) => [
            "[" + (i + 1) + "] " + n.zh + " · " + n.m,
            n.u,
          ]),
        ];
  const materials = refs.length ? refs : report ? [] : related.slice(0, 10);
  const label =
    edition.date + "　｜　" + (report ? scope || "综合研判" : subject);
  const { answer, bar } = useAnswer(reportTask(label, materials), {
    label,
    materials,
  });
  const imported = materials.length > 0 && answer;
  const lines = imported ? formatReport(label, materials, imported) : original;

  return (
    <>
      <aside className={mobile ? "show" : ""}>
        <header>◉　ARAB MONITOR</header>
        <small>阿拉伯世界媒体监测　/　V2</small>
        {pages.map((x, i) => {
          let Icon = icons[i];
          return (
            <button
              key={x}
              className={p === i ? "active" : ""}
              onClick={() => go(i)}
            >
              <Icon size={17} />
              {x}
            </button>
          );
        })}
      </aside>
      <main>
        <nav>
          <button className="menu" onClick={() => U(!mobile)}>
            <Menu />
          </button>
          <Search size={18} />
          <input
            type="search"
            placeholder="检索中、阿、英、法文报道…"
            value={q}
            onChange={(e) => {
              Q(e.target.value);
              L(30);
              if (![1, 2, 3, 4, 7].includes(p)) go(1, {}, e.target.value);
            }}
          />
          <button
            onClick={() =>
              (document.documentElement.dataset.mode = localStorage.mode =
                document.documentElement.dataset.mode === "dark"
                  ? "light"
                  : "dark")
            }
          >
            <SunMoon size={18} />
          </button>
          {free ? (
            <button onClick={() => location.reload()}>
              <RefreshCw size={15} /> 刷新
            </button>
          ) : (
            <a href={actions} target="_blank" rel="noreferrer">
              <RefreshCw size={15} /> 手动更新
            </a>
          )}
        </nav>
        <div className="work">
          <small>
            {free ? "免费模式" : "情报研究"}　/　{pages[p]}　　 数据更新{" "}
            {updated}
          </small>
          <h1>{pages[p]}</h1>
          {selected.length > 0 && (
            <div className="tray">
              <button onClick={() => D(selected)}>
                <Layers size={15} /> 对照 {selected.length} 条
              </button>
              <button onClick={() => S([])}>清空</button>
            </div>
          )}
          {p === 0 && (
            <>
              <section className="stats">
                {[
                  today + " 报道",
                  "全库新闻",
                  "收录媒体",
                  "高重要性 · 当日",
                ].map((x, i) => (
                  <button
                    key={x}
                    onClick={() =>
                      go(
                        i === 2 ? 5 : 1,
                        i === 0
                          ? { 从: today }
                          : i === 3
                            ? { 从: today, 最低: "4" }
                            : {},
                      )
                    }
                  >
                    {x}
                    <b>
                      {[
                        day.length,
                        items.length,
                        feeds.length,
                        day.filter((n) => n.im >= 4).length,
                      ][i].toLocaleString()}
                    </b>
                  </button>
                ))}
              </section>
              <button className="mapJump" onClick={() => go(11)}>
                <MapPinned size={18} /> 局势地图　也门、霍尔木兹海峡与中东热度 →
              </button>
              <div className="grid">
                {bars("国家", day)}
                {bars("主题", day)}
              </div>
              <h2>
                重点报道　<small>{today}</small>
              </h2>
              {list(day.sort((a, b) => b.im - a.im))}
            </>
          )}
          {[1, 2, 3, 4, 7].includes(p) && (
            <>
              {p === 7 && (
                <section>
                  检索本地原文、译文与采集标签。
                  {q &&
                    ["ar-SA", "fr-FR", "en-US", "de-DE"].map((x) => (
                      <a
                        key={x}
                        target="_blank"
                        rel="noreferrer"
                        href={
                          "https://news.google.com/search?q=" +
                          encodeURIComponent(q) +
                          "&hl=" +
                          x.slice(0, 2) +
                          "&gl=" +
                          x.slice(3)
                        }
                      >
                        　Google 新闻 {x} ↗
                      </a>
                    ))}
                  {!free && <p>自动翻译与采集请在顶部手动更新中填写 topic。</p>}
                </section>
              )}
              {[2, 3, 4].includes(p) && (
                <section>
                  {[p === 2 ? "地区" : p === 3 ? "事件" : "行为体"].map((k) => (
                    <div key={k}>
                      {options(k)
                        .slice(0, 12)
                        .map(([v, c]) => (
                          <button
                            className={filters[k] === v ? "on" : ""}
                            key={v}
                            onClick={() => filter(k, v)}
                          >
                            {v} · {c}
                          </button>
                        ))}
                    </div>
                  ))}
                </section>
              )}
              <section>
                {Object.keys(fields).map((k) => (
                  <select
                    key={k}
                    aria-label={k}
                    value={filters[k] || ""}
                    onChange={(e) => filter(k, e.target.value)}
                  >
                    <option value="">
                      全部{k === "最低" ? "最低评级" : k}
                    </option>
                    {options(k).map(([x, c]) => (
                      <option key={x} value={x}>
                        {x} ({c})
                      </option>
                    ))}
                  </select>
                ))}
                {["从", "至"].map((k) => (
                  <label key={k}>
                    {k}
                    <input
                      type="date"
                      value={filters[k] || ""}
                      onChange={(e) => filter(k, e.target.value)}
                    />
                  </label>
                ))}
                <button onClick={() => go(p)}>重置</button>
              </section>
              {p === 2 && (
                <section>
                  {Object.keys(NOTE)
                    .filter(
                      (c) => !filters.地区 || RG[filters.地区]?.includes(c),
                    )
                    .map((c) => (
                      <button key={c} onClick={() => filter("国家", c)}>
                        {c} · {NOTE[c]}
                      </button>
                    ))}
                </section>
              )}
              {p === 4 && bars("主题", rows)}
              {p === 3 && filters.事件 && rows.length > 0 && (
                <section>
                  <h3>{filters.事件}</h3>
                  <p>
                    {rows.at(-1)?.d} 至 {rows[0].d}　
                    {new Set(rows.map((n) => n.m)).size} 家媒体
                  </p>
                  {count(rows.map((n) => n.d))
                    .sort((a, b) => a[0].localeCompare(b[0]))
                    .map(([d, n]) => (
                      <button
                        key={d}
                        onClick={() => F({ ...filters, 从: d, 至: d })}
                      >
                        {d} · {n} 篇
                      </button>
                    ))}
                </section>
              )}
              <h2>
                {p === 3
                  ? "报道时间线 · 由新到旧"
                  : p === 4
                    ? "涉及行为体的报道 · 未必代表官方政策"
                    : "匹配报道"}
                　{rows.length}
              </h2>
              {list(rows)}
            </>
          )}
          {p === 10 && <Shelf read={Read} />}
          {(p === 0 || p === 9 || p === 11 || p === 12) && (
            <div>
              {[11, 12, 9].map((i) => (
                <button
                  key={i}
                  className={p === i ? "on" : ""}
                  onClick={() => go(i)}
                >
                  {pages[i]}
                </button>
              ))}
            </div>
          )}
          {p >= 11 && (
            <Desk key={p} items={items} list={list} p={p} word={word} go={go} />
          )}
          {p === 9 && <Atlas items={items} list={list} />}
          {p === 5 && (
            <section>
              <p>
                星标保存在本机，点击数量查看报道。
                <a
                  href={
                    "https://github.com/" +
                    repository +
                    "/edit/" +
                    (import.meta.env.VITE_CONFIG_BRANCH ||
                      "feature/arab-monitor-v2") +
                    "/feeds.json"
                  }
                  target="_blank"
                  rel="noreferrer"
                >
                  编辑采集配置 ↗
                </a>
              </p>
              <Rubric />
              <table>
                <tbody>
                  {[...feeds]
                    .sort((a, b) => +stars.includes(b.u) - +stars.includes(a.u))
                    .map((f) => (
                      <tr key={f.u}>
                        <td>
                          <button
                            onClick={() => {
                              let s = stars.includes(f.u)
                                ? stars.filter((x) => x !== f.u)
                                : [...stars, f.u];
                              A(s);
                              localStorage.stars = JSON.stringify(s);
                            }}
                          >
                            {stars.includes(f.u) ? "★" : "☆"}
                          </button>
                          <a href={new URL(f.u).origin}>{f.n}</a> {f.note}
                        </td>
                        <td>
                          {f.c} · {f.l}
                        </td>
                        <td>
                          {f.ty} {rank(f.n) && " · 信源 " + rank(f.n)}
                        </td>
                        <td>
                          <a href={f.u}>RSS</a>
                        </td>
                        <td>
                          <button onClick={() => go(1, { 媒体: f.n })}>
                            {items.filter((n) => n.m === f.n).length}
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </section>
          )}
          {p === 6 && (
            <>
              <section>
                <select
                  aria-label="版本"
                  value={version}
                  onChange={(e) => {
                    Scope("");
                    V(+e.target.value);
                    T("");
                  }}
                >
                  {editions.map((a: any, i: number) => (
                    <option value={i} key={i}>
                      {a.date} · {a.version}
                    </option>
                  ))}
                </select>
                {Object.keys(edition.topics).map((x) => (
                  <button
                    key={x}
                    className={subject === x ? "on" : ""}
                    onClick={() => T(x)}
                  >
                    {x}
                  </button>
                ))}
                {report && (
                  <select
                    aria-label="简报专题"
                    value={scope}
                    onChange={(e) => Scope(e.target.value)}
                  >
                    <option value="">综合研判</option>
                    {[...new Set(related.map((n) => n.tp))].map((tp) => (
                      <option key={tp}>{tp}</option>
                    ))}
                  </select>
                )}
                <button onClick={() => word(lines)}>Word</button>
                <button onClick={() => print()}>打印 / PDF</button>
              </section>
              {materials.length > 0 && bar}
              <section className="print paper">
                {lines.map((x, i) =>
                  /^https?:\/\//.test(x) ? (
                    <a key={i} href={x}>
                      {x}
                    </a>
                  ) : (report || imported) && i === 0 ? (
                    <h2 className="docTitle" key={i}>
                      {x}
                    </h2>
                  ) : report && /^（/.test(x) ? (
                    <h4 key={i}>{x}</h4>
                  ) : (
                      report || imported
                        ? /^[一二三四五]、/.test(x)
                        : i < 9 && i % 2 === 0
                    ) ? (
                    <h3 key={i}>{x}</h3>
                  ) : (
                    <p key={i}>{x}</p>
                  ),
                )}
              </section>
              {report && refs.length > 0 && (
                <details className="refs" open>
                  <summary>引用报道 · 查看原文与译文</summary>
                  {list(refs)}
                </details>
              )}
              {free && (
                <Local
                  key={version + subject + scope}
                  brief={(report
                    ? lines.filter((x) => !x.startsWith("http"))
                    : lines.slice(0, 9)
                  ).join("\n")}
                  news={refs.length ? refs : related.slice(0, 6)}
                />
              )}
              {!free && (
                <Assistant
                  key={version + subject + scope}
                  brief={b}
                  news={refs.length ? refs : related.slice(0, 6)}
                />
              )}
              <h2>当日关联报道</h2>
              {list(related)}
            </>
          )}
          {p === 8 &&
            (free ? (
              <section>
                <h3>个人研究 · 免费模式</h3>
                <p>
                  本网站没有连接付费模型。可查阅已有译文、摘要和历史简报，勾选多篇报道进行对照，导出
                  Word 或打印为 PDF。
                </p>
                <p>
                  打开网站会尝试读取原公开仓库的新闻更新。若无法连接，保留本站内置档案。刷新只会重新读取数据，不触发抓取或付费翻译。
                </p>
                <p>
                  点开新闻或简报可使用本地 AI，或复制材料到 ChatGPT
                  官网。本站不调用付费 API。
                </p>
              </section>
            ) : (
              <SettingsPanel />
            ))}
        </div>
      </main>
      {detail.length > 0 && (
        <div className="mask" onClick={() => D([])}>
          <div
            className="dialog"
            role="dialog"
            onClick={(e) => e.stopPropagation()}
          >
            <button onClick={() => D([])}>关闭 ×</button>
            <div className="grid">
              {detail.map((n) => (
                <section key={n.id}>
                  <small>
                    {n.ts} · <Link n={n} />
                  </small>
                  <h2>{n.zh}</h2>
                  <button className="detailBtn" onClick={() => Read(n)}>
                    详情
                  </button>
                  <p dir="auto">{n.t}</p>
                  <h3>报道摘要 · 待核实</h3>
                  <p dir="auto">{n.s}</p>
                  {n.kp.map((k, i) => (
                    <p key={i}>· {k}</p>
                  ))}
                  <small>
                    {n.l}　{n.ac.join(" / ")}　{n.ev}
                  </small>
                </section>
              ))}
            </div>
            {free ? <Local news={detail} /> : <Assistant news={detail} />}
          </div>
        </div>
      )}
      {reading && (
        <div className="mask reading" onClick={() => Read(null)}>
          <div
            className="dialog"
            role="dialog"
            aria-label="双语详情"
            onClick={(e) => e.stopPropagation()}
          >
            <Reader key={reading.id} n={reading} close={() => Read(null)} />
          </div>
        </div>
      )}
    </>
  );
}
document.documentElement.dataset.mode =
  localStorage.mode ||
  (matchMedia("(prefers-color-scheme:dark)").matches ? "dark" : "light");
const root = createRoot(document.getElementById("root")!);
root.render("正在读取新闻库…");
fetch("/library.json")
  .then((r) => r.json())
  .then(async (d) => {
    root.render(<App {...d} />);
    if (!free) return;
    try {
      const res = await fetch(
        "https://raw.githubusercontent.com/73rrywahid-beep/arab-monitor/main/data.js",
        { signal: AbortSignal.timeout(15000) },
      );
      if (!res.ok) return;
      const data = JSON.parse(
        (await res.text())
          .replace(/^window\.DATA\s*=\s*/, "")
          .replace(/;\s*$/, ""),
      );
      if (
        typeof data.updated !== "string" ||
        data.updated <= d.updated ||
        !Array.isArray(data.items)
      )
        return;
      const rows = new globalThis.Map<string, News>(
        d.items.map((n: News) => [n.id, n]),
      );
      for (const n of data.items)
        if (
          [
            "id",
            "t",
            "zh",
            "m",
            "s",
            "c",
            "d",
            "tp",
            "ts",
            "l",
            "u",
            "ev",
          ].every((k) => typeof n[k] === "string") &&
          Array.isArray(n.ac) &&
          Array.isArray(n.kp) &&
          [...n.ac, ...n.kp].every((x) => typeof x === "string") &&
          Number.isInteger(n.im) &&
          /^https?:\/\//.test(n.u) &&
          !rows.has(n.id)
        )
          rows.set(n.id, n);
      const items = [...rows.values()].sort((a, b) => b.ts.localeCompare(a.ts));
      root.render(
        <App {...d} items={items} updated={data.updated + " · 公开仓库"} />,
      );
    } catch {
      /* Offline fallback keeps the bundled archive. */
    }
  })
  .catch(() => root.render("新闻库加载失败，请刷新重试"));

function formatReport(label: string, materials: News[], imported: string[]) {
  return [
    "阿拉伯世界媒体监测简报",
    label + "　｜　ChatGPT 导入 · 未独立核实",
    ...heads.flatMap((h, i) => [
      "一二三四"[i] + "、" + h,
      ...imported[i]
        .split(/\n+/)
        .filter(Boolean)
        .map((t) => "　　" + t),
    ]),
    "五、资料索引",
    ...materials.flatMap((n, i) => [
      "[" + (i + 1) + "] " + n.d + "　" + n.m + "　" + n.zh,
      n.u,
    ]),
  ];
}
function Shelf({ read }: { read: (n: News) => void }) {
  const [selected, set] = state(""),
    [, update] = state(0);
  useEffect(() => {
    function changed() {
      update((x) => x + 1);
    }
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, []);
  const all = shelf();
  const current = all.find((x) => x.key === selected);
  if (current && "label" in current.info) {
    const lines = formatReport(
      current.info.label,
      current.info.materials,
      current.answer,
    );
    return (
      <>
        <section>
          <button onClick={() => set("")}>← 返回已保存</button>
          <button onClick={() => word(lines)}>Word</button>
          <button onClick={() => print()}>打印 / PDF</button>
        </section>
        <section className="print paper">
          {lines.map((t, i) =>
            i === 0 ? (
              <h2 className="docTitle" key={i}>
                {t}
              </h2>
            ) : /^https?:/.test(t) ? (
              <a key={i} href={t}>
                {t}
              </a>
            ) : /^[一二三四五]、/.test(t) ? (
              <h3 key={i}>{t}</h3>
            ) : (
              <p key={i}>{t}</p>
            ),
          )}
        </section>
      </>
    );
  }
  const size = JSON.stringify(all).length * 2;
  return (
    <section>
      <h2>本机资料库 · {all.length} 份</h2>
      <p>
        导入后自动保存，约 {(size / 1048576).toFixed(2)}{" "}
        MB。仅在此设备的当前浏览器可见。清除网站数据会删除资料，重要内容请另存文件。
      </p>
      {!all.length && (
        <p>在报道详情或每日情报简报中导入 ChatGPT 回答后，即可在这里查看。</p>
      )}
      {all.map(({ info, answer, key, at }) => (
        <article key={key}>
          <div>
            <small>
              {"n" in info ? "双语翻译 · " + info.n.m : "研究简报"}　保存于{" "}
              {new Date(at).toLocaleString("zh-CN")}
            </small>
            <br />
            <button
              className="title"
              onClick={() => ("n" in info ? read(info.n) : set(key))}
            >
              {"n" in info ? answer[0] : info.label}
            </button>
          </div>
          <button
            onClick={() => {
              if (confirm("确定删除本机这份资料？")) {
                localStorage.removeItem(key);
                update((x) => x + 1);
              }
            }}
          >
            删除
          </button>
        </article>
      ))}
    </section>
  );
}
