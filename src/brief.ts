import type { News } from "./main";
const text = (n: News) => n.zh + " " + n.s;
const opinion = (n: News) =>
  /评论|社论|专栏|观点|分析[:：]|Opinion|Editorial|Tribune/i.test(
    n.zh + " " + n.t,
  );
const domain = (n: News) => {
  try {
    const u = new URL(n.u);
    return /^https?:$/.test(u.protocol)
      ? u.hostname
          .replace(/^(www|arabic)\./, "")
          .replace("bbc.co.uk", "bbc.com")
      : "";
  } catch {
    return "";
  }
};
const terms = [
  "加沙",
  "约旦河西岸",
  "东耶路撒冷",
  "苏丹",
  "塔伊兹",
  "胡塞",
  "沙特",
  "霍尔木兹",
  "油轮",
  "红海",
  "也门",
  "黎巴嫩",
  "伊朗",
  "叙利亚",
  "以色列",
  "真主党",
  "哈马斯",
  "联合国",
  "维和",
  "阿联酋",
  "美国",
  "特朗普",
  "利比亚",
  "埃及",
  "伊拉克",
  "难民",
  "医院",
  "燃料",
  "帐篷",
  "洪水",
  "暴雨",
  "强降雨",
  "援助",
  "流离失所",
  "武装冲突",
  "快速支援部队",
  "导弹",
  "空袭",
  "拦截",
  "停火",
  "谈判",
  "制裁",
  "选举",
  "总理",
  "石油",
  "袭击",
  "抗议",
  "航运",
  "天然气",
  "投资",
  "总统",
  "组阁",
  "核协议",
  "外交部",
  "秘书长",
  "逮捕",
  "被淹",
  "断电",
  "围困",
  "交火",
  "伤亡",
  "定居点",
];
const tokens = (n: News) => terms.filter((x) => text(n).includes(x));
const agencies = (n: News): string[] =>
  text(n).match(/路透社|法新社|美联社|新华社|安纳多卢通讯社|联合国新闻/g) || [];
const numbers = (n: News): string[] =>
  text(n).match(
    /\d+(?:\.\d+)?(?:万|亿)?(?:人|名|艘|枚|顶|套|桶|吨|美元|公里|%)/g,
  ) || [];
