import { usePan } from "./Pan";
import { useState as use } from "react";
import geo from "./gulf.json";
import {
  edit,
  Note,
  useBook,
  download,
  Research,
  synopsis,
  yemen,
  strait,
  text,
  Papers,
  type Paper,
  type Props,
} from "./Desk";
import type { News } from "./main";
type Point = [string, string, string, number, number, RegExp, string?];
const places: Point[] = [
  ["萨那", "صنعاء", "Sanaa", 44.21, 15.35, /萨那|صنعاء|sana.a/i],
  ["亚丁", "عدن", "Aden", 45.03, 12.79, /亚丁(?!湾)|عدن|\bAden\b/i],
  ["塔伊兹", "تعز", "Taiz", 44.02, 13.58, /塔伊兹|تعز|Taiz/i],
  [
    "荷台达",
    "الحديدة",
    "Hodeidah",
    42.95,
    14.8,
    /荷台达|荷台德|الحديدة|Hodeida/i,
  ],
  ["马里卜", "مأرب", "Marib", 45.32, 15.46, /马里卜|马里布|مأرب|Marib/i],
  ["萨达", "صعدة", "Saada", 43.76, 16.94, /萨达省|صعدة|Saada/i],
  ["穆卡拉", "المكلا", "Mukalla", 49.13, 14.54, /穆卡拉|المكلا|Mukalla/i],
  [
    "曼德海峡",
    "باب المندب",
    "Bab al-Mandab",
    43.36,
    12.58,
    /曼德海峡|باب المندب|Mandab/i,
  ],
  ["吉赞", "جازان", "Jizan", 42.55, 16.89, /吉赞|吉赞省|جازان|Jizan/i],
  ["吉达", "جدة", "Jeddah", 39.18, 21.49, /吉达|جدة|Jeddah/i],
  [
    "亚丁湾",
    "خليج عدن",
    "Gulf of Aden",
    48,
    12.2,
    /亚丁湾|خليج عدن|Gulf of Aden/i,
  ],
  ["哈德拉毛", "حضرموت", "Hadramawt", 49, 16.6, /哈德拉毛|حضرموت|Hadram/i],
  [
    "霍尔木兹海峡",
    "مضيق هرمز",
    "Strait of Hormuz",
    56.47,
    26.56,
    /霍尔木兹|霍木兹|هرمز|Hormuz/i,
    "تنگه هرمز",
  ],
  [
    "阿巴斯港",
    "بندر عباس",
    "Bandar Abbas",
    56.27,
    27.19,
    /阿巴斯港|بندر عباس|Bandar Abbas/i,
    "بندرعباس",
  ],
  ["格什姆岛", "قشم", "Qeshm", 55.79, 26.83, /格什姆|盖什姆|قشم|Qeshm/i],
  [
    "富查伊拉",
    "الفجيرة",
    "Fujairah",
    56.34,
    25.13,
    /富查伊拉|富吉拉|الفجيرة|Fujairah/i,
  ],
  ["迪拜", "دبي", "Dubai", 55.27, 25.2, /迪拜|دبي|Dubai/i],
  [
    "阿布扎比",
    "أبوظبي",
    "Abu Dhabi",
    54.38,
    24.45,
    /阿布扎比|أبوظبي|Abu Dhabi/i,
  ],
  ["马斯喀特", "مسقط", "Muscat", 58.4, 23.59, /马斯喀特|مسقط|Muscat/i],
  [
    "阿曼湾",
    "خليج عمان",
    "Gulf of Oman",
    58.12,
    25.35,
    /阿曼湾|خليج عمان|Gulf of Oman/i,
  ],
  ["穆桑代姆", "مسندم", "Musandam", 56.27, 26.05, /穆桑代姆|مسندم|Musandam/i],
  ["多哈", "الدوحة", "Doha", 51.53, 25.29, /多哈|الدوحة|Doha/i],
  ["巴林", "البحرين", "Bahrain", 50.55, 26.13, /巴林|البحرين|Bahrain/i],
  ["科威特", "الكويت", "Kuwait", 47.98, 29.37, /科威特|الكويت|Kuwait/i],
  ["布什尔", "بوشهر", "Bushehr", 50.84, 28.92, /布什尔|بوشهر|Bushehr/i],
  [
    "波斯湾",
    "الخليج",
    "Persian Gulf",
    52,
    27.5,
    /波斯湾|Persian Gulf/i,
    "خلیج فارس",
  ],
  ["巴士拉", "البصرة", "Basra", 47.78, 30.5, /巴士拉|البصرة|Basra/i],
];
const themes: Record<string, RegExp> = {
  全部: /./,
  安全: /袭击|空袭|战斗|发射|击落|交火|军事|武装|封锁|爆炸|拦截|导弹|冲突|水雷|触雷/,
  政治外交: /谈判|总统|政府|外交|斡旋|协议|呼吁|会谈|停火|声明/,
  人道: /伤亡|援助|医院|人道|粮食|难民|儿童|医疗|饥|营养|孕妇|救援|平民/,
  航运能源: /运输|航运|航道|船|油|港|航线|通行|能源|天然气|通航/,
};
const shift = (day: string, n: number) =>
  new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10);
