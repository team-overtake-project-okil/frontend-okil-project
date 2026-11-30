export const fillButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-fill px-5 text-[13px] font-medium text-on-fill hover:bg-fill-hover disabled:cursor-not-allowed disabled:opacity-40";

export const surfaceButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-line bg-surface px-5 text-[13px] font-medium text-ink hover:bg-wash";

export const mapSwitch =
  "relative inline-flex h-5! w-8.5! shrink-0 items-center border-0 bg-chip p-0 shadow-[inset_0_0_0_1px_#34463a0a] data-checked:bg-[#809887] dark:data-checked:bg-[#8eaa96] **:data-[slot=switch-thumb]:absolute **:data-[slot=switch-thumb]:top-0.5 **:data-[slot=switch-thumb]:left-0.5 **:data-[slot=switch-thumb]:size-4! **:data-[slot=switch-thumb]:translate-x-0! **:data-[slot=switch-thumb]:bg-white **:data-[slot=switch-thumb]:shadow-[0_1px_3px_#34463a20] **:data-[slot=switch-thumb]:transition-transform data-checked:**:data-[slot=switch-thumb]:translate-x-3.5!";

export const weightSlider =
  "gap-3 pr-0 pl-0 **:data-[slot=slider-range]:bg-[#829b88]! **:data-[slot=slider-thumb]:border-[#9dad9d]! **:data-[slot=slider-thumb]:bg-surface! dark:**:data-[slot=slider-thumb]:border-[#6d7d72]!";

export const anchorDialog =
  "fixed inset-0 m-auto max-h-[calc(100dvh-32px)] w-[min(460px,calc(100vw-32px))] max-w-none overflow-y-auto rounded-3xl border border-[#dfe5e0] bg-[#fbfcfc] p-7 font-sans text-ink shadow-[0_18px_70px_#25392d26] open:animate-anchor-in backdrop:bg-[#25392d29] backdrop:backdrop-blur-[3px] open:backdrop:animate-anchor-backdrop-in data-closing:pointer-events-none data-closing:animate-anchor-out data-closing:backdrop:animate-anchor-backdrop-out motion-reduce:animate-none motion-reduce:backdrop:animate-none max-[640px]:rounded-[20px] max-[640px]:px-5 max-[640px]:py-5.5";

export function routeChipClass(kind: string) {
  const base =
    "inline-flex min-w-0 items-baseline justify-center gap-px rounded-lg border px-0.5 pt-1.25 pb-1 text-center text-xs leading-none font-[650] tabular-nums";
  if (kind === "marshrutka")
    return `${base} border-[#e2d3bc] bg-[#f6f0e6] text-[#3d3424]`;
  if (kind === "trolley")
    return `${base} border-[#c5d3de] bg-[#e7eef3] text-[#1c3344]`;
  if (kind === "tram") return `${base} border-[#31473c] bg-[#31473c] text-white`;
  return `${base} border-[#c5d8cb] bg-[#e7f2ea] text-[#1a3326]`;
}

export const routeKindClass =
  "col-span-full flex items-baseline justify-between pt-0.5 text-[10px] font-[650] tracking-[0.12em] text-[#7b8b82] uppercase not-first:pt-1.5 [&_span:last-child]:font-[550] [&_span:last-child]:tracking-normal [&_span:last-child]:text-[#9aa79f] [&_span:last-child]:normal-case";
