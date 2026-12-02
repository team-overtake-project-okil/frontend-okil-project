export const primaryButton =
  "primary-button inline-flex min-h-11 items-center justify-center gap-2 rounded-full border-0 bg-primary px-5 text-[13px] font-medium text-primary-foreground hover:bg-okil-hover disabled:cursor-not-allowed disabled:opacity-45";

export const anchorDialog =
  "fixed inset-0 m-auto max-h-[calc(100dvh-32px)] w-[min(460px,calc(100vw-32px))] max-w-none overflow-y-auto rounded-3xl border border-[#dfe5e0] bg-[#fbfcfc] p-7 font-sans text-ink shadow-[0_18px_70px_#25392d26] open:animate-anchor-in backdrop:bg-[#25392d29] backdrop:backdrop-blur-[3px] open:backdrop:animate-anchor-backdrop-in data-closing:pointer-events-none data-closing:animate-anchor-out data-closing:backdrop:animate-anchor-backdrop-out motion-reduce:animate-none motion-reduce:backdrop:animate-none max-[640px]:rounded-[20px] max-[640px]:px-5 max-[640px]:py-5.5";

export const anchorIcon =
  "anchor-icon grid size-8 shrink-0 place-items-center rounded-full text-muted-ink hover:bg-[#e9eeeb] hover:text-[#415e49] focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-[#7e9c88] disabled:cursor-not-allowed disabled:opacity-35 [&_svg]:size-4.5";

export const secondaryButton =
  "secondary-button inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-line bg-surface px-5 text-[13px] font-medium text-ink hover:bg-wash [&_svg]:size-4 [&_svg]:shrink-0";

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
