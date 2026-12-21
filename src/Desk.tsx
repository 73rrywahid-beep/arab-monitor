import { useState as use, useEffect, useSyncExternalStore } from "react";
import type { News } from "./main";
import seed from "./catalog.json";
import { reportTask, useAnswer, heads } from "./Exchange";
import { Situation } from "./Situation";
import "./desk.css";
export type Paper = News & { kind?: string; pdf?: string };
export type Props = {
  items: News[];
  list: (a: News[]) => React.ReactNode;
  word: (a: string[]) => void;
};
type Review = { score: number; note: string; at: string };
type Book = {
  notes: Record<string, string>;
  reviews: Record<string, Review[]>;
  basket: Record<string, Paper>;
  copies?: Record<string, Paper>;
  topics: Record<string, string[]>;
  maps: string[];
};
const blank: Book = {
  notes: {},
  reviews: {},
  basket: {},
  topics: {},
  maps: [],
};
const key = "am-desk-v1";
const read = (): Book =>
  JSON.parse(localStorage.getItem(key) || "null") || blank;
let book = read();
function notify() {
  book = read();
  window.dispatchEvent(new Event("desk"));
}
window.addEventListener("storage", notify);
export function useBook() {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener("desk", cb);
      return () => window.removeEventListener("desk", cb);
    },
    () => book,
  );
}
export function edit(change: (v: Book) => void) {
  const b = read();
  change(b);
  try {
    localStorage.setItem(key, JSON.stringify(b));
    notify();
  } catch {
    alert("本机空间不足，请先备份资料。");
  }
}
export function download(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export const text = (n: Paper) => [n.zh, n.t, n.s].join(" ");
export const yemen =
  /也门|胡塞|塔伊兹|萨那|荷台达|亚丁|Yemen|Houthi|Taiz|اليمن|تعز|الحوثي/i;
export const strait =
  /霍尔木兹|霍木兹|波斯湾|阿曼湾|Hormuz|Strait of Ormuz|هرمز/i;
export const china = /中国|中方|中资|人民币|北京|一带一路|China|Chinese|الصين/i;
const kind = (n: Paper) =>
  n.kind ||
  (/社论|评论|观点|专栏/.test(n.zh)
    ? "媒体评论"
    : /声称|宣布|发言人|声明|表示|称/.test(n.zh)
      ? "媒体转述"
      : "新闻报道");
const grade = (v?: number) =>
  v == null
    ? "U 待评"
    : (v >= 90 ? "A" : v >= 75 ? "B" : v >= 60 ? "C" : v >= 40 ? "D" : "E") +
      " " +
      v;
function ReviewBox({ name }: { name: string }) {
  const factors = name.startsWith("机构")
    ? [
        "机构透明度",
        "历史纠错",
        "原始证据",
        "研究方法",
        "领域专业性",
        "可追溯性",
      ]
    : [
        "原始凭据",
        "独立佐证",
        "时地核对",
        "不同立场对照",
        "数字口径",
        "来源追溯",
      ];
  const weights = [20, 25, 20, 15, 15, 5];
  const b = useBook(),
    history = b.reviews[name] || [];
  return (
    <details>
      <summary>
        {name} · {grade(history[0]?.score)}
      </summary>
      <small>
        {name.startsWith("机构")
          ? "核对透明度、历史纠错、方法与专业性"
          : "核对原始文件、独立佐证、冲突说法与日期"}
        。个人评价，不代表事实概率。
      </small>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = e.currentTarget,
            d = new FormData(f);
          if (!String(d.get("note")).trim()) return;
          edit((x) => {
            x.reviews[name] = [
              {
                score: Number(d.get("score")),
                note: String(d.get("note")),
                at: new Date().toISOString(),
              },
              ...history,
            ];
          });
          f.reset();
        }}
      >
        <details>
          <summary>按六项依据辅助评分</summary>
          {factors.map((v, i) => (
            <label key={v}>
              {v} · {weights[i]}%
              <select name={"axis" + i}>
                <option value="">未核实</option>
                <option value="0">不足</option>
                <option value="0.5">部分满足</option>
                <option value="1">充分</option>
              </select>
            </label>
          ))}
          <button
            type="button"
            onClick={(e) => {
              const form = e.currentTarget.form!,
                data = new FormData(form);
              const parts = factors.map((v, i) => data.get("axis" + i));
              if (parts.some((v) => !v))
                return alert("有未核实项，建议先保留待评。");
              const score = weights.reduce(
                (a, w, i) => a + w * Number(parts[i]),
                0,
              );
              (form.elements.namedItem("score") as HTMLInputElement).value =
                String(Math.round(score));
              const note = form.elements.namedItem("note") as HTMLInputElement;
              note.value =
                factors
                  .map((t, i) => t + Number(parts[i]) * 100 + "%")
                  .join("、") +
                "。" +
                note.value;
            }}
          >
            计算并填入分数
          </button>
        </details>
        <input
          name="score"
          type="number"
          required
          min="0"
          max="100"
          placeholder="0–100"
        />
        <input name="note" required placeholder="评价依据或修正理由" />
        <button>记录评价</button>
      </form>
      {history.map((h) => (
        <p key={h.at}>
          {h.at.slice(0, 10)} · {grade(h.score)}　{h.note}
        </p>
      ))}
    </details>
  );
}
export function Note({ id }: { id: string }) {
  const b = useBook();
  return (
    <textarea
      aria-label="研究笔记"
      placeholder="研究笔记 · 自动保存到本机"
      value={b.notes[id] || ""}
      onChange={(e) => edit((x) => (x.notes[id] = e.target.value))}
    />
  );
}
export function Tools({ n }: { n: Paper }) {
  const b = useBook();
  return (
    <div className="tools">
      <button
        onClick={() =>
          edit((x) => {
            if (x.basket[n.id]) {
              if (Object.values(x.topics).some((ids) => ids.includes(n.id)))
                (x.copies ??= {})[n.id] = n;
              delete x.basket[n.id];
            } else x.basket[n.id] = n;
          })
        }
      >
        {b.basket[n.id] ? "✓ 已入篮" : "＋ 材料篮"}
      </button>
      <details>
        <summary>
          {kind(n)} · 消息 {grade(b.reviews[n.id]?.[0]?.score)} · 信源{" "}
          {grade(b.reviews["机构 " + n.m]?.[0]?.score)}　评价与笔记
        </summary>
        <ReviewBox name={n.id} />
        <ReviewBox name={"机构 " + n.m} />
        <Note id={n.id} />
      </details>
    </div>
  );
}
export function useCatalog() {
  const [live, set] = use<typeof seed>([]);
  useEffect(() => {
    let active = true;
    const load = () =>
      fetch("/api/catalog")
        .then((r) => r.json())
        .then((a) => {
          if (active && Array.isArray(a)) set(a);
        })
        .catch(() => {});
    load();
    const i = setInterval(load, 21600000);
    return () => {
      active = false;
      clearInterval(i);
    };
  }, []);
  const sources = seed.map((s) => {
    const t = live.find((e) => e.m === s.m);
    return {
      ...s,
      checked: t?.rows.length ? t.checked : s.checked,
      online: !!t?.rows.length,
      rows: [
        ...new Map(
          [...s.rows, ...(t?.rows || [])].map((v) => [v.u, v]),
        ).values(),
      ],
    };
  });
  const docs: Paper[] = sources
    .flatMap((s) =>
      s.rows.map((r) => ({
        ...r,
        zh: r.t,
        l: /[一-龥]/.test(r.t)
          ? "中文"
          : /[ء-ي]/.test(r.t)
            ? "阿拉伯语"
            : "英语",
        q: "",
        tp: r.kind,
        ev: "",
        c: "",
        ac: [],
        kp: [],
        im: 0,
        ts: r.d,
      })),
    )
    .sort((a, b) => b.d.localeCompare(a.d));
  return { docs, sources };
}
const cite = (n: Paper, i: string) =>
  i === "APA"
    ? n.m + " (" + (n.d || "n.d.") + "). " + n.t + ". " + n.u
    : i === "Chicago"
      ? n.m + ". “" + n.t + ".” " + (n.d || "n.d.") + ". " + n.u
      : n.m +
        ". " +
        n.t +
        "[EB/OL]. " +
        (n.d || "日期未列") +
        "[" +
        new Date().toISOString().slice(0, 10) +
        "]. " +
        n.u;
