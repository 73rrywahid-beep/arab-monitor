import feeds from "../feeds.json";
import catalog from "./catalog.json";
type Basis = { rank: "A" | "B+" | "B" | "C"; why: string; code?: string };
const records = new Map<string, Basis>();
function mark(names: string, rank: Basis["rank"], why: string, code?: string) {
  for (const name of names.split("|")) records.set(name, { rank, why, code });
}
mark(
  "中国外交部|美国白宫",
  "A",
  "可直接核对本方发言、政策原文和发布日期。涉及第三方行为或政策效果，另查独立证据。",
);
mark(
  "国际海事组织",
  "A",
  "优先用于该组织决议、通告和海事规则。实时通航与损失仍需核对事发通报。",
);
mark(
  "美国能源信息署",
  "A",
  "优先核对该署能源统计及方法说明。估算值和预测值须标明版本与时间窗口。",
);
mark(
  "英国外交发展部",
  "A",
  "用于核对英国发布的旅行建议。风险分区适用于其领事提醒，不能替代当地事件核实。",
);
mark(
  "BBC عربي|BBC Middle East",
  "B+",
  "可追溯至 BBC 报道并查阅准确性与核实准则。采访引语和匿名消息应回查出处。",
  "https://www.bbc.co.uk/editorialguidelines/guidelines/accuracy/",
);
mark(
  "France 24 العربية|France 24 法语 中东|RFI 中东|RFI 非洲",
  "B+",
  "法国国际媒体集团公开编辑伦理及透明度规则。不同语言或平台引用同稿只算一条线索。",
  "https://www.francemediasmonde.com/en/our-commitments/ethics-and-transparency/",
);
mark(
  "Al Jazeera English|الجزيرة نت",
  "B+",
  "半岛公开职业伦理准则。阿、英版本可能共享采访和视频，冲突方数字需核实。",
  "https://www.aljazeera.com/code-of-ethics",
);
mark(
  "联合国新闻|UN News English|UN News 法语|UN News 阿语",
  "B+",
  "可追溯联合国机构通报与发言。新闻稿常转引外部说法，多个语种不能重复计证。",
);
mark(
  "萨那战略研究中心",
  "B+",
  "提供也门专题研究和可追溯报告，部分附完整 PDF。注意作者立场与研究截止日。",
);
mark(
  "国际危机组织",
  "B+",
  "可回查署名地区研究与政策建议。情景推演须和原始访谈、直接证据分开。",
);
mark(
  "Le Monde 中东|Le Monde 非洲",
  "B",
  "可追溯至《世界报》地区版。遇付费墙请核对全文，不从摘要推断未见论据。",
);
mark(
  "The Guardian Middle East",
  "B",
  "适合追踪地区报道。应区分现场采访、滚动直播与评论，并查最后更新。",
);
mark(
  "Anadolu 阿语",
  "B",
  "阿纳多卢通讯社阿语稿可回查消息出处。其他媒体转载同一电讯不算独立佐证。",
);
mark(
  "Euronews عربي|Sky News عربية",
  "B",
  "用于核对多语种新闻和视频报道。须区分记者现场材料、通讯社稿件及嘉宾意见。",
);
mark(
  "الشرق الأوسط|القدس العربي",
  "B",
  "阿语报刊可追溯报道和评论文本。政治表态需与发言原文对读。",
);
mark(
  "هسبريس|TSA Algérie|Kapitalis|Maghreb Emergent",
  "B",
  "用于马格里布地方消息与经济报道。涉及政策和数字时核对当地公报、统计原表。",
);
mark(
  "Jeune Afrique",
  "B",
  "用于非洲地区报道和人物访谈。核对报道日期、采访范围及作者分析。",
);
mark(
  "Middle East Eye|Al-Monitor",
  "B",
  "用于地区专题、人物访谈和政策报道。匿名官员的说法须另查原始证据。",
);
mark(
  "Arab News",
  "B",
  "用于海湾地区报道与政策动向。官方引述需要回查发布机构。",
);
mark(
  "也门萨巴通讯社（亚丁）",
  "C",
  "可用于了解亚丁政府一方口径。涉及交战成果和伤亡时属当事方消息，须独立复核。",
);
mark(
  "العربي الجديد|The Times of Israel",
  "C",
  "配置了采集地址，但固定新闻库缺少可检查的样本。暂作检索线索，不能据此判断媒体本身失实。",
);
export const channels = feeds.map((f) => f.n);
export const sourceURLs = new Map([
  ...feeds.map((f) => [f.n, f.u] as const),
  ...catalog.map((s) => [s.m, s.url] as const),
]);
export function rank(name: string) {
  return records.get(name)?.rank;
}
export function BasisText({ name }: { name: string }) {
  const x = records.get(name);
  if (!x) return null;
  return (
    <div className="basis">
      <strong>信源 {x.rank}</strong>　{x.why}{" "}
      {x.code && (
        <a href={x.code} target="_blank" rel="noreferrer">
          查阅编辑规范 ↗
        </a>
      )}
    </div>
  );
}
export function Rubric() {
  return (
    <div className="rubric">
      <b>信源可信度 · 按研究用途分级</b>
      <p>
        A　仅限机构自身原始政策、通告或数据。B+　具可查编辑规范、机构通报链或专业研究报告。B　可回查的媒体报道，需追溯原始材料。C　当事方战况说法或库内样本不足，作为线索使用。
      </p>
      <small>
        依据发布主体、可追溯性、资料类型及利益关联判断。等级不代表新闻真实概率。未纳入规则的新来源不显示等级。
      </small>
    </div>
  );
}