const view = [
  [38, 22.8, 19.6],
  [53.7, 28.15, 6.45],
  [45, 32, 17],
  [36, 32, 38],
];
const title = ["今日也门局势图", "霍尔木兹海峡形势图"];
const langs = ["中阿", "中文", "العربية", "English", "当地地名"];
const base = "https://sanaacenter.org/publications/";
const evidence = [
  [
    "2026-09-14",
    "萨那 · 胡塞当局长期控制（历史背景）",
    "perspectives-and-analyses/28301",
  ],
  [
    "2026-09-15",
    "西海岸 · 胡塞武装夺取摩卡等地的报道",
    "perspectives-and-analyses/28317",
  ],
  [
    "2026-10-02",
    "塔伊兹 · 政府方守城，周边交战",
    "perspectives-and-analyses/28435",
  ],
  ["2026-10-14", "历史行动方向 · 胡塞武装向塔伊兹方向推进", "28522"],
  [
    "2026-12-10",
    "亚丁 · 政府所属央行所在地，非全省控制证明",
    "perspectives-and-analyses/28910",
  ],
];
const palette = ["#496894", "#9a5629", "#227960", "#815295"];
function Chart({
  day,
  rows,
  mode,
  lang,
  focus,
  select,
  history,
  main,
}: {
  day: string;
  rows: News[];
  mode: number;
  lang: number;
  focus: string;
  select: (p: string) => void;
  history: boolean;
  main: string;
}) {
  const [x, y, w] = view[mode],
    scale = 960 / w,
    sy = scale * 1.08;
  const points = places
    .map((p) => ({
      p,
      x: (p[3] - x) * scale,
      y: (y - p[4]) * sy,
      number: rows.filter((n) => p[5].test(n.zh + " " + n.t)).length,
    }))
    .filter((a) => a.x > 0 && a.x < 960 && a.y > 54 && a.y < 585);
  const labels: number[][] = [];
  return (
    <svg
      viewBox="0 0 960 708"
      xmlns="http://www.w3.org/2000/svg"
      role="group"
      aria-label={main + day}
      style={{ width: "100%", display: "block", fontFamily: "sans-serif" }}
    >
      <rect width="960" height="708" fill="#d2e6ee" />
      <g data-plane="">
        <g
          transform={
            "scale(" + scale + " " + sy + ") translate(" + -x + " " + y + ")"
          }
        >
          {geo[0].map(([k, d]) => (
            <path
              key={k}
              d={d}
              fill={k === "Yemen" ? "#f6efdb" : "#f0eee7"}
              stroke="#93a5ad"
              strokeWidth={1 / scale}
            />
          ))}
          {mode === 0 &&
            geo[1].map(([k, d], i) => (
              <path
                key={i}
                d={d}
                fill="transparent"
                stroke="#acafa3"
                strokeWidth={0.85 / scale}
              >
                <title>{k}</title>
              </path>
            ))}
          {history && mode === 0 && (
            <>
              {[
                [44.21, 15.35, 0.5, 1],
                [43.25, 13.4, 0.36, 1],
                [44.02, 13.58, 0.32, 2],
                [45.03, 12.79, 0.23, 0],
              ].map(
                ([a, b, r, i], j) =>
                  day >= evidence[j === 3 ? 4 : j][0] && (
                    <circle
                      key={a}
                      cx={a}
                      cy={-b}
                      r={r}
                      fill={palette[i]}
                      fillOpacity=".34"
                      stroke={palette[i]}
                      strokeDasharray=".08 .05"
                      strokeWidth=".025"
                    />
                  ),
              )}
              {day >= "2026-10-14" && (
                <path
                  d="M43.24 -13.47L43.8 -13.56l-.14 -.07m.14 .07l-.1 .12"
                  fill="none"
                  stroke="#994a2e"
                  strokeWidth=".05"
                />
              )}
            </>
          )}
        </g>
        {(
          [
            [42, 18.94, "沙特阿拉伯", "السعودية", "Saudi Arabia"],
            [51, 15.6, "也门", "اليمن", "Yemen"],
            [57.85, 27.48, "伊朗", "إيران", "Iran", "ایران"],
            [54.92, 24.67, "阿联酋", "الإمارات", "UAE"],
            [56.9, 23, "阿曼", "عمان", "Oman"],
            [40, 16, "红海", "البحر الأحمر", "Red Sea"],
            [53, 12, "阿拉伯海", "بحر العرب", "Arabian Sea"],
          ] as [number, number, string, string, string, string?][]
        ).map(([a, b, c, d, e, f]) => (
          <text
            key={c}
            x={(a - x) * scale}
            y={(y - b) * sy}
            fill="#647c88"
            fontSize="21"
            textAnchor="middle"
          >
            {[c + " " + d, c, d, e, f || d][lang]}
          </text>
        ))}
        {points
          .sort((a, b) => b.number - a.number)
          .map(({ p, x: a, y: b, number }, i) => {
            if (!number && (mode === 3 || mode === 2) && i >= 10) return null;
            const slots: number[][] = [];
            for (let x = 82; x <= 888; x += 20)
              for (let y = 80; y <= 568; y += 22) {
                if (
                  labels.some(
                    ([m, n]) => Math.abs(x - m) < 155 && Math.abs(y - n) < 43,
                  )
                )
                  continue;
                if (
                  points.some(
                    (o) => Math.abs(x - o.x) < 84 && Math.abs(y - o.y) < 31,
                  )
                )
                  continue;
                slots.push([x, y]);
              }
            const dist = ([x, y]: number[]) => Math.hypot(a - x, b - y);
            const [tx, ty] = slots.sort((u, v) => dist(u) - dist(v))[0] || [
              a,
              b,
            ];
            labels.push([tx, ty]);
            const color =
              focus === p[0] ? "#8b2434" : number ? "#b34827" : "#546d7b";
            return (
              <g
                key={p[0]}
                data-anchor={a + " " + b}
                tabIndex={0}
                role="button"
                aria-label={p[0] + " " + number + " 篇"}
                style={{ cursor: "pointer" }}
                onClick={() => select(p[0])}
                onKeyDown={(e) => {
                  if (e.key === "Enter") select(p[0]);
                }}
              >
                <path
                  d={"M" + a + " " + b + "L" + tx + " " + ty}
                  stroke={color}
                  fill="none"
                />
                <circle
                  cx={a}
                  cy={b}
                  r={number ? 8 : 4}
                  fill={color}
                  stroke="white"
                  strokeWidth={2}
                />
                <rect
                  x={tx - 74}
                  y={ty - 19}
                  rx={4}
                  width="148"
                  height="40"
                  fill={number ? color : "#fff"}
                  fillOpacity=".94"
                />
                <text
                  x={tx}
                  y={ty + (lang ? 5 : -2)}
                  fontSize="15"
                  fontWeight="bold"
                  fill={number ? "#fff" : color}
                  textAnchor="middle"
                >
                  {[p[0], p[0], p[1], p[2], p[6] || p[1]][lang]} {number || ""}
                </text>
                {!lang && (
                  <text
                    x={tx}
                    y={ty + 15}
                    fontSize="14"
                    fill={number ? "#fff" : color}
                    textAnchor="middle"
                  >
                    {p[1]}
                  </text>
                )}
              </g>
            );
          })}
      </g>
      <rect width="960" height="52" fill="#152f48" />
      <text x="22" y="34" fill="white" fontSize="22">
        {main}　 /　{day}　·　{rows.length} 篇
      </text>
      <rect y="591" width="960" height="117" fill="#f8fafb" />
      {[
        "● 橙色数字为标题提及次数，位置为地名示意，非精确事发点。灰标为地理参照。",
        mode === 0 && history
          ? "历史参考 2026.09–12　棕圈 胡塞方　绿圈 政府方　蓝圈 政府机构　箭头 10 月报道方向"
          : "沿岸行政边界不代表海上实控或通航状态。",
        mode === 0
          ? "虚线圈不划定控制边界。来源：萨那战略研究中心，报告 28301 / 28317 / 28435 / 28522 / 28910"
          : "海上位置未经实时核验，本图不用于航行。",
        "底图 Natural Earth 1:10m　｜　新闻索引 Arab Monitor　｜　按报道日期统计",
      ].map((t, i) => (
        <text x="18" key={i} y={617 + i * 25} fontSize="16" fill="#203e53">
          {t}
        </text>
      ))}
    </svg>
  );
}
async function render(el: HTMLDivElement, wide: boolean) {
  const svgs = Array.from(el.querySelectorAll("svg")),
    c = document.createElement("canvas");
  c.width = wide ? 3200 : 2400 * svgs.length;
  c.height = wide ? 1800 : 1770;
  const g = c.getContext("2d")!;
  g.fillStyle = "#f8fafb";
  g.fillRect(0, 0, c.width, c.height);
  const w = Math.min(c.width / svgs.length, (c.height * 960) / 708),
    h = (w * 708) / 960;
  for (const [i, svg] of svgs.entries()) {
    const node = svg.cloneNode(true) as SVGSVGElement;
    node.style.width = "960px";
    node.style.height = "708px";
    node.setAttribute("width", "960");
    node.setAttribute("height", "708");
    const img = new Image();
    img.src =
      "data:image/svg+xml;charset=utf-8," +
      encodeURIComponent(new XMLSerializer().serializeToString(node));
    await img.decode();
    g.drawImage(
      img,
      (c.width - w * svgs.length) / 2 + w * i,
      (c.height - h) / 2,
      w,
      h,
    );
  }
  return c;
}
export function Situation({
  p,
  items,
  docs,
  list,
  word,
  go,
}: Props & { docs: Paper[]; p: number; go: (p: number) => void }) {
  const isY = p === 11,
    main = title[p - 11],
    params = new URLSearchParams(location.search);
  const end = items[0].d,
    min = shift(end, -29);
  const valid = (s: string | null) =>
    s && s >= min && s <= end && /^\d{4}-\d\d-\d\d$/.test(s) ? s : "";
  const [chosen, D] = use(params.get("day") || ""),
    day = valid(chosen) || end;
  const [other, O] = use(valid(params.get("vs"))),
    [mode, M] = use(
      isY
        ? 0
        : [1, 2, 3].includes(Number(params.get("scale")))
          ? Number(params.get("scale"))
          : 1,
    );
  const [lang, L] = use(
      langs.indexOf(params.get("lang") || "") < 0
        ? 0
        : langs.indexOf(params.get("lang")!),
    ),
    [focus, F] = use(""),
    [layer, T] = use(
      Object.hasOwn(themes, params.get("layer") || "")
        ? params.get("layer")!
        : "全部",
    ),
    [history, H] = use(params.get("history") !== "0"),
    [err, E] = use("");
  const [joint, J] = use(params.get("joint") === "1");
  const { root: board, controls } = usePan(960, 52, 591, mode);
  const b = useBook();
  const match = (n: Paper) =>
    ((joint || isY) &&
      (yemen.test(text(n)) || n.c === "也门" || n.m === "萨那战略研究中心")) ||
    ((joint || !isY) && strait.test(text(n)));
  const pool = items.filter(
    (n) =>
      n.d >= min && match(n) && (themes[layer] || themes["全部"]).test(text(n)),
  );
  const at = (d: string) => pool.filter((n) => n.d === d);
  const current = at(day),
    previous = at(other || shift(day, -1)),
    ref = places.find((t) => t[0] === focus);
  const filtered = pool.filter((n) => !ref || ref[5].test(n.zh + " " + n.t));
  const lit = docs.filter((n) => match(n) && (!n.d || n.d <= day));
  const stamp = (joint ? "两地联合观察" : main) + " " + day + " " + layer;
  const href =
    "?" +
    new URLSearchParams({
      day,
      vs: other,
      scale: String(mode),
      layer,
      joint: joint ? "1" : "0",
      lang: langs[lang],
      history: history ? "1" : "0",
    }) +
    "#" +
    encodeURIComponent(main);
  const saved = b.maps.includes(href);

  const dates = [day, ...(other && other !== day ? [other] : [])];
  async function exportMap(type: string) {
    E("");
    try {
      const c = await render(board.current!, type === "wide");
      if (type !== "word") {
        c.toBlob((blob) => blob && download(blob, stamp + ".png"));
        return;
      }
      const { Document, Paragraph, ImageRun, Packer } = await import("docx");
      const section = (s: string) =>
        new Paragraph({ text: s, spacing: { after: 160 } });
      const lines = [
        synopsis(current),
        ...(other ? [other + " 对照", synopsis(previous)] : []),
        ...evidence
          .filter((e) => isY && day >= e[0])
          .map((e) => e[0] + " " + e[1] + " " + base + e[2]),
        ...[...current, ...(other ? previous : [])].map(
          (n) => n.d + " " + n.m + " " + n.zh + " " + n.u,
        ),
      ];
      const img = new ImageRun({
        type: "png",
        data: c.toDataURL().split(",")[1],
        transformation: {
          width: 590,
          height: Math.round((590 * c.height) / c.width),
        },
      });
      download(
        await Packer.toBlob(
          new Document({
            sections: [
              {
                children: [
                  section(stamp),
                  new Paragraph({ children: [img] }),
                  ...lines.map(section),
                ],
              },
            ],
          }),
        ),
        stamp + ".docx",
      );
    } catch {
      E("导出失败，请尝试浏览器打印或缩小地图范围。");
    }
  }
  function pdf() {
    document.body.classList.add("mapPrint");
    window.addEventListener(
      "afterprint",
      () => document.body.classList.remove("mapPrint"),
      { once: true },
    );
    window.print();
  }
  return (
    <div className="situation">
      <section className="controls">
        {chosen && !valid(chosen) && (
          <p>收藏日期超出当前可查范围，显示最新资料。</p>
        )}
        <small>
          按库内报道日期 · 最近 30 天　最新 {end}　
          {day !== new Date().toISOString().slice(0, 10)
            ? "当前查看历史资料"
            : ""}
        </small>
        <br />
        <button disabled={day <= min} onClick={() => D(shift(day, -1))}>
          前一天
        </button>
        <input
          aria-label="地图日期"
          type="date"
          min={min}
          max={end}
          value={day}
          onChange={(e) => D(valid(e.target.value))}
        />
        <button disabled={day >= end} onClick={() => D(shift(day, 1))}>
          后一天
        </button>
        <button onClick={() => D("")}>最新</button>
        <select
          aria-label="有报道的日期"
          value={current.length ? day : ""}
          onChange={(e) => D(e.target.value)}
        >
          <option value="">有报道的日期</option>
          {[...new Set(pool.map((n) => n.d))]
            .sort()
            .reverse()
            .map((d) => (
              <option key={d} value={d}>
                {d} · {at(d).length} 篇
              </option>
            ))}
        </select>
        <button
          onClick={() => O(other ? "" : shift(day, day === min ? 1 : -1))}
        >
          {other ? "退出对比" : "双日对比"}
        </button>
        {other && (
          <input
            aria-label="对比日期"
            type="date"
            min={min}
            max={end}
            value={other}
            onChange={(e) => O(valid(e.target.value))}
          />
        )}
        <button onClick={() => location.reload()}>刷新资料</button>
        <div>
          {Object.keys(themes).map((t) => (
            <button
              key={t}
              className={layer === t ? "on" : ""}
              onClick={() => {
                T(t);
                F("");
              }}
            >
              {t}
            </button>
          ))}
          <select
            aria-label="地名语言"
            value={lang}
            onChange={(e) => L(+e.target.value)}
          >
            {langs.map((l, i) => (
              <option value={i} key={l}>
                {l}
              </option>
            ))}
          </select>
          {isY ? (
            <label>
              <input
                type="checkbox"
                checked={history}
                onChange={() => H(!history)}
              />
              历史势力示意
            </label>
          ) : (
            <select
              aria-label="地图尺度"
              value={mode}
              onChange={(e) => M(+e.target.value)}
            >
              {["海峡", "海湾", "区域"].map((s, i) => (
                <option key={s} value={i + 1}>
                  {s}
                </option>
              ))}
            </select>
          )}
        </div>
      </section>
      {controls}
      <div className="mapBoard" ref={board}>
        {dates.map((d) => (
          <div key={d}>
            <Chart
              day={d}
              rows={at(d)}
              main={(joint ? "联合资料" : main) + " · " + layer}
              mode={mode}
              lang={lang}
              focus={focus}
              history={history}
              select={(s) => {
                F(s);

                document
                  .getElementById("place")
                  ?.scrollIntoView({ behavior: "smooth" });
              }}
            />
          </div>
        ))}
      </div>
      <div className="mapActions">
        <button
          onClick={() =>
            edit(
              (x) =>
                (x.maps = saved
                  ? x.maps.filter((t) => t !== href)
                  : [href, ...x.maps]),
            )
          }
        >
          {saved ? "取消收藏" : "收藏地图"}
        </button>
        <button onClick={() => exportMap("png")}>高清 PNG</button>
        <button onClick={() => exportMap("wide")}>16:9 汇报图</button>
        <button onClick={pdf}>横版 PDF</button>
        <button onClick={() => exportMap("word")}>含图 Word</button>
        {err && <p role="alert">{err}</p>}
      </div>
      <section>
        <h2>态势摘要 · {day}</h2>
        <p>{synopsis(current)}</p>
        {!current.length && pool.length > 0 && (
          <button onClick={() => D(pool[0].d)}>
            查看最近报道 · {pool[0].d}
          </button>
        )}
        <div>
          {places
            .filter((t) => current.some((n) => t[5].test(n.zh + " " + n.t)))
            .map((t) => (
              <button key={t[0]} onClick={() => F(t[0])}>
                {t[0]}　
                {current.filter((n) => t[5].test(n.zh + " " + n.t)).length} 篇
              </button>
            ))}
        </div>
        <p>
          {other || shift(day, -1)} 对照日有 {previous.length} 篇。
          {previous.length && current.length
            ? "报道量变化 " +
              (current.length - previous.length) +
              " 篇，不能据此衡量战况。"
            : "资料不足，无法判断变化。"}
        </p>
        {other && <p>{synopsis(previous)}</p>}
        <details open={isY && history}>
          <summary>控制范围、势力与证据边界</summary>
          <h3>近期相关说法 · 待核实</h3>
          {pool
            .filter(
              (n) =>
                n.d <= day &&
                n.d >= shift(day, -6) &&
                /控制|封锁|通航|恢复通行|夺取|攻入|推进|围困|突破/.test(n.s),
            )
            .slice(0, 5)
            .map((n) => (
              <p key={n.id}>
                {n.d}　
                <a href={n.u} target="_blank" rel="noreferrer">
                  {n.m} ↗
                </a>
                　{n.s}
              </p>
            ))}

          {isY ? (
            <>
              <p>
                未获得覆盖当日各省的可靠实控边界。以下为萨那战略研究中心的历史资料，不能外推到当前。南方过渡委员会等地方组织未单独划界。
              </p>
              {evidence
                .filter((e) => e[0] <= day)
                .map((e) => (
                  <div key={e[2]}>
                    <a href={base + e[2]} target="_blank" rel="noreferrer">
                      {e[0]}　{e[1]} ↗
                    </a>
                  </div>
                ))}
            </>
          ) : (
            <p>
              航道、领海与实际拦截范围是不同概念。暂未获得可核验的每日实控线与行动路径。
              <a
                href="https://www.eia.gov/international/analysis/special-topics/World_Oil_Transit_Chokepoints"
                target="_blank"
                rel="noreferrer"
              >
                美国能源信息署海峡研究 ↗
              </a>
            </p>
          )}
          <small>
            地名依据标题匹配，一篇可关联多地。未定位的报道仍列在下方。底图为
            Natural Earth 历史行政资料。
          </small>
        </details>
        <p>
          对华观察　
          {isY
            ? "若红海航运受扰，需核查中资货主的绕航时间与保险条款。"
            : "若海峡通行受限，需对照中国进口来源、交付时点及替代供应，不能仅凭单船报道推定全面中断。"}
        </p>
        <details>
          <summary>本日地图核验与修订备注 · 仅本机</summary>
          <p>请注明范围、政治主体、依据及日期。个人备注不覆盖发布资料。</p>
          <Note id={main + day + (focus ? " · " + focus : "")} />
        </details>
        <button onClick={() => go(14)}>对华影响专题</button>
        <button onClick={() => go(16)}>查看信源</button>
      </section>
      <div id="place">
        <h2>
          {focus || "全部地点"} · 报道索引　
          {focus && <button onClick={() => F("")}>清除地点</button>}
        </h2>
        {dates.map((d) => (
          <div key={d}>
            <h3>{d}</h3>
            {list(filtered.filter((n) => n.d === d))}
          </div>
        ))}
        {focus && (
          <details open>
            <summary>近 30 天其他相关报道</summary>
            {list(filtered.filter((n) => !dates.includes(n.d)))}
          </details>
        )}
      </div>
      <button
        className={joint ? "on" : ""}
        onClick={() => {
          J(!joint);
          F("");
        }}
      >
        {joint ? "返回单一专题" : "联合分析也门与霍尔木兹"}
      </button>
      <Research
        rows={[
          ...current.slice(0, 12),
          ...previous.slice(0, 6),
          ...lit.slice(0, 6),
        ]}
        word={word}
        label={
          (joint ? "也门与霍尔木兹联合分析" : stamp) +
          " 对照 " +
          (other || shift(day, -1))
        }
      />
      <details>
        <summary>相关文献和机构通报 · {lit.length}</summary>
        <Papers rows={lit} />
      </details>
    </div>
  );
}
