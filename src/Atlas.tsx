import { usePan } from "./Pan";
import { useState, type ReactNode } from "react";
import type { News } from "./main";
import borders from "./borders.json";
// Natural Earth 1:50m, clipped to 19°W–79°E, 3°S–47°N. Labels offset at narrow coastlines.
const groups: Record<string, string> = {
  北非: "MRT毛里塔尼亚 SAH西撒哈拉 MAR摩洛哥 DZA阿尔及利亚 TUN突尼斯 LBY利比亚 EGY埃及 SDN苏丹",
  东地中海与两河:
    "CYP塞浦路斯 SYR叙利亚 LBN黎巴嫩 ISR以色列 PSX巴勒斯坦 JOR约旦 IRQ伊拉克",
  阿拉伯半岛:
    "SAU沙特阿拉伯 YEM也门 OMN阿曼 ARE阿联酋 QAT卡塔尔 BHR巴林 KWT科威特",
  安纳托利亚与伊朗: "TUR土耳其 IRN伊朗 ARM亚美尼亚 GEO格鲁吉亚 AZE阿塞拜疆",
  红海与非洲之角: "ERI厄立特里亚 DJI吉布提 SOM索马里 ETH埃塞俄比亚 SDS南苏丹",
  中东东缘: "AFG阿富汗 PAK巴基斯坦",
};
const countries = Object.entries(groups).flatMap(([region, words]) =>
  words
    .split(" ")
    .map((w) => ({ id: w.slice(0, 3), name: w.slice(3), region })),
);
const labels: Record<string, number[]> = {
  MAR: [122, 161],
  MRT: [90, 301],
  DZA: [215, 205],
  TUN: [284, 144],
  LBY: [365, 219],
  EGY: [482, 223],
  SDN: [492, 341],
  TUR: [531, 90],
  SYR: [581, 138],
  IRQ: [628, 157],
  SAU: [632, 273],
  IRN: [735, 157],
  YEM: [658, 343],
  OMN: [758, 291],
  ARE: [740, 248],
  ETH: [576, 428],
  SOM: [661, 468],
  AFG: [849, 141],
  PAK: [874, 207],
  SDS: [497, 448],
  GEO: [622, 47],
  AZE: [673, 73],
  SAH: [54, 248],
};
const shades = [
  "#adbcc5",
  "#aedbd3",
  "#67bcaf",
  "#318a95",
  "#246288",
  "#183858",
];
const warm = ["#adbcc5", "#fadeaf", "#edb26d", "#dd7849", "#b44837", "#802e39"];
const bucket = (c: number) =>
  c === 0 ? 0 : c < 5 ? 1 : c < 15 ? 2 : c < 35 ? 3 : c < 75 ? 4 : 5;