const unique = (s: string[]) => Array.from(new Set(s));
const advice = (n: News) => {
  const s = text(n);
  if (/维和|脱离接触观察员/.test(s))
    return [
      "若维和巡逻范围收缩，边境通行信息可能延迟。中方在当地开展人员转运前需复核通行条件。",
      "逐周核对联合国任务团公告中的巡逻范围、受阻次数和事发地点。建议把已确认的封路点列入出行提示。",
    ];
  if (/油轮|海峡|石油|红海|航运|天然气|港口/.test(s))
    return [
      "如相关航段受阻，中国进口商可能面临交付延迟及运保成本上升。",
      "按周对照航行通告、靠港记录和保险报价，区分单船事故与持续性中断。建议核对到港计划和替代航线。",
    ];
  if (/医院|救援|援助|难民|暴雨|帐篷|人道|被淹|流离失所/.test(s))
    return [
      "若交通或医疗服务继续受限，中方援助项目的运输、接收与分发可能受到影响。",
      "追踪口岸开放时长、医院供电与物资签收记录。建议按实际通行条件调整交付批次，并保留备用交接点。",
    ];
  if (/导弹|交火|空袭|围困|冲突|武装|袭击|战线|爆炸/.test(s))
    return [
      "若事态延伸至交通干线或项目驻地，在当地的中方人员和承包项目可能面临通行风险。",
      "对照连续七日的事发地点与道路通告，核查是否接近中方项目。建议相关单位更新联络清单、备用交通路线及停工条件。",
    ];
  if (/制裁|贸易|经济|投资|银行|关税/.test(s))
    return [
      "如相关措施正式生效，中资企业可能需要调整结算或合同履约安排。",
      "比对政策原文、生效日期与适用主体，核对存量合同中的支付和交货条款。",
    ];
  return [
    "现有报道不足以判定对华政策发生改变。若主管机构或谈判授权变动，双边合作项目的审批进度可能受到影响。",
    "跟踪后续正式公报、人员任命和协议执行日期，区分政治表态与正式决定。建议在关键节点复核对接机构及授权范围。",
  ];
};
export function buildBrief(items: News[], date: string, scope: string) {
  const seen = new Set<string>();
  const pool = items.filter((n) => {
    if (
      n.d > date ||
      !domain(n) ||
      !n.m ||
      !n.zh ||
      !n.s ||
      !Number.isFinite(Date.parse(n.ts)) ||
      n.zh === n.t ||
      !/[一-龥]/.test(n.zh) ||
      n.s === "摘要信息有限" ||
      (scope && scope !== n.tp)
    )
      return false;
    const key = n.u.split(/[?#]/)[0];
    if (seen.has(key) || seen.has(n.zh)) return false;
    seen.add(key);
    seen.add(n.zh);
    return true;
  });
  const day = pool.filter((n) => n.d === date);
  const prior = pool.filter((n) => n.d < date);
  const refs: News[] = [];
  function cite(n: News) {
    if (!refs.includes(n)) refs.push(n);
    return "[" + (refs.indexOf(n) + 1) + "]";
  }
  const candidates = day
    .filter((n) => !opinion(n))
    .map((a) => {
      const ta = tokens(a);
      const same = (b: News) =>
        (a.c === b.c && a.c !== "区域性" && a.c !== "其他") ||
        (!!a.ev && a.ev === b.ev);
      const matches = day
        .filter(
          (b) =>
            same(b) &&
            domain(a) !== domain(b) &&
            a.m !== b.m &&
            !opinion(b) &&
            !agencies(a).some((t) => agencies(b).includes(t)),
        )
        .map((b) => {
          const overlap = ta.filter((w) => text(b).includes(w));
          const common = unique(
            numbers(a).filter((w) => numbers(b).includes(w)),
          );
          return {
            b,
            overlap,
            common,
            score:
              overlap.length +
              2 * common.length +
              Number(!!a.ev && a.ev === b.ev),
          };
        })
        .filter((x) => x.overlap.length >= 2 && x.score >= 3)
        .sort((x, y) => y.score - x.score);
      return {
        a,
        pair: matches[0],
        score: a.im * 2 + Math.min(4, matches[0]?.score || 0),
      };
    })
    .sort((a, b) => b.score - a.score);
  const topics = new Set<string>();
  const sections: string[] = [],
    impact: string[] = [],
    actions: string[] = [];
  for (const { a, pair } of candidates) {
    const key = a.ev || a.c + " · " + a.tp;
    if (topics.has(key) || refs.includes(a) || (pair && refs.includes(pair.b)))
      continue;
    topics.add(key);
    const foot = cite(a);
    sections.push(
      "（" + ["一", "二", "三"][topics.size - 1] + "）" + a.zh + " " + foot,
      "据 " + a.m + " 报道，" + a.s + " " + foot,
    );
    if (pair) {
      const { b, common, overlap } = pair;
      const src = foot + cite(b);
      sections.push(
        "对读　" +
          b.m +
          " 报道《" +
          b.zh +
          "》" +
          cite(b) +
          "。两文均涉及" +
          overlap.slice(0, 5).join("、") +
          "。" +
          (common.length
            ? "共同出现的数值为" +
              common.join("、") +
              "，须复核对象和统计时点。"
            : "未检出可直接对照的相同数量表述。") +
          src,
      );
      const diff = unique(
        [...numbers(a), ...numbers(b)].filter((w) => !common.includes(w)),
      );
      if (diff.length)
        sections.push(
          "待核　" +
            diff.slice(0, 6).join("、") +
            " 等数字仅见于一方摘要，不宜合并统计。" +
            src,
        );
    } else
      sections.push(
        "待核　未找到符合对读条件的第二家媒体，暂按单源报道处理。" + foot,
      );
    const exact = a.ev ? prior.filter(n => !opinion(n) && n.ev === a.ev) : [];
    const related = exact.length ? exact : prior.filter(n =>
      !opinion(n) && a.c !== "区域性" && a.c === n.c && a.tp === n.tp &&
      tokens(a).filter(k => text(n).includes(k)).length >= 2);
    if (related.length) {
      const first = related[related.length - 1],
        last = related[0];
      sections.push(
        "前情　" +
          (exact.length ? "同一事件标签" : "同国同主题线索") +
          "在此前有 " +
          related.length +
          " 篇可用报道。" +
          [first, ...(last.d === first.d ? [] : [last])]
            .map((n) => n.d + "《" + n.zh + "》" + cite(n))
            .join("；") +
          "。",
      );
    } else sections.push("前情　现有库内未找到可比的前期报道，无法判断趋势。");
    const [risk, action] = advice(a);
    impact.push(key + "　" + risk + " " + foot);
    actions.push(key + "　" + action + " " + foot);
    if (topics.size === 3) break;
  }
  const lines = [
    "阿拉伯世界媒体监测简报",
    date + "　｜　" + (scope || "综合研判") + "　｜　研究参考",
    "一、要情与来源核验",
    "当日符合初筛条件的报道 " +
      day.length +
      " 篇，涉及 " +
      new Set(day.map(domain)).size +
      " 个来源域名。按重要性及不同媒体的内容重合度选编。核对链接格式、时间、重复标题及明显同源稿件。关键词或数字一致仅供对照，未独立核实事件真伪。",
    ...sections,
  ];
  if (!sections.length) lines.push("资料不足，暂不形成研判。请查阅当日报道。");
  else
    lines.push(
      "二、对华影响评估（条件性研判）",
      ...impact,
      "三、后续研究与应对建议",
      ...actions,
    );
  lines.push(
    "四、资料索引",
    ...refs.flatMap((n, i) => [
      "[" + (i + 1) + "] " + n.d + "　" + n.m + "　" + n.zh,
      n.u,
    ]),
  );
  return { lines, refs };
}
