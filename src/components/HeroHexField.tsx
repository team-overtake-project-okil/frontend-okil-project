import { useEffect, useRef } from "react";
import neighborhood from "../assets/hero-neighborhood.svg?raw";
import { comfortPalette } from "../lib/palette";

export function HeroHexField() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const cells = [
      ...host.querySelectorAll<SVGPolygonElement>(".hex-fill"),
    ].map((node) => {
      const points = node
        .getAttribute("points")!
        .split(" ")
        .map((p) => p.split(",").map(Number));
      return {
        node,
        x: points.reduce((s, p) => s + p[0], 0) / 6,
        y: points.reduce((s, p) => s + p[1], 0) / 6,
      };
    });
    let visible = false;
    let phase = 0;
    let cursor = 0;
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    observer.observe(host);
    const animate = () => {
      if (media.matches || document.hidden || !visible || !cells.length) return;
      const seed = cells[(cursor * 37) % cells.length];
      cursor++;
      const neighbors = cells
        .map((cell) => ({
          ...cell,
          distance: Math.hypot(cell.x - seed.x, cell.y - seed.y),
        }))
        .sort((a, b) => a.distance - b.distance)
        .slice(0, 7);
      const tone = comfortPalette[phase % comfortPalette.length];
      phase++;
      neighbors.forEach(({ node }) => {
        node.style.fill = tone;
      });
    };
    const timer = window.setInterval(animate, 4200);
    return () => {
      window.clearInterval(timer);
      observer.disconnect();
    };
  }, []);
  return (
    <div
      ref={ref}
      className="hero-hex-field pointer-events-none absolute top-1/2 left-1/2 z-0 h-full w-full -translate-x-1/2 -translate-y-1/2 overflow-hidden opacity-60 mask-[linear-gradient(to_bottom,transparent,black_3%,black_94%,transparent)] [&_svg]:absolute [&_svg]:top-1/2 [&_svg]:left-1/2 [&_svg]:block [&_svg]:w-300 [&_svg]:max-w-none [&_svg]:-translate-x-1/2 [&_svg]:-translate-y-1/2 [&_svg]:overflow-visible min-[1600px]:[&_svg]:w-334.25 max-[1100px]:min-[701px]:[&_svg]:w-282.75 max-[700px]:[&_svg]:w-231.5 [&_.hex-fill]:fill-(--base) [&_.hex-fill]:opacity-(--alpha) [&_.hex-fill]:stroke-[0.9] [&_.hex-fill]:stroke-(--hex-stroke) [&_.hex-fill]:transition-[fill] [&_.hex-fill]:duration-2000 [&_.hex-fill]:ease-in-out motion-reduce:[&_.hex-fill]:transition-none [&_.selection-halo]:hidden [&_.selection-crisp]:hidden [&_.tile-rim]:fill-none [&_.tile-rim]:stroke-[0.8] [&_.tile-rim]:stroke-[url(#tile-edge-light)]"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: neighborhood }}
    />
  );
}
