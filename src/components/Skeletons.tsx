export function TapScreenSkeleton() {
  return (
    <div className="min-h-dvh bg-[#09090B] flex flex-col justify-between p-5 max-w-md mx-auto animate-pulse">
      <div className="flex items-center justify-between pt-2">
        <div className="h-7 w-28 rounded-full bg-zinc-800/80" />
        <div className="h-7 w-20 rounded-full bg-zinc-800/80" />
      </div>

      <div className="glass-card rounded-3xl p-7 flex flex-col items-center space-y-5 my-auto">
        <div className="h-16 w-16 rounded-full bg-zinc-800" />
        <div className="h-24 w-24 rounded-3xl bg-zinc-800/90" />
        <div className="h-7 w-44 rounded-lg bg-zinc-800" />
        <div className="h-5 w-32 rounded-lg bg-zinc-800/70" />
        <div className="h-9 w-40 rounded-full bg-zinc-800/80" />
      </div>

      <div className="space-y-3 pb-4">
        <div className="h-14 w-full rounded-2xl bg-zinc-800/80" />
        <div className="h-12 w-full rounded-2xl bg-zinc-800/50" />
      </div>
    </div>
  );
}

export function GridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 animate-pulse">
      {Array.from({ length: 6 }).map((_, idx) => (
        <div key={idx} className="glass-card rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="h-12 w-12 rounded-2xl bg-zinc-800" />
            <div className="h-6 w-12 rounded-full bg-zinc-800" />
          </div>
          <div className="h-4 w-24 rounded bg-zinc-800" />
          <div className="h-3 w-16 rounded bg-zinc-800/70" />
        </div>
      ))}
    </div>
  );
}
