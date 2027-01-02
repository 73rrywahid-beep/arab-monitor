import { articleTask, useAnswer, storedStory } from "./Exchange";
import { useEffect, useState } from "react";
import type { News } from "./main";
export type Story = {
  title: string;
  paragraphs: string[];
  fingerprint: string;
  parts: number;
  url: string;
  lang: string;
};
const cache = new Map<string, { a: Story; zh: string[]; at: number }>();
function extractSummary(lines: string[]) {
  const sentences = lines
    .slice(1)
    .flatMap((p) => p.split(/(?<=[。！？!?]|[.](?=\s))/u))
    .map((p) => p.trim())
    .filter((s) => s.length > 12);
  const selected: string[] = [];
  for (const s of sentences) {
    if (!selected.length || /\d|表示|宣布|据|导致|此前|截至|预计/.test(s)) {
      if (!selected.includes(s)) selected.push(s);
    }
    if (selected.length >= 3 || selected.join("").length > 185) break;
  }
  return selected.join(" ") || lines[1];
}
export function Reader({ n, close }: { n: News; close: () => void }) {
  const [snapshot] = useState(() => storedStory(n));
  const [story, A] = useState<Story | undefined>(snapshot || undefined),
    [cloud, Z] = useState<string[]>([]),
    [error, E] = useState(""),
    [progress, P] = useState("正在从信源读取原文…"),
    [retry, R] = useState(0);
  useEffect(() => {
    if (
      snapshot &&
      localStorage.getItem("am-answer:" + n.id + "-" + snapshot.fingerprint)
    ) {
      P("");
      return;
    }
    const abort = new AbortController();
    async function request(suffix = "") {
      const response = await fetch(
        "/api/read?id=" + encodeURIComponent(n.id) + suffix,
        { headers: { "X-Reader": "v2" }, signal: abort.signal },
      );
      const data = await response
        .json()
        .catch(() => ({ error: "服务暂时不可用" }));
      if (!response.ok || data.error) throw Error(data.error || "暂时无法读取");
      return data;
    }
    async function run() {
      E("");
      P("正在读取原文…");
      const saved = cache.get(n.id);
      if (saved && Date.now() - saved.at < 900000) {
        A(saved.a);
        Z(saved.zh);
        P("");
        return;
      }
      const a: Story = await request();
      if (a.url !== n.u || !a.paragraphs?.length)
        throw Error("原文链接不匹配或未提取到正文");
      A(a);
      Z([]);
      const lines: string[] = [];
      for (let i = 0; i < a.parts; i++) {
        P(
          "云端翻译中 · " +
            (i + 1) +
            " / " +
            a.parts +
            " 批，首次加载模型需稍候",
        );
        const part = await request("&v=" + a.fingerprint + "&part=" + i);
        lines.push(...part.lines);
        Z([...lines]);
      }
      if (lines.length !== a.paragraphs.length + 1)
        throw Error("译文与原文段落数量不一致");
      if (cache.size >= 10) cache.delete(cache.keys().next().value!);
      cache.set(n.id, { a, zh: lines, at: Date.now() });
      P("");
    }
    run().catch((err) => {
      if (!abort.signal.aborted) {
        P("");
        E(err.message);
      }
    });
    return () => abort.abort();
  }, [n.id, retry]);
  const { answer, bar } = useAnswer(
    articleTask(
      story ? n.id + "-" + story.fingerprint : "",
      story?.title || "",
      story?.paragraphs || [],
    ),
    story ? { n, story } : undefined,
  );
  useEffect(() => {
    if (snapshot && !answer) R((v) => v + 1);
  }, [!!answer]);
  const zh = answer ? [answer[0], ...answer.slice(2)] : cloud;
  const complete =
    !!answer ||
    (story && zh.length === story.paragraphs.length + 1 && !error && !progress);
  return (
    <div className="reader">
      <div className="readerActions">
        <button onClick={close}>← 返回报道</button>
        <button onClick={() => window.print()} disabled={!complete}>
          打印 / 保存双语 PDF
        </button>{" "}
        <a target="_blank" rel="noreferrer" href={n.u}>
          打开原网页 ↗
        </a>
      </div>
      {bar}
      <section className="paper">
        <div className="mast">ARAB MONITOR　 /　 双语资料　·　{n.d}</div>
        <h2>{zh[0] || n.zh}</h2>
        <p dir="auto">{story?.title || n.t}</p>
        <small>
          {n.m}　·　{n.l}　·　{n.tp}
        </small>
        <h3>
          {answer
            ? "中文摘要 · ChatGPT 导入"
            : complete
              ? "中文摘要 · 译文摘编"
              : "库内摘要 · 待核对"}
        </h3>
        <p dir="auto">
          {answer ? answer[1] : complete ? extractSummary(zh) : n.s}
        </p>
        {!answer && progress && <p role="status">{progress}</p>}
        {!answer && error && (
          <div role="alert">
            {error} <button onClick={() => R(retry + 1)}>重试</button>
          </div>
        )}
        {story && (
          <>
            <p>
              <small>
                网页公开可读部分 · {story.paragraphs.length} 段　
                {answer
                  ? "ChatGPT 导入"
                  : (story.lang !== "en" ? "经英语转译 · " : "") +
                    "Argos / OPUS-MT"}
                机译，仅供研究。页面可能缺段，数字、人名及引语以原文为准。
              </small>
            </p>
            {story.paragraphs.map((p, i) => (
              <div key={i} className="pair">
                <small>{String(i + 1).padStart(2, "0")}</small>
                <div lang={story.lang} dir="auto">
                  {p}
                </div>
                <div lang="zh-CN">{zh[i + 1] || "—"}</div>
              </div>
            ))}
          </>
        )}
        <footer>
          信源　{n.m}　｜　{n.d}　｜　{n.id}
          <br />
          <a href={n.u} rel="noreferrer" target="_blank">
            {n.u}
          </a>
        </footer>
      </section>
    </div>
  );
}