function rank(a: string[]) {
  const m = new Map<string, number>();
  for (const v of a) if (v) m.set(v, (m.get(v) || 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1]);
}
export function Atlas({
  items,
  list,
}: {
  items: News[];
  list: (a: News[]) => ReactNode;
}) {
  const { root, controls } = usePan(980, 0, 550);
  const [region, R] = useState(""),
    [country, C] = useState(""),
    [topic, T] = useState(""),
    [days, W] = useState(7),
    [conflict, F] = useState(false),
    [date, D] = useState(""),
    [end, E] = useState(items[0].d);
  function select(region = "", country = "") {
    R(region);
    C(country);
    T("");
    D("");
  }
  const start = days
    ? new Date(Date.parse(end + "T00:00:00Z") - 86400000 * (days - 1))
        .toISOString()
        .slice(0, 10)
    : "";
  const all = items.filter(
    (n) => n.d >= start && n.d <= end && (!conflict || n.tp === "区域冲突"),
  );
  const counts = new Map(rank(all.map((n) => n.c)));
  const names = new Set(
    countries.filter((k) => !region || region === k.region).map((k) => k.name),
  );
  const subset = all.filter((n) =>
    country ? n.c === country : names.has(n.c),
  );
  const tags = rank(subset.map((n) => n.ev))
    .slice(0, 10)
    .map(([v, c]) => ["事件·" + v, c] as const);
  const themes = rank(subset.map((n) => n.tp)).map(
    ([v, c]) => ["主题·" + v, c] as const,
  );
  const hits = subset.filter(
    (n) =>
      !topic || (topic.startsWith("事件") ? n.ev : n.tp) === topic.slice(3),
  );
  const dates = [...new Set(hits.map((n) => n.d))].sort().reverse();
  const palette = conflict ? warm : shades;
  const unmapped = all.filter(
    (n) => !countries.some((c) => c.name === n.c),
  ).length;
  return (
    <>
      <section className="atlas">
        <div className="mapHead">
          <h3>
            西亚北非及周边　<small>截至 {end}</small>
          </h3>
          <div>
            {["全部报道", "冲突类报道"].map((v, i) => (
              <button
                key={v}
                className={Number(conflict) === i ? "on" : ""}
                onClick={() => {
                  F(!!i);
                  select(region, country);
                }}
              >
                {v}
              </button>
            ))}
            <select
              aria-label="地图时间窗口"
              value={days}
              onChange={(e) => {
                W(+e.target.value);
                select(region, country);
              }}
            >
              {[1, 7, 30, 0].map((v) => (
                <option key={v} value={v}>
                  {v ? "近 " + v + " 天" : "全部历史"}
                </option>
              ))}
            </select>
            <select
              aria-label="地图截止日期"
              value={end}
              onChange={(e) => {
                E(e.target.value);
                select(region, country);
              }}
            >
              {[...new Set(items.map((n) => n.d))]
                .sort()
                .reverse()
                .map((d) => (
                  <option key={d}>{d}</option>
                ))}
            </select>
          </div>
        </div>
        {controls}
        <div ref={root} className="geo">
          <svg viewBox="0 0 980 550" aria-label="国家报道数量分布">
            <g data-plane="">
              {Object.entries(borders)
                .filter(
                  ([k]) => !countries.some((c) => c.id === k) && k !== "SOL",
                )
                .map(([id, d]) => (
                  <path key={id} d={d} fill="#d7e0e4" />
                ))}
              {countries.map(({ id, name, region: r }) => {
                const num = counts.get(name) || 0;
                const label = labels[id];
                return (
                  <g
                    key={id}
                    role="button"
                    aria-label={name + " " + num + "篇"}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") select(r, name);
                    }}
                    onClick={() => select(r, name)}
                    opacity={region && r !== region ? 0.45 : 1}
                  >
                    <title>
                      {name} · {num} 篇
                    </title>
                    <path
                      d={
                        borders[id as keyof typeof borders] +
                        (id === "SOM" ? borders.SOL : "")
                      }
                      fill={palette[bucket(num)]}
                      className={country === name ? "picked" : ""}
                    />
                    {label && (
                      <text
                        x={label[0]}
                        y={label[1]}
                        textAnchor="middle"
                        fill={bucket(num) > 2 ? "white" : "#132f45"}
                      >
                        {name}
                        <tspan x={label[0]} dy="15">
                          {num}
                        </tspan>
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          </svg>
        </div>
        <div className="legend">
          {["0", "1–4", "5–14", "15–34", "35–74", "75+"].map((x, i) => (
            <span key={x}>
              <i style={{ background: palette[i] }} />
              {x}
            </span>
          ))}{" "}
          篇
        </div>
        <small>
          按原库主国家标签统计。冲突类仅计“区域冲突”报道，不能据此判断伤亡或实际战况。未定位或区外{" "}
          {unmapped} 篇未着色。底图 Natural Earth，边界仅供定位。
        </small>
      </section>
      <section>
        <button className={!region ? "on" : ""} onClick={() => select()}>
          全区
        </button>
        {Object.keys(groups).map((k) => (
          <button
            className={region === k ? "on" : ""}
            key={k}
            onClick={() => select(k)}
          >
            {k}
          </button>
        ))}
        <hr />
        {countries
          .filter((k) => names.has(k.name))
          .map((k) => (
            <button
              key={k.id}
              onClick={() => select(k.region, k.name)}
              className={country === k.name ? "on" : ""}
            >
              {k.name} · {counts.get(k.name) || 0}
            </button>
          ))}
      </section>
      <section>
        <h3>
          {country || region || "全区"} · 热点主题　{scopeCount(subset)}
        </h3>
        {!subset.length ? (
          <p>当前范围没有标注到该地的报道，可选择更长时间窗口。</p>
        ) : (
          <>
            <button
              onClick={() => {
                T("");
                D("");
              }}
              className={!topic ? "on" : ""}
            >
              全部
            </button>
            {[...tags, ...themes].map(([v, c]) => (
              <button
                className={topic === v ? "on" : ""}
                key={v}
                onClick={() => {
                  T(v);
                  D("");
                  requestAnimationFrame(() =>
                    document
                      .getElementById("timeline")
                      ?.scrollIntoView({ block: "start" }),
                  );
                }}
              >
                {v} · {c}
              </button>
            ))}
          </>
        )}
      </section>
      <div id="timeline">
        <h2>
          {country || region || "全区"}　{topic || "报道时间线"} · {hits.length}{" "}
          篇
        </h2>
        {dates.length > 0 && (
          <select
            aria-label="按日期阅读"
            value={date}
            onChange={(e) => D(e.target.value)}
          >
            <option value="">所有日期</option>
            {dates.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        )}
        {dates
          .filter((d) => !date || date === d)
          .map((d, i) => (
            <details key={d} open={i === 0}>
              <summary>
                {d}　{hits.filter((x) => x.d === d).length} 篇
              </summary>
              {list(hits.filter((n) => n.d === d))}
            </details>
          ))}
      </div>
    </>
  );
}
function scopeCount(a: News[]) {
  return a.length + " 篇 / " + new Set(a.map((n) => n.m)).size + " 家媒体";
}
