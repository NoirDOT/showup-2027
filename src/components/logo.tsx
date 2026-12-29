export function Logo({ light = false }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo.png"
        alt="ONEDAY BETTER 2027"
        className="h-9 w-9 shrink-0 rounded-full object-cover"
      />
      <span className="leading-none">
        <span
          className={`block text-[17px] font-black tracking-[-0.03em] ${
            light ? "text-paper" : "text-ink"
          }`}
        >
          ONEDAY BETTER
        </span>
        <span
          className={`mt-1 block text-[13px] leading-none font-bold tracking-[0.22em] ${
            light ? "text-paper/70" : "text-muted"
          }`}
        >
          2027
        </span>
      </span>
    </div>
  );
}
