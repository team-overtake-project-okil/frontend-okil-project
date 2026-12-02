import { useEffect, useRef } from "react";
import neighborhood from "../assets/hero-neighborhood.svg?raw";
import { comfortColor } from "../lib/palette";

export function HeroHexField() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const cells = Array.from(host.querySelectorAll<SVGPolygonElement>(".hex-fill"), (node) => {
      const { points } = node;
      let x = 0;
      let y = 0;
      for (let i = 0; i < points.numberOfItems; i++) {
        const point = points.getItem(i);
        x += point.x;
        y += point.y;
      }
      return { node, base: node.style.fill, x: x / points.numberOfItems, y: y / points.numberOfItems };
    });
    const regions = [
      { x: 80, y: 165, score: 80 },
      { x: 610, y: 330, score: 21 },
      { x: 340, y: 145, score: 55 },
      { x: 15, y: 365, score: 32 },
      { x: 680, y: 195, score: 93 },
      { x: 290, y: 395, score: 66 },
    ];
    const radius = 135;
    const patches = regions.map(({ x, y, score }) => {
      const tone = comfortColor(score);
      return cells.flatMap((cell) => {
        const distance = Math.hypot(cell.x - x, cell.y - y);
        if (distance >= radius) return [];
        const tint = Math.round(55 * (1 - distance / radius) ** 1.4);
        if (!tint) return [];
        return [{ ...cell, fill: `color-mix(in srgb, ${cell.base} ${100 - tint}%, ${tone})` }];
      });
    });
    let visible = false;
    let cursor = 0;
    let timer: number | undefined;
    let active: (typeof patches)[number] = [];

    function restorePatch() {
      active.forEach(({ node, base }) => { node.style.fill = base; });
      active = [];
    }

    function animate() {
      restorePatch();
      active = patches[cursor];
      active.forEach(({ node, fill }) => { node.style.fill = fill; });
      cursor = (cursor + 1) % patches.length;
      timer = window.setTimeout(animate, 6000);
    }

    function syncAnimation() {
      if (visible && !media.matches && !document.hidden) {
        timer ??= window.setTimeout(animate, 1800);
      } else {
        window.clearTimeout(timer);
        timer = undefined;
        restorePatch();
      }
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncAnimation();
    });
    observer.observe(host);
    document.addEventListener("visibilitychange", syncAnimation);
    media.addEventListener("change", syncAnimation);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
      document.removeEventListener("visibilitychange", syncAnimation);
      media.removeEventListener("change", syncAnimation);
    };
  }, []);
  return (
    <div
      ref={ref}
      className="hero-hex-field pointer-events-none absolute top-1/2 left-1/2 z-0 h-full w-full -translate-x-1/2 -translate-y-1/2 overflow-hidden opacity-60 mask-[linear-gradient(to_bottom,transparent,black_3%,black_94%,transparent)] [&_svg]:absolute [&_svg]:top-1/2 [&_svg]:left-1/2 [&_svg]:block [&_svg]:w-300 [&_svg]:max-w-none [&_svg]:-translate-x-1/2 [&_svg]:-translate-y-1/2 [&_svg]:overflow-visible min-[1600px]:[&_svg]:w-334.25 max-[1100px]:min-[701px]:[&_svg]:w-282.75 max-[700px]:[&_svg]:w-231.5 [&_.hex-fill]:fill-(--base) [&_.hex-fill]:opacity-(--alpha) [&_.hex-fill]:stroke-[0.9] [&_.hex-fill]:stroke-(--hex-stroke) [&_.hex-fill]:transition-[fill] [&_.hex-fill]:duration-[3200ms] [&_.hex-fill]:ease-[cubic-bezier(0.45,0,0.55,1)] motion-reduce:[&_.hex-fill]:transition-none [&_.selection-halo]:hidden [&_.selection-crisp]:hidden [&_.tile-rim]:fill-none [&_.tile-rim]:stroke-[0.8] [&_.tile-rim]:stroke-[url(#tile-edge-light)]"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: neighborhood }}
    />
  );
}