function bibliography(rows: Paper[], bib: boolean) {
  const clean = (s: string) => s.replace(/[{}\\\r\n]/g, " ");
  download(
    new Blob([
      rows
        .map((n) =>
          bib
            ? "@misc{" +
              n.id +
              ", author={{" +
              clean(n.m) +
              "}}, title={" +
              clean(n.t) +
              "}, year={" +
              n.d.slice(0, 4) +
              "}, url={" +
              clean(n.u) +
              "}}"
            : "TY  - ELEC\nAU  - " +
              clean(n.m) +
              "\nTI  - " +
              clean(n.t) +
              "\nDA  - " +
              n.d +
              "\nUR  - " +
              n.u +
              "\nER  - ",
        )
        .join("\n\n"),
    ]),
    bib ? "library.bib" : "library.ris",
  );
}
export function Papers({ rows }: { rows: Paper[] }) {
  const [style, S] = use("GB/T 7714"),
    [max, M] = use(12);
  return (
    <section>
      <h3>机构资料 · {rows.length}</h3>
      {!!rows.length && (
        <>
          <select value={style} onChange={(e) => S(e.target.value)}>
            {["GB/T 7714", "APA", "Chicago"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <button onClick={() => bibliography(rows, true)}>BibTeX</button>
          <button onClick={() => bibliography(rows, false)}>RIS</button>
          <p>引文草稿按机构列名，作者及正式出版信息请核对原文。</p>
        </>
      )}
      {rows.slice(0, max).map((n) => (
        <article key={n.id}>
          <div>
            <small>
              {n.d || "日期未列"} · {n.m}　{n.kind}
            </small>
            <h3 dir="auto">
              <a href={n.u} target="_blank" rel="noreferrer">
                {n.t} ↗
              </a>
            </h3>
            {n.pdf && (
              <a href={n.pdf} target="_blank" rel="noreferrer">
                机构 PDF ↗
              </a>
            )}
            <p dir="auto">{n.s}</p>
            <details>
              <summary>引用 · {style}</summary>
              {cite(n, style)}
            </details>
            <Tools n={n} />
          </div>
        </article>
      ))}
      {rows.length > max && (
        <button onClick={() => M(max + 20)}>更多文献</button>
      )}
    </section>
  );
}
export function Research({
  rows,
  label,
  word,
}: {
  rows: Paper[];
  label: string;
  word: Props["word"];
}) {
  const materials = rows.slice(0, 24);
  const { answer, bar } = useAnswer(reportTask(label, materials), {
    label,
    materials,
  });
  if (!rows.length) return null;
  const lines = answer
    ? [
        "阿拉伯世界媒体监测简报",
        label,
        ...heads.flatMap((h, i) => ["一二三四"[i] + "、" + h, answer[i]]),
        "五、资料索引",
        ...materials.flatMap((n, i) => [
          "[" + (i + 1) + "] " + n.m + " " + n.t,
          n.u,
        ]),
      ]
    : [];
  return (
    <section>
      <b>
        {label} · 选取前 {materials.length} 条材料研判
      </b>
      {bar}
      {answer && (
        <>
          <button onClick={() => word(lines)}>导出 Word</button>
          {lines.map((x, i) => (
            <p key={i}>{x}</p>
          ))}
        </>
      )}
    </section>
  );
}
export function synopsis(rows: News[]) {
  const unique = [
    ...new Map(rows.map((n) => [n.zh.replace(/\s/g, ""), n])).values(),
  ];
  const picks = unique
    .filter((n, i) => unique.findIndex((a) => a.m === n.m) === i)
    .slice(0, 4);
  if (!picks.length) return "此时段没有匹配报道。";
  const signals = Object.entries({
    人道压力: /救援|饥荒|难民|援助|伤亡|人道/,
    交火与袭击: /空袭|战斗|击落|袭击|导弹|冲突|交火/,
    海运与能源: /油轮|航运|航道|船只|能源|天然气|石油/,
    谈判与外交: /谈判|停火|协议|斡旋|外交|会谈/,
  })
    .map(([t, re]) => [t, unique.filter((n) => re.test(n.zh)).length] as const)
    .filter(([, c]) => c)
    .sort((a, b) => b[1] - a[1]);
  const shared = [...new Set(picks.flatMap((n) => n.ac))].filter(
    (x) => picks.filter((n) => n.ac.includes(x)).length > 1,
  );
  return (
    rows.length +
    " 篇报道涉及 " +
    new Set(rows.map((n) => n.m)).size +
    " 家媒体。" +
    (signals.length
      ? "按不同标题归纳，报道主要涉及" +
        signals.map(([t, c]) => t + "（" + c + "）").join("、") +
        "，类别可重叠。"
      : "") +
    (shared.length
      ? "多家报道共同提及" + shared.slice(0, 4).join("、") + "。"
      : "") +
    picks
      .map((n) => n.d.slice(5) + " " + n.m + "报道《" + n.zh + "》")
      .join("；") +
    "。" +
    (picks.length === 1
      ? "缺少可对读的另一来源。"
      : "相同说法可能来自同一通稿，独立性待核。")
  );
}
function backup() {
  const data = Object.fromEntries(
    Object.keys(localStorage)
      .filter((k) => k === key || k.startsWith("am-answer:") || k === "stars")
      .map((k) => [k, localStorage.getItem(k)]),
  );
  data[key] ??= JSON.stringify(blank);
  download(
    new Blob([JSON.stringify({ version: 1, data })]),
    "ArabMonitor-" + new Date().toISOString().slice(0, 10) + ".json",
  );
}
async function restore(f: File) {
  try {
    if (f.size > 12000000) throw Error();
    const { version, data } = JSON.parse(await f.text());
    if (
      version !== 1 ||
      (!data[key] && !Object.keys(data).some((k) => k.startsWith("am-answer:")))
    )
      throw Error();
    const old = new Map<string, string | null>();
    for (const [k, v] of Object.entries(data)) {
      if (
        !(k === key || /^am-answer:[a-z0-9-]+$/i.test(k) || k === "stars") ||
        typeof v !== "string"
      )
        throw Error();
      const x = JSON.parse(v);
      if (
        k === key &&
        (!Object.keys(blank).every((t) => x[t] && typeof x[t] === "object") ||
          !Array.isArray(x.maps) ||
          x.maps.some(
            (v: unknown) =>
              typeof v !== "string" ||
              !v.startsWith("?") ||
              !["今日也门局势图", "霍尔木兹海峡形势图"].some((t) =>
                v.endsWith("#" + encodeURIComponent(t)),
              ),
          ))
      )
        throw Error();
      if (
        k.startsWith("am-answer:") &&
        (!Array.isArray(x.answer) || !x.info || x.key !== k)
      )
        throw Error();
      if (k === "stars" && !Array.isArray(x)) throw Error();
      JSON.stringify(x, (p, y) => {
        if (
          ["__proto__", "constructor", "prototype"].includes(p) ||
          (["u", "pdf"].includes(p) && y && !/^https?:\/\//i.test(y))
        )
          throw Error();
        return y;
      });
      old.set(k, localStorage.getItem(k));
    }
    if (!confirm("将覆盖同名本机记录。只恢复本人导出的文件，建议先备份。"))
      return;
    try {
      for (const k of old.keys()) localStorage.setItem(k, data[k]);
    } catch {
      old.forEach((v, k) =>
        v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v),
      );
      throw Error();
    }
    location.reload();
  } catch {
    alert("无法恢复，请核对文件和本机剩余空间。");
  }
}
const cnTopics: Record<string, RegExp> = {
  能源与航运: /石油|油轮|能源|航运|海峡|天然气|港口/,
  经贸与人民币: /贸易|经贸|人民币|投资|银行|出口|关税/,
  一带一路与人员: /一带一路|项目|公民|撤侨|企业|工程/,
  外交与地区认知: /外交|中方|调解|斡旋|大使|北京|访华/,
};
const profiles: Record<string, string> = {
  中国外交部: "中国 · 政府部门，记者会用于核对中方立场",
  联合国新闻: "国际组织 · 联合国新闻部门，注意区分机构通报与各方发言",
  萨那战略研究中心: "也门 · 地区政策研究，注意区分作者评论与实证研究",
  国际危机组织: "国际非政府研究机构 · 冲突预防与政策分析",
  美国能源信息署: "美国 · 能源部统计机构，注意区分预测与实绩",
  "也门萨巴通讯社（亚丁）": "也门 · 政府通讯社，注意与萨那同名机构区分",
  美国白宫: "美国 · 行政部门立场",
  英国外交发展部: "英国 · 旅行建议及风险通告",
  国际海事组织: "联合国专门机构 · 海事安全及航运规则",
};
export function Desk(props: Props & { p: number; go: (p: number) => void }) {
  const { p, items, list, word, go } = props,
    { docs, sources } = useCatalog(),
    b = useBook();
  const [q, Q] = use(""),
    [type, T] = use(""),
    [topic, F] = use(""),
    [org, O] = use("");
  const basket = Object.values(b.basket),
    filter = (n: Paper) =>
      [n.m, n.d, ...n.ac, text(n)]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase().trim());
  const search = (
    <input
      type="search"
      aria-label="研究检索"
      value={q}
      onChange={(e) => Q(e.target.value)}
      placeholder="标题、机构、日期、关键词"
    />
  );
  if (p === 11 || p === 12) return <Situation {...props} docs={docs} />;
  if (p === 13) {
    const rows = docs.filter(
      (n) =>
        filter(n) &&
        (!org || n.m === org) &&
        (!type || (type === "PDF" ? n.pdf : n.kind === type)),
    );
    return (
      <>
        <section>
          {search}
          <select value={org} onChange={(e) => O(e.target.value)}>
            <option value="">全部机构</option>
            {sources.map((s) => (
              <option key={s.m}>{s.m}</option>
            ))}
          </select>
          <select value={type} onChange={(e) => T(e.target.value)}>
            <option value="">全部类型</option>
            {[...new Set(docs.map((n) => n.kind)), "PDF"].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
          <button onClick={() => go(16)}>信源档案</button>
        </section>
        <Research
          rows={rows}
          word={word}
          label={"文献综述 " + org + type + q}
        />
        <Papers rows={rows} />
      </>
    );
  }
  if (p === 16)
    return (
      <section>
        <p>
          最近一次成功读取的时间按本机时区显示。U
          表示缺少评分依据。点击机构展开评价历史，评分不会自动传递给单条消息。
        </p>
        {sources.map((s) => (
          <article key={s.m}>
            <div>
              <a href={s.url} target="_blank" rel="noreferrer">
                {s.m} ↗
              </a>{" "}
              · {s.kind} · {s.rows.length} 条<p>{profiles[s.m]}</p>
              <small>
                {s.online ? "接口数据" : "部署快照"} ·{" "}
                {new Date(s.checked).toLocaleString()}
              </small>
              <ReviewBox name={"机构 " + s.m} />
              <Note id={"机构 " + s.m} />
            </div>
          </article>
        ))}
        <h3>其他媒体与立场记录</h3>
        {search}
        {[...new Set(items.map((n) => n.m))]
          .filter((m) => m.toLowerCase().includes(q.toLowerCase()))
          .map((m) => (
            <details key={m}>
              <summary>
                {m} · {grade(b.reviews["机构 " + m]?.[0]?.score)}
              </summary>
              <ReviewBox name={"机构 " + m} />
              <Note id={"机构 " + m} />
            </details>
          ))}
      </section>
    );
  if (p === 14) {
    const rows = items.filter(
      (n) =>
        filter(n) &&
        china.test(text(n)) &&
        (!type || cnTopics[type].test(text(n))),
    );
    const lit = docs.filter((n) => china.test(text(n)) && filter(n));
    return (
      <>
        <section>
          {search}
          {["", ...Object.keys(cnTopics)].map((t) => (
            <button
              key={t}
              className={type === t ? "on" : ""}
              onClick={() => T(t)}
            >
              {t || "全部涉华"}
            </button>
          ))}
          <p>{synopsis(rows)}</p>
          <small>
            按报道直接提及筛选，相关性不代表已造成实际影响。另见两张局势图中的航运与能源风险。
          </small>
        </section>
        <Research
          rows={[...rows.slice(0, 18), ...lit]}
          label={"对华影响 " + type + q}
          word={word}
        />
        <details>
          <summary>涉华机构资料 · {lit.length}</summary>
          <Papers rows={lit} />
        </details>
        {list(rows)}
      </>
    );
  }
  const groups = new Map<string, News[]>();
  for (const n of items.filter(filter)) {
    const t = n.zh,
      ev = /塔伊兹|塔伊茲/.test(t)
        ? "塔伊兹局势"
        : strait.test(t)
          ? "霍尔木兹海峡"
          : /胡塞/.test(t) && /沙特|吉达|吉赞/.test(t)
            ? "胡塞与沙特"
            : n.ev;
    if (ev) groups.set(ev, [...(groups.get(ev) || []), n]);
  }
  const events = [...groups]
    .filter(([, a]) => a.length >= 2)
    .sort((a, b) => b[1].length - a[1].length);
  const manual = p === 15;
  const name = manual
    ? topic
    : groups.has(topic)
      ? topic
      : events[0]?.[0] || "";
  const ids = b.topics[name] || [];
  const pool = [...items, ...docs, ...basket, ...Object.values(b.copies || {})];
  const rows: Paper[] = manual
    ? name
      ? (ids
          .map((id) => pool.find((n) => n.id === id))
          .filter(Boolean) as Paper[])
      : basket
    : groups.get(name) || [];
  const reports = rows.filter((n) => !n.kind);
  const lit = manual
    ? rows.filter((n) => n.kind)
    : docs.filter((n) =>
        yemen.test(name) || name.includes("胡塞")
          ? yemen.test(text(n))
          : strait.test(name)
            ? strait.test(text(n))
            : !!name && text(n).includes(name),
      );
  function add() {
    const t = prompt("自定义研究专题名称", name || "")?.trim();
    if (!t || t in Object.prototype || t === "__proto__") return;
    edit((x) => {
      x.topics[t] = [
        ...new Set([...(x.topics[t] || []), ...rows.map((n) => n.id)]),
      ];
      rows.forEach((n) => {
        (x.copies ??= {})[n.id] = n;
      });
    });
    if (manual) F(t);
    else go(15);
  }
  return (
    <>
      <section>
        {manual ? (
          <>
            <button onClick={() => F("")}>材料篮 · {basket.length}</button>
            <button onClick={backup}>备份全部本机资料</button>
            <label>
              恢复备份{" "}
              <input
                type="file"
                accept=".json"
                onChange={(e) => {
                  if (e.target.files?.[0]) restore(e.target.files[0]);
                }}
              />
            </label>
            <p>可从新闻和文献页加入材料。专题只记录关联，不改动原文。</p>
            {Object.keys(b.topics).map((t) => (
              <button
                key={t}
                className={name === t ? "on" : ""}
                onClick={() => F(t)}
              >
                {t}
              </button>
            ))}
            <details>
              <summary>收藏地图 · {b.maps.length}</summary>
              {b.maps.map((t) => (
                <p key={t}>
                  <a href={t}>
                    {new URLSearchParams(t.split("#")[0]).get("day")} ·{" "}
                    {decodeURI(t.split("#")[1])}
                  </a>
                  <button
                    onClick={() =>
                      edit((x) => (x.maps = x.maps.filter((v) => v !== t)))
                    }
                  >
                    移除
                  </button>
                </p>
              ))}
            </details>
            <details>
              <summary>笔记索引</summary>
              {Object.entries(b.notes)
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <p key={k}>
                    {pool.find((n) => n.id === k)?.zh || k} · {v}
                  </p>
                ))}
            </details>
          </>
        ) : (
          <>
            {search}
            <select value={name} onChange={(e) => F(e.target.value)}>
              {events.map(([k, a]) => (
                <option value={k} key={k}>
                  {k} · {a.length} 篇
                </option>
              ))}
            </select>
          </>
        )}
        <h2>{name || (manual ? "材料篮" : "无匹配专题")}</h2>
        <p>{synopsis(reports)}</p>
        {!manual && reports.length > 0 && (
          <details open>
            <summary>信源对读与分歧线索</summary>
            <Comparison rows={reports} />
          </details>
        )}
        <button onClick={add}>
          {manual ? "将当前材料加入专题" : "收藏为可编辑专题"}
        </button>
        {manual && name && (
          <>
            <button
              onClick={() =>
                edit(
                  (x) =>
                    (x.topics[name] = [
                      ...new Set([...ids, ...basket.map((n) => n.id)]),
                    ]),
                )
              }
            >
              追加材料篮
            </button>
            <details>
              <summary>管理专题关联</summary>
              {rows.map((n) => (
                <p key={n.id}>
                  {n.zh}
                  <button
                    onClick={() =>
                      edit(
                        (x) => (x.topics[name] = ids.filter((i) => i !== n.id)),
                      )
                    }
                  >
                    解除关联
                  </button>
                </p>
              ))}
            </details>
          </>
        )}
        <Note id={"专题 " + (name || "材料篮")} />
      </section>
      <Research
        label={"研究专题 " + (name || "材料篮")}
        rows={manual ? rows : [...reports.slice(0, 20), ...lit]}
        word={word}
      />
      {lit.length > 0 && <Papers rows={lit} />}
      {manual ? (
        list(reports)
      ) : (
        <>
          {[...new Set(reports.map((n) => n.d))].map((d, i) => (
            <details key={d} open={i === 0}>
              <summary>
                {d} · {reports.filter((n) => n.d === d).length} 篇
              </summary>
              {list(reports.filter((n) => n.d === d))}
            </details>
          ))}
        </>
      )}
    </>
  );
}

