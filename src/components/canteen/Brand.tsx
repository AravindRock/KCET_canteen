import "@fontsource/fredoka/700.css";

export function Brand() {
  return (
    <span className="inline-flex -rotate-2 flex-col items-start leading-none" style={{ fontFamily: "Fredoka, ui-rounded, system-ui, sans-serif" }}>
      <span className="rounded-full bg-white px-2 py-0.5 text-xs tracking-[0.3em] text-orange-500">KCET</span>
      <span className="mt-1 text-2xl text-orange-300 drop-shadow-[2px_2px_0_rgba(0,0,0,0.45)] sm:text-4xl">
        Smart <span className="text-white">Canteen</span>
      </span>
      <svg viewBox="0 0 120 8" className="h-2 w-32 text-orange-300" aria-hidden="true">
        <path d="M2 5q10-6 20 0t20 0 20 0 20 0 20 0 16-1" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
    </span>
  );
}
