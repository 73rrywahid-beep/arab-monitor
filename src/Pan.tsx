import { useRef, useLayoutEffect } from "react";
type Point = { x: number; y: number };
const mid = (a: Point, b: Point = a) => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
});
const distance = (a: Point, b?: Point) =>
  b ? Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)) : 1;
const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));

// All SVGs in a comparison board share one camera, in viewBox units.
export function usePan(width: number, top: number, bottom: number, mode = 0) {
  const root = useRef<HTMLDivElement>(null),
    out = useRef<HTMLOutputElement>(null);
  const camera = useRef({ x: 0, y: 0, k: 1 });
  const center = { x: width / 2, y: (top + bottom) / 2 };
  function paint() {
    const { x, y, k } = camera.current;
    root.current
      ?.querySelectorAll("[data-plane]")
      .forEach((g) =>
        g.setAttribute(
          "transform",
          "translate(" + x + " " + y + ") scale(" + k + ")",
        ),
      );
    // Keep each callout near its geographic anchor as the map grows.
    root.current?.querySelectorAll("[data-anchor]").forEach((marker) => {
      const [a, b] = marker.getAttribute("data-anchor")!.split(" ").map(Number);
      const r = Math.min(1, 1.6 / k);
      marker.setAttribute(
        "transform",
        "translate(" + a * (1 - r) + " " + b * (1 - r) + ") scale(" + r + ")",
      );
    });
    if (out.current) out.current.value = Math.round(k * 100) + "%";
  }
  function reset() {
    camera.current = { x: 0, y: 0, k: 1 };
    paint();
  }
  function change(factor: number, from = center, to = from) {
    const old = camera.current,
      k = clamp(old.k * factor, 1, 6),
      r = k / old.k;
    const move = (v: number, a: number, b: number, lo: number, hi: number) =>
      clamp(
        b - (a - v) * r,
        hi * (1 - k) - (hi - lo) * 0.15,
        lo * (1 - k) + (hi - lo) * 0.15,
      );
    camera.current = {
      k,
      x: move(old.x, from.x, to.x, 0, width),
      y: move(old.y, from.y, to.y, top, bottom),
    };
    if (factor < 1 && k === 1) reset();
    else paint();
  }
  useLayoutEffect(() => {
    reset();
  }, [mode]);
  useLayoutEffect(() => {
    paint();
  });
  useLayoutEffect(() => {
    const host = root.current!;
    const fingers = new Map<number, Point>();
    let current: SVGSVGElement | null = null,
      drag = false,
      start: Point = { x: 0, y: 0 };
    const point = (svg: SVGSVGElement, e: MouseEvent) =>
      new DOMPoint(e.clientX, e.clientY).matrixTransform(
        svg.getScreenCTM()!.inverse(),
      );
    const svgOf = (e: Event) => (e.target as Element).closest("svg");
    function wheel(e: WheelEvent) {
      const svg = svgOf(e);
      if (!svg || e.deltaY === 0) return;
      const a = point(svg, e);
      if (a.y < top || a.y > bottom) return;
      e.preventDefault();
      change(
        Math.exp(-clamp(e.deltaY * (e.deltaMode ? 16 : 1), -230, 230) * 0.002),
        a,
        a,
      );
    }
    function down(e: PointerEvent) {
      const svg = svgOf(e);
      if (
        !svg ||
        e.button !== 0 ||
        fingers.size >= 2 ||
        (current && current !== svg)
      )
        return;
      const a = point(svg, e);
      if (a.y < top || a.y > bottom) return;
      if (!fingers.size) {
        drag = false;
        start = { x: e.clientX, y: e.clientY };
        current = svg;
      } else drag = true;
      fingers.set(e.pointerId, a);
      (e.target as Element).setPointerCapture(e.pointerId);
    }
    function move(e: PointerEvent) {
      if (!current || !fingers.has(e.pointerId)) return;
      if (!drag && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 5)
        return;
      drag = true;
      const [a, b] = Array.from(fingers.values());
      fingers.set(e.pointerId, point(current, e));
      const [c, d] = Array.from(fingers.values());
      change(distance(c, d) / distance(a, b), mid(a, b), mid(c, d));
    }
    function up(e: PointerEvent) {
      fingers.delete(e.pointerId);
      if (!fingers.size) current = null;
    }
    function click(e: MouseEvent) {
      if (drag && e.detail) {
        e.preventDefault();
        e.stopPropagation();
      }
    }
    function keys(e: KeyboardEvent) {
      const delta: Record<string, Point> = {
        ArrowLeft: { x: 60, y: 0 },
        ArrowRight: { x: -60, y: 0 },
        ArrowUp: { x: 0, y: 60 },
        ArrowDown: { x: 0, y: -60 },
      };
      if (e.key === "+" || e.key === "=") change(1.4);
      else if (e.key === "-") change(1 / 1.4);
      else if (e.key === "0") reset();
      else if (Object.hasOwn(delta, e.key))
        change(1, { x: 0, y: 0 }, delta[e.key]);
      else return;
      e.preventDefault();
    }
    const controller = new AbortController();
    const opts = { signal: controller.signal };
    host.addEventListener("wheel", wheel, { ...opts, passive: false });
    host.addEventListener("pointerdown", down, opts);
    host.addEventListener("pointermove", move, opts);
    host.addEventListener("pointerup", up, opts);
    host.addEventListener("pointercancel", up, opts);
    host.addEventListener("lostpointercapture", up, opts);
    host.addEventListener("click", click, { ...opts, capture: true });
    host.addEventListener("keydown", keys, opts);
    return () => controller.abort();
  }, [mode]);
  return {
    root,
    controls: (
      <div className="panTools">
        <button aria-label="缩小地图" onClick={() => change(1 / 1.4)}>
          −
        </button>
        <output ref={out}>100%</output>
        <button aria-label="放大地图" onClick={() => change(1.4)}>
          ＋
        </button>
        <button onClick={reset}>复位</button>
        <small>拖动平移 · 滚轮或双指缩放 · 按 0 复位</small>
      </div>
    ),
  };
}