function Comparison({ rows }: { rows: News[] }) {
  const first = rows[0];
  const [origin, choose] = use("");
  const urls = [...new Set(rows.map((n) => n.m))];
  const second =
    rows.find((n) => n.m !== first.m && (!origin || n.m === origin)) ||
    rows.find((n) => n.m !== first.m);
  if (!second) return <p>仅收录单家媒体，不足以交叉核验。</p>;
  const facts = (s: string): string[] =>
    s.match(/\d+(?:\.\d+)?(?:人|名|艘|枚|公里|%|美元)/g) || [];
  const a = facts(first.s),
    b = facts(second.s);
  const same = a.filter((n) => b.includes(n)),
    diff = [...a, ...b].filter((n) => !same.includes(n));
  const relay = ["路透社", "法新社", "美联社", "新华社", "萨巴通讯社"].filter(
    (t) => text(first).includes(t) && text(second).includes(t),
  );
  return (
    <>
      <select
        aria-label="对读来源"
        value={second.m}
        onChange={(e) => choose(e.target.value)}
      >
        {urls.slice(1).map((m) => (
          <option key={m}>{m}</option>
        ))}
      </select>
      <div className="grid">
        {[first, second].map((n) => (
          <section key={n.id}>
            <a href={n.u} target="_blank" rel="noreferrer">
              {n.d} · {n.m} ↗
            </a>
            <h3>{n.zh}</h3>
            {n.s}
          </section>
        ))}
      </div>
      <p>
        {relay.length
          ? "两篇都提及" + relay.join("、") + "，可能同源。"
          : "不同发布机构不保证信源独立。"}
        {same.length ? "相同数值 " + same.join("、") + "。" : ""}
        {diff.length
          ? "仅一方提及 " +
            [...new Set(diff)].join("、") +
            "，请核实统计口径和日期。"
          : "没有检出可直接对比的数字差异。"}
      </p>
    </>
  );
}
