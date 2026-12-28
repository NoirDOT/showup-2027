export function Logo({ light = false }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span
        className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${
          light ? "bg-lime text-ink" : "bg-ink text-lime"
        }`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none">
          <path
            d="M5.5 12.5 10 17l8.5-10"
            stroke="currentColor"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span className="leading-none">
        <span
          className={`block text-[17px] font-black tracking-[-0.03em] ${
            light ? "text-paper" : "text-ink"
          }`}
        >
          ONEDAY BETTER
        </span>
        <span
          className={`mt-1 block text-[9px] font-bold tracking-[0.3em] ${
            light ? "text-paper/60" : "text-muted"
          }`}
        >
          2027
        </span>
      </span>
    </div>
  );
}
